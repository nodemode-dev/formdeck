# Getting Started

## Download the app

Most people never need the source. The desktop app for macOS, Windows and Linux is built and released by formcompiler and downloaded from [formdeck.formai.tools](https://formdeck.formai.tools/) or installed with FormPortal; the README's Download table links each system. The Android app is a file named `formdeck-<version>-android-arm64.apk` on the same release; it installs on Android 14 or later, on arm64 devices only (see [[Android]]).

## Requirements to run from source

Python 3.12 or later, Node 20.19+ or 22.12+, and for desktop builds Rust with the Tauri toolchain. `./formdeck doctor` checks all of them, the backend venv and its packages, and whether ports 5197 and 8197 are free.

## Install and boot

macOS and Linux:

```
./formdeck install      # backend venv and frontend packages
./formdeck              # engine on 127.0.0.1:8197, app on http://localhost:5197
```

Windows (Command Prompt or PowerShell): `formdeck.bat install`, then `formdeck.bat`. Every command below has the same name after `formdeck.bat`. One-click installers that only run the install step: `formdeck_oc_install` and `formdeck_oc_install.bat`.

## Build the desktop app locally

`./build_app` (Windows: `build_app.bat`) builds the desktop app from a fresh checkout in one step: it checks the toolchain, installs the engine and window, builds the window, freezes the engine into the app with PyInstaller and bundles it for this system (`--bundles`, `--debug` and `--config` are its options). The same steps one at a time are `./formdeck install-desktop`, `./formdeck build`, `./formdeck freeze` and `./formdeck desktop build`. `./formdeck desktop dev` runs the desktop window against a live engine. A local build is for checking; releases come from formcompiler ([[Releasing]]).

## Every command

| Command | What it does |
| --- | --- |
| `./formdeck` or `./formdeck boot` | engine and app together |
| `./formdeck backend`, `./formdeck frontend` | one half only |
| `./formdeck build`, `./formdeck serve` | build the frontend, serve it from the engine |
| `./formdeck install-desktop`, `./formdeck desktop dev`, `./formdeck desktop build`, `./formdeck desktop check` | the Tauri desktop app (`check` checks the toolchain; `check` exists only in the shell launcher) |
| `./formdeck freeze` | freeze the engine into the desktop sidecar |
| `./formdeck mcp` | the MCP server over stdio |
| `./formdeck claude [args]` | Claude Code in this terminal with formdeck's MCP tools attached |
| `./formdeck cli list`, `describe`, `run`, `batch` | the editor's command catalogue from a terminal (`run` needs the window open) |
| `./formdeck agents install`, `./formdeck agents sync [--check]` | agent configs and skills, or refresh the skill mirror and `agents/manifest.json` |
| `./formdeck build-deck ...` | headless deck build from files |
| `./formdeck templates export [dir]` | every built-in template as .pptx |
| `./formdeck i18n check`, `scan`, `export`, `import` | the translations |
| `./formdeck counts [--check]` | the README's code sizes |
| `./formdeck pdf-check FILE.pdf` | validate an exported PDF with veraPDF (installed separately) |
| `./formdeck doctor`, `./formdeck clean [--all]` | checks, cleanup |
| `setup/build_android [VERSION]` | the Android APK (a bash script with no Windows launcher; see [[Android]]) |

## Ports and folders

The engine listens on 127.0.0.1:8197 (`FORMDECK_PORT`), the Vite app on localhost:5197. The library lives in `~/formdeck` (`FORMDECK_DATA_DIR`): `Decks`, `Templates`, `Media`, `Intake`, `Exports`, `settings.json` and `engine.json`. The layout is in the [manual's data folder section](https://github.com/nodemode-dev/formdeck/blob/main/docs/MANUAL.md#the-data-folder).

## First deck

On Home choose Choose files, drop your notes, documents and pictures, write a line about what the deck is for, pick a template and press Draft the deck. Or start from a template, or open a .pptx. See the [[User-Manual]] next, and [[Architecture]] for how the parts fit.
