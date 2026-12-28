import csv
import io
import json
import os
import re
from pathlib import Path

from app.core import config

ASKED_FILE = "linked-network-files.json"
EXTS = {".xlsx", ".xlsm", ".csv", ".tsv"}
_CELL = re.compile(r"^\$?([A-Za-z]{1,3})\$?(\d+)$")
_COMMA_DECIMAL = re.compile(r"[+-]?(\d{1,3}(\.\d{3})+|\d*),\d+%?")
_SHORT_DECIMAL = re.compile(r"[+-]?\d*,(\d{1,2}|\d{4,})%?")


class WorkbookError(ValueError):
    pass


def _path(raw: str) -> Path:
    p = Path(str(raw or "").strip()).expanduser()
    if p.suffix.lower() not in EXTS:
        raise WorkbookError("Link a .xlsx, .xlsm, .csv or .tsv file.")
    if not p.is_file():
        raise WorkbookError(f"No file at {p}.")
    return p


def _mapped_to(drive: str) -> str:
    if os.name != "nt":
        return ""
    import ctypes
    found, size = ctypes.create_unicode_buffer(1024), ctypes.c_ulong(1024)
    return found.value if ctypes.windll.mpr.WNetGetConnectionW(drive, found, ctypes.byref(size)) in (0, 1201) else ""


def _network_target(raw: str) -> str:
    text = str(raw or "").strip().replace("/", "\\")
    if text.lower().startswith("\\\\?\\") and text[5:6] == ":":
        text = text[4:]
    if text[1:2] == ":" and (remote := _mapped_to(text[:2])):
        text = remote + text[2:]
    return text.lower() if text.startswith("\\\\") else ""


def _asked() -> set[str]:
    try:
        return set(json.loads((config.data_dir() / ASKED_FILE).read_text(encoding="utf-8")))
    except (OSError, ValueError, TypeError):
        return set()


def _remember(target: str) -> None:
    known = _asked()
    if target in known:
        return
    try:
        (config.data_dir() / ASKED_FILE).write_text(json.dumps(sorted(known | {target})), encoding="utf-8")
    except OSError:
        pass


def stat(raw: str) -> float | None:
    target = _network_target(raw)
    if target and target not in _asked():
        return None
    try:
        return _path(raw).stat().st_mtime
    except (WorkbookError, OSError):
        return None


def _col(letters: str) -> int:
    n = 0
    for ch in letters.upper():
        n = n * 26 + ord(ch) - 64
    return n


def _range(rng: str) -> tuple[int, int, int, int] | None:
    if not rng:
        return None
    parts = rng.replace(" ", "").split(":")
    if len(parts) != 2:
        raise WorkbookError("Write the range as A1:D6.")
    a, b = (_CELL.match(x) for x in parts)
    if not a or not b:
        raise WorkbookError("Write the range as A1:D6.")
    r0, c0, r1, c1 = int(a.group(2)), _col(a.group(1)), int(b.group(2)), _col(b.group(1))
    return min(r0, r1), min(c0, c1), max(r0, r1), max(c0, c1)


def _text(p: Path) -> str:
    try:
        data = p.read_bytes()
    except OSError as exc:
        raise WorkbookError(f"Could not read {p.name}: {exc.strerror or exc}. Close it in other apps and try again.") from exc
    wide = data[:2] in (b"\xff\xfe", b"\xfe\xff")
    for encoding in ("utf-16",) if wide else ("utf-8-sig", "cp1252"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            pass
    raise WorkbookError(f"Could not read the text in {p.name}. Save it as CSV UTF-8 and link it again.")


def _delimiter(sample: str) -> str:
    try:
        return csv.Sniffer().sniff(sample, ",;\t").delimiter
    except csv.Error:
        return ","


def _grid(p: Path, sheet: str | None) -> tuple[list[list], list[str], str, bool]:
    ext = p.suffix.lower()
    if ext in (".csv", ".tsv"):
        text = _text(p)
        delim = "\t" if ext == ".tsv" else _delimiter(text[:4096])
        try:
            rows = list(csv.reader(io.StringIO(text, newline=""), delimiter=delim))
        except csv.Error as exc:
            raise WorkbookError(f"Could not read {p.name}: {exc}.") from exc
        comma = delim == ";" or (delim == "\t" and any(_SHORT_DECIMAL.fullmatch(v.strip()) for r in rows for v in r))
        return rows, [p.stem], p.stem, comma
    try:
        from openpyxl import load_workbook
    except ImportError as exc:
        raise WorkbookError("Reading workbooks needs openpyxl.") from exc
    try:
        wb = load_workbook(p, read_only=True, data_only=True)
    except Exception as exc:
        raise WorkbookError(f"Could not read {p.name} ({type(exc).__name__}).") from exc
    try:
        names = list(wb.sheetnames)
        name = sheet if sheet in names else names[0]
        rows = [list(r) for r in wb[name].iter_rows(values_only=True)]
    finally:
        wb.close()
    return rows, names, name, False


def _num(v, comma: bool = False):
    if v is None or v == "":
        return None
    if isinstance(v, bool):
        return float(v)
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip()
    if comma:
        s = s.replace("\xa0", "").replace("\u202f", "")
    if comma and _COMMA_DECIMAL.fullmatch(s):
        s = s.replace(".", "").replace(",", ".")
    else:
        s = s.replace(",", "")
    pct = s.endswith("%")
    try:
        n = float(s.rstrip("%"))
    except ValueError:
        return None
    return n / 100 if pct else n


def read_table(raw: str, sheet: str | None = None, rng: str | None = None) -> dict:
    p = _path(raw)
    rows, names, name, comma = _grid(p, sheet)
    box = _range(rng or "")
    if box:
        r0, c0, r1, c1 = box
        rows = [(r + [None] * c1)[c0 - 1:c1] for r in rows[r0 - 1:r1]]
    rows = [r for r in rows if any(v not in (None, "") for v in r)]
    if not rows:
        raise WorkbookError("That range is empty.")
    width = max(len(r) for r in rows)
    rows = [list(r) + [None] * (width - len(r)) for r in rows]
    while width > 1 and all(r[width - 1] in (None, "") for r in rows):
        width -= 1
        rows = [r[:width] for r in rows]
    if len(rows) < 2 or width < 2:
        raise WorkbookError("Put categories in the first column and series names in the first row, with values below.")
    head, body = rows[0], rows[1:]
    series = [{"name": str(head[c]) if head[c] not in (None, "") else f"Series {c}", "values": [_num(r[c], comma) for r in body]} for c in range(1, width)]
    cats = ["" if r[0] is None else r[0].date().isoformat() if hasattr(r[0], "date") and callable(r[0].date) else str(r[0]) for r in body]
    if target := _network_target(raw):
        _remember(target)
    return {"sheets": names, "sheet": name, "categories": cats, "series": series, "mtime": p.stat().st_mtime, "path": str(p)}
