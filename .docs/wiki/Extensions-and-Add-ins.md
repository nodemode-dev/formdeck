# Extensions and Add-ins

formdeck runs two kinds of third-party code, side by side. **Extensions** follow the Form family's Form Extension Contract, API 1: FormPortal installs them, form.ext runs them from a folder while they are made, and they run as sandboxed pages that talk to formdeck over `postMessage`. **Add-ins** are formdeck's own older format: small packages installed from Home > Add-ins that run in the macro sandbox, a Web Worker with no DOM and no network. Both ask before they read or change the deck, and every change they make is one undo step.

## Layout

| Path | What lives there |
| --- | --- |
| `docs/EXTENSIONS.md` | The formdeck part of the extension contract: what `document.read` returns, the commands `document.apply` and `app.run` accept, the events formdeck sends |
| `backend/app/routers/extensions.py` | `/api/extensions`: the list, manage, save, fetch, the agent view and `/{ext_id}/commands/{command}` |
| `backend/app/services/formext_host.py` | Finding installed extensions (`resolve`), checking each one against the host (`check`) |
| `backend/app/services/formportal_paths.py` | FormPortal's data root, apps folder and install records, read as FormPortal reads them |
| `frontend/src/extensions/host.ts`, `host-bridge.ts` | The sandboxed frame, the permission prompt, the message bridge, `saveFile` |
| `docs/ADDINS.md` | The add-in package rules, `manifest.json` keys and permissions |
| `backend/app/routers/addins.py`, `backend/app/services/addins.py` | `/api/addins`: catalog, inspect, install, enable, remove, bundle and files |
| `frontend/src/editor/addins.ts`, `macros.ts`, `macro-worker.ts`, `macro-ops.ts` | Add-in commands and task panes, the macro Worker and its ops |
| `addins/` | formdeck's three sample add-ins (`ai.nodemode.agenda`, `ai.nodemode.fonts`, `ai.nodemode.notestats`), `index.json`, the built `zips/` and `build.py` |

## How it works

Extensions show in the Extensions menu, the Extensions panel at the right of the window and the command palette. formdeck reads FormPortal's install records through `formportal_paths.py`, the same way FormPortal reads them. Agents reach extensions with the MCP tools `extensions_list` and `extension_command`, or with `./formdeck cli extensions`.

Add-ins run in a Worker with a 10 second watchdog. The package limits (40 files, 512 KB a file, 4 MB unpacked, 2 MB zipped, a fixed set of file types) are enforced by the engine on install, and every install shows the permissions before anything is written to disk.

## The contract

1. Extensions get only what their granted permissions allow; formdeck asks again when a new version asks for more.
2. Every extension or add-in change to the deck is one step through the engine, so one undo.
3. A file an extension saves goes through `saveFile`: the desktop keeps its dialog and browser download; on Android it goes through the shell's `ACTION_CREATE_DOCUMENT` save sheet.
4. Changing an add-in in `addins/` means rerunning `addins/build.py`, which rebuilds the zips with a fixed time stamp and reports any `sha256` in `index.json` that no longer matches; update `index.json` by hand to the hash it prints.

## Gotchas

- The two systems do not share code paths: a bug in one is not a bug in the other.
- Unknown keys in an add-in's `manifest.json` are refused.

## Related

[[Agents-and-MCP]] · [[Android]]
