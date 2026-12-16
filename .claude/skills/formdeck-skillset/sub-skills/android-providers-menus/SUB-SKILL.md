---
name: android-providers-menus
description: "formdeck on Android (android/, setup/build_android, backend/formdeck_android.py), the chat panel's language model providers (backend/app/services/providers.py, the family key store form_secrets.py), the agent dock's programs and Termux tab, and the title bar and menus on each desktop. Use for an Android build or shell bug, a feature that cannot run on Android, a provider preset, key storage, OpenCode or Ollama in the dock, the Linux and Windows title bar, the Linux desktop title bar setting, or the macOS global menu."
---

# Android, providers and menus

## Purpose

Keep the suite contracts C2 to C5 and C9 true in formdeck. Hands back a change that keeps `setup/build_android` building, the provider setting in the C2 shape, keys in the family key store, and the menus where each platform puts them.

## File map

| Path | Role |
| --- | --- |
| `android/app/src/main/java/ai/nodemode/formdeck/` | `MainActivity` (WebView, form factor, VIEW and SEND, downloads and `FormdeckAndroid` bridge), `Engine` (Chaquopy start with the Keystore-wrapped key, watch, stop), `Files` (Inbox and Outbox, 1 GB cap); `Termux.kt`, `EngineProvider.kt`, `SecretKey.kt` are shared files, unchanged but for the package line |
| `backend/formdeck_android.py`, `backend/requirements_android.txt` | the engine entry for Chaquopy and what the APK installs |
| `setup/build_android`, `setup/android_wheels.py`, `setup/notices_android.py` | the APK build, pydantic-core for Android, the APK's notices |
| `backend/app/services/providers.py` | the nine presets, providers of your own, migration from the old chat settings, endpoint per model for OpenCode |
| `backend/app/services/chat/keys.py`, `backend/app/core/form_secrets.py` | keys in the keychain, else an AES-GCM 0600 file; `form_secrets.py` is the family copy, never edited here |
| `backend/app/services/agent_extra.py`, `agent_programs.py` | OpenCode and Ollama added to the shared finder at run time; Grok reads Grok Build |
| `frontend/src/ui/chat-panel.ts` | the provider settings in the chat panel |
| `frontend/src/ui/titlebar.ts`, `src-tauri/src/titlebar.rs` | own title bar on Linux and Windows, the Linux desktop title bar setting |
| `frontend/src/io/android.ts`, `frontend/src/ui/termux.ts` | Android bridge calls, form factor, the dock's Termux tab |

## Invariants

- A feature that cannot run on Android checks `config.on_android()` and says so with `config.not_on_android(what, instead)`; nothing is downloaded and run on Android.
- Keys never go in settings.json, logs or a child process's environment; a key that cannot be read is reported, never treated as missing.
- macOS never draws a menu bar or window controls in a window; the boot script sets `tb-mac` and `has-native-menus` before the first paint.
- The Linux title bar choice lives in `titlebar.json` and is read before a window is built.
- On Android the full menu row shows on every form factor and scrolls sideways.
- Every new sentence goes through `t()` with a key in `frontend/src/i18n/keys/` and every locale filled; `./formdeck i18n check` passes.

## Checks

1. `cd frontend && npx tsc --noEmit`; `./formdeck i18n check`.
2. `cd android && ./gradlew :app:compileReleaseKotlin` after staging the wheels with `setup/android_wheels.py`.
3. `backend/formdeck_android.py`'s `start(home, key)` serves on the host with a 32-byte key.
