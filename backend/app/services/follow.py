import asyncio
import contextvars
import time

from app.services.store import STORE, touched_slides

GAP = 0.25
KEEP = 200
CALL: contextvars.ContextVar = contextvars.ContextVar("follow_call", default=None)
LAST: dict[str, dict] = {}
_sent: dict[str, float] = {}
_waiting: dict[str, asyncio.TimerHandle] = {}
_tasks: set = set()


def begin(tool: str) -> contextvars.Token:
    return CALL.set({"tool": tool, "noted": False, "quiet": False})


def end(token: contextvars.Token) -> None:
    CALL.reset(token)


def noted() -> bool:
    call = CALL.get()
    return bool(call and call["noted"])


def quiet(on: bool) -> None:
    call = CALL.get()
    if call is not None:
        call["quiet"] = on


def _slides(deck_id: str) -> list | None:
    try:
        return STORE.session(deck_id).deck.get("slides") or []
    except KeyError:
        return None


def _index(slides: list, slide_id) -> int | None:
    for i, s in enumerate(slides):
        if isinstance(s, dict) and s.get("id") == slide_id:
            return i
    return None


def current(deck_id: str) -> dict | None:
    ev = LAST.get(deck_id)
    slides = _slides(deck_id)
    if ev is None or slides is None:
        return None
    idx = _index(slides, ev["slide"])
    if idx is None:
        return None
    return {**ev, "index": idx}


def note(deck_id: str, slide_id, tool: str | None = None, agent: str | None = None) -> None:
    call = CALL.get()
    if call is not None and call["quiet"]:
        return
    slides = _slides(deck_id)
    if not slides:
        return
    idx = _index(slides, slide_id)
    if idx is None:
        return
    ev = {"t": "agent.focus", "deck": deck_id, "slide": slide_id, "index": idx, "tool": tool or (call or {}).get("tool") or "edit",
          "agent": agent or "agent", "at": int(time.time() * 1000)}
    LAST.pop(deck_id, None)
    LAST[deck_id] = ev
    while len(LAST) > KEEP:
        LAST.pop(next(iter(LAST)))
    if call is not None:
        call["noted"] = True
    _schedule(deck_id)


def note_step(deck_id: str, ops: list, inverse: list, agent: str | None = None) -> None:
    slides = _slides(deck_id)
    if not slides:
        return
    deck = STORE.session(deck_id).deck
    for sid in touched_slides(deck, ops):
        if _index(slides, sid) is not None:
            note(deck_id, sid, None, agent)
            return
    for op in ops:
        path = op.get("path") or []
        if path[:1] == ["slides"] and len(path) >= 2 and isinstance(path[1], int) and -len(slides) <= path[1] < len(slides):
            note(deck_id, slides[path[1]].get("id"), None, agent)
            return
    for op in inverse:
        if op.get("op") == "ins" and op.get("path") == ["slides"] and isinstance(op.get("index"), int):
            note(deck_id, slides[min(op["index"], len(slides) - 1)].get("id"), None, agent)
            return


def _schedule(deck_id: str) -> None:
    if deck_id in _waiting:
        return
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return
    wait = max(0.0, _sent.get(deck_id, -GAP) + GAP - loop.time())
    _waiting[deck_id] = loop.call_later(wait, _fire, deck_id)


def _fire(deck_id: str) -> None:
    _waiting.pop(deck_id, None)
    ev = current(deck_id)
    if ev is None:
        return
    loop = asyncio.get_running_loop()
    _sent[deck_id] = loop.time()
    task = loop.create_task(send(deck_id, ev))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)


def _watchers(deck_id: str) -> list:
    return [c for c in STORE.clients.values() if c.kind == "window" and not getattr(c, "share", None) and deck_id in c.decks]


async def send(deck_id: str, ev: dict, only=None) -> None:
    for c in [only] if only is not None else _watchers(deck_id):
        try:
            await c.send(ev)
        except Exception:
            continue
