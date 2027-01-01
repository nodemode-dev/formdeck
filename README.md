<p align="center"><img src="assets/app-icon/formdeck-256.png" width="128" height="128" alt="FormDeck icon: a gradient slide card with a landscape picture, stacked on two dark cards"></p>

<h1 align="center">FormDeck</h1>

<p align="center">
  <b>Presentations; the deck editor of the Form family.</b><br>
  Templates, .pptx and .odp exchange, a presenter view and a Slide Master,<br>
  with an MCP server so an agent can draft a deck from your material. Local-first, no account.</p>

<p align="center">
  <img alt="version 0.53.0" src="https://img.shields.io/badge/version-0.53.0-eef0f4?style=flat-square">
  <img alt="TypeScript and Vite" src="https://img.shields.io/badge/TypeScript-Vite-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Python and FastAPI" src="https://img.shields.io/badge/Python-FastAPI-009688?style=flat-square">
  <img alt="macOS, Windows, Linux" src="https://img.shields.io/badge/macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-native-2f7bf5?style=flat-square">
  <img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-3a3a3a?style=flat-square">
  <img alt="Status: Live - v0.53.0" src="https://img.shields.io/badge/status-Live%20--%20v0.53.0-2ea043?style=flat-square">
</p>

<p align="center">
  <a href="https://formdeck.formai.tools/"><b>Download FormDeck on formai.tools</b></a> · <a href="#run-it-from-source">Run it from source</a>
</p>

<br>

<p align="center">
  <img src="docs/images/formdeck-hero.jpg" alt="FormDeck editing a seven-slide deck called Above the Clouds: the Home ribbon on top, the slide rail on the left and a full-bleed mountain photo with the title slide on the canvas" width="100%">
  <br><sub>A travel deck, Above the Clouds, open in the editor with the ribbon and the slide rail.</sub>
</p>

<p align="center">
  <a href="#features">Features</a> · <a href="#everything-in-the-box">In the box</a> · <a href="#built-for-agents">Agents</a> · <a href="#under-the-hood">Under the hood</a> · <a href="#download">Download</a> · <a href="#run-it-from-source">Run from source</a>
</p>

<br>

<table>
  <tr>
    <td width="25%" valign="top"><h3>Start from material</h3>Drop notes, PDFs, spreadsheets and pictures, pick a template, and get a drafted deck in seconds.</td>
    <td width="25%" valign="top"><h3>Works with PowerPoint</h3>Open and save .pptx and .potx, and exchange OpenDocument .odp, with a report of what changed.</td>
    <td width="25%" valign="top"><h3>Present anywhere</h3>Presenter view with notes and timer, twelve transitions, pen and laser, and live sharing on your network.</td>
    <td width="25%" valign="top"><h3>Agent-ready</h3>The same editor from the window, the command line and an MCP server with 34 tools.</td>
  </tr>
</table>

<br>

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/formdeck-chart.png" alt="FormDeck with a native column chart selected on a budget slide" width="100%">
      <br><sub>A native chart, selected for editing.</sub>
      <h3>Charts, tables and shapes</h3>Charts, tables, all 187 Office shape presets and SVG are editable objects, not pictures.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/formdeck-sorter.png" alt="FormDeck slide sorter showing ten slides of a travel deck in a grid" width="100%">
      <br><sub>The slide sorter beside the slide rail.</sub>
      <h3>Slide sorter and outline</h3>Reorder, hide and group slides into sections, in slide, sorter or outline view.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/formdeck-present.webp" alt="FormDeck presenter view with the current slide, the next slide, speaker notes and a questions box" width="100%">
      <br><sub>Presenter view with notes and audience questions.</sub>
      <h3>Presenter view</h3>A separate audience window, rehearsed timings, recorded narration and live subtitles.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/formdeck-templates.webp" alt="FormDeck template picker showing template cards in categories" width="100%">
      <br><sub>The template picker.</sub>
      <h3>67 original templates</h3>Each has 21 semantic layouts. Import any .pptx as a template, or export every one as .pptx.
    </td>
  </tr>
</table>

## Everything in the box

<table>
  <tr>
    <td width="33%" valign="top"><h4>Editing</h4>Slide Master with several masters · Text Art · equations in LaTeX · merge shapes · freeform drawing · connectors · tables · charts · video and audio · motion paths · colour opacity · one-click slide backgrounds · Remove Background on pictures · Copy Slide as Picture · paste or drag pictures from websites · a side panel you can reorder and resize</td>
    <td width="33%" valign="top"><h4>Presenting and review</h4>Zoom Slider · Speech Rehearsal · Auto-advance (off until you turn it on) · custom shows · kiosk mode · comments with replies · review status · version compare · Check Deck</td>
    <td width="33%" valign="top"><h4>Formats</h4>Opens: .fdec · .pptx · .potx · .ppsx · .pptm · .odp · Saves: .pptx · .odp · PDF · PNG · MP4 · WebM · GIF · Native: <code>.fdec</code></td>
  </tr>
</table>

Interface languages: English and 25 more, from Spanish and French to Japanese and Korean (Preferences > Interface). The same page has the Form family's 26 themes (FORM-DARK first, six of them light), the accent colour and the interface size from 50 to 200%.

## Built for agents

34 MCP tools drive the same engine as the window: ingest, draft, build, render, lint and edit.

```sh
./formdeck agents install    # writes .mcp.json (Claude Code and Grok Build), .codex/config.toml, .cursor/mcp.json and Antigravity's ~/.gemini/config/mcp_config.json, installs the skills
./formdeck build-deck notes.md shots/ --template aurora --out update.pptx   # a deck without opening the window
./formdeck cli list          # the editor's command catalogue; run needs the window open and counts as an outside agent (it asks there)
./formdeck run mcp           # MCP server on stdio for Claude Code, Codex, OpenCode, Grok Build, Cursor and Antigravity; in an installed app: formdeck-engine run mcp
./formdeck run mcp --check   # one line: the app, its version and how many tools it lists
```

The agent dock holds Claude Code, Codex, OpenCode, Grok Build, Cursor, Antigravity and Ollama, with an Install button that runs the maker's own installer in a dock tab for any of them that is missing. It opens on Claude Code by default (a shell with the install command when Claude Code is not installed) and has its own button at the top right, beside the gear, and the **Follow agent** switch in the bottom bar, off until you turn it on, takes the window to the slide the agent is working on as it moves, and highlights that slide in the slide sorter.

OpenCode tabs connect to formdeck's MCP server through their own `opencode.json`; Ollama tabs run the model chosen for Ollama in the chat panel.

The chat panel answers through your connected agent, your Claude Code sign-in, or a language model provider: OpenCode (`https://opencode.ai/inference/openai/v1`, the model decides between Responses, Messages and Chat Completions), OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio or a provider of your own with its address, key and model. Keys are kept in the system keychain, or without one in an encrypted file readable only by you with its key kept apart, and go only to their own provider.

`.mcp.json`, `.codex/config.toml` and `.cursor/mcp.json` are already wired in this repo. See [`AGENTS.md`](AGENTS.md).

## Menus and the title bar

On Linux and Windows FormDeck draws its own title bar: the menus, the deck title, minimise, maximise and close, with the window dragged from empty title bar space and resized from any edge. On Linux, Preferences > General > Title Bar switches to the desktop's own title bar, with the menus in a row of their own under it. On macOS the menus are only in the system menu bar at the top of the screen.

## Android

FormDeck for Android (Android 14 or newer, arm64) is the same window and engine: the engine runs inside the app, and the window takes the desktop layout on a wide screen with a mouse, a touch-sized one on tablets and the phone layout below that, with the full menu row on every size. It opens .fdec, .pptx, .potx and .odp files shared from other apps and saves exports through Android's save dialog. Claude Code, Codex, OpenCode and Grok Build run in Termux from the agent dock's Termux tab, and every language model provider works in the chat panel. Remove Background runs its model in the window there (WebGPU where offered, otherwise WebAssembly). Terminal tabs and the desktop agent programs are not available on Android, and the app says so where each is asked for. Build it with `setup/build_android`; see [`android/README.md`](android/README.md).

## Extensions

formdeck hosts Form extensions (Form Extension Contract, API 1): FormPortal installs them, form.ext runs them from a folder while you make them. They appear in the Extensions menu, the Extensions panel at the right of the window and the command palette, run in a sandboxed frame, ask before they read or change the deck, and every change they make is one undo step. Agents reach them with the MCP tools `extensions_list` and `extension_command` or `./formdeck cli extensions`. The API page is [`docs/EXTENSIONS.md`](docs/EXTENSIONS.md); formdeck's own add-ins ([`docs/ADDINS.md`](docs/ADDINS.md)) keep working beside them.

## Under the hood

- **Engine:** a FastAPI service holds every deck; each change is a JSON op with an inverse, broadcast to every window and agent.
- **Window:** vanilla TypeScript and Vite, with an inline-SVG icon set and no UI framework.
- **Desktop:** a Tauri 2 shell around the same window, with the engine frozen as a sidecar.
- **Format:** `.fdec` is a package around `deck.json`, documented in [`docs/FORMAT.md`](docs/FORMAT.md).
- **Size, in lines:** about 49,900 of TypeScript, 3,100 of CSS, 31,100 of Python, 1,800 of Rust (product code, tests excluded; `./formdeck counts --check` verifies it).
- **Tested:** pytest suites in `backend/tests` and a browser window test in `frontend/tests`.

<!-- formbench:start -->
## FormBench

<p>
  <a href="https://formai.tools/benchmarks/formdeck/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://formai.tools/benchmarks/formdeck/score-dark.svg">
      <img src="https://formai.tools/benchmarks/formdeck/score.svg" alt="FormDeck's current FormBench scores: Parity and Beyond" width="720">
    </picture>
  </a>
</p>

How FormDeck compares with what it replaces and with its open rivals, check by check: [formai.tools/benchmarks/formdeck](https://formai.tools/benchmarks/formdeck/). The picture always shows the newest scores.
<!-- formbench:end -->

## Download

| Platform | Download | Release |
|---|---|---|
| macOS | [Download FormDeck for macOS](https://formai.tools/get/formdeck/macos) | [FormDeck releases on FormCompiler](https://github.com/nodemode-dev/formcompiler/releases?q=formdeck-v&expanded=true) |
| Windows | [Download FormDeck for Windows](https://formai.tools/get/formdeck/windows) | [FormDeck releases on FormCompiler](https://github.com/nodemode-dev/formcompiler/releases?q=formdeck-v&expanded=true) |
| Linux | [Download FormDeck for Linux](https://formai.tools/get/formdeck/linux) | [FormDeck releases on FormCompiler](https://github.com/nodemode-dev/formcompiler/releases?q=formdeck-v&expanded=true) |

All FormDeck builds are compiled and released from [FormCompiler](https://github.com/nodemode-dev/formcompiler); this repo holds the source.

## Run it from source

Prefer it in your browser, or want to contribute? Run the web UI straight from this repo.

**Requires:** Python 3.12+ and Node 20.19+.

On an Intel Mac it also needs macOS 14 or newer, Python 3.12 or 3.14, Rust and OpenSSL (`brew install openssl`), because one package is built from source there. The install script fetches the Intel build of another and checks its SHA-256.

```sh
git clone git@github.com:nodemode-dev/formdeck.git
cd formdeck
./formdeck install   # backend venv and frontend packages
./formdeck           # web UI at http://localhost:5197
```

**Demos:** open any of the three in a browser, with no install and no network. [`demo/index.html`](demo/README.md) runs the real slide renderer on a sample deck or on your own .pptx, .fdec or deck.json, with slide ops, Check Deck and PNG, PDF and .fdec export. [`demos/present/index.html`](demos/present/README.md) runs the real slide show on an 11 slide talk: Presenter View, Rehearse Timings, transitions, animations and handout PDFs. [`demos/build/index.html`](demos/build/README.md) builds a deck from a slide script or raw notes with the real layouts, 67 templates and the Slide Master, then exports .pptx or .fdec.

`./formdeck desktop dev` opens the desktop window instead. On Windows use `formdeck.bat install` and `formdeck.bat`. The engine listens on `127.0.0.1:8197` (MCP at `/mcp`); `FORMDECK_DATA_DIR` moves the data folder from `~/formdeck`.

> [!IMPORTANT]
> **Status:** live. FormDeck is built and released for macOS, Windows and Linux. Sharing beyond your network needs a relay you run yourself, the 25 translations are machine made and not yet reviewed, and the Android app has not yet been released. See [`docs/PARITY.md`](docs/PARITY.md).

**Contributing:** branch from `main`, keep changes to source here, and leave packaging and releases to FormCompiler. See [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), [`.docs/BRANCHING.md`](.docs/BRANCHING.md) and [`AGENTS.md`](AGENTS.md). Report security issues privately as [`SECURITY.md`](SECURITY.md) describes.

## Repository

| Path | What it is |
|---|---|
| `backend/` | FastAPI engine: deck store, ops, compiler, intake, templates, pptx, MCP |
| `frontend/` | Vanilla TypeScript and Vite window: render, editor, present, ui |
| `setup/` | Install, boot, build, freeze and agent setup scripts |
| `src-tauri/` | Desktop shell and the engine sidecar |
| `android/` | Android shell: the engine under Chaquopy and the window in a WebView |
| `docs/` | FORMAT.md, MANUAL.md, ADDINS.md, PARITY.md |

Docs: [`.docs/wiki`](.docs/wiki) · Agents: [`CLAUDE.md`](CLAUDE.md), [`AGENTS.md`](AGENTS.md) · Contributing: [`.docs/BRANCHING.md`](.docs/BRANCHING.md)

<br>

---

## Maintainers

| Maintainer | Role |
|---|---|
| [@nodemode-ai](https://github.com/nodemode-ai) | Owner |
| [@gbarnai](https://github.com/gbarnai) | Co-owner |

Code owners are set in [`.github/CODEOWNERS`](.github/CODEOWNERS).

## License

FormDeck is licensed under the Apache License 2.0 ([`LICENSE`](LICENSE), SPDX `Apache-2.0`). Copyright 2026 NodeAgentc, Inc. Third-party notices: [`NOTICE.md`](NOTICE.md).

<sub>Microsoft and PowerPoint are trademarks of the Microsoft group of companies; Keynote is a trademark of Apple Inc.; Google Slides is a trademark of Google LLC. FormDeck is an independent project and is not affiliated with or endorsed by them.</sub>

<sub>Screenshot content: CC0 photos from Poly Haven; the deck text is original.</sub>
