# Agent focus: which slide the agent is working on

formdeck's engine tells the window which deck and slide an agent is working on, so the window's Follow agent toggle can go to that slide as the agent moves. This page is the contract between the engine and the window. It adds one live message and one read route; nothing in the deck format changes.

## The message

Sent on the live socket the window already uses for edits (`/api/live`):

```json
{ "t": "agent.focus", "deck": "d_4x4ofl2o", "slide": "s3", "index": 2, "tool": "update_slide", "agent": "Claude Code", "at": 1796237822794 }
```

| Field | Meaning |
| --- | --- |
| `t` | Always `agent.focus`. |
| `deck` | The deck id. |
| `slide` | The slide id the agent worked on. Never null: an edit that touches no slide (`set_theme`, `apply_template`) sends nothing, and one that touches several slides (`handoff`, which sets review on every slide, or a layout change of several slides) sends the first of them. |
| `index` | The slide's position, counted from 0, when the message was sent. |
| `tool` | The MCP tool name (`build_deck`, `update_slide`, `set_text`, `edit_elements`, `slides`, `render_slides`, `lint_deck` and the rest). `steps` for an agent edit through `POST /api/decks/{id}/steps`, `live` for an agent client's step on the live socket. |
| `agent` | The agent's display name, as the activity log shows it. |
| `at` | When the agent worked on the slide, in milliseconds since 1970 (UTC). |

## When it is sent

- Every agent edit that touches a slide: the MCP tools that change slides, the in-app chat agent (it calls the same tools), `POST /api/decks/{id}/steps` with `origin: "agent"`, a step on the live socket from a client whose `hello` kind is not `window`, and an agent's undo.
- The slide is the first slide the edit touches that still exists. A move sends the moved slide at its new place. A delete sends the slide that took the deleted one's place, or the new last slide.
- `build_deck` and `open_file` send the new deck's first slide (the build is not incremental).
- A tool that only reads sends nothing, unless it targets exactly one slide: `render_slides` or `lint_deck` of one slide, `get_deck` or `animate` list on one slide.
- A tool that targets exactly one slide but made no change (an update with nothing to change) still sends that slide.
- `run_command` and `extension_command` run in the window, which already knows where it is, so the engine sends nothing for them.
- The person's own edits in the window, and edits from share guests, never send it.

## Who gets it

Window connections subscribed to that deck (`{"t": "sub", "deck"}`). Share guests never get it. For one edit it arrives after that edit's `ops` message, so the slide is already in the window's copy of the deck.

## Bursts

Messages are coalesced per deck: at most one every 250 ms. The first message after a quiet spell goes at once; a burst ends with one message carrying the latest focus. The last message the window receives is always the current focus.

## Asking for the last focus

The engine keeps the last focus of each deck (the 200 most recent decks) while it runs.

- On `{"t": "sub", "deck"}` the engine sends the deck's last `agent.focus` right after the snapshot, so a window that opens a deck, or reconnects, can follow at once.
- `GET /api/decks/{deck_id}/agent-focus` returns `{"focus": <the message> | null}`, for a window that turns Follow agent on. It takes the window key (`X-Formdeck-Window-Key`, which the window's fetch adds to every `/api/` call) and answers 403 without it. 404 for an unknown deck.

In both, `index` is worked out again from the deck as it is now, and nothing is sent (or `focus` is null) when that slide has been deleted since.

## What the window does with it

Follow agent is off by default. When it is on, the window goes to the slide in normal view, and highlights and scrolls to it in slide sorter view, without taking focus from text the person is typing. When it is off, the window ignores the message.
