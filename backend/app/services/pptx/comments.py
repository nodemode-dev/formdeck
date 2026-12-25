import json
import re
from datetime import datetime, timedelta, timezone

from lxml import etree
from pptx.opc.constants import CONTENT_TYPE as CT
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.opc.package import Part
from pptx.opc.packuri import PackURI

from .ooxml import clean_text, emu_pt, local, make, parse, sub, find, findall

P188 = "http://schemas.microsoft.com/office/powerpoint/2018/8/main"
MODERN_RT = "http://schemas.microsoft.com/office/2018/10/relationships/comments"
MODERN_AUTHORS_RT = "http://schemas.microsoft.com/office/2018/10/relationships/authors"
THREAD_URI = "{C676402C-5697-4E1C-873F-D02D1690AC5C}"
EXT_URI = "{formdeck-comment}"
EXT_NS = "urn:formdeck:comment"
UNITS_PER_PT = 8
_AT = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)?")


def _parts(part, reltype: str) -> list:
    found = []
    for rel in part.rels.values():
        if rel.reltype == reltype and not rel.is_external:
            try:
                found.append(rel.target_part)
            except (KeyError, ValueError):
                continue
    return found


def _root(part):
    try:
        return parse(part.blob)
    except (ValueError, etree.XMLSyntaxError):
        return None


def _children(el, name: str) -> list:
    return [c for c in el if isinstance(c.tag, str) and local(c) == name] if el is not None else []


def _stamp(raw: str | None, bias: int = 0) -> str:
    try:
        when = datetime.fromisoformat(str(raw or "").replace("Z", "+00:00"))
        if when.tzinfo:
            when = when.astimezone(timezone.utc)
        else:
            when += timedelta(minutes=bias)
        return when.strftime("%Y-%m-%dT%H:%M:%SZ")
    except (ValueError, OverflowError):
        return ""


def _number(raw) -> int:
    try:
        return int(float(raw))
    except (TypeError, ValueError, OverflowError):
        return 0


def read_authors(prs_part) -> dict:
    authors: dict = {}
    for reltype in (RT.COMMENT_AUTHORS, MODERN_AUTHORS_RT):
        for part in _parts(prs_part, reltype):
            root = _root(part)
            for el in root if root is not None else []:
                if isinstance(el.tag, str) and el.get("id") is not None:
                    authors[el.get("id")] = el.get("name") or ""
    return authors


def _own(cm) -> dict:
    for ext in findall(find(cm, "p:extLst"), "p:ext"):
        if ext.get("uri") == EXT_URI:
            node = ext.find(f"{{{EXT_NS}}}comment")
            try:
                data = json.loads(node.get("val") or "") if node is not None else {}
            except ValueError:
                data = {}
            return data if isinstance(data, dict) else {}
    return {}


def _extras(item: dict, own: dict) -> dict:
    if own.get("kind") in ("user", "agent"):
        item["kind"] = own["kind"]
    if isinstance(own.get("at"), str) and (own["at"] == "" or _AT.fullmatch(own["at"])):
        item["at"] = own["at"]
    if isinstance(own.get("mentions"), list):
        names = [m for m in own["mentions"] if isinstance(m, str) and m]
        if names:
            item["mentions"] = names
    return item


def _anchored(anchor, elements: list, shape_ids: dict) -> dict | None:
    if not isinstance(anchor, list) or not anchor:
        return None
    el = next((e for e in elements if e.get("id") == shape_ids.get(str(anchor[0]))), None)
    for index in anchor[1:]:
        children = (el or {}).get("children") or []
        el = children[index] if isinstance(index, int) and 0 <= index < len(children) else None
    return el


def _place(item: dict, el: dict | None, pos) -> None:
    if el is not None:
        item["element"] = el["id"]
    if pos is None:
        return
    if el is None or "x" not in el or abs(el["x"] - pos[0]) > 1 or abs(el.get("y", 0) - pos[1]) > 1:
        item["pos"] = {"x": round(pos[0], 2), "y": round(pos[1], 2)}


def _position(cm, convert):
    node = next(iter(_children(cm, "pos")), None)
    return None if node is None else (convert(_number(node.get("x"))), convert(_number(node.get("y"))))


def _read_classic(root, authors: dict, elements: list, shape_ids: dict) -> list[dict]:
    threads: dict = {}
    out: list = []
    for cm in findall(root, "p:cm"):
        own = _own(cm)
        parent, bias = None, 0
        for ext in findall(find(cm, "p:extLst"), "p:ext"):
            if ext.get("uri") == THREAD_URI:
                info = find(ext, "p15:threadingInfo")
                bias = _number(info.get("timeZoneBias")) if info is not None else 0
                up = find(info, "p15:parentCm")
                if up is not None:
                    parent = (up.get("authorId"), up.get("idx"))
        text = find(cm, "p:text")
        item = _extras({"author": authors.get(cm.get("authorId")) or "Someone", "kind": "user",
                        "text": (text.text or "") if text is not None else "", "at": _stamp(cm.get("dt"), bias)}, own)
        if parent in threads:
            threads[parent].setdefault("replies", []).append(item)
            threads[(cm.get("authorId"), cm.get("idx"))] = threads[parent]
            continue
        item["resolved"] = own.get("resolved") is True
        if isinstance(own.get("assignee"), str) and own["assignee"]:
            item["assignee"] = own["assignee"]
        _place(item, _anchored(own.get("anchor"), elements, shape_ids), _position(cm, lambda v: v / UNITS_PER_PT))
        threads[(cm.get("authorId"), cm.get("idx"))] = item
        out.append(item)
    return out


def _body(node) -> str:
    lines = []
    for body in _children(node, "txBody"):
        for para in _children(body, "p"):
            lines.append("".join("\n" if local(t) == "br" else (t.findtext("{*}t") or "") for t in para if isinstance(t.tag, str)))
    return "\n".join(lines)


def _losses(cm, lost: set) -> None:
    for el in cm.iter():
        if not isinstance(el.tag, str):
            continue
        name = local(el)
        if name in ("rPr", "pPr") and (len(el) or any(k not in ("lang", "altLang", "dirty", "err", "smtClean") for k in el.attrib)):
            lost.add("text formatting")
        elif name in ("reactions", "rxn"):
            lost.add("reactions")
        elif name == "txMkLst":
            lost.add("the marked words a comment points at")
        elif name in ("taskDetails", "taskHistory") or el.get("assignedTo") or el.get("complete") or el.get("title"):
            lost.add("task details")


def _read_modern(root, authors: dict, elements: list, shape_ids: dict, lost: set) -> list[dict]:
    out = []
    for cm in _children(root, "cm"):
        item = {"author": authors.get(cm.get("authorId")) or "Someone", "kind": "user", "text": _body(cm),
                "at": _stamp(cm.get("created")), "resolved": cm.get("status") in ("resolved", "closed")}
        replies = [{"author": authors.get(r.get("authorId")) or "Someone", "kind": "user", "text": _body(r), "at": _stamp(r.get("created"))}
                   for lst in _children(cm, "replyLst") for r in _children(lst, "reply")]
        if replies:
            item["replies"] = replies
        anchor = None
        for mark in cm.iter():
            if isinstance(mark.tag, str) and local(mark) in ("spMk", "picMk", "graphicFrameMk", "grpSpMk", "cxnSpMk") and mark.get("id"):
                anchor = [mark.get("id")]
        _place(item, _anchored(anchor, elements, shape_ids), _position(cm, emu_pt))
        _losses(cm, lost)
        out.append(item)
    return out


def read_comments(part, slide_id: str, authors: dict, elements: list, shape_ids: dict, lost: set) -> list[dict]:
    found: list = []
    for target in _parts(part, RT.COMMENTS):
        root = _root(target)
        if root is not None:
            found += _read_classic(root, authors, elements, shape_ids)
    for target in _parts(part, MODERN_RT):
        root = _root(target)
        if root is not None:
            found += _read_modern(root, authors, elements, shape_ids, lost)
    return [{"slide": slide_id, **item} for item in found]


def _path(elements: list, eid: str, trail: tuple = ()):
    for index, el in enumerate(elements or []):
        if not isinstance(el, dict):
            continue
        if el.get("id") == eid:
            return el, trail + ((el, index),)
        got = _path(el.get("children"), eid, trail + ((el, index),))
        if got:
            return got
    return None


def _blob(root) -> bytes:
    return etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)


class CommentWriter:
    def __init__(self, deck: dict, prs_part):
        self.prs_part = prs_part
        self.by_slide: dict = {}
        for c in deck.get("comments") or []:
            if isinstance(c, dict):
                self.by_slide.setdefault(str(c.get("slide")), []).append(c)
        self.authors: dict = {}
        self.parts = 0
        self.resolved = False

    def _next(self, item: dict) -> tuple[int, int]:
        name = clean_text(str(item.get("author") or "")).strip() or "Someone"
        entry = self.authors.setdefault(name, [len(self.authors), 0])
        entry[1] += 1
        return entry[0], entry[1]

    def _cm(self, root, item: dict, pos: tuple, parent: tuple | None, data: dict) -> tuple[int, int]:
        author, idx = self._next(item)
        stamp = _stamp(item.get("at")) or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        cm = sub(root, "p:cm", {"authorId": author, "dt": stamp[:-1] + ".000", "idx": idx})
        sub(cm, "p:pos", {"x": int(round(pos[0] * UNITS_PER_PT)), "y": int(round(pos[1] * UNITS_PER_PT))})
        sub(cm, "p:text").text = clean_text(str(item.get("text") or ""))
        ext_lst = sub(cm, "p:extLst")
        info = etree.SubElement(sub(ext_lst, "p:ext", {"uri": THREAD_URI}), "{http://schemas.microsoft.com/office/powerpoint/2012/main}threadingInfo",
                                nsmap={"p15": "http://schemas.microsoft.com/office/powerpoint/2012/main"})
        info.set("timeZoneBias", "0")
        if parent:
            etree.SubElement(info, "{http://schemas.microsoft.com/office/powerpoint/2012/main}parentCm", {"authorId": str(parent[0]), "idx": str(parent[1])})
        data = {"at": str(item.get("at") or ""), "kind": item.get("kind") or "user", **data}
        if item.get("mentions"):
            data["mentions"] = item["mentions"]
        node = etree.SubElement(sub(ext_lst, "p:ext", {"uri": EXT_URI}), f"{{{EXT_NS}}}comment", nsmap={"fd": EXT_NS})
        node.set("val", clean_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"))))
        return author, idx

    def slide(self, slide: dict, part, shape_ids: dict) -> None:
        items = self.by_slide.pop(str(slide.get("id")), [])
        if not items:
            return
        root = make("p:cmLst")
        for number, c in enumerate(items):
            data: dict = {}
            found = _path(slide.get("elements"), c.get("element")) if c.get("element") else None
            el = found[0] if found else None
            if found:
                top = found[1][0][0]
                spid = shape_ids.get(str(top.get("id")))
                if spid is not None:
                    data["anchor"] = [spid, *(index for _, index in found[1][1:])]
            pos = c.get("pos") if isinstance(c.get("pos"), dict) else el
            if pos and isinstance(pos.get("x"), (int, float)) and isinstance(pos.get("y"), (int, float)):
                at = (pos["x"], pos["y"])
            else:
                at = (8 + number * 16, 8)
            if c.get("resolved"):
                data["resolved"] = self.resolved = True
            if c.get("assignee"):
                data["assignee"] = c["assignee"]
            head = self._cm(root, c, at, None, data)
            for reply in c.get("replies") or []:
                if isinstance(reply, dict):
                    self._cm(root, reply, at, head, {})
        self.parts += 1
        target = Part(PackURI(f"/ppt/comments/comment{self.parts}.xml"), CT.PML_COMMENTS, part.package, _blob(root))
        part.relate_to(target, RT.COMMENTS)

    def finish(self) -> list[str]:
        if self.authors:
            root = make("p:cmAuthorLst")
            for name, (author, last) in self.authors.items():
                initials = "".join(word[0] for word in name.split()[:3]).upper()
                sub(root, "p:cmAuthor", {"id": author, "name": name, "initials": initials, "lastIdx": last, "clrIdx": author % 8})
            package = self.prs_part.package
            self.prs_part.relate_to(Part(PackURI("/ppt/commentAuthors.xml"), CT.PML_COMMENT_AUTHORS, package, _blob(root)), RT.COMMENT_AUTHORS)
        notes = []
        lost = sum(len(items) for items in self.by_slide.values())
        if lost:
            notes.append(f"{lost} comment{'s' if lost > 1 else ''} on slides that no longer exist {'were' if lost > 1 else 'was'} left out.")
        if self.resolved:
            notes.append("Resolved comments stay marked in formdeck; other apps show them as open.")
        return notes
