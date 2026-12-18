# Engine and Live Channel

The engine is the FastAPI service in `backend/app/` that owns every open deck. Nothing else writes a deck: the window, agents, the command line and extensions all send ops, and the engine applies them, keeps undo history, broadcasts the change and saves the file. This is the engine-authoritative pattern the whole app follows; the window keeps a copy only to draw it.

## Layout

| Path | What lives there |
| --- | --- |
| `backend/app/main.py` | The app: lifespan (data folder, agent key, discovery file `engine.json`), the window key middleware, every router, and the built window served from `frontend/dist` when present |
| `backend/app/core/config.py` | Ports (engine 8197, Vite 5197), size caps, `FORMDECK_*` settings (with `FORMSLD_*` read as fallbacks) and the data folder paths |
| `backend/app/services/store.py` | `STORE`: sessions per deck, `step`, `undo`, `redo`, coalescing, history (400 steps), autosave, activity, trash and named versions |
| `backend/app/services/ops.py` | `apply` and `apply_all` for the four op kinds (`set`, `ins`, `del`, `move`) with `{id}` path steps |
| `backend/app/services/model.py` | `new_deck`, `normalize`, theme and colour helpers, element walks |
| `backend/app/services/package.py` | `.fdec` `pack` and `unpack` |
| `backend/app/routers/live.py` | The `/api/live` WebSocket: `sub`, `step`, `undo`, `presence`, `show`, `question`, `toolResult` and the share roles |
| `backend/app/routers/decks.py` | Deck HTTP routes: library, create, open, download |
| `frontend/src/engine/doc.ts` | `DeckDoc`, the window's optimistic copy of a deck |
| `frontend/src/engine/ops.ts`, `model.ts`, `resolve.ts` | The same op kinds and model types in TypeScript |
| `frontend/src/live/socket.ts` | `LiveClient`, the WebSocket with reconnect |
| `docs/FORMAT.md` | The deck contract: `deck.json`, `.fdec`, ops, templates, slide script |

## How it works

1. A client subscribes with `sub` and receives a snapshot with the deck's revision.
2. A change is a `step`: a list of ops with a label, an origin, and for agents a `turn` id. `STORE.step` takes the deck's lock, applies the ops, records their inverse, raises `rev`, appends the step to the undo list (400 at most), broadcasts `{"t": "ops", ...}` to every subscriber and schedules a save of `Decks/<id>/deck.json` 0.8 seconds later.
3. Steps with the same `coalesce` key within 1.5 seconds merge, so typing in one box or one drag is one undo step.
4. Undo applies the stored inverse as a new step. With scope `turn`, every step of the agent's last turn is undone together (Undo Agent Turn).
5. In the window, `DeckDoc` applies its own step at once and keeps it pending. A foreign step that arrives first is applied after rolling back the pending ones, which are then re-applied; a `reject` brings a fresh snapshot.

The renderer patches only the elements a step names ([[Renderer-and-Export]]), so remote edits never rebuild a slide.

## The contract

1. Every change is ops through `STORE.step`. No router, tool or service writes `deck.json` or mutates a session's deck directly, because that skips undo, broadcast and autosave.
2. Paths address list items by `{id}`, not by index, so concurrent reorders do not retarget an op.
3. A new op kind must be added to both `backend/app/services/ops.py` and `frontend/src/engine/ops.ts`, with its inverse, and to `docs/FORMAT.md`.
4. A step that fails leaves the deck, revision and history unchanged; the window gets `reject`.
5. Deck size is capped (`MAX_DECK_BYTES`, 64 MB of JSON); media lives in `Media/` by content hash, never inline.

## Gotchas

- The engine is the only writer of the data folder. The desktop app's frozen engine (`backend/formdeck_engine.py`) claims the folder with `engine.lock` through `backend/app/core/startup.py`, so two desktop engines do not share it.
- Share links connect over the same channel with a role (view, comment, edit); `live.py` refuses steps the role does not allow.
- A deck closes when its last subscriber leaves (`close_if_idle`) only after its pending save.

## Related

[[Architecture]] · [[Agents-and-MCP]] · [[Sharing-and-Relay]]
