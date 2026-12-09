import os
from contextvars import ContextVar
from pathlib import Path

from app.core import config

SETTING = "agentFolders"
AGENT_FOLDER = "Agent"
_GATE: ContextVar[tuple[Path, ...] | None] = ContextVar("agent_read_gate", default=None)


class OutsideAgentFolders(PermissionError):
    pass


def agent_dir() -> Path:
    folder = config.data_dir() / AGENT_FOLDER
    folder.mkdir(parents=True, exist_ok=True)
    if os.name != "nt":
        os.chmod(folder, 0o700)
    return folder


def granted() -> list[Path]:
    extra = config.read_settings().get(SETTING)
    named = [Path(str(x)).expanduser() for x in extra if isinstance(x, str) and x.strip()] if isinstance(extra, list) else []
    return [agent_dir(), config.exports_dir(), *[p for p in named if p.is_absolute()]]


def _real(path: Path) -> Path:
    return Path(os.path.realpath(path))


def inside(path: Path, folders: list[Path] | None = None) -> bool:
    target = _real(path)
    for folder in folders if folders is not None else granted():
        try:
            target.relative_to(_real(folder))
            return True
        except ValueError:
            continue
    return False


def outside(paths: list[Path]) -> list[Path]:
    folders = granted()
    return [p for p in paths if not inside(p, folders)]


def gate(folders: list[Path]):
    return _GATE.set(tuple(folders))


def ungate(token) -> None:
    _GATE.reset(token)


def check(path: Path) -> Path:
    folders = _GATE.get()
    if folders is not None and not inside(Path(path), list(folders)):
        raise OutsideAgentFolders(f"{path} is outside the folders agents may use. Put the file in formdeck's Agent folder, or add it with add_media (formdeck then asks the person) and use the media id it gives.")
    return Path(path)
