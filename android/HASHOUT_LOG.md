# formdeck Android shell: rationale log

## 1. FormPDF's shell, formdeck's names · _v0.51.0 (android/, setup/build_android, backend/formdeck_android.py)_

The suite sprint's contract C5 asks every Python app for FormPDF's layout with only the names, the engine entry and the file types changed. The shell is FormEncoder's copy of it (Engine with `FormSecretKey.load`, the watch that clears `EngineProvider` when the engine stops serving, `stop()` when the activity finishes), with formdeck's package `ai.nodemode.formdeck` (the registry's `catalog.identifier`), its data folder `files/formdeck` and its window key global `__FORMDECK_WINDOW_KEY`.

## 2. No program ships in jniLibs · _v0.51.0 (app/build.gradle.kts, setup/build_android)_

formdeck starts no separate program: FFmpeg is not used and the engine is Python. So nothing is fetched from formai-binaries and `staged/jniLibs` is not a source folder. `extractNativeLibs` and legacy packaging stay as in every Form shell so a later program needs no manifest change.

## 3. Remove Background stays on the desktop · _v0.51.0 (backend/app/services/bg_model.py)_

ONNX Runtime and NumPy are the model runtime. Chaquopy's index has NumPy 1.26.2 but no ONNX Runtime, and building ONNX Runtime for Android against Chaquopy's Python is outside this sprint. The runtime check is the `available()` guard: on Android it answers false, the status carries the plain sentence, Install downloads nothing, and the picture keeps its background.

## 4. Exports leave through Android's save dialog · _v0.51.0 (MainActivity.kt, Files.kt, frontend/src/io/android.ts)_

A WebView has no download manager of its own. A download from the engine's own address is fetched by the shell with the window key into `files/formdeck/Outbox` (capped at 1 GB) and offered to `ACTION_CREATE_DOCUMENT`; a file the window makes itself (a Blob) reaches the shell through `FormdeckAndroid.saveData` and takes the same path. The copy in Outbox is removed once it is saved or the dialog is closed.

## 5. Opening files from other apps · _v0.51.0 (AndroidManifest.xml, Files.kt)_

VIEW and SEND accept `content:` URIs only, with the MIME types of `.fdec`, `.fsld`, `.pptx`, `.potx` and `.odp`. The file is copied into `files/formdeck/Inbox` with a 1 GB cap and handed to the window the way the desktop shell does: `?open=` on the first load, `window.__formdeckOpen` after it.
