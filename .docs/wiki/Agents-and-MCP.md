# Agents and MCP

formdeck's engine is an MCP server with 34 tools, served over streamable HTTP at `http://127.0.0.1:8197/mcp` and over stdio by `./formdeck run mcp` (in an installed app, `formdeck-engine run mcp`; `run mcp --check` prints one line with the version and the number of tools). An agent works on the same deck you see: its edits arrive in the open window as they happen, and each one goes through the same `STORE.step` as the person's own edits ([[Engine-and-Live-Channel]]).

## Layout

| Path | What lives there |
| --- | --- |
| `backend/app/routers/mcp.py` | The MCP server: tool table, `call_tool`, consent, agent turns (`TURN_GAP` 90 seconds), the `formdeck://guide` and `formdeck://templates` resources and the `build-deck` prompt |
| `setup/mcp_stdio.py` | The stdio bridge: reads the agent key from the data folder, starts the engine when it is not running (unless `FORMDECK_MCP_AUTOSTART=0`), forwards each message to `/mcp`; `--headers` prints the bearer header for Claude Code's `headersHelper` |
| `backend/app/core/agent_key.py` | The per-boot `mcp-agent.key` in the data folder; `/mcp` without it is refused |
| `backend/app/services/bridge.py` | Tools that need the real DOM are sent to an open window as `tool` messages |
| `frontend/src/automation/agent-bridge.ts` | The window side of those tools (`render_slides`, measuring for `lint_deck`, raster export, focus, consent) |
| `frontend/src/automation/catalogue.ts`, `setup/catalogue.py` | The editor's command catalogue behind `list_commands`, `run_command` and `./formdeck cli` |
| `frontend/src/dock/`, `frontend/src/dock-adapter.ts` | The family agent dock (its own `CONTRACT.md` and `MANIFEST.json`) |
| `backend/app/services/agent_programs.py`, `agent_lookup.py`, `agent_extra.py`, `claude_code.py`, `terminal.py` | Finding, installing and starting the agent programs in dock tabs |
| `setup/agents.py` | `./formdeck agents install` and `agents sync` |
| `agents/manifest.json` | The family agent manifest, regenerated and checked by `agents sync` |
| `.claude/skills/formdeck-harness/`, `.claude/skills/formdeck-skillset/` | The two skills, mirrored to `.agents/skills/` |

## Transports and the agent key

The engine writes a fresh `mcp-agent.key` into the data folder at every start, and `core/window_key.py` refuses `/mcp` without it as a bearer token. A bare `http://127.0.0.1:8197/mcp` entry with no key therefore gets "formdeck's MCP server needs its agent key". Connect through the stdio bridge, or through the HTTP entry with the `headersHelper` that `./formdeck agents install` writes.

## Setup

| Client | How |
| --- | --- |
| All at once | `./formdeck agents install` (with `--dry-run` to preview) writes `.mcp.json` (read by Claude Code and Grok Build), `.codex/config.toml` and `.cursor/mcp.json` in the formdeck folder and in the folder you ran it from, adds formdeck to Antigravity's `~/.gemini/config/mcp_config.json`, and copies the skills into `~/.claude/skills`, `~/.agents/skills` and the repository's `.agents/skills` |
| Claude Code | `.mcp.json`: an HTTP entry `formdeck` with `headersHelper` running `setup/mcp_stdio.py --headers`, and a stdio entry `formdeck-stdio`; or run `./formdeck claude` |
| Codex | `[mcp_servers.formdeck]` in `.codex/config.toml`, a stdio command running `setup/mcp_stdio.py` |
| Cursor | `.cursor/mcp.json`, a stdio command running `setup/mcp_stdio.py` |
| Antigravity | `~/.gemini/config/mcp_config.json`, the same stdio command |
| Grok Build | reads the same `.mcp.json` as Claude Code; a Grok Build dock tab gets its own entry, removed when the tab closes |
| OpenCode | a dock tab writes its own `opencode.json` that connects to formdeck's tools |
| Claude Desktop | `{"mcpServers": {"formdeck": {"command": "/path/to/formdeck/formdeck", "args": ["mcp"]}}}` |

These files are already in the repository (`.mcp.json`, `.codex/config.toml`, `.cursor/mcp.json`) with portable paths. The Agents dialog in the app shows the snippets with Copy buttons and copies a starter prompt.

## The agent dock

The dock (View > Agent Dock, Mod+` or Mod+J) holds Chat, terminal tabs, Claude Code, Codex, OpenCode, Cursor, Antigravity, Grok Build and Ollama. A program that is missing gets an Install button that runs the maker's own installer in a dock tab with the command shown. It opens on Claude Code the first time, or on a shell with the install command when Claude Code is missing, and then remembers the tab the person picks. It docks right or bottom. Claude Code started inside formdeck is not asked for consent, because the person started it there. On Android the dock has a Termux tab instead of terminal tabs ([[Android]]).

## The loop

1. `get_context`, then `list_templates` if no template was chosen.
2. `ingest` the person's files (absolute paths), `get_source` only for what the digest leaves out.
3. `draft_spec` for a first slide script, rewrite it into the story, then `build_deck`.
4. `render_slides` (contact sheets drawn by the window) and `lint_deck` (overflow, overlap, contrast, alt text, measured in the real DOM); fix with `update_slide`, `set_text` or `edit_elements`.
5. Leave slides in Review; never approve them for the person.

The other tools: `add_slides`, `get_deck`, `apply_ops`, `slides`, `animate`, `apply_template`, `set_theme`, `masters`, `add_media`, `remove_background`, `export_deck`, `open_file`, `comments`, `handoff`, `review`, `undo`, `chat_inbox`, `chat_reply`, `layout_ideas_reply`, `list_commands`, `run_command`, `extensions_list` and `extension_command`. `agents/manifest.json` lists which are read only and which are approval gated. `remove_background` cuts a picture out with the local U2-Net model, which downloads once (176 MB); ask the person before passing `install: true`. It is not available to agents on Android, where only the window's Remove Background works.

## Where the agent works, and Follow agent

The agent dock opens on Claude Code, or on a shell with the install command when Claude Code is missing, and remembers the tab the person picks. With the status bar's **Follow agent** switch on (Alt+Shift+F, off by default), the window goes to the slide the agent is editing: it selects the slide in Normal view and highlights and scrolls to it in Slide Sorter. Agents should therefore edit slide by slide in reading order and name slide numbers in the handoff note. The live message the engine sends is described in [AGENT_FOCUS.md](https://github.com/nodemode-dev/formdeck/blob/main/docs/AGENT_FOCUS.md).

## Consent and undo

Agents can always read. The first change an outside agent tries asks the person in the window: "Allow Claude Code to edit your decks?" (the title names the agent), with Allow and Not now. The choices are Ask (the switch is off, the default: the next edit asks), Allowed (the switch is on: no more questions) and Not now (nothing changes, and that agent's edits are refused for two minutes before the next one asks again). Turning the switch off goes back to Ask, not to a block. Only the window can change the choice, and the app's own command line (`./formdeck cli`) counts as an outside agent that follows it. The switch lives in Preferences, the Agents dialog and the Agent tab. A turn is every change an agent makes within 90 seconds of the one before; Edit > Undo Agent Turn takes the whole turn back in one step, and the agent's own `undo` tool does the same.

## Skills

`formdeck-harness` (building decks: director, intake reader, story architect, slide-script author, template curator, visual QA, review handoff, layout ideas) and `formdeck-skillset` (developing formdeck). The MCP resource `formdeck://guide` is the short version, and the server offers a `build-deck` prompt.

## Without the window

`./formdeck build-deck notes.md q3.pdf shots/ --template aurora --brief "investor update" --out update.pptx`. Options are in the [manual](https://github.com/nodemode-dev/formdeck/blob/main/docs/MANUAL.md#the-headless-cli).

## The contract

1. A new tool goes into the `TOOLS` table in `backend/app/routers/mcp.py`. `./formdeck agents sync` reads that table and the consent gate to rewrite `agents/manifest.json` (tools, `read_only`, `approval_gated`); `backend/tests/test_agent_manifest.py`, run in CI, fails when the committed manifest is not what sync would write.
2. Every change a tool makes goes through `STORE.step` with the agent's name and turn, so Undo Agent Turn and the Activity list see it. No tool writes `deck.json` itself.
3. A tool that changes a deck asks for consent through `_consent` before its first change; never add a path around it.
4. A tool that needs the DOM goes to the window through the bridge and must work with the window closed by failing with a plain sentence, not by hanging.
5. Paths an agent passes are checked by `services/agent_paths.py`; keep file reads and writes behind it.

## Gotchas

- The engine must be running for the HTTP entry; only the stdio bridge starts it.
- A changed tool list needs `./formdeck agents sync` or the manifest check fails.
- Requests that change a deck go to one window only and are never retried on another, so a closed window answers "The window closed before it answered."

## Related

[[Architecture]] · [[Chat-and-Providers]] · [[Extensions-and-Add-ins]]
