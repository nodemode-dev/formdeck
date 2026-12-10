import re

import pytest

READS = {"GET", "HEAD", "OPTIONS"}
OPEN = {("POST", "/api/window/key")}
REFUSED = {"detail": "Only the formdeck window can do this"}


def write_operations(app):
    return [(m.upper(), path) for path, item in app.openapi()["paths"].items() for m in item if m.upper() not in READS]


def concrete(path):
    return re.sub(r"\{[^}]+\}", "1", path)


def test_the_open_list_is_short_and_named():
    from app.core import window_key

    assert set(window_key.OPEN) == {"/api/window/key", "/api/health", "/api/version"}


def test_every_write_route_needs_the_window_key(app, bare):
    ops = write_operations(app)
    assert len(ops) > 60
    answered = []
    for method, path in ops:
        if (method, path) in OPEN or path.startswith("/mcp"):
            continue
        for headers in ({}, {"x-formdeck-window-key": "x" * 43}):
            r = bare.request(method, concrete(path), json={}, headers=headers)
            if r.status_code != 403 or r.json() != REFUSED:
                answered.append(f"{method} {path} {r.status_code}")
    assert not answered, "write routes that answer without the window key (add the key, or name the route in window_key.OPEN with its caller): " + ", ".join(answered)


def test_every_open_write_route_is_on_the_list(app):
    from app.core import window_key

    open_now = {(m, p) for m, p in write_operations(app) if window_key.is_open(concrete(p))}
    assert open_now == OPEN & {(m, p) for m, p in write_operations(app)}


@pytest.mark.parametrize("path", ["/api/terminal", "/api/agent/claude/open", "/api/settings", "/api/commands/align-center", "/api/extensions/a/commands/b", "/api/decks", "/api/share/links"])
def test_named_write_routes_refuse_without_the_key(bare, path):
    assert bare.post(path, json={}).status_code == 403


def test_the_mcp_path_needs_a_key(bare):
    from app.core import agent_key, config

    ping = {"jsonrpc": "2.0", "id": 1, "method": "ping", "params": {}}
    headers = {"mcp-protocol-version": "2025-11-25"}
    refused = bare.post("/mcp", json=ping, headers=headers)
    assert refused.status_code == 403 and "agent key" in refused.json()["detail"]
    assert bare.post("/mcp", json=ping, headers={**headers, "authorization": "Bearer " + "x" * 43}).status_code == 403
    agent_key.ensure(config.data_dir())
    token = agent_key.read(config.data_dir())
    assert bare.post("/mcp", json=ping, headers={**headers, "authorization": f"Bearer {token}"}).status_code == 200


def test_the_window_key_lets_a_write_through(client):
    assert client.post("/api/settings", json={"author": "tester"}).status_code == 200
    assert client.post("/api/decks", json={}).status_code != 403
