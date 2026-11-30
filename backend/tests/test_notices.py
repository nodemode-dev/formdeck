import importlib.util
import json
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="module")
def notices():
    sys.path.insert(0, str(REPO / "setup"))
    spec = importlib.util.spec_from_file_location("formdeck_notices_test", REPO / "setup" / "notices.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    yield module
    sys.path.remove(str(REPO / "setup"))


def test_the_engine_serves_the_third_party_notices(client):
    res = client.get("/api/notices")
    assert res.status_code == 200 and res.headers["content-type"].startswith("text/plain")
    for line in ("runtime: python ", "python: fastapi 0.141.1", "python: pyinstaller ", "npm: three 0.180.0", "crate: tauri ", "font: lora ", "data: tabler-icons 3.49.0"):
        assert line in res.text


def test_missing_notices_are_reported_not_invented(client, tmp_path, monkeypatch):
    from app.core import config

    monkeypatch.setattr(config, "notices_path", lambda: tmp_path / "none.txt")
    assert client.get("/api/notices").status_code == 404


def test_the_frozen_engine_reads_the_notices_it_carries(tmp_path, monkeypatch):
    from app.core import config

    monkeypatch.setattr(sys, "frozen", True, raising=False)
    monkeypatch.setattr(sys, "_MEIPASS", str(tmp_path), raising=False)
    assert config.notices_path() == tmp_path / "THIRD-PARTY-NOTICES.txt"


def test_the_notices_cover_everything_that_ships(notices):
    assert notices.check() == []


def test_the_check_names_what_is_missing(notices, tmp_path, monkeypatch):
    text = (REPO / "THIRD-PARTY-NOTICES.txt").read_text(encoding="utf-8")
    sections = [s for s in notices.parse(text) if (s.kind, s.name) not in {("npm", "three"), ("crate", "tauri"), ("python", "fastapi")}]
    stale = tmp_path / "THIRD-PARTY-NOTICES.txt"
    stale.write_text(notices.render(notices.INTRO, sections), encoding="utf-8")
    monkeypatch.setattr(notices, "OUT", str(stale))
    problems = notices.check()
    assert any(p.startswith("npm three ") for p in problems)
    assert any(p.startswith("crate tauri ") for p in problems)
    assert any(p.startswith("python fastapi 0.141.1 is pinned") for p in problems)
    monkeypatch.setattr(notices, "OUT", str(tmp_path / "gone.txt"))
    gone = notices.check()
    assert len(gone) == 1 and gone[0].endswith("gone.txt is missing")


def test_rendering_and_parsing_keep_every_licence_text(notices):
    text = (REPO / "THIRD-PARTY-NOTICES.txt").read_text(encoding="utf-8")
    sections = notices.parse(text)
    assert notices.render(notices.INTRO, sections) == text
    assert all(s.files for s in sections if s.kind in ("runtime", "font", "data"))


def test_only_production_npm_packages_are_listed(notices):
    names = {name for name, _meta in notices.npm_production(str(REPO / "frontend" / "package-lock.json"))}
    lock = json.loads((REPO / "frontend" / "package-lock.json").read_text(encoding="utf-8"))
    assert "three" in names and "vite" not in names and "typescript" not in names
    assert set(lock["packages"][""]["dependencies"]) <= names


def test_a_requirement_extra_brings_in_its_packages(notices):
    roots = notices.requirement_roots()
    assert roots["uvicorn"][1] == ("standard",)
    assert notices._wanted('uvloop>=0.15.1; extra == "standard" and sys_platform != "win32"', ("standard",)) == "uvloop"
    assert notices._wanted('uvloop>=0.15.1; extra == "standard"', ()) is None
    assert notices._wanted('pywinpty; sys_platform == "win32"', ()) == "pywinpty"
    assert notices._wanted('tomli; python_version < "3.11"', ()) is None
