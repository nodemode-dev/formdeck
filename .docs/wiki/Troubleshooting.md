# Troubleshooting

Real failure modes, taken from `docs/MANUAL.md` (When something goes wrong), the CHANGELOG, `BUILD_NOTES.md` and the HASHOUT logs, each with its fix.

## Running from source

| Symptom | Cause and fix |
| --- | --- |
| "The formdeck engine is not answering yet", or the status bar says Offline, reconnecting | The engine is not running or is still starting. Run `./formdeck` (or `./formdeck backend`); the window reconnects by itself. `./formdeck doctor` shows what is missing. |
| Port in use | Another formdeck or app holds 8197 or 5197. Stop it, or set `FORMDECK_PORT`. |
| `doctor` says Node is too old | Vite 8 needs Node 20.19+ or 22.12+. |
| `npm audit` fails in CI | A dev dependency has an advisory; move the exact pin to a fixed release (the Vite 8.3.8 fix is the pattern) and keep `frontend/package-lock.json` npm's own output. |
| `cargo check` in `src-tauri/` fails on a missing file | It needs `frontend/dist` (run `./formdeck build`) and a sidecar file at `src-tauri/binaries/formdeck-engine-<target triple>` (run `./formdeck freeze`). |

## Agents

| Symptom | Cause and fix |
| --- | --- |
| "formdeck's MCP server needs its agent key" | The client points at `http://127.0.0.1:8197/mcp` without the bearer key. Use `./formdeck mcp`, or rerun `./formdeck agents install` so the config carries the `headersHelper` or the stdio bridge. |
| An agent cannot connect at all | Check that formdeck is running (only the stdio bridge starts it). With no formdeck window open, an outside agent can read but its edits are refused, because nobody can be asked. Claude Desktop needs the stdio entry. In Claude Code, `/mcp` shows the server's state. |
| An agent's edits are refused for two minutes | The person answered Not now. The next edit after two minutes asks again. |
| "No window answered" or "The window closed before it answered" | The tool needs the window (render, measure, raster export) and the window is closed, frozen or busy. Reopen or reload it; a change reported as failed is not applied later. |
| An agent's edits went wrong | Edit > Undo Agent Turn, or the agent's `undo` tool. Save a version before a big request. |
| `agents sync --check` or `test_agent_manifest.py` fails | The tool table in `routers/mcp.py` changed; run `./formdeck agents sync` and commit `agents/manifest.json` and the skill mirror. |

## Desktop

| Symptom | Cause and fix |
| --- | --- |
| Linux AppImage stops with "Could not create default EGL display: EGL_BAD_PARAMETER" | Fixed in the shell (`src-tauri/src/system_wayland.rs`), which uses the system's libwayland. Set `FORMDECK_BUNDLED_WAYLAND=1` only to test the bundled copies. |
| The desktop app reports the engine did not start | Read `Logs/formdeck-engine.log` in the data folder (the three logs before it are kept beside it). |
| No update offered | Update checks are off while the updater public key in `src-tauri/tauri.conf.json` is empty. |
| Presenter view runs in one window in the browser | The browser blocked the pop-up. Allow pop-ups for localhost:5197, or use the desktop app. |
| The projector shows the presenter's notes | The projector mirrors the computer's screen. In the desktop app start with Presenter View (Alt+F5), which pulls the displays apart. In a browser, or on Linux under Wayland, extend the displays in the system's display settings. |
| Notes and slides are on the wrong displays | Display Settings > Swap Presenter View and Slide Show. |
| The address from Show on Another Computer does not open there | The two computers are on different networks, or the network keeps them apart (common on campus and guest Wi-Fi), or a firewall blocks port 8298. Use the same network, a cable, or a relay ([[Sharing-and-Relay]]). After 10 minutes or ten wrong tries choose Get Address again. |

## Files

| Symptom | Cause and fix |
| --- | --- |
| Something was missing after opening a .pptx | The toast lists what could not be kept: animations, ink and linked media are the usual ones; SmartArt arrives as grouped shapes. |
| Fonts look different in PowerPoint | The .pptx was saved with Do not embed. Export again with Only characters used or All characters, or install the template's fonts there. A font whose licence forbids embedding is skipped with a warning. |
| A table or PDF seems cut short in the draft | Tables keep 500 rows and PDF page pictures stop at page 300. |
| A PDF opens the material dialog instead of a viewer | By design since v0.6.0: in formdeck a PDF is material or slides. Use formpdf to edit the PDF itself. |
| A strict PDF/UA checker reports issues | Slides whose fonts cannot be embedded are pictures with an invisible text layer. Add alt text to every picture; check with `./formdeck pdf-check FILE.pdf`. |

## Android

| Symptom | Cause and fix |
| --- | --- |
| The engine does not start and the app says the key cannot be opened | The Android Keystore could not unwrap the key store's key. Nothing makes a new key in its place, by design. |
| `remove_background` fails for an agent on Android | ONNX Runtime has no Chaquopy build; use Remove Background in the window. |
| The Termux tab cannot start an agent | Finish the two setup steps the tab shows so Termux allows FormDeck to run commands. |
| A share from another app does not open | Only `content:` URIs with the .fdec, .fsld, .pptx, .potx or .odp types are accepted, up to 1 GB. |

## Related

[[Getting-Started]] · [[Agents-and-MCP]] · [[Desktop-Shell]] · [[Android]]
