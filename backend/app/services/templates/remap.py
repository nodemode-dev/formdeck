import copy
import json

from app.core import ids
from app.services import model
from app.services.compiler.compile import Ctx, compile_slide, find_layout, frame, slots


def _reid(holders: list, used: set) -> None:
    counter = ids.Counter(set(used))
    for holder in holders:
        for el in model.iter_elements(holder.get("elements", [])):
            el["id"] = counter.next("e")
            used.add(el["id"])


def _sig(elements) -> str:
    def bare(value):
        if isinstance(value, dict):
            return {k: bare(v) for k, v in value.items() if k not in ("id", "conn")}
        if isinstance(value, list):
            return [bare(v) for v in value]
        if isinstance(value, float):
            return round(value, 1)
        return value

    return json.dumps(bare(elements or []), sort_keys=True, default=str)


def _untouched(old: dict, slide: dict, spec: dict, n: int) -> bool:
    try:
        work = copy.deepcopy(old)
        built = compile_slide(Ctx(work), copy.deepcopy(spec), n, len(old["slides"]))
        holder = {**work, "slides": [built]}
        model.normalize(holder)
        return _sig(holder["slides"][0].get("elements")) == _sig(slide.get("elements"))
    except Exception:
        return False


def _moved_animations(slide: dict, fresh: dict) -> list | None:
    def key(e: dict):
        ph = e.get("ph") or {}
        return e.get("slot") or ((ph.get("type"), ph.get("idx") or 0) if ph else None)

    by_key: dict = {}
    for e in fresh.get("elements", []):
        if key(e) is not None:
            by_key.setdefault(key(e), e["id"])
    moved = {e["id"]: by_key[key(e)] for e in slide.get("elements", []) if key(e) in by_key}
    animations = slide.get("animations") or []
    if any(a.get("target") not in moved for a in animations):
        return None
    return [{**a, "target": moved[a["target"]]} for a in animations]


def remap(deck: dict, template_deck: dict) -> dict:
    old = deck
    new = copy.deepcopy(deck)
    tpl = copy.deepcopy(template_deck)
    if (tpl["size"]["w"], tpl["size"]["h"]) != (deck["size"]["w"], deck["size"]["h"]):
        from app.services.templates import scale_deck
        tpl = scale_deck(tpl, deck["size"]["w"], deck["size"]["h"])
    used = {e for s in old.get("slides", []) for e in (x.get("id") for x in model.iter_elements(s.get("elements", []))) if e}
    _reid([*tpl["masters"], *tpl["layouts"]], used)
    new["theme"] = tpl["theme"]
    new["masters"] = tpl["masters"]
    new["layouts"] = tpl["layouts"]
    if tpl.get("media"):
        new["media"] = {**tpl["media"], **(new.get("media") or {})}
    new["template"] = tpl.get("template")
    new["slides"] = []
    from app.services.templates.masters import keep_preserved
    kept = keep_preserved(old, new, set(used))
    ctx = Ctx(new)
    ctx.counter.used |= used | model.all_element_ids(new) | {s["id"] for s in old.get("slides", [])}
    for n, s in enumerate(old.get("slides", [])):
        if s.get("layout") in kept:
            slide = copy.deepcopy(s)
            slide["layout"] = kept[s["layout"]]
            new["slides"].append(slide)
            continue
        old_layout = model.find_layout(old, s.get("layout")) or {}
        semantic = old_layout.get("semantic") or "content"
        spec = s.get("spec")
        if spec and not spec.get("dirty"):
            full = {**spec, "layout": spec.get("layout") or semantic, "notes": s.get("notes", "")}
            if _untouched(old, s, full, n):
                fresh = compile_slide(ctx, full, n, len(old["slides"]))
                animations = _moved_animations(s, fresh)
                if animations is not None:
                    fresh["id"] = s["id"]
                    for key in ("notes", "review", "transition", "hidden", "background", "name", "agent"):
                        if key in s:
                            fresh[key] = copy.deepcopy(s[key])
                    if animations:
                        fresh["animations"] = animations
                    new["slides"].append(fresh)
                    continue
        lay, _ = find_layout(new, semantic)
        sl = slots(lay) if lay else {}
        slide = copy.deepcopy(s)
        slide["layout"] = lay["id"] if lay else s.get("layout")
        els = []
        for el in slide.get("elements", []):
            slot = el.get("slot")
            if el.get("ph") and slot and slot in sl:
                el["ph"] = copy.deepcopy(sl[slot]["ph"])
                els.append(el)
            elif el.get("ph"):
                x, y, w, h = frame(old, old_layout, el) if old_layout else (el.get("x", 60), el.get("y", 60), el.get("w", 400), el.get("h", 100))
                el.pop("ph", None)
                el.pop("slot", None)
                el.update({"x": el.get("x", x), "y": el.get("y", y), "w": el.get("w", w), "h": el.get("h", h)})
                els.append(el)
            else:
                els.append(el)
        slide["elements"] = els
        new["slides"].append(slide)
    new.setdefault("meta", {})["template"] = (tpl.get("template") or {}).get("id")
    return new
