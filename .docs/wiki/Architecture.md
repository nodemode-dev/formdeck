# Architecture

formdeck has one owner of deck state, the engine, and several surfaces that send it changes: the window, agents over MCP, the headless CLI and extensions. The desktop and Android apps are thin shells that start the engine and show the same window.

```
window (frontend/, TypeScript)  ──WebSocket /api/live──┐
agents (MCP, HTTP /mcp or stdio) ──────────────────────┼──> engine (backend/app, FastAPI) ──> ~/formdeck
headless CLI (setup/build_deck)  ──────────────────────┘          STORE.step: ops, inverse, revision, broadcast, autosave
desktop shell (src-tauri/) starts the frozen engine sidecar; Android shell (android/) starts it under Chaquopy
```

## Top-level folders

| Path | What lives there |
| --- | --- |
| `backend/app/` | The engine: `main.py` (the FastAPI app and its routers), `core/` (config, ids, the window key and agent key guards, the sealed key store), `routers/` (HTTP, WebSocket and MCP endpoints), `services/` (store, ops, compiler, intake, templates, pptx, odp, chat, agents) |
| `backend/formdeck_engine.py` | The entry the desktop freeze runs; `--selfcheck` is run by CI |
| `backend/formdeck_android.py` | The entry Chaquopy runs on Android |
| `backend/tests/` | The engine's pytest suites |
| `frontend/src/` | The window: `engine/` (model, ops, `DeckDoc`), `render/`, `editor/`, `present/`, `automation/`, `live/`, `dock/`, `extensions/`, `io/`, `i18n/`, `ui/`, `styles/` |
| `frontend/tests/window/` | The Playwright window smoke test |
| `src-tauri/` | The Tauri 2 desktop shell ([[Desktop-Shell]]) |
| `android/` | The Kotlin Android shell ([[Android]]) |
| `setup/` | Install, boot, build, freeze, MCP stdio bridge, agent setup, notices and i18n tools |
| `agents/manifest.json` | The family agent manifest: MCP tools, skills, dock tabs, extension API |
| `.claude/skills/` | `formdeck-harness` (building decks) and `formdeck-skillset` (developing formdeck), mirrored to `.agents/skills/` |
| `relay/` | The optional sharing relay ([[Sharing-and-Relay]]) |
| `addins/` | formdeck's own add-ins and their index ([[Extensions-and-Add-ins]]) |
| `docs/` | `MANUAL.md`, `FORMAT.md`, `PARITY.md`, `EXTENSIONS.md`, `ADDINS.md`, `AGENT_FOCUS.md` |
| `demo/`, `demos/` | Offline browser demos of the renderer, the show and the deck builder |

## The engine is authoritative

Every deck lives in the engine (`backend/app/services/store.py STORE`). Every change is a step: a list of JSON ops (`set`, `ins`, `del`, `move`, with `{id}` path steps so paths survive reordering; see [FORMAT.md, Ops](https://github.com/nodemode-dev/formdeck/blob/main/docs/FORMAT.md#ops)). `STORE.step` applies the ops, records their inverse, raises the deck's revision, broadcasts the step and schedules an autosave of `Decks/<id>/deck.json`. Undo applies the inverse; steps from one agent turn share a `turn` id, so Undo Agent Turn reverts them together. Continuous typing in one text box, or one drag, coalesces into a single step.

## The live channel

Windows and agents talk to the engine over the WebSocket `/api/live`: `sub` returns a snapshot, `step` sends ops, `ops` broadcasts every applied step to every subscriber, `reject` answers a step that failed, `presence` shows where others are, and `tool` and `toolResult` carry window tools. The window's `DeckDoc` (`frontend/src/engine/doc.ts`) applies its own step at once and keeps it pending; a foreign step that arrives first is applied after rolling back the pending ones, which are then re-applied. A rejected step brings a fresh snapshot.

## The renderer

A slide is DOM laid out in points (`frontend/src/render/slide.ts SlideView`, 1px = 1pt at scale 1) and scaled by one transform. Shapes are inline SVG from the Office presets, text is HTML so the browser breaks lines, charts are SVG (`render/chart.ts`), and autofit writes one scale per text box. `view.update(touched)` patches only the elements a step names, so an agent's edits never rebuild a slide. The same view serves the editor, thumbnails, the show and print.

## Raster export

`render/raster.ts` renders a slide offscreen and reads it back as a display list (backgrounds, SVG geometry, pictures with crop and filters, text line by line), then paints a canvas. Each text line also becomes a text item, which `routers/exports.py compose` writes as the PDF's invisible searchable layer. Contact sheets for agents come from the same path.

## MCP

`backend/app/routers/mcp.py` serves 34 tools over streamable HTTP at `/mcp`; `setup/mcp_stdio.py` bridges stdio clients to it and starts the engine when needed. Most tools run in the engine (ingest, compile, edit, export, PDF). Tools that need the real DOM (`render_slides`, `measure` for `lint_deck`, `export_raster`, `focus`, `consent`) are sent to the open window as `tool` messages and answered by `frontend/src/automation/agent-bridge.ts AgentBridge`. Agent edits go through `STORE.step` like any other, attributed to the agent and its turn.

## From material to slides

`services/intake` reads files into an intake with a digest; `services/autodraft.py` drafts a markdown slide script; `services/compiler` compiles the script or a JSON spec into slides on the template's semantic layouts. See [[Intake-and-Compiler]].

## How one action flows

1. The person drags a shape, or an agent calls `edit_elements`. Either way the change becomes a list of ops.
2. The window sends a `step` over `/api/live`; an agent's tool call reaches `routers/mcp.py`, which first asks for consent in the window when the agent has none, then calls the same `STORE.step`.
3. `STORE.step` applies the ops to the deck, records the inverse for undo, raises the revision, broadcasts an `ops` message to every subscriber and schedules an autosave of `Decks/<id>/deck.json` 0.8 seconds later.
4. Each window's `DeckDoc` applies the ops and the renderer patches only the elements the step touched.

## The two keys

The engine listens on 127.0.0.1; only when network sharing is turned on does a second server answer share links on port 8298 of every address ([[Sharing-and-Relay]]). `core/window_key.py` refuses writes that do not carry the window key, which the engine hands only to the window it opened. `core/agent_key.py` writes a per-boot `mcp-agent.key` into the data folder; `setup/mcp_stdio.py` reads it and sends it as a bearer token, which is why agents connect through `./formdeck mcp` or the configs `./formdeck agents install` writes.

## Related

[[Engine-and-Live-Channel]] · [[Renderer-and-Export]] · [[Agents-and-MCP]] · [[Desktop-Shell]] · [[Android]]
