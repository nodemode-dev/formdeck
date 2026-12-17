# Manual: Import, Export and Print

Opening other people's files, sending yours, and printing. Part of the [[User-Manual]].

## Opening files

**File > Open** (Mod+O), Home > Open file, or drop a file on the window:

| File | What happens |
| --- | --- |
| .fdec (and older .fsld) | FormDeck's own deck file opens |
| .pptx, .potx, .ppsx, .pptm | Opens as a deck. A toast lists anything that could not be kept: animations, ink and linked media are the usual ones; SmartArt becomes an editable diagram. Macros in a .pptm are never run |
| .odp, .otp | Opens as a deck; Save writes the .odp back |
| .pdf | Opens the material dialog with the PDF attached, to draft editable slides |

In the desktop app, double-clicking a .fdec (or Open With FormDeck for a .pptx or .odp) opens it.

**Google Slides**: download your presentation as .pptx and open it; to go back, export .pptx, upload it to Drive and choose Open with Google Slides. The Google Slides 16:9 size is a preset.

**Slides from PDF Pages** (Insert menu): one slide per page with the page as a picture and its text in the notes, up to 300 pages, as one undo step. A password-protected PDF is refused: unlock it in FormPDF first.

## Exporting

File > Export or the Export button:

| Format | What you get |
| --- | --- |
| PowerPoint (.pptx) | Editable slides for PowerPoint, Keynote and Google Slides. Fonts: Do not embed, Only characters used or All characters |
| PowerPoint Template (.potx) | The masters, layouts, colours and fonts |
| OpenDocument Presentation (.odp) | For LibreOffice Impress; keeps masters, text, shapes, pictures, tables, charts, notes, transitions and comments |
| PDF | One page per slide with searchable text and an outline. All, Current, Selected or Custom slides (`1-3, 5, 8-`); Standard or High quality; Slides, Handouts (1, 2, 3, 4, 6 or 9 per page) or Notes pages; Frame slides; Include comments. Tagged for screen readers: add alt text to every picture first |
| Pictures (PNG or JPEG) | The current or all slides at 1x, 2x or 3x; several arrive as a .zip |
| formdeck file (.fdec) | One file with every slide, picture and the template. Clean copy to share leaves out private paths and unused media |
| Video | MP4 where the browser can record it, otherwise WebM, 720p or 1080p; records in real time, so keep the window open |
| Animated GIF | 480, 720 or 960 px wide |
| Publish as Web Page | One .html file that plays in any browser; Copy Embed Code gives an iframe |
| Outline as Text, Outline as Rich Text | Titles and bullets by level, optionally with notes |

In the desktop app exports go to a path you choose (the Exports folder by default); a name already taken there gets a number, such as `Pitch (2).pptx`. The browser downloads them. On Android, every export goes through Android's save sheet (`ACTION_CREATE_DOCUMENT`), so you pick the folder and name.

## Printing

File > Print (Mod+P): Full page slides, Notes pages, Outline, or Handouts with 2, 3 (with lines), 4, 6 or 9 slides per page; A4 or Letter; colour or grayscale; hidden slides; Frame slides. Save as PDF in the print window gives a quick PDF; File > Export > PDF gives searchable text.

## Building a deck from the command line

`./formdeck build-deck` builds a deck from files without opening the window (from a source checkout):

```
./formdeck build-deck notes.md q3.pdf shots/ --template aurora --brief "investor update" --out update.pptx
```

| Option | Meaning |
| --- | --- |
| `--template`, `-t` | template id (default `studio`) |
| `--title` | deck title |
| `--brief`, `-b` | what the deck is for |
| `--slides`, `-n` | target slide count |
| `--script`, `-s` | a markdown slide script to build instead of the draft |
| `--out`, `-o` | output file or folder |
| `--format`, `-f` | `pptx`, `fdec` or `potx` |
| `--size` | `16:9`, `4:3`, `16:10`, `a4`, `letter`, `square`, `story` |
| `--list-templates` | print the templates and exit |
| `--print-script` | print the drafted slide script and exit |

The deck is not added to your library.

## Related

[[Manual-Home-and-Decks]] · [[Renderer-and-Export]] · [[Manual-Android-and-Touch]]
