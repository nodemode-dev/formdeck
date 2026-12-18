# Releasing

formdeck builds nothing for release in this repository. formcompiler (`nodemode-dev/formcompiler`) builds, signs and drafts every release from its registry entry `apps/formdeck.json`, and its publishing pipeline feeds the catalogue and the download store at formai.tools. This repository's job is to land a version bump on main with CI green.

## The steps

1. **The work.** Land the work branches through pull requests, each merged with a merge commit.
2. **The release commit.** The last commit of the series is `chore(release): X.Y.Z, <summary> (X.Y.Z)`. It changes every version site at once and adds the release's section to `CHANGELOG.md`. Nothing lands after it in the same series.
3. **The pull request.** The owner's `fpush` (or `formpr`) signs the commits, opens the pull request and merges it with a merge commit when CI passes. Never squash.
4. **The build.** The owner runs `formai-build`. It offers formdeck when the version on main is new, and after the owner confirms it creates or moves `compile_vX.Y.Z` to main's head and starts formcompiler's release. Nobody creates or pushes a `compile_v*` branch by hand. formcompiler's watch also runs every hour and picks up such a branch.
5. **The gate and the builds.** formcompiler waits for `ci.yml` to pass on that exact commit, checks that the branch name matches the version in `src-tauri/tauri.conf.json`, then builds the desktop bundles for macOS (arm64 and x64), Linux (x64 and arm64) and Windows (x64) with `./formdeck install`, `./formdeck install-desktop` and `./formdeck desktop build`, plus two experimental extras: the Flatpak and the Android APK (`setup/build_android`, see [[Android]]). An experimental extra that fails does not block the release.
6. **Publish.** formcompiler drafts the release `vX.Y.Z`; the owner reviews it and publishes it.

Signing identities (Apple Developer ID, Windows code signing, the Tauri updater key, the Android release key `FORMAI_ANDROID_*`) live only in formcompiler, never here.

## Version sites

The v0.51.0 release commit (`git show --stat 6839a9b`) changed these, and every release changes the same set:

| File | What changes |
| --- | --- |
| `src-tauri/tauri.conf.json` | `version` (formcompiler reads the version from this file) |
| `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` | The shell crate's version |
| `frontend/package.json`, `frontend/package-lock.json` | `version` |
| `frontend/src/version.ts` | `VERSION` (the launcher's banner reads it) |
| `backend/app/__init__.py` | `__version__` (served at `/api/version`) |
| `src-tauri/flatpak/ai.nodemode.formdeck.metainfo.xml` | A new release entry |
| `README.md` | The version badge and the `Status: Live - vX.Y.Z` badge |
| `CHANGELOG.md` | The release's section |

## The CHANGELOG

`CHANGELOG.md` starts at v0.49.0; earlier versions are in their release commits (`git log --grep "chore(release)"`). Each section has the version and date, one summary line, then New, Improved, Changed, Your settings and Known issues as needed, written for the people who use the app.

## Before the release commit

Run what CI does not: `./formdeck doctor`, `./formdeck i18n check`, `./formdeck agents sync --check`, `./formdeck counts --check`, `cargo check` in `src-tauri/`, and a throttled pass through any changed UI. Record what was run in `BUILD_NOTES.md`.

## Related

[[Development-Workflow]] · [[Desktop-Shell]] · [[Android]]
