# formdeck for Android

The Android app is the desktop app's window and engine in a small Kotlin shell, built the way FormPDF's is (contract C5):

- Chaquopy runs formdeck's engine (`backend/app`, started by `backend/formdeck_android.py`) inside the app on `127.0.0.1`. The packages come from `backend/requirements_android.txt`: the document libraries (python-pptx, python-docx, openpyxl, pdfplumber, pypdf, reportlab, fontTools), pypdfium2's own Android wheel, Pillow, lxml, Brotli and cryptography from Chaquopy's index, and pydantic-core built for `aarch64-linux-android` by `setup/android_wheels.py`.
- An Android WebView shows the window. `window.__FORM_PLATFORM__` tells it the form factor: the desktop layout on a window at least 1024dp wide with a mouse or touchpad, a touch-sized variant of it on tablets (at least 600dp), and the phone layout below that. The full menu row shows on every form factor and scrolls sideways when the window is narrow.
- Remove Background runs its U2-Net model in the window with onnxruntime-web (WebGPU where the WebView offers it, otherwise WebAssembly), because ONNX Runtime has no build for Chaquopy's Python. The engine still downloads and keeps the model and saves the cut-out picture.
- Not available on Android, and the app says so where each one is asked for: terminal tabs and the desktop agent programs (they run in Termux instead), and fonts installed on the device (formdeck's bundled fonts are used).
- Agents: the agent dock's Termux tab starts Claude Code, Codex, OpenCode and Grok Build in Termux when Termux has them and allows it (`Termux.kt`, the suite's shared bridge), or shows the two setup steps. Ollama is reached by its address in the chat panel's provider settings, and every provider works from the chat panel.
- Keys: the family's key store (`SecretKey.kt` and `form_secrets.py`, unchanged copies) keeps provider keys in `secrets.sealed` in the app's storage, sealed with a key wrapped by the Android Keystore. If the wrapped key cannot be opened, the engine does not start and the app says why; nothing makes a new key in its place.
- Other Form apps signed with the same key find the engine through `EngineProvider` (authority `ai.nodemode.formdeck.engine`), which answers only while the engine runs.
- `.fdec` decks and `.pptx`, `.potx` and `.odp` presentations shared or opened from other apps (`content:` only, copied in with a 1 GB cap) open as decks. Exports leave through Android's save dialog.

Build from the repository root with `setup/build_android [VERSION]`; the APK is `release-dist/formdeck-VERSION-android-arm64.apk`. It needs Android 14 (API 34) or newer, `arm64-v8a`.
