import asyncio
import hmac
import json
import os
import secrets
import threading
import time
from pathlib import Path

from app.core import config
from app.services import agent_lookup, terminal

KEEP_ENV = agent_lookup.KEEP_ENV
OVERRIDES = {"claude": ("FORMDECK_CLAUDE_BIN",), "codex": ("FORMDECK_CODEX_BIN",), "cursor": ("FORMDECK_CURSOR_BIN",), "antigravity": ("FORMDECK_ANTIGRAVITY_BIN",), "grok": ("FORMDECK_GROK_BIN",), "opencode": ("FORMDECK_OPENCODE_BIN",), "ollama": ("FORMDECK_OLLAMA_BIN",)}
SETTINGS = {"codex": "codexBin", "cursor": "cursorBin", "antigravity": "antigravityBin", "grok": "grokBin"}
OTHERWISE = "give its path in Preferences"
SHELL_WAIT = 10.0
CHECK_WAIT = 15.0
INSTALL = "Claude Code is not installed: install it from https://claude.com/claude-code, run claude once in a terminal to sign in, then open it here again."
TOKENS: dict[str, Path | None] = {}
TOKEN_NAMES: dict[str, str] = {}
FILES: dict[str, list[Path]] = {}
BESIDE = ".formdeck-agent"
PASTE = ("\x1b[200~", "\x1b[201~")
TOKEN_DIR = "AgentTokens"
INAPP_HEADER = "x-formdeck-inapp"
INAPP_NAME = "Claude Code in formdeck"
NOTE = ("You are Claude Code running inside formdeck, the presentation editor open on this computer. "
        "Work on decks with the formdeck MCP server's tools: start with get_context, read formdeck://guide for the slide script, "
        "and use render_slides and lint_deck to look before and after a change. Every editor command is also reachable: "
        "list_commands finds one by words, run_command runs it in the window as one undo step. "
        "The person sees every change happen in the window. Use the formdeck-harness skill when it is available.")
CHAT_NOTE = (NOTE + " You are answering in formdeck's chat panel, which shows Markdown to people who may never have used a terminal: "
             "write short paragraphs, use **bold** for slide and setting names, say what you changed in plain words, and batch edits into few tool calls.")
_cache: dict = {"at": 0.0, "value": None}


def prefs() -> dict:
    raw = config.read_settings().get("claude")
    return raw if isinstance(raw, dict) else {}


def _pref(key: str) -> str:
    value = prefs().get(key)
    return value.strip() if isinstance(value, str) else ""


def setting(kind: str) -> str | None:
    if kind == "claude":
        return _pref("bin")
    key = SETTINGS.get(kind)
    if key is None:
        return None
    value = config.read_settings().get(key)
    return value.strip() if isinstance(value, str) else ""


def otherwise(kind: str) -> str:
    return OTHERWISE if setting(kind) is not None else ""


def child_env(path: str | None = None, extra: dict | None = None) -> dict:
    env = agent_lookup.child_env(path, base=terminal.base_env(), extra=extra, shell_timeout=SHELL_WAIT)
    env.setdefault("ENABLE_TOOL_SEARCH", "false")
    return env


def on_android(kind: str) -> str:
    title = agent_lookup.PROGRAMS[kind]["title"] if kind in agent_lookup.PROGRAMS else kind
    return config.not_on_android(f"The {title} program", "Agents that run in Termux are in the agent dock's Termux tab.")


def located(kind: str, fresh: bool = False) -> agent_lookup.Found:
    if config.on_android():
        return agent_lookup.Found(kind, agent_lookup.PROGRAMS[kind]["title"] if kind in agent_lookup.PROGRAMS else kind, error=on_android(kind))
    found = agent_lookup.find(kind, setting=setting(kind), override_vars=OVERRIDES.get(kind, ()), shell_timeout=SHELL_WAIT, fresh=fresh)
    return agent_lookup.check(found, child_env(found.path), CHECK_WAIT, fresh)


def usable(kind: str) -> agent_lookup.Found:
    found = located(kind)
    return found if found.state == "runs" else located(kind, fresh=True)


def said(found: agent_lookup.Found) -> str:
    if config.on_android():
        return on_android(found.program)
    return agent_lookup.sentence(found, agent_lookup.install(found.program), otherwise(found.program))


def _runnable(path: str) -> bool:
    return agent_lookup.runnable(path)


def cli() -> str | None:
    return located("claude").path


def info(fresh: bool = False) -> dict:
    if not fresh and _cache["value"] is not None and time.time() - _cache["at"] < 60:
        return _cache["value"]
    found = located("claude", fresh)
    _cache["value"], _cache["at"] = agent_lookup.answer(found, agent_lookup.install("claude"), OTHERWISE) | ({"said": on_android("claude")} if config.on_android() else {}), time.time()
    return _cache["value"]


def issue() -> tuple[str, str]:
    token = secrets.token_urlsafe(32)
    folder = config.data_dir() / TOKEN_DIR
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    path = folder / f"mcp-{secrets.token_hex(8)}.json"
    body = json.dumps({"mcpServers": {"formdeck_tab": {"type": "http", "url": terminal.engine_url() + "/mcp", "headers": {INAPP_HEADER: token}}}})
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(body)
    TOKENS[token] = path
    return token, str(path)


def issue_plain(name: str) -> str:
    token = secrets.token_urlsafe(32)
    TOKENS[token] = None
    TOKEN_NAMES[token] = name
    return token


def revoke(token: str) -> None:
    TOKEN_NAMES.pop(token, None)
    path = TOKENS.pop(token, None)
    for gone in ([path] if path is not None else []) + FILES.pop(token, []):
        try:
            gone.unlink()
            if gone.parent.name == BESIDE:
                gone.parent.rmdir()
        except OSError:
            pass


def _private_file(path: Path, text: str) -> Path:
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(text)
    return path


def note_file(token: str, text: str = NOTE) -> str:
    folder = config.data_dir() / TOKEN_DIR
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    path = _private_file(folder / f"note-{secrets.token_hex(8)}.txt", text)
    FILES.setdefault(token, []).append(path)
    return str(path)


def spaced(word: str) -> bool:
    return any(c in word for c in " \t")


def beside(folder: Path, token: str, *paths: str) -> list[str]:
    home = folder / BESIDE
    home.mkdir(mode=0o700, exist_ok=True)
    out = []
    for path in paths:
        source = Path(path) if Path(path).is_absolute() else folder / path
        copy = _private_file(home / f"{secrets.token_hex(8)}{source.suffix}", source.read_text(encoding="utf-8"))
        FILES.setdefault(token, []).append(copy)
        out.append(os.path.join(BESIDE, copy.name))
    return out


def windows_words(path: str, mcp_file: str, token: str, folder: Path, text: str = NOTE) -> tuple[str, str, str]:
    note = note_file(token, text)
    path, mcp_file, note = agent_lookup.short_name(path), agent_lookup.short_name(mcp_file), agent_lookup.short_name(note)
    if spaced(mcp_file) or spaced(note):
        mcp_file, note = beside(folder, token, mcp_file, note)
    return path, mcp_file, note


def pasted(text: str) -> str:
    return PASTE[0] + text + PASTE[1] + "\r"


def type_when_ready(session: terminal.Session, text: str, limit: float = 45.0) -> None:
    def wait() -> None:
        started, seen, still = time.time(), "", 0.0
        while session.alive and time.time() - started < limit:
            time.sleep(0.3)
            now = session.scrollback()[-2000:]
            still = still + 0.3 if now and now == seen else 0.0
            seen = now
            if still >= 1.5:
                terminal.write(session.id, pasted(text))
                return
    threading.Thread(target=wait, name=f"first-message-{session.id}", daemon=True).start()


def revoke_all() -> None:
    for token in list(TOKENS):
        revoke(token)


def sweep() -> None:
    folder = config.data_dir() / TOKEN_DIR
    for stale in [*folder.glob("mcp-*.json"), *folder.glob("note-*.txt")] if folder.is_dir() else []:
        try:
            stale.unlink()
        except OSError:
            pass


def is_inapp(value) -> bool:
    if not isinstance(value, str) or not value:
        return False
    for token in list(TOKENS):
        if hmac.compare_digest(value.encode("utf-8"), token.encode("utf-8")):
            _forget_file(token)
            return True
    return False


def _forget_file(token: str) -> None:
    path = TOKENS.get(token)
    if path is None:
        return
    TOKENS[token] = None
    try:
        path.unlink()
    except OSError:
        pass


def inapp_name(value) -> str:
    if isinstance(value, str) and value:
        for token, name in list(TOKEN_NAMES.items()):
            if hmac.compare_digest(value.encode("utf-8"), token.encode("utf-8")):
                return name
    return INAPP_NAME


def workdir() -> Path:
    raw = _pref("folder") or (config.env("AGENT_DIR") or "").strip()
    folder = Path(raw).expanduser() if raw else config.data_dir() / "Agent"
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def project_dir() -> Path:
    root = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude").expanduser()
    return root / "projects" / "".join(ch if ch.isalnum() else "-" for ch in str(workdir().resolve()))


def transcript(sid: str) -> list[dict]:
    if not sid or not all(ch.isalnum() or ch == "-" for ch in sid):
        return []
    try:
        lines = (project_dir() / f"{sid}.jsonl").read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return []
    out: list[dict] = []
    for line in lines:
        try:
            ev = json.loads(line)
        except ValueError:
            continue
        if not isinstance(ev, dict) or ev.get("type") not in ("user", "assistant") or ev.get("isSidechain") or ev.get("isMeta"):
            continue
        content = (ev.get("message") or {}).get("content")
        blocks = content if isinstance(content, list) else [{"type": "text", "text": content}] if isinstance(content, str) else []
        for b in blocks:
            if not isinstance(b, dict):
                continue
            if b.get("type") == "text" and str(b.get("text") or "").strip() and not str(b["text"]).lstrip().startswith("<"):
                out.append({"role": ev["type"], "text": str(b["text"]).strip()})
            elif b.get("type") == "tool_use" and ev["type"] == "assistant" and b.get("name") != "ToolSearch":
                out.append({"role": "tool", "name": str(b.get("name") or ""), "args": b.get("input") if isinstance(b.get("input"), dict) else {}})
    return out


def sessions(limit: int = 20) -> list[dict]:
    folder = project_dir()
    try:
        files = sorted(folder.glob("*.jsonl"), key=lambda p: p.stat().st_mtime, reverse=True)[:limit]
    except OSError:
        return []
    items = []
    for f in files:
        msgs = transcript(f.stem)
        first = next((m["text"] for m in msgs if m["role"] == "user"), "")
        items.append({"id": f.stem, "modified": f.stat().st_mtime, "title": first.split("\n\n(The person has deck")[0].split("\n\n(No deck is open")[0][:90], "messages": len(msgs)})
    return items


def _wrap(cmd: list[str]) -> list[str]:
    return agent_lookup.start_argv(cmd)


def via_interpreter(path: str) -> bool:
    return agent_lookup.windows() and agent_lookup.batch_file(path) and not agent_lookup.shim_target(path)


def _note_words(text: str, note: str | None) -> list[str]:
    return ["--append-system-prompt-file", note] if note else ["--append-system-prompt", text]


def tab_argv(path: str, mcp_file: str, prompt: str | None, resume: str | None = None, note: str | None = None) -> list[str]:
    cmd = [path, "--mcp-config", mcp_file, "--allowedTools", "mcp__formdeck_tab", *_note_words(NOTE, note)]
    if resume:
        cmd += ["--resume", resume]
    if prompt and not via_interpreter(path):
        cmd.append(prompt)
    return _wrap(cmd)


def launch_tab(path: str, prompt: str | None, resume: str | None, mcp_file: str, token: str, folder: Path) -> tuple[list[str], str | None]:
    later = prompt if prompt and via_interpreter(path) else None
    try:
        return tab_argv(path, mcp_file, prompt, resume), later
    except agent_lookup.CommandLineRefused:
        if not agent_lookup.windows():
            raise
    path, mcp_file, note = windows_words(path, mcp_file, token, folder)
    try:
        return tab_argv(path, mcp_file, prompt, resume, note), later
    except agent_lookup.CommandLineRefused:
        if not prompt or later:
            raise
    return tab_argv(path, mcp_file, None, resume, note), prompt


def chat_argv(path: str, mcp_file: str, session: str | None, model: str = "", note: str | None = None) -> list[str]:
    cmd = [path, "-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
           "--mcp-config", mcp_file, "--allowedTools", "mcp__formdeck_tab", *_note_words(CHAT_NOTE, note)]
    if model:
        cmd += ["--model", model]
    if session:
        cmd += ["--resume", session]
    return _wrap(cmd)


def launch_chat(path: str, mcp_file: str, session: str | None, model: str, token: str, folder: Path) -> list[str]:
    try:
        return chat_argv(path, mcp_file, session, model)
    except agent_lookup.CommandLineRefused:
        if not agent_lookup.windows():
            raise
    path, mcp_file, note = windows_words(path, mcp_file, token, folder, CHAT_NOTE)
    return chat_argv(path, mcp_file, session, model, note)


def status() -> dict:
    tab = next((s.describe() for s in terminal.SESSIONS.values() if s.kind == "claude" and s.alive), None)
    chosen = _pref("bin")
    note = f"{chosen} is not a program formdeck can run, so it uses the one found on this computer." if chosen and not _runnable(chosen) else ""
    try:
        folder = str(workdir())
    except OSError as exc:
        folder, note = "", f"The agent folder cannot be created: {exc.strerror or exc}"
    return info(fresh=True) | {"folder": folder, "terminal": tab, "binNote": note, "firstMessage": _pref("firstMessage")}


def open_tab(prompt: str | None = None, cols: int = 100, rows: int = 30, fresh: bool = False, resume: str | None = None) -> dict:
    running = next((s for s in terminal.SESSIONS.values() if s.kind == "claude" and s.alive), None)
    if running is not None and not fresh and not resume:
        if prompt:
            terminal.write(running.id, pasted(prompt))
        return running.describe()
    found = usable("claude")
    if found.state != "runs":
        raise LookupError(said(found))
    prompt = prompt or _pref("firstMessage") or None
    title = "Claude Code (from Chat)" if resume else "Claude Code"
    token, mcp_file = issue()
    try:
        folder = workdir()
        cmd, later = launch_tab(found.path, prompt, resume, mcp_file, token, folder)
        session = terminal.open_session(str(folder), cols, rows, title, cmd, child_env(found.path), "claude")
    except BaseException:
        revoke(token)
        raise
    session.on_close.append(lambda: revoke(token))
    if later:
        type_when_ready(session, later)
    return session.describe()


async def stream_chat(text: str, session: str | None, model: str = ""):
    found = usable("claude")
    if found.state != "runs":
        raise LookupError(said(found))
    token, mcp_file = issue()
    try:
        folder = workdir()
        proc = await asyncio.create_subprocess_exec(*launch_chat(found.path, mcp_file, session, model, token, folder), cwd=str(folder), env=child_env(found.path),
                                                    stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
                                                    limit=16 * 1024 * 1024)
    except BaseException:
        revoke(token)
        raise
    tail: list[str] = []

    async def drain() -> None:
        assert proc.stderr is not None
        async for raw in proc.stderr:
            tail.append(raw.decode("utf-8", "replace").rstrip())
            del tail[:-15]

    errs = asyncio.create_task(drain())
    try:
        assert proc.stdin is not None and proc.stdout is not None
        try:
            proc.stdin.write(text.encode("utf-8"))
            await proc.stdin.drain()
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            proc.stdin.close()
        async for raw in proc.stdout:
            try:
                ev = json.loads(raw.decode("utf-8", "replace"))
            except ValueError:
                continue
            if isinstance(ev, dict):
                yield ev
        await proc.wait()
        if proc.returncode not in (0, None):
            yield {"type": "formdeck_exit", "code": proc.returncode, "tail": tail[-3:]}
    finally:
        if proc.returncode is None:
            proc.terminate()
            try:
                await asyncio.wait_for(proc.wait(), 5)
            except asyncio.TimeoutError:
                proc.kill()
        errs.cancel()
        revoke(token)
