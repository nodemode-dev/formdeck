# Desktop Shell

The desktop app is a Tauri 2 shell in `src-tauri/` around the same window that runs in the browser. On start it shows a splash, launches the engine as a sidecar (`formdeck-engine`, the backend frozen with PyInstaller), waits for it, then loads the engine's page from the loopback address. It adds what a browser cannot do: installed system fonts, a separate presenter window on another monitor, more deck windows, printing, file associations, its own title bar on Linux and Windows, the interface size as the window's zoom, and the applications-menu entry for the AppImage.

## Layout

| Path | What lives there |
| --- | --- |
| `src-tauri/src/main.rs` | Single instance (a second start hands its files to the first), the splash, the sidecar start and its failure message, the commands `system_fonts`, `open_window`, `print_window`, the updater check |
| `src-tauri/src/displays.rs` | The displays of a slide show: which there are and which is built in (`show_displays`), mirrored ones pulled apart (`extend_displays`), the notes and slides windows placed (`place_show`), everything put back (`end_show`). CoreGraphics on macOS, DisplayConfig on Windows, `xrandr` on X11 |
| `src-tauri/src/engine_start.rs` | Waiting for the engine, the data folder and log path, the plain sentence shown when it fails to start |
| `src-tauri/src/titlebar.rs` | FormDeck's own title bar on Linux and Windows, and the Linux setting to use the desktop's (`titlebar_get`, `titlebar_set`) |
| `src-tauri/src/ui_scale.rs` | The interface size kept by the app and applied as page zoom before a window first draws |
| `src-tauri/src/reveal.rs` | Showing a window only when the page says it is ready, so nothing flashes |
| `src-tauri/src/desktop_entry.rs` | The AppImage's applications-menu entry and icons, kept pointing at the AppImage if it moves |
| `src-tauri/src/win_job.rs` | On Windows, a job object so the engine ends with the app |
| `src-tauri/src/system_wayland.rs` | Linux AppImage: restarts the window once with the system's libwayland copies in `LD_PRELOAD`, because the bundled ones make WebKitGTK fail with `EGL_BAD_PARAMETER` on newer systems (`FORMDECK_BUNDLED_WAYLAND=1` keeps the bundled copies) |
| `src-tauri/tauri.conf.json` | Version, identifier `ai.nodemode.formdeck`, `externalBin` `binaries/formdeck-engine`, bundles, file associations, the updater (public key empty) |
| `src-tauri/capabilities/default.json` | What the page may ask the shell for; remote URLs limited to `http://127.0.0.1:*` and `http://localhost:*` |
| `src-tauri/flatpak/` | The Flatpak manifest and metainfo |
| `src-tauri/windows/hooks.nsh` | Windows installer hooks |
| `backend/formdeck_engine.py`, `setup/freeze_backend` | The frozen engine's entry and the PyInstaller freeze |
| `frontend/src/ui/titlebar.ts`, `native-menu.ts`, `desktop-entry.ts`, `ui-scale.ts` | The window side of the title bar, the macOS menu bar, the menu entry and the interface size |

## How it works

`cargo check` and a build need `frontend/dist` and a sidecar file at `src-tauri/binaries/formdeck-engine-<target triple>`, which `./formdeck freeze` writes. `./build_app` runs every step. On macOS the menus are only in the system menu bar; on Linux and Windows the deck windows have no decorations and the page draws the title bar, with drag, double-click and resize edges handled through the capability permissions.

## The contract

1. A new shell command needs its permission in `capabilities/default.json`, or the page's call is refused.
2. The shell never edits decks; it only starts the engine and hosts windows.
3. Shell commands are granted only to pages from loopback URLs (`remote.urls` in the capability); keep it that way.
4. Keep `src-tauri/Cargo.toml` and `tauri.conf.json` versions in the release bump ([[Releasing]]).

## Gotchas

- Mirrored displays count as one: macOS and Windows report a single monitor, X11 two with the same origin. Anything that asks "is there a second display" goes through `show_displays`, never through a monitor count.
- On macOS a window is moved in the background but covers its display at once, so `cover` waits until the window has arrived.
- Update checks stay off until `plugins.updater.pubkey` in `tauri.conf.json` holds the public key matching formcompiler's `TAURI_SIGNING_PRIVATE_KEY`.
- The engine's log is `Logs/formdeck-engine.log` in the data folder; the start failure message points there.

## Related

[[Architecture]] · [[Getting-Started]] · [[Releasing]]
