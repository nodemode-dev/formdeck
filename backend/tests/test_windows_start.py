import json

import pytest

from app.services import agent_lookup, claude_code

ENV = {"COMSPEC": "cmd.exe", "PATH": ""}
REFUSED = agent_lookup.CommandLineRefused
NPM_SHIM = ('@ECHO off\r\nGOTO start\r\n:find_dp0\r\nSET dp0=%~dp0\r\nEXIT /b\r\n:start\r\nSETLOCAL\r\nCALL :find_dp0\r\n\r\n'
            'IF EXIST "%dp0%\\node.exe" (\r\n  SET "_prog=%dp0%\\node.exe"\r\n) ELSE (\r\n  SET "_prog=node"\r\n'
            '  SET PATHEXT=%PATHEXT:;.JS;=;%\r\n)\r\n\r\nendLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  '
            '"%dp0%\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*\r\n')
PNPM_SHIM = ('@SETLOCAL\r\n@IF NOT DEFINED NODE_PATH (\r\n  @SET "NODE_PATH=C:\\pnpm\\global\\5\\node_modules"\r\n) ELSE (\r\n'
             '  @SET "NODE_PATH=%NODE_PATH%;C:\\pnpm\\global\\5\\node_modules"\r\n)\r\n@IF EXIST "%~dp0\\node.exe" (\r\n'
             '  "%~dp0\\node.exe"  "%~dp0\\global\\5\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*\r\n) ELSE (\r\n'
             '  @SET PATHEXT=%PATHEXT:;.JS;=;%\r\n  node  "%~dp0\\global\\5\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*\r\n)\r\n')
BUN_SHIM = '@"%~dp0\\bun.exe" "%~dp0\\install\\global\\node_modules\\claude\\cli.js" %*\r\n'


def windows_start(cmd):
    return agent_lookup.start_argv(cmd, ENV, "win32")


def _file(path, text=""):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


def test_the_shared_finder_is_the_family_version():
    assert agent_lookup.VERSION == "1.2.0"
    assert issubclass(REFUSED, OSError)


@pytest.mark.parametrize("word", ["line one\nline two", "tab\there\r", "bell\x07", "del\x7f", "100%", "%PATH%", 'say "hi"', 'a"b'])
def test_the_command_interpreter_refuses_words_it_would_read_its_own_way(tmp_path, word):
    with pytest.raises(REFUSED):
        windows_start([str(tmp_path / "claude.cmd"), "-p", word])


@pytest.mark.parametrize("word", ["a&b", "x|y", "<in", "out>", "^", "(x)", "wow!", "a & b", "keep (short) notes", "x | y", "wow !", 'say "hi" now', "100 %"])
def test_special_characters_are_refused_with_or_without_a_space(tmp_path, word):
    with pytest.raises(REFUSED, match="standard input or a file"):
        windows_start([str(tmp_path / "claude.bat"), word])


def test_plain_words_pass_to_the_interpreter_unchanged(tmp_path):
    words = [str(tmp_path / "claude.cmd"), "--append-system-prompt", "use **bold**, keep short notes. It's fine: a/b, c=d"]
    assert windows_start(words) == ["cmd.exe", "/c", *words]


def test_the_formdeck_notes_pass_the_interpreter_checks(tmp_path):
    for note in (claude_code.NOTE, claude_code.CHAT_NOTE):
        words = [str(tmp_path / "claude.cmd"), "--append-system-prompt", note]
        assert windows_start(words) == ["cmd.exe", "/c", *words]


def test_the_comspec_from_the_environment_starts_a_checked_batch_file(tmp_path):
    words = [str(tmp_path / "tool.bat"), "--version"]
    env = {"COMSPEC": r"C:\Windows\System32\cmd.exe", "PATH": ""}
    assert agent_lookup.start_argv(words, env, "win32") == [env["COMSPEC"], "/c", *words]
    with pytest.raises(REFUSED):
        agent_lookup.start_argv([*words, "a^b"], env, "win32")


def test_an_exe_is_started_directly_with_any_words(tmp_path):
    words = [str(tmp_path / "claude.exe"), "-p", 'two lines\nwith "quotes" & 100% (all) !']
    assert windows_start(words) == words


def test_an_npm_shim_runs_its_script_with_the_node_beside_it_without_the_interpreter(tmp_path):
    shim = _file(tmp_path / "claude.cmd", NPM_SHIM)
    script = _file(tmp_path / "node_modules" / "@anthropic-ai" / "claude-code" / "cli.js")
    node = _file(tmp_path / "node.exe")
    text = 'two lines\nwith "quotes" & 100%'
    assert windows_start([str(shim), "-p", text]) == [str(node), str(script), "-p", text]
    assert agent_lookup.shim_target(str(shim)) == [str(node), str(script)]


def test_a_pnpm_shim_runs_its_script_with_node(tmp_path, monkeypatch):
    shim = _file(tmp_path / "claude.CMD", PNPM_SHIM)
    script = _file(tmp_path / "global" / "5" / "node_modules" / "@anthropic-ai" / "claude-code" / "cli.js")
    elsewhere = str(tmp_path / "nodejs" / "node.exe")
    monkeypatch.setattr(agent_lookup.shutil, "which", lambda name, path=None: elsewhere if name == "node" else None)
    assert windows_start([str(shim), "-p", "a & b"]) == [elsewhere, str(script), "-p", "a & b"]


def test_a_bun_shim_runs_its_script_with_bun(tmp_path):
    shim = _file(tmp_path / "claude.cmd", BUN_SHIM)
    script = _file(tmp_path / "install" / "global" / "node_modules" / "claude" / "cli.js")
    bun = _file(tmp_path / "bun.exe")
    assert windows_start([str(shim), "-p", "100%"]) == [str(bun), str(script), "-p", "100%"]


def test_an_npm_shim_for_an_exe_runs_the_exe(tmp_path):
    shim = _file(tmp_path / "tool.cmd", '@ECHO off\r\n"%dp0%\\bin\\tool.exe"   %*\r\n')
    exe = _file(tmp_path / "bin" / "tool.exe")
    assert windows_start([str(shim), "--version"]) == [str(exe), "--version"]


def test_a_shim_whose_target_is_missing_falls_back_to_the_checked_interpreter(tmp_path, monkeypatch):
    monkeypatch.setattr(agent_lookup.shutil, "which", lambda name, path=None: None)
    shim = _file(tmp_path / "claude.cmd", NPM_SHIM)
    assert agent_lookup.shim_target(str(shim), ENV) is None
    assert windows_start([str(shim), "--version"]) == ["cmd.exe", "/c", str(shim), "--version"]
    with pytest.raises(REFUSED):
        windows_start([str(shim), "-p", "a\nb"])


def test_a_refused_start_reads_as_broken_not_as_a_crash(tmp_path):
    found = agent_lookup.Found(program="claude", title="Claude Code", path=str(tmp_path / "a&b" / "claude.cmd"), state="runs")
    agent_lookup.check(found, ENV, fresh=True, platform="win32")
    assert found.state == "broken"
    assert "command interpreter" in found.error


def test_a_resolved_shim_takes_its_tab_prompt_as_an_argument(tmp_path, monkeypatch):
    monkeypatch.setattr(agent_lookup.shutil, "which", lambda name, path=None: None)
    shim = _file(tmp_path / "claude.cmd", NPM_SHIM)
    monkeypatch.setattr(agent_lookup, "windows", lambda platform=None: True)
    assert claude_code.via_interpreter(str(shim))
    _file(tmp_path / "node_modules" / "@anthropic-ai" / "claude-code" / "cli.js")
    _file(tmp_path / "node.exe")
    assert not claude_code.via_interpreter(str(shim))


def test_a_program_path_with_a_space_takes_no_argument_with_a_space(tmp_path):
    program = str(tmp_path / "my tools" / "claude.cmd")
    assert windows_start([program, "--version"]) == ["cmd.exe", "/c", program, "--version"]
    for rest in (["--append-system-prompt", "keep short and plain"], [""]):
        with pytest.raises(REFUSED):
            windows_start([program, *rest])


@pytest.mark.parametrize("folder", ["a&b c", "tools (old)", "x@y z", "wow!", "50%", "a^b"])
def test_a_program_path_with_an_interpreter_character_is_refused(tmp_path, folder):
    with pytest.raises(REFUSED):
        windows_start([str(tmp_path / folder / "claude.cmd"), "--version"])


@pytest.mark.parametrize("name", ["claude.cmd.", "claude.BAT", "claude.cmd. .", "claude.cmd::$DATA"])
def test_a_batch_name_in_any_spelling_goes_through_the_checks(tmp_path, name):
    assert agent_lookup.batch_file(str(tmp_path / name))
    with pytest.raises(REFUSED):
        windows_start([str(tmp_path / name), "-p", "a\nb"])


def test_a_shim_is_not_followed_to_a_node_that_is_itself_a_batch_file(tmp_path, monkeypatch):
    shim = _file(tmp_path / "claude.cmd", NPM_SHIM)
    script = _file(tmp_path / "node_modules" / "@anthropic-ai" / "claude-code" / "cli.js")
    monkeypatch.setattr(agent_lookup.shutil, "which", lambda name, path=None: str(tmp_path / "bin" / "node.CMD"))
    with pytest.raises(REFUSED):
        windows_start([str(shim), "-p", "a\nb"])
    monkeypatch.setattr(agent_lookup.shutil, "which", lambda name, path=None: str(tmp_path / "bin" / "node.exe"))
    assert windows_start([str(shim), "-p", "a\nb"]) == [str(tmp_path / "bin" / "node.exe"), str(script), "-p", "a\nb"]


def test_the_terminal_launcher_starts_claude_through_the_shared_starter_on_windows(tmp_path, monkeypatch, capsys):
    import importlib.util
    import sys
    from pathlib import Path

    path = Path(__file__).resolve().parents[2] / "setup" / "claude_launch.py"
    spec = importlib.util.spec_from_file_location("formdeck_claude_launch_test", path)
    launch = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(launch)
    finder = launch.lookup()
    started = []
    found = finder.Found(program="claude", title="Claude Code", path=str(tmp_path / "claude.cmd"), state="runs")
    monkeypatch.setattr(launch, "lookup", lambda: finder)
    monkeypatch.setattr(finder, "find", lambda *a, **k: found)
    monkeypatch.setattr(finder, "check", lambda f, *a, **k: f)
    monkeypatch.setattr(finder, "windows", lambda platform=None: True)
    monkeypatch.setattr(launch.subprocess, "call", lambda cmd, env=None: started.append((cmd, Path(cmd[cmd.index("--mcp-config") + 1]).read_text(encoding="utf-8"))) or 0)
    assert launch.main([]) == 0
    cmd, settings = started[0]
    assert cmd[1:3] == ["/c", str(tmp_path / "claude.cmd")] and not any("{" in word for word in cmd)
    assert json.loads(settings)["mcpServers"]["formdeck"]["type"] == "stdio"
    assert not Path(cmd[cmd.index("--mcp-config") + 1]).exists()
    sys.modules.pop("formdeck_claude_launch_test", None)
