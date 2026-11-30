import re
from typing import Dict, List, Tuple

RULE = "=" * 78
KINDS = ("runtime", "python", "npm", "crate", "font", "data")
KIND_ORDER = {kind: index for index, kind in enumerate(KINDS)}
HEADER_LINE = re.compile(r"^(" + "|".join(KINDS) + r"): (\S+) (\S+)$")
BEGIN = re.compile(r"^\[\[ begin file (.+) \]\]$")
SHARED_REF = re.compile(r"^\[\[ file (.+): shared text (T\d+) \]\]$")
SHARED_BEGIN = re.compile(r"^\[\[ begin shared text (T\d+) \]\]$")


class Section:
    def __init__(self, kind: str, name: str, version: str, licence: str, source: str,
                 files: List[Tuple[str, str]], note: str = "") -> None:
        self.kind, self.name, self.version = kind, name, version
        self.licence, self.source, self.note = licence, source, note
        self.files = [(name, body.replace("\r\n", "\n").rstrip("\n") + "\n") for name, body in files]


def _shared_texts(sections: List[Section]) -> Dict[str, str]:
    counts: Dict[str, int] = {}
    for section in sections:
        for _name, body in section.files:
            counts[body] = counts.get(body, 0) + 1
    ids: Dict[str, str] = {}
    for section in sections:
        for _name, body in section.files:
            if counts[body] > 1 and body not in ids:
                ids[body] = f"T{len(ids) + 1}"
    return ids


def render(intro: str, sections: List[Section]) -> str:
    ordered = sorted(sections, key=lambda s: (KIND_ORDER[s.kind], s.name, s.version))
    shared = _shared_texts(ordered)
    lines = [intro.rstrip("\n"), ""]
    for section in ordered:
        lines += [RULE, f"{section.kind}: {section.name} {section.version}", f"Licence: {section.licence}",
                  f"Source: {section.source}"]
        if section.note:
            lines.append(f"Note: {section.note}")
        for name, body in section.files:
            if body in shared:
                lines.append(f"[[ file {name}: shared text {shared[body]} ]]")
            else:
                lines += [f"[[ begin file {name} ]]", body.rstrip("\n"), f"[[ end file {name} ]]"]
        lines.append("")
    lines += [RULE, "Shared licence texts", ""]
    for body, ident in shared.items():
        lines += [f"[[ begin shared text {ident} ]]", body.rstrip("\n"), f"[[ end shared text {ident} ]]", ""]
    return "\n".join(lines).rstrip("\n") + "\n"


def _read_block(lines: List[str], start: int, end_line: str) -> Tuple[str, int]:
    stop = lines.index(end_line, start)
    return "\n".join(lines[start:stop]) + "\n", stop + 1


def parse(text: str) -> List[Section]:
    lines = text.split("\n")
    shared: Dict[str, str] = {}
    for at, line in enumerate(lines):
        match = SHARED_BEGIN.match(line)
        if match:
            shared[match.group(1)] = _read_block(lines, at + 1, f"[[ end shared text {match.group(1)} ]]")[0]
    sections, at = [], 0
    while at < len(lines):
        head = HEADER_LINE.match(lines[at])
        if not (head and at > 0 and lines[at - 1] == RULE):
            at += 1
            continue
        fields: Dict[str, str] = {}
        files: List[Tuple[str, str]] = []
        at += 1
        while at < len(lines) and lines[at] not in ("", RULE):
            begin, ref = BEGIN.match(lines[at]), SHARED_REF.match(lines[at])
            if begin:
                body, at = _read_block(lines, at + 1, f"[[ end file {begin.group(1)} ]]")
                files.append((begin.group(1), body))
                continue
            if ref:
                files.append((ref.group(1), shared.get(ref.group(2), "")))
            elif ": " in lines[at]:
                key, value = lines[at].split(": ", 1)
                fields[key] = value
            at += 1
        sections.append(Section(head.group(1), head.group(2), head.group(3), fields.get("Licence", ""),
                                fields.get("Source", ""), files, fields.get("Note", "")))
    return sections
