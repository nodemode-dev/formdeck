# Editing

The editor is a title bar with ten menus (File, Edit, View, Insert, Format, Slide, Arrange, Review, Present, Help), a toolbar that follows the selection, the slides panel, the slide with speaker notes under it, the properties panel and a status bar.

- **Slides panel**: click, Shift-click and Mod-click to select, drag to reorder, sections with named heads, badges for review status, comments and hidden slides.
- **On the slide**: marquee and Shift-click selection, smart guides (Alt-drag skips them), Shift keeps proportions, the round handle rotates, arrows nudge by 1 point (Shift by 10). Double-click to type; Esc finishes.
- **Text**: font, size, bold, italic, underline, strikethrough, colour, highlight, alignment, bullets, numbering, list levels, vertical alignment, autofit (shrink or grow) and columns.
- **Shapes**: the Office preset shapes in a gallery, lines and arrows, fill and outline colour from the theme.
- **Pictures**: insert, drop or paste (a picture copied from a website, or its address, pastes too; the engine fetches web addresses with `POST /api/media/from-url`: http and https only, 64 MB at most, loopback and reserved addresses refused); Fill, Fit or Stretch; square, round or circle masks; grayscale; alt text; replace. Animated GIFs play. Remove Background (Picture Format or the right-click menu) cuts the subject out with a local model and Restore Background brings the original back; the model downloads once.
- **Tables and charts**: a table picker with six styles; a chart editor for nine kinds with a data grid that takes pasted spreadsheet cells.
- **Video and audio**: MP4, WebM and audio files play in the show.
- **Arrange**: order, align, distribute, group, ungroup, lock.
- **Properties panel**: Format, Slide (layouts, background, hidden, transition) and Design (template, theme colours and fonts, slide size); Review (status and comments) and Agent (the agent switch and activity). Drag a group by its grip, or press Alt+Up and Alt+Down, to put the groups in your order; drop a tab on another group to join it. Drag the line between two groups, or use Up and Down on it, to share their height. The layout and the heights are remembered, and View, Reset Panel Layout restores them.
- **Slide background and opacity**: the Design tab's Background button sets a slide background colour in two clicks, with an opacity slider, recent colours, Apply to all slides and Reset to layout. With nothing selected, the Format page has a row of theme swatches for the same job. Colours and Variants on the Design tab switch the theme's colour scheme. Every colour picker has an Opacity row.
- **Views**: Normal, Slide Sorter (drag cards, collapse sections) and Outline (type titles and bullets, Tab to change level).
- **Several decks**: open decks sit in tabs, and New Window puts one beside another. Copy slides (Mod+C on the slides panel) in one deck and paste them (Mod+V) into another tab or window; they take the matching layouts of the deck they land in and bring their pictures, fonts, components and named styles with them. Copy Slides To on a thumbnail's menu sends the selected slides to the end of another open tab without leaving the one you are in. Copy Slide as Picture (Alt+Mod+C, Edit menu, thumbnail menu) copies the current or selected slides as a PNG for any app, and Paste places it as a picture on a slide.
- **Find and replace** across every slide and the notes, with Match case and Whole words.
- **Review**: each slide is Draft, Review, Changes or Approved; comments attach to slides and can be resolved.
- **Versions**: decks save as you work; File > Save Version names a snapshot you can restore.
- **Names**: Save and Save As give the deck the file's name, and the tab, title bar, recent decks and Home change together. Home has a Back to decks button (Alt+Left).
- **Follow agent**: a switch in the status bar, left of Notes (Alt+Shift+F, off by default). When it is on, the editor goes to the slide an agent is working on.

Every key is in the [manual's shortcut table](https://github.com/nodemode-dev/formdeck/blob/main/docs/MANUAL.md#keyboard-shortcuts) and in the app under Help > Keyboard Shortcuts (Mod+/). What is not built yet (master editing, animation authoring, table cell typing, crop handles) is listed in [PARITY.md](https://github.com/nodemode-dev/formdeck/blob/main/docs/PARITY.md).
