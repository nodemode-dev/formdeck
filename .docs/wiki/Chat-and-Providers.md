# Chat and Providers

The chat panel in the agent dock lets a person talk to an assistant that can read and edit the open deck. The assistant is one of three: the connected agent (an outside agent that reads the chat through the MCP tools `chat_inbox` and `chat_reply`), the person's own Claude Code sign-in run by formdeck with formdeck's tools only, or a language model provider called by the engine with formdeck's tools. Every edit the assistant makes is an agent turn: it follows the consent switch, shows in Activity, and Undo Agent Turn takes it back.

## Layout

| Path | What lives there |
| --- | --- |
| `frontend/src/ui/chat-panel.ts` | The panel: modes, provider settings (`buildSettings`, `saveProviders`, `saveKey`, `fillModels`), the conversation view |
| `frontend/src/dock/chat.ts` | The family dock's chat tab |
| `backend/app/routers/chat.py` | `/api/chat`: config, providers, key, test, Claude Code sessions, send, stop, the event stream per conversation |
| `backend/app/services/providers.py` | `PRESETS`, the stored provider list, endpoint choice per model, legacy settings moved into the list |
| `backend/app/services/chat/engine.py` | The client for each provider kind and the tool loop |
| `backend/app/services/chat/tools.py` | `model_tools` and `run`: the MCP tool table of `routers/mcp.py` offered to provider models and run as their agent |
| `backend/app/services/chat/keys.py` | Provider keys through the family key store |
| `backend/app/core/form_secrets.py` | The family key store: the system keychain through `keyring`, otherwise an AES-GCM sealed file whose key lives apart from it; on Android a key wrapped by the Android Keystore |
| `backend/app/services/chat/ideas.py`, `translate.py`, `convo.py` | Crafter Ideas requests, live subtitle translation for the show (used by `routers/captions.py`), stored conversations |
| `backend/app/services/claude_code.py` | Running the person's Claude Code for the chat and for dock tabs |

## How it works

The providers are OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio and providers of one's own (name, address, key, model). Test connection lists the provider's models. For OpenCode the engine sends `gpt-` models to the Responses endpoint, models the list marks Anthropic-compatible to Messages, and the rest to Chat Completions. A reply streams to the window over `/api/chat/{cid}/events`.

Keys are written once and never shown again. They are sent only to their own provider, over https or to this computer. Conversations are kept per deck in `Chat/<deck id>.json` in the data folder, not in the deck file.

## The contract

1. Keys go through `services/chat/keys.py` and `form_secrets.py` only; never write a key to `settings.json` or a log.
2. A new provider is a row in `PRESETS` with its endpoint kind, plus a translation of its label in every language.
3. Provider tool calls change the deck through the same tools and `STORE.step` as MCP, attributed to the assistant.
4. If the sealed store cannot be opened, the engine reports why and does not make a new key in its place.

## Gotchas

- Models without tool support can chat but not edit.
- Plain-text keys saved by versions before v0.51.0 are sealed at the first start and the plain file is removed.
- On Android the key store's key is wrapped by the Android Keystore (`SecretKey.kt`); see [[Android]].

## Related

[[Agents-and-MCP]] · [[Architecture]]
