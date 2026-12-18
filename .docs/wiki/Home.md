# formdeck

formdeck (shown as FormDeck in the app) makes presentations and pitch decks. It is an open alternative to PowerPoint, Keynote and Google Slides, built so that Claude Code, Codex, OpenCode, Cursor, Antigravity or Grok Build can draft a whole deck from your material in your chosen template, live in the window, then hand it to you for review. A local Python engine holds every deck and applies every change as an undoable step; the window is vanilla TypeScript and Vite, run in the browser, in a Tauri 2 desktop app with the engine frozen as a sidecar, or in an Android shell that runs the engine with Chaquopy. It opens and saves .pptx, .potx and .odp, exports PDF, pictures and video, and serves 34 MCP tools to agents.

**Current version:** v0.51.0 · **Stack:** Python 3.12 and FastAPI (engine), vanilla TypeScript and Vite (window), Rust and Tauri 2 (desktop shell), Kotlin and Chaquopy (Android shell) · **Platforms:** macOS, Windows, Linux, web (browser from source), Android 14 or later (arm64)

## Status at a glance

| Area | State |
| --- | --- |
| Engine, ops, undo and autosave | Stable, in daily use; backend pytest suites run in CI |
| Editor, templates, presenting | Stable; a Playwright window smoke test runs in CI |
| .pptx, .potx and .odp exchange | Stable; what cannot be kept is listed in a toast on open |
| MCP server (34 tools) and agent dock | Stable; consent and Undo Agent Turn guard every outside edit |
| Desktop app (macOS, Windows, Linux) | Released by formcompiler; Linux and Windows have FormDeck's own title bar since v0.51.0 |
| Android app | **In testing**: built by formcompiler's experimental android extra, not yet tried on a device for v0.51.0 · see [[Android]] |
| Sharing beyond your network | Works only through a relay you run yourself (`relay/`) · see [[Sharing-and-Relay]] |
| Translations (25 languages besides English) | Machine made, **not reviewed** by native speakers |
| Desktop update checks | **Off**: the updater public key in `src-tauri/tauri.conf.json` is empty |

## Where to go

- New machine or new contributor: [[Getting-Started]]
- How the parts fit together: [[Architecture]]
- Using the app, the full user manual: [[User-Manual]] · [[Manual-Home-and-Decks]] · [[Manual-Editing]] · [[Manual-Templates-and-Design]] · [[Manual-Presenting]] · [[Manual-Review-and-Sharing]] · [[Manual-Import-Export-and-Print]] · [[Manual-Agents-and-Chat]] · [[Manual-Macros-Add-ins-and-Extensions]] · [[Manual-Keyboard-Shortcuts]] · [[Manual-Preferences]] · [[Manual-Android-and-Touch]]
- Subsystems: [[Engine-and-Live-Channel]] · [[Renderer-and-Export]] · [[Intake-and-Compiler]] · [[Agents-and-MCP]] · [[Chat-and-Providers]] · [[Extensions-and-Add-ins]] · [[Sharing-and-Relay]] · [[Desktop-Shell]] · [[Android]]
- Conventions, CI and branches: [[Development-Workflow]]
- Building a release: [[Releasing]]
- Something broke: [[Troubleshooting]]

The full documents live in the repository:

- [docs/MANUAL.md](https://github.com/nodemode-dev/formdeck/blob/main/docs/MANUAL.md): the user manual, every menu, key and dialog.
- [docs/FORMAT.md](https://github.com/nodemode-dev/formdeck/blob/main/docs/FORMAT.md): the deck contract (deck.json, .fdec, templates, ops, slide script, intake digest).
- [docs/PARITY.md](https://github.com/nodemode-dev/formdeck/blob/main/docs/PARITY.md): parity with PowerPoint, Keynote and Google Slides, row by row, traced to code.
- [README.md](https://github.com/nodemode-dev/formdeck/blob/main/README.md): what ships, quick start, known gaps.

`docs/PARITY.md` scores formdeck row by row against PowerPoint, Keynote and Google Slides, with the version each figure was measured at and the evidence for each row. formdeck was called formsld through v0.7.0; older `.fsld` decks and `~/Formsld` libraries still open. The PDF workbench of earlier versions is now its own app, [formpdf](https://github.com/nodemode-dev/formpdf); in formdeck a PDF is material for a deck.

## Editing this wiki

The source of truth is the `.docs/wiki/` folder in this repository. Edit pages there on a `docs/*` branch and merge them through a pull request. The `wiki` workflow (`.github/workflows/wiki.yml`) publishes the folder to the GitHub wiki on every push to main that touches `.docs/wiki/`, and it can be run by hand. Direct edits in the GitHub wiki UI are overwritten by the next publish, so keep every change in the repository. The GitHub wiki must have one page created by hand once before the first publish; until then the workflow stops and says so.

Changing a subsystem's contract means updating its page in the same pull request.

Formatting rule for every page: no emoji anywhere, no em dash (use an interpunct `·`, a comma, a colon or parentheses), versions written `v1.2.3` with dots, times in US Eastern.
