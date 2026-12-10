import os
import platform
import re
import sys

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, PlainTextResponse

from app.core import config, window_key
from app.core.local_guard import from_window

router = APIRouter()
NOTICES_CAP = 16 * 1024 * 1024
UI_KEY = re.compile(r"^(formdeck[._][\w.:-]{1,100}|nodemode_ui_settings)$")


def _available(module: str) -> bool:
    try:
        __import__(module)
        return True
    except Exception:
        return False


@router.post("/window/key")
async def claim_window_key(request: Request) -> dict:
    if window_key.stdout_mode():
        raise HTTPException(404, "Not Found")
    try:
        body = await request.json()
    except ValueError:
        body = {}
    code = body.get("code") if isinstance(body, dict) else None
    if not window_key.STATE["claimed"] and not window_key.claim_printable():
        raise HTTPException(404, window_key.CLAIM_CLOSED)
    key = window_key.claim(code)
    if key is None:
        if window_key.STATE["claimed"] and isinstance(code, str) and code:
            raise HTTPException(409, "Another window already holds this engine's window key; use that window, or restart formdeck")
        raise HTTPException(403, window_key.CLAIM_CLOSED)
    return {"key": key}


@router.post("/window/cookie")
def window_cookie(request: Request) -> JSONResponse:
    window_key.require(request)
    out = JSONResponse({"ok": True})
    out.set_cookie(window_key.cookie_name(request.scope.get("server", ("", 0))[1] or 0), window_key.new_cookie(), httponly=True, samesite="strict", path=window_key.COOKIE_PATH)
    return out


@router.post("/window/ticket")
def window_ticket(request: Request) -> dict:
    window_key.require(request)
    return {"ticket": window_key.ticket()}


@router.get("/health")
def health() -> dict:
    return {"ok": True, "app": config.APP_NAME, "version": config.VERSION}


@router.get("/version")
def version() -> dict:
    return {"app": config.APP_NAME, "version": config.VERSION, "python": sys.version.split()[0], "platform": platform.system().lower()}


@router.get("/notices", response_class=PlainTextResponse)
def notices() -> str:
    try:
        with open(config.notices_path(), encoding="utf-8") as handle:
            text = handle.read(NOTICES_CAP + 1)
    except OSError:
        raise HTTPException(404, "The third-party notices are not in this build") from None
    if len(text) > NOTICES_CAP:
        raise HTTPException(500, "The third-party notices file is larger than expected")
    return text


@router.get("/capabilities")
def capabilities() -> dict:
    return {
        "pptx": _available("pptx"),
        "pdf": _available("pypdfium2"),
        "pdfTables": _available("pdfplumber"),
        "docx": _available("docx"),
        "xlsx": _available("openpyxl"),
        "pdfCompose": _available("reportlab"),
        "pdfTagged": _available("reportlab") and _available("pypdf"),
        "desktop": config.is_desktop(),
        "dataDir": str(config.data_dir()),
        "port": int(config.env("PORT") or config.BACKEND_PORT),
        "secondWindowClaim": window_key.STATE["secondClaim"],
    }


@router.get("/settings")
def get_settings(request: Request) -> dict:
    window_key.require(request)
    return config.read_settings()


@router.post("/settings")
def set_settings(patch: dict, request: Request) -> dict:
    if ("agentsAllowed" in patch or "agentsBlocked" in patch) and not from_window(request.headers.get("origin"), request.headers.get("host", ""), config.cors_origins()):
        raise HTTPException(403, "only formdeck's own window changes agent access")
    folders = patch.get("agentFolders")
    if "agentFolders" in patch and not (isinstance(folders, list) and len(folders) <= 50 and all(isinstance(f, str) and os.path.isabs(os.path.expanduser(f)) for f in folders)):
        raise HTTPException(400, "agentFolders is a list of absolute folder paths")
    allowed = {k: v for k, v in patch.items() if k in {"agentFolders", "agentsAllowed", "agentsBlocked", "author", "defaultTemplate", "autosave", "units", "recent", "lastTemplate", "dictionary", "proofingLanguage", "chat", "captions", "stock", "aiImages", "addins", "claude", "codexBin", "cursorBin", "antigravityBin", "keys", "defaultSize", "defaultFonts", "marquee", "pinned", "recentHidden", "ui", "posterSecondFrame", "agentLayoutIdeas", "crafterPlainThumbnails"} and (k not in ("claude", "keys", "defaultFonts") or isinstance(v, dict))}
    for key in ("pinned", "recentHidden"):
        if key in allowed:
            allowed[key] = [str(i)[:80] for i in allowed[key] if isinstance(i, str)][:500] if isinstance(allowed[key], list) else []
    if "ui" in allowed:
        ui = config.read_settings().get("ui")
        ui = dict(ui) if isinstance(ui, dict) else {}
        for k, v in (allowed["ui"] if isinstance(allowed["ui"], dict) else {}).items():
            if not UI_KEY.match(str(k)):
                continue
            if v is None:
                ui.pop(k, None)
            elif isinstance(v, str) and len(v) <= 65536:
                ui[k] = v
        allowed["ui"] = dict(list(ui.items())[-400:])
    if "marquee" in allowed:
        allowed["marquee"] = "enclose" if allowed["marquee"] == "enclose" else "touch"
    if "defaultSize" in allowed:
        allowed["defaultSize"] = str(allowed["defaultSize"] or "")[:20]
    if "defaultFonts" in allowed:
        allowed["defaultFonts"] = {f: str(allowed["defaultFonts"].get(f) or "").strip()[:80] for f in ("major", "minor")}
    if "keys" in allowed:
        allowed["keys"] = {str(cid)[:120]: [str(k)[:40] for k in combos][:4] for cid, combos in list(allowed["keys"].items())[:2000] if isinstance(combos, list)}
    if "claude" in allowed:
        allowed["claude"] = {f: str(allowed["claude"].get(f) or "").strip()[:4000] for f in ("bin", "folder", "firstMessage")}
    for key in ("codexBin", "cursorBin", "antigravityBin"):
        if key in allowed:
            allowed[key] = str(allowed[key] or "").strip()[:4000] if isinstance(allowed[key], str) else ""
    return config.write_settings(allowed)
