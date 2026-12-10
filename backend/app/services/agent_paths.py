import os
import stat
import sys
from contextvars import ContextVar
from dataclasses import dataclass
from pathlib import Path

from app.core import config

SETTING = "agentFolders"
AGENT_FOLDER = "Agent"
NOFOLLOW = getattr(os, "O_NOFOLLOW", 0)
CLOEXEC = getattr(os, "O_CLOEXEC", 0)
UNKNOWN = -1


@dataclass(frozen=True)
class Gate:
    folders: tuple[Path, ...]
    approved: tuple[tuple[str, int, int], ...] = ()


_GATE: ContextVar[Gate | None] = ContextVar("agent_read_gate", default=None)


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


def real(path) -> Path:
    return Path(os.path.realpath(path))


def inside(path: Path, folders: list[Path] | None = None) -> bool:
    target = real(path)
    for folder in folders if folders is not None else granted():
        try:
            target.relative_to(real(folder))
            return True
        except ValueError:
            continue
    return False


def outside(paths: list[Path]) -> list[Path]:
    folders = granted()
    return [p for p in paths if not inside(p, folders)]


def identity(path) -> tuple[str, int, int]:
    target = real(path)
    try:
        st = os.stat(target)
    except OSError:
        return str(target), UNKNOWN, UNKNOWN
    return str(target), st.st_dev, st.st_ino


class Approved(tuple):
    fds: tuple[int, ...] = ()


# O_PATH (Linux) holds the inode without opening the file for reading, so a
# device or a FIFO is never touched; elsewhere a non-blocking read-only open.
HOLD = (getattr(os, "O_PATH", 0) or (os.O_RDONLY | getattr(os, "O_NONBLOCK", 0))) | NOFOLLOW | CLOEXEC


def _pinned(path) -> tuple[tuple[str, int, int], int | None]:
    target = real(path)
    try:
        fd = os.open(target, HOLD)
    except OSError:
        return identity(path), None
    st = os.fstat(fd)
    return (str(target), st.st_dev, st.st_ino), fd


def approve(paths: list[Path]) -> Approved:
    pinned = [_pinned(p) for p in paths]
    out = Approved(ident for ident, _ in pinned)
    out.fds = tuple(fd for _, fd in pinned if fd is not None)
    return out


def release(approved) -> None:
    for fd in getattr(approved, "fds", ()):
        try:
            os.close(fd)
        except OSError:
            pass
    if isinstance(approved, Approved):
        approved.fds = ()


def gate(folders: list[Path], approved: tuple[tuple[str, int, int], ...] = ()):
    return _GATE.set(Gate(tuple(real(f) for f in folders), tuple(approved)))


def gate_with(g: Gate):
    return _GATE.set(g)


def current() -> Gate | None:
    return _GATE.get()


F_GETPATH = 50
MAXPATHLEN = 1024


def fd_path(fd: int) -> Path | None:
    if sys.platform == "darwin":
        import fcntl

        try:
            raw = fcntl.fcntl(fd, F_GETPATH, b"\0" * MAXPATHLEN)
        except OSError:
            return None
        return Path(os.fsdecode(raw.split(b"\0", 1)[0]))
    if sys.platform.startswith("linux"):
        try:
            return Path(os.readlink(f"/proc/self/fd/{fd}"))
        except OSError:
            return None
    return None


def ungate(token) -> None:
    _GATE.reset(token)


def active() -> bool:
    return _GATE.get() is not None


def _refused(path, why: str = "") -> OutsideAgentFolders:
    return OutsideAgentFolders(why or f"{path} is outside the folders agents may use. Put the file in formdeck's Agent folder, or add it with add_media (formdeck then asks the person) and use the media id it gives.")


def _same(st: os.stat_result | None, dev: int, ino: int) -> bool:
    return dev == UNKNOWN or (st is not None and (st.st_dev, st.st_ino) == (dev, ino))


def _approved(target: Path, st: os.stat_result | None, g: Gate) -> bool:
    for path, dev, ino in g.approved:
        if str(target) == path:
            return _same(st, dev, ino)
        try:
            target.relative_to(path)
        except ValueError:
            continue
        try:
            folder = os.stat(path)
        except OSError:
            return False
        if stat.S_ISDIR(folder.st_mode) and _same(folder, dev, ino):
            return True
    return False


def _allowed(target: Path, st: os.stat_result | None, g: Gate) -> bool:
    return inside(target, list(g.folders)) or _approved(target, st, g)


def check(path) -> Path:
    g = _GATE.get()
    if g is None:
        return Path(path)
    target = real(path)
    try:
        st = os.stat(target)
    except OSError:
        st = None
    if not _allowed(target, st, g):
        raise _refused(path)
    return target


def read_bytes(path) -> bytes:
    g = _GATE.get()
    if g is None:
        return Path(path).read_bytes()
    target = check(path)
    fd = os.open(target, os.O_RDONLY | NOFOLLOW | CLOEXEC)
    try:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode):
            raise _refused(path, f"{path} is not a regular file.")
        if st.st_nlink > 1:
            raise _refused(path, f"{path} has other names (a hard link), so formdeck cannot tell where it really lives; agents may not read it. Copy it into formdeck's Agent folder instead.")
        try:
            now = os.lstat(target)
        except OSError:
            now = None
        if real(path) != target or now is None or (now.st_dev, now.st_ino) != (st.st_dev, st.st_ino) or not _allowed(target, st, g):
            raise _refused(path, f"{path} changed while formdeck was reading it; agents may not read it now.")
        opened = fd_path(fd)
        if opened is not None and not _allowed(opened, st, g):
            raise _refused(path, f"{path} changed while formdeck was reading it; agents may not read it now.")
        chunks = []
        while True:
            chunk = os.read(fd, 1 << 20)
            if not chunk:
                break
            chunks.append(chunk)
        return b"".join(chunks)
    finally:
        os.close(fd)


def check_write(path, overwrite: bool) -> Path:
    target = check(path)
    if not active():
        return Path(path)
    if os.path.islink(path) or os.path.islink(target):
        raise _refused(path, f"{path} is a link; formdeck does not write through a link for an agent. Give the real path.")
    if overwrite:
        try:
            st = os.lstat(target)
        except OSError:
            return target
        if stat.S_ISREG(st.st_mode) and st.st_nlink > 1:
            raise _refused(path, f"{path} has other names (a hard link); formdeck does not replace it for an agent.")
    return target
