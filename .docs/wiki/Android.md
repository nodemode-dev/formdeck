# Android

FormDeck for Android is the desktop app's window and engine inside a small Kotlin shell, built the way FormPDF's is. Chaquopy runs the engine's Python (`backend/app`, started by `backend/formdeck_android.py`) inside the app on `127.0.0.1`, and an Android WebView shows the window. It needs Android 14 (API 34) or later on an arm64 device (`arm64-v8a` only). The app is **in testing**: formcompiler builds it as an experimental extra, and it had not been tried on a device for v0.51.0.

## Layout

| Path | What lives there |
| --- | --- |
| `android/app/src/main/java/ai/nodemode/formdeck/MainActivity.kt` | The WebView, the window key, file intents, downloads and saves through `ACTION_CREATE_DOCUMENT` |
| `android/app/src/main/java/ai/nodemode/formdeck/Engine.kt` | Starting and watching the Chaquopy engine |
| `android/app/src/main/java/ai/nodemode/formdeck/EngineProvider.kt` | Lets other Form apps signed with the same key find the engine (authority `ai.nodemode.formdeck.engine`) while it runs |
| `android/app/src/main/java/ai/nodemode/formdeck/Files.kt` | The `Inbox` for opened files and the `Outbox` for saves, each capped at 1 GB |
| `android/app/src/main/java/ai/nodemode/formdeck/SecretKey.kt` | The family key store's key, wrapped by the Android Keystore |
| `android/app/src/main/java/ai/nodemode/formdeck/Termux.kt` | The suite's shared Termux bridge (`com.termux.RUN_COMMAND`) |
| `android/app/build.gradle.kts` | `minSdk` 34, `arm64-v8a`, the Chaquopy block |
| `android/README.md`, `android/HASHOUT_LOG.md` | What the shell does and why |
| `backend/formdeck_android.py` | `start`, `alive`, `stop` for the engine under Chaquopy |
| `backend/requirements_android.txt` | The engine's packages for Android |
| `setup/build_android` | The APK build, five steps |
| `setup/android_wheels.py` | Builds pydantic-core for `aarch64-linux-android` with maturin |
| `frontend/src/io/android.ts`, `frontend/src/ui/termux.ts` | The window side: form factor, the save bridge, the Termux tab |

## How the APK is built

`setup/build_android [VERSION]` writes `release-dist/formdeck-VERSION-android-arm64.apk` in five steps: the window, the Android wheels no index publishes, the engine and window staged for Chaquopy, the notices, the APK. VERSION defaults to the one in `src-tauri/tauri.conf.json`. It needs Java 17, the Android SDK (`ANDROID_SDK_ROOT` or `ANDROID_HOME`), Node 22, Python 3.13 as `python3.13` (Chaquopy's build Python must match the app's), and Rust with the `aarch64-linux-android` target; NDK 28.2.13676358 is installed when `NDK_HOME` is unset. The other compiled packages come from Chaquopy's index. formdeck runs no separate program on Android, so nothing is fetched from formai-binaries.

The APK is signed with the family release key when `FORMAI_ANDROID_KEYSTORE`, `FORMAI_ANDROID_KEYSTORE_PASSWORD`, `FORMAI_ANDROID_KEY_ALIAS` and `FORMAI_ANDROID_KEY_PASSWORD` are set, and with the debug key otherwise. For releases, formcompiler's `android` extra runs `setup/build_android "$FORMCOMPILER_VERSION"` on ubuntu-24.04 with those secrets; the extra is marked experimental, so its failure does not block the desktop release.

## What works and what does not

| Works on Android | Not on Android |
| --- | --- |
| The same window and engine: editor, templates, presenting, exports (not checked on a device yet) | Terminal tabs in the agent dock |
| Opening `.fdec`, `.pptx`, `.potx` and `.odp` shared from other apps (`content:` URIs only) | The desktop agent programs (they run in Termux instead) |
| Saving exports and extension files through `ACTION_CREATE_DOCUMENT` | Fonts installed on the device (the bundled fonts are used) |
| Remove Background, run in the window with onnxruntime-web (WebGPU or WebAssembly) | The `remove_background` MCP tool (the engine has no ONNX Runtime there) |
| Every language model provider in the chat panel | |
| Claude Code, Codex, OpenCode and Grok Build started in Termux from the Termux tab | |

The window takes the desktop layout on a window at least 1024dp wide with a mouse, a touch-sized variant on tablets (600dp and up) and the phone layout below that.

## Saving through ACTION_CREATE_DOCUMENT

A WebView has no download manager. A download from the engine is fetched by the shell with the window key into `files/formdeck/Outbox` and offered to `ACTION_CREATE_DOCUMENT`; a file the window makes itself reaches the shell through the `FormdeckAndroid.saveData` bridge and takes the same path. The Outbox copy is removed once it is saved or the dialog is closed. Every save in the app goes this way, so the person always picks the place.

## Termux

The agent dock's Termux tab lists the agents Termux has, each with Start, or shows the two setup steps that let FormDeck start them (the bridge uses Termux's `com.termux.permission.RUN_COMMAND`). Ollama is reached by its address in the chat panel's provider settings.

## Gotchas

- If the Android Keystore cannot open the wrapped key, the engine does not start and the app says why; nothing makes a new key in its place.
- The window carries onnxruntime-web's WebAssembly file (about 29 MB) on every platform; only Android loads it.
- `./gradlew :app:compileReleaseKotlin` with `FORMAI_ANDROID_ALLOW_MISSING_BINARIES=1` compiles the shell without building the APK (see `BUILD_NOTES.md`).

## Related

[[Desktop-Shell]] · [[Chat-and-Providers]] · [[Releasing]]
