# Manual: Android and Touch

FormDeck on Android phones and tablets, and on touch screens and small windows anywhere. Part of the [[User-Manual]]. The technical side is on [[Android]].

## Installing on Android

Download `formdeck-<version>-android-arm64.apk` from the release and open it. It needs Android 14 or newer on a 64-bit Arm device. The Android app is new in v0.51.0 and has not yet been tried on a device for this release, so report anything that goes wrong.

## What is the same

The window and the engine are the same as on the desktop, with the engine running inside the app; your decks stay on the device. The window takes the desktop layout on a wide screen with a mouse, touch-sized controls on tablets, and the phone layout below that. The full menu row shows on every size and scrolls sideways when narrow.

## Opening and saving

- Share or open a .fdec, .pptx, .potx or .odp from another app (Files, email, a chat) and it opens as a deck.
- Every export and every file an extension saves goes through Android's save sheet (`ACTION_CREATE_DOCUMENT`): you pick the folder and the name.

## What is different

| On Android | Instead |
| --- | --- |
| No terminal tabs in the agent dock | The **Termux** tab starts Claude Code, Codex, OpenCode and Grok Build in Termux, or shows the two setup steps |
| No desktop agent programs | Every language model provider works in the chat |
| Fonts installed on the device are not used | FormDeck's bundled fonts are |
| Remove Background runs in the window | WebGPU where the device has it, otherwise the processor; the first cut takes a moment to load the model. Agents cannot use the `remove_background` tool here |

FormDeck says so where each of these is asked for.

## Touch

- Tap to select, tap again or double-tap to type, drag to move, drag a handle to resize (handles take a fingertip), pinch with two fingers to zoom and pan, press and hold for the right-click menu.
- In the slides panel, tap a slide to go to it; press and hold, then drag, to move it.
- In a slide show, swipe left or right to change slides, tap to advance, tap with two fingers (or the menu button) for the controls. Presenter View stacks the slide, the next slide and the notes on a tablet held upright.

## Small windows

From 1280 pixels the properties panel opens as a sheet over the slide (the Properties button in the status bar). Under 900 the slides panel moves to a strip along the bottom and the notes fold into a bar. Under 600, or on a phone-sized screen, FormDeck opens a viewer with swipe between slides, notes, comments, Present and an Edit button for the tablet layout.

## Related

[[Android]] · [[Manual-Agents-and-Chat]] · [[Manual-Presenting]]
