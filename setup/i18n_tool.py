import csv
import html
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SRC = REPO / "frontend" / "src"
I18N = SRC / "i18n"
KEYS = I18N / "keys"
LOCALES = I18N / "locales"
REVIEW = "part99"
SKIP = {"i18n", "data", "dock"}
USAGE = """usage: ./formdeck i18n check | scan [--write] | export LANG FILE.csv | import LANG FILE.csv
  check    every English string has a translation in every language, and no string in the code is missing from the keys
  scan     list strings in the code that are not in the keys yet; --write adds them as the next keys part
  export   a language's strings as CSV for a native reviewer (english, current, corrected, note)
  import   the reviewer's corrected column back in, as keys/part99.json and locales/LANG/part99.json"""

# Not sentences, so never keyed: two code fragments the quote matcher pairs across code,
# Tauri's own menu item ids and accelerator key name (the system draws their words),
# product and licence names, the brand line (translate="no" in the page) and the titles
# of the demo decks, whose slides stay in English.
NOT_TEXT = {
    "), s.getPropertyValue(", ": still ? '' :",
    "Separator", "Services", "Quit", "Minimize", "Maximize", "Fullscreen", "Plus",
    "Antigravity", "Grok", "Apache License 2.0", "Apache-2.0", "Copyright 2026 NodeAgentc, Inc. ·",
    "Copyright 2026 NodeAgentc, Inc. Apache-2.0", "by nodemode.ai",
    "Worlds Beyond", "Why We Keep Going Back", "Mill Street Roastery",
    # 0.49.0: model and colour scheme names are product names, not sentences.
    "U2-Net", "Form", "Harbor", "Meadow", "Kiln", "Orchid", "Tide", "Citrus", "Ink",
    # 0.49.0: texts that only agents read (command descriptions, "when" hints, parameter notes
    # and command results), which the person never sees, so they are not translated.
    "Use when the projector or TV has its own computer on the same network: gives an address to type into its browser, which then shows only the slides.",
    "Use when the current slide, or the slides selected in the slide panel or sorter, should go to the clipboard as pictures (PNG at twice the slide size) to paste as pictures on another slide or into another app.",
    "Use when the focused or right-clicked panel group in the properties panel should sit one place higher.",
    "Use when the focused or right-clicked panel group in the properties panel should sit one place lower.",
    "Use when the properties panel's groups and tabs should go back to their first order and places.",
    "Turns Follow agent on or off: when on, the editor goes to the slide the agent is working on as it moves.",
    "Use when the person wants the window to keep up with an agent that is editing the deck.",
    "Use when a picture's background should become transparent, keeping its subject; the picture keeps its place, size, crop and effects, and Restore Background brings the original back.",
    "Use when a picture whose background was removed should show its original background again.",
    "Use when a running Remove Background should stop and leave the picture as it was.",
    "Set the background colour and its opacity for the selected slides, or for every slide.",
    "Use when a slide, or every slide, needs a plain background colour, optionally see-through.",
    "Use when every slide should share the current slide's background.",
    "Use when the selected slides should go back to their layout's background.",
    "Use when a picture from this computer should fill the slide background.",
    "Use when the theme should take the {0} colour scheme on every slide of this master.",
    "Use when you want to {0}{1}.",
    "Turns Auto-advance on or off: when on, a slide show moves to the next animation or slide after the set number of seconds, unless the slide has its own timing.",
    "Use when the show should move on by itself every few seconds, for example on an unattended screen or a timed talk.",
    "true turns it on, false turns it off; left out, it toggles.",
    "Seconds between steps, 1 to 600. Default 5.",
    "Auto-advance is on, every {0} seconds.",
    "Auto-advance is off.",
    # 0.50.0: the Install commands' hint, read only by agents choosing a command.
    "Use when {0} is not on this computer and its maker's install command should run in a dock tab.",
    "Use when the whole interface, menus and panels included, should be larger.",
    "Use when the whole interface, menus and panels included, should be smaller.",
    "Use when the interface should go back to 100%.",
    # 0.50.0: the family's theme name FORM-DARK is a name, and the light themes' shadows are CSS.
    "FORM-DARK", "0 5px 14px rgba(60,60,50,0.14)", "0 5px 14px rgba(50,65,85,0.15)",
    "0 5px 14px rgba(55,75,50,0.15)", "0 5px 14px rgba(95,60,70,0.15)",
    # 0.51.0: product names (Grok Build, Ollama, Termux), the window's resize edge names passed to
    # Tauri, and a console line for developers.
    "Grok Build", "Ollama", "Termux", "North", "South", "East", "West", "formdeck could not build the macOS menu bar",
    "[save] could not measure shrunk text", "[export] could not send measured text sizes",
    # 0.49.0: tooltips that carry a literal shortcut or Esc suffix; the runtime strips the suffix and
    # translates the keyed text (parts 48, 51, 52, 59), as it does for every shortcut tooltip.
    "Follow agent: go to the slide the agent is working on as it moves (Alt+Shift+F)",
    "Follow agent is on: the editor goes to the slide the agent is working on (Alt+Shift+F)",
    "Stop removing the background (Esc)", "Auto-advance (A)", "Back to {0} ({1})", "Show your decks ({0})",
    # 0.49.0: text built from keyed pieces (parts 50, 52, 53, 54, 59) or not words at all.
    "{0} for formdeck only; the system clipboard was not reachable", ", {0}% opacity", "{0}Apply to all slides",
    "Seconds:", "Downloading{0} of {1}...", "Downloading {0}{1} of {2}...",
    "Slide {0}.png", "(prefers-reduced-motion: reduce)", "translate3d({0}px, {1}px, 0)", "0 {0}px",
    "repeating-conic-gradient(var(--cv-checker-b) 0 25%, var(--cv-checker-a) 0 50%) 0 0 / 6px 6px",
    ": el.poster ? '' :",
}
# Key chords (Shift+Mod+N), key codes (KeyJ), HTTP headers (X-Formdeck-Window-Key), font ranges (U+0-10FFFF).
NOT_TEXT_RE = re.compile(r"((Shift|Mod|Alt|Ctrl|Cmd|Option)\+)+\S+|Key[A-Z]|X-[A-Za-z-]+|U\+[0-9A-Fa-f-]+")
# A named placeholder ({noun}, {app}) marks a dock fill() template: the page shows it filled in,
# so the filled sentence is what is keyed (keys/part44.json), as for the dock's own strings.
FILL_TEMPLATE = re.compile(r"\{[a-z]+\}")

TOKEN = re.compile(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`")


def languages() -> list[str]:
    return sorted(p.name for p in LOCALES.iterdir() if p.is_dir())


def parts() -> list[str]:
    return sorted(p.stem for p in KEYS.glob("part*.json"))


def keys_of(part: str) -> list[str]:
    return json.loads((KEYS / f"{part}.json").read_text(encoding="utf-8"))


def locale_of(lang: str, part: str) -> dict[str, str]:
    f = LOCALES / lang / f"{part}.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.is_file() else {}


def keep(s: str) -> str | None:
    s = s.strip()
    if len(s) < 2 or len(s) > 400 or not re.search(r"[A-Za-z]{2}", s):
        return None
    if s in NOT_TEXT or NOT_TEXT_RE.fullmatch(s) or FILL_TEMPLATE.search(s):
        return None
    if re.search(r"[{};=]\s*$|^[a-z0-9_.:/-]+$|^#|^\.|^--|^\$|https?://|^[a-z]+\(|=>|\bconst\b|\breturn\b|querySelector|\bfd-|\bnm-|\.json$|\.ts$|\.css$", s):
        return None
    if re.fullmatch(r"[A-Za-z]+[A-Z][a-z]+[A-Za-z]*", s) and " " not in s:
        return None
    if not re.match(r"^[\"'(\[]?[A-Z0-9]", s) and " " not in s:
        return None
    if re.search(r"[<>]|\$\{|''\}", s) or s.count("{") != s.count("}"):
        return None
    return s


def template_text(body: str) -> str:
    out, n = "", 0
    for p in re.split(r"(\$\{(?:[^{}]|\{[^{}]*\})*\})", body):
        if p.startswith("${"):
            out += "{%d}" % n
            n += 1
        else:
            out += p
    return out


def source_strings() -> list[str]:
    found: list[str] = []
    seen: set[str] = set()

    def push(s: str) -> None:
        k = keep(s)
        if k and k not in seen:
            seen.add(k)
            found.append(k)

    for f in sorted(SRC.rglob("*.ts")):
        if any(d in f.relative_to(SRC).parts for d in SKIP):
            continue
        text = re.sub(r"^\s*import .*$", "", f.read_text(encoding="utf-8"), flags=re.M)
        for m in TOKEN.finditer(text):
            s = m.group(1) if m.group(1) is not None else m.group(2)
            if s is not None:
                push(s.replace("\\'", "'").replace('\\"', '"'))
                continue
            body = m.group(3)
            if "<" in body:
                for seg in re.findall(r">([^<>]+)<", body):
                    seg = seg.strip()
                    if seg.startswith("${") and seg.endswith("}") and seg.count("${") == 1:
                        continue
                    push(html.unescape(template_text(seg)))
                for a in re.findall(r"(?:title|aria-label|placeholder|alt)=\"([^\"]+)\"", body):
                    push(html.unescape(template_text(a)))
            else:
                push(template_text(body))
    return found


def known() -> set[str]:
    return {k for p in parts() for k in keys_of(p)}


def unkeyed() -> list[str]:
    have = known()
    return [s for s in source_strings() if s not in have]


def scan(write: bool) -> int:
    new = unkeyed()
    for s in new:
        print(s)
    print(f"\n{len(new)} strings in the code are not in the keys", file=sys.stderr)
    if write and new:
        nums = [int(p[4:]) for p in parts() if p[4:].isdigit() and p != REVIEW]
        name = f"part{(max(nums) if nums else 0) + 1:02d}"
        (KEYS / f"{name}.json").write_text(json.dumps(new, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
        print(f"written to frontend/src/i18n/keys/{name}.json; translate it into locales/<lang>/{name}.json for every language", file=sys.stderr)
    return 0


def check() -> int:
    problems = 0
    for lang in languages():
        gaps = []
        for p in parts():
            tr = locale_of(lang, p)
            gaps += [f"{p}:{i}" for i, en in enumerate(keys_of(p)) if not str(tr.get(str(i), "")).strip() and p != REVIEW]
        if gaps:
            problems += len(gaps)
            print(f"{lang}: {len(gaps)} missing ({', '.join(gaps[:8])}{' ...' if len(gaps) > 8 else ''})")
    new = unkeyed()
    if new:
        problems += len(new)
        print(f"{len(new)} strings in the code are not in the keys; run ./formdeck i18n scan --write, then translate the new part")
        for s in new[:10]:
            print("  ", s[:80])
    print("i18n check passed" if not problems else f"i18n check failed: {problems} problems")
    return 1 if problems else 0


def effective(lang: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for p in parts():
        tr = locale_of(lang, p)
        for i, en in enumerate(keys_of(p)):
            t = tr.get(str(i))
            if t:
                out[en] = t
    return out


def export(lang: str, path: str) -> int:
    eff = effective(lang)
    if not eff:
        print(f"No translations for {lang}. Languages: {', '.join(languages())}", file=sys.stderr)
        return 2
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["english", "current", "corrected", "note"])
        for en in sorted(eff, key=str.lower):
            w.writerow([en, eff[en], "", ""])
    print(f"{len(eff)} strings for {lang} written to {path}; fill the corrected column and run: ./formdeck i18n import {lang} {path}")
    return 0


def load(lang: str, path: str) -> int:
    if lang not in languages():
        print(f"No language {lang}. Languages: {', '.join(languages())}", file=sys.stderr)
        return 2
    eff = effective(lang)
    with open(path, newline="", encoding="utf-8") as f:
        rows = [r for r in csv.DictReader(f) if (r.get("corrected") or "").strip()]
    kf = KEYS / f"{REVIEW}.json"
    keys = json.loads(kf.read_text(encoding="utf-8")) if kf.is_file() else []
    lf = LOCALES / lang / f"{REVIEW}.json"
    tr = json.loads(lf.read_text(encoding="utf-8")) if lf.is_file() else {}
    bad = []
    for r in rows:
        en, new = r["english"], r["corrected"].strip()
        if en not in eff and en not in known():
            bad.append(f"not an app string: {en[:60]}")
            continue
        missing = [p for p in sorted(set(re.findall(r"\{\d+\}", en))) if p not in new and not re.search(r"[A-Za-z]" + re.escape(p), en) and f"{{{p[1:-1]}:" not in new]
        if missing:
            bad.append(f"placeholder {', '.join(missing)} missing: {en[:60]}")
            continue
        if en not in keys:
            keys.append(en)
        tr[str(keys.index(en))] = new
    kf.write_text(json.dumps(keys, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    lf.write_text(json.dumps(tr, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(rows) - len(bad)} corrections saved for {lang}; rebuild the window (./formdeck build) to use them")
    for b in bad:
        print("  skipped,", b)
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["check"] and len(argv) == 1:
        return check()
    if argv[:1] == ["scan"] and argv[1:] in ([], ["--write"]):
        return scan(argv[1:] == ["--write"])
    if len(argv) == 3 and argv[0] in ("export", "import"):
        return (export if argv[0] == "export" else load)(argv[1], argv[2])
    print(USAGE, file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
