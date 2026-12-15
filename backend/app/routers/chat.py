import asyncio
import json

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse

from app.core import window_key
from app.routers.live import local_origin
from app.services import claude_code
from app.services.chat import convo as cv
from app.services.chat import engine, ideas, keys
from app.services.chat.providers import ProviderError


def _local(request: Request) -> None:
    if not local_origin(request.headers.get("origin")):
        raise HTTPException(403, "Origin not allowed")


router = APIRouter(prefix="/chat", dependencies=[Depends(_local)])


def _convo(cid: str) -> cv.Convo:
    if not cv.valid(cid):
        raise HTTPException(404, "There is no such conversation.")
    return cv.get(cid)


@router.get("/config")
def get_config() -> dict:
    return engine.public()


@router.get("/ideas/status")
def ideas_status() -> dict:
    return ideas.status()


@router.post("/ideas")
async def ideas_ask(body: dict) -> dict:
    try:
        return await ideas.ask(body)
    except ideas.IdeasError as exc:
        raise HTTPException(exc.status, exc.message)


@router.put("/key")
def put_key(body: dict) -> dict:
    provider = str(body.get("provider") or "")
    if provider not in keys.LEGACY_PROVIDERS:
        raise HTTPException(400, "Keys are stored for anthropic and openai only.")
    try:
        keys.put(provider, str(body.get("key") or ""))
    except keys.KeyStoreError as exc:
        raise HTTPException(409, str(exc))
    return keys.status()


@router.post("/test")
async def test(body: dict) -> dict:
    name = str(body.get("provider") or "")
    if name == "claudecode":
        found = claude_code.info(fresh=True)
        return {"ok": found["installed"], "message": f"Claude Code {found['version'] or ''} at {found['path']}".strip() if found["installed"] else found["said"], "models": ["sonnet", "opus", "haiku"]}
    try:
        prov = engine.make(name) if name in engine.PROVIDERS else None
    except ProviderError as exc:
        return {"ok": False, "message": str(exc), "models": []}
    if prov is None:
        return {"ok": True, "message": "The connected agent needs no setup.", "models": []}
    return await prov.test()


@router.get("/claude/sessions")
def claude_sessions(request: Request) -> dict:
    window_key.require(request)
    return {"sessions": claude_code.sessions(), "folder": str(claude_code.workdir())}


@router.post("/{cid}/adopt")
async def adopt(cid: str, body: dict) -> dict:
    c = _convo(cid)
    try:
        count = engine.adopt(c, str(body.get("session") or "").strip())
    except ProviderError as exc:
        raise HTTPException(409, str(exc))
    except LookupError as exc:
        raise HTTPException(404, str(exc))
    return {"session": c.claude_session, "messages": count}


@router.get("/{cid}")
def snapshot(cid: str) -> dict:
    c = _convo(cid)
    return {**c.snapshot(), "provider": engine.active_label(), "mode": engine.settings()["provider"], "claudeSession": getattr(c, "claude_session", None) or ""}


@router.get("/{cid}/events")
async def events(cid: str, request: Request) -> StreamingResponse:
    c = _convo(cid)
    q: asyncio.Queue = asyncio.Queue()
    first = json.dumps({**c.snapshot(), "provider": engine.active_label(), "mode": engine.settings()["provider"]}, ensure_ascii=False)
    c.subs.add(q)

    async def stream():
        try:
            yield f"data: {first}\n\n"
            while True:
                try:
                    event = await asyncio.wait_for(q.get(), 15)
                except asyncio.TimeoutError:
                    if await request.is_disconnected():
                        return
                    yield ": ping\n\n"
                    continue
                yield f"data: {event}\n\n"
        finally:
            c.subs.discard(q)

    return StreamingResponse(stream(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@router.post("/{cid}/send")
async def send(cid: str, body: dict) -> dict:
    c = _convo(cid)
    text = str(body.get("text") or "").strip()
    if not text:
        raise HTTPException(400, "Write a message first.")
    try:
        msg = await engine.send(c, text, None if cid == cv.GENERAL else cid)
    except ProviderError as exc:
        raise HTTPException(409, str(exc))
    return {"id": msg["id"]}


@router.post("/{cid}/stop")
async def stop(cid: str) -> dict:
    await engine.stop(_convo(cid))
    return {"ok": True}


@router.delete("/{cid}")
async def clear(cid: str) -> dict:
    c = _convo(cid)
    await engine.stop(c)
    c.clear()
    return {"ok": True}
