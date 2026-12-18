# Intake and Compiler

This is the path from a person's material to slides. Intake reads files into a stored intake with a short digest; autodraft turns an intake into a markdown slide script; the compiler turns a script or a JSON spec into slides placed on the template's 21 semantic layouts. The window's Start from your material, the MCP tools `ingest`, `draft_spec` and `build_deck`, and the headless `./formdeck build-deck` all use the same three services.

## Layout

| Path | What lives there |
| --- | --- |
| `backend/app/services/intake/__init__.py` | `detect`, `ingest`, `load`, `digest` (6,000 characters by default) and `get_source` |
| `backend/app/services/intake/` | One reader per kind: `markdown.py`, `text.py`, `docx.py`, `pdf.py`, `pptx_text.py`, `tables.py`, `numbers.py`, `images.py` |
| `backend/app/routers/intake.py` | `GET` and `POST /api/intake`, `GET /api/intake/{intake_id}`, `POST /api/intake/{intake_id}/draft` |
| `backend/app/services/autodraft.py` | `draft`: sections, points, tables, numbers and pictures become a slide script, with speaker notes from the source |
| `backend/app/services/compiler/__init__.py` | `to_spec`, `build` (a new deck) and `slides_ops` (slides added to an open deck as ops) |
| `backend/app/services/compiler/spec.py`, `text.py` | The slide script parser and text handling |
| `backend/app/services/compiler/compile.py` | `choose_layout`, slot filling, charts, tables, steps and people |
| `backend/app/services/templates/` | The 67 templates: `catalog.py`, `generator.py`, `masters.py`, `samples.py`, `remap.py`, `art.py`, `design.py` ([[Manual-Templates-and-Design]]) |
| `backend/app/services/lint.py` | The engine side of Check Deck and `lint_deck` |
| `setup/cli.py`, `setup/build_deck` | The headless CLI behind `./formdeck build-deck` |

## How it works

1. `ingest` sniffs each file (`detect`), runs its reader and stores `Intake/<intake id>/intake.json` with sources, sections, tables and pictures. Pictures go to `Media/` by content hash.
2. `digest` gives an agent or the drafter a bounded summary; `get_source` returns the full text of one source on request.
3. `draft` writes a slide script: one slide per section or point group, numbers as stat or big number slides, tables as table or chart slides, pictures in galleries.
4. The compiler reads the script into a spec, picks a semantic layout per slide (title, agenda, twoContent, chart and the rest), fills its named slots and returns a deck, or ops for an open deck.

Because every template answers to the same layouts and slot names, Change template can recompile slides built from a spec without losing content.

## The contract

1. A new file kind gets its own reader module in `services/intake/` and a branch in `detect`; readers return the same source shape and never write the deck.
2. Caps exist on purpose: tables keep 500 rows and PDF page pictures stop at page 300. Keep a cap on anything new that scales with input.
3. The slide script syntax is documented in `docs/FORMAT.md` and served to agents as `formdeck://guide`; change all three together.
4. Adding into an open deck goes through `slides_ops` and `STORE.step`, so it is one undo step.

## Gotchas

- Stored specs hold no file paths: assets are frozen into the media store when compiled.
- A PDF dropped on Home goes to intake, not to a viewer; Insert > Slides from PDF Pages (`services/pdf_pages.py`) is the separate page-as-picture path.

## Related

[[Manual-Templates-and-Design]] · [[Agents-and-MCP]] · [[Engine-and-Live-Channel]]
