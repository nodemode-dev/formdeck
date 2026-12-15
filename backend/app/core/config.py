import json
import os
import sys
import threading
from pathlib import Path

from app import __version__

APP_NAME = "formdeck"
APP_TITLE = "formdeck"
VERSION = __version__
FRONTEND_PORT = 5197
PREVIEW_PORT = 5297
BACKEND_PORT = 8197
MAX_UPLOAD_BYTES = 1024 * 1024 * 1024
MAX_DECK_BYTES = 64 * 1024 * 1024
BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_DIR = BACKEND_DIR.parent


def _load_env_file() -> None:
    env = BACKEND_DIR / ".env"
    if not env.is_file():
        return
    for line in env.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        if value.strip():
            os.environ.setdefault(key.strip(), value.strip())


_load_env_file()


def env(key: str, default: str | None = None) -> str | None:
    value = os.environ.get(f"FORMDECK_{key}")
    if value is None:
        value = os.environ.get(f"FORMSLD_{key}")
    return default if value is None else value


def _ensure(path: Path) -> Path:
    path.mkdir(parents=True, exist_ok=True)
    return path


def _default_data_dir() -> Path:
    home = Path.home()
    current = home / "formdeck"
    for legacy in (home / "FormDeck", home / "Formsld"):
        if not current.exists() and legacy.is_dir():
            try:
                legacy.rename(current)
            except OSError:
                return legacy
    return current


def data_dir() -> Path:
    raw = env("DATA_DIR")
    return _ensure(Path(raw).expanduser() if raw else _default_data_dir())


def decks_dir() -> Path:
    return _ensure(data_dir() / "Decks")


def templates_dir() -> Path:
    return _ensure(data_dir() / "Templates")


def media_dir() -> Path:
    return _ensure(data_dir() / "Media")


def intake_dir() -> Path:
    return _ensure(data_dir() / "Intake")


def exports_dir() -> Path:
    return _ensure(data_dir() / "Exports")


def settings_path() -> Path:
    return data_dir() / "settings.json"


def discovery_path() -> Path:
    return data_dir() / "engine.json"


def resource_dir() -> Path:
    return Path(getattr(sys, "_MEIPASS", BACKEND_DIR))


NOTICES_NAME = "THIRD-PARTY-NOTICES.txt"


def notices_path() -> Path:
    if env("NOTICES"):
        return Path(env("NOTICES"))
    return Path(sys._MEIPASS) / NOTICES_NAME if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS") else REPO_DIR / NOTICES_NAME


def fonts_dir() -> Path:
    bundled = resource_dir() / "fonts"
    return bundled if bundled.is_dir() else BACKEND_DIR / "app" / "fonts"


def is_desktop() -> bool:
    return env("DESKTOP") == "1"


def on_android() -> bool:
    return env("PLATFORM") == "android"


def not_on_android(what: str, instead: str = "") -> str:
    return f"{what} is not available in formdeck for Android." + (f" {instead}" if instead else "")


def cors_origins() -> list[str]:
    raw = env("CORS_ORIGINS")
    if raw:
        return [o.strip() for o in raw.split(",") if o.strip()]
    return [f"http://localhost:{FRONTEND_PORT}", f"http://127.0.0.1:{FRONTEND_PORT}", f"http://localhost:{PREVIEW_PORT}", "tauri://localhost", "http://tauri.localhost"]


def dist_dir() -> Path | None:
    raw = env("DIST")
    if raw and (Path(raw) / "index.html").is_file():
        return Path(raw)
    return None


def stored_settings() -> dict:
    try:
        found = json.loads(settings_path().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return found if isinstance(found, dict) else {}


def read_settings() -> dict:
    from app.core import seal

    return seal.effective(stored_settings())


_SETTINGS_LOCK = threading.RLock()


def write_settings(patch: dict) -> dict:
    with _SETTINGS_LOCK:
        return _write_settings(patch)


def _write_settings(patch: dict) -> dict:
    from app.core import files, seal

    stored = stored_settings()
    patch = {k: v for k, v in patch.items() if k not in ("seal", "sealBroken")}
    if patch.get("agentsBlocked"):
        patch = {**patch, "agentsBlocked": True, "agentsAllowed": False}
    elif patch.get("agentsAllowed"):
        patch = {**patch, "agentsBlocked": False}
    if any(k in patch for k in ("agentsAllowed", "agentsBlocked", "claude") + seal.LATER):
        current = seal.effective(stored)
        merged = seal.sign({**stored, **{k: current[k] for k in ("agentsAllowed", "claude") + seal.LATER if k in current}, **patch})
    else:
        merged = {**stored, **patch}
    files.write_whole(settings_path(), json.dumps(merged, indent=2).encode("utf-8"))
    return read_settings()
