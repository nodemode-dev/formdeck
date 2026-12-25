import copy
from datetime import datetime, timezone
from pathlib import Path
from typing import BinaryIO

from lxml import etree
from pptx import Presentation
from pptx.opc.constants import CONTENT_TYPE as CT
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.opc.package import Part
from pptx.parts.slide import SlideLayoutPart, SlideMasterPart

from .colors import SLOTS, solid_hex
from .comments import CommentWriter
from .embed_fonts import embed as embed_fonts
from .ooxml import NS, find, findall, make, parse, pt_emu, sub
from .read_context import text_keys
from .write_context import WriteContext
from .write_elements import ElementWriter
from .write_anim import insert_timing, write_mapped
from .show_props import write_show
from .guides import write_guides, write_part_guides
from .write_slide import append_presentation_ext, insert_transition, sections_element
from .write_style import background_element
from .write_text import level_element

R_ID = f"{{{NS['r']}}}id"
LAYOUT_TYPES = {
    "title": "title", "content": "obj", "agenda": "obj", "section": "secHead", "twoContent": "twoObj",
    "comparison": "twoTxTwoObj", "titleOnly": "titleOnly", "blank": "blank",
}
TEXT_STYLE_TAGS = (("title", "p:titleStyle"), ("body", "p:bodyStyle"), ("other", "p:otherStyle"))
THUMBNAIL_RT = "http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"
ORIGIN_EXT_URI = "{formdeck-origin}"
ORIGIN_NS = "urn:formdeck:origin"


def write_origin(part_el, holder: dict) -> None:
    origin = holder.get("origin")
    if not isinstance(origin, str) or not origin:
        return
    ext = make("p:ext", {"uri": ORIGIN_EXT_URI})
    etree.SubElement(ext, f"{{{ORIGIN_NS}}}origin", {"val": origin}, nsmap={"fd": ORIGIN_NS})
    append_presentation_ext(part_el, ext)


def write_pptx(deck: dict, media, out: str | Path | BinaryIO, *, template: bool = False, font_scales: dict | None = None, embed_fonts: str | None = None) -> list[str]:
    exporter = _Exporter(deck, media, font_scales or {}, embed_fonts if embed_fonts in ("used", "all") else None)
    prs = exporter.build(template)
    prs.save(str(out) if isinstance(out, (str, Path)) else out)
    return list(exporter.ctx.warnings) + exporter.comment_notes


def _clear_tree(sp_tree) -> None:
    for child in list(sp_tree):
        if etree.QName(child).localname not in ("nvGrpSpPr", "grpSpPr"):
            sp_tree.remove(child)


def _new_tree(parent):
    sp_tree = sub(parent, "p:spTree")
    nv = sub(sp_tree, "p:nvGrpSpPr")
    sub(nv, "p:cNvPr", {"id": 1, "name": ""})
    sub(nv, "p:cNvGrpSpPr")
    sub(nv, "p:nvPr")
    xfrm = sub(sub(sp_tree, "p:grpSpPr"), "a:xfrm")
    for tag, keys in (("a:off", ("x", "y")), ("a:ext", ("cx", "cy")), ("a:chOff", ("x", "y")), ("a:chExt", ("cx", "cy"))):
        sub(xfrm, tag, {keys[0]: 0, keys[1]: 0})
    return sp_tree


def _parse_time(value) -> datetime | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed.astimezone(timezone.utc).replace(tzinfo=None) if parsed.tzinfo else parsed


def _merge_scales(deck: dict, given: dict) -> dict:
    meta = deck.get("meta") or {}
    merged = {str(k): dict(v) for k, v in (meta.get("fontScales") or {}).items() if isinstance(v, dict)}
    was = meta.get("fontScaleText") or {}
    now = text_keys(deck.get("slides"), merged)
    for slide_id, scales in merged.items():
        for element_id, key in (was.get(slide_id) or {}).items():
            if now.get(slide_id, {}).get(element_id) != key:
                scales.pop(element_id, None)
    for slide_id, scales in (given or {}).items():
        if isinstance(scales, dict):
            merged[str(slide_id)] = dict(scales)
    return merged


def keep_scales(deck: dict, given) -> bool:
    if not isinstance(given, dict) or not given:
        return False
    clean = {
        str(slide_id): {str(k): v for k, v in scales.items() if isinstance(v, (int, float)) and 0 < v <= 1}
        for slide_id, scales in given.items() if isinstance(scales, dict)
    }
    merged = {k: v for k, v in _merge_scales(deck, clean).items() if v}
    meta = deck.setdefault("meta", {})
    meta["fontScales"] = merged
    meta["fontScaleText"] = text_keys(deck.get("slides"), merged)
    return True


class _Exporter:
    def __init__(self, deck: dict, media, font_scales: dict, embed_fonts: str | None = None):
        self.deck = deck
        self.embed_fonts = embed_fonts
        self.ctx = WriteContext(media=media, font_scales=_merge_scales(deck, font_scales))
        self.ctx.theme_colors = dict((deck.get("theme") or {}).get("colors") or {})
        self.layout_parts: dict[str, SlideLayoutPart] = {}
        self.layouts_by_id: dict[str, dict] = {}
        self.master = None
        self.masters_by_id: dict[str, dict] = {}

    def build(self, template: bool):
        prs = Presentation()
        self.prs = prs
        self._set_size()
        self._drop_thumbnail()
        master_part = prs.slide_masters[0].part
        masters = [m for m in self.deck.get("masters") or [] if isinstance(m, dict)]
        if not masters:
            masters = [{"id": "m1", "name": "Master", "elements": [], "textStyles": {}}]
        self.master = masters[0]
        self.masters_by_id = {str(m.get("id")): m for m in masters}
        blank_master = copy.deepcopy(master_part._element)
        blank_theme = master_part.part_related_by(RT.THEME).blob
        self._remove_default_layouts(master_part)
        layouts = [l for l in self.deck.get("layouts") or [] if isinstance(l, dict)]
        if not layouts:
            layouts = [{"id": "l_blank", "master": self.master.get("id"), "name": "Blank", "semantic": "blank", "elements": []}]
        for index, master in enumerate(masters):
            part = master_part if index == 0 else self._add_master_part(blank_master, blank_theme)
            self._write_theme(part, master.get("theme") or self.deck.get("theme") or {})
            self._write_master(part, master, index == 0)
            mine = [l for l in layouts if self.masters_by_id.get(str(l.get("master")), self.master) is master]
            self._write_layouts(part, master, mine)
        slides = self._create_slides()
        self.comments = CommentWriter(self.deck, self.prs.part)
        for number, (slide, pp_slide) in enumerate(slides, 1):
            self._fill_slide(slide, pp_slide, number)
        self.comment_notes = self.comments.finish()
        self.ctx.enter(None, "")
        self._write_sections(slides)
        write_guides(self.prs.part, self.deck)
        write_show(self.prs.part, self.deck, {str(s.get("id")): self.prs.part.relate_to(p.part, RT.SLIDE) for s, p in slides})
        self._core_properties()
        if self.embed_fonts:
            embed_fonts(self.prs.part, self.deck, self.ctx.media, self.embed_fonts, self.ctx.warn)
        if template:
            prs.part._content_type = CT.PML_TEMPLATE_MAIN
            prs.part.__dict__["content_type"] = CT.PML_TEMPLATE_MAIN
        return prs

    def _set_size(self) -> None:
        size = self.deck.get("size") or {}
        self.prs.slide_width = max(pt_emu(size.get("w") or 960), 914400)
        self.prs.slide_height = max(pt_emu(size.get("h") or 540), 914400)
        sld_sz = find(self.prs.part._element, "p:sldSz")
        if sld_sz is not None and "type" in sld_sz.attrib:
            del sld_sz.attrib["type"]

    def _drop_thumbnail(self) -> None:
        rels = self.prs.part.package._rels
        for rid in [rid for rid, rel in rels.items() if rel.reltype == THUMBNAIL_RT]:
            rels.pop(rid)

    def _add_master_part(self, blank_master, blank_theme: bytes) -> SlideMasterPart:
        package = self.prs.part.package
        root = copy.deepcopy(blank_master)
        for entry in list(find(root, "p:sldLayoutIdLst")):
            entry.getparent().remove(entry)
        part = SlideMasterPart(package.next_partname("/ppt/slideMasters/slideMaster%d.xml"), CT.PML_SLIDE_MASTER, package, root)
        rid = self.prs.part.relate_to(part, RT.SLIDE_MASTER)
        sub(find(self.prs.part._element, "p:sldMasterIdLst"), "p:sldMasterId", {"id": self._next_layout_id(), "r:id": rid})
        theme = Part(package.next_partname("/ppt/theme/theme%d.xml"), CT.OFC_THEME, package, blank_theme)
        part.relate_to(theme, RT.THEME)
        return part

    def _write_theme(self, master_part, theme: dict) -> None:
        theme_part = master_part.part_related_by(RT.THEME)
        root = parse(theme_part.blob)
        name = str(theme.get("name") or "Theme")
        root.set("name", name)
        scheme = find(root, "a:themeElements/a:clrScheme")
        scheme.set("name", name)
        colors = theme.get("colors") or {}
        for slot in SLOTS:
            slot_el = find(scheme, f"a:{slot}")
            if slot_el is None or not colors.get(slot):
                continue
            for child in list(slot_el):
                slot_el.remove(child)
            sub(slot_el, "a:srgbClr", {"val": solid_hex(str(colors[slot]))})
        fonts = theme.get("fonts") or {}
        font_scheme = find(root, "a:themeElements/a:fontScheme")
        font_scheme.set("name", name)
        for key, tag in (("major", "a:majorFont/a:latin"), ("minor", "a:minorFont/a:latin")):
            latin = find(font_scheme, tag)
            if latin is not None and fonts.get(key):
                latin.set("typeface", str(fonts[key]))
        blob = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)
        if hasattr(theme_part, "_element"):
            theme_part._element = parse(blob)
        else:
            theme_part._blob = blob

    def _remove_default_layouts(self, master_part) -> None:
        id_lst = find(master_part._element, "p:sldLayoutIdLst")
        for entry in list(id_lst):
            rid = entry.get(R_ID)
            id_lst.remove(entry)
            master_part.drop_rel(rid)

    def _write_master(self, master_part, master: dict, first: bool) -> None:
        root = master_part._element
        self.ctx.enter(master_part, f"master {master.get('name') or master.get('id')}" if not first else "master")
        if master.get("preserve"):
            root.set("preserve", "1")
        c_sld = find(root, "p:cSld")
        c_sld.set("name", str(master.get("name") or "Master"))
        self._set_background(c_sld, master.get("background"))
        sp_tree = find(c_sld, "p:spTree")
        _clear_tree(sp_tree)
        ElementWriter(self.ctx).write_all(master.get("elements") or [], sp_tree)
        tx_styles = find(root, "p:txStyles")
        styles = master.get("textStyles") or {}
        for key, tag in TEXT_STYLE_TAGS:
            style_el = find(tx_styles, tag)
            for index, level in enumerate((styles.get(key) or [])[:9]):
                if isinstance(level, dict) and level:
                    self._set_level(style_el, index, level_element(level, index, self.ctx))
        default_style = find(self.prs.part._element, "p:defaultTextStyle") if first else None
        for index, level in enumerate((styles.get("other") or [])[:9]):
            if isinstance(level, dict) and level and default_style is not None:
                self._set_level(default_style, index, level_element(level, index, self.ctx))
        write_part_guides(root, master.get("guides"))
        write_origin(root, master)

    @staticmethod
    def _set_level(style_el, index: int, new_level) -> None:
        old = find(style_el, f"a:lvl{index + 1}pPr")
        if old is not None:
            old.addprevious(new_level)
            style_el.remove(old)
            return
        previous = next((find(style_el, f"a:lvl{n}pPr") for n in range(index, 0, -1) if find(style_el, f"a:lvl{n}pPr") is not None), None)
        if previous is not None:
            previous.addnext(new_level)
        else:
            def_ppr = find(style_el, "a:defPPr")
            if def_ppr is not None:
                def_ppr.addnext(new_level)
            else:
                style_el.insert(0, new_level)

    def _set_background(self, c_sld, fill) -> None:
        size = self.deck.get("size") or {}
        bg = background_element(fill, self.ctx, (size.get("w") or 960, size.get("h") or 540)) if fill else None
        if bg is None:
            return
        old = find(c_sld, "p:bg")
        if old is not None:
            c_sld.remove(old)
        c_sld.insert(0, bg)

    def _next_layout_id(self) -> int:
        used = [int(e.get("id")) for e in findall(self.prs.part._element, "p:sldMasterIdLst/p:sldMasterId")]
        used += [int(e.get("id")) for m in self.prs.slide_masters for e in findall(m.part._element, "p:sldLayoutIdLst/p:sldLayoutId")]
        return max(used + [2147483648]) + 1

    def _write_layouts(self, master_part, master: dict, layouts: list) -> None:
        if not layouts:
            layouts = [{"id": f"l__blank_{master.get('id')}", "master": master.get("id"), "name": "Blank", "semantic": "blank", "elements": []}]
        for layout in layouts:
            self.layouts_by_id[str(layout.get("id"))] = layout
            self.layout_parts[str(layout.get("id"))] = self._layout_part(layout, master_part, master)

    def _layout_part(self, layout: dict, master_part, master: dict) -> SlideLayoutPart:
        package = self.prs.part.package
        kind = LAYOUT_TYPES.get(layout.get("semantic") or "", "cust")
        attrs = {"type": kind, "preserve": True}
        if kind == "cust":
            attrs["userDrawn"] = True
        if layout.get("hideMasterShapes"):
            attrs["showMasterSp"] = False
        root = make("p:sldLayout", attrs)
        c_sld = sub(root, "p:cSld", {"name": str(layout.get("name") or "Layout")})
        sp_tree = _new_tree(c_sld)
        sub(sub(root, "p:clrMapOvr"), "a:masterClrMapping")
        partname = package.next_partname("/ppt/slideLayouts/slideLayout%d.xml")
        part = SlideLayoutPart(partname, CT.PML_SLIDE_LAYOUT, package, root)
        part.relate_to(master_part, RT.SLIDE_MASTER)
        rid = master_part.relate_to(part, RT.SLIDE_LAYOUT)
        sub(find(master_part._element, "p:sldLayoutIdLst"), "p:sldLayoutId", {"id": self._next_layout_id(), "r:id": rid})
        self.ctx.enter(part, f"layout {layout.get('name')}")
        self._set_background(c_sld, layout.get("background"))
        writer = ElementWriter(self.ctx, master_elements=master.get("elements"), layout_part=True)
        writer.write_all(layout.get("elements") or [], sp_tree)
        write_part_guides(root, layout.get("guides"))
        write_origin(root, layout)
        return part

    def _create_slides(self) -> list:
        self.ctx.enter(None, "")
        created = []
        first_layout = next(iter(self.layout_parts.values()))
        for slide in self.deck.get("slides") or []:
            if not isinstance(slide, dict):
                continue
            layout_part = self.layout_parts.get(str(slide.get("layout")))
            if layout_part is None:
                self.ctx.warn(f"slide {slide.get('id')} names unknown layout {slide.get('layout')!r}; the first layout was used")
                layout_part = first_layout
            pp_slide = self.prs.slides.add_slide(layout_part.slide_layout)
            _clear_tree(find(find(pp_slide.part._element, "p:cSld"), "p:spTree"))
            self.ctx.slide_parts[str(slide.get("id"))] = pp_slide.part
            created.append((slide, pp_slide))
        return created

    def _fill_slide(self, slide: dict, pp_slide, number: int) -> None:
        part = pp_slide.part
        self.ctx.enter(part, f"slide {number}", str(slide.get("id")))
        sld = part._element
        c_sld = find(sld, "p:cSld")
        if slide.get("name"):
            c_sld.set("name", str(slide["name"]))
        self._set_background(c_sld, slide.get("background"))
        layout = self.layouts_by_id.get(str(slide.get("layout")), {})
        master = self.masters_by_id.get(str(layout.get("master")), self.master)
        writer = ElementWriter(self.ctx, layout_elements=layout.get("elements"), master_elements=master.get("elements"))
        shape_ids = write_mapped(writer, slide.get("elements") or [], find(c_sld, "p:spTree"))
        if slide.get("hidden"):
            sld.set("show", "0")
        if slide.get("hideMasterShapes"):
            sld.set("showMasterSp", "0")
        insert_transition(sld, slide.get("transition"))
        insert_timing(sld, slide, shape_ids, self.ctx)
        self.comments.slide(slide, part, shape_ids)
        notes = str(slide.get("notes") or "").strip("\n")
        if notes:
            frame = pp_slide.notes_slide.notes_text_frame
            if frame is not None:
                frame.text = notes

    def _write_sections(self, slides: list) -> None:
        order = [str(slide.get("id")) for slide, _ in slides]
        numbers = {str(slide.get("id")): pp_slide.slide_id for slide, pp_slide in slides}
        ext = sections_element(self.deck.get("sections") or [], order, numbers)
        if ext is not None:
            append_presentation_ext(self.prs.part._element, ext)

    def _core_properties(self) -> None:
        core = self.prs.core_properties
        meta = self.deck.get("meta") or {}
        core.title = str(self.deck.get("title") or "")[:255]
        core.author = str(meta.get("author") or "")[:255]
        core.last_modified_by = str(meta.get("author") or "")[:255]
        created = _parse_time(meta.get("created"))
        modified = _parse_time(meta.get("modified"))
        now = datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)
        core.created = created or now
        core.modified = modified or now
        core.revision = 1
