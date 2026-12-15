import importlib
import logging
import os
import socket
import threading
import time
from pathlib import Path

START_LIMIT = 90.0
MCP_PATH = "/mcp"
_HELD: dict = {}


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def _staged(name: str) -> Path | None:
    try:
        return Path(importlib.import_module(name).__file__).resolve().parent
    except (ImportError, TypeError):
        return None


def _environment(home: str, port: int) -> Path:
    data = Path(home) / "formdeck"
    data.mkdir(parents=True, exist_ok=True)
    os.environ["HOME"] = home
    os.environ["FORMDECK_DATA_DIR"] = str(data)
    os.environ["FORMDECK_PORT"] = str(port)
    os.environ["FORMDECK_PLATFORM"] = "android"
    os.environ["FORMDECK_DESKTOP"] = "1"
    os.environ["FORMDECK_WINDOW_KEY_STDOUT"] = "1"
    os.environ["FORMDECK_WINDOW_URL"] = f"http://127.0.0.1:{port}"
    os.environ.setdefault("TMPDIR", str(Path(home) / "tmp"))
    Path(os.environ["TMPDIR"]).mkdir(parents=True, exist_ok=True)
    dist = _staged("formdeck_dist")
    if dist is not None and (dist / "index.html").is_file():
        os.environ["FORMDECK_DIST"] = str(dist)
        notices = dist.parent / "THIRD-PARTY-NOTICES.txt"
        if notices.is_file():
            os.environ["FORMDECK_NOTICES"] = str(notices)
    return data


def start(home: str, secrets_key) -> str:
    if _HELD.get("address"):
        return _HELD["address"]
    port = _free_port()
    data = _environment(home, port)
    from app.services.chat import keys

    keys.use_android_key(bytes(secrets_key))

    import uvicorn

    from app.core import runtime, window_key
    from app.main import app

    log = logging.getLogger("formdeck")
    runtime.start_logging(data)
    runtime.claim(data)
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, loop="asyncio", http="h11", ws="wsproto",
                                           lifespan="on", log_level="warning", access_log=False))
    failure: list[BaseException] = []

    def serve() -> None:
        try:
            server.run()
        except BaseException as err:
            failure.append(err)
            log.exception("the engine stopped on an error")
        finally:
            runtime.release(data)

    thread = threading.Thread(target=serve, name="formdeck-engine", daemon=True)
    thread.start()
    deadline = time.monotonic() + START_LIMIT
    while not server.started:
        if failure or not thread.is_alive():
            raise RuntimeError(f"the engine stopped before it served: {failure[0] if failure else 'no reason given'}")
        if time.monotonic() > deadline:
            raise RuntimeError(f"the engine did not start within {int(START_LIMIT)} seconds")
        time.sleep(0.05)
    log.info("android engine serving on 127.0.0.1:%s with data in %s", port, data)
    _HELD.update(server=server, thread=thread, address=f"http://127.0.0.1:{port}\n{window_key.KEY}\n{MCP_PATH}")
    return _HELD["address"]


def alive() -> bool:
    thread = _HELD.get("thread")
    server = _HELD.get("server")
    return bool(thread and thread.is_alive() and server and not server.should_exit)


def stop() -> None:
    server = _HELD.get("server")
    thread = _HELD.get("thread")
    if server is not None:
        server.should_exit = True
    if thread is not None:
        thread.join(10)
    _HELD.clear()
