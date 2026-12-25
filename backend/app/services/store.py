import asyncio
import copy
import itertools
import json
import logging
import re
import shutil
import threading
import time
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path

from app.core import config, ids
from app.services import model, ops as opsmod
from app.services.media import store as media_store

COALESCE_SECONDS = 1.5
HISTORY_LIMIT = 400
SAVE_DELAY = 0.8
SAVE_RETRY_MAX = 30.0
log = logging.getLogger(__name__)
ACTIVITY_LIMIT = 2000
APPLIED_LIMIT = 2000
ACTIVITY_TRIM_BYTES = 900_000
TRASH_ENTRY = re.compile(r"(d_[A-Za-z0-9_]+)-(\d{1,12})")


class VersionUnreadable(ValueError):
    def __init__(self, message: str, missing: bool = False):
        super().__init__(message)
        self.missing = missing


@dataclass
class Step:
    id: str
    label: str
    origin: str
    client: str | None
    ops: list
    inverse: list
    at: float
    turn: str | None = None
    coalesce: str | None = None
    targets: frozenset = frozenset()


class Client:
    def __init__(self, cid: str, send, kind: str = "window", name: str = ""):
        self.id = cid
        self.send = send
        self.kind = kind
        self.name = name
        self.decks: set[str] = set()
        self.seen = time.monotonic()
        self.agents = False
        self.away = False
        self.pending: set[str] = set()


@dataclass
class Session:
    deck: dict
    rev: int = 0
    undo: list = field(default_factory=list)
    redo: list = field(default_factory=list)
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    save_task: asyncio.Task | None = None
    saved_rev: int = 0
    save_error: str = ""
    last_turn: str | None = None
    activity: list = field(default_factory=list)
    applied: deque = field(default_factory=deque)
    applied_set: set = field(default_factory=set)
    deleted: bool = False
    io: threading.Lock = field(default_factory=threading.Lock)

    def remember(self, step_id: str) -> None:
        if step_id in self.applied_set:
            return
        self.applied.append(step_id)
        self.applied_set.add(step_id)
        while len(self.applied) > APPLIED_LIMIT:
            self.applied_set.discard(self.applied.popleft())


def op_targets(ops: list) -> frozenset:
    out = set()
    for op in ops:
        path = op.get("path") or []
        if path[:1] == ["slides"] and len(path) >= 2 and isinstance(path[1], dict):
            if len(path) >= 4 and path[2] == "elements" and isinstance(path[3], dict):
                out.add(("slides", path[1].get("id"), path[3].get("id")))
            else:
                out.add(("slides", path[1].get("id")))
        else:
            ident = None
            if op.get("op") in ("ins", "del"):
                v = op.get("value")
                ident = v.get("id") if isinstance(v, dict) and v.get("id") is not None else op.get("id")
            out.add(("path", json.dumps(path, sort_keys=True, default=str), json.dumps(ident, default=str)))
    return frozenset(out)


def structural(ops: list) -> bool:
    for op in ops:
        path = op.get("path") or []
        if not path or (path[0] in ("id", "slides", "layouts", "masters") and len(path) <= 2):
            return True
        if len(path) == 3 and path[0] == "slides" and path[2] == "layout":
            return True
        if len(path) == 3 and path[0] == "layouts" and path[2] == "master":
            return True
    return False


def integrity(deck: dict) -> set:
    out = set()
    masters = [m.get("id") for m in deck.get("masters") or [] if isinstance(m, dict)]
    layouts = [x for x in deck.get("layouts") or [] if isinstance(x, dict)]
    slides = [x for x in deck.get("slides") or [] if isinstance(x, dict)]
    mset, lset = set(masters), {x.get("id") for x in layouts}
    if not masters:
        out.add(("nomaster", ""))
    for kind, seq in (("masters", masters), ("layouts", [x.get("id") for x in layouts]), ("slides", [x.get("id") for x in slides])):
        seen = set()
        for i in seq:
            if i in seen:
                out.add(("dup-" + kind, i))
            seen.add(i)
    for x in layouts:
        if x.get("master") not in mset:
            out.add(("layout-master", x.get("id")))
    for x in slides:
        if x.get("layout") not in lset:
            out.add(("slide-layout", x.get("id")))
    return out


def _dicts(seq) -> list:
    return [x for x in seq or [] if isinstance(x, dict)] if isinstance(seq, list) else []


def _all_ids(deck: dict) -> set:
    out: set = set()

    def add(x) -> None:
        if isinstance(x, dict) and x.get("id") is not None:
            out.add(str(x["id"]))

    def walk(elements) -> None:
        for e in _dicts(elements):
            add(e)
            if e.get("type") == "group":
                walk(e.get("children"))

    for key in ("masters", "layouts", "slides"):
        for h in _dicts(deck.get(key)):
            add(h)
            walk(h.get("elements"))
            for g in _dicts(h.get("guides")) + _dicts(h.get("animations")):
                add(g)
    for key in ("comments", "sections", "guides", "macros", "customShows"):
        for x in _dicts(deck.get(key)):
            add(x)
    comps = deck.get("components")
    for key, c in (comps.items() if isinstance(comps, dict) else []):
        out.add(str(key))
        if isinstance(c, dict):
            add(c)
            walk(c.get("children"))
    return out


def repair_ids(deck: dict, extra=None) -> int:
    fixed = 0
    masters = [x for x in deck.get("masters") or [] if isinstance(x, dict)]
    layouts = [x for x in deck.get("layouts") or [] if isinstance(x, dict)]
    slides = [x for x in deck.get("slides") or [] if isinstance(x, dict)]
    used = {str(x.get("id")) for x in (*masters, *layouts, *slides) if x.get("id") is not None}
    used |= {str(c.get("id")) for c in deck.get("comments") or [] if isinstance(c, dict) and c.get("id") is not None}
    used |= {str(c.get("id")) for c in deck.get("sections") or [] if isinstance(c, dict) and c.get("id") is not None}
    reserved = _all_ids(deck)
    for other in ([extra] if isinstance(extra, dict) else extra or []):
        reserved |= _all_ids(other)
    counter = ids.Counter(used | model.all_element_ids(deck) | reserved)

    def mint(old, default: str) -> str:
        m = re.match(r"[A-Za-z_]*", str(old) if old is not None else "")
        return counter.next((m.group(0) if m else "") or default)

    for default, seq in (("m", masters), ("l", layouts), ("s", slides)):
        seen = set()
        for x in seq:
            if x.get("id") in seen or x.get("id") is None:
                x["id"] = mint(x.get("id"), default)
                fixed += 1
            seen.add(x["id"])
    owner = {u: None for u in {str(x["id"]) for x in (*masters, *layouts, *slides)} | used}
    handled: set = set()

    def retarget(holder: dict, old, new) -> None:
        for a in holder.get("animations") or []:
            if isinstance(a, dict) and a.get("target") == old:
                a["target"] = new
        for c in deck.get("comments") or []:
            if isinstance(c, dict) and holder.get("id") is not None and c.get("slide") == holder.get("id") and c.get("element") == old:
                c["element"] = new

    for holder in (*masters, *layouts, *slides):
        for el in model.iter_elements(holder.get("elements") or []):
            if not isinstance(el, dict) or id(el) in handled:
                continue
            old = el.get("id")
            if old is not None and str(old) not in owner:
                owner[str(old)] = id(holder)
                continue
            ambiguous = old is not None and owner.get(str(old)) == id(holder)
            new = mint(old, "e")
            el["id"] = new
            owner[new] = id(holder)
            fixed += 1
            if old is not None and not ambiguous:
                retarget(holder, old, new)
            if old is not None and "diagram" in el and isinstance(el.get("children"), list):
                prefix = str(old) + "_"
                for ch in el["children"]:
                    cid = ch.get("id") if isinstance(ch, dict) else None
                    if cid is None or not str(cid).startswith(prefix):
                        continue
                    cand = new + "_" + str(cid)[len(prefix):]
                    if cand in counter.used:
                        continue
                    counter.used.add(cand)
                    ch["id"] = cand
                    owner[cand] = id(holder)
                    handled.add(id(ch))
                    fixed += 1
                    retarget(holder, cid, cand)
    return fixed


def integrity_reason(deck_id_changed: bool, new: set) -> str:
    if deck_id_changed:
        return "the step would change the deck id"
    kind, i = sorted(new, key=str)[0]
    if kind == "nomaster":
        return "the step would leave the deck without a master"
    if kind == "layout-master":
        return f"the step would leave layout {i} without a master"
    if kind == "slide-layout":
        return f"the step would leave slide {i} without a layout"
    return f"the step would duplicate the {kind[4:]} id {i}"


def without_file(deck: dict) -> dict:
    return {**deck, "meta": {k: v for k, v in (deck.get("meta") or {}).items() if k != "file"}}


NOTE_KEYS = ("notes", "spec")


def _without_notes(value):
    if isinstance(value, list):
        return [_without_notes(x) for x in value]
    return {k: v for k, v in value.items() if k not in NOTE_KEYS} if isinstance(value, dict) else value


def guest_deck(deck: dict, share: dict) -> dict:
    out = without_file(deck)
    return out if share.get("role") == "edit" else {**out, "slides": _without_notes(deck.get("slides") or [])}


def guest_ops(ops: list, share: dict) -> list:
    hide, out = share.get("role") != "edit", []
    for op in ops:
        path = op.get("path") or []
        if path[:2] == ["meta", "file"]:
            continue
        if path == ["meta"] and isinstance(op.get("value"), dict):
            op = {**op, "value": {k: v for k, v in op["value"].items() if k != "file"}}
        if hide and path[:1] == ["slides"]:
            if len(path) > 2 and path[2] in NOTE_KEYS:
                continue
            if len(path) <= 2 and "value" in op:
                op = {**op, "value": _without_notes(op["value"])}
        elif not path and isinstance(op.get("value"), dict):
            op = {**op, "value": guest_deck(op["value"], share)}
        out.append(op)
    return out


def deck_dir(deck_id: str) -> Path:
    if not deck_id.startswith("d_") or "/" in deck_id or ".." in deck_id:
        raise KeyError(deck_id)
    return config.decks_dir() / deck_id


def _write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp.replace(path)


def touched_slides(deck: dict, ops: list) -> list[str]:
    out: list[str] = []
    comments = {c.get("id"): c.get("slide") for c in deck.get("comments") or [] if isinstance(c, dict)}
    for op in ops:
        path = op.get("path") or []
        sid = None
        if path[:1] == ["slides"]:
            if len(path) >= 2 and isinstance(path[1], dict):
                sid = path[1].get("id")
            elif len(path) == 1 and op.get("op") == "ins" and isinstance(op.get("value"), dict):
                sid = op["value"].get("id")
            elif len(path) == 1 and op.get("id"):
                sid = op.get("id")
        elif path[:1] == ["comments"]:
            if len(path) >= 2 and isinstance(path[1], dict):
                sid = comments.get(path[1].get("id"))
            elif op.get("op") == "ins" and isinstance(op.get("value"), dict):
                sid = op["value"].get("slide")
        if isinstance(sid, str) and sid and sid not in out:
            out.append(sid)
            if len(out) >= 24:
                break
    return out


class Store:
    def __init__(self):
        self.sessions: dict[str, Session] = {}
        self.clients: dict[str, Client] = {}
        self._steps = itertools.count(1)
        self.agents: dict[str, float] = {}
        self.agent_keys: dict[str, str] = {}

    def seen_agent(self, name: str, key: str | None = None) -> bool:
        name = str(name or "").strip()
        if not name:
            return False
        fresh = name not in self.agents
        self.agents[name] = time.time()
        if key:
            if len(self.agent_keys) > 500:
                self.agent_keys.pop(next(iter(self.agent_keys)))
            self.agent_keys[key] = name
        return fresh

    def agent_names(self) -> list[str]:
        return sorted(self.agents, key=lambda n: -self.agents[n])[:12]

    def agentish(self, client: str | None) -> bool:
        if not client:
            return False
        if client in self.agent_keys:
            return True
        c = self.clients.get(client)
        return c is not None and c.kind not in ("window", "guest")

    def who(self, client: str | None, origin: str) -> str:
        if client and client in self.agent_keys:
            return self.agent_keys[client]
        c = self.clients.get(client or "")
        if c is not None and c.kind != "window" and c.name:
            return c.name
        if origin == "agent" and c is None:
            return "Agent"
        return str(config.read_settings().get("author") or "").strip() or "You"

    def _log(self, s: Session, sid: str, who: str, origin: str, label: str, slides: list[str]) -> None:
        s.activity.append({"id": sid, "at": model.now_iso(), "who": who, "origin": origin, "label": label, "slides": slides})
        if len(s.activity) > ACTIVITY_LIMIT:
            del s.activity[:-ACTIVITY_LIMIT]

    def _flush_activity(self, deck_id: str, s: Session) -> None:
        n = len(s.activity)
        if not n:
            return
        batch = s.activity[:n]
        del s.activity[:n]
        path = deck_dir(deck_id) / "activity.jsonl"
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("a", encoding="utf-8") as f:
                for e in batch:
                    f.write(json.dumps(e, ensure_ascii=False, separators=(",", ":")) + "\n")
            if path.stat().st_size > ACTIVITY_TRIM_BYTES:
                lines = path.read_text(encoding="utf-8").splitlines()[-ACTIVITY_LIMIT:]
                tmp = path.with_suffix(".tmp")
                tmp.write_text("\n".join(lines) + "\n", encoding="utf-8")
                tmp.replace(path)
        except OSError:
            pass

    def activity(self, deck_id: str, limit: int = 300, who: str | None = None) -> dict:
        rows: list[dict] = []
        try:
            path = deck_dir(deck_id) / "activity.jsonl"
            if path.is_file():
                for line in path.read_text(encoding="utf-8").splitlines():
                    try:
                        rows.append(json.loads(line))
                    except ValueError:
                        continue
        except (OSError, KeyError):
            pass
        s = self.sessions.get(deck_id)
        if s is not None:
            seen = {r.get("id") for r in rows[-50:]}
            rows.extend(copy.deepcopy([e for e in s.activity if e.get("id") not in seen]))
        people = sorted({str(r.get("who") or "") for r in rows if r.get("who")}, key=str.lower)
        if who:
            rows = [r for r in rows if r.get("who") == who]
        rows.reverse()
        return {"entries": rows[:max(1, min(int(limit or 300), ACTIVITY_LIMIT))], "people": people, "total": len(rows)}

    def library(self) -> list[dict]:
        out = []
        for d in config.decks_dir().iterdir():
            if not d.is_dir() or d.name.startswith("."):
                continue
            info = d / "info.json"
            try:
                item = json.loads(info.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                deck_file = d / "deck.json"
                if not deck_file.is_file():
                    continue
                try:
                    item = model.summary(json.loads(deck_file.read_text(encoding="utf-8")))
                    _write_json(info, item)
                except (OSError, ValueError):
                    continue
            item["thumb"] = (d / "thumb.webp").is_file()
            out.append(item)
        out.sort(key=lambda x: x.get("modified") or "", reverse=True)
        return out

    def exists(self, deck_id: str) -> bool:
        try:
            return deck_id in self.sessions or (deck_dir(deck_id) / "deck.json").is_file()
        except KeyError:
            return False

    def session(self, deck_id: str) -> Session:
        s = self.sessions.get(deck_id)
        if s is not None:
            return s
        path = deck_dir(deck_id) / "deck.json"
        if not path.is_file():
            raise KeyError(deck_id)
        deck = model.normalize(json.loads(path.read_text(encoding="utf-8")))
        for mid in model.media_ids({"masters": deck["masters"], "layouts": deck["layouts"]}) - set(deck["media"]):
            info = media_store().info(mid)
            if info:
                deck["media"][mid] = info
        s = Session(deck=deck)
        try:
            for x in json.loads((deck_dir(deck_id) / "steps.json").read_text(encoding="utf-8"))[-APPLIED_LIMIT:]:
                if isinstance(x, str):
                    s.remember(x)
        except (OSError, ValueError, TypeError):
            pass
        self.sessions[deck_id] = s
        return s

    def create(self, deck: dict) -> dict:
        deck = model.normalize(deck)
        while self.exists(deck["id"]):
            deck["id"] = ids.deck_id()
        self.sessions[deck["id"]] = Session(deck=deck)
        self.save_now(deck["id"])
        return deck

    def save_now(self, deck_id: str, snap: tuple | None = None) -> None:
        s = self.sessions.get(deck_id)
        if s is None:
            return
        rev, deck, applied = snap or (s.rev, copy.deepcopy(s.deck), list(s.applied))
        d = deck_dir(deck_id)
        with s.io:
            if s.deleted or self.sessions.get(deck_id) is not s or rev < s.saved_rev:
                return
            _write_json(d / "deck.json", deck)
            _write_json(d / "steps.json", applied)
            _write_json(d / "info.json", model.summary(deck))
            s.saved_rev = max(s.saved_rev, rev)
            s.save_error = ""
            self._flush_activity(deck_id, s)

    def _schedule_save(self, deck_id: str) -> None:
        s = self.sessions[deck_id]
        if s.save_task and not s.save_task.done():
            return

        async def later():
            await asyncio.sleep(SAVE_DELAY)
            pause, failed = SAVE_DELAY, False
            if s.rev == s.saved_rev:
                await self.tell_owner(deck_id, {"t": "saved", "deck": deck_id, "rev": s.saved_rev})
            while s.rev != s.saved_rev and not s.deleted and self.sessions.get(deck_id) is s:
                async with s.lock:
                    snap = (s.rev, copy.deepcopy(s.deck), list(s.applied))
                try:
                    await asyncio.to_thread(self.save_now, deck_id, snap)
                except OSError as exc:
                    log.warning("could not save %s: %s", deck_id, exc)
                    s.save_error = f"This deck is not saved. formdeck cannot write to {deck_dir(deck_id)} ({exc.strerror or exc}). It keeps trying."
                    if not failed:
                        failed = True
                        await self.tell_owner(deck_id, {"t": "saveFailed", "deck": deck_id, "rev": s.rev, "error": s.save_error})
                        await self.tell_owner(deck_id, {"t": "notice", "kind": "error", "text": s.save_error})
                    await asyncio.sleep(pause)
                    pause = min(pause * 2, SAVE_RETRY_MAX)
                    continue
                await self.tell_owner(deck_id, {"t": "saved", "deck": deck_id, "rev": snap[0]})
            if failed and s.rev == s.saved_rev:
                await self.tell_owner(deck_id, {"t": "saved", "deck": deck_id, "rev": s.saved_rev})
                if s.rev != s.saved_rev:
                    s.save_task = None
                    self._schedule_save(deck_id)
        try:
            s.save_task = asyncio.get_running_loop().create_task(later())
        except RuntimeError:
            self.save_now(deck_id)

    async def broadcast(self, deck_id: str, message: dict, skip: str | None = None) -> None:
        dead = []
        for c in list(self.clients.values()):
            if deck_id in c.decks and c.id != skip:
                try:
                    await c.send({**message, "ops": guest_ops(message["ops"], c.share)} if message.get("t") == "ops" and getattr(c, "share", None) else message)
                except Exception:
                    dead.append(c.id)
        for cid in dead:
            self.clients.pop(cid, None)

    async def tell_owner(self, deck_id: str, message: dict) -> None:
        for c in list(self.clients.values()):
            if deck_id in c.decks and not getattr(c, "share", None):
                try:
                    await c.send(message)
                except Exception:
                    self.clients.pop(c.id, None)

    async def broadcast_all(self, message: dict) -> None:
        for c in list(self.clients.values()):
            try:
                await c.send(message)
            except Exception:
                self.clients.pop(c.id, None)

    async def step(self, deck_id: str, ops: list, label: str = "Edit", origin: str = "user", client: str | None = None,
                   coalesce: str | None = None, step_id: str | None = None, turn: str | None = None, who: str | None = None) -> dict:
        s = self.session(deck_id)
        async with s.lock:
            if s.deleted:
                raise opsmod.OpError("the deck was deleted")
            if step_id and step_id in s.applied_set:
                return {"rev": s.rev, "step": step_id, "dup": True}
            if not model.step_values_ok(ops):
                raise opsmod.OpError("the change holds characters that a deck cannot take")
            check = structural(ops)
            before = integrity(s.deck) if check else set()
            deck_key = s.deck.get("id")
            inverse = opsmod.apply_all(s.deck, ops)
            fresh = integrity(s.deck) - before if check else set()
            idchanged = s.deck.get("id") != deck_key
            if fresh or idchanged:
                opsmod.apply_all(s.deck, inverse)
                raise opsmod.OpError(integrity_reason(idchanged, fresh))
            s.rev += 1
            sid = step_id or f"k{next(self._steps)}"
            s.remember(sid)
            now = time.monotonic()
            top = s.undo[-1] if s.undo else None
            slides = touched_slides(s.deck, ops) or touched_slides(s.deck, inverse)
            targets = op_targets(ops)
            if coalesce and top and top.coalesce == coalesce and top.client == client and now - top.at < COALESCE_SECONDS and top.targets == targets:
                top.ops = top.ops + ops
                top.inverse = inverse + top.inverse
                top.at = now
                last = s.activity[-1] if s.activity else None
                if last and last.get("id") == top.id:
                    last["at"] = model.now_iso()
                    last["slides"] = last["slides"] + [x for x in slides if x not in last["slides"]]
            else:
                s.undo.append(Step(sid, label, origin, client, list(ops), inverse, now, turn, coalesce, targets))
                del s.undo[:-HISTORY_LIMIT]
                who = who or self.who(client, origin)
                self._log(s, sid, who, origin, label, slides)
            s.redo.clear()
            s.deck.setdefault("meta", {})["modified"] = model.now_iso()
            message = {"t": "ops", "deck": deck_id, "rev": s.rev, "ops": ops, "client": client, "step": sid, "label": label, "origin": origin, "canUndo": True, "canRedo": False}
            if who:
                message["who"] = who
        self._schedule_save(deck_id)
        await self.broadcast(deck_id, message)
        if origin == "agent" or self.agentish(client):
            from app.services import follow
            follow.note_step(deck_id, ops, inverse, message.get("who") or self.who(client, "agent"))
        return {"rev": s.rev, "step": sid}

    async def undo(self, deck_id: str, client: str | None = None, scope: str = "step") -> dict | None:
        return await self._travel(deck_id, client, scope, back=True)

    async def redo(self, deck_id: str, client: str | None = None) -> dict | None:
        return await self._travel(deck_id, client, "step", back=False)

    async def _travel(self, deck_id: str, client: str | None, scope: str, back: bool) -> dict | None:
        s = self.session(deck_id)
        async with s.lock:
            if s.deleted:
                raise opsmod.OpError("the deck was deleted")
            source, target =(s.undo, s.redo) if back else (s.redo, s.undo)
            if not source:
                return None
            if scope == "turn" and not source[-1].turn and source[-1].origin != "agent":
                return {"refused": "The last change is not an agent's. Use Undo first."}
            batch = [source.pop()]
            if scope == "turn" and batch[0].turn:
                while source and source[-1].turn == batch[0].turn:
                    batch.append(source.pop())
            applied: list = []
            for st in batch:
                run = st.inverse if back else st.ops
                fresh = opsmod.apply_all(s.deck, run)
                if back:
                    st.ops = fresh
                else:
                    st.inverse = fresh
                applied.extend(run)
                target.append(st)
            s.rev += 1
            label = ("Undo " if back else "Redo ") + batch[0].label
            hid = f"k{next(self._steps)}"
            self._log(s, hid, self.who(client, "history"), "history", label, touched_slides(s.deck, applied))
            message = {"t": "ops", "deck": deck_id, "rev": s.rev, "ops": applied, "client": client, "step": hid, "label": label, "origin": "history",
                       "canUndo": bool(s.undo), "canRedo": bool(s.redo)}
        self._schedule_save(deck_id)
        await self.broadcast(deck_id, message)
        if self.agentish(client):
            from app.services import follow
            follow.note_step(deck_id, applied, [], self.who(client, "agent"))
        return {"rev": s.rev, "label": label, "count": len(batch)}

    def history(self, deck_id: str) -> dict:
        s = self.session(deck_id)
        return {"undo": [{"label": st.label, "origin": st.origin, "turn": st.turn} for st in s.undo[-50:]], "redo": [{"label": st.label} for st in s.redo[-50:]], "rev": s.rev}

    def snapshot(self, deck_id: str) -> dict:
        s = self.session(deck_id)
        return {"deck": s.deck, "rev": s.rev, "canUndo": bool(s.undo), "canRedo": bool(s.redo)}

    def close_if_idle(self, deck_id: str) -> None:
        if any(deck_id in c.decks for c in self.clients.values()):
            return
        s = self.sessions.get(deck_id)
        if s and s.rev == s.saved_rev:
            self.sessions.pop(deck_id, None)

    def delete(self, deck_id: str) -> None:
        s = self.sessions.pop(deck_id, None)
        d = deck_dir(deck_id)
        if s is not None:
            s.deleted = True
            task = s.save_task
            if task is not None and not task.done():
                try:
                    task.get_loop().call_soon_threadsafe(task.cancel)
                except RuntimeError:
                    pass
        with s.io if s is not None else threading.Lock():
            if d.is_dir():
                trash = config.decks_dir() / ".trash"
                trash.mkdir(exist_ok=True)
                dest = trash / f"{deck_id}-{int(time.time())}"
                shutil.move(str(d), str(dest))

    def _trash_entry(self, entry: str) -> Path:
        if not TRASH_ENTRY.fullmatch(entry or ""):
            raise KeyError(entry)
        p = config.decks_dir() / ".trash" / entry
        if not p.is_dir():
            raise KeyError(entry)
        return p

    def trash_list(self) -> list[dict]:
        root = config.decks_dir() / ".trash"
        out = []
        if not root.is_dir():
            return out
        for p in root.iterdir():
            m = TRASH_ENTRY.fullmatch(p.name)
            if not m or not p.is_dir():
                continue
            title, slides = "", None
            try:
                info = json.loads((p / "info.json").read_text(encoding="utf-8"))
                title, slides = info.get("title") or "", info.get("slides")
            except (OSError, ValueError):
                pass
            out.append({"entry": p.name, "id": m.group(1), "title": title or "Untitled deck", "slides": slides, "deletedAt": int(m.group(2)), "thumb": (p / "thumb.webp").is_file()})
        out.sort(key=lambda x: x["deletedAt"], reverse=True)
        return out

    def trash_restore(self, entry: str) -> dict:
        p = self._trash_entry(entry)
        deck_id = TRASH_ENTRY.fullmatch(entry).group(1)
        if self.exists(deck_id) or (config.decks_dir() / deck_id).exists():
            deck_id = ids.deck_id()
            while (config.decks_dir() / deck_id).exists():
                deck_id = ids.deck_id()
            deck_file = p / "deck.json"
            deck = json.loads(deck_file.read_text(encoding="utf-8"))
            deck["id"] = deck_id
            _write_json(deck_file, deck)
            (p / "info.json").unlink(missing_ok=True)
        shutil.move(str(p), str(config.decks_dir() / deck_id))
        return next((x for x in self.library() if x.get("id") == deck_id), {"id": deck_id})

    def trash_purge(self, entry: str | None = None) -> int:
        if entry is not None:
            shutil.rmtree(self._trash_entry(entry))
            return 1
        n = 0
        for x in self.trash_list():
            shutil.rmtree(config.decks_dir() / ".trash" / x["entry"], ignore_errors=True)
            n += 1
        return n

    def save_version(self, deck_id: str, name: str = "") -> dict:
        s = self.session(deck_id)
        vdir = deck_dir(deck_id) / "versions"
        vdir.mkdir(parents=True, exist_ok=True)
        n = 1 + max([int(p.stem) for p in vdir.glob("*.json") if p.stem.isdigit()] or [0])
        info = {"n": n, "name": name or f"Version {n}", "at": model.now_iso(), "slides": len(s.deck.get("slides", []))}
        _write_json(vdir / f"{n}.json", {"info": info, "deck": s.deck})
        return info

    def versions(self, deck_id: str) -> list[dict]:
        vdir = deck_dir(deck_id) / "versions"
        out = []
        for p in sorted(vdir.glob("*.json"), key=lambda p: int(p.stem) if p.stem.isdigit() else 0):
            try:
                out.append(json.loads(p.read_text(encoding="utf-8"))["info"])
            except (OSError, ValueError, KeyError):
                continue
        return out

    async def restore_version(self, deck_id: str, n: int, client: str | None = None) -> dict:
        p = deck_dir(deck_id) / "versions" / f"{int(n)}.json"
        try:
            old = json.loads(p.read_text(encoding="utf-8"))["deck"]
        except FileNotFoundError:
            raise VersionUnreadable("There is no such version.", missing=True) from None
        except (OSError, ValueError, KeyError, TypeError) as exc:
            raise VersionUnreadable(f"The file is damaged ({type(exc).__name__}).") from None
        if not isinstance(old, dict):
            raise VersionUnreadable("The file does not hold a deck.")
        cur = self.session(deck_id).deck
        model.scrub(old)
        repaired = repair_ids(old, cur)
        ops = [{"op": "set", "path": [k], "value": copy.deepcopy(old[k])} for k in ("title", "size", "theme", "masters", "layouts", "slides", "sections", "comments", "media") if k in old and old[k] != cur.get(k)]
        was, now = (old.get("meta") or {}).get("template"), (cur.get("meta") or {}).get("template")
        if was != now:
            ops.append({"op": "set", "path": ["meta", "template"], **({"value": was} if was is not None else {})})
        for k in ("customShows", "show", "components", "namedStyles", "namedColors", "guides", "macros"):
            if k in old and old[k] != cur.get(k):
                ops.append({"op": "set", "path": [k], "value": copy.deepcopy(old[k])})
            elif k not in old and k in cur:
                ops.append({"op": "set", "path": [k]})
        return {**await self.step(deck_id, ops, f"Restore {n}", "user", client), "repaired": repaired}


STORE = Store()
