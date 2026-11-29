import pytest

from app.services import agent_lookup, claude_code

ENV = {"COMSPEC": "cmd.exe", "PATH": ""}
NPM_SHIM = '@ECHO off\r\nGOTO start\r\n:start\r\nSETLOCAL\r\nendLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*\r\n'


def windows_start(cmd):
    return agent_lookup.start_argv(cmd, ENV, "win32")


@pytest.mark.parametrize("word", ["line one\nline two", "tab\there\r", "bell\x07", "del\x7f", "100%", "%PATH%", 'say "hi"', 'a"b'])
def test_the_command_interpreter_refuses_words_it_would_read_its_own_way(tmp_path, word):
    with pytest.raises(ValueError):
        windows_start([str(tmp_path / "claude.cmd"), "-p", word])


@pytest.mark.parametrize("word", ["a&b", "x|y", "<in", "out>", "^", "(x)", "wow!", "a & b", "keep (short) notes", "x | y", "wow !", 'say "hi" now', "100 %"])
def test_special_characters_are_refused_with_or_without_a_space(tmp_path, word):
    with pytest.raises(ValueError, match="standard input or a file"):
        windows_start([str(tmp_path / "claude.bat"), word])


def test_a_quoted_word_gets_no_exception_from_the_interpreter_checks(tmp_path):
    with pytest.raises(ValueError):
        windows_start([str(tmp_path / "claude.cmd"), "--append-system-prompt", "use **bold** & keep (short) notes"])


def test_plain_words_pass_to_the_interpreter_unchanged(tmp_path):
    words = [str(tmp_path / "claude.cmd"), "--append-system-prompt", "use **bold**, keep short notes. It's fine: a/b, c=d"]
    assert windows_start(words) == ["cmd.exe", "/c", *words]


def test_the_comspec_from_the_environment_starts_a_checked_batch_file(tmp_path):
    words = [str(tmp_path / "tool.bat"), "--version"]
    env = {"COMSPEC": r"C:\Windows\System32\cmd.exe", "PATH": ""}
    assert agent_lookup.start_argv(words, env, "win32") == [env["COMSPEC"], "/c", *words]
    with pytest.raises(ValueError):
        agent_lookup.start_argv([*words, "a^b"], env, "win32")


def test_an_exe_is_started_directly_with_any_words(tmp_path):
    words = [str(tmp_path / "claude.exe"), "-p", 'two lines\nwith "quotes" & 100% (all) !']
    assert windows_start(words) == words


def test_an_npm_shim_runs_its_script_with_the_node_beside_it_without_the_interpreter(tmp_path):
    shim = tmp_path / "claude.cmd"
    shim.write_text(NPM_SHIM, encoding="utf-8")
    script = tmp_path / "node_modules" / "@anthropic-ai" / "claude-code" / "cli.js"
    script.parent.mkdir(parents=True)
    script.write_text("", encoding="utf-8")
    node = tmp_path / "node.exe"
    node.write_text("", encoding="utf-8")
    text = 'two lines\nwith "quotes" & 100%'
    assert windows_start([str(shim), "-p", text]) == [str(node), str(script), "-p", text]
    assert agent_lookup.shim_target(shim) == [str(node), str(script)]


def test_an_npm_shim_for_an_exe_runs_the_exe(tmp_path):
    shim = tmp_path / "tool.cmd"
    shim.write_text('@ECHO off\r\n"%dp0%\\bin\\tool.exe"   %*\r\n', encoding="utf-8")
    exe = tmp_path / "bin" / "tool.exe"
    exe.parent.mkdir()
    exe.write_text("", encoding="utf-8")
    assert windows_start([str(shim), "--version"]) == [str(exe), "--version"]


def test_a_shim_whose_target_is_missing_falls_back_to_the_checked_interpreter(tmp_path):
    shim = tmp_path / "claude.cmd"
    shim.write_text(NPM_SHIM, encoding="utf-8")
    assert agent_lookup.shim_target(shim) is None
    assert windows_start([str(shim), "--version"]) == ["cmd.exe", "/c", str(shim), "--version"]
    with pytest.raises(ValueError):
        windows_start([str(shim), "-p", "a\nb"])


def test_a_refused_start_reads_as_broken_not_as_a_crash(tmp_path):
    found = agent_lookup.Found(program="claude", title="Claude Code", path=str(tmp_path / "a&b" / "claude.cmd"), state="runs")
    agent_lookup.check(found, ENV, fresh=True, platform="win32")
    assert found.state == "broken"
    assert "command interpreter" in found.error


def test_a_resolved_shim_takes_its_tab_prompt_as_an_argument(tmp_path, monkeypatch):
    shim = tmp_path / "claude.cmd"
    shim.write_text(NPM_SHIM, encoding="utf-8")
    monkeypatch.setattr(agent_lookup, "windows", lambda platform=None: True)
    assert claude_code.via_interpreter(str(shim))
    script = tmp_path / "node_modules" / "@anthropic-ai" / "claude-code" / "cli.js"
    script.parent.mkdir(parents=True)
    script.write_text("", encoding="utf-8")
    (tmp_path / "node.exe").write_text("", encoding="utf-8")
    assert not claude_code.via_interpreter(str(shim))


def test_a_program_path_with_a_space_takes_no_argument_with_a_space(tmp_path):
    program = str(tmp_path / "my tools" / "claude.cmd")
    assert windows_start([program, "--version"]) == ["cmd.exe", "/c", program, "--version"]
    with pytest.raises(ValueError):
        windows_start([program, "--append-system-prompt", "keep (short) & plain"])
    with pytest.raises(ValueError):
        windows_start([program, ""])


@pytest.mark.parametrize("folder", ["a&b c", "tools (old)", "x@y z", "wow!", "50%", "a^b"])
def test_a_program_path_with_an_interpreter_character_is_refused(tmp_path, folder):
    with pytest.raises(ValueError):
        windows_start([str(tmp_path / folder / "claude.cmd"), "--version"])


@pytest.mark.parametrize("name", ["claude.cmd.", "claude.BAT", "claude.cmd. ."])
def test_a_batch_name_in_any_spelling_goes_through_the_checks(tmp_path, name):
    with pytest.raises(ValueError):
        windows_start([str(tmp_path / name), "-p", "a\nb"])


def test_a_shim_is_not_followed_to_a_node_that_is_itself_a_batch_file(tmp_path, monkeypatch):
    shim = tmp_path / "claude.cmd"
    shim.write_text(NPM_SHIM, encoding="utf-8")
    script = tmp_path / "node_modules" / "@anthropic-ai" / "claude-code" / "cli.js"
    script.parent.mkdir(parents=True)
    script.write_text("", encoding="utf-8")
    node = tmp_path / "bin" / "node.CMD"
    monkeypatch.setattr(agent_lookup.shutil, "which", lambda name, path=None: str(node))
    assert agent_lookup.shim_target(shim, ENV) is None
    with pytest.raises(ValueError):
        windows_start([str(shim), "-p", "a\nb"])
    monkeypatch.setattr(agent_lookup.shutil, "which", lambda name, path=None: str(tmp_path / "bin" / "node.exe"))
    assert agent_lookup.shim_target(shim, ENV) == [str(tmp_path / "bin" / "node.exe"), str(script)]
