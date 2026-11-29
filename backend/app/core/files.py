import os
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
