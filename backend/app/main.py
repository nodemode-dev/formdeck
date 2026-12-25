import asyncio
import json
import logging
import mimetypes
import os
import re
import secrets
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from app.core import agent_key, config, window_key
from app.core.local_guard import LocalGuard
from app.core.window_key import WindowKeyGuard
from app.routers import addins, ai_images, captions, chat, commands, decks, exports, extensions, intake, live, mcp, media, share, stock, system, terminal, workbooks
from app.routers import background
from app.services import claude_code, relay
from app.services import agent_calls
from app.services import share as sharing
from app.services import terminal as terminals
from app.services.chat import keys as chat_keys
from app.services.store import STORE

mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")


def _write_discovery() -> None:
    port = int(config.env("PORT") or config.BACKEND_PORT)
    info = {"port": port, "pid": os.getpid(), "version": config.VERSION, "desktop": config.is_desktop(), "started": time.time()}
    try:
        config.discovery_path().write_text(json.dumps(info), encoding="utf-8")
    except OSError:
        pass


def _clear_discovery() -> None:
    try:
        info = json.loads(config.discovery_path().read_text(encoding="utf-8"))
        if info.get("pid") == os.getpid():
            config.discovery_path().unlink()
    except (OSError, ValueError):
        pass


def save_open_decks() -> None:
    for deck_id, session in list(STORE.sessions.items()):
        if session.rev == session.saved_rev:
            continue
        try:
            STORE.save_now(deck_id)
        except Exception as exc:
            logging.getLogger("formdeck").warning("could not save %s on the way out: %s", deck_id, exc)


@asynccontextmanager
async def lifespan(this: FastAPI):
    _write_discovery()
    try:
        chat_keys.start()
    except chat_keys.KeyStoreError as exc:
        logging.getLogger("formdeck").warning("saved provider keys cannot be used: %s", exc)
    agent_key.issue(config.data_dir())
    window_key.restore(config.data_dir())
    window_key.announce(config.env("WINDOW_URL") or f"http://127.0.0.1:{int(config.env('PORT') or config.BACKEND_PORT)}")
    claude_code.sweep()
    terminals.bind(asyncio.get_running_loop())
    try:
        await sharing.apply(this)
    except OSError:
        pass
    await relay.apply(this)
    yield
    save_open_decks()
    await relay.stop()
    await sharing.stop()
    terminals.close_all()
    claude_code.revoke_all()
    agent_key.withdraw()
    _clear_discovery()


app = FastAPI(title=config.APP_NAME, version=config.VERSION, lifespan=lifespan)
app.add_middleware(agent_calls.AgentCallGate)
app.add_middleware(WindowKeyGuard, tab_token=lambda headers: claude_code.is_inapp(headers.get(claude_code.INAPP_HEADER)))
app.add_middleware(CORSMiddleware, allow_origins=config.cors_origins(), allow_methods=["*"], allow_headers=["*"])
app.add_middleware(share.ShareGate)
app.add_middleware(LocalGuard, origins=config.cors_origins(), skip=sharing.is_lan)
app.include_router(share.router)
app.include_router(system.router, prefix="/api")
app.include_router(decks.router, prefix="/api")
app.include_router(media.router, prefix="/api")
app.include_router(background.router, prefix="/api")
app.include_router(intake.router, prefix="/api")
app.include_router(exports.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(ai_images.router, prefix="/api")
app.include_router(captions.router, prefix="/api")
app.include_router(stock.router, prefix="/api")
app.include_router(workbooks.router, prefix="/api")
app.include_router(addins.router, prefix="/api")
app.include_router(commands.router)
app.include_router(extensions.router)
app.include_router(terminal.router)
app.include_router(live.router)
app.include_router(mcp.router)

def page_policy(nonce: str, host: str) -> str:
    live = f" ws://{host} wss://{host}" if re.fullmatch(r"(\[[0-9a-fA-F:.]+\]|[A-Za-z0-9._-]+)(:\d{1,5})?", host) else ""
    return (
        f"default-src 'self'; script-src 'self' 'nonce-{nonce}' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data: blob:; "
        f"connect-src 'self'{live} data: blob: ipc: http://ipc.localhost; worker-src 'self' blob:; frame-src 'self' blob:; "
        "object-src 'none'; base-uri 'none'; form-action 'self'"
    )


_dist = config.dist_dir()
if _dist is not None:
    @app.get("/", include_in_schema=False)
    @app.get("/index.html", include_in_schema=False)
    def _index(request: Request) -> HTMLResponse:
        nonce = secrets.token_urlsafe(18)
        html = (_dist / "index.html").read_text(encoding="utf-8").replace("<script>", f'<script nonce="{nonce}">')
        ui = config.read_settings().get("ui")
        if request.client and request.client.host in ("127.0.0.1", "::1") and isinstance(ui, dict) and ui:
            seed = json.dumps({k: v for k, v in ui.items() if isinstance(v, str)}).replace("<", "\\u003c")
            html = html.replace("<head>", f'<head><script nonce="{nonce}">try{{var u={seed};for(var k in u)if(localStorage.getItem(k)===null)localStorage.setItem(k,u[k]);}}catch(e){{}}</script>', 1)
        return HTMLResponse(html, headers={"cache-control": "no-store", "content-security-policy": page_policy(nonce, request.headers.get("host", ""))})

    app.mount("/", StaticFiles(directory=str(_dist), html=True), name="frontend")
