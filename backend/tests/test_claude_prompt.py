import asyncio

from app.services import agent_lookup, claude_code, terminal

PROMPT = "hello there"


def test_the_chat_prompt_is_never_a_command_line_argument():
    token, path = claude_code.issue()
    try:
        argv = claude_code.chat_argv("/bin/claude", path, None)
        assert PROMPT not in " ".join(argv)
        assert " -p " in " ".join(argv)
    finally:
        claude_code.revoke(token)


def test_the_chat_prompt_reaches_the_program_on_standard_input(tmp_path, monkeypatch):
    program = tmp_path / "claude"
    program.write_text('#!/bin/sh\nseen="$(cat)"\nprintf \'{"type":"seen","stdin":"%s","args":"%s"}\\n\' "$seen" "$*"\n')
    program.chmod(0o755)
    found = agent_lookup.Found(program="claude", title="Claude Code", path=str(program), state="runs")
    monkeypatch.setattr(claude_code, "usable", lambda kind: found)
    monkeypatch.setattr(claude_code, "workdir", lambda: tmp_path)

    async def collect():
        return [ev async for ev in claude_code.stream_chat(PROMPT, None)]

    events = asyncio.run(collect())
    seen = next(ev for ev in events if ev.get("type") == "seen")
    assert seen["stdin"] == PROMPT
    assert PROMPT not in seen["args"]


def test_a_tab_started_through_the_command_interpreter_types_its_prompt(tmp_path, monkeypatch):
    found = agent_lookup.Found(program="claude", title="Claude Code", path="C:\\npm\\claude.cmd", state="runs")
    monkeypatch.setattr(claude_code, "usable", lambda kind: found)
    monkeypatch.setattr(claude_code, "workdir", lambda: tmp_path)
    monkeypatch.setattr(claude_code, "child_env", lambda path=None, extra=None: {})
    monkeypatch.setattr(agent_lookup, "windows", lambda platform=None: True)
    started, typed = {}, []

    class Opened:
        id = "t9"
        on_close: list = []

        def describe(self):
            return {"id": self.id}

    def open_session(cwd, cols, rows, title, argv, env, kind):
        started["argv"] = argv
        return Opened()

    monkeypatch.setattr(terminal, "open_session", open_session)
    monkeypatch.setattr(claude_code, "type_when_ready", lambda session, text: typed.append((session.id, text)))
    monkeypatch.setattr(terminal, "SESSIONS", {})
    claude_code.open_tab(PROMPT, fresh=True)
    assert PROMPT not in " ".join(started["argv"])
    assert typed == [("t9", PROMPT)]
