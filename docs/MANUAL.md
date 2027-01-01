# formdeck manual

formdeck makes presentations and pitch decks, as an alternative to PowerPoint, Keynote and Google Slides. It runs in the browser or as a desktop app, with an engine on your computer that holds every deck, so the window, outside agents and the command line all work on the same slides. This manual covers version 0.38.1. The PDF workbench of earlier versions is now its own app, formpdf (github.com/nodemode-dev/formpdf); in formdeck a PDF is material for a deck (see Starting from your material and Slides from PDF pages). Help > formdeck Help (F1) has the short version; Help > Keyboard Shortcuts (Mod+/) lists every key.

In this manual **Mod** is Cmd on macOS and Ctrl on Windows and Linux, and **Alt** is Option on macOS.

## Install and run

```
./formdeck install      # backend venv and frontend packages
./formdeck              # engine on 127.0.0.1:8197, app on http://localhost:5197
```

On Windows use `formdeck.bat install` and `formdeck.bat`. The one-click installers `formdeck_oc_install` and `formdeck_oc_install.bat` do both steps. You need Python 3.12 or later and Node 20.19+ or 22.12+; `./formdeck doctor` checks the toolchain, the venv, the Python packages and whether ports 5197 and 8197 are free.

Other commands from `./formdeck help`:

| Command | What it does |
| --- | --- |
| `./formdeck backend`, `./formdeck frontend` | boot one half only |
| `./formdeck build`, `./formdeck serve` | build the frontend into `frontend/dist`, then serve it from the engine on 127.0.0.1:8197 |
| `./build_app` (or `./formdeck desktop build`; Windows `build_app.bat`) | build the desktop app from a fresh checkout in one step: checks and installs what it needs, then bundles the app (see The desktop app) |
| `./formdeck claude` | Claude Code in this terminal with formdeck's MCP tools attached |
| `./formdeck cli list [text]`, `run <id> [key=value ...]`, `counts` | the editor's command catalogue from a terminal; the window must be open. `run`, `batch` and `extension` count as an outside agent named `formdeck-cli`: they follow the agent choice made in the window (Ask, Allowed, see Agents > Consent), asking there the first time under Ask, and cannot change it. Commands that need values take them as parameters, for example `./formdeck cli set-font-size size=32` or `set-fill-color color=#1D5BD8` (a hex colour or a theme slot such as accent1). `counts` lists commands per group and fails if any lacks a use-when line |
| `./formdeck pdf-check FILE.pdf [--flavour ua1]` | validate an exported PDF with veraPDF (install it from verapdf.org, it needs Java; or set `VERAPDF` to its launcher). formdeck's PDF export declares PDF/UA-1 and passes that profile (slides are written as live, embedded text wherever the font can be embedded, otherwise as a picture with an invisible text layer on that page); the command prints the rule and check counts and each failed rule |
| `./formdeck i18n check`, `scan [--write]`, `export LANG FILE.csv`, `import LANG FILE.csv` | the translations: `check` fails when a string has no translation or the code has a string the keys lack; `scan --write` adds new strings as the next keys part; `export` gives a native reviewer one language as CSV (english, current, corrected, note) and `import` brings the corrected column back (kept in keys and locales `part99.json`, which wins over earlier parts) |
| `./formdeck install-desktop`, `./formdeck desktop dev`, `./formdeck desktop check` | install PyInstaller and check the toolchain, run the desktop app from source, explain toolchain problems |
| `./formdeck freeze` | freeze the engine into the desktop sidecar |
| `./formdeck mcp` | the MCP server over stdio, for Claude Desktop and other stdio clients |
| `./formdeck agents install`, `./formdeck agents sync` | set up Claude Code, Codex, Cursor, Antigravity and Grok; refresh the skills and `agents/manifest.json` |
| `./formdeck build-deck ...` | build a deck from files without the window (see The headless CLI) |
| `./formdeck templates export [dir]` | write the built-in templates as .pptx files |
| `./formdeck clean [--all]` | remove build output (`--all` also the venv and node_modules) |

`FORMDECK_PORT` moves the engine off 8197 and `FORMDECK_DATA_DIR` moves the library off `~/formdeck`.

### The desktop app

The desktop app needs no Python or Node: the engine travels inside it and starts on a free local port when the window opens. To build it yourself, run `./build_app` in the formdeck folder on macOS or Linux; it installs what it needs and leaves the app in `src-tauri/target/release/bundle` (on a Mac, `macos/formdeck.app` and `dmg/`). Install the package for your system:

- **macOS**: open the .dmg and drag formdeck to Applications. If the build is not notarised, macOS blocks the first start; allow it in System Settings > Privacy & Security > Open Anyway.
- **Windows**: run the setup .exe or the .msi.
- **Debian and Ubuntu**: `sudo apt install ./formdeck_<version>_amd64.deb` (apt also pulls the GStreamer plugins that play video).
- **Fedora and openSUSE**: `sudo dnf install ./formdeck-<version>-1.x86_64.rpm`.
- **Any Linux**: make the .AppImage executable and run it, or `flatpak install --user formdeck.flatpak`. The Flatpak can read and write your home folder, where the library lives, and reach the network for agent chat.

The package registers .fdec, .fsld, .pptx and .odp files with formdeck. Uninstalling leaves the library in `~/formdeck`.

**Windows.** The desktop app can show several windows at once, each with its own deck tabs (see Deck tabs and windows). File > New Window opens another window the size of the one you used, set a little down and to the right of it. A window closes without losing work: if edits are still being saved, the window waits for them (a few seconds at most) before it goes. Each window has its own slide show window, so presenting from two decks does not mix them up. When you open a .fdec, .pptx or other deck file from the system while formdeck is running, it opens in a window that is already running (the first window while it is open, otherwise the one in front); formdeck does not start a second copy of itself. On macOS the menu bar at the top of the screen follows the window in front, so a menu command runs in the window you are looking at. The Presenter View and print commands also act on the window that asked for them.

## Home

Home opens when no deck is open, and from the formdeck mark in the title bar or File > Home (Alt+Mod+H).

- **Start** greets you with three ways in: Choose files (opens the material dialog), Paste text (notes, a brief, an outline or a slide script, sent to the same dialog as `pasted.md`) and Use your agent (the Agents dialog). Open file and Blank deck sit at the top right. Below are your recent decks and the template gallery.
- **Back to decks** sits at the top of Home, above its title. It returns to the deck you came from (the one that was active, or the last one open in this window); Alt+Left does the same, and so does Esc when nothing on Home is selected or open. With no deck open it shows your list of decks instead, and when there is nothing to go back to (no deck is open and the library is empty, or you are already looking at your decks) the button is dimmed and its tooltip says why. Home puts the keyboard focus on it when it opens, so Enter goes back at once.
- **Recent decks** lists everything in the library, newest first. A card shows the deck's current name and, in its tooltip, the file it is saved to; both follow Save and Save As at once. Decks save as you work. The side panel also lists the decks you have open in this window; click one to go back to it.
- **Templates** shows all templates with category chips and a search box. Click one to name the deck and Use template, or download it as .pptx or .potx.
- **Claude Code, Codex, Cursor** opens the Agents dialog; **Local only** is a reminder that decks stay on this computer; **Preferences** opens Preferences.

Dropping files anywhere on the window works too: .fdec (and older .fsld), .pptx, .potx, .ppsx and .pptm open as decks, and a .pdf or anything else goes to the material dialog with the files attached. The first time a PDF arrives this way a note says that PDFs open as material and that PDF editing lives in formpdf. Pictures, video and audio dropped on an open deck are placed on the slide; a picture dropped on a picture placeholder fills it.

## Starting from your material

The material dialog (New deck from files) turns your documents into a drafted deck.

1. **Files.** Drop or choose Markdown, text, PDF, Word (.docx), PowerPoint (.pptx), CSV, TSV, Excel (.xlsx), JSON, subtitles (.vtt, .srt) and pictures, GIFs included. Remove a file with its close button.
2. **Notes or meeting transcript.** Paste anything. A slide script with `---` between slides is used as written (the syntax is in docs/FORMAT.md, Slide script).
3. **What should this deck do?** The brief: audience, goal, tone and length.
4. **Template.** Pick one from the grid (category chips and search work here too). The line under the grid names its heading and body fonts.
5. **Slides** (Auto, 6, 8, 10, 12, 16 or 20) and **Size** (Widescreen 16:9, Standard 4:3, Google Slides 16:9).

**Big files.** Two limits apply to the material, and the intake says when it has reached one instead of dropping data quietly:

- **Tables.** A table from a CSV, TSV or Excel file keeps its first 500 rows. The intake shows a table's rows as "rows 1-500 of 1200, first 500 kept", and its overview as "1200 rows, first 500 kept". The notes also tell an agent that the rows after the 500th were not kept and are not available, for example "700 more rows were not kept, only the first 500 of 1200 are available". A file of 500 rows or fewer reads as before. For a longer table, cut it down in your spreadsheet first.
- **PDF pages.** The pages of a PDF are rendered as pictures up to page 300 (these are the page pictures used for scanned PDFs and for pictures of pages). For a longer PDF the intake adds a line such as "page renders stop at 300 of 301 pages". The limit is on the page pictures, not on the reading of the text.

Then choose:

- **Draft the deck** (or Mod+Enter). The engine reads every source, drafts a slide script and builds the deck in your template in a few seconds, then opens it. A toast says how many slides it made and whether there are warnings to check. Expect a strong first draft, not a finished deck: titles, bullets, numbers, quotes, tables, charts and pictures land on suitable layouts, and you edit from there.
- **Hand to an agent.** The material is uploaded as an intake and the dialog shows a ready prompt naming the intake id, template, slide count and size. Copy it into Claude Code, Codex or Cursor with the formdeck MCP server connected, and watch the slides arrive in the window. Connect an agent to formdeck opens the setup.

## Templates

formdeck ships 67 original templates in 9 categories: Pitch, Business, Minimal, Creative, Tech, Education, Report, Marketing and Event. Each has a layout for all 21 semantic layouts (title, section, agenda, content, two content, comparison, picture left and right, full picture, gallery, big number, stats, quote, timeline, process, team, chart, table, title only, closing, blank) and a 17-slide sample deck.

- **Change template** (Slide > Change Template, the Design tab, or the template button on the toolbar) restyles every slide with the new layouts, colours and fonts. Text, pictures, charts and notes stay; one Undo takes it back. Double-click a template to apply it at once. Download as .pptx saves the highlighted template.
- **Crafter Ideas** (Design > Crafter Ideas, or Slide > Crafter Ideas...) shows the current slide in every layout of its master, in the master's order, each placed the way the Layout gallery places a slide when you apply that layout. formdeck does not analyse the slide or rank the layouts. Click one to apply it; one Undo brings the slide back. With Agent layout ideas on (Preferences > Plugins, off by default), the slide's element types, text and sizes and the master's layout names are sent to the agent you have connected, and Crafter Ideas shows the placements it returns instead; with no agent connected it shows every layout as above. The format is in docs/LAYOUT_IDEAS.md.
- **Import your own.** In Change template, Import a .pptx or .potx reads its masters, layouts, colours and fonts and saves it as a template. Opening a .potx with File > Open does the same. Imported templates appear under the Imported category; slides in the file are not used by new decks.
- **Save as template** (File > Save as Template) saves the open deck's masters, layouts, colours and fonts the same way.
- **Default template** for new decks is set in Preferences > New decks.
- **Export them all.** `./formdeck templates export [dir]` writes every built-in template to `dir` (default `./formdeck-templates`). Options: `--format pptx|potx|both`, `--no-samples` for layouts and theme only, `--only aurora,studio` for some.

Imported templates live in `Templates/<id>/template.json` in the library.

## The editor

The window has a title bar (menus, the deck title, undo and redo, panel toggles, Agents, Comment, Export and Present), a toolbar that changes with the selection, the slides panel on the left, the slide in the middle with speaker notes under it, the properties panel on the right and a status bar (slide number, save state, agent activity, a hint, Follow agent, Notes, the view switcher and zoom).

### Menus

| Menu | Holds |
| --- | --- |
| File | Home, New Deck, Open, New Window, Move Deck to New Window, Close Tab, Close Other Tabs, Save, Save As, Save a Copy in Library, Save Version, Save as Template, Export (PowerPoint, PowerPoint Template, OpenDocument Presentation, PDF, Pictures, formdeck file, Publish as Web Page, Video, Animated GIF, Outline as Text, Outline as Rich Text), Share Deck, Print or Save as PDF, Options (Preferences, Customize the Ribbon, Customize Quick Access Toolbar), Delete Deck |
| Edit | Undo, Redo, Undo Agent Turn, Cut, Copy, Paste, Paste with Source Formatting, Duplicate, Delete, Select All, Find and Replace |
| View | Normal, Slide Sorter, Outline, Slide Master, zoom, Ruler, Gridlines, Guides, Grid and Guides, show or hide the slides panel, properties panel and speaker notes, Next Tab, Previous Tab, Agent Dock, Claude Code, Chat with Claude, Find a Command, Player in Editor, Macros, Ribbon Options, Follow Agent, Reset Panel Layout |
| Insert | New Slide, Duplicate Slide, Text Box, Picture, Video or Audio, Shapes, Line, Arrow, Connector, Freeform and Scribble, Table, Table (rows, columns, merge, split, distribute, header and banded rows), Chart, Text Art, Equation, Icons, Slides from PDF Pages, Link, New Comment |
| Format | Bold, Italic, Underline, Strikethrough, Superscript, Subscript, All Caps, Small Caps, font size up and down, Clear Formatting, alignment, bullets, numbering, list levels, vertical alignment, Fill Colour, Outline Colour, Text Effects, Transform Text, Clear Text Effects, Alt Text, Edit Points, Merge Shapes (Union, Combine, Fragment, Intersect, Subtract), media Playback (Trim, Poster Frame), Table Style, Table Borders |
| Slide | New, Duplicate, Delete, Hide Slide, Layout (grouped by master), Reset Slide, Format Background (also Slide Background, Apply Background to All Slides and Reset Background in Find a Command), Change Template, Slide Size, Add Section, Rename Section; in Master view also Insert Slide Master, Insert Slide Master from Template, Duplicate, Delete and Preserve Master |
| Arrange | order, align, distribute, flip, rotate, Group, Ungroup, Lock, Selection Pane |
| Review | Spelling, Language, Check Deck, Activity, Compare, Mark Ready for Review, Approve Slide, Request Changes, Back to Draft, New Comment, Start from Your Material, Agents and MCP |
| Present | From Beginning, From Current Slide, Presenter View, Custom Shows, Set Up Show, Record, Clear timings and narration |
| Help | formdeck Help, Keyboard Shortcuts, Show Key Tips, Demos (three finished decks that open in the app: Worlds Beyond, Why We Keep Going Back and Mill Street Roastery), Preferences |

Right-click a slide thumbnail, an object or the empty slide for the matching short menu. The thumbnail menu also holds Copy, Paste, Paste with Source Formatting and Copy Slides To (see Copying and pasting between decks). Esc closes any right-click menu (a submenu first) and puts the keyboard focus back where it was, so after a thumbnail's menu the arrow keys carry on from that slide.

### Deck tabs and windows

A row of tabs sits under the title bar with one tab for each deck open in the window. Click a tab to switch to that deck; the tab shows a small dot while edits are still being saved. The plus button at the right of the row opens Home on the templates, to start another deck. Opening a deck that is already open just switches to its tab.

- **Close** a tab with its cross, a middle click, or File > Close Tab (Mod+W). File > Close Other Tabs closes all but the one in front. Closing the last tab opens Home. A tab waits a few seconds for edits that are still on their way before it lets go of the deck.
- **Move between tabs** with Ctrl+Tab and Ctrl+Shift+Tab, or Ctrl+Page Down and Ctrl+Page Up (Ctrl on every system, including macOS), or View > Next Tab and Previous Tab. Right-click a tab for Close Tab, Close Other Tabs, Move Deck to New Window and New Window.
- **A tab comes back as you left it.** Each tab remembers its slide, selection and zoom, and whether you were in Normal, Slide Sorter, Outline or Slide Master view. Decks in the background stay up to date with agents and other windows, and a background tab keeps its own typing and notes: switching tabs never moves an edit to another deck. Panes that work on the deck in front (the Diagram text pane, Find and Replace) follow the tab you switch to.
- **New Window** (File > New Window, Shift+Mod+N) opens another formdeck window on Home. **Move Deck to New Window** opens the open deck in a window of its own and closes its tab here. In the browser a new window is a new browser window, so allow pop-ups for formdeck; if the browser blocks it, formdeck says so and keeps the tab where it was. All windows share the same engine, so a deck open in two windows is edited live in both.
- **A deck deleted in another window** closes its tab, with a note saying so.
- If the window ever needs a reload (for example when a part of the app could not be loaded), the message has a Reload button; formdeck then opens your tabs again in the same order, with the deck you were on in front.

### Toolbar

The toolbar shows the groups that apply: New slide, Layout, Change template and Background for the slide; Text box, Picture, Shapes, Line, Arrow, Table and Chart to insert; font and size, bold, italic, underline, strike, text colour and highlight, alignment, lists and vertical alignment for text; fill and outline colour for shapes; Replace and Alt text for pictures; Edit data for charts; order, align and group for objects; Approve and Request changes for review.

The toolbar is a ribbon like PowerPoint's: File, Home, Insert, Design, Transitions, Animations, Slide Show, Review and View tabs, plus tabs that appear with what you select (Shape Format, Picture Format, Table Design and Table Layout, Chart Design, Diagram Design, 3D Model Format, Video or Audio Playback, Slide Master). The ribbon keeps one height, so the slide never moves when tabs change. Ctrl+F1 or double-clicking a tab collapses it (click a tab to open it over the slide). The icons-only toggle at the right (also View > Ribbon > Icons-Only Ribbon) turns the ribbon into one slim row of the same tabs and groups, buttons as icons with their names in the tooltip, and a group that does not fit becomes one button with its commands in a panel; the Simplified Ribbon (View > Ribbon) is the older single-row toolbar. Arrow keys move between tabs and, after Down, between buttons. As the window narrows, groups shrink from the right as PowerPoint's do: large buttons become small ones, then lose their labels (the name stays in the tooltip), and finally a group becomes one button that opens its commands in a panel (Enter or Down opens it, Esc closes it). Every tab fits without scrolling from 1920 down to 1024 pixels wide.

The Quick Access Toolbar sits at the left of the status bar at the bottom and holds Save, Undo, Redo and Present from Beginning. Right-click any ribbon button and choose Add to Quick Access Toolbar; File > Options > Customize Quick Access Toolbar adds, removes and orders any command. File > Options > Customize the Ribbon shows or hides tabs and groups and builds your own tabs and groups from any command. These choices are kept in this browser or app.

### Tablets, touch screens and small windows

On a touch screen: tap to select, tap again or double-tap to type, drag to move, drag a handle to resize (the handles take a fingertip even though they look small), pinch with two fingers to zoom and pan, and press and hold for the right-click menu. In the slides panel, tap a slide to go to it, and press and hold, then drag, to move it. In a slide show, swipe left or right to change slides, tap to advance, and tap with two fingers (or the menu button) for the controls; Presenter View stacks the slide, the next slide and the notes on a tablet held upright.

Narrow windows rearrange themselves: from 1280 pixels the properties panel opens as a sheet over the slide (the Properties button in the status bar toggles it); under 900 the slides panel moves to a strip along the bottom and the notes fold into a bar; under 600, or on a phone-sized screen, formdeck opens a viewer with swipe between slides, notes, comments, Present and an Edit button that switches to the tablet layout. A phone or tablet needs to reach a formdeck engine to open decks; today the engine accepts only the computer it runs on.

### Slides panel and sections

Click a thumbnail to go to a slide; Shift or Mod click to select several; drag to reorder (a selection moves together). The badges on a thumbnail show hidden slides, comments and review status. Slide > Add Section starts a named section at the current slide; double-click a section head to rename it. With no object selected, the arrow keys and Page Up and Page Down move between slides, and Home and End go to the first and last.

Deleting slides takes their comments with them and removes them from every custom show, and a section left with no slides goes too. One Undo brings the slides, comments, sections and custom show entries back. A deck always keeps at least one slide: cutting or deleting every slide is refused, and Cut copies the slides instead and says so.

### Copying and pasting between decks

Copy, Cut and Paste work on objects and on slides, inside a deck, between two decks in the same window (tabs) and between windows. There is one clipboard for all of them: the last thing you copied in any window is what Paste gives, and it stays when you switch tabs.

**Which one is copied.** Copy, Cut, Delete and Duplicate act on the pane you last worked in, as PowerPoint does. Click or draw on the slide, or select objects from anywhere, and they act on the selected objects. Click a thumbnail in the slides panel (or work in Slide Sorter) and they act on the selected slides, even if objects are still selected on the slide; a click on a thumbnail also clears the object selection. The right-click menu on a thumbnail or an object sets the pane the same way. Tabbing into the slides panel with the keyboard keeps the object selection, but it does nothing until you go back to the slide. Paste does not depend on the pane: objects land on the current slide, slides land after the current slide. In Slide Sorter the slides are always what Copy, Cut, Delete and Duplicate act on.

**Slides.** Paste puts the slides after the current slide, selects them, and is one undo step. In another deck each pasted slide takes that deck's own look: formdeck picks the layout with the same name and kind, otherwise the same kind, otherwise the same name, otherwise the deck's content layout, the way PowerPoint's default paste uses the destination theme. A placeholder that the new layout has no place for keeps the frame it had. Pictures, video, audio, fonts, components, named text styles and named colours that the slides use come along. Animations, connectors and links between the pasted slides follow the new copies; a link to a slide that stays behind in the other deck is removed. Duplicate keeps animations too, and a copied diagram stays a diagram you can edit.

**Copy Slide as Picture** (Edit menu, the thumbnail's right-click menu and Alt+Mod+C) copies the current slide, or the selected slides, as a picture instead of as slides. It is its own command, so Copy, Cut and Paste keep their meaning. formdeck draws each slide at its real size, at twice its pixel size so it stays sharp, and puts a PNG on the system clipboard, so you can paste it into another app. It also keeps the picture in formdeck's own clipboard: Paste (Mod+V) on a slide places it as a picture, one undo step, centred on the slide and scaled down only if it has to fit. With several slides selected the pictures are pasted as a cascade, a little offset from each other, in slide order. The system clipboard holds one picture, the first slide, because that is all most apps accept; formdeck's own clipboard keeps them all. If the browser or the system does not let formdeck reach its clipboard, a note says the picture is available inside formdeck only. The picture is a copy of how the slide looks now: it does not change when the slide does, and its alt text names the slide and the deck. Paste also takes a picture copied in another app: after you come back to the window, Mod+V places the picture from the system clipboard on the current slide, as one undo step (the browser may ask permission to read the clipboard the first time).

**Copy Slides To.** Right-click the selected slides in the slides panel and choose Copy Slides To, then pick another open deck by its title. The slides are added at the end of that deck, with the same rules as Paste. The list names the other decks you have open in this window.

**A deck of another slide size.** When the source and the destination are different sizes (for example a 16:9 slide pasted into a 4:3 deck) formdeck scales everything pasted by the same amount, as large as fits, and centres it, so nothing hangs off the slide. Positions and sizes, text sizes and spacing, line widths, shadows, glows, table sizes and motion paths are scaled together; proportions such as crop, opacity and percentage line spacing stay as they were. Equal sizes are pasted unchanged. This applies to slides, to objects, and to Copy Slides To.

**Paste with Source Formatting** (Edit menu and the thumbnail menu) keeps the look the slides had in their own deck, instead of taking the destination's. It is available when the clipboard holds slides copied from another deck. It adds the slides' slide master (with its own theme: colours, fonts and background) and the layouts they use to your deck, and puts the slides on them. The master is added as a preserved master, so it stays when you change template, with a name that is unique in your deck (the source name, then the name followed by 2, 3 and so on). Pictures, fonts and the other things the slides use come along, and it is one undo step, which removes the slides, the master and the layouts together. Paste it a second time, or paste more slides with the same source look, and formdeck reuses the master and layouts it already brought in instead of adding copies. It recognises them by what they look like (theme, background, text styles and shapes), not by name, so this still works after you rename a layout, save a copy of the source or re-import it. If you edit the pasted master, a later paste from the unedited source adds a new one. The source look survives export: .pptx and .odp files keep the mark that tells formdeck the master is the same one, so reopening the file and pasting again does not add another copy. A clipboard filled by an older formdeck has no source look, and then Paste with Source Formatting is off.

- Click to select, Shift-click to add, drag on empty space for a marquee (it selects every object it touches; Preferences > Editing > Drag box can make it select only objects it fully encloses). Drag to move; smart guides snap to other objects and the slide edges, and Alt-drag skips snapping. Drag a handle to resize (Shift keeps proportions) and the round handle to rotate. Arrow keys nudge by 1 point, Shift-arrow by 10.
- Double-click a placeholder or shape to type (Enter does the same for a selected shape). Esc finishes typing; Tab indents a list item while typing. Double-click a chart to edit its data and a picture to replace it.
- Esc with nothing being typed clears the selection.

### Text

Use the toolbar or Format menu for font, size, bold, italic, underline, strikethrough, colour, highlight, alignment, bullets, numbering, list levels and vertical alignment. Increase and Decrease Font Size step through the usual sizes; Clear Formatting removes run formatting. Format > Superscript (Shift+Mod+=) and Subscript (Shift+Mod+-) raise or lower the selected text, and All Caps (Shift+Mod+A) and Small Caps change its case without retyping it; the toolbar has buttons for superscript and subscript. In the Format tab, Autofit chooses Off, Shrink (text shrinks to fit) or Grow (the box grows), Columns splits a text box into 1 to 3 columns, Line spacing sets the spacing between lines, Paragraph sets the space before and after each paragraph, and Character spacing loosens or tightens the letters. Fonts come from the theme (heading and body) or the font list, which can be searched.

**Links** (Insert > Link or Mod+K): while typing, select some text and link it to a web address or to a slide in the deck; with an object selected instead, the whole object becomes the link. Remove link takes it off. Links are followed in the slideshow and kept in PowerPoint files.

**Text Art** (Insert > Text Art, or the Text Art button on the toolbar): click a style. A text box appears in the middle of the slide with "Your text here" selected; type your words, then press Esc. Styles use your theme colours, so they change with the template.

**Text effects** (the Text effects section of the Format tab): select a text box, or select some words while typing. Text fill sets solid, gradient (two colours and a direction) or no fill for outlined letters; Outline sets a solid or dashed line around the letters, with colour and width; Shadow, Glow and Reflection add those effects. Text Art styles applies a whole look at once, and Clear text effects removes everything. The Text effects button on the toolbar opens the styles together with the transforms. Text fill > Picture... fills the letters with a picture you choose (it covers the text and is kept in .pptx), and Soft edges feathers the letters. 3-D Format adds a top and bottom bevel (circle, cool slant, art deco and the other PowerPoint presets, with width and height), depth with its colour, a contour and a material; 3-D Rotation picks a camera preset (parallel, oblique or perspective) or sets the X, Y and Z rotation and perspective by hand. Five 3-D Text Art styles start from a finished look. 3-D carries to and from .pptx. Shapes have the same 3-D format and 3-D rotation controls in their own section of the Format pane, and in Shape Format > Shape Effects.

**Transform** (Transform in the Text effects section, or Format > Transform Text): pick a shape. Follow-path shapes (Arch up, Arch down, Circle, Button) bend each line along a curve and keep its size; warp shapes (Square, Wave, Inflate, Slant, Chevron, Can and the rest) stretch the text to fill the shape, so resizing the box reshapes the words. Drag the pink diamond, or use the Amount sliders, to bend it more or less. While you type, the text shows flat with its effects. No transform puts it back. Text Art, effects and transforms travel to PowerPoint (.pptx) as its native text effects.

**Equations** (Insert > Equation, Alt+=, or Equation on the toolbar): type LaTeX such as `\frac{a+b}{2}`, or switch to Linear and type `(a+b)/2`; the preview updates as you type, and a mistake is described under it. Click a structure (fraction, script, radical, integral, large operator, bracket, function, accent, limit, matrix) to see its variants and click one to insert it at the cursor; selected text goes into its first slot. Symbols are grouped below. While you are typing in a text box, the equation goes in at the cursor and takes that text's size and colour; otherwise formdeck adds a new equation box. Tick "Display equation on its own line" for a centred display equation. Double-click an equation to change it. Equations travel to PowerPoint as real equations PowerPoint can edit; Keynote, Google Slides and LibreOffice show the picture PowerPoint files carry with them.

### Shapes

Insert > Shapes (or the toolbar) opens the shape gallery in PowerPoint's groups and names, plus More Shapes for the rest of the 187 Office presets. Pick one, then drag on the slide to draw it, as in PowerPoint: Shift keeps width and height even, Ctrl (Control or Option on a Mac) draws from the centre, a click without dragging adds a one-inch shape there, and Esc cancels. Find a Command's Insert Shape entries still place a shape in the middle of the slide at once. Each shape is drawn from the published Office Open XML definitions, so it looks and adjusts exactly as it does in PowerPoint; drag a yellow handle to change its corners, arrowheads or callout tail. Line and Arrow draw a straight line or arrow.

- **Freeform and Scribble** (the Lines group, or Insert > Freeform): for a freeform, click to place each corner, or press and drag to draw a curved stretch; click the first point again to close and fill the shape, or double-click or press Enter to finish it as an open line. Backspace takes back the last point, Esc cancels and Shift keeps angles to 45 degrees. For a scribble, press, draw and let go; the stroke is smoothed for you.
- **Edit Points** (right-click a shape, or Format > Edit Points): drag a point to move it or a round handle to bend the curve beside it, click the outline to add a point, and press Delete (or Mod-click a point) to remove one. Right-click a point to make it smooth, straight or a corner, or the outline to add a point or open or close the path. Esc or a click elsewhere finishes. A standard shape becomes a freeform the first time you edit its points.
- **Connectors** (the Lines group, or Insert > Connector: straight, elbow and curved, each with or without an arrow): drag from one shape to another. Blue dots show where the line can attach and the end snaps to the nearest; a glued end shows a green handle. Move, resize, rotate or flip a shape and its connectors follow. Drag an end away from a shape to detach it, and the yellow handle of an elbow connector to move its middle segment. Connectors stay glued in PowerPoint files.

 Fill Colour and Outline Colour offer the theme colours with their tints and shades, standard colours, a custom colour and No fill or No outline. The colour picker also has an Opacity row (a slider from 0 to 100 and a percent field, over a checkerboard preview) and a Recent row of the last colours you used, each with its opacity. A translucent fill, outline, text colour or highlight keeps its opacity in .pptx files, PDF and PNG; a picker opened on a selection starts at the colour and opacity it already has. Double-click a shape to type in it. The Effects section of the Format tab adds a shadow (Soft, Below, Hard, Long), a glow (Small, Medium, Large), a reflection (Tight, Half, Full) or soft edges to shapes and pictures.

**Merge Shapes** (Format > Merge Shapes, or right-click with two or more shapes selected): the first shape you click decides the result's colour and outline. Union joins them into one outline; Combine joins them but cuts out where they overlap; Fragment splits them into separate pieces along every edge; Intersect keeps only the overlap; Subtract cuts the other shapes out of the first one. The result is a freeform you can resize or reshape with Edit Points, and Undo takes it back in one step. Pictures, lines, connectors and groups are not merged.

**Icons** (Insert > Icons, or the toolbar): type a word such as chart or rocket, or pick a category, and switch between Filled and Outline. Click icons to select several, then choose Insert; double-click inserts one straight away. Icons you have used appear under Recently used. Each icon is a shape: change its fill or outline colour like any shape, resize it, or use Edit Points to reshape it. The library (5,817 icons) works offline.

### 3D models

Insert > 3D Models places a .glb file (or a .gltf with everything inside it; save other .gltf files as .glb first). Drag the round handle in its centre to turn the model; Shift keeps one axis and Alt rolls it. The 3D Model Format tab has 3D Model Views (front, back, sides, top, bottom and eight angled views), Reset 3D Model and Pan & Zoom (scroll inside the frame to zoom, drag to pan, Esc to finish). Each change is one undo step. Thumbnails, PDF, pictures and video use a picture of the current view; the show draws the model live. In .pptx the model is kept as a PowerPoint 3D model with that picture as the fallback for apps without 3D.

### Pictures

Insert > Picture, drop, or paste a picture. In the Format tab: Fit (Fill, Fit, Stretch), Shape (Square, Round, Circle), Grayscale, Brightness, Contrast, Saturation, Blur, Crop (a percentage off each side), Reset picture and Alt text. Replace Picture keeps the frame and swaps the file. Animated GIFs play on the slide and in the show. Picture Format > Crop works on the slide as in PowerPoint: drag the black handles to trim and drag the picture to move it inside the frame, then press Enter or click outside (Esc cancels); Fill, Fit and Crop to Shape sit beside it.

**Pictures from websites.** Copy Image on a web page, a copied selection that holds a picture, or the picture's address pasted as text all paste as a picture on the current slide (Mod+V with the slide, not a text box, in focus). A picture dragged from a browser window onto the slide lands where you drop it. formdeck takes the largest size the page offers, and one paste or drop is one undo step. A web address is fetched by the formdeck engine on your computer: only http and https addresses work, the picture must be 64 MB or smaller, and addresses that point to your own computer or to reserved networks are refused (computers on your own network are allowed, so pictures on an intranet page paste). When the page refuses or the address is not a picture, a note names the website and says why. Pasting a link that is not a picture does nothing. In the desktop app a picture dragged from a browser window into the app does not reach formdeck yet: copy it and paste it instead.

**Remove Background** (Picture Format, in the Adjust group, or the picture's right-click menu) makes the background of the selected picture transparent and keeps its subject. It runs on this computer with a small cut-out model, U2-Net (Apache-2.0, a one-time download of about 176 MB checked against a fixed checksum), so the picture never leaves your computer and later runs work offline. The first time, formdeck asks before it downloads; Download starts it, with a percentage, and Not Now leaves the picture alone. While it works the picture shows its progress with the time so far; Esc, or Cancel Remove Background, stops it and leaves the picture as it was. The result keeps the picture's place, size, crop, shape and effects, replaces the picture's file as one undo step. **Restore Background** (same places) brings the original back, and the original stays in the deck for it. It works on PNG, JPEG, WebP, GIF, BMP and TIFF pictures; if the model finds no clear subject, the picture is left as it was and a note says so. Preferences > Editing > Pictures shows whether the model is installed, with Install (Cancel while it downloads) and Remove, and says if this engine cannot run it. Agents can do the same with the `remove_background` tool. On Android the model runs in the app's window instead of the engine (on the graphics chip where the device offers WebGPU, otherwise on the processor), so the first cut takes a moment to load it; the `remove_background` tool is not available there. This is separate from Edit with AI, which asks an image service to change a picture.

**Stock Images** (Insert > Stock Images) searches free photos and illustrations from Openverse. Filters choose the licence (by default only pictures you may use commercially and change), the shape and the kind; select one or more and press Insert. Each picture keeps its credit (title, creator and licence) in its alt text, as an Image credit line in the slide notes and in the deck's media list; CC BY licences require that credit wherever the slide is shown. Searching needs an internet connection; formdeck's engine makes the requests, so the window never talks to the service directly.

**Generate with AI** (Insert > Generate with AI) makes pictures from a description: pick the shape (it starts at the slide's), one to four variants and an optional style, press Generate (Ctrl+Enter), choose a result and Insert. **Edit with AI** (Picture Format, with one picture selected) changes the picture from a description; paint over the part to change, or leave it unpainted to change the whole picture, or choose Remove background. The result replaces the picture in one step, so Undo brings the original back. Both use the OpenAI provider's key from the chat settings, or, when a provider of your own is chosen there, its address and key: the address of an image server on your own computer that speaks the same API works too. Anthropic and Ollama models do not make pictures. The description is kept as the picture's alt text.

Shapes have 3-D Format and 3-D Rotation in the Format pane's Effects section, the same controls as for text effects, and Shape Effects and Picture Effects menus on their ribbon tabs. The Transitions and Animations tabs hold galleries of every transition and animation formdeck has, with Effect Options, Duration, Delay, Start, Apply To All, Add Animation, Move Earlier and Move Later; they change the same settings as the Animate pane.

### Tables

Insert > Table: hover the grid to pick a size or type columns and rows, then choose a style and whether to show a header row and banded rows. A table placeholder on a layout opens the same dialog.

- **Typing**: double-click a cell (or press Enter or F2 with the table selected). Tab moves to the next cell and adds a row at the end of the table; Shift+Tab goes back; the arrow keys cross into the next cell at the edge of the text; Esc stops typing. Rows grow to fit what you type and shrink back when you delete text, never below their set height.
- **Selecting cells**: click a selected table once more to select a cell, then drag or Shift+click for a range (it grows to include whole merged cells); the arrow keys and Shift+arrows move and extend it; Delete clears the text. Drag the thin strips just outside a selected table's edges to move it.
- **Rows, columns and merges** (Insert > Table, the table toolbar, or right-click): insert rows above or below and columns left or right, delete rows or columns, merge and split cells, distribute rows and columns evenly, select the whole table, and toggle the header row and banded rows. Format > Table Style switches between None, Light, Medium, Dark, Lines and Grid. Merged cells stay merged in PowerPoint files.
- **Resizing**: point at a line between two columns or rows until the pointer becomes a resize arrow, and drag. A column border takes width from its neighbour, so the table keeps its width; a row can be made taller, or shorter down to what its text needs. Drag the table's right or bottom edge to change just the last column or row. Borders snap to whole points, the slide and other objects; hold Alt to place them freely, press Esc to cancel. Each drag is one undo step.
- **Formatting cells**: click a table once to format all of it, or select cells first, then use the toolbar, the Format menu or the Table section of the Format tab: bold, italic, underline, font, size and colour; left, centre, right or justified and top, middle or bottom alignment; a fill (or No fill); Borders (All, Outside, Inside, each side, Inside horizontal, Inside vertical, No border) with a border colour and width; cell margins; and the minimum row height and column width, with buttons to even them out. Fills, borders, alignment and margins are kept in PowerPoint files.

### Charts

Insert > Chart opens the chart editor: choose Column, Bar, Line, Area, Pie, Doughnut, Scatter, Radar or Combo; type or paste data in the grid (first column categories, first row series names; paste cells from a spreadsheet with Mod+V); add or remove rows and series; set the title, legend position, number format, data labels, gridlines, stacked and 100% stacked. The preview updates as you type. Edit Chart Data (or double-click the chart) reopens it. Charts stay native, editable charts in PowerPoint.

To link a chart to a workbook, type the full path of a .xlsx, .xlsm, .csv or .tsv file under the grid and press Link; pick the sheet and, if you like, a range such as A1:D6. The first column holds the categories and the first row the series names. A linked chart updates by itself a few seconds after the file is saved; Format > Chart > Refresh Data reads it at once and Break Link keeps the current data and stops following the file. In .pptx the chart keeps the link to the file, so PowerPoint can update it too.

### Diagrams

Insert > Diagram (or the toolbar button) opens a gallery of list, process, cycle, hierarchy, relationship, matrix, pyramid and timeline layouts with colours and styles. With a diagram selected, the toolbar shows Text pane, Layout, Reset graphic and Convert to shapes, and Format > Diagram has the same plus Change Colors and Style. In the text pane Enter adds an item, Tab and Shift+Tab demote and promote, Alt+Up and Alt+Down reorder, and Backspace on an empty item removes it; you can also type straight into a shape on the slide. Each change is one undo step. SmartArt in a .pptx you open becomes an editable diagram, and keeps its original drawing until you change it. In .pptx the diagram is saved as grouped shapes.

### Video and audio

Insert > Video or Audio places an MP4, WebM or audio file. Select it and open the Playback section on the Format tab. Trim opens the trim dialog: drag the start and end handles or type the times, click or drag on the timeline to move the playhead, use the frame buttons or the arrow keys to step one frame (Shift steps one second), and press play to check the result; Add bookmark marks the current time. Back in the panel, set Fade in and Fade out in seconds and pick a volume (Low, Medium, High or Mute). Under Start, choose whether the clip plays in the click sequence, automatically when the slide appears, or when it is clicked, then tick Play full screen, Hide while not playing, Loop until stopped or Rewind after playing as needed. In the show, Alt+End and Alt+Home jump between bookmarks.

**Poster frame**: with a video selected, choose Current frame... under Poster frame, find the frame you want and choose Use this frame; Picture... uses an image file instead, and Reset goes back to the first frame. The poster shows on the slide in the editor, in thumbnails, in the slide show and in Presenter View until the video plays. After a video ends, the poster comes back if Rewind after Playing is on, and otherwise the last frame stays; the poster is back whenever a slide is shown again. A video with no poster shows its first frame, and PNG, PDF, Copy Slide as Picture and .pptx export use that first frame for it; a poster you chose is what .pptx keeps as the video's picture and what opens again from a .pptx. A video you add gets its second frame as its poster, so a black or faded first frame does not jump at the start (Preferences > Video and Audio turns this off).

**Video player in the editor**: Video Playback > Video Player > In Editor (also in the View menu) shows each video's own play, pause and seek controls on the slide, so you can watch a clip while editing. While it is on, videos cannot be moved or edited, the In Editor button turns the warning colour and a warning sits right of the Video Playback tab, which stays open; click the warning, or double-click a video, to turn the player off. With the player off, Shift and double-click a video turns it on.

Trim, fades, volume, bookmarks and the start settings are kept in PowerPoint files.

### Arrange

Arrange holds Bring to Front, Bring Forward, Send Backward, Send to Back, Align Left, Center, Right, Top, Middle and Bottom (one object aligns to the slide), Distribute Horizontally and Vertically (three or more objects), Flip Horizontal, Flip Vertical, Rotate Right 90°, Group, Ungroup and Lock. Locked objects are skipped by Select All and marquee selection. Moving or resizing a group moves and scales everything in it.

**Selection Pane** (Arrange > Selection Pane, Alt+F10) lists every object on the slide with the front object at the top. Click a row to select it (Shift or Mod adds), double-click a name to rename it, use the eye and lock buttons to hide or lock an object (hidden objects do not show in the slideshow either), Show all and Hide all, and drag rows to change the stacking order. The Reading order view shows the order a screen reader uses, first at the top, flags objects without alt text (click the flag to add it), and dragging there changes the reading order.

**Rulers, gridlines and guides** (View > Ruler, Alt+Shift+F9; View > Gridlines, Shift+F9; View > Guides, Alt+F9): the rulers follow zoom and scroll, in inches or centimetres as set in Preferences, and shade the selection. Drag from the top ruler for a horizontal guide or the left ruler for a vertical one, drag a guide to move it, and drag it off the slide to remove it; objects snap to guides. View > Grid and Guides sets the grid spacing, Snap objects to grid, and whether smart guides show. The ruler and grid choices are remembered on this computer; guides are saved with the deck and in PowerPoint files.

### The properties panel

Two tab groups, each collapsible:

- **Format**: position, size, rotation and opacity for the selection; Autofit, Columns, Line spacing, Paragraph and Character spacing for text; shadow, glow, reflection and soft edges under Effects; Fit, Shape, the picture adjustments, Crop and Alt text for pictures. With nothing selected it says how to start.
- **Slide**: the layout grid for the current slide (click a layout to apply it), Background, Hidden, Transition (None, Fade, Push, Wipe, Split, Cover, Uncover, Zoom, Reveal, Flip, Cube, Morpher), Duration and Apply to all.
- **Design**: the current template with Change template, the theme colours (click one to change it on every slide), the heading and body fonts (pick from the list), and the slide size.
- **Animate**: add an entrance, emphasis, exit or motion path effect to the selected object, with its start (On click, With previous, After previous), duration, delay, direction and By paragraph for text. Motion paths are Line, Arc, Turn and Circle in a chosen direction, or Custom path: click points on the slide, then Enter or double-click to finish (Backspace removes the last point, Esc cancels). The path is drawn on the slide while the tab is open; Orient along path turns the object with it and Reverse direction runs it backwards. The list below shows the slide's animations in order with their click numbers; select one to edit it, move it up or down, or delete it. Preview plays them on the slide. Numbers beside objects on the slide show their order while the tab is open, and a badge marks animated slides in the slides panel. Animations are kept in PowerPoint files both ways.
- **Review**: the slide's status (Draft, Review, Changes, Approved), the open comments with their replies, a Reply box under each comment, Resolve, and a box to post a comment (Enter posts).
- **Agent**: the switch that lets outside agents edit, Copy a prompt for your agent, and an Activity list of recent agent steps.

**Arranging the panel.** The groups of tabs stack in a column, and you can put them in the order you work in.

- **Move a group.** Drag a group by its grip (the dotted handle at the left of its header) or by the bare part of the header, up or down the panel. A line labelled Move here shows where it will land. Esc cancels the drag.
- **From the keyboard.** With a group's grip or one of its tabs focused, Alt+Up moves the group up one place and Alt+Down moves it down one. Right-click a group's header for Move Panel Group Up and Move Panel Group Down, which are also in Find a Command.
- **Put tabs together, or apart.** Drop a tab on another group's header and it joins that group as a tab; pull a tab out of a group of several into a gap and it becomes a group of its own (the line then says New group).
- **It is remembered.** The order, the groups you made and where each tab lives are kept for you and come back when you reopen formdeck. View > Reset Panel Layout (also in the header's right-click menu) puts every tab and group back as it came.

- **Resize the groups.** A thin line sits between each two open groups. Drag it to share height between those two groups; the groups around them keep their size, and each group stays tall enough for its header and one row. With the line focused, Up and Down move it 16 pixels (Shift: 64), and Home and End take the upper or lower group to its smallest. Double-click the line to give that pair its default split again. Heights are kept for you like the order, and a minimised group has no line. View > Reset Panel Layout resets the heights too.

Selection Pane (Alt+F10) and the Animation pane open the tab wherever you moved it, and Minimise and Expand work on any group.

### Slide size and background

Slide > Slide Size offers Widescreen 16:9, Google Slides 16:9, Standard 4:3, 16:10, A4 landscape and portrait, Letter, Square and Story 9:16, or a custom size in inches, centimetres or points; Scale content resizes everything to the new size, Keep size leaves it. Slide > Format Background sets a solid colour, a two-colour linear or radial gradient, a picture (Fill, Fit, Stretch or Tile, with transparency) or a pattern, and can hide the layout's background graphics.

**Background in one or two clicks.** You do not need the Format Background pane for a plain colour.

- **Design tab, Background.** The button is split. The top half applies the last background colour you used (its tooltip names it; before you have used one it offers to choose a colour). The lower half opens a menu with the theme colours, your recent colours, an Opacity slider and percent field, More colours, Gradient, Picture, Format Background, Apply to all slides and Reset to layout. Pick a swatch and the slide changes at once; Undo takes it back.
- **Right panel, Format, nothing selected.** With no object selected the Format page has a Slide background row of ten theme swatches, a More cell that opens the Format Background pane, an opacity field and Apply to all slides. One click on a swatch sets the background.
- **Right panel, Slide.** The Slide page shows the current background as a chip, a switch between Solid colour, Gradient, Picture and Pattern, the opacity field, Apply to all and More. Switching the type keeps the colour and the opacity.

**Opacity.** The background colour can be translucent: the slide is drawn over white, so a half-opaque blue shows as a light blue in the editor, the slide show, thumbnails, PNG and PDF, and .pptx files keep the opacity. The Format Background pane has the same Opacity row.

**Colours and Variants (Design tab).** Colours offers nine colour schemes (Form, Harbor, Meadow, Kiln, Slate, Orchid, Tide, Citrus and Ink) and Customize colours (which opens the Design page of the properties panel to edit each theme colour); a scheme replaces the deck's theme colours in one undo step, and everything that uses theme colours follows. Variants offers four changes to the current theme colours: Light and dark (swap them), Accents shifted, Accents shifted twice and Accents reversed (reorder the six accent colours). Find a Command also lists them, as "Colours: Tide" and "Variant: Accents reversed", along with Slide Background, Apply Background to All Slides, Reset Background and Background Picture.

### Slide master

View > Slide Master edits the design every slide is built on. The slides panel lists the slide master first and its layouts under it (hover one to see how many slides use it); the status bar says Slide Master, and Close Master View in the toolbar returns to the slides.

- **The master** holds what every layout shares: the background, logos and other graphics, and the title and body placeholders. Formatting a placeholder on the master (font, size, colour, bold, alignment, bullets per list level) changes every layout and slide that has not overridden it.
- **A layout** holds its own placeholders and graphics on top of the master's. Hide Background Graphics leaves out the master's graphics on that layout; Format Background sets a background for it alone.
- **Placeholders**: Slide > Insert Placeholder adds a content, text, picture, chart, table, title, footer, date or slide number placeholder; type in a layout's placeholder to change the prompt text slides show before anything is typed. Shapes, pictures and text boxes inserted here appear on every slide that uses the layout.
- **Layouts**: Insert Layout, Duplicate Layout, Rename and Delete Layout; drag a layout up or down in the slides panel to reorder it within its master (the order is kept in PowerPoint files). Only a layout no slide uses can be deleted, and a master keeps at least one layout. The Slide tab names the selected layout or master (type to rename it), has the Hide graphics switch for a layout, and says how many slides use it.

- **Several masters**: Slide > Insert Slide Master adds a blank design, and Insert Slide Master from Template brings in another template's master, layouts, colours and fonts. Duplicate Slide Master copies the selected master and its layouts; Delete Slide Master removes it, and slides that used it move to matching layouts of the first remaining master. Preserve Master keeps a master even when no slide uses it (masters you add are preserved), and preserved masters and their slides stay when you apply another template. To change a master's colours or fonts, select it, any of its layouts, or a slide that uses it, and use the Design tab; other masters are not affected. Outside Master view, Change Template has "Add as another slide master and keep the current design". New Slide, Slide > Layout, the toolbar layout list and the layout gallery list layouts under each master's name.

Every change shows on the slides at once and is one undo step. Presenting, review status, comments, sections and the slide sorter are off while the master is open.

### Slide sorter and outline

- **Slide Sorter** (View menu, the status bar or the slides panel) shows every slide as a card. Drag to reorder, collapse sections, resize the cards with the slider, and press Enter to open the selected slide in Normal view.
- **Outline** shows each slide's title and bullets as editable text. Enter starts a new line, Tab and Shift+Tab change the level, Mod+Enter adds a slide after the current one. Double-click a slide's number to open it.

### Find and replace

Edit > Find and Replace (Mod+F) searches every text box, speaker notes included, with Match case and Whole words. Enter and Shift+Enter step through the matches; Replace changes the current one and Replace All changes them all in one undoable step.

### Collaborators

When another window, or a person on a share link, has the same deck open, you see where they are working. On the slide you are looking at, each object they have selected gets an outline in their colour with their name on it. Nothing shows for a collaborator who is on a different slide.

- **Names.** A window uses the name in Preferences > New Decks > Author. Without one it is shown as Guest and a two-digit number that stays the same for that window. Change the Author field and everyone sees the new name at once (it also becomes your name in comment mentions). A person on a share link is asked for a name when they first open the link.
- **Colours.** Each deck gives its collaborators colours (blue, green, purple, yellow, pink, cyan) in the order they appear. A person keeps their colour in that deck for as long as you have it open, including when you switch to another tab and back.
- **Coming and going.** An outline disappears when the person closes or reloads their window, leaves the deck, or switches to Home. A person who sits still keeps their outline while their window is open; one whose window has gone quiet for about 20 seconds is dropped.

### Sharing on this network

formdeck answers only the computer it runs on, and that is the default. To work on a deck with people on the same network (an office or home Wi-Fi), open File > Share Deck and tick **Allow other computers on this network**. formdeck then also listens on port 8298 (set `FORMDECK_LAN_PORT` to change it) and the dialog shows this computer's address.

- **Create Link** makes a link for this deck that **Can view**, **Can comment** or **Can edit**, and copies it. Send it to the person; they open it in any modern browser, with nothing to install. The first time, their browser asks for the name others will see beside their selection and their questions.
- People with an edit link change the deck with you live, and you see where they are working. A view link follows along but cannot change anything; a comment link can add and reply to comments only. The engine enforces this, whatever the other browser tries. View and comment links carry no speaker notes; an edit link does.
- A link opens that one deck only. It never reaches your other decks, settings, the terminal, agents, files on this computer or the chat.
- **Presenting to them.** When you start a slide show, everyone who has the deck open through a link (any of the three kinds) follows it: their window switches to the show at your current slide, moves when you move, shows your ink, laser and blank screen, and returns to the deck when you end. People who open the link mid-show join at the current slide. They can type a question, with their name, in the bar at the bottom right; it appears under Questions in Presenter View (one question every few seconds per person, up to 500 characters). Their own arrow keys only move their view until your next slide change.
- **Remove** stops a link at once and disconnects anyone using it. Unticking the switch closes port 8298 and stops every link.
- The links work only for computers that can reach this one on the network; anyone who can reach it and has the link gets the link's access, so share links as you would a key. Your firewall may ask to allow formdeck the first time.

### Sharing through a relay (optional)

For people outside your network, tick **Also share through a relay** in the same dialog, enter the relay's address and a token, and press Connect. A relay is a small server that you or your organisation run (relay/README.md in the formdeck source: one Python file, behind HTTPS); formdeck connects out to it, so nothing on this computer has to be opened to the internet. The dialog says Connected, and every link then shows two addresses: **Anywhere** (through the relay) and **This network** (when local sharing is also on). Roles, presenting and questions work the same way, and the same engine rules decide what a guest may do; the relay only passes requests along and keeps nothing. Unticking the relay, removing a link or closing formdeck stops access at once. Local-network sharing does not need a relay and stays the default.

### Comments and review status

Every slide has a review status: Draft, Review (ready for the person), Changes (changes requested) or Approved. Set it in the Review tab, the Review menu or the toolbar; it applies to every selected slide. New Comment (Alt+Mod+M) adds a comment to the current slide; type in a comment's Reply box and press Enter to answer it; Resolve hides it. Agents read and write the same comments and statuses, and they leave their work in Review for you to approve.

Type @ in a comment or reply to mention a person or an agent; arrows and Enter pick from the list, and a mentioned name can be made the assignee. The Review tab lists comments for the whole deck; Show picks All, Open, Mentions me or Assigned to me, and a resolved comment can be reopened.

Review > Activity lists every change by day with who made it (you, another window or an agent), what it was and the slides it touched; filter by person and click a line to go to the slide. Review > Compare compares the deck with a saved version or with a .pptx or .fdec file: each changed slide is listed with its differences, text changes are shown word by word, and Accept or Ignore applies or skips each one (Accept all is a single undo step).

Review > Check Deck runs the same checks agents use: text that overflows (measured on the rendered slides), text too small or too low in contrast, pictures without alt text or too low in resolution, elements off the slide or overlapping, empty placeholders and wordy slides. It gives a score and one line per issue with a fix; click a line to go to that slide and element.

### Format Painter, Header & Footer

**Format Painter** (Home > Clipboard): select an object or text and click it to copy the look, then click where to paint it once; double-click it to keep painting until Esc. Ctrl+Shift+C copies and Ctrl+Shift+V pastes formatting (also in the Format menu). Shapes carry fill, outline, effects, 3-D, text box settings and text style; pictures carry border, effects, adjustments and shape. Each paint is one undo step.

**Header & Footer** (Insert > Header & Footer): Date and time (updated automatically in a format you pick, or fixed text), Slide number, Footer text, and Don't show on title slide; Apply changes the selected slides, Apply to All the deck. They are ordinary placeholders you can move and format, and .pptx keeps them, with automatic dates as date fields.

### Macros

View > Macros (Alt+F8) lists the macros stored in the deck, with Run, Edit, Create and Delete; the Macro Editor (Alt+F11) has the code with line numbers, Run, Stop, an output console and an API reference. Macros are JavaScript and are saved in the deck (.fdec), not in .pptx; the VBA in a .pptm is listed in the import warnings and never run. A macro runs in a sandbox with no network and no access to the page, stops after 10 seconds, and all its changes are one undo step. Macros never run on open, and the first time you run macros that came from somewhere else formdeck asks you to confirm.

### Add-ins

Home > Add-ins, or the Add-ins tab (Get Add-ins, My Add-ins), opens the Add-ins dialog. **Store** lists the add-ins in the catalog with what each may do in plain words; Add shows those permissions again and asks before installing. **My Add-ins** turns each one on or off, removes it, or adds your own (Upload my add-in takes a .zip or a folder). An add-in's commands appear in the Add-ins tab and under Insert > Add-ins; a command can open a task pane at the right of the window. Add-ins run in the same sandbox as macros, with no network and no access to the page, and only with the permissions they declared: read the deck, change the deck, read the selection. Every change an add-in makes is one undo step labelled with its name. Installed add-ins live in `~/formdeck/AddIns`; each is checked against the fingerprint taken when it was installed, and one whose files changed is turned off. The catalog address is the `addins.indexUrl` setting; without a connection the Store shows the catalog that ships with formdeck. **Catalogs...** adds catalogs from other publishers (up to ten addresses): their add-ins appear in the Store with a dashed border and the publisher's address, the Add dialog warns that formdeck has not reviewed them, and they still go through the checksum, permission and sandbox checks. When an add-in id appears in both, formdeck's catalog wins. None are added by default. Writing an add-in, or publishing your own catalog: docs/ADDINS.md.

### Extensions

Form extensions are installed by FormPortal (Extensions > Manage in FormPortal opens it on formdeck's extensions) or run from a folder by form.ext while you make one. The **Extensions** menu lists every command they contribute as `Name: Title`, then Extensions Panel, Reload Extensions and Manage in FormPortal; the same commands are in Find a Command. The **Extensions panel** opens at the right of the window, where add-in task panes open (one or the other is shown). Each row has the extension's name, version, source (Catalogue, File or Development), what it may do, and its state: Ready, Needs Permission (Allow... asks you), or Refused with the reason (made for another app, needs a newer formdeck, a broken manifest). A development row shows its folder. Open shows an extension's panel as a tab beside the Extensions tab, or as a dialog, titled with the extension's name. The first time you use a version of an extension, formdeck lists what it asks for (read and change the open document, open files you choose, save files where you choose, reach the internet) and you choose Allow or Not Now; a new version that asks for more asks again. Extensions run in a sandboxed frame with no access to formdeck's page; every change one makes is one undo step labelled with its name, and they cannot run commands that cannot be undone. formdeck checks for new or changed extensions every 2 seconds while its window is in front, and on Reload Extensions. Making one: docs/EXTENSIONS.md.

### Spelling and language

Review > Spelling (F7) checks every slide, table cell and speaker note, starting from the current slide. For each word it does not know it shows the sentence, suggestions and a Change to box: Change, Change All (every occurrence in the deck, one undo step), Ignore Once, Ignore All, or Add to Dictionary. Pick the dictionary language at the top; English (United States and United Kingdom), Spanish and French are built in and work offline. Your dictionary is kept on this computer, not in the deck.

Review > Language sets the language of the selected text, the selected objects or the selected slides, or turns on Do not check spelling for them; Set as Default changes the language used for text that has none. The language travels with the text in .pptx files. The browser's own red underlines while typing follow the same language.

### Saving and versions

Decks save to the library as you work; the status bar says Saving or Saved. Save (Mod+S) also writes the deck back to the file it came from, if it was opened from one. Save As saves a copy as a .fdec or .pptx file (the browser downloads it; the desktop app asks for a path) or as a separate deck in your library. **The file name is the deck's name.** When Save or Save As writes to a new file name, the deck takes that name (without the extension) in one step: the tab, the title bar, the window title, the recent decks list and the Home page all change together. Saving over the file the deck is already linked to keeps the name. Save on a new deck that is still called Untitled deck opens the Save As picker first, so it gets a name; if the window cannot ask for a file (no file picker), it saves to the library as before. If writing the file fails, nothing is renamed. File > Save Version opens Version history: type a name (for example Before the board review) and Save a version to keep a snapshot, and the list below shows every version with its age and slide count. Restore asks twice: the button turns into Confirm restore for four seconds, and a second click puts that version back as one step you can undo with Mod+Z. Versions saved by older builds can contain two objects with the same id, which a deck no longer accepts. When you restore such a version, formdeck repairs it first and gives the later copies new ids (the first one keeps its id; a copied diagram's parts, and the animations and comment anchors of a renamed object, follow it) and the message adds "1 duplicate id was given a new one." or "N duplicate ids were given new ones." Nothing you can see changes. If the version file is missing or damaged, the dialog says it could not restore and why. Delete Deck moves a deck to the trash folder in the library.

## Keyboard shortcuts

| Group | Command | Keys |
| --- | --- | --- |
| File | Home | Alt+Mod+H |
| | New Deck | Alt+Mod+N |
| | Open | Mod+O |
| | New Window | Shift+Mod+N |
| | Close Tab | Mod+W |
| | Next Tab, Previous Tab | Ctrl+Tab and Ctrl+Shift+Tab (or Ctrl+Page Down and Ctrl+Page Up), Ctrl on every system |
| | Save | Mod+S |
| | Save As | Shift+Mod+S |
| | Print | Mod+P |
| Edit | Undo | Mod+Z |
| | Redo | Shift+Mod+Z or Mod+Y |
| | Cut, Copy, Paste | Mod+X, Mod+C, Mod+V |
| | Copy Slide as Picture | Alt+Mod+C |
| | Duplicate | Mod+D |
| | Delete | Delete or Backspace |
| | Select All | Mod+A |
| | Find and Replace | Mod+F |
| View | Zoom In, Zoom Out | Mod+=, Mod+- |
| | Fit to Window | Mod+0 |
| | Actual Size | Alt+Mod+0 |
| | Ruler, Gridlines, Guides | Alt+Shift+F9, Shift+F9, Alt+F9 |
| | Follow Agent | Alt+Shift+F |
| | Move Panel Group Up, Down | Alt+Up, Alt+Down (with a group's grip or tab focused) |
| Slide | New Slide | Mod+M |
| | Duplicate Slide | Shift+Mod+D |
| Format | Bold, Italic, Underline | Mod+B, Mod+I, Mod+U |
| | Strikethrough | Shift+Mod+X |
| | Superscript, Subscript | Shift+Mod+=, Shift+Mod+- |
| | All Caps | Shift+Mod+A |
| | Increase, Decrease Font Size | Shift+Mod+. and Shift+Mod+, |
| | Clear Formatting | Mod+\ |
| | Align Left, Center, Align Right, Justify | Mod+L, Mod+E, Mod+R, Mod+J |
| | Bullets, Numbering | Shift+Mod+8, Shift+Mod+7 |
| Insert | Link | Mod+K |
| Insert | Equation (also while typing) | Alt+= |
| Arrange | Bring to Front, Send to Back | Shift+Mod+], Shift+Mod+[ |
| | Bring Forward, Send Backward | Mod+], Mod+[ |
| | Group, Ungroup | Mod+G, Shift+Mod+G |
| | Selection Pane | Alt+F10 |
| View | Collapse or expand the ribbon | Mod+F1 |
| Review | Spelling | F7 |
| Review | Approve Slide | Alt+Mod+A |
| | New Comment | Alt+Mod+M |
| Present | From Beginning | F5 |
| | From Current Slide | Shift+F5 |
| | Presenter View | Alt+F5 |
| Help | formdeck Help | F1 |
| | Keyboard Shortcuts | Mod+/ |
| | Preferences | Mod+, |

Every shortcut can be changed: in Help > Keyboard Shortcuts, click a command's keys and press the new combination (Backspace clears it, Esc cancels). A combination another command had moves to the new one, and formdeck says which. Your changes are kept for every deck; Reset All goes back to these defaults.

Key tips reach every ribbon command from the keyboard. On Windows and Linux press and release Alt (or press F10); on any computer Help > Show Key Tips does the same. Letters appear on File (F), the Quick Access Toolbar (1 to 9) and the tabs (Home H, Insert N, Design G, Transitions K, Animations A, Slide Show S, Review R, View W, Add-ins X, Slide Master M, and two letters starting with J for the format tabs). Type a tab's letter and its commands get letters; type a command's letters to run it. A group folded into one button opens and labels its contents. Esc steps back one level, Alt or a click hides the tips.

Insert > Zoom Slider... puts a picture of another slide on the current one. In the slide show, clicking it goes to that slide, and the next advance after that slide's last build comes back; the show then carries on from where you were. In .pptx and .odp it is a picture linked to the slide.

Insert > Camera puts a round camera shape on the slide; Shape Format > Live Camera turns any selected shape into one, or back. In the slide show your camera fills the shape, mirrored like a mirror and clipped to circles and rounded rectangles; the browser or the operating system asks for camera permission the first time, and the camera is released when the show ends. Move, resize, outline and animate it like any shape. People following the show over the network, exports (PDF, pictures, video, .pptx, .odp) and the editor show the shape itself.

On the slide, without a modifier: arrows nudge the selection (Shift for 10 points) or, with nothing selected, change slides; Page Up and Page Down change slides; Home and End go to the first and last slide; Enter starts typing in the selected shape; Esc clears the selection. While typing, Mod+S and Mod+P still save and print.

## Presenting

Present in the title bar starts from the current slide; its arrow offers From Beginning, From Current Slide and Presenter View. Keys in the show:

| Keys | Action |
| --- | --- |
| Right, Down, Space, Enter, Page Down, N | next build or slide |
| Left, Up, Backspace, Page Up, P | previous |
| Home, End | first, last slide |
| a number, then Enter | go to that slide |
| B or . | black screen (again to return) |
| W or , | white screen |
| G or - | all slides grid (arrows, Enter to open, Esc to close) |
| Mod+P | pen (pick red, yellow, blue or white from the pen button) |
| Mod+I | highlighter: wide, see-through strokes (Mod+P goes back to the pen and its colour) |
| E | eraser |
| Mod+E | clear the ink |
| L | laser pointer |
| Mod+A | back to the pointer |
| S | pause or resume automatic advance |
| A | Auto-advance on or off (see below) |
| F | full screen |
| Mod+H | hide the control bar |
| J | live captions on or off |
| Esc | closes a popup, then leaves the pen or laser, then unblanks, then ends the show |

Links on slides open in the show. Videos and audio play with their start, end and loop settings. The show lays each slide out at the size of your screen, so animated pictures and groups stay sharp while they move; if that would change where a line of text breaks, formdeck keeps the old way of scaling for that slide, so text never reflows in the show. Letters can sit up to about a pixel higher or lower than in the editor.

**Auto-advance** moves a show on by itself, and it is off until you turn it on. Turn it on in the Slide Show tab (Start Slide Show group: the Auto-advance toggle, and Seconds beside it, from 1 to 600, 5 to begin with), or in the show with A or the Auto-advance button in the control bar; Presenter View has the same button, and Find a Command lists Auto-advance too. While it is on, a small meter in the bar counts down the time left, and each step (an animation build or a slide) moves on after that many seconds. A slide that has its own advance timing (Transitions > After) keeps it: that slide uses its own time. The count waits while a video or audio on the slide is playing, and while the pen, eraser, laser, zoom, a menu, the help card, All slides or the slide picker is open; it picks up with the time that was left. Any move you make yourself (a key, a click, a link) starts the count again. At the last slide the show stays on the end screen, unless Set Up Show has Loop continuously on. Your choice and the seconds are kept for you, and the audience window does not show the button. S still pauses and resumes slides that advance by their own timings.

**Presenter View** works like PowerPoint's: the audience sees only the slides, full screen, and you see everything else on your own screen. With two displays and Slide Show > Use Presenter View on (the default), From Beginning and From Current Slide start it by themselves; Alt+F5 always starts it. Your screen shows:

- the elapsed time with Pause and Restart above the current slide, and the clock on the right;
- the current slide, with the tools under it: pen and laser pointer, See all slides, Zoom into the slide, subtitles, Black or unblack, and More options; then Previous, "Slide 3 of 12" and Next;
- Next Slide at the top right and your notes under it, with the two A buttons at the lower left of the notes to make the text larger or smaller; drag the line between the slide and the notes (or focus it and use the arrow keys) to give either more room;
- Display Settings (Swap Presenter View and Slide Show, Duplicate Slide Show, Show on Another Computer) and End Slide Show along the top.

**Projectors and second displays.** Your notes go to the computer's own screen and the slides to the projector, even when the formdeck window was on the projector. In the desktop app:

- If the projector shows the same picture as your screen (mirrored, or "Duplicate" on Windows), Alt+F5 or Presenter View pulls the two apart for the show and puts them back when it ends. From Beginning (F5) and From Current Slide keep the mirrored picture and show only the slides. On Linux this needs an X11 session with `xrandr`; under Wayland formdeck asks first instead.
- If the projector drops out during the show, your notes stay on your screen, a line beside the timer says so, and the slides return when it is back.
- Swap Presenter View and Slide Show changes the two displays over; with three or more it moves the slides to the next one.

In a browser formdeck cannot change how your displays are set up. When it sees only one display it asks whether to show your notes there or only the slides, because a mirrored projector would show your notes too. The slides fill the projector from your first key press or click.

**Show on Another Computer** (Present menu, or Display Settings in Presenter View) is for a projector, TV or room computer that has its own web browser and is not joined by a cable or screen mirroring. Choose Get Address and type the address, such as `10.0.0.12:8298/482913`, into the browser there. It waits on a black screen, shows only the slides, full screen after one click, and follows your show; your notes never leave this computer. Then start the show: Presenter View opens here by itself. Both computers must be on the same network, and some campus and guest networks do not let two computers reach each other. The address works for 10 minutes and stops after ten wrong tries; a computer that is already connected stays connected until you choose Disconnect or close formdeck. It does not turn on the sharing described under Sharing on this network.

Zoom into the slide shows a box: click the part to enlarge, drag to move around, and press Esc or right-click to zoom back out; the audience sees the same zoom. Ink, the laser and blanking are mirrored to the audience. With one display, Alt+F5 (or More > Show Presenter View during a show) shows Presenter View on that display for practice, and More > Hide Presenter View returns to the slides. In the browser, formdeck asks once for permission to use your displays so it can put the slides on the second one; allow pop-ups for formdeck.

**Rehearse Timings** (Slide Show tab, or Present > Rehearse Timings) runs the show from the beginning and records how long each slide takes; at the end choose Keep timings to save them as each slide's automatic advance, or discard them. Transitions and their durations are set in the Slide tab.

**Speech Rehearsal** (Slide Show tab, or Present > Speech Rehearsal) does the same while listening to you through the subtitle recognizer, so subtitles turn on for the rehearsal. While you speak it suggests slowing down or speeding up, names filler words, and says when you read a slide's text word for word (six words in a row from the slide). At the end, beside Keep timings, it reports your pace in words per minute against the usual 100 to 165, the filler words it heard, and how often you read the slide. Filler words are known for English, Spanish, French, German, Italian, Portuguese and Dutch; pace advice is not given for Chinese, Japanese, Korean or Thai. Speech recognition often leaves out "um" and "uh", so those counts can be low. It needs Chrome or Edge, a microphone and a network connection, and uses the spoken language set in Subtitle Settings.

**Set Up Show** (Present > Set Up Show): Presented by a speaker, or Browsed at a kiosk (a kiosk show loops and moves on only by its timings, links and media; Esc still ends it). Loop continuously until Esc repeats the show; Show without narration keeps recorded voice silent; Show without animation shows every slide fully built. Show slides chooses All, a From and To range, or a custom show; Advance slides chooses Manually or Using timings, if present; and the pen colour sets the starting ink. From Beginning and presenter view follow these settings; From Current Slide plays the deck in order from where you are. The settings are kept in PowerPoint files. A From and To range skips hidden slides.

**If slides change during a show.** The show plays the slides that are left. When the slide on screen is deleted while a range or custom show is running, the show moves to the next slide of that list that still exists, or to the one before it if there is none after, and the counter ("3 / 4", "Slide 3 of 12") counts only the slides that are left. Deleting slides outside the list changes nothing, and a slide you add during the show does not join it. A custom show or range that no longer fits the deck is not silent: if the custom show is empty, the slide range plays instead; if the range is empty too, the whole deck plays, and a message in your own window says which happened (the audience window and people following over the network see no message). If every slide of the list is deleted mid-show, the same kind of message says that the range or custom show has no slides left and the whole deck plays. Set Up Show shows an out-of-date range clamped to the deck, but does not save it until you press OK.

**Custom Shows** (Present > Custom Shows): click New, type a name and click slides in the left list to add them (a slide can appear more than once, and hidden slides play when added); reorder with the arrows and remove with the cross; Copy and Delete work on the selected show; Show presents it. Custom shows are kept in PowerPoint files.

**Record** (Present > Record From Beginning or From Current Slide): click Record and, after a three-second countdown, talk and move through the slides as usual. Pause stops the clock and the microphone, Retake starts the current slide again, and the bar shows the microphone level and the time on the slide and in total. Stop or Esc saves: each slide gets its narration, as a small speaker icon at the bottom right that is hidden in the show, and its timing, in one step you can undo. Without a microphone only timings are saved. Present > Clear removes timings or narration from the current slide or from all slides. Narration plays automatically in the show and in PowerPoint.

**Subtitles**: in the show, click CC or press J and your speech appears on the slide and on the audience window. Slide Show > Subtitle Settings (also in the show's More menu) sets the spoken language, the subtitle language, the position (bottom or top over the slide, or below or above it, which makes the slide smaller to leave room), the size, and Always use subtitles. When the subtitle language differs from the spoken one, each finished phrase is translated: Chrome's built-in translator does it on your computer when it has that language pair (Download language pack fetches it), otherwise the chat model set in Preferences > Chat (an Anthropic or OpenAI key, a compatible server, or Ollama) does. A phrase shows in a lighter style until its translation arrives, and if translation fails the original text stays. With Connected agent as the chat model there is nothing to translate with, and the dialog says so. Subtitles need Chrome or Edge, a microphone and a network connection; elsewhere the button is off and says so.

## PDFs in formdeck

formdeck no longer edits PDFs; that moved to formpdf (github.com/nodemode-dev/formpdf), which views, comments, fills and signs, organizes, redacts and converts them. In formdeck a PDF is one of two things:

- **Material for a deck.** Open a .pdf (File > Open or Home > Open file) or drop one on the window and Start from your material opens with the PDF attached. Add a brief, pick a template and Draft: formdeck reads the PDF's headings, text, tables and pictures and drafts real, editable slides. Scanned PDFs without a text layer arrive as page pictures. The first time this happens a note says so.
- **Slides from PDF pages.** In an open deck, Insert > Slides from PDF Pages asks for a PDF and adds one slide per page at the end of the deck (up to 300 pages; for a longer PDF the message says "the first 300 of 301 pages" and the rest are left out), leaving you on the slide you were on: each slide shows the page as a picture fitted to the slide on white, and the page's text goes into the speaker notes, so it stays searchable and an agent can read it. The new slides start in Draft and the whole import is one Undo step. Use it when the slides must look exactly like the PDF, for example last year's talk that only survives as a handout; use the material route when you want slides you can edit. A password-protected PDF is refused; unlock it in formpdf first.

Exporting a deck as PDF and printing are unchanged (see Import, export and print).

## Import, export and print

- **Open** (Mod+O): .fdec (and older .fsld), .pptx, .potx, .ppsx, .pptm, .odp and .otp open as decks (Save writes an .odp back to its file); a .pdf opens Start from your material with the PDF attached. A toast lists anything PowerPoint content formdeck could not keep (for example ink, embedded fonts, or SmartArt, which arrives as grouped shapes). In the desktop app, double-clicking a .fdec file (or choosing Open With formdeck for a .pptx) opens it in the editor; the desktop app does not register for .pdf files.
- **Slides from PDF pages** (Insert > Slides from PDF Pages): one picture slide per PDF page with the page text in the notes (see PDFs in formdeck).
- **Google Slides**: download your presentation as .pptx and open it; to go back, export .pptx and upload it to Drive, then Open with Google Slides.
- **Export** (File > Export or the Export button):
  - PowerPoint (.pptx): editable slides for PowerPoint, Keynote and Google Slides. Fonts: choose Do not embed (the computer that opens it needs the template's fonts or substitutes similar ones), Only characters used or All characters, as in PowerPoint's Embed fonts in the file. Embedded fonts are the deck's regular, bold, italic and bold italic styles, skipped with a warning when the font's license forbids embedding. A .pptx that embeds fonts brings them in with the deck, including the compressed fonts PowerPoint and Google Slides write; a font that cannot be read is listed in the toast and the deck opens without it.
  - Template (.potx): the masters, layouts, colours and fonts.
  - OpenDocument Presentation (.odp): for LibreOffice Impress and other OpenDocument apps. It keeps masters and layouts (as master pages), text formatting, bullets and numbering, shapes, freeforms, lines and connectors, pictures with cropping, tables, charts, speaker notes, transitions, hidden slides and comments; equations become formula objects, or readable linear text inside sentences. OpenDocument cannot carry text transparency, soft edges or gradients with more than two colours. A deck with several slide masters keeps all of them: each master's name, theme (colours and fonts), background, text styles and shapes are written into the .odp, and formdeck gives them back when it opens the file, so a deck made with Paste with Source Formatting or Insert Slide Master comes back with the same masters. LibreOffice itself has no separate masters and layouts, and drops formdeck's extra marks when it saves the file; a file that LibreOffice (or another app) saved, or that never came from formdeck, opens with one master. The deck's own theme (its name, colours and fonts) and each master's preserve setting come back as well; a file without formdeck's marks takes the deck's theme fonts from its first master and the default colours. An .odp still leaves out Text Art transforms, glow and text outlines, and media trim, fades and poster frames; the slides still look right, and .pptx keeps all of it.
  - PDF: one page per slide with searchable text and an outline of slide titles. Choose All, Current, Selected or Custom slides (`1-3, 5, 8-`), Standard or High quality, and whether to include hidden slides. Publish chooses Slides, Handouts (1, 2, 3, 4, 6 or 9 per page, horizontal or vertical order, Automatic, Letter or A4 paper, with the same outline) or Notes pages; Frame slides draws a thin border. When the deck has open comments, Include comments adds each one, with its replies, as a PDF comment note on its slide. The PDF is tagged for screen readers: each slide is a section in its reading order (the order in the selection pane's Reading order view), titles are headings, bullets are lists, tables keep header cells, and pictures and charts are figures with their alt text; decorative pictures, footers and slide numbers are skipped. Add alt text to every picture before exporting. The slide itself is a picture with an invisible text layer and the fonts are not embedded, so a strict PDF/UA checker may still report issues.
  - PNG or JPEG: the current slide or all slides at 1x, 2x or 3x; several slides arrive as a .zip.
  - formdeck (.fdec): one file with every slide, picture and the template. Clean copy to share leaves out the path the deck was saved to on this computer, agent handoff notes, slide scripts that no longer match their slide, and pictures and videos no slide, layout or master uses; comments and speaker notes stay, and the open deck is not changed.
  - Video (MP4 where the browser can record it, otherwise WebM; 720p or 1080p) and Animated GIF (480, 720 or 960 px wide): seconds per slide for slides without a timing, recorded timings and narration, animations as build steps and transitions as fades. A video records in real time, so keep the window open; Cancel stops it. Hidden slides are skipped.
  - Web page (File > Export > Publish as Web Page): one .html file with every slide (or hidden slides too) that plays in any browser, offline or from any web host, with arrow keys, clicks, full screen and optional auto-advance and looping; slide text is included for screen readers. Copy Embed Code gives an iframe to paste into a page that sits next to the file. Nothing is uploaded.
  - Outline as Text (.txt) or Rich Text (.rtf): each slide's title with its bullets indented by level, optionally with the speaker notes and hidden slides; the .rtf opens in Word's outline view.
  In the desktop app exports go to a path you choose (default the Exports folder); the browser downloads them. An export to the Exports folder never replaces an earlier one: when the name is taken, the new file gets a number after the title, such as `Pitch (2).pptx`. Exporting to a file you chose yourself replaces that file.
- **Print** (Mod+P): Full page slides, Notes pages, Outline, or Handouts with 2, 3 (with lines for notes), 4, 6 or 9 slides per page; A4 or Letter paper; colour or grayscale; include hidden slides; frame slides. Choose Save as PDF in the print window for a quick PDF; File > Export > PDF gives searchable text.

## Agents

Claude Code, Codex, Cursor, Antigravity, Grok and Claude Desktop can build and edit decks through formdeck's MCP server. They work on the same deck you see, live.

### Setup

Start formdeck first (`./formdeck`). Then pick one:

- **All at once**: `./formdeck agents install` writes `.mcp.json` (Claude Code, and Grok, which reads the same file), `.codex/config.toml` (Codex) and `.cursor/mcp.json` (Cursor) in the formdeck folder and in the folder you ran it from, adds formdeck to Antigravity's `~/.gemini/config/mcp_config.json`, and installs the formdeck skills into `~/.claude/skills` and `~/.agents/skills`. `--dry-run` shows what it would do.
- **Claude Code**: `claude mcp add --transport http formdeck http://127.0.0.1:8197/mcp`.
- **Codex**: add `[mcp_servers.formdeck]` with `url = "http://127.0.0.1:8197/mcp"` to `~/.codex/config.toml`, then restart Codex.
- **Cursor**: add `{"mcpServers": {"formdeck": {"url": "http://127.0.0.1:8197/mcp"}}}` to `~/.cursor/mcp.json` or a project's `.cursor/mcp.json`.
- **Claude Desktop**: it starts local servers over stdio. In `claude_desktop_config.json` add `{"mcpServers": {"formdeck": {"command": "/path/to/formdeck/formdeck", "args": ["mcp"]}}}` with the full path to your formdeck folder.

The Agents dialog (title bar, Review > Agents and MCP, or Home) shows the same snippets with Copy buttons, the MCP address and the engine's port and library folder, and Copy a starter prompt (for the open deck, or for a new one).

### Consent

Agents can read decks, but the first time one tries to change something formdeck asks in the window: **Allow Claude Code to edit your decks?** (the title names the agent) with Allow and Not now. The same choice is a switch: **Let agents read and edit decks** in the Agents dialog, **Let Claude Code, Codex and Cursor read and edit decks** in Preferences > Plugins, and in the Agent tab. There is no separate Blocked setting; the choices are:

- **Ask** (the switch is off; the Agents dialog shows Off): the first change an outside agent tries opens the question in the window and waits up to two minutes for your answer. This is the default, and it is also where the switch goes when you turn it off: the next agent edit asks again, so turning it off does not lock agents out.
- **Allow** (the switch is on; the Agents dialog shows Allowed): agents change decks without asking, until you turn the switch off.
- **Not now** (the answer to the question): nothing changes and the switch stays off. The agent is told you did not allow it, and for the next two minutes its edits are refused without asking again; after that the next edit asks again.

Agents can always read. With no formdeck window open, an outside agent's edit is refused with a message asking you to open formdeck, because there is nobody to ask. The command line counts as an outside agent too (`./formdeck cli run` and `batch`, as `formdeck-cli`): it follows this choice and cannot change it. Claude Code started inside formdeck (its tab in the terminal dock, or the chat's Claude Code option) is not asked, because you started it there. Only the formdeck window can change the choice, and it also keeps the saved choice sealed: if the stored value is changed outside formdeck, the choice goes back to Ask and the Agents dialog says so once. An agent cannot grant itself access. The server listens on 127.0.0.1 only.

### Which window answers

Some of what an agent does needs a window: running an editor command, measuring text, drawing slide pictures for checks, exporting pictures, taking a video's poster frame. With several windows open, formdeck sends the request to the window that is showing the deck the agent named (or the deck in front), preferring the window you used most recently. A window that is showing Home is tried last.

- Requests that only read, such as drawing slides and measuring, move on to the next window if the first one does not answer in time. The wait is shared between the windows, and a window that has closed is skipped at once.
- Requests that change the deck go to one window only and are never repeated on another, so a change cannot happen twice. If that window is closed before it answers, the agent is told "The window closed before it answered."
- If a window is frozen (a stuck page, a paused debugger) and does not answer within the request's time limit (between 20 seconds and a few minutes, depending on the request), the agent is told that no window answered, and that the change may still land if the window had already started it. A window that wakes up later refuses a request the engine had already given up on, so the deck does not change after the agent was told it failed.
- With no window open, a request that needs one fails with a message asking you to reopen formdeck; a deck check falls back to the checks the engine can make without a window.

### The agent dock

The dock holds the terminal tabs, Claude Code and Chat. View > Agent Dock (Mod+` or Mod+J) opens it and closes it again, and a check mark shows while it is open; programs in its tabs keep running while it is hidden. The agent button at the right end of the title bar, just left of the gear, does the same and shows pressed while the dock is open (the Chat button in the bar is pressed only while the dock is on Chat). Help > Preferences > Agents has a Show the agent dock switch for it too; the menu, the button and the switch always agree.

- **It opens on Claude Code.** With nothing remembered, the first time you open the dock it lands on a Claude Code tab, not on Chat. If Claude Code is not installed on this computer, the dock opens a shell tab instead and shows the install command with a Copy button; sign in once by running `claude` in that tab.
- **Your own choice sticks.** Once you pick another tab (Chat, a shell, Codex, Cursor, Antigravity or Grok), the dock opens on that one next time, in this window and after a restart. New Terminal always opens a shell.
- **Coming from an earlier version.** Before 0.49.0 the dock's first-run guide opened Chat and remembered it, so most profiles hold Chat without the person having picked it. Once, the first time 0.49.0 starts, a remembered Chat is cleared so the dock lands on Claude Code. A Chat you pick after that is kept.

### Following the agent

**Follow agent** is a switch in the status bar at the bottom of the window, just left of Notes, and in View > Follow Agent (Alt+Shift+F). It is off until you turn it on, and the choice is remembered on this computer. Off, it shows as normal text, white in the dark theme and black in the light theme; on, it is drawn in the orange active colour.

- **Normal view:** as the agent edits, the window goes to the slide it is working on and selects it in the slides panel, scrolling the panel if the slide is out of sight.
- **Slide Sorter:** the slide the agent is working on is highlighted and scrolled into view; nothing is selected for you.
- **It does not take over.** While you are typing in a text box (including the speaker notes), holding the mouse down or have a dialog open, or just after a key press, the window waits and then moves once you pause; the agent's slide still gets its ring in the slides panel meanwhile, and the caret and the text you are typing stay where they are. Your own edits never move it.
- **Another deck.** If the agent works in another open deck, Follow agent switches to that deck's tab when you are idle. When you are busy, a small note at the bottom right says where the agent is working, with Go there and Dismiss; it does not move anything on the page.
- Turning it on goes to the slide the agent touched last, if there is one. The moves are not undo steps. Follow agent is off for people who join a shared deck through a link.

How the engine reports the slide to the window is described in [`docs/AGENT_FOCUS.md`](AGENT_FOCUS.md).

### Working with an agent

Ask in plain language, for example: "Use formdeck. Build an investor update from ./notes.md, ./q3.pdf and the pictures in ./shots, in the Aurora template, 12 slides." The agent ingests the files, drafts a slide script, builds the deck in the window, renders contact sheets of its slides, checks them for overflow, overlap and contrast, fixes what it finds, and leaves each slide in Review for you.

- Agent edits show in the Agent tab's Activity list, and other windows and agents on the same deck show where they are working.
- **Edit > Undo Agent Turn** takes back the agent's whole last turn (every change it made within 90 seconds of the one before) in one step. Plain Undo steps back one change at a time.
- Comments you leave on a slide reach the agent; it can reply and resolve them.
- The agent reports where its work stands in the Agent tab under Agent handoff: Working, Ready for you to look at, or a Question for you, each with a short note. Click a row to go to the slide and the check mark to mark it seen. This is separate from review, which is for people you share the deck with: the agent cannot turn review on, and when you have it on the agent can only submit slides for review, never approve them or request changes.

### Chat

The Agent tab has a chat. The assistant it talks to is your choice, shown at the top of the chat (the gear opens the settings):

- **Connected agent** (the default, no key): connect Claude Code, Codex or Cursor as in Setup (Copy a prompt for your agent or Copy MCP command), then ask it to check the formdeck chat. It reads your messages with `chat_inbox` and answers with `chat_reply`; the chat shows when it last read.
- **Language model provider**: pick OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio, or Add your own... (a name, an address, a key and a model). Test connection lists the provider's models for the Model field. OpenCode sends gpt- models to its Responses endpoint, the models its list marks Anthropic-compatible to its Messages endpoint and the rest to Chat Completions. Ollama and LM Studio take any address, on this computer or your network; keys are optional for them and for your own providers. A key is never shown again and is sent only to its own provider, over https or to this computer; it is kept in the system keychain, or where there is none in an encrypted file readable only by you, with its key kept in your user config folder. Settings and keys from earlier versions (an Anthropic key, an OpenAI-compatible address and key, an Ollama address) move into the list by themselves. Models without tool support can chat but not edit.
- **Claude Code (your sign-in)**: formdeck runs your own Claude Code with formdeck's tools only, using your Claude sign-in (run `claude` once in a terminal to sign in); no key is stored. **Continue in the terminal** opens the same conversation in a Claude Code tab of the terminal dock; **From Claude Code...** goes the other way, listing the conversations you had in Claude Code tabs (newest first) and bringing the chosen one into the chat, where your next message carries it on.

Every edit the assistant makes is an agent turn: it follows the Allow switch, shows in Activity and Undo Agent Turn takes it back. Enter sends, Shift+Enter starts a new line, Stop cancels a reply and the bin clears the conversation. Conversations are kept per deck on this computer, not in the deck file.

### The skills

`./formdeck agents install` (and `./formdeck agents sync` after an update) installs two skills:

- **formdeck-harness**, for building decks: the full loop from intake to handoff, with sub-skills for the deck director, intake reader, story architect, slide-script author (syntax and an example per layout), template curator, visual QA, review handoff and layout ideas (answering Crafter Ideas requests from the chat). PDF editing is not part of these skills; it lives in formpdf.
- **formdeck-skillset**, for developing formdeck itself.

The MCP resource `formdeck://guide` is the short guide agents read first, and the server offers a `build-deck` prompt.

## The headless CLI

`./formdeck build-deck` builds a deck from files without the window: ingest, draft (or your script), compile, export.

```
./formdeck build-deck notes.md q3.pdf shots/ --template aurora --brief "investor update" --out update.pptx
```

| Option | Meaning |
| --- | --- |
| `files` | files or folders: md, txt, pdf, docx, pptx, csv, xlsx, pictures, GIFs, meeting notes |
| `--template`, `-t` | template id (default `studio`) |
| `--title` | deck title |
| `--brief`, `-b` | what the deck is for |
| `--slides`, `-n` | target slide count |
| `--script`, `-s` | a markdown slide script to build instead of the automatic draft (pictures resolve next to it) |
| `--out`, `-o` | output file (default `<title>.<format>` in the current folder; a folder works too) |
| `--format`, `-f` | `pptx`, `fdec` or `potx` (default from `--out`, else pptx) |
| `--size` | `16:9` (default), `4:3`, `16:10`, `a4`, `letter`, `square`, `story` |
| `--list-templates` | print the templates and exit |
| `--print-script` | print the drafted slide script and exit, so you can edit it and pass it back with `--script` |

It prints each slide's layout and title, any warnings, a lint summary and where it wrote the file. The deck is not added to your library.

## Preferences

Help > Preferences (Mod+,), also the gear in the title bar. The sections sit in a rail of tabs left of the dialog (the button at its foot folds it to icons, and formdeck remembers that); click a tab to scroll to its card, and click a card's head to fold it. The tab of the card you are reading stays lit as you scroll.

- **General**: save to the library as you work; on Linux, Title Bar: Use the desktop's titlebar (on, the desktop draws the title bar and formdeck's menus sit in their own row under it; off, formdeck draws its own title bar with the menus, minimise, maximise and close); Reset All Preferences, which returns every preference kept in the window (theme, ribbon, Quick Access Toolbar, panel sizes) to how formdeck comes and reloads. Decks and the library are kept.
- **Interface**: theme, accent colour, language, and density: Compact, Standard or Comfortable, which sizes buttons, the ribbon, the title bar and the status bar.
- **Tools**: Customize the Ribbon, Customize Quick Access Toolbar and Keyboard Shortcuts open their dialogs; Icons-only ribbon and Simplified ribbon. On macOS the menus are always in the system menu bar.
- **New Decks**: default template; slide size, used when a new deck is not given one; heading and body fonts, which replace the template's theme fonts in every new deck; and the author, written into exported files and shown to collaborators as your name (see Collaborators).
- **Editing**: units (points, inches, centimetres or pixels) and what a drag box selects.
- **Video and Audio**: use the second frame as the poster of an added video (on by default; off keeps the first frame), and the video player in the editor.
- **Plugins**: let Claude Code, Codex and Cursor read and edit decks, and where Claude Code is found and starts.
- **Agents**: Show the agent dock, the same switch as View > Agent Dock and the agent button in the title bar. Show agent dock tour again brings the dock's short tour back; by itself it shows only the first time you open the dock.

## The data folder

formdeck was called formsld through 0.7.0: on first start an existing `~/Formsld` is moved to `~/formdeck` when that folder does not exist yet, and a `FORMSLD_*` setting is still read whenever the matching `FORMDECK_*` one is not set.

Everything lives in `~/formdeck` (or `FORMDECK_DATA_DIR`):

```
Decks/<deck id>/deck.json        each deck (docs/FORMAT.md)
Decks/<deck id>/thumb.webp       its Home thumbnail
Decks/<deck id>/versions/<n>.json  named versions
Decks/.trash/                    deleted decks
Templates/<template id>/template.json  imported and saved templates
Media/<media id>.<ext>           every picture, video, audio and font, named by content hash, with a .json beside it
Intake/<intake id>/intake.json   material read for drafting
Exports/                         files written by Export and by agents
settings.json                    preferences, your dictionary and chat settings
chat-keys.json                   chat API keys, readable only by you
Chat/<deck id>.json              chat conversations
engine.json                      the running engine's port and process, removed when it stops
engine.lock                      which engine of the desktop app has this folder, removed when it stops
Logs/formdeck-engine.log         the desktop app's engine log, the three before it kept beside it
```

## When something goes wrong

- **"The formdeck engine is not answering yet"** or the status bar says **Offline, reconnecting**: the engine is not running or is starting. Run `./formdeck` (or `./formdeck backend`) and the window reconnects by itself. `./formdeck doctor` shows what is missing and whether the ports are taken.
- **Port in use**: another formdeck or app is on 8197 or 5197. Stop it, or set `FORMDECK_PORT`.
- **Presenter view runs in one window**: the browser blocked the pop-up. Allow pop-ups for localhost:5197, or use the desktop app.
- **Fonts look different in PowerPoint**: fonts are not embedded in .pptx. Install the template's fonts (shown in the Design tab and the export dialog) on that computer.
- **Something was missing after opening a .pptx**: the toast lists what could not be kept. Animations, ink, embedded fonts and linked media are the usual ones; SmartArt arrives as grouped shapes.
- **An agent cannot connect**: check that formdeck is running, that the address in the Agents dialog matches your agent's config, and that Let agents read and edit decks is on. Claude Desktop needs the stdio entry (`./formdeck mcp`), not the URL. In Claude Code, `/mcp` shows the server's state.
- **An agent's edits went wrong**: Edit > Undo Agent Turn, or File > Save Version before a big request and restore it from Version history.
- **An agent says no window answered**: the window it needs is closed, frozen or busy. Reload or reopen the formdeck window; a change the agent was told had failed is not applied later (see Which window answers).
- **A pasted slide looks wrong in another deck**: plain Paste uses the destination's layouts and theme. Use Edit > Paste with Source Formatting to keep the look of the slide's own deck.
- **A table or PDF seems cut short in the draft**: tables keep 500 rows and PDF page pictures stop at page 300 (see Starting from your material).
- **The window says a part of the app could not be loaded**: press Reload in the message; your open tabs come back.
- **A PDF opens the material dialog instead of a viewer**: that is by design since 0.6.0. formdeck uses PDFs as material or as slides; to view or edit the PDF itself, use formpdf.
- **Slides from PDF Pages refuses a PDF**: if it is password protected, unlock it in formpdf first; otherwise it may be damaged. A `Pdf` folder left in the data folder by an older version is no longer used and can be moved to formpdf's folder or deleted.
