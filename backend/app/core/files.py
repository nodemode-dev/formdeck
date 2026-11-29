import os
import re
import shutil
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
