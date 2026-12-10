import os
from pathlib import Path

import pytest


@pytest.fixture()
def failing_replace(monkeypatch, tmp_path):
    real = os.replace

    def refuse(src, dst, **kw):
        if str(dst).startswith(str(tmp_path)):
            raise OSError(28, "No space left on device")
        return real(src, dst, **kw)

    monkeypatch.setattr(os, "replace", refuse)


def test_a_failed_save_over_a_file_leaves_the_file_as_it_was(client, deck_from_script, tmp_path, failing_replace):
    deck = deck_from_script("# Title\n\n## One\n- a")
    target = tmp_path / "pitch.pptx"
    target.write_bytes(b"the person's own file")
    r = client.post(f"/api/decks/{deck}/export", json={"format": "pptx", "path": str(target)})
    assert r.status_code == 400
    assert target.read_bytes() == b"the person's own file"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["pitch.pptx"]


def test_a_failed_outline_export_leaves_the_file_as_it_was(client, deck_from_script, tmp_path, failing_replace):
    deck = deck_from_script("# Title\n\n## One\n- a")
    target = tmp_path / "outline.txt"
    target.write_text("keep me")
    r = client.post(f"/api/decks/{deck}/outline", json={"format": "txt", "path": str(target)})
    assert r.status_code == 400
    assert target.read_text() == "keep me"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["outline.txt"]


def test_an_agent_export_that_fails_leaves_the_file_as_it_was(client, deck_from_script, tmp_path, failing_replace):
    from conftest import call_tool

    deck = deck_from_script("# Title\n\n## One\n- a")
    target = tmp_path / "kept.pptx"
    target.write_bytes(b"keep me")
    result = call_tool(client, "export_deck", {"deck": deck, "format": "pptx", "path": str(target)})
    assert result.get("isError")
    assert target.read_bytes() == b"keep me"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["kept.pptx"]


def test_a_save_over_a_file_replaces_it_whole(client, deck_from_script, tmp_path):
    deck = deck_from_script("# Title\n\n## One\n- a")
    target = tmp_path / "pitch.pptx"
    target.write_bytes(b"old")
    r = client.post(f"/api/decks/{deck}/export", json={"format": "pptx", "path": str(target)})
    assert r.status_code == 200
    assert target.read_bytes()[:2] == b"PK"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["pitch.pptx"]


def test_a_save_over_a_linked_file_writes_the_file_it_links_to(client, deck_from_script, tmp_path):
    deck = deck_from_script("# Title\n\n## One\n- a")
    real = tmp_path / "real.pptx"
    real.write_bytes(b"old")
    link = tmp_path / "pitch.pptx"
    link.symlink_to(real)
    r = client.post(f"/api/decks/{deck}/export", json={"format": "pptx", "path": str(link)})
    assert r.status_code == 200
    assert link.is_symlink()
    assert real.read_bytes()[:2] == b"PK"


def _exports():
    from app.core import config

    return config.exports_dir()


def test_an_outline_export_with_no_path_keeps_the_earlier_export(client, deck_from_script):
    deck = deck_from_script("# Keep Both\n\n## One\n- a")
    first = client.post(f"/api/decks/{deck}/outline", json={"format": "txt"}).json()
    Path(first["path"]).write_text("the earlier export")
    second = client.post(f"/api/decks/{deck}/outline", json={"format": "txt"}).json()
    assert second["path"] != first["path"]
    assert Path(first["path"]).read_text() == "the earlier export"
    assert Path(second["path"]).parent == _exports()
    assert second["url"] == f"/api/exports/{second['name']}"
    served = client.get(second["url"])
    assert served.status_code == 200
    assert served.content == Path(second["path"]).read_bytes()


def test_a_deck_export_with_no_path_gets_a_new_name_and_a_served_url(client, deck_from_script):
    deck = deck_from_script("# Twice Over\n\n## One\n- a")
    first = client.post(f"/api/decks/{deck}/export", json={"format": "pptx"}).json()
    Path(first["path"]).write_bytes(b"earlier")
    second = client.post(f"/api/decks/{deck}/export", json={"format": "pptx"}).json()
    assert Path(first["path"]).read_bytes() == b"earlier"
    assert Path(second["path"]).name == "Twice Over (2).pptx"
    assert second["url"] == "/api/exports/Twice Over (2).pptx"
    assert client.get(second["url"]).content[:2] == b"PK"


def test_a_deck_export_to_a_chosen_path_has_no_served_url(client, deck_from_script, tmp_path):
    deck = deck_from_script("# Chosen\n\n## One\n- a")
    r = client.post(f"/api/decks/{deck}/export", json={"format": "pptx", "path": str(tmp_path / "chosen.pptx")}).json()
    assert r["path"] == str(tmp_path / "chosen.pptx")
    assert r["url"] == ""


def test_a_file_export_with_no_path_keeps_the_earlier_export(client, deck_from_script):
    deck = deck_from_script("# Files\n\n## One\n- a")
    names = []
    for body in (b"one", b"two", b"three"):
        r = client.post(f"/api/decks/{deck}/export-file", data={"name": "clip.mp4"}, files={"file": ("clip.mp4", body)}).json()
        names.append(r["name"])
    assert names == ["clip.mp4", "clip (2).mp4", "clip (3).mp4"]
    assert [(_exports() / n).read_bytes() for n in names] == [b"one", b"two", b"three"]


def test_an_agent_export_with_no_path_keeps_the_earlier_export(client, deck_from_script):
    from conftest import call_tool

    deck = deck_from_script("# Agent Copies\n\n## One\n- a")
    for fmt in ("pptx", "txt"):
        first = call_tool(client, "export_deck", {"deck": deck, "format": fmt})["structuredContent"]
        Path(first["path"]).write_bytes(b"earlier")
        second = call_tool(client, "export_deck", {"deck": deck, "format": fmt})["structuredContent"]
        assert Path(first["path"]).read_bytes() == b"earlier"
        assert second["path"] != first["path"]
        assert Path(second["path"]).parent == _exports()
        assert second["url"] == f"/api/exports/{Path(second['path']).name}"


def test_an_agent_export_to_a_chosen_path_has_no_served_url(client, deck_from_script, tmp_path):
    from conftest import call_tool

    from app.core import config

    deck = deck_from_script("# Chosen\n\n## One\n- a")
    config.write_settings({"agentFolders": [str(tmp_path)]})
    try:
        out = call_tool(client, "export_deck", {"deck": deck, "format": "pptx", "path": str(tmp_path / "mine.pptx")})["structuredContent"]
    finally:
        config.write_settings({"agentFolders": []})
    assert out["path"] == str(tmp_path / "mine.pptx")
    assert "url" not in out


def test_a_new_export_takes_the_next_free_name_and_leaves_nothing_else(tmp_path):
    from app.core import files

    (tmp_path / "deck.pptx").write_bytes(b"a")
    (tmp_path / "deck (2).pptx").write_bytes(b"b")
    made = files.write_new(tmp_path, "deck.pptx", b"c")
    assert made == tmp_path / "deck (3).pptx"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["deck (2).pptx", "deck (3).pptx", "deck.pptx"]
    assert [(tmp_path / n).read_bytes() for n in ("deck.pptx", "deck (2).pptx", "deck (3).pptx")] == [b"a", b"b", b"c"]


def test_a_new_export_on_a_disk_without_hard_links_still_keeps_the_earlier_file(tmp_path, monkeypatch):
    from app.core import files

    def no_links(src, dst, **kw):
        raise OSError(1, "Operation not permitted")

    monkeypatch.setattr(os, "link", no_links)
    (tmp_path / "deck.pptx").write_bytes(b"a")
    made = files.write_new(tmp_path, "deck.pptx", b"b")
    assert made == tmp_path / "deck (2).pptx"
    assert (tmp_path / "deck.pptx").read_bytes() == b"a"
    assert made.read_bytes() == b"b"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["deck (2).pptx", "deck.pptx"]


def test_a_failed_new_export_leaves_no_file_behind(tmp_path, monkeypatch):
    from app.core import files

    def full(fd):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(os, "fsync", full)
    with pytest.raises(OSError):
        files.write_new(tmp_path, "deck.pptx", b"x")
    assert list(tmp_path.iterdir()) == []


def test_a_failed_move_on_a_disk_without_hard_links_leaves_no_empty_file(tmp_path, monkeypatch, failing_replace):
    from app.core import files

    def no_links(src, dst, **kw):
        raise OSError(1, "Operation not permitted")

    monkeypatch.setattr(os, "link", no_links)
    with pytest.raises(OSError):
        files.write_new(tmp_path, "deck.pptx", b"x")
    assert list(tmp_path.iterdir()) == []


@pytest.mark.parametrize("title", ["-Draft", "...Draft", "Draft..v2", "Draft."])
def test_an_export_with_no_path_is_served_whatever_the_title(client, deck_from_script, title):
    from conftest import call_tool

    deck = deck_from_script(f"# {title}\n\n## One\n- a")
    for r in (
        client.post(f"/api/decks/{deck}/export", json={"format": "pptx"}).json(),
        client.post(f"/api/decks/{deck}/outline", json={"format": "txt"}).json(),
        call_tool(client, "export_deck", {"deck": deck, "format": "txt"})["structuredContent"],
    ):
        assert Path(r["path"]).parent == _exports()
        served = client.get(r["url"])
        assert served.status_code == 200
        assert served.content == Path(r["path"]).read_bytes()
