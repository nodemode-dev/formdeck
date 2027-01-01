import asyncio
import json
import re
import time
import urllib.parse

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core import config, ids, window_key
from app.services import follow
from app.services import ops as opsmod
from app.services.store import STORE, Client, guest_deck

router = APIRouter()
TOOL_RESULTS: dict[str, asyncio.Future] = {}
WINDOW_GONE: dict = {"windowGone": True}
SHOWS: dict[str, dict] = {}
QUESTIONS: dict[str, list] = {}
SHOW_TYPES = {"goto", "end", "black", "white", "normal", "laser", "zoom", "ink", "media", "cc"}


def local_origin(origin: str | None) -> bool:
    if not origin:
        return True
    host = urllib.parse.urlparse(origin).hostname or ""
    return host in ("localhost", "127.0.0.1", "::1", "tauri.localhost") or origin.startswith("tauri://")


QUEUE_LIMIT = 10000
QUEUE_BYTES = 64 * 1024 * 1024


class ClientGone(RuntimeError):
    pass


class Outbox:
    def __init__(self, ws: WebSocket):
        self.ws = ws
        self.queue: asyncio.Queue = asyncio.Queue()
        self.waiting = 0
        self.gone = False
        self.closing: asyncio.Task | None = None
        self.writer = asyncio.create_task(self._write())

    async def _write(self) -> None:
        try:
            while True:
                text = await self.queue.get()
                await self.ws.send_text(text)
                self.waiting -= len(text)
        except Exception:
            self.gone = True

    async def send(self, message: dict) -> None:
        if self.gone:
            raise ClientGone("the window is gone")
        text = json.dumps(message, separators=(",", ":"))
        if self.queue.qsize() >= QUEUE_LIMIT or self.waiting and self.waiting + len(text) > QUEUE_BYTES:
            await self.drop(1013)
            raise ClientGone("the window stopped reading")
        self.waiting += len(text)
        self.queue.put_nowait(text)
        await asyncio.sleep(0)

    def stop(self) -> None:
        self.gone = True
        self.writer.cancel()

    async def drop(self, code: int) -> None:
        if self.closing is None:
            self.stop()
            self.closing = asyncio.create_task(self._close(code))

    async def _close(self, code: int) -> None:
        try:
            await self.ws.close(code=code)
        except Exception:
            pass


@router.websocket("/api/live")
async def live(ws: WebSocket) -> None:
    guest = ws.scope.get("fd_share")
    if not guest and (not local_origin(ws.headers.get("origin")) or not window_key.spend(ws.query_params.get("ticket", ""))):
        await ws.close(code=4403)
        return
    await ws.accept()
    outbox = Outbox(ws)
    client = Client(ids.short("c", 8), outbox.send, "guest" if guest else "window")
    client.share = guest
    client.kick = lambda: outbox.drop(4401)
    STORE.clients[client.id] = client
    await client.send({"t": "hello", "client": client.id, "version": config.VERSION, "agents": STORE.agent_names()})
    try:
        while True:
            raw = await ws.receive_text()
            try:
                msg = json.loads(raw)
            except ValueError:
                continue
            await handle(client, msg)
    except (WebSocketDisconnect, ClientGone):
        pass
    finally:
        outbox.stop()
        STORE.clients.pop(client.id, None)
        for rid in list(client.pending):
            fut = TOOL_RESULTS.get(rid)
            if fut and not fut.done():
                fut.set_result(WINDOW_GONE)
        for deck_id in list(client.decks):
            try:
                await STORE.broadcast(deck_id, {"t": "presence", "deck": deck_id, "client": client.id, "gone": True}, skip=client.id)
            except Exception:
                pass
            STORE.close_if_idle(deck_id)


def snapshot_message(deck_id: str, snap: dict, guest=None) -> dict:
    return {"t": "snapshot", "deck": deck_id, "data": guest_deck(snap["deck"], guest) if guest else snap["deck"], "rev": snap["rev"], "canUndo": snap["canUndo"], "canRedo": snap["canRedo"]}


def comment_op_ok(op, deck_id) -> bool:
    if not isinstance(op, dict):
        return False
    kind, path = op.get("op"), op.get("path")
    if not isinstance(path, list) or not path or path[0] != "comments":
        return False
    if path == ["comments"]:
        if kind == "ins":
            return True
        if kind == "set" and op.get("value") == []:
            try:
                return not STORE.snapshot(deck_id)["deck"].get("comments")
            except KeyError:
                return False
        return False
    if len(path) == 3 and isinstance(path[1], dict) and path[2] == "resolved":
        return kind == "set"
    if len(path) == 3 and isinstance(path[1], dict) and path[2] == "replies":
        if kind == "ins":
            return True
        value = op.get("value")
        return kind == "set" and isinstance(value, list) and len(value) == 1 and not has_replies(deck_id, path[1].get("id"))
    return False


def has_replies(deck_id, comment_id) -> bool:
    try:
        comments = STORE.snapshot(deck_id)["deck"].get("comments") or []
    except KeyError:
        return True
    return any(c.get("id") == comment_id and c.get("replies") for c in comments)


COMMENT_KEYS = {"id", "slide", "element", "at", "text", "replies", "resolved", "mentions", "assignee", "author", "kind"}


def sign_comment(op, name: str) -> bool:
    path, value = op.get("path"), op.get("value")
    if not isinstance(path, list) or not path or path[0] != "comments" or op.get("op") == "set" and path[-1] != "replies":
        return True
    if path[-1] == "replies" and op.get("op") == "set":
        items = value if isinstance(value, list) else []
    else:
        items = [value]
    for item in items:
        if not isinstance(item, dict) or set(item) - COMMENT_KEYS:
            return False
        item["author"], item["kind"] = name, "user"
        for reply in item.get("replies") or []:
            if not isinstance(reply, dict) or set(reply) - COMMENT_KEYS:
                return False
            reply["author"], reply["kind"] = name, "user"
    return True


PLAIN_VALUES = {
    "id": re.compile(r"[A-Za-z0-9_:.-]*"),
    "src": re.compile(r"[A-Za-z0-9_-]*"),
    "path": re.compile(r"[0-9\s,.+MmLlHhVvCcSsQqTtAaZzEe-]*"),
}


def plain_values(value, key=None) -> bool:
    if isinstance(value, str):
        return key not in PLAIN_VALUES or bool(PLAIN_VALUES[key].fullmatch(value))
    if isinstance(value, dict):
        return all(plain_values(v, k) for k, v in value.items())
    if isinstance(value, list):
        return all(plain_values(v) for v in value)
    return True


def keeps_file_link(op) -> bool:
    path = op.get("path") if isinstance(op, dict) else None
    if not isinstance(path, list) or not path or path[0] == "id":
        return False
    return path[0] != "meta" or len(path) > 1 and path[1] != "file"


def guest_refusal(share: dict, t: str, deck_id, msg: dict) -> str:
    if t in ("hello", "ping"):
        return ""
    if t == "toolResult":
        return "A shared window does not run agent tools."
    if deck_id != share["deck"]:
        return "This share link opens one deck only."
    if t in ("sub", "unsub", "presence", "question"):
        return ""
    role = share["role"]
    if t == "step":
        ops = msg.get("ops") or []
        if role == "edit":
            if not all(keeps_file_link(o) for o in ops):
                return "A shared window cannot change where the deck is saved."
            clean = all(plain_values(o.get("value"), o["path"][-1] if isinstance(o["path"][-1], str) else None) for o in ops)
            return "" if clean else "That change holds characters a shared window may not send."
        if role == "comment" and ops and all(comment_op_ok(o, deck_id) for o in ops):
            return ""
        return "This share link can view only." if role in ("view", "screen") else "This share link can add comments only."
    if t in ("undo", "redo"):
        return "" if role == "edit" else "This share link cannot undo changes."
    return "Not available through a share link."


async def handle(client: Client, msg: dict) -> None:
    t = msg.get("t")
    deck_id = msg.get("deck")
    share = getattr(client, "share", None)
    if t == "away":
        left = getattr(client, "active", None)
        client.active = None
        client.focus = None
        client.away = True
        if left:
            await STORE.broadcast(left, {"t": "presence", "deck": left, "client": client.id, "name": client.name, "slide": None, "sel": []}, skip=client.id)
        return
    if share:
        refusal = guest_refusal(share, str(t), deck_id, msg)
        if refusal:
            await client.send({"t": "reject", "deck": deck_id, "id": msg.get("id"), "error": refusal} if t == "step" else {"t": "notice", "kind": "error", "text": refusal})
            if t == "step":
                try:
                    await client.send(snapshot_message(deck_id, STORE.snapshot(deck_id), share))
                except KeyError:
                    pass
            return
        if t == "hello":
            client.kind = "guest"
            client.name = str(msg.get("name") or "Guest")[:40]
            client.agents = False
            return
        if t == "step" and share["role"] == "comment" and not all(sign_comment(o, client.name or "Guest") for o in msg["ops"]):
            await client.send({"t": "reject", "deck": deck_id, "id": msg.get("id"), "error": "This share link can add comments only."})
            await client.send(snapshot_message(deck_id, STORE.snapshot(deck_id), share))
            return
    if t == "hello":
        client.kind = msg.get("kind") or client.kind
        client.name = msg.get("name") or client.name
        client.agents = bool(msg.get("agents"))
        return
    if t == "ping":
        await client.send({"t": "pong"})
        return
    if t == "toolResult":
        fut = TOOL_RESULTS.get(str(msg.get("id")))
        if fut and not fut.done():
            fut.set_result(msg.get("result") or {})
        return
    if t == "sub":
        try:
            snap = STORE.snapshot(deck_id)
        except KeyError:
            await client.send({"t": "error", "deck": deck_id, "error": "There is no deck with that id."})
            return
        client.decks.add(deck_id)
        await client.send(snapshot_message(deck_id, snap, share))
        session = STORE.sessions.get(deck_id)
        if session and session.save_error and not share:
            await client.send({"t": "saveFailed", "deck": deck_id, "rev": session.rev, "error": session.save_error})
        if deck_id in SHOWS:
            await client.send({"t": "show", "deck": deck_id, "m": SHOWS[deck_id]})
        focus = follow.current(deck_id) if client.kind == "window" and not getattr(client, "share", None) else None
        if focus:
            await follow.send(deck_id, focus, client)
        if not getattr(client, "share", None) and QUESTIONS.get(deck_id):
            for q in QUESTIONS[deck_id][-50:]:
                await client.send(q)
        return
    if t == "show":
        m = msg.get("m") if isinstance(msg.get("m"), dict) else {}
        kind = m.get("type")
        if kind not in SHOW_TYPES:
            return
        if len(json.dumps(m)) > 200_000:
            if time.time() - getattr(client, "dropped", 0) > 10:
                client.dropped = time.time()
                await client.send({"t": "notice", "kind": "error", "text": "There is too much ink on this slide to send. People following do not see the newest strokes."})
            return
        if kind == "goto":
            SHOWS[deck_id] = m
        elif kind == "end":
            SHOWS.pop(deck_id, None)
        await STORE.broadcast(deck_id, {"t": "show", "deck": deck_id, "m": m}, skip=client.id)
        return
    if t == "question":
        text = str(msg.get("text") or "").strip()[:500]
        now = time.time()
        if not text or now - getattr(client, "asked", 0) < 3:
            await client.send({"t": "notice", "kind": "error", "text": "Write a question first." if not text else "Wait a moment before asking again."})
            return
        client.asked = now
        who = str(msg.get("name") or "").strip()[:40] or ("Guest" if getattr(client, "share", None) else client.name) or "Guest"
        q = {"t": "question", "deck": deck_id, "id": ids.short("q", 8), "name": who, "text": text, "at": now}
        QUESTIONS.setdefault(deck_id, []).append(q)
        del QUESTIONS[deck_id][:-200]
        for other in list(STORE.clients.values()):
            if deck_id in other.decks and not getattr(other, "share", None):
                try:
                    await other.send(q)
                except Exception:
                    pass
        await client.send({"t": "notice", "kind": "info", "text": "Question sent to the presenter."})
        return
    if t == "unsub":
        client.decks.discard(deck_id)
        if getattr(client, "active", None) == deck_id:
            client.active = None
        await STORE.broadcast(deck_id, {"t": "presence", "deck": deck_id, "client": client.id, "gone": True}, skip=client.id)
        STORE.close_if_idle(deck_id)
        return
    if t == "step":
        named = follow.begin("live") if STORE.agentish(client.id) else None
        try:
            result = await STORE.step(deck_id, msg.get("ops") or [], msg.get("label") or "Edit", "user", client.id, msg.get("coalesce"), msg.get("id"))
            if isinstance(result, dict) and result.get("dup"):
                await client.send({"t": "dup", "deck": deck_id, "id": msg.get("id"), "rev": result["rev"]})
        except (opsmod.OpError, KeyError, TypeError, IndexError) as exc:
            await client.send({"t": "reject", "deck": deck_id, "id": msg.get("id"), "error": str(exc)})
            try:
                await client.send(snapshot_message(deck_id, STORE.snapshot(deck_id), share))
            except KeyError:
                pass
        finally:
            if named is not None:
                follow.end(named)
        return
    if t in ("undo", "redo"):
        try:
            if t == "undo":
                done = await STORE.undo(deck_id, client.id, msg.get("scope") or "step")
            else:
                done = await STORE.redo(deck_id, client.id)
        except (opsmod.OpError, KeyError) as exc:
            await client.send({"t": "notice", "kind": "error", "text": f"Could not {t}: {exc}"})
            return
        if done is None:
            await client.send({"t": "notice", "kind": "info", "text": f"Nothing to {t}."})
        elif done.get("refused"):
            await client.send({"t": "notice", "kind": "info", "text": done["refused"]})
        return
    if t == "presence":
        if deck_id not in client.decks:
            return
        client.focus = (deck_id, msg.get("slide"))
        client.active = deck_id
        client.away = False
        await STORE.broadcast(deck_id, {"t": "presence", "deck": deck_id, "client": client.id, "name": client.name, "slide": msg.get("slide"), "sel": msg.get("sel")}, skip=client.id)
