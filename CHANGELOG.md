# Changelog

Versions follow `v*.*.*` with dots. Dates are UTC. Earlier versions are described in their release commits (`git log --grep "chore(release)"`); this file starts at 0.49.0.

## 0.50.0 · unreleased

### Fixed

- Linux AppImage no longer crashes at start on Wayland desktops; it uses the system's Wayland libraries when present; FORMDECK_BUNDLED_WAYLAND=1 keeps the AppImage's own copies; deb, rpm and Flatpak are not affected.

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
