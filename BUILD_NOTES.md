# formdeck build notes

What builds formdeck and how it was checked, kept in step with the code. Releases are built by formcompiler; these are the local steps.

## Desktop

- `./formdeck install`, then `./formdeck` for the engine (127.0.0.1:8197) and the window (Vite on 5197).
- `cd frontend && npx tsc --noEmit && npm run build` for the window; `cd src-tauri && cargo check` for the shell (it needs `frontend/dist` and a sidecar file at `src-tauri/binaries/formdeck-engine-[target triple]`).
- `setup/notices.py --check` keeps THIRD-PARTY-NOTICES.txt in step with what ships; `setup/line_counts.py --check` keeps the README's line counts true; `./formdeck i18n check` keeps every language filled; `./formdeck agents sync --check` keeps the skill mirror and manifest in step.

## Android

- `setup/build_android [VERSION]` writes `release-dist/formdeck-VERSION-android-arm64.apk`. It needs Java 17, the Android SDK (`ANDROID_SDK_ROOT`), NDK 28.2.13676358 (installed when `NDK_HOME` is unset), Node 22, Python 3.13 as `python3.13` and Rust with the `aarch64-linux-android` target for pydantic-core.
- `setup/android_wheels.py --ndk [NDK] --out android/staged/wheels` builds pydantic-core for Android with maturin, or reports it already built; the other compiled packages come from Chaquopy's index (`https://chaquo.com/pypi-13.1`).
- The APK is signed with `FORMAI_ANDROID_KEYSTORE`, `FORMAI_ANDROID_KEYSTORE_PASSWORD`, `FORMAI_ANDROID_KEY_ALIAS` and `FORMAI_ANDROID_KEY_PASSWORD` when set, else with the debug key.
- formdeck ships no separate program on Android, so the build fetches nothing from formai-binaries.

## 0.51.0 checks

- Frontend: `npx tsc --noEmit` clean, `npm run build` built; `./formdeck i18n check` passed.
- Shell: `cargo check` in `src-tauri` passed with `titlebar.rs`.
- Engine: backend tests 502 passed; the engine served `/api/health`; MCP over `setup/mcp_stdio.py` answered `initialize` and `tools/list` (34 tools); `formdeck_android.start` served on the host with a 32-byte key and reported the Android sentences.
- Android: `./gradlew :app:compileReleaseKotlin` compiled the shell (wheels staged by `setup/android_wheels.py`, `FORMAI_ANDROID_ALLOW_MISSING_BINARIES=1`). The APK itself is built by formcompiler.
