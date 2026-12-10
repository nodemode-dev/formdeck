import hashlib
import hmac
import json
import re
import os
import secrets
import sys
import time
from collections.abc import Callable
from pathlib import Path

from fastapi import HTTPException, Request

from app.core.local_guard import EXTENSION_FILES

HEADER = "x-formdeck-window-key"
COOKIE = "formdeck-window"
COOKIE_PATH = "/api/"
COOKIE_SITES = ("same-origin", "none")
COOKIE_READS = (
    re.compile(r"/api/media/[a-z]{3}_[0-9a-f]{8,16}(/still)?"),
    re.compile(r"/api/exports/[^/]+"),
    re.compile(r"/api/decks/[A-Za-z0-9_-]+/(thumb|download)"),
    re.compile(r"/api/templates/[^/]+/download"),
    re.compile(r"/api/stock/thumb/[^/]+"),
    re.compile(r"/api/chat/[^/]+/events"),
)
PACKAGE_FILES = re.compile(r"/api/addins/[^/]+/files/.+")
LOOPBACK = ("127.0.0.1", "localhost", "[::1]", "::1")
STDOUT_ENV = "FORMDECK_WINDOW_KEY_STDOUT"
CLAIM_ENV = "FORMDECK_WINDOW_CLAIM_CODE"
CLAIM_PRINT_ENV = "FORMDECK_WINDOW_CLAIM_PRINT"
LINE = "formdeck-window-key: "
CLAIM_LINE = "formdeck window: open "
REFUSED = "Only the formdeck window can do this"
AGENT_REFUSED = ("formdeck's MCP server needs its agent key. Connect through formdeck's stdio bridge (./formdeck mcp), "
                 "or run ./formdeck agents install to set up Claude Code, Codex, Cursor and Antigravity.")
CLAIM_CLOSED = ("This engine hands its window key only to the window it opened. Open formdeck (the app, or the address "
                "./formdeck printed in its terminal).")
TICKET_LIFE = 30.0
READS = ("GET", "HEAD")
OPEN = ("/api/window/key", "/api/health", "/api/version")
AGENT_PATHS = ("/mcp",)
AGENT_READS = ("/api/commands", "/api/extensions/agent")
GUARDED = ("/api/",)
GUEST_SCOPE = "fd_share"


def _digest(value: str) -> bytes:
    return hashlib.sha256(value.encode("utf-8")).digest()


def _new_key() -> str:
    return secrets.token_urlsafe(32)


SESSION_FILE = "window-session.json"
KEY = _new_key()
_CLAIM_GIVEN = os.environ.pop(CLAIM_ENV, "").strip()
CLAIM_CODE = _CLAIM_GIVEN or secrets.token_urlsafe(18)
STATE = {"claimed": False, "secondClaim": False}
_DIGESTS: dict[str, bytes | None] = {"key": _digest(KEY), "cookie": None}
_SESSION: dict[str, Path | None] = {"path": None}
TICKETS: dict[str, float] = {}


def stdout_mode() -> bool:
    return os.environ.get(STDOUT_ENV) == "1"


def _same(given, digest: bytes) -> bool:
    return isinstance(given, str) and bool(given) and hmac.compare_digest(_digest(given), digest)


def valid(value) -> bool:
    return _same(value, _DIGESTS["key"])


def cookie_valid(value) -> bool:
    digest = _DIGESTS["cookie"]
    return digest is not None and _same(value, digest)


def new_cookie() -> str:
    value = secrets.token_urlsafe(32)
    _DIGESTS["cookie"] = _digest(value)
    _save()
    return value


def _save() -> None:
    target = _SESSION["path"]
    if target is None or not STATE["claimed"]:
        return
    record = {"code": _digest(CLAIM_CODE).hex(), **{k: v.hex() for k, v in _DIGESTS.items() if v is not None}}
    temp = target.with_name(f".{SESSION_FILE}.{secrets.token_hex(6)}")
    fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(record, handle)
        os.replace(temp, target)
    except OSError:
        temp.unlink(missing_ok=True)


def restore(data: Path) -> bool:
    if not _CLAIM_GIVEN or stdout_mode():
        return False
    target = Path(data) / SESSION_FILE
    _SESSION["path"] = target
    try:
        record = json.loads(target.read_text(encoding="utf-8"))
        if not hmac.compare_digest(bytes.fromhex(record["code"]), _digest(CLAIM_CODE)):
            target.unlink(missing_ok=True)
            return False
        _DIGESTS.update(key=bytes.fromhex(record["key"]), cookie=bytes.fromhex(record["cookie"]) if record.get("cookie") else None)
    except (OSError, ValueError, KeyError, TypeError):
        return False
    STATE["claimed"] = True
    return True


def require(request: Request) -> None:
    if not valid(request.headers.get(HEADER)):
        raise HTTPException(403, REFUSED)


def is_open(path: str) -> bool:
    return path in OPEN


def is_agent_path(path: str) -> bool:
    return any(path == p or path.startswith(p + "/") for p in AGENT_PATHS)


def claim_printable() -> bool:
    if stdout_mode():
        return False
    if os.environ.get(CLAIM_PRINT_ENV) == "1":
        return True
    try:
        return sys.stderr.isatty()
    except (AttributeError, ValueError):
        return False


def claim_line(base: str) -> str:
    return f"{CLAIM_LINE}{base}/#claim={CLAIM_CODE}"


def announce(base: str) -> bool:
    if not claim_printable():
        return False
    print(claim_line(base), file=sys.stderr, flush=True)
    return True


def claim(code=None) -> str | None:
    if not isinstance(code, str) or not code or not hmac.compare_digest(_digest(code), _digest(CLAIM_CODE)):
        return None
    if STATE["claimed"]:
        STATE["secondClaim"] = True
        return None
    STATE["claimed"] = True
    _save()
    return KEY


def ticket() -> str:
    now = time.monotonic()
    for old in [t for t, at in TICKETS.items() if now - at > TICKET_LIFE]:
        TICKETS.pop(old, None)
    value = secrets.token_urlsafe(24)
    TICKETS[value] = now
    return value


def spend(value) -> bool:
    if not isinstance(value, str) or not value:
        return False
    at = TICKETS.pop(value, None)
    return at is not None and time.monotonic() - at <= TICKET_LIFE


def _headers(scope) -> dict[str, str]:
    return {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}


def cookie_name(port: int) -> str:
    return f"{COOKIE}-{int(port)}"


def _port(scope) -> int:
    server = scope.get("server") or ("", 0)
    return int(server[1] or 0)


def _host_name(value: str) -> str:
    value = value.strip().lower()
    if value.startswith("["):
        return value[: value.find("]") + 1]
    return value.rsplit(":", 1)[0] if value.count(":") == 1 else value


def _cookie_read(scope, headers: dict[str, str]) -> bool:
    if headers.get("sec-fetch-site") not in COOKIE_SITES or _host_name(headers.get("host", "")) not in LOOPBACK:
        return False
    origin = headers.get("origin")
    if origin and _host_name(origin.split("://", 1)[-1]) not in LOOPBACK:
        return False
    path = str(scope.get("path", ""))
    return any(rule.fullmatch(path) for rule in COOKIE_READS) and cookie_valid(_cookie(headers, cookie_name(_port(scope))))


def _cookie(headers: dict[str, str], name: str) -> str | None:
    for part in headers.get("cookie", "").split(";"):
        key, _, value = part.strip().partition("=")
        if key == name:
            return value
    return None


def bearer(headers: dict[str, str]) -> str | None:
    scheme, _, value = headers.get("authorization", "").partition(" ")
    return value.strip() if scheme.lower() == "bearer" and value.strip() else None


class WindowKeyGuard:
    def __init__(self, app, tab_token: Callable[[dict[str, str]], bool] | None = None) -> None:
        self.app = app
        self.tab_token = tab_token

    def caller(self, scope) -> str | None:
        headers = _headers(scope)
        path = str(scope.get("path", ""))
        method = scope.get("method")
        if valid(headers.get(HEADER)):
            return "window"
        if is_agent_path(path):
            from app.core import agent_key

            if agent_key.valid(bearer(headers)):
                return "agent"
            if self.tab_token is not None and self.tab_token(headers):
                return "tab"
            return None
        if method in READS and _cookie_read(scope, headers):
            return "window"
        if method in READS and any(path == p or path.startswith(p + "/") for p in AGENT_READS):
            from app.core import agent_key

            if agent_key.valid(bearer(headers)):
                return "agent"
        return None

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        path = str(scope.get("path", ""))
        method = scope.get("method")
        if method == "OPTIONS" or is_open(path) or (method in READS and (scope.get(GUEST_SCOPE) or path.startswith(EXTENSION_FILES) or PACKAGE_FILES.fullmatch(path))):
            await self.app(scope, receive, send)
            return
        if not is_agent_path(path) and not path.startswith(GUARDED):
            await self.app(scope, receive, send)
            return
        who = self.caller(scope)
        if who is not None:
            await self.app({**scope, "formdeck_caller": who}, receive, send)
            return
        status, detail = (403, AGENT_REFUSED) if is_agent_path(path) else (403, REFUSED)
        body = json.dumps({"detail": detail}).encode("utf-8")
        await send({"type": "http.response.start", "status": status, "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
        await send({"type": "http.response.body", "body": body})
