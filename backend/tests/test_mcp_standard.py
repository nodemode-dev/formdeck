import json
import os
import stat
import sys
import threading
from pathlib import Path

import pytest

from conftest import REPO, call_tool, set_agents_allowed, tool_catalogue, tool_text

HINTS = ("readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint")
SENSITIVE_READS = ["/api/decks", "/api/decks/trash", "/api/intake", "/api/media/img_x", "/api/exports/x.pptx", "/api/chat/config", "/api/templates"]


@pytest.fixture(autouse=True)
def fresh_consent():
    from app.core import config
    from app.routers import mcp

    def reset():
        mcp._declined.clear()
        getattr(mcp, "ALWAYS_TOOLS", set()).clear()
        config.write_settings({"agentFolders": []})

    reset()
    yield
    reset()
    set_agents_allowed(True)


@pytest.fixture()
def token():
    from app.core import agent_key, config

    agent_key.ensure(config.data_dir())
    return agent_key.read(config.data_dir())


@pytest.mark.parametrize("path", SENSITIVE_READS)
def test_reads_of_decks_media_and_exports_need_the_window(bare, path):
    assert bare.get(path).status_code == 403


SIGNED_READS = ["/api/media/img_00000000", "/api/media/img_00000000/still?ms=0", "/api/exports/x.pptx", "/api/decks/d_00000000/thumb", "/api/decks/d_00000000/download?format=pptx", "/api/templates/t/download?format=pptx", "/api/stock/thumb/x"]
NEVER_SIGNED = ["/api/settings", "/api/decks", "/api/decks/trash", "/api/intake", "/api/chat/config", "/api/templates", "/api/media", "/api/system"]


def canonical(query: str) -> str:
    from urllib.parse import parse_qsl

    pairs = sorted([k, v] for k, v in parse_qsl(query, keep_blank_values=True) if k not in ("fdx", "fds"))
    return json.dumps(pairs, ensure_ascii=False, separators=(",", ":"))


def signed(path: str, exp: int | None = None, sign_as: str | None = None, key: bytes | None = None) -> str:
    import base64
    import hashlib
    import hmac as hm
    import time

    from app.core import window_key

    exp = int(time.time()) + 300 if exp is None else exp
    bare_path, _, query = path.partition("?")
    signing = key if key is not None else window_key.SIGNING_KEY
    digest = hm.new(signing, f"{exp}\n{sign_as or bare_path}\n{canonical(query)}".encode(), hashlib.sha256).digest()
    sig = base64.urlsafe_b64encode(digest).decode().rstrip("=")
    return f"{bare_path}?{query + '&' if query else ''}fdx={exp}&fds={sig}"


@pytest.mark.parametrize("path", SIGNED_READS)
def test_a_signed_url_lets_pictures_and_downloads_load(bare, path):
    assert bare.get(signed(path)).status_code != 403
    assert bare.get(path).status_code == 403


@pytest.mark.parametrize("path", NEVER_SIGNED)
def test_a_signed_url_never_opens_settings_or_json_reads(bare, path):
    assert bare.get(signed(path)).status_code == 403


def test_a_signed_url_opens_the_chat_stream():
    from app.core import window_key

    path, _, query = signed("/api/chat/c1/events").partition("?")
    assert window_key._signed_read({"path": path, "query_string": query.encode()})
    assert not window_key._signed_read({"path": path, "query_string": b""})


def test_a_signature_is_bound_to_its_path(bare):
    assert bare.get(signed("/api/media/img_00000000", sign_as="/api/media/img_11111111")).status_code == 403


def test_a_signed_url_expires_and_cannot_be_made_long_lived(bare):
    import time

    from app.core import window_key

    now = int(time.time())
    assert bare.get(signed("/api/media/img_00000000", exp=now - 1)).status_code == 403
    assert bare.get(signed("/api/media/img_00000000", exp=now + window_key.SIGNED_MAX + 60)).status_code == 403


def test_a_signed_url_never_unlocks_a_write(bare):
    assert bare.post(signed("/api/settings"), json={"author": "x"}).status_code == 403
    assert bare.delete(signed("/api/media/img_00000000")).status_code == 403


def test_the_window_has_no_cookie_any_more(client, bare):
    made = client.post("/api/window/cookie")
    assert "set-cookie" not in made.headers
    assert bare.get("/api/media/img_00000000", headers={"cookie": "formdeck-window=x", "sec-fetch-site": "same-origin"}).status_code == 403


def test_the_server_signature_matches_the_window(bare):
    from app.core import window_key

    url = signed("/api/media/img_00000000?b=2&a=1", exp=1700000000)
    assert url.endswith("fds=" + window_key.sign("/api/media/img_00000000", 1700000000, "b=2&a=1"))


def test_the_saved_session_cannot_sign_urls(tmp_path, monkeypatch):
    from app.core import window_key

    monkeypatch.setattr(window_key, "_SESSION", {"path": tmp_path / window_key.SESSION_FILE})
    monkeypatch.setattr(window_key, "STATE", {"claimed": True, "secondClaim": False})
    monkeypatch.setattr(window_key, "_CLAIM_GIVEN", "sign-claim-code-0123456789")
    monkeypatch.setattr(window_key, "CLAIM_CODE", "sign-claim-code-0123456789")
    window_key._save()
    record = json.loads((tmp_path / window_key.SESSION_FILE).read_text())
    for value in record.values():
        assert window_key.SIGNING_KEY.hex() not in value
        assert not window_key._signed_read(_scope(signed("/api/media/img_00000000", key=bytes.fromhex(value))))
    assert set(record) == {"key", "mac"}


def _scope(url: str) -> dict:
    path, _, query = url.partition("?")
    return {"path": path, "query_string": query.encode()}


def test_the_signing_key_is_given_only_to_the_window(client, bare):
    import base64

    assert bare.get("/api/window/signing-key").status_code == 403
    assert bare.post("/api/window/signing-key").status_code == 403
    got = client.post("/api/window/signing-key")
    assert got.status_code == 200
    key = base64.urlsafe_b64decode(got.json()["key"] + "==")
    assert bare.get(signed("/api/media/img_00000000", key=key)).status_code != 403


def test_a_signature_with_odd_characters_is_refused_not_an_error(bare):
    import time

    assert bare.get(f"/api/media/img_00000000?fdx={int(time.time()) + 300}&fds=%C3%A9").status_code == 403


def test_the_query_is_signed_too(bare):
    url = signed("/api/decks/d_00000000/download?format=pptx")
    assert bare.get(url).status_code != 403
    assert bare.get(url.replace("format=pptx", "format=fdec")).status_code == 403
    assert bare.get(url + "&title=other").status_code == 403


def test_the_access_log_never_shows_a_signature():
    import logging

    from app.core import window_key

    record = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, '%s - "%s %s HTTP/%s" %d', ("127.0.0.1:1", "GET", "/api/media/img_00000000?fdx=1&fds=SECRETSIG", "1.1", 200), None)
    window_key.HideSignatures().filter(record)
    assert "SECRETSIG" not in record.getMessage()


def test_health_and_the_window_page_stay_open(bare):
    assert bare.get("/api/health").status_code == 200
    assert bare.get("/api/version").status_code == 200


def test_the_agent_key_reaches_mcp_and_catalogue_reads_only(bare, token):
    auth = {"authorization": f"Bearer {token}"}
    assert bare.get("/api/commands", headers=auth).status_code == 200
    for method, path, body in (("GET", "/api/settings", None), ("POST", "/api/settings", {"agentsAllowed": True}), ("GET", "/api/decks", None),
                               ("POST", "/api/window/ticket", {}), ("POST", "/api/window/cookie", {}), ("POST", "/api/terminal", {})):
        assert bare.request(method, path, json=body, headers=auth).status_code == 403, (method, path)


def test_the_agent_key_is_a_private_file_and_kept_only_as_a_hash(tmp_path):
    from app.core import agent_key

    saved = dict(agent_key._STATE)
    try:
        path = agent_key.issue(tmp_path)
        value = agent_key.read(tmp_path)
        assert value and agent_key.valid(value) and not agent_key.valid(value + "x") and not agent_key.valid("")
        if os.name != "nt":
            assert stat.S_IMODE(os.stat(path).st_mode) == 0o600
        assert value not in repr(agent_key._STATE)
        agent_key.withdraw()
        assert not path.exists() and not agent_key.valid(value)
    finally:
        agent_key._STATE.update(saved)


def test_the_window_key_is_not_handed_to_the_first_caller(bare, monkeypatch):
    from app.core import window_key

    monkeypatch.setenv(window_key.CLAIM_PRINT_ENV, "1")
    monkeypatch.setitem(window_key.STATE, "claimed", False)
    for body in (None, {}, {"code": ""}, {"code": "x" * 24}):
        r = bare.post("/api/window/key", json=body) if body is not None else bare.post("/api/window/key")
        assert r.status_code in (403, 404) and window_key.KEY not in r.text
    assert window_key.STATE["claimed"] is False


def test_an_engine_with_no_terminal_hands_out_no_window_key(bare, monkeypatch):
    from app.core import window_key

    monkeypatch.delenv(window_key.CLAIM_PRINT_ENV, raising=False)
    monkeypatch.delenv(window_key.CLAIM_ENV, raising=False)
    monkeypatch.setattr(window_key.sys.stderr, "isatty", lambda: False, raising=False)
    monkeypatch.setitem(window_key.STATE, "claimed", False)
    assert bare.post("/api/window/key", json={"code": window_key.CLAIM_CODE}).status_code == 404


def test_the_claim_address_is_printed_only_where_a_person_reads_it(monkeypatch, capsys):
    from app.core import window_key

    monkeypatch.delenv(window_key.CLAIM_PRINT_ENV, raising=False)
    monkeypatch.delenv(window_key.CLAIM_ENV, raising=False)
    monkeypatch.setattr(window_key.sys.stderr, "isatty", lambda: False, raising=False)
    assert window_key.announce("http://127.0.0.1:1") is False
    monkeypatch.setenv(window_key.CLAIM_PRINT_ENV, "1")
    assert window_key.announce("http://127.0.0.1:1") is True
    assert f"#claim={window_key.CLAIM_CODE}" in capsys.readouterr().err
    monkeypatch.setenv(window_key.STDOUT_ENV, "1")
    assert window_key.announce("http://127.0.0.1:1") is False


@pytest.mark.parametrize("tool", tool_catalogue(), ids=lambda t: t["name"])
def test_every_tool_has_a_title_four_boolean_hints_and_a_closed_schema(tool):
    notes = tool["annotations"]
    assert all(isinstance(notes.get(k), bool) for k in HINTS)
    assert not (notes["readOnlyHint"] and notes["destructiveHint"])
    assert tool["title"] and tool["title"] == notes["title"] and tool["title"] != tool["name"]
    assert tool["inputSchema"]["additionalProperties"] is False
    assert set(tool["inputSchema"]["required"]) <= set(tool["inputSchema"]["properties"])


def test_the_hint_helper_refuses_a_tool_that_leaves_one_out():
    from app.routers.mcp import _tool

    with pytest.raises(TypeError):
        _tool("x", "X", "d", {}, readOnlyHint=True, destructiveHint=False, idempotentHint=True)
    with pytest.raises(TypeError):
        _tool("x", "X", "d", {}, readOnlyHint=1, destructiveHint=False, idempotentHint=True, openWorldHint=False)
    with pytest.raises(ValueError):
        _tool("x", "X", "d", {}, readOnlyHint=True, destructiveHint=True, idempotentHint=True, openWorldHint=False)
    with pytest.raises(ValueError):
        _tool("x", "x", "d", {}, readOnlyHint=True, destructiveHint=False, idempotentHint=True, openWorldHint=False)


def test_destructive_means_what_undo_cannot_take_back():
    hints = {t["name"]: t["annotations"] for t in tool_catalogue()}
    assert hints["undo"]["destructiveHint"] is False
    assert hints["slides"]["destructiveHint"] is False
    for name in ("export_deck", "run_command", "extension_command"):
        assert hints[name]["destructiveHint"] is True and hints[name]["readOnlyHint"] is False
    assert hints["remove_background"]["openWorldHint"] is True


def test_an_unknown_argument_is_a_tool_error_naming_what_the_tool_takes(client):
    result = call_tool(client, "get_context", {"verbose": True})
    assert result.get("isError")
    assert "does not take verbose" in tool_text(result) and "no arguments" in tool_text(result)
    result = call_tool(client, "list_templates", {"category": "x", "colour": "red"})
    assert result.get("isError") and "category, query" in tool_text(result)


def test_a_wrong_typed_argument_is_a_tool_error(client):
    result = call_tool(client, "get_deck", {"deck": 5})
    assert result.get("isError") and "deck must be string" in tool_text(result)
    result = call_tool(client, "get_deck", {"deck": "d_00000000", "detail": "everything"})
    assert result.get("isError") and "detail is one of" in tool_text(result)


def test_a_slide_number_is_still_accepted(client, deck_from_script):
    deck = deck_from_script("# T\n\n## One\n- a")
    result = call_tool(client, "get_deck", {"deck": deck, "slides": [1], "detail": "text"})
    assert not result.get("isError"), tool_text(result)


def test_a_file_outside_the_agent_folders_is_not_read_without_the_person(client, tmp_path):
    secret = tmp_path / "notes.md"
    secret.write_text("# private notes\n- do not read\n")
    set_agents_allowed(True)
    result = call_tool(client, "ingest", {"paths": [str(secret)]})
    assert result.get("isError")
    assert "outside the folders agents may use" in tool_text(result)
    assert "private notes" not in tool_text(result)


@pytest.mark.parametrize("name,args", [("add_media", {"paths": ["{f}"]}), ("open_file", {"path": "{f}"}), ("remove_background", {"path": "{f}"})])
def test_every_tool_that_reads_a_path_is_held_to_the_agent_folders(client, tmp_path, name, args):
    target = tmp_path / "file.png"
    target.write_bytes(b"not really a picture")
    filled = json.loads(json.dumps(args).replace("{f}", str(target)))
    set_agents_allowed(True)
    result = call_tool(client, name, filled)
    assert result.get("isError") and "outside the folders agents may use" in tool_text(result)


def test_a_relative_path_is_refused(client):
    result = call_tool(client, "ingest", {"paths": ["notes.md"]})
    assert result.get("isError") and "absolute path" in tool_text(result)


def test_a_file_in_the_agent_folder_is_read(client):
    from app.services import agent_paths

    note = agent_paths.agent_dir() / "brief.md"
    note.write_text("# Agent brief\n- point one\n")
    set_agents_allowed(True)
    result = call_tool(client, "ingest", {"paths": [str(note)]})
    assert not result.get("isError"), tool_text(result)
    if os.name != "nt":
        assert stat.S_IMODE(os.stat(agent_paths.agent_dir()).st_mode) == 0o700


def test_a_link_out_of_a_granted_folder_does_not_count_as_inside(tmp_path):
    from app.services import agent_paths

    outside = tmp_path / "outside.txt"
    outside.write_text("x")
    link = agent_paths.agent_dir() / "link.txt"
    if link.exists() or link.is_symlink():
        link.unlink()
    try:
        link.symlink_to(outside)
    except OSError:
        pytest.skip("symlinks are not available")
    try:
        assert not agent_paths.inside(link)
    finally:
        link.unlink()


def test_an_export_never_overwrites_unless_asked(client, deck_from_script, tmp_path):
    from app.core import config

    set_agents_allowed(True)
    deck = deck_from_script("# Keep\n\n## One\n- a")
    config.write_settings({"agentFolders": [str(tmp_path)]})
    target = tmp_path / "out.txt"
    target.write_text("keep me")
    out = call_tool(client, "export_deck", {"deck": deck, "format": "txt", "path": str(target)})
    assert not out.get("isError"), tool_text(out)
    assert target.read_text() == "keep me"
    assert out["structuredContent"]["path"] == str(tmp_path / "out (2).txt")
    again = call_tool(client, "export_deck", {"deck": deck, "format": "txt", "path": str(target), "overwrite": True})
    assert again.get("isError") and target.read_text() == "keep me"


def test_agent_folders_are_set_by_the_window_only(client, bare, token):
    assert client.post("/api/settings", json={"agentFolders": ["relative/path"]}).status_code == 400
    assert client.post("/api/settings", json={"agentFolders": "/tmp"}).status_code == 400
    assert bare.post("/api/settings", json={"agentFolders": ["/"]}, headers={"authorization": f"Bearer {token}"}).status_code == 403


def test_a_path_question_offers_only_deny_and_once_and_shows_the_arguments(client, tmp_path):
    from app.core import window_key
    from conftest import own_origin

    secret = tmp_path / "a.md"
    secret.write_text("x")
    set_agents_allowed(True)
    with client.websocket_connect(f"/api/live?ticket={window_key.ticket()}", headers={"host": "127.0.0.1:8197", "origin": own_origin()}) as ws:
        assert ws.receive_json()["t"] == "hello"
        ws.send_json({"t": "hello", "kind": "window", "name": "w", "agents": True})
        ws.send_json({"t": "ping"})
        assert ws.receive_json()["t"] == "pong"
        out = {}
        thread = threading.Thread(target=lambda: out.setdefault("r", call_tool(client, "ingest", {"paths": [str(secret)]})))
        thread.start()
        message = ws.receive_json()
        while message["t"] != "tool":
            message = ws.receive_json()
        args = message["args"]
        assert args["answers"] == ["deny", "once"]
        assert str(secret) in args["what"] and "tool ingest" in args["what"]
        ws.send_json({"t": "toolResult", "id": message["id"], "result": {"content": [{"type": "text", "text": "ok"}], "structuredContent": {"allowed": False}}})
        thread.join(20)
        assert out["r"]["isError"]


def test_the_stdio_bridge_sends_the_agent_key(tmp_path, monkeypatch):
    sys.path.insert(0, str(REPO / "setup"))
    try:
        import mcp_stdio
    finally:
        sys.path.remove(str(REPO / "setup"))
    monkeypatch.setenv("FORMDECK_DATA_DIR", str(tmp_path))
    assert mcp_stdio.agent_headers() == {}
    (tmp_path / "mcp-agent.key").write_text("abc123\n")
    assert mcp_stdio.agent_headers() == {"Authorization": "Bearer abc123"}


def test_the_claude_http_entry_gets_its_key_from_a_helper_not_the_file():
    sys.path.insert(0, str(REPO / "setup"))
    try:
        import agents
    finally:
        sys.path.remove(str(REPO / "setup"))
    for portable in (True, False):
        entry = agents.entries(portable)["claude"]["formdeck"]
        assert "--headers" in entry["headersHelper"] and "mcp_stdio.py" in entry["headersHelper"]
        assert "headers" not in entry
    committed = json.loads((REPO / ".mcp.json").read_text(encoding="utf-8"))["mcpServers"]["formdeck"]
    assert committed.get("headersHelper") == agents.entries(True)["claude"]["formdeck"]["headersHelper"]


def test_the_question_shows_every_argument_in_full():
    from app.routers import mcp

    text = "word " * 400
    asked = mcp._asked("set_text", {"deck": "d_1", "slide": 1, "element": "body", "text": text})
    assert text in asked


def ask_once(client, tool, args):
    from app.core import window_key
    from conftest import own_origin

    with client.websocket_connect(f"/api/live?ticket={window_key.ticket()}", headers={"host": "127.0.0.1:8197", "origin": own_origin()}) as ws:
        assert ws.receive_json()["t"] == "hello"
        ws.send_json({"t": "hello", "kind": "window", "name": "w", "agents": False})
        ws.send_json({"t": "ping"})
        assert ws.receive_json()["t"] == "pong"
        out = {}
        thread = threading.Thread(target=lambda: out.setdefault("r", call_tool(client, tool, args)))
        thread.start()
        message = ws.receive_json()
        while message["t"] != "tool":
            message = ws.receive_json()
        ws.send_json({"t": "toolResult", "id": message["id"], "result": {"content": [{"type": "text", "text": "ok"}], "structuredContent": {"allowed": False}}})
        thread.join(20)
        return message["args"], out["r"]


def test_commands_are_never_allowed_for_always(client):
    from app.routers import mcp

    set_agents_allowed(False)
    asked, _ = ask_once(client, "run_command", {"id": "align-center"})
    assert asked["answers"] == ["deny", "once"]
    assert "run_command" not in mcp.ALWAYS_TOOLS


def test_arguments_too_long_to_show_are_refused_not_hidden(client):
    from app.core import window_key
    from conftest import own_origin

    set_agents_allowed(False)
    with client.websocket_connect(f"/api/live?ticket={window_key.ticket()}", headers={"host": "127.0.0.1:8197", "origin": own_origin()}) as ws:
        assert ws.receive_json()["t"] == "hello"
        ws.send_json({"t": "hello", "kind": "window", "name": "w", "agents": False})
        result = call_tool(client, "set_text", {"deck": "d_00000000", "slide": 1, "element": "title", "text": "x" * 30_000})
    assert result["isError"] and "too long to show the person in full" in tool_text(result)


def test_a_picture_in_a_slide_script_is_held_to_the_agent_folders(client, tmp_path):
    from test_f6_fdec import make_png

    set_agents_allowed(True)
    png = make_png(tmp_path / "private.png")
    result = call_tool(client, "build_deck", {"script": f"# Deck\n\n## One\n![x]({png})", "open": False})
    assert result.get("isError") and "outside the folders agents may use" in tool_text(result)


def test_a_picture_in_an_element_change_is_held_to_the_agent_folders(client, deck_from_script, tmp_path):
    from test_f6_fdec import make_png

    set_agents_allowed(True)
    deck = deck_from_script("# Deck\n\n## One\n- a")
    png = make_png(tmp_path / "private.png")
    result = call_tool(client, "edit_elements", {"deck": deck, "slide": 1, "changes": [{"op": "add", "element": {"type": "image", "src": str(png), "x": 0, "y": 0, "w": 100, "h": 100}}]})
    assert result.get("isError") and "outside the folders agents may use" in tool_text(result)


def test_a_link_inside_an_ingested_folder_is_not_followed_out(client, tmp_path):
    from app.services import agent_paths

    secret = tmp_path / "secret.md"
    secret.write_text("# top secret words\n")
    folder = agent_paths.agent_dir() / "ingest-links"
    folder.mkdir(exist_ok=True)
    (folder / "brief.md").write_text("# The brief\n- plain\n")
    link = folder / "secret.md"
    if link.exists() or link.is_symlink():
        link.unlink()
    try:
        link.symlink_to(secret)
    except OSError:
        pytest.skip("symlinks are not available")
    set_agents_allowed(True)
    try:
        result = call_tool(client, "ingest", {"paths": [str(folder)]})
        assert not result.get("isError"), tool_text(result)
        assert "top secret words" not in json.dumps(result)
        assert "secret.md" not in json.dumps(result)
    finally:
        link.unlink()


def test_an_export_does_not_overwrite_through_a_link(client, deck_from_script, tmp_path):
    from app.core import config

    set_agents_allowed(True)
    deck = deck_from_script("# Keep\n\n## One\n- a")
    elsewhere = tmp_path / "elsewhere"
    elsewhere.mkdir()
    victim = elsewhere / "victim.txt"
    victim.write_text("keep me")
    granted = tmp_path / "granted"
    granted.mkdir()
    config.write_settings({"agentFolders": [str(granted)]})
    link = granted / "out.txt"
    try:
        link.symlink_to(victim)
    except OSError:
        pytest.skip("symlinks are not available")
    out = call_tool(client, "export_deck", {"deck": deck, "format": "txt", "path": str(link), "overwrite": True})
    assert out.get("isError")
    assert victim.read_text() == "keep me"


def test_extension_files_load_in_their_sandboxed_frame(bare):
    assert bare.get("/api/extensions/files/none/index.html").status_code != 403
    assert bare.post("/api/extensions/files/none/index.html").status_code == 403


def test_a_reload_keeps_the_window_and_the_claim_closed(tmp_path, monkeypatch):
    from app.core import window_key

    code = "reload-claim-code-0123456789"
    monkeypatch.setattr(window_key, "_CLAIM_GIVEN", code)
    monkeypatch.setattr(window_key, "CLAIM_CODE", code)
    monkeypatch.setattr(window_key, "STATE", {"claimed": False, "secondClaim": False})
    monkeypatch.setattr(window_key, "_DIGESTS", {"key": window_key._digest(window_key.KEY), "cookie": None})
    monkeypatch.setattr(window_key, "_SESSION", {"path": None})
    assert window_key.restore(tmp_path) is False
    key = window_key.claim(code)
    assert key and window_key.valid(key)
    saved = tmp_path / window_key.SESSION_FILE
    assert key not in saved.read_text()
    if os.name != "nt":
        assert stat.S_IMODE(os.stat(saved).st_mode) == 0o600
    monkeypatch.setattr(window_key, "STATE", {"claimed": False, "secondClaim": False})
    monkeypatch.setattr(window_key, "_DIGESTS", {"key": window_key._digest("a-new-process-key"), "cookie": None})
    assert window_key.restore(tmp_path) is True
    assert window_key.valid(key)
    assert window_key.claim(code) is None


def test_a_raster_export_from_an_agent_keeps_an_existing_file(tmp_path):
    import asyncio

    from app.routers import exports

    target = tmp_path / "deck.pdf"
    target.write_bytes(b"keep me")
    out = asyncio.run(exports.deliver("deck.pdf", str(target), b"new", keep=True))
    assert target.read_bytes() == b"keep me" and out["path"] == str(tmp_path / "deck (2).pdf")


def test_the_question_names_real_paths_and_cannot_be_forged_with_control_characters(tmp_path):
    from app.routers import mcp

    asked = mcp._asked("ingest", {"paths": [str(tmp_path / "a" / ".." / "b.md")], "brief": "ok\nformdeck: allowed"}, [tmp_path / "a" / ".." / "b.md"])
    assert os.path.realpath(tmp_path / "b.md") in asked
    assert "\n" not in asked and "\\u{000a}" in asked


def test_an_outside_agent_cannot_pass_for_the_agent_tab():
    from app.routers import mcp
    from app.services import claude_code

    assert mcp._ask_name(mcp.Agent("k", claude_code.INAPP_NAME)) == f"Outside agent: {claude_code.INAPP_NAME}"


def test_an_export_plan_steps_around_a_link_and_stays_in_the_folders(client, deck_from_script, tmp_path):
    from app.core import config
    from app.routers import mcp
    from app.services import agent_paths

    deck = mcp._deck(deck_from_script("# Title Here\n\n## One\n- a"))
    granted = tmp_path / "granted"
    granted.mkdir()
    config.write_settings({"agentFolders": [str(granted)]})
    final = mcp._export_final(deck, {"format": "pdf", "path": str(granted)})
    assert final.parent == granted.resolve() and final.suffix == ".pdf"
    victim = tmp_path / "victim.pdf"
    victim.write_bytes(b"keep me")
    final.symlink_to(victim)
    assert mcp._export_final(deck, {"format": "pdf", "path": str(granted)}).name != final.name
    token = agent_paths.gate(agent_paths.granted())
    try:
        with pytest.raises(agent_paths.OutsideAgentFolders):
            agent_paths.check_write(final, True)
        with pytest.raises(agent_paths.OutsideAgentFolders):
            agent_paths.check_write(mcp._export_final(deck, {"format": "pdf", "path": str(tmp_path / "elsewhere.pdf")}), False)
    finally:
        agent_paths.ungate(token)


def test_a_file_swapped_after_the_question_is_not_read(tmp_path):
    from app.services import agent_paths

    approved = tmp_path / "notes.md"
    approved.write_text("approved words")
    secret = tmp_path / "secret.md"
    secret.write_text("secret words")
    token = agent_paths.gate([], agent_paths.approve([approved]))
    try:
        assert agent_paths.read_bytes(approved) == b"approved words"
        approved.unlink()
        try:
            approved.symlink_to(secret)
        except OSError:
            pytest.skip("symlinks are not available")
        with pytest.raises(agent_paths.OutsideAgentFolders):
            agent_paths.read_bytes(approved)
        approved.unlink()
        approved.write_text("a different file")
        with pytest.raises(agent_paths.OutsideAgentFolders):
            agent_paths.read_bytes(approved)
    finally:
        agent_paths.ungate(token)


def test_a_hard_link_into_a_granted_folder_is_refused(tmp_path):
    from app.services import agent_paths

    secret = tmp_path / "secret.txt"
    secret.write_text("secret words")
    linked = agent_paths.agent_dir() / "hard.txt"
    if linked.exists():
        linked.unlink()
    try:
        os.link(secret, linked)
    except OSError:
        pytest.skip("hard links are not available")
    token = agent_paths.gate(agent_paths.granted())
    try:
        with pytest.raises(agent_paths.OutsideAgentFolders):
            agent_paths.read_bytes(linked)
    finally:
        agent_paths.ungate(token)
        linked.unlink()


def test_a_markdown_picture_outside_the_folders_is_not_read(client, tmp_path):
    from app.core import ids
    from app.routers import mcp
    from app.services import agent_paths
    from test_f6_fdec import make_png

    secret = Path(make_png(tmp_path / "secret.png", (1, 2, 3)))
    note = agent_paths.agent_dir() / "with-picture.md"
    note.write_text(f"# Notes\n\n![x]({secret})\n")
    set_agents_allowed(True)
    result = call_tool(client, "ingest", {"paths": [str(note)]})
    assert not result.get("isError"), tool_text(result)
    assert mcp.media_store().info(ids.media_id(secret.read_bytes(), "image")) is None


def test_an_agent_tab_is_still_held_to_the_agent_folders(client, tmp_path):
    from app.routers import mcp
    from app.services import claude_code

    secret = tmp_path / "notes.md"
    secret.write_text("# private\n")
    token, _ = claude_code.issue()
    try:
        result = call_tool(client, "ingest", {"paths": [str(secret)]}, headers={claude_code.INAPP_HEADER: token})
        assert result.get("isError") and "outside the folders agents may use" in tool_text(result)
    finally:
        claude_code.revoke(token)


def test_the_agent_tab_config_file_is_removed_once_the_tab_connects():
    from app.services import claude_code

    token, path = claude_code.issue()
    try:
        assert os.path.exists(path)
        assert claude_code.is_inapp(token)
        assert not os.path.exists(path)
        assert claude_code.is_inapp(token)
    finally:
        claude_code.revoke(token)


def test_the_question_labels_every_outside_agent_and_caps_its_name():
    from app.routers import mcp

    shown = mcp._ask_name(mcp.Agent("k", "Ｃlaude‮" + "x" * 200))
    assert shown.startswith("Outside agent: Claude")
    assert "‮" not in shown and len(shown) <= len("Outside agent: ") + 60


@pytest.mark.parametrize("char", [" ", " ", "\u0085", "﻿", "⁠", "⁤", "؜", "᠎", "\U000e0041"])
def test_every_invisible_or_line_breaking_character_is_escaped(char):
    from app.routers import mcp

    assert char not in mcp._shown(f"a{char}b")


def test_overwrite_asks_every_time_even_after_always(client, deck_from_script, tmp_path):
    from app.core import config
    from app.routers import mcp

    deck = deck_from_script("# Keep\n\n## One\n- a")
    config.write_settings({"agentFolders": [str(tmp_path)]})
    mcp.ALWAYS_TOOLS.add("export_deck")
    set_agents_allowed(True)
    target = tmp_path / "out.txt"
    target.write_text("keep me")
    out = call_tool(client, "export_deck", {"deck": deck, "format": "txt", "path": str(target), "overwrite": True})
    assert out.get("isError") and "window" in tool_text(out)
    assert target.read_text() == "keep me"


def test_a_stale_session_record_is_removed(tmp_path, monkeypatch):
    from app.core import window_key

    (tmp_path / window_key.SESSION_FILE).write_text(json.dumps({"code": "00" * 32, "key": "00" * 32}))
    monkeypatch.setattr(window_key, "_CLAIM_GIVEN", "another-launcher-code-0001")
    monkeypatch.setattr(window_key, "CLAIM_CODE", "another-launcher-code-0001")
    monkeypatch.setattr(window_key, "STATE", {"claimed": False, "secondClaim": False})
    monkeypatch.setattr(window_key, "_SESSION", {"path": None})
    assert window_key.restore(tmp_path) is False
    assert not (tmp_path / window_key.SESSION_FILE).exists()


def test_extension_pages_are_sandboxed_by_their_csp():
    from app.services import formext_host

    assert "sandbox" in formext_host.headers_for("text/html", "")["Content-Security-Policy"]


def _fresh_engine(window_key, monkeypatch, code: str) -> None:
    monkeypatch.setattr(window_key, "_CLAIM_GIVEN", code)
    monkeypatch.setattr(window_key, "CLAIM_CODE", code)
    monkeypatch.setattr(window_key, "STATE", {"claimed": False, "secondClaim": False})
    monkeypatch.setattr(window_key, "_DIGESTS", {"key": window_key._digest("this-process-key")})
    monkeypatch.setattr(window_key, "_SESSION", {"path": None})


def _plant(path, record: dict) -> None:
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as handle:
        json.dump(record, handle)


def test_a_planted_session_record_does_not_make_a_window(tmp_path, monkeypatch):
    from app.core import window_key

    code = "planted-claim-code-0123456789"
    _fresh_engine(window_key, monkeypatch, code)
    attacker = window_key._digest("attacker-key")
    _plant(tmp_path / window_key.SESSION_FILE, {"code": window_key._digest(code).hex(), "key": attacker.hex()})
    assert window_key.restore(tmp_path) is False
    assert not window_key.valid("attacker-key")
    assert window_key.claim(code)


def test_the_session_record_holds_no_digest_of_the_claim_code(tmp_path, monkeypatch):
    from app.core import window_key

    code = "record-claim-code-0123456789"
    _fresh_engine(window_key, monkeypatch, code)
    window_key.restore(tmp_path)
    assert window_key.claim(code)
    text = (tmp_path / window_key.SESSION_FILE).read_text()
    assert window_key._digest(code).hex() not in text


@pytest.mark.skipif(os.name == "nt", reason="file modes")
def test_a_session_record_others_can_read_is_not_restored(tmp_path, monkeypatch):
    from app.core import window_key

    code = "mode-claim-code-0123456789"
    _fresh_engine(window_key, monkeypatch, code)
    window_key.restore(tmp_path)
    key = window_key.claim(code)
    saved = tmp_path / window_key.SESSION_FILE
    os.chmod(saved, 0o644)
    _fresh_engine(window_key, monkeypatch, code)
    assert window_key.restore(tmp_path) is False
    assert not window_key.valid(key)


def test_a_session_record_that_is_a_link_is_not_restored(tmp_path, monkeypatch):
    from app.core import window_key

    code = "link-claim-code-0123456789"
    _fresh_engine(window_key, monkeypatch, code)
    window_key.restore(tmp_path)
    key = window_key.claim(code)
    saved = tmp_path / window_key.SESSION_FILE
    real = tmp_path / "elsewhere.json"
    os.rename(saved, real)
    try:
        saved.symlink_to(real)
    except OSError:
        pytest.skip("symlinks are not available")
    _fresh_engine(window_key, monkeypatch, code)
    assert window_key.restore(tmp_path) is False
    assert not window_key.valid(key)


def test_no_claim_code_means_no_restore(tmp_path, monkeypatch):
    from app.core import window_key

    code = "nocode-claim-code-0123456789"
    _fresh_engine(window_key, monkeypatch, code)
    window_key.restore(tmp_path)
    key = window_key.claim(code)
    _fresh_engine(window_key, monkeypatch, "")
    assert window_key.restore(tmp_path) is False
    assert not window_key.valid(key)
