# Development Workflow

Engine: `backend/` (FastAPI, Python 3.12, venv at `backend/venv`). App: `frontend/` (vanilla TypeScript and Vite on port 5197 with `host: false`, no framework). Desktop: `src-tauri/`. The `formdeck-skillset` skill in `.claude/skills/` maps the codebase for agents working on it.

## Repo rules

- **Surgical edits.** Change one region at a time, by hand. No scripted rewrites, codemods, patch files or wholesale file rewrites.
- **No comments in code.** No comments, no commented-out code, no docstrings. The reason behind a non-obvious decision goes in the HASHOUT log of the layer it touches (`frontend/HASHOUT_LOG.md`, `backend/HASHOUT_LOG.md`, `android/HASHOUT_LOG.md`, `demo/HASHOUT_LOG.md`, `demos/build/HASHOUT_LOG.md`, `demos/present/HASHOUT_LOG.md`) as a numbered entry anchored by file and symbol, with the version. Read the log before changing that layer.
- **Versions** are written with dots, `v0.51.0`, everywhere.
- **No emoji, no em dashes**, in code, UI text or markdown. Use "·", commas, colons or parentheses.
- **Icons** are inline `currentColor` SVG from `frontend/src/ui/icons.ts` (`icon(name, size)`), 24 by 24, stroke 1.75, round caps. No icon libraries.
- **z-index** only through the tokens in `frontend/src/styles/tokens.css` (`--z-raised`, `--z-chrome`, `--z-menu`, `--z-modal`, `--z-overlay` and the rest). Floating UI goes in `#overlay-root`.
- **Design tokens** for every colour, space, radius and font size; dark by default, light mode through the same tokens.
- **Zero DOM flash.** Mount structure once and patch nodes (`frontend/src/ui/dom.ts`: `setText`, `setClass`, `setHidden`, `patchList`, `reserve`, `delayedIndicator`); never rebuild a live container to change one node. Reserve space for async content. Progress shows only after about 300 ms.
- **Throttled verification.** Every UI change is checked in a browser under 4x CPU slowdown and network throttling for flashes, layout shift and focus loss before it lands.
- **Licences.** Only permissive dependencies. PyMuPDF is not allowed.

## Commits and releases

Conventional Commits with the version in the summary, `type(scope): summary (x.y.z)`, and a body. Commits of nodemode-ai's own work are made as `nodemode-ai <mackin@nodemode.ai>`; a contributor, and any chat or agent working for one, commits under the contributor's own name and GitHub email, and nobody else's commits are re-authored, re-signed, squashed or rebased. The version bump is the last commit of every series and changes every version file at once. Pull requests merge into main with a merge commit, never squashed. This repository builds no release itself: formcompiler does ([[Releasing]]). The branch model is in `.docs/BRANCHING.md`.

## What CI checks

`.github/workflows/ci.yml` runs on pushes to main and `compile_v*` branches and on every pull request. formcompiler releases a commit only when this workflow passed on that exact commit.

| Job | What it runs |
| --- | --- |
| `frontend` | `npm ci`, `npm audit --audit-level=low`, `npm run build` (typecheck and Vite build) in `frontend/` |
| `backend` | `pip install -r requirements.txt`, `python -m compileall`, `python formdeck_engine.py --selfcheck`, then boots uvicorn and probes `/api/health` and `/api/version` |
| `test` | `python -m pytest tests` in `backend/` with `requirements-test.txt`, then `python setup/notices.py --check` |
| `window` | builds the window, installs Playwright's Chromium and runs `python -m pytest frontend/tests/window` |
| `scripts` | `bash -n` on every shell launcher and setup script, and a scan of tracked files for em dashes in markdown and emoji anywhere |

Before a change lands, also run what CI does not: `./formdeck i18n check`, `./formdeck agents sync --check`, `./formdeck counts --check` and `cargo check` in `src-tauri/` (see `BUILD_NOTES.md`).

## Docs

`docs/FORMAT.md` is the deck contract: when the code disagrees with it, the code is the bug. `docs/MANUAL.md` is the user manual and `docs/PARITY.md` the parity count, re-scored by the method at its end. This wiki is `.docs/wiki/`, published by `.github/workflows/wiki.yml` on push to main (see [[Home]], Editing this wiki). `BUILD_NOTES.md` records how the current version was built and checked.
