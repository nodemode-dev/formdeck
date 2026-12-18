# Manual: Agents and Chat

FormDeck lets an AI agent build and edit your deck while you watch, and keeps you in charge of every change. Part of the [[User-Manual]]. The technical side is on [[Agents-and-MCP]].

## Which agents

Claude Code, Codex, OpenCode, Cursor, Antigravity, Grok Build and Claude Desktop connect to FormDeck's tools. Ollama runs a local model in a dock tab. In the chat panel, any language model provider can answer too.

## Connecting an agent

Start FormDeck first. Then either:

- **In the app**: open the agent dock (View > Agent Dock, Mod+` or Mod+J, or the agent button beside the gear) and pick Claude Code or another agent. If one is missing, its **Install** button runs the maker's own installer in a dock tab (also View > Install Agent Program). Agents started from the dock are trusted and never asked.
- **From a terminal** (from a source checkout): `./formdeck agents install` sets up Claude Code, Codex, Cursor, Antigravity and Grok Build for your account, and `./formdeck claude` starts Claude Code with FormDeck's tools.
- **Claude Desktop**: add `{"mcpServers": {"formdeck": {"command": "/path/to/formdeck/formdeck", "args": ["mcp"]}}}` to its settings.

The Agents dialog (Review > Agents and MCP, or Home) shows the setup with Copy buttons and copies a starter prompt.

## Asking for a deck

Ask in plain words, for example: "Use formdeck. Build an investor update from ./notes.md, ./q3.pdf and the pictures in ./shots, in the Aurora template, 12 slides." The agent reads the files, drafts, builds the deck in the window, checks its slides for overflow, overlap and contrast, fixes what it finds and leaves each slide in Review. Its notes to you appear in the Agent tab under Agent handoff: Working, Ready for you to look at, or a Question for you.

## Consent

Agents can always read. The first time an outside agent tries to change something, FormDeck asks in the window: **Allow Claude Code to edit your decks?** (with the agent's name), **Allow** or **Not now**.

- **Ask** (the switch off): the next edit asks. This is the default.
- **Allowed** (the switch on): agents edit without asking until you turn it off.
- **Not now**: nothing changes, and that agent's edits are refused for two minutes.

The switch is **Let agents read and edit decks** in the Agents dialog, also in Preferences > Plugins and the Agent tab. Only the window can change it; an agent cannot give itself access. With no FormDeck window open, outside agents cannot edit.

## Undoing an agent

**Edit > Undo Agent Turn** takes back everything the agent did in its last turn (every change within 90 seconds of the one before) in one step. For a big request, File > Save Version first.

## Follow agent

**Follow agent** in the status bar (also View > Follow Agent, Alt+Shift+F) takes the window to the slide the agent is working on. It never moves you while you type, drag or have a dialog open; it waits until you pause. Off by default.

## The chat

The chat in the agent dock answers through one of:

- **Connected agent** (no key): ask your connected agent to check the FormDeck chat.
- **Language model provider**: OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio, or Add your own... (name, address, key, model). **Test connection** lists the models. Keys are kept in the system keychain, or in an encrypted file only you can read, and are sent only to their own provider.
- **Claude Code (your sign-in)**: your own Claude Code with FormDeck's tools; **Continue in the terminal** opens the same conversation in a dock tab.

Enter sends, Shift+Enter starts a new line, Stop cancels, the bin clears the conversation. Models without tool support can chat but not edit. Every edit the chat makes is an agent turn you can undo.

## On Android

Terminal tabs and desktop agent programs are not available. The dock's **Termux** tab starts Claude Code, Codex, OpenCode and Grok Build in Termux when Termux has them, or shows the two setup steps. Every provider works in the chat. See [[Manual-Android-and-Touch]].

## Related

[[Agents-and-MCP]] · [[Chat-and-Providers]] · [[Manual-Review-and-Sharing]]
