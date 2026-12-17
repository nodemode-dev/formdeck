# User Manual

This is the FormDeck user manual for v0.51.0: how to make, edit, present and share a deck, area by area, with the labels exactly as the app shows them. It follows the longer manual in the repository, `docs/MANUAL.md` (also Help > formdeck Help, F1), and brings it up to date with v0.50.0 and v0.51.0 (the family themes, the interface size, the title bar, language model providers, OpenCode, Ollama and Grok Build in the dock, and FormDeck for Android).

In this manual **Mod** is Cmd on macOS and Ctrl on Windows and Linux, and **Alt** is Option on macOS.

## The window at a glance

| Part | Where | What it does |
| --- | --- | --- |
| Title bar | top | The menus (File, Edit, View, Insert, Format, Slide, Arrange, Review, Present, Help), the deck title, undo and redo, panel toggles, Agents, Comment, Export, Present, the agent button and the gear (Preferences). On Linux and Windows FormDeck draws it, with minimise, maximise and close; on macOS the menus are in the system menu bar |
| Deck tabs | under the title bar | One tab per open deck; the plus starts another |
| Ribbon | under the tabs | File, Home, Insert, Design, Transitions, Animations, Slide Show, Review and View, plus tabs for what you select |
| Slides panel | left | Thumbnails, sections, badges for hidden slides, comments and review status |
| Slide and notes | middle | The slide you edit, with the speaker notes under it |
| Properties panel | right | Format, Slide, Design, Animate, Review and Agent tabs |
| Status bar | bottom | Quick Access Toolbar, slide number, save state, agent activity, Follow agent, Notes, the view switcher and zoom |
| Agent dock | right or bottom | Chat, terminal tabs and agent programs (View > Agent Dock, Mod+` or Mod+J) |

## The manual pages

| Page | What it covers |
| --- | --- |
| [[Manual-Home-and-Decks]] | Home, starting from your material, deck tabs and windows, saving, versions, the data folder |
| [[Manual-Editing]] | Slides, text, shapes, pictures, tables, charts, diagrams, video and audio, arranging, the properties panel |
| [[Manual-Templates-and-Design]] | Templates, Crafter Ideas, backgrounds, colours, slide size, the Slide Master |
| [[Manual-Presenting]] | The slide show, Presenter View, auto-advance, rehearsing, recording, subtitles, custom shows |
| [[Manual-Review-and-Sharing]] | Comments, review status, Check Deck, Activity, Compare, collaborators, sharing on the network and through a relay |
| [[Manual-Import-Export-and-Print]] | Opening PowerPoint, OpenDocument and PDF, every export, printing, the headless command line |
| [[Manual-Agents-and-Chat]] | Connecting agents, consent, Undo Agent Turn, Follow agent, the agent dock, the chat and its providers |
| [[Manual-Macros-Add-ins-and-Extensions]] | Macros, add-ins and Form extensions |
| [[Manual-Keyboard-Shortcuts]] | Every default shortcut, changing them, key tips |
| [[Manual-Preferences]] | Every Preferences section, themes, language and interface size |
| [[Manual-Android-and-Touch]] | FormDeck for Android, tablets, touch screens and small windows |

## Common tasks

**Make a deck from your notes.** On Home choose Choose files, drop your notes, PDFs, spreadsheets and pictures, write what the deck should do, pick a template and press Draft the deck (Mod+Enter). See [[Manual-Home-and-Decks]].

**Change the whole look.** Slide > Change Template (or the Design tab), pick a template, double-click it. One Undo takes it back. See [[Manual-Templates-and-Design]].

**Present with notes.** Present > Presenter View (Alt+F5). The audience sees the slides; you see the next slide, notes and timer. See [[Manual-Presenting]].

**Send it as PowerPoint.** File > Export > PowerPoint, choose whether to embed fonts, then Export. See [[Manual-Import-Export-and-Print]].

**Let an agent build it.** Connect Claude Code (or another agent) once, then ask in plain words; the slides arrive in the window and stay in Review for you. See [[Manual-Agents-and-Chat]].

**Undo anything.** Edit > Undo (Mod+Z) steps back one change; Edit > Undo Agent Turn takes back everything an agent did in its last turn.

## When something goes wrong

The app's own answers are in [[Troubleshooting]]; the short list is in `docs/MANUAL.md` under When something goes wrong.
