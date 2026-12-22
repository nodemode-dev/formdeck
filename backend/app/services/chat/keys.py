import json
import threading

from app.core import config, form_secrets, key_index

APP_ID = "formdeck"
LEGACY_FILE = "chat-keys.json"
LEGACY_PROVIDERS = ("anthropic", "openai")
_lock = threading.Lock()
_state: dict = {"ready": False, "error": ""}


class KeyStoreError(Exception):
    pass


def ref(provider: str) -> str:
    return f"provider:{provider}"


def _legacy_path():
    return config.data_dir() / LEGACY_FILE


def _legacy() -> dict:
    try:
        data = json.loads(_legacy_path().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {k: v for k, v in data.items() if k in LEGACY_PROVIDERS and isinstance(v, str) and v.strip()} if isinstance(data, dict) else {}


def _seal_legacy() -> None:
    found = _legacy()
    if not found and not _legacy_path().exists():
        return
    for provider, value in found.items():
        form_secrets.migrate_plain(ref(provider), value.strip())
    _legacy_path().unlink(missing_ok=True)


def _start_legacy() -> None:
    try:
        _seal_legacy()
        _state["error"] = ""
    except (form_secrets.SecretsError, OSError) as exc:
        _state["error"] = f"Keys saved by an earlier formdeck could not be sealed and were left where they were: {exc}"


def use_android_key(key: bytes) -> None:
    with _lock:
        form_secrets.configure(APP_ID, config.data_dir(), android_key=key)
        _state["ready"] = True
        _start_legacy()


def start() -> None:
    with _lock:
        if _state["ready"]:
            return
        if config.on_android():
            raise KeyStoreError("formdeck for Android was started without the key that opens its saved keys, so no key can be read or saved.")
        try:
            form_secrets.configure(APP_ID, config.data_dir())
        except form_secrets.SecretsError as exc:
            raise KeyStoreError(str(exc)) from None
        _state["ready"] = True
        _start_legacy()


def _listed():
    start()
    return key_index


def get(provider: str) -> str:
    try:
        return _listed().get(ref(provider)) or ""
    except (form_secrets.SecretsError, OSError) as exc:
        raise KeyStoreError(f"The saved key for this provider cannot be read: {exc}") from None


def has(provider: str) -> bool:
    try:
        return _listed().summary(ref(provider))[0]
    except (form_secrets.SecretsError, OSError) as exc:
        raise KeyStoreError(f"The saved keys cannot be listed: {exc}") from None


def last4(provider: str) -> str:
    try:
        return _listed().summary(ref(provider))[1]
    except (form_secrets.SecretsError, OSError) as exc:
        raise KeyStoreError(f"The saved keys cannot be listed: {exc}") from None


def look() -> None:
    """The person opened the key settings: when the keychain refused the first look for older keys, asks once more."""
    try:
        _listed().adopt()
    except (KeyStoreError, form_secrets.SecretsError, OSError):
        return


def status(providers=LEGACY_PROVIDERS) -> dict:
    out = {}
    for provider in providers:
        try:
            out[provider] = has(provider)
        except KeyStoreError:
            out[provider] = False
    return out


def problem() -> str:
    try:
        start()
    except KeyStoreError as exc:
        return str(exc)
    return _state["error"]


def where() -> str:
    try:
        start()
    except KeyStoreError as exc:
        return f"Keys cannot be kept right now: {exc}"
    if not config.on_android() and key_index.store() == "system":
        return "Keys are kept in this computer's keychain and are sent only to the address of their own provider."
    if config.on_android():
        return "Keys are kept in an encrypted file in formdeck's own storage, its key held by the Android Keystore, and are sent only to the address of their own provider."
    return "This computer has no keychain, so keys are kept in an encrypted file readable only by you, its key in your user config folder, and are sent only to the address of their own provider."


def put(provider: str, key: str) -> None:
    key = key.strip()
    if any(c.isspace() for c in key) or len(key) > 4096:
        raise KeyStoreError("That does not look like a key.")
    try:
        if key:
            _listed().put(ref(provider), key)
        else:
            _listed().delete(ref(provider))
    except (form_secrets.SecretsError, OSError) as exc:
        raise KeyStoreError(f"The key was not {'saved' if key else 'removed'}: {exc}") from None


def redact(text: str) -> str:
    out = str(text)
    for key in key_index.held():
        if len(key) >= 6:
            out = out.replace(key, "***")
    return out
