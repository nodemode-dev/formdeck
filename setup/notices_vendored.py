import os
from typing import List, Optional, Tuple

TEXTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "licence_texts")
SOURCE = "SOURCE.txt"
Files = List[Tuple[str, str]]


def folder(kind: str, name: str, version: str) -> str:
    return os.path.join(TEXTS, kind, f"{name}-{version}")


def _read(path: str) -> str:
    with open(path, encoding="utf-8") as handle:
        return handle.read()


def _field(source: str, key: str) -> str:
    return next((line.split(": ", 1)[1].strip() for line in source.splitlines() if line.startswith(f"{key}: ")), "")


def _note(what: str, source: str) -> str:
    if source.startswith("reconstructed"):
        text = _field(source, "Standard text") or "the SPDX licence list"
        return (f"The {what} carries no licence file and none exists upstream; the text below is reconstructed from "
                f"the SPDX {_field(source, 'Declared licence')} text ({text}) with the holders its metadata names, "
                f"as SOURCE.txt records.")
    return (f"The {what} carries no licence file; the texts below are the upstream files from "
            f"{_field(source, 'Repository')} at {_field(source, 'Ref')}, as SOURCE.txt records.")


def lookup(kind: str, name: str, version: str, what: str) -> Optional[Tuple[Files, str]]:
    """The kept licence files and the note naming their source, or None when the repository keeps none."""
    path = folder(kind, name, version)
    if not os.path.isfile(os.path.join(path, SOURCE)):
        return None
    names = sorted(n for n in os.listdir(path) if n != SOURCE and os.path.isfile(os.path.join(path, n)))
    source = _read(os.path.join(path, SOURCE))
    files = [(n, _read(os.path.join(path, n))) for n in names] + [(SOURCE, source)]
    return files, _note(what, source)
