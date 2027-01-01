# Changelog

Versions follow `v*.*.*` with dots. Dates are UTC. Earlier versions are described in their release commits (`git log --grep "chore(release)"`); this file starts at 0.49.0.

## 0.53.0 · 2027-01-01

Presenter View keeps your notes off the projector, also when the projector mirrors your screen or is a computer of its own.

### New

- Present > Show on Another Computer: for a projector, TV or room computer with its own web browser on the same network. Type the short address it gives into that browser; it shows only the slides, full screen, and your notes stay on your computer.
- Presenter View follows the projector: when it drops out your notes stay on your screen and a line by the timer says so, and the slides return when it is back. A projector plugged in during practice gets the slides by itself in the desktop app.

### Improved

- With three or more displays, Swap Presenter View and Slide Show moves the slides to the next one.
- In a browser the slides fill the projector, with no title bar or address, from your first key press or click.

### Changed

- With one display, Presenter View says by the timer that an audience would see your notes. Where FormDeck cannot tell whether a projector mirrors the screen, it asks before it shows them.

### Fixed

- Presenter View on a projector that mirrors your screen showed your notes to the audience. The desktop app now pulls the two displays apart for the show and puts them back when it ends. On Linux this needs an X11 session.
- With the FormDeck window on the projector, the notes went to the projector and the slides to the laptop.
- Number keys and hints for the presenter no longer appear on the slides when a show starts, because the keyboard stays with the notes.

## 0.52.2 · 2026-12-25

A fix release for saving, sharing, the slide show and files.

### Improved

- Comments in PowerPoint files are kept when you open, save and export them.
- Save asks before it replaces a file that changed since you opened it, or drops something a PowerPoint file holds.
- Pie slices and single bars keep their own colours from PowerPoint, and OpenDocument files keep your sections.
- Opening and exporting name what is left out, such as animations in OpenDocument files.
- PowerPoint files keep shrunk text at the size you see, also from the browser and from agent exports.

### Changed

- View and comment share links no longer carry your speaker notes.
- A chart linked to a file on a network share waits until you link or refresh it.
- Opening a file that is already in your library brings that deck back.

### Fixed

- Deck files and shared edits are checked before the app uses them, and share guests no longer get your file path.
- Closing, quitting or updating right after typing no longer loses the last words, and a deck that could not be saved is reported.
- Undo Agent Turn, undo while offline and undone linked chart updates now take back the right thing.
- Share links clicked on web pages open, large decks open through a relay, and one stuck guest no longer slows you (the relay needs updating too).
- Esc puts the pen away before it ends the show, the screen stays on, handwriting keeps reaching followers, and they start on the right slide.
- Changing the template keeps your colours, order and animations, and removed objects no longer leave a click that does nothing.
- Linked CSV files with decimal commas or accents, date axes, long speaker notes and GIF export by agents work.
- Right-clicking selected text offers the system menu again, and in a browser at other interface sizes menus and the agent panel are placed correctly.
- The agent panel and terminals cope with failed answers, dropped connections, long pastes and failed installs.
- The desktop app says when its engine stops, quitting on Windows leaves the programs it opened running, and on Linux it leaves no files behind.
- On Android, opened files keep their names, are imported once, and failed saves are reported.
- Running from source on an Intel Mac installs, or says at once what is missing.

## 0.52.1 · 2026-12-23

A small fix release.

### Fixed

- Right-clicking the window no longer opens the browser's menu (Back, Refresh, Save as, Print). Text fields and the terminal keep Cut, Copy and Paste, and FormDeck's own right-click menus work as before. In the desktop app the panels of add-ins and extensions follow the same rule.
- Recording a slide show: Ctrl+R, Ctrl+Shift+R, F5, Alt+Left (Cmd+R, Cmd+Shift+R and Cmd+[ on a Mac) and a mouse's Back button no longer reload the window or go back while narration is being recorded, is paused or is not saved yet; they could, and the recording was lost. Closing the window in that time asks first, and so does Quit in the macOS menu bar.

## 0.52.0 · 2026-12-21

FormDeck has a safer start on Windows, menus work from the keyboard, the agent dock's tour shows once, and agents can reach an installed FormDeck with one command.

### New

- `formdeck-engine run mcp` starts FormDeck's tools for Claude Desktop and other MCP programs from an installed copy, with no source folder. It lists the tools while FormDeck is closed and opens FormDeck when a tool needs it. `run mcp --check` prints one line: the version and how many tools there are. From the source folder it is `./formdeck run mcp`; `mcp` alone still works.
- Menus from the keyboard: Alt with a menu's first letter opens it, holding Alt underlines the letters, and the arrows, Enter, Escape and the first letters of a row work in every menu, right-click menus included. The ribbon's own keys on Alt and F10 are as before.
- Preferences, Agents has Show agent dock tour again.
- The Preferences window can be moved by its top bar and opens where you left it. Up, Down, Home and End move through its sections.
- Home's side panel: double-click its edge to go back to the usual width, or move the edge with the arrow keys.
- The chat settings show the last four characters of a saved key, so you can tell which one it is.

### Improved

- The agent dock's tour shows the first time you open the dock and then never again by itself, also when you close the dock in the middle, restart or update. Its button says Skip.
- Opening the chat settings no longer reads your saved keys from the system keychain. A key is read when its provider is about to be used.
- In a narrow window the Preferences sections show as icons beside the window.

### Fixed

- Windows: two ways a start could hang are closed. The engine no longer asks a Windows service (WMI) that may never answer, and nothing it loads or starts can wait on the pipe to its window, which stopped FormWav on one PC. Neither was reported for FormDeck.
- Windows: the engine is installed as a folder and no longer unpacks itself at every start, which virus scanners could hold up.
- Opening Preferences again showed the first section while the list marked another one.

## 0.51.0 · 2026-12-15

FormDeck for Android, language model providers in the chat panel, OpenCode and Ollama in the agent dock, and FormDeck's own title bar on Linux and Windows.

### New

- FormDeck for Android (Android 14 or newer, arm64): the same window and engine as the desktop app, the engine running inside the app. The desktop layout on a wide screen with a mouse, touch-sized controls on tablets, the phone layout below that, and the full menu row on every size, scrolling sideways when narrow. It opens .fdec decks and .pptx, .potx and .odp presentations shared from other apps, and saves exports and files from extensions through Android's save dialog.
- Remove Background works on Android: the same model runs in the app's window, on the graphics chip where the device offers WebGPU and on the processor otherwise, and the cut-out is saved into the deck as on the desktop.
- On Android, Claude Code, Codex, OpenCode and Grok Build run in Termux from the agent dock's Termux tab, which lists the ones Termux has, each with Start, or the two steps that let FormDeck start them.
- Language model providers in the chat panel: OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio, and providers of your own with a name, address, key and model. Test connection lists the provider's models. OpenCode picks the right endpoint for each model.
- OpenCode and Ollama in the agent dock and under View, Install Agent Program. OpenCode tabs are connected to FormDeck's tools; Ollama tabs run the model chosen for Ollama in the chat panel.
- Linux and Windows: FormDeck draws its own title bar with the menus inside it, minimise, maximise or restore and close, and resizes from any edge. On Linux, Preferences, General, Title Bar uses the desktop's title bar instead, with the menus in a row under it.

### Improved

- Keys for language model providers are kept in the system keychain, or where there is none in an encrypted file readable only by you, with its key kept apart from it. They go only to their own provider, over https or to this computer.
- Grok is shown as Grok Build everywhere, including the sentences that list the agents, in every language.
- Translations for every new sentence in all 25 languages.

### Changed

- macOS: the menus are always in the system menu bar; Menus in the window is gone.
- The chat panel's Anthropic, OpenAI-compatible and Ollama choices became one Language model provider choice.

### Your settings

- Your chat settings move into the provider list by themselves: the Anthropic model, an OpenAI-compatible address (a provider of your own when it is not OpenAI's) and the Ollama address, each with its key. Keys saved in plain text by earlier versions are sealed at the first start and the plain file is removed.
- Ports are unchanged: the engine listens on 8197 and the browser window on 5197.

### Known issues

- On Android, terminal tabs and the desktop agent programs are not available, and agents cannot use the `remove_background` tool there (the window's Remove Background works); FormDeck says so where each is asked for.
- The window now carries onnxruntime-web's 29 MB WebAssembly file on every platform; the desktop never loads it.
- The Android app is built by FormCompiler and has not been tried on a device for this release.
- Translations are machine quality and have not been reviewed by native speakers.

## 0.50.0 · 2026-12-11

The Form family's suite release: Grok as a fifth agent, Install buttons for every agent, safer starts on Windows, the family's 26 themes, an interface size from 50 to 200%, and the AppImage in your applications menu.

### New

- Grok (xAI's Grok Build) is the fifth agent program beside Claude Code, Codex, Cursor and Antigravity: a Grok tab in the agent dock, a Grok path in Preferences, Agents, and the formdeck tools attached to the tab through its own `.mcp.json`, removed again when the tab closes. Grok is found in `~/.grok/bin` and its Windows install folders. Signing in to Grok needs a SuperGrok or X Premium+ plan.
- Install buttons: a program that is not on this computer gets an Install button in the dock's More agents list, and Claude Code's not-installed note gets one too. One click runs the maker's own installer in a dock tab, with the command shown; when it ends, the dock looks for the program again and opens it. The same five installs are under View, Install Agent Program and in the command palette.
- The Form family's 26 themes: FORM-DARK, the 16 FormDeck had, and Paper, Mist, Sage and Blossom (light), Graphite, Dusk, Fjord, Aurora and Cocoa. New users start on FORM-DARK with FormDeck's lime accent, `#c8ee4f`, now the first accent swatch.
- Interface size: Preferences, Interface has presets of 75, 90, 100, 110, 125 and 150% and a custom size from 50 to 200%, and View, Interface Size has Interface Zoom In, Interface Zoom Out and Interface Actual Size. In the desktop app the size is the window's own page zoom, kept by the app and applied before a window first draws, so text stays sharp. Ctrl/Cmd `+`, `-` and `0` keep zooming the slide.
- Linux AppImage: the first start adds FormDeck to your applications menu with its icon and keeps the entry pointing at the AppImage if it moves. A notice says so, with Remove; Preferences, General, Add to the applications menu (AppImage) turns it off or on at any time.

### Improved

- Text drawn on the accent colour (the active Preferences tab, panel labels, the picked animation) is black or white, whichever reads better on the chosen accent.
- AMOLED Black is now black on every surface, menus and fields included.
- On light themes, labels tinted with the accent are darker, so a light accent still reads.
- The Home side panel reads "FormDeck" with "by nodemode.ai" under it, and its agents row shows all five names instead of cutting them off.
- Translations for every new label in all 25 languages; every sentence that named four agent programs names five.
- The shared agent finder is the family's 1.2.0 and the agent dock is the family's 2.3.1.

### Fixed

- Linux AppImage no longer crashes at start on Wayland desktops; it uses the system's Wayland libraries when present; FORMDECK_BUNDLED_WAYLAND=1 keeps the AppImage's own copies; deb, rpm and Flatpak are not affected.
- Windows: Claude Code no longer fails to start when the program and FormDeck's data folder both sit under a folder name with a space; the paths are given by their short names, and when that is not enough the system note and connection settings go in private files the program reads. A first message is typed into the Claude Code tab once it is ready, as one paste, instead of being passed on the command line, so a message of several lines arrives whole. Chat keeps sending your message on standard input.
- Windows: `./formdeck claude` passes its connection settings in a private file instead of on the command line, where the command interpreter refused them.
- Windows: the terminal tab starts PowerShell when the system's command interpreter setting is missing or quoted, instead of failing.
- Windows: the installer stops a running FormDeck engine first, so it no longer stops with an error that it cannot replace the engine file.
- Windows: the Cursor install line shown in the dock is Cursor's PowerShell line.

### Your settings

- A theme and accent you chose before stay exactly as they were. If you used FormDeck before without choosing a theme, it keeps Studio Dark with the orange accent; only a new profile starts on FORM-DARK. Switch at any time in Preferences, Interface.
- Ports are unchanged: the engine listens on 8197 and the browser window on 5197.

### Known issues

- In a browser tab the interface size is CSS zoom: at 150% a tall dialog can be taller than the window. The desktop app uses the window's page zoom.
- Translations are machine quality and have not been reviewed by native speakers.

## 0.49.0 · 2026-12-02

Copy a slide as a picture, remove a picture's background on your own computer, set a slide background with opacity in one or two clicks, and let the editor follow your agent from slide to slide.

### New

- Copy Slide as Picture (Edit menu, the slide's right-click menu, Alt+Ctrl+C, Option-Command-C on macOS) copies the current slide, or every slide selected in the slide panel or sorter, as a PNG at twice the slide size. Paste in FormDeck places it as a picture, centred at full slide size, or several cascaded, in one undo step. Paste also takes a picture copied in another app.
- Remove Background (Picture Format tab, the picture's right-click menu, Format, Picture) cuts out a picture's background with the U2-Net model, run on this computer. The first use offers a one-time 176 MB download, kept for every deck; Preferences, Editing, Pictures can install or remove it. A pill on the picture shows progress, Cancel or Esc stops it, the result keeps transparency, one undo brings the original back, and Restore Background does the same later.
- Agents get `remove_background` (34 tools), which asks the person before it downloads the model.
- Follow agent in the bottom bar, left of Notes (View menu, Alt+Shift+F), off by default and remembered. When on, the editor goes to the slide the agent is working on as it moves; in slide sorter view it highlights that slide and scrolls to it. It waits while you type, and shows Go there when the agent works in another open deck. Orange when on.
- Background in the Design tab: a split button that applies the last colour in one click, and a menu with theme and recent colours, opacity, gradient, picture, Apply to all slides and Reset to layout. The right panel shows slide background swatches and opacity when nothing is selected, and the Slide page has a background row. Background is also on the Slide menu and the slide's right-click menu.
- Colour schemes and variants in the Design tab: nine schemes and four variants (light and dark swapped, accents shifted, shifted twice, reversed).
- An opacity slider with a percent field in the colour picker, a recent colours row that keeps opacity, a hex field, and swatches that show a translucent colour over a checkerboard. Opacity is saved in the deck and drawn the same in the editor, the show, PNG, PDF and .pptx.
- The right panel's sections move: drag a group by its grip, drop a tab on another group to put them together, pull a tab out to make a group of its own. Alt+Up and Alt+Down move the focused group, a right click on a header moves it too, and View, Reset Panel Layout puts it back. The order is remembered.
- A Back to decks button at the top left of Home (Alt+Left, or Esc when a deck is open) returns to the open deck, or shows your decks.
- Pictures from websites: paste a picture copied from a web page, a selection that holds a picture, or a picture's address, and it lands on the slide as a picture. Dragging a picture from a browser window onto the slide works in the browser version. The engine fetches web pictures through `POST /api/media/from-url` (http and https only, 64 MB cap, never this computer or link-local addresses).
- Auto-advance in the Slide Show tab, with a Seconds field (default 5), the A key during the show, and a button in the show's controls and Presenter View. Off by default and remembered. A slide's own timing wins, and a playing video, the pen, the laser, help and the slide picker hold it.
- The line between two stacked right-panel groups resizes their heights by drag or keyboard; double-click resets the pair, and Reset Panel Layout resets every height. Sizes are remembered.

### Improved

- The agent dock opens on Claude Code when it is installed, and on a terminal with the install line when it is not. A tab you pick yourself is remembered. Profiles that the old first-run guide left on Chat open on Claude Code once.
- Save and Save As to a new file name rename the deck to that name in its tab, the window title, Home and your recent decks at once. Save on a new, unnamed deck asks for a name. Home cards show the deck's file path in their tooltip.
- The Slide page's layout gallery is one row that opens the layouts in a popover, so the page fits without scrolling.
- Slides are drawn over white, so a translucent background looks the same in the editor as in exports.
- While Home is open the keyboard stays on Home; the editor behind it is out of the tab order.
- The status bar's agent label keeps one width, so the bar no longer moves when the label changes.
- Translations for every new label in all 25 languages.
- The agent button and the gear sit together at the far right of the top bar, with FormPortal's icons. View, Agent Dock names the dock, and Preferences has an Agents section with Show the agent dock.
- Esc closes any right-click menu and gives the keyboard back to where it was.

### Fixed

- Two settings saves at the same moment, as on a reload, could fail with an error and lose one of the changes.
- Under reduced motion the right panel's group tabs kept shifting.
- Pressing Paste with a picture copied in another app did nothing.
- After a visit to Home, the window title said formdeck instead of the deck's name.
- Animated pictures and groups in Slide Show looked blurry while they faded on the Mac. Slide Show now lays slides out at screen size, so they stay sharp; line breaks and line positions match the editor.
- A video's poster frame now shows in the editor, thumbnails, Slide Show and Presenter View until the video plays, and again after it rewinds. Exports use it, a video with no poster exports its first frame, and .pptx import no longer reads the stock speaker picture back as a poster.

### Known issues

- In the desktop app, choosing Copy Slide as Picture from the macOS menu bar may copy for FormDeck only; the Alt+Cmd+C shortcut and the right-click menu copy to the system clipboard.
- Translations are machine quality and have not been reviewed by native speakers.
- Someone who chose Chat in the dock before 0.49.0 sees Claude Code once, then keeps their next choice.
- Opening or closing the agent dock moves the speaker notes up or down.
- Desktop app: dragging a picture from a browser window onto the slide does nothing yet; copy and paste it instead. On macOS the first paste of a web picture may show the system's own Paste button.
- Remove Background downloads a 176 MB model the first time it is used.
- On the Mac, some text-heavy slides keep the old drawing in Slide Show so their text cannot shift; animated pictures on those slides may still look soft while they fade.
- The first drag of a right-panel height handle can move a third group by half a pixel.
- The desktop apps were not run on macOS or Windows for this release.
