import os
import re
import shutil
import stat
import tempfile
from pathlib import Path

NEW_FILE_MODE = 0o644


def write_whole(path: Path, data: bytes) -> None:
    path = Path(os.path.realpath(path)) if Path(path).is_symlink() else Path(path)
    fd, part = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".part", dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        if path.is_file():
            shutil.copymode(path, part)
        else:
            os.chmod(part, NEW_FILE_MODE)
        os.replace(part, path)
    except BaseException:
        try:
            os.unlink(part)
        except OSError:
            pass
        raise


NEW_NAME_LIMIT = 10000


def new_names(name: str):
    stem, suffix = Path(name).stem, Path(name).suffix
    yield name
    for n in range(2, NEW_NAME_LIMIT):
        yield f"{stem} ({n}){suffix}"


def _claim(part: str, path: Path) -> bool:
    try:
        os.link(part, path)
        return True
    except FileExistsError:
        return False
    except OSError:
        pass
    try:
        os.close(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, NEW_FILE_MODE))
    except FileExistsError:
        return False
    try:
        os.replace(part, path)
    except BaseException:
        try:
            os.unlink(path)
        except OSError:
            pass
        raise
    return True


NOFOLLOW = getattr(os, "O_NOFOLLOW", 0)
DIRECTORY = getattr(os, "O_DIRECTORY", 0)
CLOEXEC = getattr(os, "O_CLOEXEC", 0)


def _open_folder(folder: tuple[str, int, int]) -> int:
    path, dev, ino = folder
    fd = os.open(path, os.O_RDONLY | DIRECTORY | NOFOLLOW | CLOEXEC)
    st = os.fstat(fd)
    if (st.st_dev, st.st_ino) != (dev, ino):
        os.close(fd)
        raise OSError(f"{path} is not the folder that was approved; it was moved or replaced.")
    return fd


def write_in(folder: tuple[str, int, int], name: str, data: bytes, replace: bool) -> Path:
    if os.sep in name or (os.altsep and os.altsep in name) or name in ("", ".", ".."):
        raise OSError(f"{name} is not a file name.")
    dfd = _open_folder(folder)
    part = f".{name[:60]}.{os.getpid()}.{os.urandom(6).hex()}.part"
    try:
        fd = os.open(part, os.O_WRONLY | os.O_CREAT | os.O_EXCL | NOFOLLOW | CLOEXEC, NEW_FILE_MODE, dir_fd=dfd)
        with os.fdopen(fd, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        if replace:
            try:
                st = os.stat(name, dir_fd=dfd, follow_symlinks=False)
                if stat.S_ISREG(st.st_mode) and st.st_nlink > 1:
                    raise OSError(f"{name} has other names (a hard link); formdeck does not replace it for an agent.")
            except FileNotFoundError:
                pass
            os.replace(part, name, src_dir_fd=dfd, dst_dir_fd=dfd)
        else:
            os.link(part, name, src_dir_fd=dfd, dst_dir_fd=dfd, follow_symlinks=False)
        return Path(folder[0]) / name
    finally:
        try:
            os.unlink(part, dir_fd=dfd)
        except OSError:
            pass
        os.close(dfd)


def plain_name(name: str) -> str:
    stem, suffix = Path(name).stem, Path(name).suffix
    stem = re.sub(r"\.{2,}", ".", stem).lstrip(" .-()").rstrip(" .") or "slides"
    return f"{stem}{suffix}"


def write_new(folder: Path, name: str, data: bytes) -> Path:
    folder, name = Path(folder), plain_name(name)
    fd, part = tempfile.mkstemp(prefix=f".{name}.", suffix=".part", dir=folder)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(part, NEW_FILE_MODE)
        for candidate in new_names(name):
            if _claim(part, folder / candidate):
                return folder / candidate
        raise FileExistsError(f"Every name for {name} in {folder} is taken.")
    finally:
        try:
            os.unlink(part)
        except OSError:
            pass
