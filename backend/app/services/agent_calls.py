import secrets
import time
from dataclasses import dataclass
from pathlib import Path

from starlette.responses import JSONResponse

from app.services import agent_paths

HEADER = "x-formdeck-agent-call"
SCOPE_KEY = "fd_agent_call"
LIFE = 600.0
REFUSED = "This request names an agent call formdeck did not start, or one that has ended."


@dataclass(frozen=True)
class Call:
    gate: agent_paths.Gate
    target: Path | None = None
    keep: bool = True
    parent: tuple[str, int, int] | None = None
    until: float = 0.0


_CALLS: dict[str, Call] = {}


def open(gate: agent_paths.Gate, *, target: Path | None = None, keep: bool = True, parent: tuple[str, int, int] | None = None, life: float = LIFE) -> str:
    now = time.monotonic()
    for old in [k for k, c in _CALLS.items() if c.until < now]:
        _CALLS.pop(old, None)
    value = secrets.token_urlsafe(24)
    _CALLS[value] = Call(gate, target, keep, parent, now + life)
    return value


def close(value: str) -> None:
    _CALLS.pop(value, None)


def find(value) -> Call | None:
    if not isinstance(value, str) or not value:
        return None
    call = _CALLS.get(value)
    if call is None or call.until < time.monotonic():
        return None
    return call


class AgentCallGate:
    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        raw = next((v.decode("latin-1") for k, v in scope.get("headers", []) if k.decode("latin-1").lower() == HEADER), None)
        if raw is None:
            await self.app(scope, receive, send)
            return
        call = find(raw)
        if call is None:
            await JSONResponse({"detail": REFUSED}, status_code=403)(scope, receive, send)
            return
        token = agent_paths.gate_with(call.gate)
        try:
            await self.app({**scope, SCOPE_KEY: call}, receive, send)
        finally:
            agent_paths.ungate(token)
