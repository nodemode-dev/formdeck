import os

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
