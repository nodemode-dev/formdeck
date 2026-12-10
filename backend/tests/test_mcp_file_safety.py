import asyncio
import json
import os
from pathlib import Path

import pytest

from conftest import call_tool, set_agents_allowed, tool_text
from test_f6_fdec import make_png


@pytest.fixture(autouse=True)
def fresh_consent():
    from app.core import config
    from app.routers import mcp

    def reset():
        mcp._declined.clear()
        mcp.ALWAYS_TOOLS.clear()
        config.write_settings({"agentFolders": []})

    reset()
    yield
    reset()
    set_agents_allowed(True)


def _all_strings(value) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [s for v in value.values() for s in _all_strings(v)]
    if isinstance(value, list):
        return [s for v in value for s in _all_strings(v)]
    return []


def test_a_stored_slide_never_keeps_a_raw_picture_path(tmp_path):
    from app.services import agent_paths, compiler

    later = agent_paths.agent_dir() / "not-yet-there.png"
    present = Path(make_png(agent_paths.agent_dir() / "present.png", (9, 8, 7)))
    deck, _ = compiler.build(f"# Deck\n\n## One\n![]({later})\n\n## Two\n![]({present})\n")
    stored = _all_strings([s.get("spec") for s in deck["slides"]])
    assert str(later) not in stored and str(present) not in stored


def test_a_recompile_never_reads_a_picture_path(tmp_path, monkeypatch):
    from app.services.compiler.compile import Ctx
    from app.services.media import MediaStore

    secret = Path(make_png(tmp_path / "secret.png", (1, 2, 3)))
    read: list = []
    monkeypatch.setattr(MediaStore, "put_file", lambda self, p, mime=None: read.append(p) or {})
    from app.services import compiler

    deck, _ = compiler.build("# Deck")
    assert Ctx(deck).image(str(secret)) is None
    assert read == []


def test_a_request_naming_an_unknown_agent_call_is_refused(client):
    from app.services import agent_calls

    res = client.get("/api/decks", headers={agent_calls.HEADER: "made-up"})
    assert res.status_code == 403


def test_a_request_naming_an_agent_call_runs_under_its_gate(client):
    from app.services import agent_calls, agent_paths

    seen = {}
    call = agent_calls.open(agent_paths.Gate((agent_paths.real(agent_paths.agent_dir()),)))
    try:
        from app.main import app

        @app.get("/api/__gate_probe")
        def probe():
            seen["active"] = agent_paths.active()
            return {}

        assert client.get("/api/__gate_probe", headers={agent_calls.HEADER: call}).status_code == 200
        assert seen["active"] is True
    finally:
        agent_calls.close(call)
    assert client.get("/api/__gate_probe", headers={agent_calls.HEADER: call}).status_code == 403


def test_an_agent_compose_writes_only_the_file_the_call_approved(client, deck_from_script, tmp_path):
    from app.services import agent_calls, agent_paths

    deck = deck_from_script("# Deck\n\n## One\n- a")
    folder = tmp_path / "out"
    folder.mkdir()
    final = folder / "chosen.png"
    elsewhere = tmp_path / "elsewhere.png"
    png = Path(make_png(tmp_path / "slide.png")).read_bytes()
    call = agent_calls.open(agent_paths.Gate((agent_paths.real(folder),)), target=final, keep=True, parent=agent_paths.identity(folder))
    try:
        res = client.post(f"/api/decks/{deck}/compose", headers={agent_calls.HEADER: call},
                          data={"format": "png", "meta": json.dumps({"path": str(elsewhere), "slides": [{"n": 1}]})},
                          files=[("images", ("slide-001.png", png, "image/png"))])
    finally:
        agent_calls.close(call)
    assert res.status_code == 200, res.text
    assert res.json()["path"] == str(final) and final.is_file() and not elsewhere.exists()


def test_an_agent_write_refuses_a_swapped_folder(tmp_path):
    from app.core import files
    from app.services import agent_paths

    folder = tmp_path / "out"
    folder.mkdir()
    approved = agent_paths.identity(folder)
    os.rename(folder, tmp_path / "moved")
    secret = tmp_path / "secret"
    secret.mkdir()
    try:
        folder.symlink_to(secret)
    except OSError:
        pytest.skip("symlinks are not available")
    with pytest.raises(OSError):
        files.write_in(approved, "deck.pdf", b"new", replace=False)
    assert list(secret.iterdir()) == []


def test_an_agent_replace_never_follows_a_final_link(tmp_path):
    from app.core import files
    from app.services import agent_paths

    victim = tmp_path / "victim.txt"
    victim.write_text("keep me")
    folder = tmp_path / "out"
    folder.mkdir()
    try:
        (folder / "deck.txt").symlink_to(victim)
    except OSError:
        pytest.skip("symlinks are not available")
    files.write_in(agent_paths.identity(folder), "deck.txt", b"new", replace=True)
    assert victim.read_text() == "keep me"
    assert not (folder / "deck.txt").is_symlink() and (folder / "deck.txt").read_bytes() == b"new"


def test_an_agent_write_keeps_the_consented_name(tmp_path):
    from app.core import files
    from app.services import agent_paths

    folder = tmp_path / "out"
    folder.mkdir()
    written = files.write_in(agent_paths.identity(folder), "..odd name.txt", b"x", replace=False)
    assert written.name == "..odd name.txt"
    with pytest.raises(FileExistsError):
        files.write_in(agent_paths.identity(folder), "..odd name.txt", b"y", replace=False)


def test_a_read_through_a_swapped_folder_is_refused(tmp_path, monkeypatch):
    from app.services import agent_paths

    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "secret.txt").write_text("secret words")
    hop = agent_paths.agent_dir() / "hop"
    if hop.is_symlink() or hop.exists():
        hop.unlink()
    try:
        hop.symlink_to(outside)
    except OSError:
        pytest.skip("symlinks are not available")
    if agent_paths.fd_path(os.open(tmp_path, os.O_RDONLY)) is None:
        pytest.skip("this system cannot name an open file")
    monkeypatch.setattr(agent_paths, "real", lambda p: Path(os.path.abspath(p)))
    token = agent_paths.gate([agent_paths.agent_dir()])
    try:
        with pytest.raises(agent_paths.OutsideAgentFolders):
            agent_paths.read_bytes(hop / "secret.txt")
    finally:
        agent_paths.ungate(token)
        hop.unlink()


def test_a_multi_slide_picture_export_names_one_zip(deck_from_script, tmp_path):
    from app.routers import mcp

    deck = mcp._deck(deck_from_script("# Deck\n\n---\n\n# One\n- a\n\n---\n\n# Two\n- b"))
    final = mcp._export_final(deck, {"format": "png", "path": str(tmp_path)})
    assert final.parent == Path(os.path.realpath(tmp_path)) and final.name.endswith("-slides.zip")


def test_the_question_names_the_file_an_export_will_write(client, deck_from_script, tmp_path, monkeypatch):
    from app.routers import mcp

    deck = deck_from_script("# Deck\n\n## One\n- a")
    seen = {}

    async def consent(a, name="", args=None, paths=None):
        seen["paths"] = paths
        return "no"

    monkeypatch.setattr(mcp, "_consent", consent)
    call_tool(client, "export_deck", {"deck": deck, "format": "pptx", "path": str(tmp_path)})
    assert seen["paths"] and seen["paths"][0].parent == Path(os.path.realpath(tmp_path))
    assert seen["paths"][0].suffix == ".pptx"


def test_combining_marks_in_a_path_are_shown_escaped(tmp_path):
    from app.routers import mcp

    asked = mcp._asked("ingest", {"paths": ["x"]}, [tmp_path / "évil.md"])
    assert "́" not in asked


def test_an_agent_export_to_a_folder_writes_the_file_it_asked_about(client, deck_from_script, tmp_path):
    from app.core import config

    deck = deck_from_script("# Deck\n\n## One\n- a")
    config.write_settings({"agentFolders": [str(tmp_path)]})
    out = call_tool(client, "export_deck", {"deck": deck, "format": "txt", "path": str(tmp_path)})
    assert not out.get("isError"), tool_text(out)
    written = Path(out["structuredContent"]["path"])
    assert written.parent == Path(os.path.realpath(tmp_path)) and written.is_file()


def test_a_picture_export_names_its_slides_so_the_window_renders_what_was_planned(client, deck_from_script, tmp_path, monkeypatch):
    from app.core import config
    from app.routers import mcp
    from app.services import bridge

    deck = deck_from_script("# Deck\n\n---\n\n# One\n- a\n\n---\n\n# Two\n- b")
    config.write_settings({"agentFolders": [str(tmp_path)]})
    seen = {}

    async def window_call(name, payload, deck_id=None, timeout=60, call=None):
        seen["payload"] = payload
        return {"content": [{"type": "text", "text": "ok"}]}

    monkeypatch.setattr(bridge, "window_connected", lambda: True)
    monkeypatch.setattr(bridge, "window_call", window_call)
    call_tool(client, "export_deck", {"deck": deck, "format": "png", "path": str(tmp_path)})
    ids = [s["id"] for s in mcp._deck(deck)["slides"] if not s.get("hidden")]
    assert seen["payload"].get("slides") == ids


def test_an_approved_file_is_held_open_until_the_call_ends(tmp_path):
    from app.services import agent_paths

    approved = tmp_path / "notes.md"
    approved.write_text("approved words")
    held = agent_paths.approve([approved, tmp_path])
    assert len(held.fds) == 2
    for fd in held.fds:
        os.fstat(fd)
    fds = held.fds
    agent_paths.release(held)
    for fd in fds:
        with pytest.raises(OSError):
            os.fstat(fd)
