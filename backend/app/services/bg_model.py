import hashlib
import importlib.util
import json
import os
import threading
from pathlib import Path

import httpx

from app.core import config

ID = "u2net-onnx"
NAME = "U2-Net (background and subject)"
FILE = "u2net.onnx"
URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx"
SHA256 = "8d10d2f3bb75ae3b6d527c77944fc5e7dcd94b29809d47a739a7a728a912b491"
SIZE = 175_997_641
LICENSE = "Apache-2.0"
CHUNK = 1 << 20
HEADER = "X-Formdeck-Model"
ANDROID = config.not_on_android("Remove Background", "Its model runtime has no Android build; pictures keep their backgrounds.")

_lock = threading.Lock()
_cancel = threading.Event()
_job: dict = {"thread": None, "received": 0, "error": None}


def models_dir() -> Path:
    raw = config.env("MODELS_DIR")
    folder = Path(raw).expanduser() if raw else config.data_dir() / "Models"
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def path() -> Path:
    return models_dir() / FILE


def _partial() -> Path:
    return models_dir() / f"{FILE}.download"


def _sidecar() -> Path:
    return models_dir() / f"{FILE}.json"


def runtime() -> bool:
    if config.on_android():
        return False
    try:
        return all(importlib.util.find_spec(m) is not None for m in ("onnxruntime", "numpy"))
    except (ImportError, ValueError):
        return False


def installed() -> bool:
    target = path()
    try:
        if not target.is_file() or target.stat().st_size != SIZE:
            return False
        return json.loads(_sidecar().read_text(encoding="utf-8")).get("sha256") == SHA256
    except (OSError, ValueError, AttributeError):
        return False


def downloading() -> bool:
    thread = _job["thread"]
    return thread is not None and thread.is_alive()


def status() -> dict:
    busy = downloading()
    done = installed()
    if busy:
        received = _job["received"]
    else:
        try:
            received = SIZE if done else _partial().stat().st_size
        except OSError:
            received = 0
    return {
        "id": ID, "name": NAME, "installed": done, "runtime": runtime(), "downloading": busy,
        "progress": round(received / SIZE, 4) if busy or received else None, "received": received, "size": SIZE,
        "license": LICENSE, "sha256": SHA256, "error": ANDROID if config.on_android() else None if busy or done else _job["error"],
    }


def start() -> dict:
    if config.on_android():
        return status()
    with _lock:
        if not downloading() and not installed():
            _cancel.clear()
            _job["error"] = None
            _job["received"] = 0
            thread = threading.Thread(target=_run, name="bg-model-download", daemon=True)
            _job["thread"] = thread
            thread.start()
    return status()


def _run() -> None:
    try:
        _fetch()
    except InterruptedError:
        _partial().unlink(missing_ok=True)
    except httpx.HTTPError as exc:
        _job["error"] = f"The download of {NAME} stopped ({type(exc).__name__}). Install again to resume it."
    except (OSError, ValueError) as exc:
        _job["error"] = str(exc)
    except Exception as exc:
        _job["error"] = f"The download of {NAME} failed ({type(exc).__name__}: {str(exc).strip()[:160]}). Install again to retry it."


def _hash_of(part: Path):
    digest = hashlib.sha256()
    with part.open("rb") as src:
        for block in iter(lambda: src.read(CHUNK), b""):
            digest.update(block)
    return digest


def _record() -> None:
    _sidecar().write_text(json.dumps({"id": ID, "url": URL, "sha256": SHA256, "bytes": SIZE, "license": LICENSE}), encoding="utf-8")


def _adopt() -> bool:
    target = path()
    try:
        if not target.is_file() or target.stat().st_size != SIZE:
            return False
    except OSError:
        return False
    if _hash_of(target).hexdigest() != SHA256:
        return False
    _record()
    return True


def _fetch() -> None:
    if _adopt():
        _job["received"] = SIZE
        return
    part = _partial()
    have = part.stat().st_size if part.is_file() else 0
    if have >= SIZE:
        part.unlink()
        have = 0
    digest = _hash_of(part) if have else hashlib.sha256()
    _job["received"] = have
    headers = {"Range": f"bytes={have}-"} if have else {}
    with httpx.stream("GET", URL, headers=headers, follow_redirects=True, timeout=httpx.Timeout(30.0, read=120.0)) as res:
        if have and res.status_code != 206:
            part.unlink(missing_ok=True)
            have = 0
            digest = hashlib.sha256()
            _job["received"] = 0
            if res.status_code == 416:
                raise ValueError(f"The partial download of {NAME} could not be resumed, so it was discarded. Install again to start over.")
        res.raise_for_status()
        with part.open("ab" if have else "wb") as out:
            for chunk in res.iter_bytes(CHUNK):
                if _cancel.is_set():
                    raise InterruptedError("cancelled")
                if have + len(chunk) > SIZE:
                    out.close()
                    part.unlink(missing_ok=True)
                    raise ValueError(f"The download of {NAME} is larger than the pinned {SIZE:,} bytes, so it was discarded.")
                out.write(chunk)
                digest.update(chunk)
                have += len(chunk)
                _job["received"] = have
    if have != SIZE:
        raise ValueError(f"The download of {NAME} ended at {have:,} of {SIZE:,} bytes. Install again to resume it.")
    found = digest.hexdigest()
    if found != SHA256:
        part.unlink(missing_ok=True)
        raise ValueError(f"The download of {NAME} does not match its pinned SHA-256 (expected {SHA256[:16]}..., got {found[:16]}...), so it was discarded.")
    _sidecar().unlink(missing_ok=True)
    os.replace(part, path())
    _record()


def remove() -> dict:
    with _lock:
        thread = _job["thread"]
        if thread is not None and thread.is_alive():
            _cancel.set()
            thread.join(timeout=10)
        for item in (_partial(), _sidecar(), path()):
            item.unlink(missing_ok=True)
        _job["error"] = None
        _job["received"] = 0
    from app.services import bg_remove

    bg_remove.forget()
    return status()


def wait(timeout: float) -> bool:
    thread = _job["thread"]
    if thread is not None:
        thread.join(timeout=timeout)
    return installed()
