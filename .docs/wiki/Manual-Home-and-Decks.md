# Manual: Home and Decks

How to start a deck, keep several open, save them and find them again. Part of the [[User-Manual]].

## Home

Home opens when no deck is open, and from the FormDeck mark in the title bar or File > Home (Alt+Mod+H).

- **Start** offers three ways in: **Choose files** (the material dialog), **Paste text** (notes, a brief, an outline or a slide script) and **Use your agent** (the Agents dialog). **Open file** and **Blank deck** sit at the top right.
- **Back to decks** returns to the deck you came from. Alt+Left does the same, and so does Esc when nothing on Home is selected.
- **Recent decks** lists everything in your library, newest first. Hover a card for the file it is saved to.
- **Templates** shows all 67 templates with category chips and a search box. Click one, name the deck and press **Use template**, or download it as .pptx or .potx.
- The side panel reads FormDeck with "by nodemode.ai" under it, lists the decks open in this window, and has the agents row, **Local only** and **Preferences**.

Drop files anywhere on the window: .fdec (and older .fsld), .pptx, .potx, .ppsx and .pptm open as decks; a .pdf or anything else goes to the material dialog. Pictures, video and audio dropped on an open deck land on the slide.

## Starting from your material

1. **Files.** Drop or choose Markdown, text, PDF, Word (.docx), PowerPoint (.pptx), CSV, TSV, Excel (.xlsx), JSON, subtitles (.vtt, .srt) and pictures.
2. **Notes or meeting transcript.** Paste anything. A slide script with `---` between slides is used as written.
3. **What should this deck do?** Audience, goal, tone and length.
4. **Template.** Pick one; the line under the grid names its fonts.
5. **Slides** (Auto, 6, 8, 10, 12, 16 or 20) and **Size** (Widescreen 16:9, Standard 4:3, Google Slides 16:9).

Then press **Draft the deck** (Mod+Enter) for a first draft in a few seconds, or **Hand to an agent** to get a ready prompt for Claude Code, Codex or another agent. Tables keep their first 500 rows and PDF page pictures stop at page 300; the intake says so when it happens.

## Deck tabs and windows

- Each open deck has a tab; a dot means edits are still being saved. The plus opens Home on the templates.
- Close a tab with its cross, a middle click or File > Close Tab (Mod+W); File > Close Other Tabs closes the rest.
- Move between tabs with Ctrl+Tab and Ctrl+Shift+Tab, or Ctrl+Page Down and Ctrl+Page Up (Ctrl on every system), or View > Next Tab and Previous Tab.
- Each tab remembers its slide, selection, zoom and view.
- File > New Window (Shift+Mod+N) opens another window; File > Move Deck to New Window moves the open deck into one. In the browser, allow pop-ups for FormDeck. All windows share the same engine, so a deck open twice is edited live in both.

## Saving and versions

- Decks save to your library as you work; the status bar says Saving or Saved.
- **Save** (Mod+S) also writes the deck back to the file it came from. **Save As** (Shift+Mod+S) saves a .fdec or .pptx file, or a separate deck in the library. The deck takes the file's name.
- A new deck still called Untitled deck asks for a name the first time you save.
- **File > Save Version** opens Version history: type a name and press Save a version. **Restore** turns into Confirm restore for four seconds; the second click puts that version back as one step you can undo.
- **File > Delete Deck** moves a deck to the trash folder in the library.

## Where your decks live

Everything is in `~/formdeck` on your computer (or the folder `FORMDECK_DATA_DIR` names): `Decks`, `Templates`, `Media`, `Intake`, `Exports`, `settings.json`, chat conversations and logs. Nothing is uploaded. Decks from formsld (the old name, through v0.7.0) still open.

## Related

[[Manual-Editing]] · [[Manual-Import-Export-and-Print]] · [[Manual-Agents-and-Chat]]
