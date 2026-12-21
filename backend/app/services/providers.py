import re
import threading
import urllib.parse
from dataclasses import dataclass

from app.core import config
from app.services.chat import keys

PLAIN_ID = re.compile(r"^[A-Za-z0-9-]{1,48}$")
OPENCODE = "opencode-zen"
OPENCODE_LEGACY = "https://opencode.ai/zen/v1"
OPENCODE_MODELS = "https://opencode.ai/inference/v1/models"
OPENCODE_MESSAGES = "https://opencode.ai/inference/anthropic/v1/messages"
LEGACY_MODES = ("anthropic", "openai", "ollama")
CUSTOM_MAX = 20


@dataclass(frozen=True)
class Preset:
    id: str
    name: str
    base_url: str
    local: bool


PRESETS = (
    Preset(OPENCODE, "OpenCode", "https://opencode.ai/inference/openai/v1", False),
    Preset("opencode-go", "OpenCode Go", "https://opencode.ai/zen/go/v1", False),
    Preset("anthropic", "Anthropic", "https://api.anthropic.com/v1", False),
    Preset("openai", "OpenAI", "https://api.openai.com/v1", False),
    Preset("xai", "xAI", "https://api.x.ai/v1", False),
    Preset("google", "Google", "https://generativelanguage.googleapis.com/v1beta/openai", False),
    Preset("openrouter", "OpenRouter", "https://openrouter.ai/api/v1", False),
    Preset("ollama", "Ollama", "http://127.0.0.1:11434/v1", True),
    Preset("lmstudio", "LM Studio", "http://127.0.0.1:1234/v1", True),
)


class SettingError(ValueError):
    pass


_lock = threading.RLock()
_models: dict[str, list[dict]] = {}


def preset(pid: str) -> Preset | None:
    return next((p for p in PRESETS if p.id == pid), None)


def _entry(p: Preset) -> dict:
    return {"id": p.id, "kind": "preset", "name": p.name, "base_url": p.base_url, "model": "", "key_ref": keys.ref(p.id)}


def editable(row: dict) -> bool:
    known = preset(str(row.get("id")))
    return row.get("kind") == "custom" or bool(known and known.local)


def loopback(base: str) -> bool:
    host = urllib.parse.urlparse(base).hostname or ""
    return host in ("127.0.0.1", "localhost", "::1")


def normalised(raw: object) -> dict:
    data = raw if isinstance(raw, dict) else {}
    seen: list[str] = []
    out: list[dict] = []
    for p in data.get("list") or []:
        if not isinstance(p, dict):
            continue
        pid = str(p.get("id") or "")
        known = preset(pid)
        if not PLAIN_ID.match(pid) or pid in seen or (p.get("kind") != "custom" and not known):
            continue
        seen.append(pid)
        row = {"id": pid, "kind": "custom", "name": str(p.get("name") or "").strip()[:80], "base_url": str(p.get("base_url") or "").strip().rstrip("/")[:2000],
               "model": str(p.get("model") or "").strip()[:200], "key_ref": keys.ref(pid)}
        if known:
            row["kind"], row["name"] = "preset", known.name
            legacy = pid == OPENCODE and row["base_url"] == OPENCODE_LEGACY
            if (not known.local and not legacy) or not row["base_url"]:
                row["base_url"] = known.base_url
        out.append(row)
    out.extend(_entry(p) for p in PRESETS if p.id not in seen)
    active = str(data.get("active") or "")
    return {"active": active if any(p["id"] == active for p in out) else PRESETS[0].id, "list": out}


def check(data: dict) -> None:
    if sum(1 for p in data["list"] if p["kind"] == "custom") > CUSTOM_MAX:
        raise SettingError(f"formdeck keeps at most {CUSTOM_MAX} providers of your own.")
    for p in data["list"]:
        base = p["base_url"]
        parts = urllib.parse.urlparse(base)
        if base and (parts.scheme not in ("http", "https") or not parts.hostname):
            raise SettingError(f"{p['name'] or 'A provider'}'s address must start with http:// or https://.")
        if p["kind"] == "custom" and not p["name"]:
            raise SettingError("A provider of your own needs a name.")


def _legacy(chat: dict) -> dict:
    def sub(name: str) -> dict:
        value = chat.get(name)
        return value if isinstance(value, dict) else {}

    def text(value) -> str:
        return value.strip() if isinstance(value, str) else ""

    rows: list[dict] = []
    anthropic = sub("anthropic")
    rows.append({"id": "anthropic", "kind": "preset", "model": text(anthropic.get("model")) or "claude-sonnet-5-5"})
    openai = sub("openai")
    base = text(openai.get("baseUrl")).rstrip("/")
    moved = ""
    if base and urllib.parse.urlparse(base).hostname not in (None, "api.openai.com"):
        rows.append({"id": "custom-1", "kind": "custom", "name": "OpenAI-compatible", "base_url": base, "model": text(openai.get("model"))})
        moved = "custom-1"
    else:
        rows.append({"id": "openai", "kind": "preset", "model": text(openai.get("model")) or "gpt-4.1"})
    ollama = sub("ollama")
    url = text(ollama.get("url")).rstrip("/")
    rows.append({"id": "ollama", "kind": "preset", "base_url": (url + "/v1") if url and not url.endswith("/v1") else url, "model": text(ollama.get("model"))})
    mode = text(chat.get("provider"))
    active = {"anthropic": "anthropic", "openai": moved or "openai", "ollama": "ollama"}.get(mode, OPENCODE)
    return {"data": {"active": active, "list": rows}, "moved": moved}


def stored() -> dict:
    with _lock:
        settings = config.read_settings()
        raw = settings.get("providers")
        if isinstance(raw, dict):
            return normalised(raw)
        chat = settings.get("chat") if isinstance(settings.get("chat"), dict) else {}
        found = _legacy(chat)
        data = normalised(found["data"])
        if found["moved"]:
            try:
                old = keys.get("openai")
                if old and not keys.has(found["moved"]):
                    keys.put(found["moved"], old)
                if old:
                    keys.put("openai", "")
            except keys.KeyStoreError:
                pass
        patch: dict = {"providers": data}
        if chat.get("provider") in LEGACY_MODES:
            patch["chat"] = {**chat, "provider": "provider"}
        config.write_settings(patch)
        return data


def save(incoming: dict) -> dict:
    with _lock:
        current = stored()
        merged = {"active": incoming.get("active", current["active"]), "list": incoming.get("list", current["list"])}
        data = normalised(merged)
        check(data)
        kept = {p["id"] for p in data["list"]}
        for gone in [p["id"] for p in current["list"] if p["id"] not in kept]:
            try:
                keys.put(gone, "")
            except keys.KeyStoreError:
                pass
        config.write_settings({"providers": data})
        return data


def find(data: dict, pid: str | None = None) -> dict | None:
    want = pid or data.get("active")
    return next((p for p in data["list"] if p["id"] == want), None)


def key_views(data: dict) -> dict:
    out = {}
    for p in data["list"]:
        try:
            out[p["id"]] = keys.has(p["id"])
        except keys.KeyStoreError:
            out[p["id"]] = False
    return out


def key_ends(data: dict) -> dict:
    ends = {}
    for p in data["list"]:
        try:
            ends[p["id"]] = keys.last4(p["id"])
        except keys.KeyStoreError:
            continue
    return {pid: end for pid, end in ends.items() if end}


def needs_key(row: dict) -> bool:
    return not editable(row)


def ready(row: dict | None) -> str:
    if row is None:
        return "Choose a provider in the chat panel settings."
    if needs_key(row) and not keys.has(row["id"]):
        return f"Add your {row['name']} key in the chat panel settings."
    if not row.get("model"):
        return "Pick a model in the chat panel settings."
    return ""


def label(row: dict | None) -> str:
    if row is None:
        return "Provider"
    return row["name"] + (f" · {row['model']}" if row.get("model") else "")


def models_url(row: dict) -> str:
    if row["id"] == OPENCODE and row["base_url"] != OPENCODE_LEGACY:
        return OPENCODE_MODELS
    return row["base_url"] + "/models"


def says_messages(entry: dict) -> bool:
    api = entry.get("api")
    if entry.get("recommended_api") == "messages" or (isinstance(api, dict) and "messages" in api):
        return True
    return any("anthropic" in str(entry.get(k) or "").lower() for k in ("owned_by", "provider", "type", "format"))


def remember_models(row: dict, entries: list[dict]) -> list[str]:
    listed = {}
    for m in entries:
        if isinstance(m, dict):
            mid = str(m.get("id") or m.get("name") or "").removeprefix("models/")
            if mid:
                listed[mid] = {"id": mid, "messages": row["id"] == "anthropic" or says_messages(m)}
    _models[row["base_url"]] = sorted(listed.values(), key=lambda m: m["id"])
    return [m["id"] for m in _models[row["base_url"]]]


def wire(row: dict, model: str) -> str:
    if row["id"] == "anthropic":
        return "messages"
    if row["id"] == "ollama":
        return "ollama"
    if row["id"] != OPENCODE:
        return "chat-completions"
    if model.startswith("gpt-"):
        return "responses"
    listed = _models.get(row["base_url"]) or []
    return "messages" if any(m["id"] == model and m["messages"] for m in listed) else "chat-completions"


def messages_url(row: dict) -> str:
    if row["id"] == OPENCODE and row["base_url"] != OPENCODE_LEGACY:
        return OPENCODE_MESSAGES
    return row["base_url"] + "/messages"


def key_for(row: dict) -> str:
    key = keys.get(row["id"])
    base = row["base_url"]
    if key and not base.startswith("https://") and not loopback(base):
        raise SettingError(f"formdeck sends {row['name']}'s key only over https or to this computer; change the address to https://.")
    return key


def image_row(data: dict | None = None) -> dict:
    data = data or stored()
    active = find(data)
    if active and active["kind"] == "custom":
        return active
    return find(data, "openai") or _entry(preset("openai"))
