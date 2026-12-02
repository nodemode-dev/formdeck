# frontend HASHOUT_LOG

Living log for the formdeck frontend (called formsld through 0.7.0; entries before 40 keep that name and the fs- prefix), _v0.2.0. The code carries almost no comments; the reasons live here, anchored by file and symbol. Read the map and the TOC first.

## Org navi map

```
src/main.ts                 entry: audience window (?audience=1) or startApp
src/app.ts                  composition root: shell, menus, commands, keyboard, drop, paste, wiring
src/engine/                 model.ts (types), ops.ts (apply, touched), resolve.ts (inheritance, colours), doc.ts (DeckDoc), geometry/presets.ts
src/render/                 slide.ts (SlideView), text.ts, paint.ts, table.ts, chart.ts, fonts.ts, raster.ts (Canvas 2D display list)
src/editor/                 editor.ts, stage.ts, filmstrip.ts, toolbar.ts, inspector.ts, commands.ts, actions.ts, views.ts
src/present/                show.ts (show, presenter, audience), effects.ts (transitions, animations, morph)
src/automation/             agent-bridge.ts (window tools for agents)
src/live/socket.ts          LiveClient for /api/live
src/io/api.ts               REST helpers
src/ui/                     shell kit (dom, dialogs, menu, dropdown, commands, icons, themes, toast, colorpop) and home, dialogs-file, dialogs-insert
src/styles/                 tokens.css (the only z-index source), shell, panels, dialogs, slides, views, app-dialogs, insert-dialogs, present, review, light-mode
```

## TOC

1. Rendering in DOM, 1px = 1pt · render/slide.ts
2. Optimistic steps and rebase · engine/doc.ts
3. Raster from a display list, never foreignObject · render/raster.ts
4. Print root off-screen, not display none · ui/dialogs-file.ts
5. Template grid shared by intake and picker · ui/dialogs-file.ts
6. Slideshow layers and build state · present/show.ts, present/effects.ts
7. Outline editing by hand · editor/views.ts
8. Window tools and consent · automation/agent-bridge.ts
9. Subscribe before open · live/socket.ts
10. Placeholder fill for tables and charts · ui/dialogs-insert.ts
11. Background live preview · ui/dialogs-insert.ts
12. Inspector sections are blocks, not section buttons · styles/panels.css
13. Zero-height lines keep a 1pt box · render/slide.ts
14. Check Deck asks the engine, which asks the window · ui/check-dialog.ts
15. Opening files by path · app.ts openPaths, window.__formsldOpen
16. Typed formatting survives the save · render/text.ts readParas, inlineDelta
17. Table cells are edited in place · editor/stage.ts, render/table.ts, editor/table-edit.ts
18. The Animate tab · editor/animation-pane.ts
19. Links, spacing, effects, picture adjustments, theme editing, replies · ui/link-dialog.ts, editor/inspector.ts
20. Slide master view edits holders through slide paths · engine/holders.ts, engine/ops.ts, editor/master-view.ts, editor/editor.ts
21. Motion paths are SVG data relative to the element centre · present/effects.ts, editor/animation-pane.ts
22. Superscript, subscript and caps · editor/commands.ts, editor/stage.ts, ui/commands.ts
23. Reflections · render/slide.ts, editor/inspector.ts
24. PDF Edit tab, comment threads and find to redact · pdf/panels.ts, pdf/annotate.ts
25. Small fixes · ui/home.ts, io/api.ts, editor/inspector.ts, automation/agent-bridge.ts
26. Preset shapes are evaluated from the ECMA-376 definitions · engine/geometry/presets.ts, engine/geometry/ooxml-presets.json
27. Moving a group moves its children · editor/actions.ts
28. Zero shift on Home and in the workbench · ui/home.ts, styles/shell.css, pdf/panels.ts, styles/pdf.css, app.ts
29. Tables: border drag, cell ranges, rows that shrink · editor/table-drag.ts, editor/table-panel.ts, editor/table-edit.ts, render/table.ts
30. Drawing, connectors, rulers and the selection pane · editor/draw-tool.ts, editor/points-edit.ts, editor/connectors.ts, editor/rulers.ts, editor/selection-pane.ts, engine/geometry/path.ts, engine/geometry/connectors.ts, render/slide.ts
31. Show setup, custom shows, narration, captions and video · present/show.ts, present/steps.ts, present/recorder.ts, present/captions.ts, present/video-export.ts, present/show-dialogs.ts, present/show-commands.ts
32. PDF page layouts, reading mode, forms, stamps and compare · pdf/viewer.ts, pdf/reading.ts, pdf/form.ts, pdf/stamps.ts, pdf/compare.ts, pdf/create.ts
33. Mentions, activity and comparing decks · editor/mentions.ts, editor/compare.ts, ui/review-dialogs.ts
34. The PDF workbench became formpdf · app.ts, editor/editor.ts, editor/commands.ts, io/api.ts
35. Several masters, each with its own theme · engine/resolve.ts, editor/master-view.ts
36. Merge shapes · engine/geometry/boolean.ts, editor/merge-shapes.ts
37. WordArt as an overlay over the editable flow · render/text-fx.ts, editor/text-effects.ts, ui/wordart-gallery.ts
38. Equations as stored MathML · render/math.ts, editor/equation-editor.ts, editor/equation-commands.ts
39. Media playback and the icon library · editor/media-panel.ts, ui/dialogs-media.ts, present/media-play.ts, present/show.ts, ui/dialogs-icons.ts
40. formsld becomes formdeck · main.ts, app.ts, present/show.ts
41. The fd- prefix and .fdec files · all styles and ui modules, editor/commands.ts, ui/dialogs-file.ts, app.ts
42. Typing into what you select · editor/stage.ts, app.ts
43. Menu bar dropdowns stay under the bar · ui/menu.ts
44. Playing media in the editor · editor/media-preview.ts, editor/commands.ts, editor/toolbar.ts, editor/editor.ts
45. Toasts stack upward · ui/toast.ts
46. Selecting and editing inside a group · editor/stage.ts, editor/actions.ts, editor/editor.ts, engine/ops.ts
47. Spelling engine on nspell with lazily fetched Hunspell files · editor/spelling.ts, nspell.d.ts
48. Proofing language lives on runs · engine/model.ts, render/text.ts
49. The spelling pass rescans after every action · ui/dialogs-spelling.ts
50. Structure for the tagged PDF comes from the mounted slide · render/pdf-struct.ts, render/raster.ts, automation/agent-bridge.ts
51. Chat panel patches nodes and keeps the composer still · ui/chat-panel.ts, styles/chat.css, editor/inspector.ts
52. Contrast and names from an automated audit · styles/tokens.css, ui/themes.ts, styles/shell.css, ui/home.ts, app.ts, ui/link-dialog.ts, ui/dialogs-insert.ts, editor/inspector.ts
53. Diagrams are groups with generated children · engine/model.ts, editor/diagram.ts
54. Diagram text syncs inside Editor.apply · editor/diagram-sync.ts, editor/editor.ts, render/slide.ts
55. One 3-D renderer for text and shapes · render/fx3d.ts, render/text-fx.ts, render/slide.ts, render/raster.ts
56. Linked charts follow the file, not a timer per chart · editor/chart-links.ts, ui/dialogs-insert.ts, editor/commands.ts
57. The ribbon owns its height · ui/ribbon.ts, editor/toolbar.ts, styles/ribbon.css
58. Ribbon built on first attach, its commands in the constructor · editor/toolbar.ts, ui/qat.ts, ui/dialogs-customize.ts
59. A 3D model is a picture with a model · engine/model.ts, render/slide.ts, render/model3d.ts
60. Publishing is a file, not a service · ui/dialogs-publish.ts
61. Presenter View laid out as PowerPoint's · present/show.ts, styles/present.css
62. Which display the slides go to · present/show.ts, present/presenter-prefs.ts, src-tauri/src/main.rs
63. Zoom into the slide · present/show.ts, styles/present.css
64. Macros in a locked-down Worker, one step per run · editor/macros.ts, editor/macro-worker.ts, editor/macro-ops.ts, ui/dialogs-macros.ts, engine/ops.ts
65. Ribbon follow-ups: galleries, Format Painter, Header & Footer, crop, shape 3-D · editor/ribbon-galleries.ts, editor/format-painter.ts, editor/header-footer.ts, editor/crop-tool.ts, editor/shape-3d.ts, editor/shape-effects.ts, ui/dialogs-header-footer.ts, engine/datefmt.ts, render/text.ts
66. The status bar hears its own acks · engine/doc.ts, app.ts
67. The desktop packages · src-tauri/tauri.conf.json, src-tauri/flatpak/, .github/workflows/desktop.yml
68. Stock Images dialog · ui/dialogs-stock.ts, styles/stock.css
69. Generate and Edit with AI · ui/dialogs-ai-image.ts, styles/ai-image.css, editor/media-commands.ts
70. Subtitles with translation and docked positions · present/captions.ts, present/caption-translate.ts, ui/dialogs-captions.ts, present/show.ts, styles/present.css
71. Add-ins run in the macro sandbox with permission modes · editor/addins.ts, ui/dialogs-addins.ts, styles/addins.css, editor/macros.ts, editor/macro-worker.ts
72. The ribbon shrinks group by group · ui/ribbon.ts, styles/ribbon.css
73. Touch and narrow layouts are classes on one root · ui/responsive.ts, ui/touch.ts, styles/responsive.css, editor/stage.ts, editor/filmstrip.ts, present/show.ts
74. Bold on an empty text box · editor/commands.ts
75. The macOS desktop build and E0463 · src-tauri/Cargo.toml, setup/desktop_check, setup/desktop_build, setup/install_desktop
76. One build script at the root · build, setup/desktop_build
77. Terminal dock, command catalogue and languages · ui/terminal-dock.ts, styles/terminal.css, automation/catalogue.ts, automation/command-meta.ts, ui/command-palette.ts, i18n/index.ts, app.ts
78. The designer wishlist, as small commands · editor/font-commands.ts, editor/svg-import.ts, render/chart.ts, ui/dialogs-insert.ts, editor/animation-pane.ts, editor/format-painter.ts, editor/commands.ts, editor/outline-dialog.ts, ui/colorpop.ts, ui/report-dialog.ts, editor/credit-caption.ts
79. Components and named text styles are data, not a new element type · editor/components.ts, engine/model.ts
80. Plurals by override part, and the chat to terminal handoff · i18n/index.ts, i18n/keys/part11.json, ui/chat-panel.ts, ui/dialogs-file.ts
81. Command parameters, colour styles, the translation tool · ui/commands.ts, automation/catalogue.ts, editor/param-commands.ts, editor/colour-styles.ts, i18n/index.ts, setup/i18n_tool.py
82. From Claude Code... in the chat · ui/chat-panel.ts
83. Chart alt text from data · render/pdf-struct.ts
84. The guest window and the Share dialog · io/guest.ts, engine/doc.ts, ui/dialogs-share.ts, io/api.ts, main.ts
85. Following a show from a share link, and Questions in Presenter View · present/show.ts, live/socket.ts, app.ts
86. Words for live PDF text, and the bare picture · render/raster.ts, automation/agent-bridge.ts
87. Word widths, and the guest's name · render/raster.ts, io/guest.ts, main.ts
88. Shortcut editor, highlighter, Slide Zoom · ui/dialogs-file.ts, present/show.ts, editor/slide-zoom.ts
89. Key tips and density · ui/key-tips.ts, ui/ribbon.ts, editor/toolbar.ts, ui/themes.ts, index.html
90. Speech Rehearsal · present/coach.ts, present/captions.ts, present/show.ts
91. Design Ideas and the live camera · editor/design-ideas.ts, editor/camera.ts, present/show.ts
92. New-deck defaults, picture-filled text, macOS devices · services/templates, routers/system, ui/dialogs-file.ts, editor/text-effects.ts, render/text-fx.ts, src-tauri/Info.plist, src-tauri/entitlements.plist
93. The drag-box rule · editor/stage.ts, app.ts, ui/dialogs-file.ts
94. The sharing relay and other publishers' catalogs · relay/formdeck_relay.py, services/relay.py, services/share.py, routers/share.py, services/addins.py, ui/dialogs-share.ts, ui/dialogs-addins.ts
95. Relay streaming and the empty-body race · services/relay.py, relay/formdeck_relay.py, io/guest.ts, main.ts
96. The slide-edge line, and the relay over HTTPS · styles/slides.css, render/slide.ts, relay/formdeck_relay.py, services/relay.py, routers/share.py
97. Select first, edit on text · editor/stage.ts, app.ts, styles/slides.css, editor/editor.ts
98. Formatting the selection while editing · editor/stage.ts, editor/toolbar.ts, ui/dropdown.ts, render/fonts.ts, render/text.ts, editor/actions.ts
99. Chat in the dock · ui/terminal-dock.ts, app.ts, editor/inspector.ts, ui/icons.ts
100. Native save path, drop in the desktop window, show keys · ui/dialogs-file.ts, app.ts, present/show.ts, editor/media-commands.ts
101. The app icon redrawn as a fanned deck · assets/formdeck_mark.svg, assets/icon_src/, ui/brand.ts, public/favicon.svg, public/splash.html, src-tauri/icons/*
102. Grid, guides and smart guides as PowerPoint draws them · editor/rulers.ts, editor/stage.ts, styles/draw.css, editor/draw-commands.ts
103. Lock aspect ratio · engine/model.ts, editor/stage.ts, editor/inspector.ts
104. Review shows with company · editor/collab-state.ts, editor/inspector.ts, editor/filmstrip.ts, editor/toolbar.ts
105. Trash and a pane that stays put · ui/home.ts, app.ts, io/api.ts
106. Review is a choice, made for sharing · editor/collab-state.ts, editor/commands.ts, editor/inspector.ts, ui/dialogs-share.ts
107. Editing keys as PowerPoint maps them · editor/stage.ts, app.ts, editor/commands.ts
108. Slide show keys and picture tools · present/show.ts, editor/crop-tool.ts, ui/dialogs-compress.ts, ui/dialogs-replace-fonts.ts, ui/dialogs-file.ts
109. Export as PowerPoint lays it out; AutoFit readout · ui/dialogs-file.ts, automation/agent-bridge.ts, editor/inspector.ts, render/text.ts, editor/toolbar.ts
110. A presentation opens as itself from every door · ui/home.ts, app.ts
111. Preferences live with the engine · io/ui-settings.ts, main.ts
112. The agent hands off; people review · editor/inspector.ts, engine/model.ts, editor/stage.ts, editor/rulers.ts
113. Shapes are drawn, PDFs carry comments · editor/draw-tool.ts, editor/draw-commands.ts, ui/dialogs-insert.ts, ui/dialogs-file.ts, ui/dialogs-compress.ts, io/ui-settings.ts
114. Closing the partials from the window pass · render/text.ts, editor/stage.ts, editor/inspector.ts, editor/actions.ts, editor/points-edit.ts, editor/draw-commands.ts, app.ts, present/video-export.ts, ui/dialogs-file.ts
115. Drop anything, save anywhere · app.ts, ui/dialogs-file.ts, ui/home.ts, editor/editor.ts
116. An icons-only rail, the Quick Access Toolbar in the status bar · ui/ribbon.ts, ui/qat.ts, styles/ribbon.css, styles/shell.css, ui/key-tips.ts, editor/toolbar.ts, ui/icons.ts
117. The window takes poster frames for agents · automation/agent-bridge.ts
118. One command shape across the family · ui/commands.ts, automation/catalogue.ts, editor/param-commands.ts, editor/draw-commands.ts, ui/dialogs-insert.ts, ui/icons.ts
119. Start is a presentation, not a sparkle · ui/icons.ts, ui/home.ts
120. A dropped picture or video no longer locks the window · editor/stage.ts, styles/slides.css, src-tauri/src/main.rs
121. The owner's icon · assets/icon_src/formdeck_icon_source.png, assets/*.png, assets/formdeck_mark.svg, src-tauri/icons/*, public/favicon.*, public/icon-*.png, public/apple-touch-icon.png, public/splash.html, ui/brand.ts
122. The ribbon shrinks level by level · ui/ribbon.ts, styles/ribbon.css, editor/toolbar.ts
123. No sparkle icon · ui/icons.ts, editor/toolbar.ts, editor/media-commands.ts, ui/chat-panel.ts
124. One row grid across the ribbon, free room spread · styles/ribbon.css, styles/ribbon-galleries.css, ui/ribbon.ts
125. A drop lands under the pointer · app.ts
126. Content shows on the pasteboard · styles/slides.css
127. Home is two rows · editor/toolbar.ts, styles/ribbon.css
128. Autoplay video has no player chrome in the show · render/slide.ts
129. A video is patched, never rebuilt, and autoplay starts on its first frame · render/slide.ts, present/media-play.ts, styles/slides.css
130. The credit reads by nodemode-ai · ui/home.ts
131. Hiding the Format pane is a tab on its edge · styles/shell.css, ui/panel-group.ts
132. The menus live in the macOS menu bar on the desktop · ui/native-menu.ts, app.ts, index.html, styles/shell.css
133. Show videos open on their first frame and play from it, in every start mode · render/slide.ts, present/media-play.ts, present/show.ts, styles/present.css
134. Home's side panel resizes and collapses like the deck panes · ui/home.ts, styles/shell.css
135. A Notes button in the status bar · app.ts, editor/commands.ts, styles/shell.css
136. Videos show their first frame everywhere they play · render/video-still.ts, render/slide.ts, app.ts, present/show.ts
137. Selecting a video opens Video Playback, and the player can be turned on · editor/toolbar.ts, editor/media-commands.ts, engine/model.ts, present/show.ts
138. The desktop opens from a real splash straight into the finished app · public/splash.html, ui/dom.ts, src-tauri/src/main.rs, src-tauri/tauri.conf.json, src-tauri/Cargo.toml, src-tauri/build.rs, src-tauri/capabilities
139. A video never shows a frame other than its start frame before it plays · render/video-still.ts, render/slide.ts, styles/slides.css
140. The editor's video player locks video editing while it is on · editor/stage.ts, editor/media-commands.ts, app.ts, styles/shell.css
141. The status bar keeps Save, and Settings joins the title bar · ui/qat.ts, app.ts
142. Own names for borrowed feature labels · editor/toolbar.ts, editor/text-effects.ts, editor/design-ideas.ts, editor/slide-zoom.ts, editor/diagram-commands.ts, editor/inspector.ts, editor/ribbon-galleries.ts, ui/dialogs-diagram.ts, ui/wordart-gallery.ts, automation/command-meta.ts, i18n keys and every locale
143. Preferences take the family's layout · ui/dialogs-file.ts, ui/icons.ts, styles/app-dialogs.css, app.ts
144. The editor's player keeps Video Playback and warns beside it · editor/media-commands.ts, editor/toolbar.ts, editor/stage.ts, render/slide.ts, app.ts, styles/ribbon.css
145. Added videos get their second frame as the poster · render/video-still.ts, editor/editor.ts, ui/dialogs-file.ts
146. Crafter Ideas lists every layout; suggestions belong to the person's agent · editor/design-ideas.ts, ui/dialogs-file.ts, io/api.ts
147. The credit reads by nodemode.ai · ui/home.ts
148. Vite 8.3.5 clears the dev server's launch-editor advisories · frontend/package.json
149. The window smoke (F7) · tests/window/test_window.py
150. The splash card no longer moves while the page streams in · public/splash.html
151. build_app takes formcompiler's --config and --target · build_app
152. The Windows build stops on a failed step and names the engine for --target · setup/desktop_build.bat, backend/oc_install.bat, frontend/oc_install.bat, setup/install_desktop.bat
153. Slide fonts load without a stylesheet, so the window's own text never falls back · render/fonts.ts, index.html
154. The Help dialog and the About metadata name NodeAgentc, Inc. and the licence · ui/dialogs-file.ts, ui/native-menu.ts, src-tauri/tauri.conf.json, src-tauri/flatpak
155. README in the Form family template (Mackin's #8), merged with main · README.md, src-tauri/tauri.conf.json
156. The splash, its corners and the reveal match the Form family reference · public/splash.html, src-tauri/src/reveal.rs, src-tauri/src/main.rs, src-tauri/tauri.conf.json, src-tauri/build.rs, src-tauri/capabilities, src-tauri/Cargo.toml, ui/dom.ts
157. The Form extension host beside the add-ins · extensions/host-bridge.ts, extensions/host.ts, styles/extensions.css, app.ts, editor/addins.ts, automation/agent-bridge.ts
158. The three browser demos open inside the app · ui/demos.ts, ui/home.ts, app.ts, ui/menu.ts, styles/shell.css, scripts/demo-media.py, public/demos/
159. A closed editor lets go of everything it hooked · editor/editor.ts, editor/stage.ts, editor/rulers.ts
160. Deck tabs and more windows · app.ts, ui/tabs.ts, ui/windows.ts, ui/home.ts, ui/native-menu.ts, ui/dialogs-file.ts, editor/commands.ts, styles/shell.css, styles/tokens.css, src-tauri/src/main.rs, src-tauri/src/reveal.rs
161. Deleting slides keeps sections, comments and custom shows whole · editor/actions.ts
162. One clipboard for every deck and window · editor/clipboard.ts, editor/editor.ts, app.ts, automation/command-meta.ts
163. A tab switch keeps typing in its own deck · editor/editor.ts, app.ts, ui/home.ts
164. A blocked pop-up keeps the tab · ui/windows.ts
165. Each show talks to its own audience window · present/show.ts
166. Review follow-ups to 162 and 163 · editor/clipboard.ts, editor/editor.ts, app.ts
167. Each deck window has its own audience window · src-tauri/src/main.rs, src-tauri/capabilities/default.json
168. Files opened from the system reach a deck window after main closes · src-tauri/src/main.rs
169. Edits survive a dropped connection, exactly once · engine/doc.ts, live/socket.ts
170. The window resyncs instead of drifting · engine/doc.ts, live/socket.ts
171. New ids never collide, and a deleted deck lets go · engine/doc.ts, live/socket.ts
172. A tab comes back as it was left · app.ts, editor/editor.ts
173. Collaborators keep their place and colour across tabs · app.ts, editor/editor.ts
174. A deck deleted elsewhere closes its tab · app.ts, io/api.ts
175. Closing a window waits for unsaved edits · app.ts, src-tauri/capabilities/default.json
176. A deck keeps at least one slide · editor/commands.ts, editor/editor.ts, editor/views.ts
177. Filmstrip drags end with their strip · editor/filmstrip.ts
178. Duplicate keeps animations, and copied diagrams stay diagrams · editor/actions.ts, editor/clipboard.ts
179. The show says what it plays · present/show.ts, present/show-dialogs.ts
180. The macOS app menu follows the key window · ui/native-menu.ts, src-tauri/src/main.rs
181. The status bar and the new-tab button hold still · styles/shell.css, ui/tabs.ts
182. Pasted slides and objects fit a deck of another size · editor/clipboard.ts, editor/editor.ts
183. Paste with Source Formatting · editor/clipboard.ts, editor/editor.ts, editor/commands.ts, automation/command-meta.ts, app.ts
184. The sorter and outline views load once and fail out loud · app.ts
185. A window showing Home stops counting as looking at a deck · app.ts, live/socket.ts, ui/home.ts
186. Attaching the deck that is already attached does nothing · app.ts
187. A thumbnail drag cancels outside the strip and on Escape · editor/filmstrip.ts
188. Peers leave when they leave, stay while they stay, and have names · app.ts, live/socket.ts, editor/editor.ts, editor/stage.ts
189. The show counts what is left · present/show.ts
190. Away holds until Home closes · live/socket.ts, app.ts
191. One menu build per reason · ui/native-menu.ts
192. A drifting finger keeps its drop · editor/filmstrip.ts
193. Restore says when it repaired ids · io/api.ts, ui/dialogs-file.ts
194. Source formatting is recognised by what it looks like · editor/clipboard.ts
195. A late tool call is refused, not run · live/socket.ts
196. Renaming yourself reaches peers and mentions at once · editor/mentions.ts, ui/dialogs-file.ts, app.ts
197. Panes act on the deck in front · editor/editor.ts, app.ts, ui/dialogs-diagram.ts, ui/dialogs-insert.ts
198. Every duplicate moves, children included · editor/editor.ts
199. Copy, cut, delete and duplicate follow the pane you are in · editor/editor.ts, editor/commands.ts, editor/views.ts
200. A failed views chunk recovers, and Reload brings the tabs back · app.ts, ui/toast.ts
201. Text in a flipped shape is never mirrored · render/slide.ts
202. Reload never strands the window; arrows follow the pane · app.ts, editor/editor.ts, editor/stage.ts, editor/selection-pane.ts
203. A deck opened at start keeps its tab title · app.ts
204. A locked element lets clicks through · styles/slides.css
205. Outside changes show in a text box that is open for editing · editor/stage.ts
206. A colour picked while editing is kept, and a caret colours the whole box · render/text.ts, editor/stage.ts

## 1. Rendering in DOM, 1px = 1pt · _v0.2.0 (render/slide.ts SlideView)

A slide is `.fs-slide > .fs-slide-inner`, the inner box laid out in points and scaled by one transform, so text measures exactly as it will print. Shapes are inline SVG from the 187 presets (entry 26); text is HTML so the browser does line breaking, and autofit writes one `--k` scale per text box. `update(touched)` patches only elements named in the step (box-only for x, y and rotation; images swapped in place) so agent edits never rebuild a slide.

## 2. Optimistic steps and rebase · _v0.2.0 (engine/doc.ts DeckDoc)

The engine is authoritative. A window applies its own step at once and keeps it pending; a foreign step that arrives first is applied after undoing the pending ones, which are then re-applied. A rejected step brings a fresh snapshot.

## 3. Raster from a display list, never foreignObject · _v0.2.0 (render/raster.ts)

WebKit taints a canvas that draws SVG with foreignObject, so the slide is rendered offscreen and read back as a display list: backgrounds from the model, SVG geometry and charts as images (chart text removed and drawn with fillText because SVG images cannot use the page's web fonts), pictures with their crop and filters, text line by line from Range rects with the baseline from fontBoundingBox metrics. Each line also becomes a text item for the PDF's searchable layer. Transforms are read from the computed style and cleared while measuring. WebKit lacks `ctx.filter`, so brightness, contrast, saturate and grayscale are applied per pixel there. Shadows are mapped through the element matrix because canvas shadows ignore transforms.

## 4. Print root off-screen, not display none · _v0.2.0 (ui/dialogs-file.ts printDeck)

Autofit needs real layout, so `#fs-print-root` sits off-screen with visibility hidden and becomes visible only under `@media print`. `contain: strict` on print pages stops Chrome shrinking notes and handout pages to about 0.88x; print forces a light colour scheme so page margins do not print dark.

## 5. Template grid shared by intake and picker · _v0.2.0 (ui/dialogs-file.ts TemplateGrid)

One grid mounts every card once and filters by hiding; previews load lazily into reserved 16:9 boxes and rescale on resize instead of remounting. Default template order: the argument, the Preferences default, the last used, then the catalog default.

## 6. Slideshow layers and build state · _v0.2.0 (present/show.ts, present/effects.ts)

Two fixed layers and a stash; SlideViews for previous, current and next are cached and only moved between layers, and the next slide's pictures are decoded before a transition starts, so advancing never shows a blank frame. Animations use the individual `translate`, `scale` and `rotate` properties so they compose with an element's own rotation and flip. Build state is recomputed from the step list on back, jump and live edits rather than replayed. Transition `dir` is the direction of motion, as in OOXML. Presenter and audience windows sync over a BroadcastChannel with echo guards; either can drive.

## 7. Outline editing by hand · _v0.2.0 (editor/views.ts AltViews)

Enter, Backspace and Delete in the outline are handled manually so Chrome never inserts styled spans when lines merge. A focused row is never repainted from remote steps (except after its own undo). Commits debounce 400 ms with coalesce key `outline:<slideId>`.

## 8. Window tools and consent · _v0.2.0 (automation/agent-bridge.ts)

render_slides, measure, export_raster, focus and consent run in the window because only the window has fonts and layout. Heavy jobs share one queue. Concurrent consent requests share one dialog. Thumbnails upload as WebP, falling back to JPEG where WebP encoding is missing, and skip when slide 1 is unchanged.

## 9. Subscribe before open · _v0.2.0 (live/socket.ts LiveClient connect)

`open()` right after `connect()` used to hang: the subscribe was neither sent nor queued while connecting. onopen now subscribes every open and waiting deck.

## 10. Placeholder fill for tables and charts · _v0.2.0 (ui/dialogs-insert.ts insertTable, chartDialog)

A new table or chart takes over an empty tbl, chart or obj placeholder (its ph, slot, position and stacking), so the prompt disappears; tables keep the placeholder's width with 32 pt rows.

## 11. Background live preview · _v0.2.0 (ui/dialogs-insert.ts backgroundDialog)

The dialog sits at the right edge without a blurring scrim so the slide stays visible, and each change is a step with coalesce key `bg`; Apply with no change writes nothing, so the slide stays linked to its layout background.

## 12. Inspector sections are blocks, not section buttons · _v0.2.1 (styles/panels.css .fs-insp, editor/inspector.ts)

The family stylesheet defines `.fs-prop-section` as a 28 px collapsible header button and `.fs-panel-title` as a pill, while the inspector uses them as section containers and labels, so sections were clipped to one row and the Review panel overlapped itself. Rules scoped under `.fs-insp` turn them into stacked blocks with quiet uppercase labels, and add the missing layout grid, comment box and template label styles. The comment list no longer overwrites each row's reply count after patching.

## 13. Zero-height lines keep a 1pt box · _v0.2.1 (render/slide.ts shapeSvg)

Chrome does not paint an SVG whose box rounds to zero, so horizontal and vertical lines and connectors were invisible in the editor while the raster export drew them. Line geometry now gets at least a 1 pt box with overflow visible. Numbered bullet labels (`.fs-bu`) no longer wrap at small scales.

## 14. Check Deck asks the engine, which asks the window · _v0.2.2 (ui/check-dialog.ts, editor/commands.ts check-deck)

The dialog posts to `/api/decks/{id}/check`; the engine runs the same lint agents get and, when a window is connected, calls that window's `measure` tool over the live channel so overflow is measured on rendered slides rather than estimated. The round trip through the engine keeps one lint implementation for people and agents. Rows are patched by key, and clicking one selects the slide and element. Flip Horizontal, Flip Vertical and Rotate Right 90° are plain set ops on `flipH`, `flipV` and `rot`. The status bar's agent indicator shows the last agent step's label for eight seconds.

## 15. Opening files by path · _v0.2.2 (app.ts openPaths, pdf/workbench.ts WorkbenchOptions.path)

The desktop shell passes files it was asked to open as repeated `?open=` parameters on the first load, and later through `window.__formsldOpen(paths)`. Decks go through `/api/open-path` into the editor, PDFs through `/api/pdf/open-path` into the workbench. The query is cleared with replaceState so a reload does not import the file again.

Moved to formpdf in 0.6.0: the PDF half of this entry; the desktop shell no longer hands formsld .pdf paths (see 34).

## 16. Typed formatting survives the save · _v0.3.0 (render/text.ts readParas, inlineDelta, cssHex)

Bold, italic, colour and the rest applied while typing (execCommand with styleWithCSS) showed on screen but were dropped on commit, because readParas took each run's style from the model and ignored the DOM. Every rendered run now carries its rendered CSS in `data-s`; readParas compares the run's live inline style with that and turns each difference into run properties, including a removed property (Chrome un-bolds by deleting `font-weight` rather than writing `normal`). Nested spans, `<b>`, `<i>`, `<u>`, `<s>`, `<font>` and `<a href>` are read as well, so links typed with createLink become `Run.link`. Verified: toggling bold three times across reloads stores `b: false`, `b: true`, `b: false` and renders 400, 700, 400.

## 17. Table cells are edited in place · _v0.3.0 (editor/stage.ts beginCell, stepCell, commitCell, setCells; render/table.ts tableGrid; editor/table-edit.ts)

Cell editing reuses `SlideView.editingId`, so the table node is not repainted while typing and moving between cells only moves contenteditable. Coverage of merged cells is computed from spans, clamped, as the pptx writer does, so bad data never shifts cells; spans are `[columns, rows]` as FORMAT.md says. The first click on a table selects the table (drag still moves it, Delete still deletes it); a second click selects cells; grips outside the edges move a selected table. Table commands build the desired table and diff it per cell, so concurrent edits elsewhere survive. A capture-phase key listener handles Enter, F2, Delete, arrows and Esc on selected cells before the global handler would nudge or delete the table.

## 18. The Animate tab · _v0.3.0 (editor/animation-pane.ts AnimationPane, hasAnimations)

All edits are ops on `slides[{id}].animations`, patched by key. Stage order badges come from one generated stylesheet keyed by `data-id`, because painting resets element classes; they show only while the tab is visible. Preview holds hidden states with zero-length animations and cancels everything at the end, so nodes return exactly to their painted state. Durations are stored explicitly and reset with the effect only while still at the old default.

## 19. Links, spacing, effects, picture adjustments, theme editing, replies · _v0.3.0 (ui/link-dialog.ts, editor/inspector.ts)

The link dialog saves the editing selection before it takes focus and restores it before `createLink`; with no text selected, or with objects selected, the link goes on the element instead. Spacing uses `paraStyleOps` and `runStyleOps` (an empty choice clears back to the template). Effects use four shadow presets, three glow sizes and a soft-edge slider; reflection came in 0.4.0 (entry 23). Picture sliders apply live with a coalesce key per control, and the change event skips range inputs so a drag is one undo step. Theme colour swatches are built once and patched; a pick writes `theme.colors[slot]` as hex. Fonts load with ensureFont before the theme step so the change lands without a font swap. Replies insert into `comments[{id}].replies` and render as a patched sub-list.

## 20. Slide master view edits holders through slide paths · _v0.4.0 (engine/holders.ts, engine/ops.ts setHolderResolver, editor/master-view.ts, editor/editor.ts enterMaster, setHolder)

Every editor command builds ops with `slidePath` and `elPath`. In master view `setHolderResolver` maps an id to `layouts` or `masters`, so the same commands write to the holder with no second code path, and `ed.slide` returns a slide-shaped stand-in for the holder so the stage, inspector and dialogs need no branches. Text typed into a master placeholder is not kept as text: `holderOps` turns run and paragraph formatting into `textStyles` (master) or `lstStyle` per level (layout) and typed text on a layout into the placeholder prompt, so slides inherit it the way PowerPoint does. Slide-only fields (layout, notes, transition, animations, review) are dropped from holder ops. `gateSlideCommands` wraps the enabled check of slide-only commands rather than editing each one, and routes Delete to `deleteLayout`. The Animate and Review panels get `fs-insp-off` (contents hidden, a note shown by `::before`) so their space is kept and nothing rebuilds on the way in or out. Holder paints in `SlideView.updateHolder` use the same per-element hash keys as slides, so a master change repaints only the affected nodes on each visible slide.

## 21. Motion paths are SVG data relative to the element centre · _v0.4.0 (present/effects.ts defaultPath, pathFx, motionFor; editor/animation-pane.ts beginDraw)

`Anim.path` is SVG path data in points from the element's centre, the same frame PowerPoint uses once its slide-fraction coordinates are scaled. Presets (line, arc, turn, circle by direction) are generated by `defaultPath` from the slide size and only stored when drawn. Playback samples the path once per distinct `d` with an off-screen SVG path (cached, capped at 200) into 30 to 60 keyframes of `translate`, with `rotate` from the smoothed tangent when Orient along path is on. Consecutive paths on one element chain: `motionFor` carries each path's end offset into the next so a second path starts where the first stopped. The path overlay is one SVG layer patched per animation id; drawing a custom path is a click-per-point mode on that layer with Enter, double-click, Backspace and Esc.

## 22. Superscript, subscript and caps · _v0.4.0 (editor/commands.ts scriptToggle, capsToggle; editor/stage.ts editFormat; ui/commands.ts CODE_KEYS)

While typing, superscript and subscript go through `execCommand` like bold, and `inlineDelta` reads `vertical-align` back into `Run.sup` and `Run.sub`; with objects selected they are run style ops over whole text. Caps always end the edit first because `text-transform` is not something execCommand can toggle on a selection. Subscript is Shift+Mod+- because Mod+- is zoom out; CODE_KEYS gained the punctuation codes so Shift+Mod+. and similar keys match on layouts where Shift changes the character.

## 23. Reflections · _v0.4.0 (render/slide.ts boxStyle, editor/inspector.ts refl)

Reflections render with `-webkit-box-reflect` and a linear mask whose stop is the reflection size, so no extra node is created and nothing repaints beyond the element's style. Chrome, Edge, Safari and the Tauri webviews (WebKit and WebView2) all support it. The control offers three sizes (Tight, Half, Full) and maps an imported value to the nearest one.

## 24. PDF Edit tab, comment threads and find to redact · _v0.4.0 (pdf/panels.ts syncAnnots, syncCrop, header and footer preview; pdf/annotate.ts crop tool)

Header and footer preview is a fixed-size miniature page whose six slots are patched as the fields change; tokens are inserted at the caret. The crop box is one overlay rectangle shared by typed margins and the drawn tool, kept in sync both ways by `syncCrop(source)`. Comment threads are keyed rows patched in place: replies and a status picked before Apply stay pending in the panel and are written with the comment. Find to redact lists matches with their context; Mark ticked adds the ticked matches to the marked areas, which Apply redactions removes later, and Redact all matches sends every match and marked area to the engine at once.

Moved to formpdf in 0.6.0: this code left formsld with the workbench (see 34).

## 25. Small fixes · _v0.4.0 (ui/home.ts, io/api.ts DeckSummary.thumb, editor/inspector.ts docOff, automation/agent-bridge.ts)

Home asked for thumbnails that did not exist yet and logged a 404 per new deck; the library now says whether `thumb.webp` exists and the card keeps its placeholder until one does. The layout cards in the Slide tab refresh when layouts, masters, the theme or the size change, so master edits show there at once. Agent thumbnails include the masters in their signature, so a master edit re-renders them.

## 26. Preset shapes are evaluated from the ECMA-376 definitions · _v0.5.0 (engine/geometry/presets.ts, engine/geometry/ooxml-presets.json)

The 187 DrawingML presets live as data: `presetShapeDefinitions.xml` from ECMA-376 Part 1, re-encoded as compact JSON (avLst, gdLst, ahLst, cxnLst, rect, pathLst) and imported with `?raw`, parsed once on first use. `presets.ts` is an interpreter: built-in guides (w, h, ss, wd2, cd4 and the rest), the 17 formula operators with angles in 60000ths of a degree and guarded division, paths in their own `w`/`h` space scaled at output, and `arcTo` converted from the spec's visual angles to the ellipse's parametric angles (`toParam`) before cubic Beziers of at most 90 degrees. Fill-none paths are emitted last so stroke-only detail (chartPlus, arcs, brackets) draws over the fill. Handles are solved, not projected: `solve(px, py)` minimises the distance from the handle's evaluated position to the pointer over each referenced adjust value (sampled, then Newton and golden-section refined; coordinate descent for XY and polar pairs), so nonlinear, pinned and two-axis handles all map back exactly; `handleAdjust` returns every key the handle drives and the stage uses it, which replaced the callout special case. star24 and star32 reference `ssd2` as an adjust limit, a known erratum, read as 50000. Connection sites come out in PowerPoint's order, so connector glue indices match files.

## 27. Moving a group moves its children · _v0.5.0 (editor/actions.ts setFrameOps, childFrameOps)

Group children are stored in slide coordinates, so a group move or resize must rewrite them: `childFrameOps` maps every descendant from the old group frame to the new one (translate and scale, recursing into nested groups, adding `pathSize` to freeforms on first scale) in the same step as the group frame.

## 28. Zero shift on Home and in the workbench · _v0.5.0 (ui/home.ts, styles/shell.css, pdf/panels.ts, styles/pdf.css, app.ts status bar)

Measured under 4x CPU and 1.5 Mbps: the Recent decks row holds one skeleton card until the library arrives (the row is clipped to one line, so the reserved height is exact at any width) and an empty card replaces it when there are no decks; deck cards now get their title and meta when created (patchList only calls update on existing nodes, so first renders were blank); category chips render from the known categories at once with fixed-width counts; template previews mount after their fonts load; the Home title, the nav count badges, the workbench document name and its status count have reserved boxes; the Document properties list keeps all fifteen rows and patches values; the status bar agent indicator sits after the hint so its appearance moves nothing. The toolbar layout list rebuilds its options when the layout order or names change.

Moved to formpdf in 0.6.0: the workbench half of this entry (pdf/panels.ts, styles/pdf.css); the Home and status bar parts stay.

## 29. Tables: border drag, cell ranges, rows that shrink · _v0.5.0 (editor/table-drag.ts, editor/table-panel.ts, editor/table-edit.ts, render/table.ts)

The frame height is measured from the first row's top to the last row's bottom, not `table.offsetHeight` (collapsed borders make the box 1 pt taller and the frame would creep), and the frame op travels with the edit's coalesce key so both land in one undo step. Row `h` is a minimum as in PowerPoint; rendering uses max(h, content). With collapsed borders CSS gives `none` the lowest priority, so each shared edge is resolved once (an explicit line wins; on disagreement the cell on the left or above wins) and drawn identically on both cells; the pptx writer writes the resolved line on both cells. Existing text commands are wrapped after registration (`registerCellFormat`, guarded by a WeakSet) so they act on a cell range when a table is selected. While a cell is edited, cell-level changes copy only `style` and `class` from a fresh `tableHtml` onto the live nodes, keeping the caret. Border drag listens on the stage root in the capture phase and only takes the gesture within 4 screen px of a border; the preview patches `col` widths and `tr` heights and restores them before the single apply. Empty cells draw one empty line in every mode.

## 30. Drawing, connectors, rulers and the selection pane · _v0.5.0 (editor/draw-tool.ts, points-edit.ts, connectors.ts, rulers.ts, selection-pane.ts; engine/geometry/path.ts, connectors.ts; render/slide.ts)

A freeform's outline is drawn in a fixed box (`pathSize`, like OOXML `a:path w h`) and stretched to the frame, so resizes never rewrite the path; custom outlines fill even-odd so holes survive Edit Points. Glue lives in a transformer: the stage wraps `ed.apply` with `glueOps`, so any change to a glued shape's frame, rotation, flip or geometry gets reroute ops appended in the same apply, with no per-command code; moving a connector alone frees its ends, and edits that set glue on purpose carry an explicit `conn` op. Elbow routing follows PowerPoint's bentConnector3 and falls back to bentConnector4 or 5 when the target side faces away. Copy, paste and slide duplicate remap glue between the copies. Rulers are canvases; grid, guides, drawing preview and point editing are their own layers patched in place. Selection pane rows are patched by id and reordered with a FLIP transform in a fixed-height list. Slide groups take the class `fs-grp` (not `fs-group`, which panel CSS styles) and only their children take clicks.

## 31. Show setup, custom shows, narration, captions and video · _v0.5.0 (present/show.ts, steps.ts, recorder.ts, captions.ts, video-export.ts, show-dialogs.ts, show-commands.ts)

A custom show can repeat a slide, so the show tracks a position in its playlist, not a slide id, and `goto` messages carry the position for the audience window; jumping outside the list continues in deck order. Narration is recorded per slide visit with MediaRecorder and saved as 24 kHz mono WAV (`toWav`), because PowerPoint cannot play webm or opus; slide time is measured from the same clock automatic advance uses, and `mediaEnter` now runs right after the transition so narration does not wait behind automatic builds. In-order click timings become after-previous delays (`retime`) when no build is by paragraph. Captions sit inside the show frame so they scale with the slide; recognition runs only in the presenter window. Morph adds the motion-path end offset (`displaced`) to the old frame. Video export rasterises each build state once to JPEG, replays them on a canvas through `captureStream(30)` on the AudioContext clock so narration stays in sync, and keeps frame sizes even for H.264; the GIF is built by the engine from key frames, which blends the fades.

## 32. PDF page layouts, reading mode, forms, stamps and compare · _v0.5.0 (pdf/viewer.ts setLayout, reading.ts, form.ts, stamps.ts, compare.ts, create.ts)

Paged layouts hide other pages with `.is-off` instead of removing nodes, so the page virtualisation and canvas eviction keep working; two-up layouts are a CSS grid justified towards the gutter, with the cover option shifting parity. Reading mode reserves each page section at the average height of the first chunk, stays hidden until the target page arrives, and compensates scrollTop for sections filled above the viewport (CSS scroll anchoring is off because WebKit lacks it). Read aloud speaks one sentence per utterance (Chrome cuts long ones) and highlights through the same text-layer ranges Find uses. Stamps keep their aspect on resize because their text is fitted to the box; the window SVG and the engine's appearance stream share their geometry constants. Form drafts are applied by `flush`, so Save writes them; Compare is read-only and never flushes staged comments. The Edited badge toggles visibility, not `hidden`, so the centred title never moves.

Moved to formpdf in 0.6.0: this code left formsld with the workbench (see 34).

## 33. Mentions, activity and comparing decks · _v0.5.1 (editor/mentions.ts attachMentions, editor/compare.ts compareDecks, acceptAll, wordDiff, ui/review-dialogs.ts ActivityDialog, CompareDialog)

The mention popup listens in the capture phase and calls `stopImmediatePropagation` on the keys it owns, so Enter picks a person instead of posting the comment and the arrows never reach the slide. The comment list is deck-wide so a mention on another slide is visible. Compare pairs slides by id only when at least 60% of the paired titles agree; otherwise it aligns by a longest common subsequence of slide content, because a .pptx round trip renumbers ids. Object names are ignored in the diff since import renames them. Accept ops are computed when Accept is pressed, against the deck as it is then, and Accept all is one apply, so it is one undo step. Gaps: the person's name is cached until reload; animations, comments and sections are not compared; comments on removed slides show as "Removed slide".

## 34. The PDF workbench became formpdf · _v0.6.0 (app.ts openFiles, pdfMaterialNote; editor/editor.ts insertPdfPages; editor/commands.ts insert-pdf-pages; io/api.ts pdfPages)

formsld is a slides product again: the workbench (src/pdf, styles/pdf.css, the Home entries, File > Open PDF Workbench, the pdf-only icons and pdfjs-dist) moved to its own repo, formpdf, so each app has one job and its own release pace. A PDF that is opened or dropped now goes to the intake dialog with the other material files of that drop, never with decks that were opened from the same drop; the first time, a toast says PDFs are material and points to formpdf, remembered in localStorage and harmless when storage throws. Insert > Slides from PDF Pages is the one PDF feature kept, because turning a handout into presentable slides is a deck task: the engine renders the pages into the media store and returns their sizes and text, and the window builds every slide (blank layout, white background, master shapes hidden, the page fitted with contain, the text in the notes) as one apply at the end of the deck, so it is one undo step. The slides go at the end and the selection stays where it was because the import finishes long after the click: inserting after the current slide pushed every later thumbnail down and selecting the new slides resized the toolbar's layout select, both measured as layout shift under throttling, while appended thumbnails are new nodes and move nothing. For the same reason there is no "reading" toast before the result (two stacked toasts resize the toast root); the cursor shows progress instead. The engine returns data rather than slides so ids come from the open deck and the import works on a deck with live peers. The command is enabled only in slide view (not in the master view).

## 35. Several masters, each with its own theme · _v0.7.0 (engine/resolve.ts themedDeck, slideTheme, masterOfSlide; editor/master-view.ts registerMasterCommands, editorTheme, themeOps, layoutMenuItems)

Rendering swaps `deck.theme` for the slide's master theme on a shallow copy of the deck per update rather than threading a theme through every paint helper; the copy is fresh on each call, never cached, so it cannot go stale. `deck.theme` is always the first master's theme; added masters carry their own `theme`, a master without one shares `deck.theme`, and deleting the first master promotes the next one's theme and freezes a copy for masters that had none. Master view gives the banner name and status text fixed widths so switching holders after the async plan request never moves the Close button. Masters are added, duplicated and deleted through ops the engine plans (`POST /decks/{id}/masters/plan`) and the window applies as one step.

## 36. Merge shapes · _v0.7.0 (engine/geometry/boolean.ts flatten, mergeRegions; editor/merge-shapes.ts mergeShapes)

The boolean is our own: polygon-clipping pulls in an Unlicense dependency and clipper2-js declares Angular as peers. It builds a planar arrangement: curves flattened at 0.04 pt, every segment cut at every crossing including collinear overlaps, endpoints snapped to 0.001 pt, each unique edge classified by testing a point a hair to each side against every original shape (even-odd per preset path), and boundary edges linked into loops by the most-inward turn, which handles shared edges, T-junctions and nested holes without special cases. Runs between corners are refitted with `fitCurve` at 0.08 pt so circles come back as Beziers. Subtract and the result's formatting follow selection order (a marquee gives back-to-front); the result takes the first shape's z position; `ph`, `rot` and `adj` are dropped, text stays on the first piece, and the first shape's animations move to the result.

## 37. WordArt as an overlay over the editable flow · _v0.7.0 (render/text-fx.ts drawTextFx, paintTfx; editor/text-effects.ts TextFxPanel, WarpHandles, applyRunFx; ui/wordart-gallery.ts)

When a box has a warp or any run has effects, the HTML flow stays the editable, measured truth but is hidden with `visibility:hidden`, and an absolutely positioned `svg.fs-tfx` draws each glyph with a matrix taken from the flow's own Range rects, rebuilt in `SlideView.fit` and replaced only when its hash changes. While typing, `:has(> .fs-flow[contenteditable=true])` swaps back to the flow, which carries CSS look-alikes, so stage, readParas, lint and autofit were untouched. Measuring clears ancestor transforms up to `.fs-slide-inner` and restores them in the same task. Envelope warps map each glyph by a local affine fit of top(u) + v(bottom(u) - top(u)) using arc length along each path; follow-path warps keep the font size and sit the baseline on the path; both were checked against LibreOffice's own PowerPoint emulation. Outlines paint stroke first (`paint-order: stroke`) because the bundled fonts have overlapping contours that show inner lines under a centred stroke, a deliberate departure from PowerPoint. The panel captures the editing selection on pointerdown because focus moves to it, then splits runs at the character offsets and restores the selection.

## 38. Equations as stored MathML · _v0.7.0 (render/math.ts mathHtml, safeMathml; editor/equation-editor.ts askEquation; editor/equation-commands.ts registerEquationCommands)

An equation run stores both `tex` and `mml`; the window renders the stored MathML synchronously, so Temml loads only when the dialog opens and nothing re-renders after load, and the engine fills `mml` for agent and imported equations. Display equations use `displaystyle="true"` on the root rather than `display="block"`, so they stay inline-level (paragraph alignment applies) while limits still stack. `mml` is whitelisted element by element because decks and agents can write arbitrary strings into it. The math span is `contenteditable=false` and carries its run JSON so `readParas` rebuilds it exactly. Inline insertion counts caret units (a math span is one), commits, applies the split as an op, then restarts editing after the equation, so the DOM is never patched while the stage owns the flow; double-click and Alt+= are capture listeners, so stage.ts did not change.

## 39. Media playback and the icon library · _v0.7.0 (editor/media-panel.ts MediaPanel; ui/dialogs-media.ts MediaDlg; present/media-play.ts preparePlayback; show.ts stepsFor, stepMedia; ui/dialogs-icons.ts IconsDlg)

Clips in the click sequence become empty steps appended after the slide's animation steps and tagged in a WeakMap, so steps.ts did not change; advancing plays the clip and stepping back pauses and resets it. Any seek clears a video's poster, so with a poster the editor drops the `#t=` fragment, the show seeks to the trim start only on play, and rewind calls `load()` to bring the poster back; opacity fades only while playing. Frame stepping assumes 30 fps. The icon data (Tabler 3.49.0 without the Brand category; ten filled icons dropped because their union differs from even-odd fill) is fetched through a `?url` import when the dialog opens, so TypeScript never parses 1.6 MB and first paint never loads it; the grid is a virtual pool of cells moved by transform inside a scroll box that reserves its height.

## 40. formsld becomes formdeck · _v0.7.1 (main.ts LEGACY_PREFIX loop; app.ts __formdeckOpen; present/show.ts BroadcastChannel and audience window names)

UI preferences were stored under `formsld.*` keys; `main.ts` copies each one to `formdeck.*` (only when the new key is empty) and removes the old one before the app starts, so panel layout, rulers, captions and recents survive the rename in the browser. The pre-paint theme reads `nodemode_ui_settings`, a family key, so first paint is unaffected. The desktop app's new identifier `ai.nodemode.formdeck` gives its webview a new storage origin, so desktop preferences start fresh once. The open-file hook is now `window.__formdeckOpen`, renamed in `src-tauri/src/main.rs` in the same commit; the presenter channel and audience window are `formdeck-show-*` and `formdeck-audience`, so a show and its audience must run the same version.

## 41. The fd- prefix and .fdec files · _v0.7.2 (every file under src that used fs-; editor/commands.ts export-fdec; ui/dialogs-file.ts ExportFormat, SaveAsDialog fmt; app.ts open filters)

The family convention is one two-letter prefix per app, so formdeck's classes, custom properties (`--fd-12`, `--fd-pasteboard`), data attributes and SVG id prefixes moved from `fs-` to `fd-` in one release. No `fd-` existed before and every `fs-` followed a non-word character, so the swap had one meaning; each file was checked to equal its previous version with `fd-` mapped back, and the built app was screenshotted against 0.7.1 (Home, editor, a selection, an open menu) with identical pixels. Deck files are `.fdec`; the format key in the window is `fdec`, and every file picker and drop filter still takes `.fsld`. A deck linked to an older `.fsld` keeps saving to that path, because the save format follows the linked path's extension.

## 42. Typing into what you select · _v0.8.1 (editor/stage.ts down clickEdit, up, beginEdit promptRun; app.ts keydown printable keys and Tab)

A pointer press on an element records `edit` on the move drag when it would start text editing (a placeholder, or a text-bearing shape already selected alone); `up` begins editing at the press point only when the drag never moved, so dragging still moves and a plain click types. A printable key with one shape or table selected calls `beginEdit` and then `insertText`, so the first key is not lost; no command uses a plain letter, so nothing is shadowed. When editing starts on an empty placeholder, the prompt run is emptied in place (`replaceChildren(br)`) and the caret is put inside that run, so typed text keeps the run's style and the prompt never becomes text; `readParas` ignores the trailing `br`. Tab cycling only applies when focus is on the body or inside the stage, so keyboard users keep Tab navigation in toolbars and panels.

## 43. Menu bar dropdowns stay under the bar · _v0.8.1 (ui/menu.ts PopupMenu.openAt below, MIN_DROP; MenuBar.open)

`openAt(x, y, true)` sets the panel's `maxHeight` to the room below `y` (never less than 160 px) before measuring, and never moves the panel above `y`, so a long menu scrolls inside instead of sliding over the bar. Context menus call `openAt(x, y)` and keep flipping to fit, with `maxHeight` cleared.

## 44. Playing media in the editor · _v0.8.1 (editor/media-preview.ts togglePreview, probeVideo; editor/commands.ts media-play; editor/toolbar.ts media label; editor/editor.ts insertFiles)

Preview toggles the existing `video` or `audio` node of the selected element (found by `data-id` in the stage), unmuting it, applying `volume`, seeking to `start` when outside the trim, and stopping at `end` through a `timeupdate` listener that is removed on stop; stopping mutes it again, as the renderer expects. `probeVideo` reads `videoWidth`, `videoHeight` and `duration` from a detached element on an object URL, gives up after 4 s, and revokes the URL; an unreadable clip is sized 16:9.

## 45. Toasts stack upward · _v0.8.1 (ui/toast.ts stack)

`stack` walks the toasts oldest first, so a new toast gets the next offset above the others and the ones already shown keep theirs.

## 46. Selecting and editing inside a group · _v0.8.2 (editor/stage.ts hitElement, down drill/pick, up, drawOverlay parents, flush, snap holders; editor/actions.ts groupChain, refitGroupOps, deleteElementOps; editor/editor.ts selected, nudge, selection prune; engine/ops.ts findById)

Following PowerPoint (select the group, then click the object inside it), `hitElement` descends into a group node only while the group or one of its descendants is selected, one level per click. A press on a child of a selected group starts a move of the group with `pick` set; releasing without moving selects the child, so dragging a selected group still moves the whole group. Op paths reach a child through `elPath` because an `{ id }` step that finds nothing at its level searches group `children`; the stage, `selected()` and the selection prune look elements up with `ed.element`, which walks groups. After a child moves, resizes or is nudged, `refitGroupOps` resets each ancestor group's frame to its children's bounds, innermost first, in the same step. Deleting a child removes it from its group's `children` list and refits the group; a group whose last child goes is deleted with it. A selected child draws its parent group's frame dashed. Arrow keys now move through `setFrameOps`, which also fixes nudging a whole group: before, only the group's own frame moved and its children stayed put.

## 47. Spelling engine on nspell with lazily fetched Hunspell files · _v0.8.3 (editor/spelling.ts, nspell.d.ts)

The wooorm `dictionary-*` packages read their files with `node:fs` and block deep imports through `exports`, so the `.aff` and `.dic` files are referenced with `new URL('../../node_modules/dictionary-x/index.aff', import.meta.url)`; Vite emits them as hashed assets and they are fetched as strings on first use (nspell's `is-buffer` check rejects `Uint8Array`). nspell itself is a dynamic chunk. Words in capitals, mixed case, with digits, or inside URLs and emails are skipped; regional tags map to the nearest dictionary (`en-AU` to en-GB) and any other language is not checked. The GPL-only German dictionary was left out for the Apache-2.0 distribution; Spanish and French are used under MPL and listed in NOTICE.md.

## 48. Proofing language lives on runs · _v0.8.3 (engine/model.ts Run lang, noProof; render/text.ts)

`lang` and `noProof` mirror `a:rPr lang=` and `noProof=`, so the .pptx round trip is lossless and one paragraph can mix languages. A separate `noProof` flag keeps a run's language while it is unchecked, as PowerPoint does. Runs render `lang` and `spellcheck="false"` so the browser's own underlines follow the model.

## 49. The spelling pass rescans after every action · _v0.8.3 (ui/dialogs-spelling.ts SpellingDialog, LanguageDialog)

After each action the deck is scanned again from the slide where the pass began and the first remaining hit is shown, instead of keeping a cursor; that stays right under undo and live agent edits, and decks are small enough for it. Ignore Once is keyed by location and word, Ignore All by the lowercase word; Change All builds one `set` per text container so it is one undo step. The Language dialog captures the text selection when it opens, maps it to run offsets per paragraph (line breaks and equations count as one character, bullets are skipped), ends text editing before applying so the DOM commit cannot overwrite the ops, then splits runs at the offsets and merges equal neighbours. The dictionary picker lists only languages with a dictionary; the Language dialog lists all.

## 50. Structure for the tagged PDF comes from the mounted slide · _v0.8.3 (render/pdf-struct.ts, render/raster.ts collect, mergeText; automation/agent-bridge.ts compose)

`pdf-struct.ts` walks the content layer of the slide while it is still mounted for rasterising (the host is cleared afterwards) and classes each element as heading, paragraph, list, table, figure or artifact, taking alt text, title placeholders and table spans from the model and boxes from the DOM, so inherited placeholder geometry is right. The DOM order of the content layer is the element array order, which is the selection pane's reading order. Text items carry their element, paragraph, cell and list level, and `mergeText` no longer joins items across them. Alt `''` means decorative (artifact); no alt gives a figure without `/Alt` rather than invented text.

## 51. Chat panel patches nodes and keeps the composer still · _v0.8.3 (ui/chat-panel.ts ChatPanel, styles/chat.css; editor/inspector.ts mount)

Messages are patched with `patchList` and streamed text is appended with `appendData` to one text node. Send and Stop share one slot toggled with `hidden`, and the composer has a fixed height, so nothing above it moves while a reply streams; auto-scroll follows only while the list is at the bottom, and the panel ignores its own programmatic scrolls. The panel checks the open deck every 1.5 s and holds its event stream only while visible, so the inspector mounts it with no tab or deck callbacks; focusing the composer or sending checks at once, so a message typed right after the tab opens is not dropped (the first integration run lost one that way).

## 52. Contrast and names from an automated audit · _v0.8.3 (styles/tokens.css, ui/themes.ts, styles/shell.css, ui/home.ts, app.ts, ui/link-dialog.ts, ui/dialogs-insert.ts, editor/inspector.ts)

axe-core 4.10 with the WCAG 2.1 A and AA rules was run on Home and the editor in each of the 15 UI themes, every menu, Spelling, the Agent tab and the show. Each theme's `--text-muted` was moved toward `--text-secondary` (darkened toward `--text-primary` in light themes) until it reaches 4.5:1 on `--bg-tertiary`, the darkest panel surface it sits on. Segmented controls that are toggle groups are `role="group"` (a tab list needs tab children), checkboxes with no visible text got `aria-label`, and template previews are `aria-hidden` because the card's name is what should be read; their slide text is template content, not interface.

## 53. Diagrams are groups with generated children · _v0.8.4 (engine/model.ts Diagram, editor/diagram.ts generate, regenOps)

A diagram is an ordinary group with a `diagram` object, and its children are plain shapes with ids derived from item ids (`<gid>_<item>[_role]`), so every reader, renderer and exporter works unchanged and regeneration can patch by id. An invisible `<gid>_bg` frame keeps the rule that a group's frame is its children's bounds. `regenOps` compares current and generated children by id and emits only the `del`, `ins`, `move` and per-key `set` ops that differ (a style change on four items is 13 ops; a reset with nothing changed is 1). In flat layouts a single root with children shows its children as the items, so an imported org-style tree still reads as a list.

## 54. Diagram text syncs inside Editor.apply · _v0.8.4 (editor/diagram-sync.ts diagramSync, editor/editor.ts apply, render/slide.ts nodeFor)

`Editor.apply` passes every op list through `diagramSync`, which notices a `text.paras` set on a generated child, writes it back to `diagram.items` in the same step and regenerates when the paragraph count changed; it also regenerates on a group `w` or `h` set, simulating the incoming ops on a clone first so scaling and regeneration do not fight. Typing on the slide, pane edits and agent ops are therefore one undo step each with no stage changes. `nodeFor` falls back to a nested `[data-id]` lookup so the stage can edit a group child, and a diagram group is not repainted while one of its children is being edited. Groups are still repainted whole when they change, which is the remaining flash risk to remove with per-child patching.

## 55. One 3-D renderer for text and shapes · _v0.8.4 (render/fx3d.ts, render/text-fx.ts, render/slide.ts, render/raster.ts)

Bevel is a blurred alpha height map remapped by a per-preset profile table and lit with SVG `feDiffuseLighting` and `feSpecularLighting` (blur sigma from the bevel width, surface scale from its height, specular strength from the material, light direction from the rig). Extrusion is stacked offset copies tinted by a flood filter, so depth adds no DOM per layer and no layout shift; contour is an outer stroke. Shapes take the camera's `perspective rotateX rotateY rotateZ` on their box; text takes it on the overlay SVG only, so text measuring is untouched. The raster exporter paints text through canvas, where SVG filters do not apply, so the same lighting is computed in JS (Sobel normals, Lambert and Phong) and `matrix3d` layers are mesh-warped. Camera preset angles are approximations; files with an explicit `a:rot` render exactly.

## 56. Linked charts follow the file, not a timer per chart · _v0.8.4 (editor/chart-links.ts watchLinks, refreshOps, mergeTable; ui/dialogs-insert.ts ChartDlg.linkWorkbook; editor/commands.ts chart-refresh, chart-break-link)

One watcher per open deck asks the engine for the modification times of every linked file every 4 s while the window is visible, and reads only the files whose time is newer than the `mtime` stored on the chart, so a deck with many charts on one workbook costs one small request. The update is one coalesced step labelled Update linked chart, which undo can take back like any edit. `mergeTable` replaces categories and series names and values but keeps each series' colour and kind by position, so restyling survives refreshes. A chart opened from a .pptx has no `mtime`, so it is refreshed once on open, which is what PowerPoint's update-links prompt does.

## 57. The ribbon owns its height · _v0.8.5 (ui/ribbon.ts applyMode, setContext, sync; editor/toolbar.ts; styles/ribbon.css)

The ribbon sets `--fd-options-h` on the root to a sum of three tokens (tabs, Quick Access Toolbar, body), so the app grid and every panel that already used that variable follow with no edits. Tab and selection changes only toggle `hidden` on fixed-height panels, so the stage moves only when the person collapses the ribbon, moves the QAT or switches to the simplified row (153 selection and tab switches at 4x CPU: zero layout shift). Contextual tabs are appended after View and toggled with `hidden`, never auto-selected (as in PowerPoint); if the selected one disappears the ribbon falls back to Home. Only the visible panel and the QAT are synced on each selection change; hidden panels sync when shown. File is a button beside the tab list, not a tab, because a non-tab child fails the ARIA tab list rule.

## 58. Ribbon built on first attach, its commands in the constructor · _v0.8.5 (editor/toolbar.ts ensure, register; ui/qat.ts; ui/dialogs-customize.ts)

The toolbar is constructed before the editor commands are registered, so the ribbon is built on the first `attach()` (still before the app is revealed) and its own commands (`ribbon-collapse` on Mod+F1, `ribbon-simplified`, `ribbon-customize`, `qat-customize`, `qat-below`) register in the constructor, because the menu bar drops unknown ids when it caches its items. Customization is configuration over fixed tabs: `formdeck.ribbon` keeps hidden tab and group keys and custom tabs, `formdeck.qat` the bar's commands and position, both read and written inside try/catch. Transitions and Animations hold only commands that exist (their effect controls are in the properties panel); no placeholder buttons were added.

## 59. A 3D model is a picture with a model · _v0.8.5 (engine/model.ts Model3d, render/slide.ts imageBlock, patchImage, render/model3d.ts)

The element is an `image` whose `src` is a poster PNG of the current view and whose `model` holds the .glb media id, rotation, zoom and pan, so thumbnails, raster, PDF, video, lint, the selection pane and the filmstrip draw it with no new case. Edit and show modes add a canvas over the poster; one shared off-screen WebGLRenderer draws each model on demand and copies into that canvas, and three.js, the model cache and all GPU objects are loaded on first use and disposed 30 s after the last model leaves the screen. The view and its new poster land in one op set, so undo is exact; the orbit drag draws live without ops and commits once on release. The control layer is the model module's own, positioned from the stage overlay with a MutationObserver, so the stage needed no change.

## 60. Publishing is a file, not a service · _v0.8.5 (ui/dialogs-publish.ts playerHtml, embedCode)

Publish as Web Page writes one .html with the slides as JPEG data URIs, a 30-line player (keys, click, full screen, `#slide=n`, optional auto-advance and loop) and each slide's text in a visually hidden caption for screen readers and search, so it works from file:// and any static host with nothing uploaded. Live publishing and share links need the engine to listen beyond this computer; that was not built this version and is kept off until the owner approves it.

## 61. Presenter View laid out as PowerPoint's · _v0.8.6 (present/show.ts ROOT console, openAudience, presenterHere, duplicate, swapDisplays, screenLayout; styles/present.css)

The owner asked for Presenter View to match PowerPoint exactly. Microsoft's pages ("Use Presenter View", "Start the presentation and see your notes in Presenter view") give the parts: timer with pause and restart and the clock above the current slide, tools under it (pen and laser, see all slides, zoom into slide, subtitles, black or unblack, more), Previous and Next with the slide count, the next slide and the notes on the right with text size buttons at the lower left of the notes, a draggable line between the panes, Display Settings (Swap Presenter View and Slide Show, Duplicate Slide Show) and End Slide Show along the top, and the audience seeing only the slides. The bottom thumbnail strip and the Rehearse button were removed (PowerPoint uses See all slides, and Rehearse Timings is a Slide Show tab command that starts its own run). The grid is five rows by three columns with the split as its own column, so dragging it is one CSS variable (`--pv-cur`, kept in localStorage) and nothing else moves.

## 62. Which display the slides go to · _v0.8.6 (present/show.ts screenLayout, openAudience; present/presenter-prefs.ts; src-tauri/src/main.rs open_presenter, other_monitor, monitor_count, swap_presenter)

`screen.isExtended` (no permission needed) says whether there is a second display; with one display Presenter View runs in the same window, as PowerPoint does for practice. With two, the Window Management API (`getScreenDetails`, asked once) gives the other display: the presenter window goes full screen on its own display and the slide show opens as a popup placed and sized on the other one, both from the same click, which Chromium allows for a full-screen companion window once the permission is granted; the popup is marked `placed=1` so it shows no full-screen hint. Without the API (other browsers) the popup opens as before. F5 starts Presenter View by itself when Use Presenter View is on (default) and there are two displays. In the desktop app, Rust finds the monitor the main window is not on, opens the slide show there full screen, and swaps the two windows' monitors on Swap; this code was not compiled here (no WebKitGTK), so it is unverified.

## 63. Zoom into the slide · _v0.8.6 (present/show.ts applyZoom, unzoom, zoomAt, zoomHover; styles/present.css .fd-show-zoomwrap, .fd-show-zoombox)

The slide layers and the ink canvas sit in one wrapper, and zooming is `scale(2) translate(-x%, -y%)` on it with the origin at the top left, where x and y are the box's top-left as a fraction of the slide (0 to 0.5), so the box fills the frame exactly. The box follows the pointer while picking, a click zooms, dragging pans by moving x and y, Esc or right-click returns, and a slide change resets it. The zoom is posted on the show channel so the audience sees the same view.

## 64. Macros in a locked-down Worker, one step per run · _v0.8.6 (editor/macros.ts, macro-worker.ts, macro-ops.ts, ui/dialogs-macros.ts; engine/ops.ts)

User code never touches the deck or the page: the worker receives a deep-frozen copy of the deck and its mutating helpers only queue ops, which the window validates and applies with one `doc.apply`, so a run is one undo step labelled `Macro: name` and a failed run changes nothing. Before user code compiles, the worker replaces the network, worker and eval routes with throwing stubs and locks the Function constructors; `import()` is syntax, so a small tokenizer refuses it. This is defense in depth, not a hardened sandbox. The 10 s watchdog runs on the main thread because a busy worker cannot time itself out. Trust is a hash of the deck's macros per deck id, so macros that arrive from an agent, a collaborator or an import ask again. Ops on `macros` mark only metadata as touched, so editing code redraws nothing.

## 65. Ribbon follow-ups: galleries, Format Painter, Header & Footer, crop, shape 3-D · _v0.8.6 (editor/ribbon-galleries.ts, format-painter.ts, header-footer.ts, crop-tool.ts, shape-3d.ts, shape-effects.ts, ui/dialogs-header-footer.ts, engine/datefmt.ts, render/text.ts)

Gallery tiles are buttons with `data-cmd`, so the ribbon's existing sync highlights and disables them, and transition and animation state is read from the same ops and the Animate pane, never duplicated; the strip scrolls inside a fixed width so the ribbon keeps its height. Format Painter snapshots the look once and applies it on the next pointer-up as one step, writing text formatting as one `paras` op per element (separate run and paragraph ops overwrote each other). Header & Footer writes real dt, ftr and sldNum placeholders with idx 10, 11 and 12, and automatic dates as a `‹date:N›` token expanded when drawn. Crop is a draft overlay in the stage viewport committed as one op and cancelled by Esc with none. Shape 3-D reuses the text effects helpers, and its bevel size rows are disabled rather than hidden so selection does not shift the pane.

## 66. The status bar hears its own acks · _v0.8.7 (engine/doc.ts onAck; app.ts attach)

When the engine confirms a step this window sent, `DeckDoc.remote` drops it from the pending list and returns without an event, because nothing on the slide changed. The status bar only redrew on doc events and selection changes, so after an edit followed by no other action (inserting a video, then waiting) it said Saving… indefinitely while the deck was already on disk. It was first seen in the desktop app, and a script that inserts a video and reads the status for four seconds showed Saving… throughout on 0.8.6 in Chromium and Saved throughout after the fix. `onAck` is a single callback, not a doc event, so the stage, filmstrip and inspector do not redraw for a confirmation; the app points it at `syncChrome`, which also brings the undo and redo buttons up to date with the engine's answer.

## 67. The desktop packages · _v0.8.7 (src-tauri/tauri.conf.json bundle.linux; src-tauri/flatpak/; .github/workflows/desktop.yml)

The Linux build was first exercised here this version: the deb was installed with apt and opened Home, made a deck, took typing, inserted and played a video and saved to the library through the bundled engine on its own port, and the AppImage ran on its own (with the deb removed) and opened Home with the engine's 67 templates. The main.rs display code from entry 62 compiles; moving windows between two monitors is still untested, because the test display is a single screen. WebKitGTK plays media through GStreamer. The 0.8.6 AppImage did not carry it and logged that the appsink element was missing; the installed deb, with the base and good plugins on the system, showed an inserted WebM's first frame and played it in the editor. Ubuntu's WebKitGTK already depends on those plugins (removing them removed it); the deb and rpm also recommend them, so a distribution whose WebKitGTK does not pull them in still gets them, and the AppImage now carries them (110 plugins, about 70 MB more). The 0.8.7 AppImage inserted and played a WebM; WebKit's process logs that GStreamer's external plugin scanner could not run, and GStreamer then loads the plugins in-process, so the warning is noise. This host also has the plugins installed, so the run does not prove the AppImage's own copy was the one used. The Flatpak repackages the deb on the GNOME 47 runtime, the way Tauri's own guide does, because building Rust and PyInstaller inside flatpak-builder would need every crate and wheel listed as a source; its build commands were run against the real deb here, but flatpak-builder could not run because Flathub is not reachable from this environment, so the CI job is its first real build. CI adds Intel macOS and arm64 Linux runners, and names the macOS updater archives by architecture so the two Macs do not overwrite each other's file in the release.

## 68. Stock Images dialog · _v0.8.8 (ui/dialogs-stock.ts, styles/stock.css)

A fixed pool of 20 cells is patched in place, so paging and filter changes never move the dialog; selection survives paging. Insert is one `apply` that adds the media records, the pictures (alt text and name from the credit) and an Image credit line per picture in the slide notes, so one Undo removes all of it. The default licence filter is commercial use and modification, every cell shows its licence, and the last filters are kept in the `stock` setting.

## 69. Generate and Edit with AI · _v0.8.8 (ui/dialogs-ai-image.ts, styles/ai-image.css; editor/media-commands.ts aiPicture)

The status is fetched before the dialog opens, so a missing key shows as a notice in place rather than appearing later and pushing the layout; the result grid has four fixed cells. Replace is one op batch (media, `src`, crop or height fix when the aspect changes, alt), so one Undo restores the old picture and its media entry is never removed. The mask is drawn on a canvas over the picture and exported as an opaque PNG with the painted area cleared, the convention the images API uses. Edit with AI is enabled only for one plain picture, not a 3D model's poster.

## 70. Subtitles with translation and docked positions · _v0.8.8 (present/captions.ts, caption-translate.ts, ui/dialogs-captions.ts, present/show.ts layout, styles/present.css)

Only final phrases are translated, by sequence number, so a slow translation never reorders lines; a phrase waiting for its translation shows in the lighter interim style and is swapped in place through the text node's `data`. Chrome's on-device Translator is tried first; its `availability()` can hang in browsers that expose it without a model (headless Chromium does), so it gets 2.5 s before falling back to the engine. The language pack download starts from a button because Chrome needs a user gesture. The caption box moved from the clipped slide frame to the stage so it can sit below or above the slide; those positions reserve stage padding in `layout()` and the slide shrinks once, as PowerPoint's do. The box has a fixed two-line height; centred text still counts as a small layout shift inside the box as it grows (about 0.003 a phrase), which left-aligned text would avoid.

## 71. Add-ins run in the macro sandbox with permission modes · _v0.8.9 (editor/addins.ts, ui/dialogs-addins.ts, styles/addins.css; editor/macros.ts runMacroCode opts, macro-worker.ts build, need)

An add-in command is a macro run with an entry function and a permission set, so the locked-down worker, the 10 s watchdog and the one-undo-step rule apply unchanged. Permissions are enforced twice: in the worker, `need()` throws before a read or write the manifest did not declare, and on the host the data is minimised (an empty deck without "read", no selection without "selection", ops dropped without "edit"). A task pane is a sandboxed iframe without same-origin, served under a sandbox CSP, that talks to the add-in only by postMessage, and each pane call runs in a fresh sandbox, so its numbers always match the deck. Ribbon buttons carry `data-cmd`, so the ribbon's existing sync and click handling serve them. They live on their own Add-ins tab, as PowerPoint shows add-in commands, because on Home they pushed the ribbon past the window (Home measured 1,843 px wide at 1,440 with five add-ins installed); Home keeps only the Add-ins button, and Stock Images and Generate with AI became stacked small buttons, which leaves Insert narrower than in 0.8.8. The ribbon still scrolls rather than shrinking groups when the window is narrow.

## 72. The ribbon shrinks group by group · _v0.8.10 (ui/ribbon.ts fit, measure, group popup; styles/ribbon.css)

Each group has four levels set as `data-lv` on its existing node: full, large buttons as labelled small ones, icon only (the name stays in the tooltip and accessible name), and one dropdown button. Widths are measured once per tab at every level and cached per group node behind a revision counter that bumps on customization, font load, theme and slot changes (a MutationObserver on slot nodes covers installed add-ins), so a resize is arithmetic and class toggles; the DOM is never rebuilt. Levels are chosen in passes, right to left, one step per group per pass, stopping when the tab fits, which gives the least reduction with the rightmost groups shrinking first; a level that is not narrower than the one before is skipped (single-button groups go straight to icon only). The fit runs inside the ResizeObserver callback, so the reduced layout paints in the same frame. A collapsed group's popup takes the group's real body node while open and gives it back on close, so command states, galleries, swatches and slots stay live. Galleries drop tiles through a CSS variable before their group shrinks. Microsoft's ScalingPolicy documentation gives the per-group steps (large, medium, small, popup) but not the order between groups; right to left is our reading.

## 73. Touch and narrow layouts are classes on one root · _v0.8.10 (ui/responsive.ts, ui/touch.ts, styles/responsive.css; editor/stage.ts, editor/filmstrip.ts, present/show.ts)

One matchMedia module toggles classes on `.fd-app` (sheet, narrow, phone, view-only) and reuses the existing `is-props-hidden`, `is-notes-hidden` and `is-strip-hidden`, so there is one source of truth and no new hooks. Handles stay 12 px but get 44 px hit areas through `::after`, keyed off `html[data-input]` (the last pointer type), so a touchscreen laptop gets large targets only when touched. Pinch keeps the slide point under the fingers fixed and translates by the midpoint, coalesced per frame, and snaps back to fit near fit; a marquee deselect waits on touch so the first finger of a pinch does not clear the selection. Text editing focuses synchronously on tap so iOS raises the keyboard, and visualViewport keeps the slide above it. Hidden labels are clipped, not `display: none`, so buttons keep accessible names. There is no service worker, because caching API calls would serve stale decks.

## 74. Bold on an empty text box · _v0.8.10 (editor/commands.ts styledRuns, runStyle, runOn, scriptToggle, capsToggle)

Toggle state ignored runs with no text, so an empty placeholder always counted as bold (every run "agreed"): the button stayed on, the first click wrote `b: false` and the button never changed. Found while checking the ribbon in a reduced state: the same click did nothing visible on 0.8.9 too. The checks now use the runs with text, or all runs when none has text, so an empty box reports its own run or level style and Bold, Italic, Underline, Strikethrough, superscript, subscript and caps toggle on it before typing.

## 75. The macOS desktop build and E0463 · _v0.9.1 (src-tauri/Cargo.toml profile.release.build-override; setup/desktop_check, desktop_build, install_desktop; formdeck desktop check)

The owner's build on an Apple silicon Mac (Python 3.14, the engine froze for aarch64-apple-darwin) stopped in Rust with `error[E0463]: can't find crate for phf_macros` right after compiling that proc macro, so rustc could not load a dylib it had just built. It could not be reproduced here (no Mac), so the fix covers the three likely causes. First, Cargo's `build-override` profile, which covers build scripts and proc macros, sets only `opt-level = 0` and `codegen-units = 256` by default (Cargo Book, Profiles), so our release `strip = true` applied to proc-macro dylibs as well; a stripped proc macro that rustc cannot load would give exactly this error, though no source found confirms it on macOS. Build dependencies are now never stripped (`strip = false`), which a proc macro never needs anyway. Second, rustc strips by running `strip` from PATH, and a Homebrew or Nix `strip` ahead of Apple's has broken macOS builds (cargo issue 11641; a users.rust-lang.org thread on a Nix strip), so the build puts /usr/bin first when the PATH strip is not Apple's. Third, a stale or mixed build cache has produced E0463 on macOS until the cache was cleared (users.rust-lang.org "Application stopped building on Mac OS"), so on E0463 the build clears src-tauri/target and tries once more. `desktop check` runs before every build and stops on the toolchain states that cause such failures: rustc and cargo of different versions, more than one rustc on PATH, Homebrew's rustc, an Intel rustc under Rosetta on Apple silicon, missing Xcode Command Line Tools, Rust variables set in the environment, and a Tauri CLI that does not match the tauri crate (the 0.8.7 failure). The fault-injection run used stub tools: an E0463 that clears on retry, one that does not, a second rustc first on PATH, an Intel host on an arm64 machine and missing Xcode tools each gave the expected message and exit code.

## 76. One build script at the root · _v0.9.2 (build; setup/desktop_build)

The owner's build needed four scripts in the right order (install_all, install_desktop, desktop_build, with the toolchain checks in between) and failed partway. `./build` does all of it in one file with no calls into setup/: it checks the system, installs Rust through rustup when it is missing (asking first, or not with `--yes`), puts rustup's Rust ahead of any other on PATH and pins the native `stable-aarch64-apple-darwin` toolchain on Apple silicon (so a Homebrew or Rosetta rustc cannot be picked), unsets Rust environment variables for the build, puts Apple's strip ahead of others, creates the venv and installs the engine and PyInstaller packages, runs `npm ci`, refuses a Tauri CLI that does not match the crate, builds the window, freezes the engine, copies it as the sidecar for the host triple and runs its self-check, makes icons if any are missing, and runs `tauri build`. Package installs are skipped when a hash of the requirement files and the Python version (or the npm lockfile and Node version) matches the last install, so a second run goes straight to building. On E0463 it clears the Rust cache and tries once more; on macOS, if only the .dmg step fails after the .app exists, it says so and keeps the .app. It is written for bash 3.2, the bash a Mac ships: no associative arrays or `mapfile`, empty arrays expanded safely under `set -u`, and the Node version compared by Node rather than `sort -V`. `./formdeck desktop build` now runs it, so there is one build path. Renamed `build_app` in 0.10.0 to match formlit and formvis, with `build_app.bat` for Windows.

## 77. Terminal dock, command catalogue and languages · _v0.10.0 (ui/terminal-dock.ts, styles/terminal.css, automation/catalogue.ts, automation/command-meta.ts, ui/command-palette.ts, i18n/index.ts, app.ts)

The dock is formlit's TerminalDock with formdeck classes: xterm.js 6 and the fit addon (MIT), loaded with a dynamic import on first open so the editor's start does not pay for it. It is a grid row between the editor and the status bar that exists only while `.is-dock-open` is set, so closing it returns the original four-row grid and nothing else moves; its height lives in `--fd-dock-open-h` and localStorage. Keys typed in a terminal never reach the editor (the dock stops propagation), except Ctrl or Cmd+` and Shift+Ctrl or Cmd+P, which xterm is told to ignore so they still toggle the dock and open Find a Command. The ask bar sends the deck id, slide and selected element ids with the text, which is what lets Claude Code act on "this slide". The catalogue is built from the Commands registry rather than a second list: group comes from the menu that holds the command (else an id prefix rule), and command-meta.ts adds a "Use when" line and the read-only and risky flags; Commands.onChange re-mirrors it 1.5 s after layouts or add-ins add or remove commands. The palette keeps 12 row nodes and rewrites their text, so filtering never rebuilds the list and its height is fixed. The language layer is formlit's: English strings in i18n/keys, translations by part and language, the page walked once and new nodes translated by a MutationObserver before they paint; a letter followed by `{n}` in English marks a plural suffix that other languages drop. Slide content, notes, the deck title, terminals, chat messages and code are excluded by selector.

## 78. The designer wishlist, as small commands · _v0.10.1 (editor/font-commands.ts, editor/svg-import.ts, render/chart.ts, ui/dialogs-insert.ts, editor/animation-pane.ts, editor/format-painter.ts, editor/commands.ts resetOps, editor/outline-dialog.ts, ui/colorpop.ts, ui/report-dialog.ts, editor/credit-caption.ts)

Each wish from the 2026-10-15 research became one command or one control, so each is reachable from menus, Find a Command and agents alike. Deck fonts live in deck.media like pictures, so they travel in .fdec and embed in .pptx with no new path. SVG shapes use the custom path model draw-tool already writes, so rendering and .pptx export needed no change; a file input must be made with document.createElement because one made from a template belongs to an inert document and never opens a chooser. Animation timing edits all selected elements' animations only for the timing fields, never for the effect, so a mixed selection keeps its effects. The painter's size option is off by default and copies position only when one element is painted, because painting position onto several stacks them. resetOps strips only known formatting keys from runs and paragraphs, keeping text, language and links. The tint row writes lumMod and lumOff, the same encoding PowerPoint's preset rows use, so it round-trips through .pptx. New strings sit in i18n/keys/part09.json so the earlier parts keep their indexes.

## 79. Components and named text styles are data, not a new element type · _v0.10.2 (editor/components.ts, engine/model.ts)

The research's design-system wish (PowerPoint has no symbols; designers fake sticker sheets) is met without touching the renderer, the exporters or the engine: a component is a definition in `deck.components` with children relative to its own frame, and a copy is an ordinary group tagged `component`, whose children are the definition scaled into the copy's frame with fresh ids. Update Component reads the selected copy back into the definition and rewrites `children` on every other top-level copy in one undo step; Detach drops the tag. Because copies are plain groups, every reader (renderer, .pptx, .odp, lint, agents) already handles them, and a deck opened by an older formdeck still shows everything. A click lands on a child inside the group, so the selected copy is found as the top-level group containing the selection. Named text styles copy the same run and paragraph keys as Format Painter into `deck.namedStyles`, tag the shape with `textStyle`, and Update Text Style re-applies the style to every tagged shape. Counts in toasts are written as "label: n" instead of English plural endings so they translate cleanly.

## 80. Plurals by override part, and the chat to terminal handoff · _v0.10.3 (i18n/index.ts add, i18n/keys/part11.json, ui/chat-panel.ts toTerminal, ui/dialogs-file.ts PreferencesDialog)

The 0.10.0 translations kept English plural suffixes as dropped placeholders, so every language read singular. Rather than edit 19 entries in 25 files, part11 repeats the 19 English strings and supplies translations with `{N:one=..;other=..}` forms (the runtime picks the category with Intl.PluralRules for the language); add() now replaces an earlier pattern that has the same English source, so a later part overrides. Continue in the terminal asks the engine for the chat conversation's Claude Code session and opens the dock tab with --resume on it, so a person can move from the chat panel to the full Claude Code interface without losing the thread. Preferences writes settings.claude (bin, folder, firstMessage), which services/claude_code.py already read.

## 81. Command parameters, colour styles, the translation tool · _v0.10.4 (ui/commands.ts ParamSpec, automation/catalogue.ts checkParams and runWithParams, editor/param-commands.ts, editor/colour-styles.ts, i18n/index.ts lookup, setup/i18n_tool.py)

formvis's action entries take values; formdeck's commands were all click-only, so an agent could not say "32 pt" or "#1D5BD8". A command may now declare `params` and a `runWith`; the catalogue mirrors the spec, and validation happens in the window (numbers with ranges, enum values, colours as #RRGGBB or a theme slot) so every caller gets the same messages. Unknown parameter names are refused rather than ignored, and a click-only command given parameters says so, because a silently dropped value looks like success. Run from the palette, a parameter command opens one reusable form built from the spec. Named colour styles follow named text styles: a solid fill saved under a name, shapes tagged `fillStyle`, Update repainting every top-level tagged shape. The translator now finds "Text Colour" through the key "Text Colour..." because the palette shows labels without their ellipsis. The i18n tool reuses the extraction rules that built the keys, so `check` catches a string added in code before it ships untranslated.

## 82. From Claude Code... in the chat · _v0.10.5 (ui/chat-panel.ts adopt)

The other half of the chat and terminal handoff. The button sits beside Continue in the terminal in the Claude Code settings; it lists the engine's sessions in the shared ListDialog (pickFrom, exported from editor/components.ts for this) with date and message count, and the engine's single state event repaints the log through the same reconcile as a reload. If the assistant is not set to Claude Code the conversation is still loaded, with a toast saying to switch, since a different provider cannot resume it. The engine's note and error strings were added to keys part16 by hand, because the extractor reads only the frontend.

## 83. Chart alt text from data · _v0.10.6 (render/pdf-struct.ts chartAlt)

A chart with no alt text and no title went into the PDF as a Figure with an empty Alt, which fails PDF/UA 7.3 and stops the file declaring PDF/UA at all. The fallback now describes the chart from its own data: title if any, kind, and up to six series of up to twelve values with their categories, capped at 600 characters. An alt of exactly "" still marks the chart decorative (an artifact), as for pictures.

## 84. The guest window and the Share dialog · _v0.11.0 (io/guest.ts detectGuest; engine/doc.ts DeckDoc.guard; ui/dialogs-share.ts; io/api.ts; main.ts)

A window opened from a share link is the ordinary app. main.ts asks /api/share/me before starting, which answers owner on this computer and the link's role over the network; the few owner-only calls (settings, add-ins, chat config, thumbnails, the catalogue mirror) return empty for a guest instead of failing, and the terminal button and Export menu are hidden by the html.is-guest class. The engine refuses a view or comment guest's edits anyway, but a refused step would first paint locally and then roll back when the snapshot arrives, which is the flash this build forbids; DeckDoc.guard stops such a step before applyAll, so nothing on the stage changes (0 mutations measured) and one notice explains the link's role. The guard is a static hook on the document class so the engine layer stays unaware of sharing. In the dialog, patchList's create does not run update, so new link rows fill themselves.

## 85. Following a show from a share link, and Questions in Presenter View · _v0.11.1 (present/show.ts post, feed, followShow, mountAsk, addQuestion; live/socket.ts onShow, onQuestion, show, ask; app.ts followShow retry)

Show.post now sends every outgoing show message both to the same-browser channel and, for the owner's show, to the live socket, so nothing else in the 1,700-line show changed: a guest's audience view is the existing audience mode with `remote` set, fed message by message through feed() into the same onMsg the channel uses; it opens no channel, does not relay, and does not close its window at the end. The engine's catch-up goto can arrive before the guest's editor exists, so the app retries for up to ten seconds before giving up. The ask bar lives inside the show root (above the stage layers via the menu token) and the show's capture-phase key handler leaves its inputs alone, so typing a question does not advance or blank the slides. Presenter View always reserves a 104 px Questions row with a placeholder: a list that appeared only on the first question would have shrunk the notes, a layout shift (0 measured under 4x CPU and a slow network).

## 86. Words for live PDF text, and the bare picture · _v0.11.2 (render/raster.ts textNode live, LiveWord, Walk.fx, render bare, rasterSlide live; automation/agent-bridge.ts compose)

The raster painter already places every word itself, so it can hand those positions to the PDF writer instead of painting them. A text node is live only when nothing between it and the slide would change how it looks as plain PDF text: no effect layer above it (Walk.fx counts the opacity, shadow, filter and 3-D layers the walk is inside), a transform that is only translation and uniform scale, no clip step, no underline or strike, no small caps, not vertical, a fully opaque solid colour. Its words carry the slide-space baseline (the same ascent and descent the painter uses, measured on one shared canvas), size, family, weight, italic and colour. The painter's Draw op is flagged live, and a second pass skips those ops to make the bare picture; mergeText never merges a live line with a non-live one, so a line is either all drawn by the PDF writer or all left to the picture. The bare picture is made and uploaded only for PDF and only when a slide has live words.

## 87. Word widths, and the guest's name · _v0.11.3 (render/raster.ts LiveWord.w; io/guest.ts guestName; main.ts nameGuest)

Each live word now carries its measured width so the PDF can fit a substitute font to it. A guest window asks once for a display name before the app starts (the shared Prompt dialog, remembered in localStorage under the same key the audience ask bar uses) and passes it to the LiveClient, whose hello is where the engine takes the name for presence and questions; before this every guest appeared as the browser's platform string.

## 88. Shortcut editor, highlighter, Slide Zoom · _v0.11.4 (ui/dialogs-file.ts ShortcutsDialog record, onRecordKey, resetAll; present/show.ts useMarker, usePen, paintStroke, zoomBack; editor/slide-zoom.ts)

Commands already kept defaults and could rebind (setKeys, overrides, resetKeys) but nothing used it. The shortcuts dialog now records a combination with a capture-phase window listener that is active only while a row is recording, so the app's own shortcuts never fire mid-recording; only the differences from the defaults are saved (settings.keys) and the window applies them right after reading settings. Modifier names are compared in lower case so the i18n extractor does not mistake them for interface text. The highlighter is a stroke flag (h), so ink messages to the audience window and network guests carry it unchanged; a translucent stroke drawn segment by segment would darken where segments meet, so highlighter strokes are redrawn whole on each move (drawInk) and the pen keeps incremental drawing. Slide Zoom is a picture element with a slide link marked back; the show remembers the origin when such a link is followed and spends the next advance after the target's last build on returning, then forgets it, so any other navigation simply continues normally. A live, updating thumbnail element was not built: a picture made when inserted keeps every exporter and renderer unchanged (refresh by inserting again).

## 89. Key tips and density · _v0.11.5 (ui/key-tips.ts KeyTips, assignCodes; ui/ribbon.ts tipHost; editor/toolbar.ts keyTips; ui/themes.ts readDensity, applyDensity; index.html pre-paint)

Key tips live outside the ribbon behind a small host interface (tipHost) so the ribbon only exposes what is visible: the File button, enabled Quick Access buttons, visible tabs, and the same control list arrow-key navigation uses (controls), which already skips hidden and folded parts and swaps in the group popup while one is open. Alt counts only when pressed and released with nothing else in between (any key or pointer press disarms it), so Alt+P and Alt-drag keep working; it is off on macOS, where Option types characters, and Help > Show Key Tips covers it there. Codes come from each label's word initials, then its other letters, then digits, then the alphabet; when there are more controls than single characters, the first leftover's letter becomes a prefix that no single code may use, until every leftover fits under a prefix, so codes stay unique and none is the start of another. Badges are a pool of spans in one fixed layer on the overlay root (z-context), moved and relabelled in place, never rebuilt. Constants that look like interface text to the i18n extractor (tab codes, the alphabet, the NFD form) are written in lower case and upper-cased at load. Density is a class on the html element that overrides the control and bar size tokens; the inline head script adds it from the saved settings before first paint, and the ribbon refits because its look key already watches the html class and --ctl-sm.

## 90. Speech Rehearsal · _v0.11.5 (present/coach.ts SpeechCoach, coachSummary; present/captions.ts onHeard; present/show.ts startCoach, slideWords, coachCc)

The coach does not open its own recognizer: Chrome allows one speech recognition session at a time, so it listens through the show's captions instance via an onHeard hook on each final phrase, and turns captions on for the rehearsal (and off again at the end only if it turned them on). Words are counted with Intl.Segmenter so Chinese, Japanese, Korean and Thai give real word counts, but the 100 to 165 words per minute band is only applied to space-separated languages. Live pace uses the last 30 seconds once 15 seconds have passed; one hint at most every 10 seconds, with reading the slide first, then filler words, then pace. Reading is six consecutive words shared with the current slide's text (groups included). Filler lists are written with underscores for spaces so the i18n extractor does not take them for interface text. The summary is one span per sentence so each sentence matches its own translation key; plural forms are separate keys (once, {0} times).

## 91. Design Ideas and the live camera · _v0.11.6 (editor/design-ideas.ts ideasFor, previewDeck, IdeasDialog; editor/camera.ts camerasOf, insertCamera; present/show.ts cameraStream, cameraIn)

Design Ideas does not invent geometry: each idea is a layout of the slide's own master plus the ops that move the slide's content into it (layout id, placeholder type and index where they differ, cleared frames so placeholders inherit the layout's, pictures bound to picture placeholders with fit cover and no crop). Scoring is penalties: content that finds no slot (heavier for titles and text), empty slots left behind (heavier for picture slots), with a bonus when every picture gets a picture slot; the eight lowest are shown. Previews apply the same ops to a one-slide copy of the deck and render through the normal raster path at a quarter scale into boxes whose aspect ratio is reserved before any canvas arrives, so the grid never moves while previews land; applying uses the very ops that were previewed, as one undo step. The camera is a flag on an ordinary shape (camera: true) rather than a new element type, so every renderer, exporter and agent tool handles it unchanged as the shape; only the show adds a muted, mirrored video over the shape's box (hidden until its first frame, rounded for ellipse and roundRect), shares one getUserMedia stream across all views of the show, skips it for network guests, and stops the tracks when the show closes.

## 92. New-deck defaults, picture-filled text, macOS devices · _v0.11.7 (services/templates new_deck; routers/system set_settings; ui/dialogs-file.ts PreferencesDialog; editor/text-effects.ts pictureFill; render/text-fx.ts fxCss; src-tauri Info.plist, entitlements.plist)

Default size applies only when the caller gave none, so the compiler, agents and imports that pass a size keep theirs; default fonts overwrite the theme font slots (major, minor) of the deck and of any master carrying its own theme, which works because template text styles refer to +mj and +mn rather than naming fonts. Picture-filled text had a model, a renderer branch and a .pptx writer but no control, and the renderer branch was broken twice over: it put background shorthand into background-image with an empty media address, and the url's double quotes ended the style attribute early; it now writes the background shorthand with single quotes. The picture's media entry and the run change are two applies sharing one coalesce key, so Undo takes both. Info.plist in src-tauri is merged by the Tauri bundler; without the usage strings macOS refuses camera and microphone access silently, and the hardened runtime also needs the device entitlements.

## 93. The drag-box rule · _v0.11.8 (editor/stage.ts marqueeRule, setMarqueeRule; app.ts settings; ui/dialogs-file.ts PreferencesDialog)

No source states PowerPoint's rule and the owner has not chosen, so both rules exist and the existing one (touch: any overlap selects) stays the default; enclose selects only frames fully inside the box. The rule is a module value in the stage rather than an editor option because it is a per-person preference read once from settings at start and changed live from Preferences, with nothing per deck. Frames are the unrotated element frames the touch rule already used, so a rotated shape is judged by its unrotated box under both rules.

## 94. The sharing relay and other publishers' catalogs · _v0.12.0 (relay/formdeck_relay.py; services/relay.py; services/share.py is_lan, urls; routers/share.py ShareGate, put_relay; services/addins.py third_party_urls, set_third_party, _third_party; ui/dialogs-share.ts; ui/dialogs-addins.ts CatalogsDialog)

The owner chose local sharing as the default with a hosted relay as an option, and both a curated and an open add-in catalog. The relay is not a service formdeck runs: it is a forwarder the person deploys, and formdeck dials out to it, so no port on the person's computer is opened to the internet. Requests from the relay are not sent to the LAN listener: the engine builds an ASGI scope for each one and calls its own app in-process, marked fd_relay with client "relay-guest", so the existing ShareGate applies unchanged (is_lan now also answers true for fd_relay, and the on/off check follows whichever channel the request came by) and loopback-only routes cannot be reached even if a gate rule were wrong. The relay routes by a cookie set on the /h/<host>/ entry link, because the window loads /assets and calls /api at the root; that limits one formdeck per relay origin per browser at a time, written in relay/README.md. Guest WebSocket frames the engine sends before the relay has accepted the guest's socket are buffered per stream (early) so the first live messages are not lost. Bodies travel base64 in JSON and whole, capped at 64 MB, which is simple and enough for decks; streaming large media through the tunnel is left for when someone needs it. Third-party catalogs are a setting list beside the official index; their entries keep the same validation, are tagged with the publisher host, never shadow an official id, install with source publisher:<host>, and the consent dialog and card say they were not reviewed. Catalog dialog text uses template literals because the i18n extractor reads markup text only from those.

## 95. Relay streaming and the empty-body race · _v0.12.1 (services/relay.py _http; relay/formdeck_relay.py forward, tunnel; io/guest.ts shareRefused; main.ts)

Whole bodies in one JSON frame broke at 16 MB (uvicorn's default WebSocket frame limit on the relay closed the tunnel), so the engine now answers each forwarded request as res (status and headers), any number of body frames of at most 512 KB, and end; the relay hands the guest a StreamingResponse fed from a per-request queue and keeps the engine's content-length, so Range requests and video seeking work. Streaming exposed an ordering bug: the relay created the queue when the res frame arrived, and when body and end were read before the request handler resumed, the handler found no queue and sent an empty body. The queue is now created before the request is forwarded. The empty /api/share/me that this produced made a guest window boot as the owner window and call owner routes (all refused by the gate); the window now shows a plain message when the share check is refused instead of starting at all.

## 96. The slide-edge line, and the relay over HTTPS · _v0.12.2 (styles/slides.css .fd-slide; render/slide.ts slideBackground; relay/formdeck_relay.py headers_of, main; services/relay.py _scope; routers/share.py ShareGate)

The faint light line at the right (and sometimes bottom) edge of dark slides came from two layers anti-aliased along the same fractional edge: the slide box painted white, and the scaled background layer on top. Coverage blending lets a share of the lower layer through even when the upper one covers the same area, so no inset or overhang fixes it; only one layer may paint there. The box is now transparent and the background layer supplies the white for "no fill" and behind pictures that do not cover the slide, which also makes the editor, thumbnails and the show agree. A sweep over 201 window sizes found the line in 105 before and none after. It had looked intermittent only because earlier probes used a brightness threshold above its grey. For HTTPS, the relay states the guest's scheme in its own header (x-formdeck-scheme, replacing any a guest sends) because the relay, not formdeck, terminates TLS; formdeck sets the share cookie Secure from it. Forwarded headers are believed only from configured proxy addresses.

## 97. Select first, edit on text · _v0.13.0 (editor/stage.ts overText, down clickEdit and reduce, drawOverlay, editKey Escape, marqueeRule; app.ts Escape; styles/slides.css .fd-flow; editor/editor.ts prunePeers)

The rules come from .claude/skills/formdeck-skillset/references/powerpoint-parity.md, which cites the Microsoft pages. A click starts editing only when the pointer is over a text node's client rects (or an empty placeholder's prompt), measured with Ranges at pointerdown and acted on at pointer up, so the border and empty box area select; this replaces "any placeholder edits on first click", which hid handles and made Esc look like it lost the selection. The edit's Esc stops propagation because endEdit turns contenteditable off before the event bubbles, so the window handler could not tell it came from editing. Handles stay drawn while editing (the dashed is-editing border already marks the state). The marquee default became enclose, the PowerPoint rule; entry 93's touch rule stays a preference. .fd-flow is user-select none except while contenteditable, because thumbnails, layout cards and the sorter render the same flows and dragging a thumbnail painted browser text selection. Peers expire 20 s after their last presence message on one rescheduled timeout, since the engine sends no leave message.

## 98. Formatting the selection while editing · _v0.13.0 (editor/stage.ts savedRange, rememberSelection, editFormat fontSize; editor/toolbar.ts fillSystemFonts, ensureFontOption, wireSize; ui/dropdown.ts onOpen; render/fonts.ts loadSystemFonts, SIZE_PRESETS, stepSize; render/text.ts inlineDelta; editor/actions.ts runStyleOps)

The font dropdown's search box and the size field take focus, so the editing Range is cloned when they open or are pressed and restored in editFormat before execCommand; without it the selection was gone and the code restyled the whole box. Size has no execCommand with arbitrary values: fontSize 7 marks the span and the span is then given the renderer's own calc(var(--k) * Npx) form, which inlineDelta reads back into run.sz on commit. System fonts come from the Tauri system_fonts command (fontdb) or queryLocalFonts, once, appended as an optgroup so the bundled and deck groups never re-render. A font the list lacks gets one extra option so the name shows. runStyleOps writes into lstStyle levels when a placeholder has no runs of its own, which resolve.ts already honours.

## 99. Chat in the dock · _v0.13.0 (ui/terminal-dock.ts showChat, closeChat, select; app.ts getDock makeChat, agent-chat; editor/inspector.ts agent page; ui/icons.ts agentChat)

Follows formlit 0.45.3 (same owner, Apache-2.0): chat is a tab in the terminal dock beside Claude Code and the shells, with formlit's chat bubble icon. The ChatPanel is created on first open through a factory the app passes in, so the dock module stays free of deck and dialog imports and the panel's 1.5 s status poll no longer runs from a hidden side panel. The dock's Claude Code ask bar hides while Chat is active because the panel has its own composer.

## 100. Native save path, drop in the desktop window, show keys · _v0.13.0 (ui/dialogs-file.ts PATH_ROW, browse; app.ts onDragDropEvent; present/show.ts escape, mediaKey, playMedia; editor/media-commands.ts media-start-*, media-volume-*, media-fullscreen, media-hide, media-loop, media-rewind)

Tauri 2's native drag-drop handler swallows HTML drops in the desktop window, so the webview's own drop event opens dropped decks by path; pictures cannot be inserted that way without a file system plugin, so the toast points to Insert. Esc in the show closes a popup or leaves zoom, then exits: PowerPoint documents Esc as End the presentation, and pen or blank states no longer trap the presenter. Media keys act on the first playing media on the slide, else the first media.

## 101. The app icon redrawn as a fanned deck · _v0.14.0 (assets/formdeck_mark.svg; assets/icon_src/; ui/brand.ts MARK; public/favicon.svg, splash.html; src-tauri/icons/*)

The old mark (a slide on a tripod with a stepped pixel edge) read as clip art at Dock size and as a glitch at 16 px, and its tile filled the whole canvas, so on macOS it sat larger than every other app. The new mark is three 16:9 slides fanned from one pivot like a hand of cards, the front one in the existing blue, violet, pink, amber paint with a title bar and rising bars. The macOS .icns uses the 824 px tile inside a 1024 canvas with a 100 px margin and a soft drop shadow; .ico, the PNGs and the web icons stay full bleed as before. Sizes 64 px and below use a simplified drawing (bigger cards, title bar only) because the chart bars turn to noise there. The in-app mark is a separate 64-unit drawing with no filters, so it stays cheap at 20 to 36 px and keeps the {p} id prefix. The tile shadow is drawn as its own layer under an unfiltered tile: with the filter on the tile itself Chromium rasterised the gradient at low precision and showed visible bands. assets/icon_src/ regenerates every file (python3 gen.py, node render.mjs, python3 build.py). Landed on main from the owner's feat/app-icon-redesign branch (78b9784) by hand: the text edits re-made against main, the images and generator copied byte for byte.

## 102. Grid, guides and smart guides as PowerPoint draws them · _v0.14.0 (editor/rulers.ts presets, saveAidDefaults, addGuide, colorGuide, deleteGuide, guide drag; editor/stage.ts snap, equal-spacing gaps, resize snap; styles/draw.css grid; editor/draw-commands.ts)

The spec is the powerpoint-parity reference. The grid is fixed one-inch lines with dots at the chosen spacing because that is PowerPoint's model (the major grid cannot change), and the dots and lines carry a light halo so one colour works on light and dark slides. Snap to grid takes the nearest edge of the moving frame, not only left and top, and is on by default because two of three sources say so. The centre guide pair is added only when guides turn on in a deck that has none, as one undoable step, never on load, so opening a deck never changes it. Guide colour lives in deck.guides; PowerPoint's guide extension in .pptx has no colour, so colours stay in formdeck files. Equal-spacing detection compares only objects overlapping the moving object's row or column, which is where PowerPoint shows it and keeps the check cheap. Resize snap is skipped for rotated and aspect-locked resizes, where an edge snap would break the angle or the ratio.

## 103. Lock aspect ratio · _v0.14.0 (engine/model.ts lockAspect; editor/stage.ts resize; editor/inspector.ts size rows)

Undefined means locked for pictures and unlocked for everything else, because PowerPoint writes noChangeAspect on inserted pictures; a picture read from a file without the flag is stored as false so a deliberate unlock survives. The lock keeps the current frame ratio, since elements do not carry the picture's pixel size.

## 104. Review shows with company · _v0.14.0 (editor/collab-state.ts collab; editor/inspector.ts paintCollab; editor/filmstrip.ts; editor/toolbar.ts approval gate)

The owner asked for review only on the network. One module answers "shared" (local network or relay on, or another window present) and "status visible" (shared, or outside agents allowed, because slide status is also the agent handoff). Comments and Compare stay visible everywhere because PowerPoint has comments on any file. A 403 from /api/share means a guest window, which is by definition shared. Home reads the rule when its cards load, so a change shows the next time Home opens.

## 105. Trash and a pane that stays put · _v0.14.0 (ui/home.ts card menu, selection, trash view, confirm bar; app.ts props hide and restore; io/api.ts trash calls)

Deleting from Home moves to the engine's existing .trash folder and offers Undo, which is the restore route, so nothing is lost by a slip. Confirmation is an in-page bar because the window must not use window.confirm. The ... button sits inside the card button, so it cannot take focus itself; keyboard users get the same menu from the Menu key or Shift+F10. The pane's hidden state is stored beside its width, and a collapse by dragging does not overwrite the saved width, so reopening restores the previous size.

## 106. Review is a choice, made for sharing · _v0.15.0 (editor/collab-state.ts collab.watch; editor/commands.ts review-enable, review-disable, review-toggle; editor/inspector.ts; ui/dialogs-share.ts)

The owner ruled that review makes no sense for one person, so it is a per-deck flag the person turns on when they mean to share, and it travels in the file so a received deck shows review if its sender turned it on. 0.14.0's rule (on when the network or relay was on, or agents allowed) was dropped with the /api/share reads it needed, which had also been asking macOS for Local Network access at every start. Turning it off hides the tools but keeps statuses and comments in the deck, so nothing is lost by a misclick.

## 107. Editing keys as PowerPoint maps them · _v0.15.0 (editor/stage.ts copy drag, resize modifiers, hover box, multi box, nudgeSize, rotateBy, startText; app.ts arrow keys; editor/commands.ts change-case, clear-format)

Ctrl or Cmd is the copy modifier while moving, so on a Mac snapping is skipped with Alt while moving and with Cmd only while resizing; on Windows and Linux Alt always skips snapping and Ctrl resizes from the centre, as Microsoft documents. Ctrl+Arrow converts one screen pixel to points at the current zoom, which is what PowerPoint's fine nudge means. The multi-selection box scales unrotated frames about the box, so rotated members are approximate. The hover outline is one node moved on pointermove, never created per object.

## 108. Slide show keys and picture tools · _v0.15.0 (present/show.ts KEYS, stepZoom, help, all-slides, hotspots; editor/crop-tool.ts CROP_SHAPES, crop-aspect-*, picture-reset-size; ui/dialogs-compress.ts; ui/dialogs-replace-fonts.ts; ui/dialogs-file.ts dpi)

Minus ended the show, which is how a presenter zooming out lost the room; it now zooms out as in PowerPoint and only Esc ends. Picture export offers dpi because PowerPoint's default is 96 dpi (1280 by 720 for widescreen) and people compare file sizes in those terms. Compress Pictures re-encodes in the engine with Pillow and keeps the original when the result is not smaller.

## 109. Export as PowerPoint lays it out; AutoFit readout · _v0.16.0 (ui/dialogs-file.ts PDF Publish, perPage, order, frame; automation/agent-bridge.ts ExportOpts.pdf; editor/inspector.ts autofit labels; render/text.ts fitScaleOf; editor/toolbar.ts size readout)

PDF Publish options are passed as compose metadata so the engine lays out handouts and notes pages from the same slide rasters it already has; the window draws nothing new. The size box shows stored size times the live fit scale only for shrink-on-overflow, because that is what PowerPoint shows; the number can lag one refresh behind a re-fit since the toolbar syncs before the stage re-measures. The AutoFit buttons keep short labels for the narrow panel and carry PowerPoint's full names as tooltips.

## 110. A presentation opens as itself from every door · _v0.17.0 (ui/home.ts hero drop, pick; app.ts openFiles)

The tester dropped a .pptx on Home and got a formdeck template with the slides redrafted inside it, because the hero zone and Choose files handed every file to material intake. Every Home entry now goes through openFiles, which decides by extension: presentation and formdeck files import as their own deck, anything else is material for intake. openFiles used to return at the first material file, so a deck after it in the same drop never opened; decks now open first and the material goes to intake once.

## 111. Preferences live with the engine · _v0.17.0 (io/ui-settings.ts syncUiSettings; main.ts boot order)

Webview storage is per origin, so a different engine port or a cleared webview dropped every layout and aid preference. Rather than touch the thirty sites that read storage, one boot step seeds storage from settings.ui before the app module is imported, and wraps Storage setItem and removeItem to mirror formdeck keys back with a short debounce and a keepalive flush on pagehide. The app import is dynamic so module top-level reads see seeded values. The inline theme script in index.html still reads storage before the seed, so on the first boot after storage loss the default theme paints until startApp applies the seeded one; every later boot reads the restored value. Guests never mirror: the engine refuses them the settings route, the read fails, and the wrap is never installed.

## 112. The agent hands off; people review · _v0.17.0 (editor/inspector.ts syncHandoff, Agent handoff section; engine/model.ts Slide.agent; editor/stage.ts and editor/rulers.ts Mac modifiers)

Review status is a verdict between people, so the agent's own report moved to slide.agent and the Agent tab, where a row goes to its slide and the check mark clears it as an undoable step. Mac modifiers follow PowerPoint for Mac and never mean two things: Option copies (objects and guides), Control or Option resizes from the centre, Cmd skips snapping; this replaces the Mac half of entry 107. Snap to grid now starts off by the owner's decision.

## 113. Shapes are drawn, PDFs carry comments · _v0.18.0 (editor/draw-tool.ts shape mode, box, finishShape; editor/draw-commands.ts draw-shape; ui/dialogs-insert.ts gallery; ui/dialogs-file.ts paper, comments; ui/dialogs-compress.ts skip; io/ui-settings.ts theme key)

The gallery arms the existing DrawTool rather than a second drawing path, so Esc, the hint bar and the drawing layer behave as for freeform and connectors. The gallery goes through the draw-shape command's runWith with a geom, which keeps shape:<geom> as an immediate insert for agents and the palette: an agent's run_command must never leave the person's window waiting for a drag. A click without a drag gives 72 pt because PowerPoint adds the shape "in a predefined size", about an inch. Compress leaves a JPEG alone when it is already no wider than the target, since re-encoding it only shaved a couple of KB and cost quality. The theme key predates the formdeck prefix, so the mirror pattern names it explicitly.

## 114. Closing the partials from the window pass · _v0.19.0 (render/text.ts readParas, runCss links; editor/stage.ts textGrowOps, restoreSelection; editor/inspector.ts autofit; editor/actions.ts changeLayoutOps; editor/points-edit.ts node; editor/draw-commands.ts; app.ts palette; present/video-export.ts and ui/dialogs-file.ts codecs)

readParas reads every p or div child and wraps loose text, because a shape created with no paragraphs gives the browser nothing to type into and it invents bare text and plain p elements. Resize shape to fit text is measured from the laid-out flow (scrollHeight against the text area's clientHeight) and written as the frame height in the same step as the typing, so the saved deck and the export carry the size the person saw; rotated shapes are skipped because their box is not the text's box. A layout change pins only placeholders that have no slot of the same index and kind in the new layout, which is where the fallback chain would have stacked them. Edit Points commands take the right-clicked point or else the selected one; segment commands still need a segment. Links draw underlined in hlink unless the run has its own colour. The palette remembers the text range when it opens and restores it before running, because closing a dialog hands focus back with a different selection. Video MP4 is offered only when an avc1 codec is supported; plain video/mp4 in Chromium means VP9 in MP4.

## 115. Drop anything, save anywhere · _v0.20.0 (app.ts dropFiles, unpackFiles, dropDesktop, save-copy; ui/dialogs-file.ts pickTarget, pickFolder, deliver, saveAsFile, ExportDialog run; ui/home.ts hero drop; editor/editor.ts insert cascade)

One drop handler on the editor root and on Home takes decks, media and zips, so a file dropped outside the hero is no longer swallowed by the hero's own handler. Zips are unpacked by the engine and treated as if their contents had been dropped. Pictures go into the deck that was open at drop time, before any dropped deck opens; with no deck open they go to New deck from files, the same in the browser and the desktop. Pictures inserted together cascade by 24 pt so none hides another. Save As and Export ask where to write with the system save panel (Tauri dialog save, the File System Access picker in Chromium, a download elsewhere), because a typed path assumed people know their folder layout; the path row stays hidden and only feeds the panel's starting folder. A multi-slide picture export on the desktop asks for a folder, since it writes one file per slide. Save a Copy in Library keeps the old in-library dialog.

## 116. An icons-only rail, the Quick Access Toolbar in the status bar · _v0.21.0 (ui/ribbon.ts setCompact, candidates, fit re-expand pass, qatHost; ui/qat.ts; styles/ribbon.css is-compact; styles/shell.css status; ui/key-tips.ts; editor/toolbar.ts editing group, font rank, ribbon-compact; ui/icons.ts iconRail)

The icons-only ribbon is the same tabs and groups drawn as one row, not a second toolbar: compact mode limits each group's fit steps to icons only (level 2) or one dropdown button (level 3), and CSS lays the group's stacks out in a row and hides the group labels, so commands, state, key tips and customization stay the ribbon's own. A group holding a gallery is always a dropdown in the rail because a gallery cannot be shorter than its thumbnails. The fit pass now gives width back after collapsing: groups collapsed from the right are re-expanded, leftmost first, while they still fit, so the rail and a narrow full ribbon no longer leave a gap at the right. Font has rank -1 so it is the last group to fold. The Quick Access Toolbar moved into the status bar in every mode, which removes its row; the above or below setting went with it. A key tip that would fall below the window is drawn above its button. Editing was four rows in a three-row group; Select All and Selection Pane now sit under a Select menu, as in PowerPoint.

## 117. The window takes poster frames for agents · _v0.21.1 (automation/agent-bridge.ts videoFrame)

video_frame loads the clip in a muted detached video element, seeks to the requested time or a tenth of the clip capped at one second (the first frame is often black), draws it to a canvas, uploads it as a JPEG and returns the media record; the engine sets the poster. The element is unloaded in finally so a failed or slow clip never keeps a decoder open. A codec the window cannot play is reported, not retried.

## 118. One command shape across the family · _v0.22.0 (ui/commands.ts Command, CommandParam, call, blocked; automation/catalogue.ts checkParams, runWithParams, buildCatalogue; editor/param-commands.ts; editor/draw-commands.ts draw-shape; ui/dialogs-insert.ts; ui/icons.ts agent)

ui/commands.ts now has formvis's and formlit's structure: a Command carries its own catalogue words (group, description, when, mutates, risky) with automation/command-meta.ts as the fallback, params is a record of JSON Schema style entries keyed by name, and run takes those params, so the separate runWith is gone; Commands gains call for a command that works in the background and blocked with why for a reason outside the deck. The commands themselves stay formdeck's. A parameter command runs the action when it is given params and opens its dialog when it is not, which is how the palette and menus still reach the dialog. CommandParam keeps two fields the siblings do not need: format color (a hex value or a theme slot) and example, the dialog's placeholder; the dialog label is the parameter's description. The engine's list_commands line and the cli read the record. The agent icon is formlit's robot head, because the old prompt-and-sparkle read as the terminal next to it.

## 119. Start is a presentation, not a sparkle · _v0.23.0 (ui/icons.ts presentation; ui/home.ts nav)

The Home Start item drew the three-star sparkle, which formdeck uses for AI features, so it read as an AI action. It now draws presentation: the projector board of the present icon with a rising chart line in place of the play triangle, so it says open a presentation without suggesting the slideshow starts. Sparkles stay only where AI is involved.

## 120. A dropped picture or video no longer locks the window · _v0.24.0 (editor/stage.ts dragstart guard, move stale-drag check; styles/slides.css fd-video, fd-el; src-tauri/src/main.rs main window)

In a browser a dropped picture or video inserts, drags and undoes, so the lock was the desktop window. Two things there strand it. After a drop from Finder or Explorer the other app keeps focus, so Delete, arrows and Ctrl+Z go nowhere and the first click only activates the window; the main window now takes focus on every file drop and accepts the first mouse click. And WebKit can start its own drag on a slide element (a video had no drag guard), which the desktop file-drop handler swallows, so the drag never ends and every later click is eaten; the viewport now cancels dragstart outside text being edited and slide elements carry -webkit-user-drag none. A mouse move with no button held while a drag is still open ends that drag, so a pointerup lost to the other app cannot leave a picture stuck to the cursor.

## 121. The owner's icon · _v0.24.0 (assets/icon_src/formdeck_icon_source.png; assets/*.png, formdeck_mark.svg; src-tauri/icons/*; public/favicon.*, icon-*.png, apple-touch-icon.png, splash.html; ui/brand.ts MARK)

The owner supplied the icon as one 1024 px PNG: the macOS 824 px tile with its shadow inside a 100 px margin, the same geometry the .icns already used. That PNG is now the source of every raster: the .icns and assets/formdeck_icon_macos.png use it as is, and the full-bleed files (.ico, the PNGs, the web icons) crop the tile and drop the shadow from its edge. Small sizes are the same drawing downsampled, since the new mark has no chart bars to turn to noise. assets/icon_src/gen.py and render.mjs still draw the previous mark, so running them would bring it back; the PNG is the source now. The in-app mark, favicon.svg, splash and formdeck_mark.svg are a hand-drawn 64-unit SVG of the same picture (three fanned cards, the front one in the blue to amber paint with a title bar, three bullets and a moonlit landscape), no filters, ids still prefixed per copy.

## 122. The ribbon shrinks level by level · _v0.24.0 (ui/ribbon.ts fit tiers and re-expand; styles/ribbon.css lone large button; editor/toolbar.ts Home Clipboard)

The fit pass used to step every group by the same index into its own list of distinct widths, and those lists differ: a group whose next narrower width is its single dropdown jumped straight to it while the groups to its left still had full-size buttons, so at 1100 px Paragraph, Drawing and Editing lost their labels next to a Clipboard with a whole column for Format Painter. Steps now have a tier (gallery size, then rows with labels, then icons only, then one dropdown) and the pass moves every group to a tier before any group goes to the next, in the old rank order. The re-expand pass gives width back to the most collapsed group first, so the room left over goes where a group lost the most. A group with one large button at the rows or icons tier is one row tall, so its button sits in the middle instead of at the top of a three-row grid (Comments, Symbols, Add-ins). On Home, Format Painter is a row under Copy as in PowerPoint and Duplicate an icon beside Copy, which frees a full button column. Only data-lv and --gal-n change; no ribbon node is created or removed.

## 123. No sparkle icon · _v0.25.0 (ui/icons.ts ai, effects; editor/toolbar.ts; editor/media-commands.ts; ui/chat-panel.ts)

The owner banned the three-star sparkle. AI picture commands now draw ai, a processor chip with an A on it, which says the work is done by a model without a star. Shape, picture and SmartArt effect menus draw effects, a square with a drop shadow, since what they open is shadows, glows and bevels. Chat tool rows draw the agent robot because a tool row is the agent acting. The sparkle key is removed, so any new use fails the type check. The Tabler library behind Insert > Icons still offers its sparkles icons as slide content; that is the user's material, not interface.

## 124. One row grid across the ribbon, free room spread · _v0.25.0 (styles/ribbon.css panel, group, gbody, stack, row, large button, big-group grid; styles/ribbon-galleries.css tile; ui/ribbon.ts spread)

The owner wanted every row to line up across the whole ribbon and the empty room used. Every group body is now exactly three control rows tall and the panel's vertical padding is what the density leaves over, so the three row lines are the same in every group. Stacks start at the first row instead of centring (a two-row stack used to sit between the lines), the big-group grid has no row gap, and a large button is a two-track grid: its icon centred over rows one and two, its label on row three, on one line. Gallery tiles use the same tracks, so None, Fade and Appear label on row three too. After the fit picks levels, spread measures how much one pixel of gap widens the tab, gives up to half the free room to gaps between buttons (at most 6 px), then the rest as group side padding (at most 40 px each side), so a wide window fills without sparse tabs turning into a few buttons lost in wide groups. Both are CSS variables on the panel, cleared before measuring, so the measured widths stay the unspread ones.

## 125. A drop lands under the pointer · _v0.25.0 (app.ts dropFiles, dropPaths)

A picture dropped onto an empty placeholder used to fill the placeholder, which reads as the drop going somewhere else, so drops now always centre on the release point; clicking a placeholder's prompt still fills it. In the desktop window the drop position was divided by devicePixelRatio, but wry reports it in CSS pixels on macOS and Linux (WKWebView draggingLocation, WebKitGTK) and only WebView2 on Windows reports physical pixels, so on a Retina Mac every drop landed at half its coordinates. Only Windows divides now.

## 126. Content shows on the pasteboard · _v0.25.0 (styles/slides.css .fd-canvas > .fd-slide)

Objects past the slide edge are visible and selectable in the grey area around the slide, as in Google Slides. Only the editor canvas lifts the slide's clip (overflow on the slide and its inner box, paint containment dropped); the background layer is still the slide's size, and thumbnails, the show, the sorter, print and exports keep clipping, so what is off the slide never shows in the presentation.

## 127. Home is two rows · _v0.25.1 (editor/toolbar.ts Home groups; styles/ribbon.css panel[data-tab="home"])

The owner laid out Home: two rows only, and Clipboard as three columns with Paste and Format Painter as large centred buttons either side of Cut over Copy. Every Home group is rebuilt to two rows instead of padding three: Slides puts Layout and Reset over Section, Hide and Delete; Font puts the font, size, grow, shrink, change case and clear over the eleven style buttons; Paragraph puts the list and indent buttons over horizontal and vertical alignment; Drawing keeps Shapes and Arrange large beside Shape Fill over Shape Outline; Editing puts Find and Select over Replace Fonts. Duplicate (a second copy icon next to Copy), Edit Points and Insert Link leave Home; they stay on their own tabs, menus and keys. The two rows are each one and a half control heights, so the body keeps the height of the three-row tabs and switching tabs never moves the slide; controls are ctl-md tall and centred on the row lines, and a large button's icon sits on row one and its label on row two. Home's spacing is tighter than the other tabs (6 px group and text-button padding, 4 px inside large buttons) so the whole tab fits at full size from about 1550 px; Clipboard has rank -2 so it is the last group to shrink, and the shrunk grid flows in order without dense packing so Format Painter never jumps under Paste.

## 128. Autoplay video has no player chrome in the show · _v0.25.2 (render/slide.ts mediaBlock)

A video set to start automatically is part of the slide, not something the audience operates, so in show mode it renders without the controls attribute and with picture-in-picture and remote playback disabled, which removes the play button, time, progress bar and the browser's hover buttons. Videos that start in the click sequence or when clicked keep their controls, because the presenter may need them. Playback is still driven by the show (playMedia, the media messages to the audience window and presenter view), which never relied on the native controls.

## 129. A video is patched, never rebuilt, and autoplay starts on its first frame · _v0.25.3 (render/slide.ts patchMedia, mediaBlock; present/media-play.ts preparePlayback; styles/slides.css fd-video.is-auto)

Reconcile repaints an element whenever its JSON changes, and for a video that meant a new video element, which reloads and blinks, on every volume, loop, rewind, start or hide change. patchMedia now keeps the element when the source is the same: it updates the frame style, the locked and placeholder classes and the video's own attributes in place (leaving src, style and the show's data- flags alone) and seeks instead of reloading when only the start point changed; a new source still repaints. In the show an autoplay video renders without its poster and preloads in full, and preparePlayback seeks to the start rather than calling load(), because the poster is taken part way into the clip, so the audience saw it for about half a second and then a jump to the first frame. Until the first frame decodes the autoplay video's box is transparent rather than black, so the slide shows and the video appears once, when ready.

## 130. The credit reads by nodemode-ai · _v0.25.3 (ui/home.ts brand)

The Home brand line is the owner's account name, so it is marked translate="no" and reads the same in every language; the old "by NodeMode" key and its translations are left unused.

## 131. Hiding the Format pane is a tab on its edge · _v0.25.3 (styles/shell.css fd-props-hide; ui/panel-group.ts fitTabs)

The hide button sat in the top right corner over the top group's Minimise button, and the rule meant to leave it room targeted the first group in the column, which is the hidden Objects group. Reserving the room cut the tab labels short, so the hide control moved to a slim tab on the pane's left edge at mid-height, the mirror of the tab that shows the pane again at the window edge; with an add-in pane open it sits left of both columns. The tab strip now re-fits once web fonts load and keeps a 2 px margin, because a fit measured with the fallback font let labels overflow by a pixel once Inter arrived.

## 132. The menus live in the macOS menu bar on the desktop · _v0.26.0 (ui/native-menu.ts; app.ts menus, syncChrome, menus-in-window; index.html pre-paint; styles/shell.css has-native-menus)

As in formvis 1.95.8, the desktop app on macOS builds its menus in the system menu bar from the same MenuDef list and command registry as the in-window bar, so labels, order, submenus, separators, enabled and tick states never differ; the in-window bar hides and the title bar drops to three columns. The class that hides it is set in the pre-paint script from the same test the app uses (Tauri, a Mac, Menus in Window off), so the in-window bar never paints and then vanishes; if building the native menu fails before it ever lands, the class comes off and the in-window bar stays. Three things differ from formvis. An accelerator is attached only to a combo with Cmd, Ctrl or Alt, or to a function key, because a plain key such as Backspace or an arrow as a menu key equivalent would be taken from text fields; those keys stay with the page's key router, which still runs them. While a text field, text area or text box has focus the six edit items (Undo, Redo, Cut, Copy, Paste, Select All) are the system's own, sent to the web view, because WKWebView only copies, pastes and undoes text through the Edit menu, and a deck command bound to Cmd+C there would copy slide objects instead of the selected text; focus moving in or out rebuilds the menu. While a dialog is open every formdeck item is disabled and does nothing, matching the key router. The menu is rebuilt when a dynamic menu changes shape (Slide in the master view, layouts, add-ins), checked on each refresh, which runs from syncChrome and after each pointer or key release, grouped into one pass per 150 ms. A Window menu (Minimize, Zoom, Full Screen, Bring All to Front) is added before Help for macOS, and Help is registered as the system Help menu so its search works. View > Menus in Window (macOS desktop only) keeps the in-window bar from the next start.

## 133. Show videos open on their first frame and play from it, in every start mode · _v0.26.1 (render/slide.ts mediaBlock; present/media-play.ts preparePlayback, finish; present/show.ts decode, stageClick; styles/present.css fd-show-layer, video cursor)

The owner saw three faults: a video set to start when clicked skipped to the next slide when clicked, an automatic video showed its thumbnail for about half a second before playing, and a click-sequence video showed the thumbnail and then jumped into play. The click fault was the show's two slide layers: once a transition ends neither layer is on top, so the later one in the DOM, empty, covered the slide and took every click, which then advanced the show; the layers now take no pointer events and only the slide content does, so a click reaches the video (and any link or audio icon on alternate slides). A click on a video toggles play and pause, as a click on audio already did. The flashes came from the poster: a poster is a frame taken part way into the clip, so showing it and then playing is always a jump. In the show no video carries a poster, every video preloads in full and sits on its start time, and the slide is not revealed until each video on it has a decoded frame (the same capped wait as pictures), so the first thing on screen is the frame playback starts from. Preparing a video only seeks when it is away from its start, because a seek to the same time still blanks a frame in WebKit, and Rewind after playing seeks to the start instead of reloading to the poster. Show videos have no native controls, so nothing appears over them on hover; P, Alt+P, Q and the arrow keys still drive playback. The editor keeps its poster.

## 134. Home's side panel resizes and collapses like the deck panes · _v0.26.1 (ui/home.ts sidePanel; styles/shell.css fd-home grid, fd-home-resizer, fd-home-nav-hide, fd-home-nav-show)

Home's grid is the side panel, a 6 px resizer and the page, with the panel width in --fd-home-nav-w; dragging the resizer sets it between 180 and 420 px, and dragging below 120 px collapses the panel, as the Format pane does. The collapse control is the same slim tab as the Format pane's, mirrored: at mid-height on the panel's right edge with a left chevron, and once collapsed a tab at the window's left edge with a right chevron brings it back. Width and collapsed state are kept in formdeck.homeNav and formdeck.homeNavHidden and applied while Home is still hidden, so it opens at the saved size. The page column is placed with grid-column -2 / -1 so it stays in the last column when the panel and resizer leave the grid, and below 720 px all three give way to the narrow tab row as before.

## 135. A Notes button in the status bar · _v0.26.1 (app.ts status bar, hooks shown; editor/commands.ts toggle-notes checked; styles/shell.css fd-st-notes)

As in PowerPoint, the status bar carries a Notes button just left of the four view buttons; it runs toggle-notes and is drawn on while the notes pane shows, through a new shown(part) hook that View > Speaker Notes also uses for its tick. Toggling a pane now runs syncChrome so the button follows at once.

## 136. Videos show their first frame everywhere they play · _v0.27.0 (render/video-still.ts; render/slide.ts mediaBlock, patchMedia, SlideView; app.ts attach; present/show.ts)

The owner still saw the thumbnail, and a short flash, in the editor on every slide change and in all three show start modes. WebKit, unlike Chromium, replaces a poster with the video's first frame as soon as that frame loads, so a poster taken part way into the clip is always a visible jump there, and with no poster the box is empty until the frame decodes. In the editor stage and the show every video's poster is now a still of the frame at its start time, captured once by the window (an off-screen video seeked to the start, drawn to a canvas, saved as JPEG through the engine) and kept by the engine, so poster and first frame are the same picture and any swap between them is invisible. Opening a deck, and starting a show, checks every video's still, captures the missing ones one at a time, and decodes them into memory, so even the first visit to a slide has the picture ready; a video seen before its still exists asks for one when its metadata loads, and patchMedia asks again when the start time changes. The person's own poster frame is still what slide thumbnails, the sorter and exports show. Live videos have a transparent box rather than a black one.

## 137. Selecting a video opens Video Playback, and the player can be turned on · _v0.27.0 (editor/toolbar.ts contextTabs, Playback Video Player group; editor/media-commands.ts media-controls-editor, media-controls-show; engine/model.ts ShowSettings.mediaControls; present/show.ts stageClick)

Selecting a different video or audio clip switches the ribbon to its Playback tab once; selecting the same clip again leaves the tab where the person put it. The Playback tab has a Video Player group: In Editor shows the browser's player on videos in the editor (a preference kept in formdeck.editorMediaControls, applied to live videos at once), and In Slide Show shows it on every video in this deck's slide show (show.mediaControls, saved with the deck and undoable). With the player on in the show, a click on the video is left to the player rather than toggling playback a second time.

## 138. The desktop opens from a real splash straight into the finished app · _v0.27.0 (public/splash.html; ui/dom.ts revealApp; src-tauri/src/main.rs Boot, reveal_when_ready, set_alpha, app_ready, app_shown, splash_ready; tauri.conf.json splash window, macOSPrivateApi; Cargo.toml macos-private-api, objc2-app-kit, gtk; build.rs and capabilities)

The owner saw the whole window flash white and barely saw the splash. The main window used to be created visible as soon as the engine answered, so the web view showed its default white until the page painted, and the splash closed at the same moment. Now the main window is built hidden on the app's dark background with the splash kept on top, and the splash is a transparent window holding a card with 18 px rounded corners (transparency needs macOS's private window API, enabled in the config and the tauri feature), with the mark, a stage line and a loading bar. The bar follows real stages, reported by the shell (engine up, page loaded, app ready) and capped by elapsed time, so it never runs ahead of the work and never sits still. The page reports ready once revealApp has run and the fonts are in, with its own background colour, which the shell gives the window so any frame before the content matches it; revealApp no longer depends on animation frames alone, since a hidden window gets none. A web view in a hidden window does not paint, so on macOS and Linux the main window is shown at zero opacity (NSWindow alphaValue, GTK opacity) as soon as the app is ready, the page waits for its visible pictures to decode and its template previews to draw, then two frames, and reports shown; the window then goes to full opacity in one step and the splash closes. The splash stays at least 2.34 s plus its 0.26 s finish, 2.6 s in all, counted from when the splash itself appeared; on Windows, without the opacity step, the window is shown once that time is up and the splash stays on top until the page reports shown.

## 139. A video never shows a frame other than its start frame before it plays · _v0.27.1 (render/video-still.ts settle, capture, store; render/slide.ts elementHtml background, patchMedia is-frame; styles/slides.css)

The owner's screen recording showed, on every switch to a slide with a trimmed video, a different picture for about 150 ms before the right one. WebKit was the cause, not the poster: for a video whose source carries a start fragment (#t=1.5), WebKit reports the start time as soon as the first data loads but paints the clip's frame 0 until it finishes its own seek, so frame 0 always flashed. Chromium seeks before painting, which is why the earlier checks passed. The same fault made the still wrong: the capture drew frame 0 too, because it trusted currentTime. Now a live video in the editor stage or the show is transparent (no is-frame class) and its element box carries the still as a contained background; when its first data loads it is explicitly seeked to its start, a presented frame is awaited (requestVideoFrameCallback, or two frames, capped at 400 ms), and only then does it get is-frame and become visible, over a background that is the same picture. Playing always makes it visible. patchMedia keeps is-frame when it rewrites the class. The capture appends its off-screen video to the page, always seeks explicitly and waits for a presented frame before drawing. Stills are versioned (v=2 in the URL, _v2 in the file name) so every still captured by the faulty method is captured again, and they are served with no-cache so a replaced still is never held stale.

## 140. The editor's video player locks video editing while it is on · _v0.27.1 (editor/stage.ts playerUnder in down, hoverAt, dbl; editor/media-commands.ts media-controls-editor; app.ts syncChrome hint, View menu; styles/shell.css fd-st-hint.is-warn)

With Video Player > In Editor on, the player's buttons did nothing because a click on a video selected it or started a move. While the player is on, a press, hover or double-click over a video that has its player is left entirely to the player, and turning the player on deselects any selected video so keys cannot move or delete it either. The status bar says the player is on and videos cannot be moved or edited, in the warning colour, and the line itself is the way out: clicking it runs the same toggle. The toggle is also in the View menu, since with videos unselectable the Video Playback tab cannot be reached.

## 141. The status bar keeps Save, and Settings joins the title bar · _v0.27.1 (ui/qat.ts DEFAULT_QAT, load; app.ts title tools)

Undo, Redo and Present already sit in the title bar and the status bar's view buttons, so the Quick Access Toolbar's default is Save alone, and a saved toolbar from before (no v: 2) has those three removed once; anything else the person added stays, and they can still add them back. A rounded Settings button (Preferences) sits right of Undo and Redo, before the separator.

## 142. Own names for borrowed feature labels · _v0.27.4 (editor/toolbar.ts, text-effects.ts, design-ideas.ts, slide-zoom.ts, diagram-commands.ts, inspector.ts, ribbon-galleries.ts; ui/dialogs-diagram.ts, wordart-gallery.ts; automation/command-meta.ts; i18n keys and every locale)

The family IP review (trademarks, item 4, with the owner's exceptions) replaces the other suite's feature names in the interface: Text Art (Insert, the toolbar, the Text Art Styles ribbon group, the gallery, undo labels and a new box's name), Diagram (Insert, the Diagram Design tab and Diagram Styles group, the gallery title, the command group), Crafter Ideas and the Crafter ribbon group, Zoom Slider, and the Morpher transition. Labels change; command ids (`insert-wordart`, `insert-diagram`, `design-ideas`, `insert-slide-zoom`), group ids (`wordart`, `smartart`, `designer`), the transition value `morph`, type and function names and everything saved in a deck stay, so saved shortcuts, ribbon customisations, add-ins and decks keep working. The English keys were renamed in place and each language's value rewritten in place at the same index: Text Art, Morpher, Zoom Slider and Crafter stay as names, Diagram is translated. The other suite's names stay only where formdeck says what a .pptx carries ("SmartArt arrives as grouped shapes", "native WordArt" in the format notes) and in the parity criteria it is graded against.

## 143. Preferences take the family's layout · _v0.28.0 (ui/dialogs-file.ts PreferencesDialog: constructor, syncTools, showSection, markSection, scrollToSection, foldSection, queueSpy, queueWire, drawWire, show; ui/icons.ts pf icons; styles/app-dialogs.css fd-prefs-*; app.ts preferences hook)

The owner asked for the formvis Preferences dialog (FORMVIS_SETTINGS_MAP v1.96.4) in formdeck. The rows and their stores are formdeck's own and unchanged (engine settings through /api/settings, theme and accent in nodemode_ui_settings, density and language as before); what changed is the frame around them. Seven sections (General, Interface, Tools, New Decks, Editing, Video and Audio, Plugins) are cards stacked in one scrolling pane, each with a fold head; a floating rail of section tabs sits left of the dialog, collapsible and remembered under `formdeck.prefsRailCollapsed`; a scroll spy keeps tab and card in step; an SVG wire runs from the active tab to a port at the header divider. Every node is built once in the constructor; `show` and the spy only write classes, attributes, values and the two path strings, and the wire writes only when its path changed. Shared section names and icons follow formvis (General, Interface, Tools, Plugins); the rest are formdeck's. Tools is where the ribbon, the Quick Access Toolbar and the keyboard shortcuts are managed: buttons open the existing customisation dialogs, and Icons-only ribbon, Simplified ribbon and Menus in the window are checkboxes bound to the same commands, so the dialog never keeps a second copy of that state; a command the session does not have hides its row. General gains Reset All Preferences, which clears every `formdeck.` key and `nodemode_ui_settings` and reloads; engine settings, decks and the library stay. `show(h, section)` opens on a section for later Edit menu entries. Labels are plain English for the page translator; new strings show in English until the locale tables carry them.

## 144. The editor's player keeps Video Playback and warns beside it · _v0.28.0 (editor/media-commands.ts playerClip, pinned, dialogClip, PLAYER_EVENT listener; editor/toolbar.ts contextTabs, playerWarn; editor/stage.ts dbl; render/slide.ts PLAYER_EVENT; app.ts syncChrome hint; styles/ribbon.css fd-rb-warn, In Editor on state)

Supersedes the status bar half of 140. Turning In Editor on still deselects videos (a selected video's frame would take the player's clicks), but the clip that was selected stays pinned: with nothing selected and the player on, `playerClip` answers the pinned video on the current slide, else the first video there, and Video Playback stays open for it without reselecting the tab. The playback commands that act on clips use it, and the three that open a dialog select the clip first, since the dialogs read the selection. The warning is a chip in the tab row right after the Video Playback tab, in the warning colour, built once and moved only if the tab moved; clicking it turns the player off. The In Editor button is drawn in the warning colour while on. The status bar no longer carries the warning. Double-click on a video whose player is showing turns the player off (the stage cancels the browser's double-click default and pauses that video); with the player off, Shift and double-click on a video turns it on. The stage signals through a window event so it does not import the command module.

## 145. Added videos get their second frame as the poster · _v0.28.0 (render/video-still.ts secondFrame; editor/editor.ts posters, placeMedia, insertFiles, insertPaths; ui/dialogs-file.ts Video and Audio section)

A clip's first frame is often black or a fade, so a poster taken from it jumps when playback starts. Before an added video is placed, a hidden muted copy plays until requestVideoFrameCallback reports a frame after time zero; the earliest such media time (plus 1 ms, to land inside that frame) is sought, and once that frame is presented it is drawn to a JPEG, uploaded and set as the poster in the same operation list as the insert, so one undo removes both. Without requestVideoFrameCallback it seeks to 0.05 s, which is the second frame from 20 to 30 frames per second. A failure leaves the video without a poster, as before. The engine setting `posterSecondFrame` (default on, saved only when turned off) is the switch, in Preferences > Video and Audio.

## 146. Crafter Ideas lists every layout; suggestions belong to the person's agent · _v0.29.0 (editor/design-ideas.ts layoutsOfMaster, ideasRequest, ideasFromReply, IdeasDialog; ui/dialogs-file.ts Agent layout ideas; io/api.ts ideasStatus, layoutIdeas)

Supersedes 91. The dialog no longer looks at the slide to decide anything: it lists every layout of the slide's master in the master's order and previews each through `changeLayoutOps`, the mapping the Layout gallery applies, so a click does what picking that layout in the gallery does. There is no element classifying, fit score, ranking, filter or cap of eight. Cells are created once per layout and kept for the dialog's life; opening it again reorders and hides them with `hidden` and empties only the picture box, and previews fill boxes whose aspect ratio is reserved before any canvas arrives. The current layout is shown and marked, and clicking it just closes. Comment removed from the old code: none.

With the Agent layout ideas preference on, the dialog asks the person's own agent instead (backend 81, docs/LAYOUT_IDEAS.md). The window sends the raw element `type`, placeholder, text and frame of every element and the slot list of every layout, nothing derived. The reply is checked only for existence (known layout ids, known element ids, known placeholder types, finite frames) and shown in the agent's order; formdeck holds no logic that picks, scores or orders. The cells stay reserved while the agent works; the "Asking your agent" note appears only after 300 ms and hides when the answer arrives. If no agent is reachable or none answers, the note says so and every layout is previewed as above.

`CRAFTER_PLAIN_THUMBNAILS` (and the hidden setting `crafterPlainThumbnails`) is the fallback built and left off: each cell renders the layout with an empty slide, no slide content, and the content is placed only at apply time by `changeLayoutOps`. It has no Preferences control on purpose. Since 0.29.1 the wait note reads "Your agent is thinking. This can take up to 90 seconds." (still shown only after 300 ms, in the reserved note line, and the grid stays clickable; closing the dialog aborts the request) because a connected agent now gets 90 s. The rename of the rehearsal feature to Speech Rehearsal is labels only (command id `rehearse-coach` is unchanged so saved ribbon and shortcut customisations keep working).

## 147. The credit reads by nodemode.ai · _v0.29.2 (ui/home.ts brand)

Supersedes the text of 130: the owner's credit for every form* Home screen is the domain, "by nodemode.ai", lowercase. It stays `translate="no"` and untranslated, so the old "by NodeMode" key and its translations remain unused, as 130 left them. Only the span's text changed.

## 148. Vite 8.3.5 clears the dev server's launch-editor advisories · _v0.29.3 (frontend/package.json devDependencies vite)

Family rule from FAMILY_DEV_PLAN.md v0.4.x Phase 2b (formai_dev sidecar): every frontend installs with zero `npm audit` findings. Vite 8.3.0 carries a `launch-editor` with two command-injection advisories in the dev server (ledger FB-004); 8.3.5 clears them. The pin stays exact. Dev dependency only, nothing in the shipped bundle changed.

Verified: `npm install` then `npm audit` reports 0 vulnerabilities; `npm run typecheck` passes; `vite build` to an outDir outside the repo succeeds; the dev server starts on 5197 printing only the Local address (no Network address) and answers 200. The window was not opened.

## 149. The window smoke (F7) · _v0.29.9 (tests/window/test_window.py)

FAMILY_TEST_PLAN section 4 F7: pytest and Python Playwright 1.63.0 start the engine with `FORMDECK_DIST` pointing at the built `frontend/dist`, an empty `FORMDECK_DATA_DIR` and HOME, on a free port, and open each page in Chromium at 4x CPU slowdown and 150 ms, 1.6 Mbps network. Each page must have a title, no console or page error, no request that fails or answers 4xx or 5xx (so none refused by LocalGuard), and layout shift 0 after load, network idle and a 3 s settle. Pages: `/` (the editor) and `/splash.html` (the desktop shell's loading page, a separate document in `public/`). `/?audience=1` is the same document and needs a deck and a live peer, so it is not a page here. `IGNORED_REQUESTS` is empty. It passes on 0.29.8 with shift 0 on both pages. Proven against a scratch copy: a fixed element moved after load (shift 0.0013), a `console.error`, a fetch of a missing route (404), and a guard that refuses same-origin fetches (`/api/settings` and `/api/share/me` answer 403) each fail it. Needs `npm run build` first; it never runs `playwright install` itself.

## 150. The splash card no longer moves while the page streams in · _v0.29.9 (public/splash.html .card)

FB-104. The F7 smoke, run 15 times under load, failed 2 of 15 on `/splash.html` with a layout shift of 1.0e-4, the node named `svg` at about 2.2 s. The card centred its three children with `justify-content: center`, so when the parser had painted the logo before it reached the label and the progress track, the logo was centred alone and then jumped up 26.5 px once those two arrived. Under a slow CPU the parser yields between them. The logo's offset no longer depends on its later siblings: the card starts at `justify-content: flex-start` with `padding-top: calc(50vh - 63.5px)`, half of the 125 px stack (72 + 16 + 17 + 16 + 4) less the 1 px border, which puts the logo at the same y as before (387.5 px in a 900 px viewport). The label and track appear below it and move nothing. Verified: a server that sends the head and the logo, waits 1 s, then sends the rest reproduces the shift on every run before the change (1.87e-4, node svg) and gives 0 after; the logo y is 387.5 before and after; the test now prints the shifting nodes (`window.__shifts`), copied from the family template.

## 151. build_app takes formcompiler's --config and --target · _v0.30.0 (build_app add_config, TARGET, BUILT)

formcompiler runs `./formdeck desktop build --config '<file>' [--target <triple>]` on macOS and Linux. The file carries the updater settings when the updater key is set and, on macOS without an Apple identity, the ad hoc `signingIdentity "-"`. build_app rejected every option it did not know, so the macOS build always stopped and the Linux build would stop once the key was set. It now takes `--config FILE` (or `--config=FILE`, more than once, inline JSON too) and `--target TRIPLE` (or `--target=TRIPLE`) and passes them to `tauri build`. A relative config path is read from the folder the command was run in (`FORMDECK_CALLER_DIR` from `./formdeck`), because build_app moves to the repo root first. The host check still compares the machine with rustc's host triple; after it, a different `--target` replaces `TRIPLE`, so the frozen engine is copied as `formdeck-engine-<target>` (the name Tauri's externalBin looks for), and the bundle folder becomes `src-tauri/target/<target>/release/bundle`. PyInstaller still freezes for the machine it runs on, so a cross target or `universal-apple-darwin` gets a host-arch engine under the target's name.

## 152. The Windows build stops on a failed step and names the engine for --target · _v0.30.0 (setup/desktop_build.bat :scan; backend/oc_install.bat; frontend/oc_install.bat; setup/install_desktop.bat)

formcompiler runs `call formdeck.bat install`, `install-desktop` and `desktop build --config <file>` in a cmd script that stops when a line leaves errorlevel 1. `formdeck.bat`'s `:collect` loop already forwards everything after `desktop build` to `tauri.cmd build %*`. The install scripts ended on an unchecked `pip install` or `npm install`, so a failure reached the caller only through the errorlevel left at the end of the script; each step now ends in `|| exit /b 1`, as the bash twins already stop under `set -e`. `backend/oc_install.bat` tries `python` before `py -3`, so the Python that setup-python put on PATH makes the venv rather than whichever Python the launcher picks. `desktop_build.bat` reads `--target` from its arguments (cmd's `for` splits `--target=x` on the `=`) into `FORMDECK_TARGET`, which `freeze_backend.bat` already uses to name the sidecar.

Entries 151 and 152 shipped first as 0.29.10, which `backend/tests/test_f4_versions.py` refuses (it allows a one-digit patch only), so the release is 0.30.0 instead.

## 153. Slide fonts load without a stylesheet, so the window's own text never falls back · _v0.30.3 (render/fonts.ts addFaces, FAMILIES; index.html JetBrains Mono preload)

FB-105. The F7 smoke failed on main at 0.30.2 (`/`, layout shift 2.8e-3): two shifts of the same size 59 ms apart at about 12.5 s, the nodes named `fd-rb-group`. The ribbon was not refitting (`--rb-pad`, `--rb-gap` and every `data-lv` stayed the same); its text was. Clipboard, Slides and Editing are as wide as their labels, so when the interface text was drawn for one frame in a fallback face, every group to their right moved and then moved back. A frame sampler in a Linux container at 4x CPU caught it: Clipboard went from 225 to 212.5 px and back, and the home hero text and title tools moved in the same frames. At that moment the home page's template previews call `ensureFonts`, and `FAMILIES` imported each family's fontsource CSS, so about 30 stylesheets of `@font-face` rules were added to the document at run time. On some of those insertions Chromium rebuilt the CSS font faces, the interface's own Inter 400, 500 and 600 among them (they show up loading a second time, and only `index.css` declares 500 and 600), and when the reload from the memory cache missed a frame, the text in those weights was drawn in the fallback face. The loader also re-declared Inter 400 and JetBrains Mono 400, which `styles/fonts.css` already declares for the interface. The test is right: a visible jump of the whole interface is a layout shift.

`FAMILIES` now imports the same files with `?inline`, which gives the CSS text with Vite's asset URLs and adds no stylesheet. `addFaces` parses that text in a constructed `CSSStyleSheet` that is never adopted, and adds one `FontFace` per rule to `document.fonts` with the rule's family, src, style, weight, display and unicode range. Faces added this way are not CSS-connected, so a new deck font never touches the interface's faces, and they still download only when a glyph in their range is drawn. Inter now loads only 700 and 400 italic and JetBrains Mono only 700; their 400 faces are the interface's. Template previews and the font picker are unchanged: `document.fonts.check('700 16px "Montserrat"')` (and Poppins, Sora, Space Grotesk, Outfit, Inter) is true after the home page settles, and the Aurora card draws in Poppins.

Fixing that showed a second shift that had hidden the first in the same container on every run: the five `fd-home-format` chips (MD, PDF and the rest) moved by 1.2e-4 at about 10.3 s. Where neither `ui-monospace`, SF Mono nor Menlo exists, as on Linux, they use JetBrains Mono, which, unlike Inter, was not preloaded, so it arrived after the home page was shown. `index.html` preloads `jetbrains-mono-latin-400-normal.woff2` beside the three Inter files.

## 154. The Help dialog and the About metadata name NodeAgentc, Inc. and the licence · _v0.30.4 (ui/dialogs-file.ts HelpDialog; ui/native-menu.ts About; src-tauri/tauri.conf.json bundle; src-tauri/flatpak metainfo developer)

The launch punch list (2026-11-03): the About of a downloaded app says NodeAgentc, Inc., not nodemode-ai, and lists the licence. formdeck's About is the macOS application menu's panel; on Windows and Linux the Help dialog's head is where the version shows. The head gains a second `fd-note` line under the version, "Copyright 2026 NodeAgentc, Inc." with the licence's name linking the LICENSE file on GitHub (`nodemode-dev/formdeck/blob/main/LICENSE`), and the menu's About item passes `copyright` and `license` with its name. The bundle names the publisher, carries the SPDX id in its copyright line as formMCP and formskills already did, and sets `license` and `licenseFile`; `src-tauri/Cargo.toml` `authors` is the company, which is the .deb's Maintainer, and the Flatpak metainfo's developer is the company. Checked here: the JSON parses and the em dash and emoji check passes; no desktop build was run.

The launch sweep (2026-11-04): `plugins.updater.endpoints` in `src-tauri/tauri.conf.json` named the old `formdeck-updates` release on the private formcompiler repository, which no installed copy can read; it now names the download store's feed, `https://dl.formai.studio/formdeck/updates/latest.json`, the address formcompiler's tauri_config.py writes at build time and the one a local build must carry too. The Flatpak metainfo's homepage names `nodemode-dev/formdeck`, where the repository lives now.

## 155. README in the Form family template (Mackin's #8), merged with main · _v0.30.6 (README.md; src-tauri/tauri.conf.json productName; version sites)

README in the Form family template (Mackin's #8), merged with main. The branch named the compiled app FormDeck (productName, the splash title, the metainfo name) and released 0.30.5 while main released 0.30.4 with the publisher and the licence; both are kept and every version site reads 0.30.6. The in-app menus and the Help dialog still say formdeck, as the branch left them.

## 156. The splash, its corners and the reveal match the Form family reference · _v0.31.2 (public/splash.html; src-tauri/src/reveal.rs, main.rs, tauri.conf.json, build.rs, capabilities, Cargo.toml; ui/dom.ts revealApp)

Owner: all Form desktop apps get formvis's splash, rounded corners and reveal. splash.html is the reference card with this app's name and icon and `formdeckSplashDone`; the staged label and the page-driven bar (`fdBoot`, `splash_ready`) are gone, so the bar runs the family's 2.6 s curve and the shell finishes it. `reveal.rs` replaces the poll thread in main.rs: SPLASH_MIN 2600 ms from `mark_launch`, BAR_FINISH 220 ms, a 20 s FALLBACK, `app_ready` as the single trigger, and `round_splash` (macOS clear window, content layer radius 16, then show). The splash window is built hidden, as the reference does.

Kept from before: `app_ready` still carries the page's background colour for the main window, and the page still waits for fonts, visible images and the home previews (capped at 1.5 s) before it invokes `app_ready`, two frames later, so the first shown frame is whole. `app_shown` and `__fdShown` are removed because the main window is already on screen at alpha 0 on macOS and Linux (GTK opacity via `set_seen`), so it paints while concealed. On Windows the main window is now built visible with the dark background, as the reference does, instead of hidden. The main window builder uses the reference BACKGROUND (10,10,10). No traffic-light placement exists here, so `show_main` omits that call.

_v0.31.3_ The main window builder's failure branch now calls `close_splash`, as formvis does on every failure path. Without it a main window that cannot be built left only the splash on screen, since the old poll thread that used to close it is gone.

## 157. The Form extension host beside the add-ins · _v0.32.0 (extensions/host-bridge.ts vendored, extensions/host.ts, styles/extensions.css; app.ts shell, menus, bridge hook; editor/addins.ts closeAddinPane, onAddinPaneOpen; automation/agent-bridge.ts extension hook)

Owner: every Form app hosts the Form Extension Contract, API 1, the same way. `host-bridge.ts` is the kit's file, copied unchanged; `host.ts` wraps it with formdeck's handlers and UI, so a kit update is a copy again. The add-ins stay as they were: a different manifest, discovery and protocol, so the contract sits beside them and shares only column 6 of `.fd-main` (opening the Extensions pane closes the add-in task pane and the reverse, through the two small exports in addins.ts), the Dialog and toast components and the consent list style (`fd-ai-consent-list`).

The pane is `EXT_PANE_HTML` inside the shell string, so it exists hidden before the first paint; rows, tabs and buttons are patched in place with `patchList`. Dock panel views are appended once and never moved, because moving an iframe in the DOM reloads it; tabs switch with `is-on`. The Extensions menu is a function item so it is read on open, and the three base commands exist from start, so the menu bar never changes size.

`document.apply` is one undo step without touching DeckDoc: for the length of the call the doc instance's `apply` is shadowed with one that passes the extension's label and a fresh coalesce key, so every step the commands make merges into the first on the engine (`COALESCE_SECONDS`, same client); `Reflect.deleteProperty` restores the prototype method. Commands run synchronously, well inside 1.5 s. Risky commands, `ext:`, `addin:`, `addins-` and `ext-` ids are refused so an extension can never export over a file, delete a deck or call another extension. `apply-ops` takes raw ops, the same ops as MCP `apply_ops`.

Polling reads `/api/extensions` every 2 s while the window has focus and compares the JSON; only a changed listing touches rows, commands (re-registered only when the ready commands changed, so the catalogue mirror is not churned) or frames. Reload passes `reload=true` and remounts open panels of development extensions only. Consent is per id, version and permission set in localStorage (the kit's `formext.grants`); concurrent asks for one version share one dialog. The theme maps `--bg-primary`, `--bg-node`, `--bg-tertiary`, `--text-primary`, `--text-secondary`, `--accent-color`, `--border-color`, `--radius` onto the contract names and is resent on `nm:ui-settings-changed`.

Contract update (07:47 kit, re-copied with `cp`): panels open through the kit's `open()`, so consent comes before the frame exists; `openPanel` keeps one pending open per panel so a menu click and a row click cannot mount twice. A development panel remounted on Reload is activated again as a panel. `files.save` in a browser without a save picker confirms the name in formdeck's own prompt and then downloads (the browser adds ` (2)` when the name is taken); Cancel answers -32002.

## 158. The three browser demos open inside the app · _v0.33.0 (ui/demos.ts DEMOS, makeDemo, storeZip; ui/home.ts Demos section, hooks.demo; app.ts openDemo, demo-* commands, Help > Demos; ui/menu.ts data-cmd, data-sub, data-menu; styles/shell.css .fd-demo-grid; scripts/demo-media.py; public/demos/)

The owner's rule is that every Form app opens all of its demos from inside the app; the installed app could not reach `demo/` or `demos/<name>/`. formdeck has no unsaved document: decks live in the library and save as you work, so "a new unsaved document" here means a new library deck that touches nothing else. Opening a demo always creates a new deck, so running it twice gives two copies and never overwrites one the person has changed.

The decks are built by the demos' own code, imported from where it lives (`demo/src/worlds.ts`, `demos/present/src/deck.ts`, `demos/build/src/material.ts` and `library.ts`), so the browser demos and the app share one copy and the demo bundles did not change. Worlds Beyond and the talk are DeckDoc JSON that name pictures by fixed ids (`img_rise`); the window packs deck.json and the pictures the slides, layouts and masters name into a stored (uncompressed) zip and sends it to `/api/import`, whose `package.unpack` already re-ids media by content hash and rewrites the references. A forty-line store-only writer was cheaper than adding fflate to the app for one call, and WebP does not compress further. Unused entries of the demo's media table are dropped first so the deck carries no missing media. Mill Street Roastery is a slide script, so it goes through the engine's real compiler (`/api/build`), the one the browser demo ports to TypeScript: the eight photographs are uploaded through `/api/media` and each `](key)` is replaced by the returned media id, which `Ctx.image` accepts as is. The photographers stay named in the notes (the script's Photo: lines); the per-picture credit metadata the browser demo adds is not set, because the compiler takes none.

The pictures are files in `public/demos/` rather than the demos' base64 packs, decoded with unchanged bytes by `scripts/demo-media.py`; the NASA set is shared by the first two demos in `nasa/`. Card pictures are static `img` elements in a 16:9 box from the shell string, and the two-line description has a fixed height, so the section never moves after first paint. Menu rows got `data-cmd`, submenu rows `data-sub` and menubar buttons `data-menu` so tests find them without visible text. The window test clicks each card and checks the library deck's slide count.

## 159. A closed editor lets go of everything it hooked · _v0.34.0 (editor/editor.ts bye, dispose; editor/stage.ts bye, ro, dispose; editor/rulers.ts StageAids bye, again, dispose)

The Editor added `input` and `change` listeners to the shared notes and title fields and never removed them, and every Stage added nine window and document listeners, a ResizeObserver on `.fd-stage` and a viewport and banner that `show(null)` left in place. Before 0.34.0 this showed as data damage: open deck A, open deck B from Home, rename B or type a note, and A received the same change, because A's old editor still listened and its DeckDoc still sent steps. Each now takes one `AbortController` signal for its listeners, and `dispose` aborts it, disconnects the observer, removes the viewport, banner and rulers, and drops the ruler's preference and unit listeners. Undoing this brings the cross-deck writes back the moment a second deck is opened in a window.

## 160. Deck tabs and more windows · _v0.34.0 (app.ts openDecks, openDeck, closeDeck, stepTab, remember, detach, attach; ui/tabs.ts DeckTabs; ui/windows.ts openWindow; ui/home.ts setOpenDecks; ui/native-menu.ts window focus; ui/dialogs-file.ts sendToPrinter; editor/commands.ts AppHooks.closeDeck; styles/shell.css .fd-tabs; styles/tokens.css --fd-tabs-h; src-tauri/src/main.rs open_window, reveal.rs conceal_extra, show_extra, app_ready)

A window holds several decks. Every open deck keeps its LiveClient subscription and DeckDoc, so it stays in step with agents and other windows while it is in the background; only the active one has an Editor, and switching disposes the editor (see 159) and builds one for the next deck, restoring the slide, selection and zoom kept in `place`. Closing a tab waits up to 10 s for the deck's pending steps before `live.close`, and closing the last tab opens Home. Opening a deck that is already open switches to its tab. Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+PageDown and Ctrl+PageUp are handled before the command table because `comboOf` drops Ctrl on macOS.

The tab row is a grid row of its own (`--fd-tabs-h`) that is present from the first paint, so opening a second deck moves nothing; every calculation that measured the chrome (`diagram.css`, `insert-dialogs.css`, the dock and view-only rows) adds it. Home covers the window, so its side panel lists the open decks to go back to. New Window and Move Deck to New Window open `?deck=` (or Home) through the shell's `open_window`, which makes a `deck-N` window the size of the one asking, offset by 28 px, concealed until its `app_ready` like the main window; in a browser it is `window.open`. The presenter, swap and print commands act on the window that called them instead of `main`, and on macOS each window rebuilds the shared menu bar when it takes focus so the menus run in the window in front.

## 161. Deleting slides keeps sections, comments and custom shows whole · _v0.35.0 (editor/actions.ts deleteSlideOps, layoutKeeps, reid)

`deleteSlideOps` used to move every section whose first slide was deleted to the next surviving slide, so deleting the first slides of two adjacent sections left two sections starting on one slide and the filmstrip showed only one of them. Sections are now walked from the last to the first: a section keeps the next surviving slide only if no other section already starts there, and otherwise it is deleted, because it has no slides left. Comments on a deleted slide are deleted with it, and the deleted ids leave every custom show, so nothing points at a slide that is gone; undo brings all of it back in one step. `layoutKeeps` is the placeholder test `changeLayoutOps` already used, shared with the clipboard (162), and `reid` is exported for it.

## 162. One clipboard for every deck and window · _v0.35.0 (editor/clipboard.ts setClip, getClip, carryOf, carryOps, slideClip, pasteSlidesOps, relink; editor/editor.ts copy, paste, pasteClip, copySlidesTo, contextMenu; app.ts copy-slides-to commands; automation/command-meta.ts)

The clipboard was a field on the Editor, and since 0.34.0 every tab switch disposes the Editor, so a copy was gone the moment another deck came to the front and no other window ever saw it. The clip now lives in `editor/clipboard.ts`, one per page, and is mirrored to `localStorage` (`formdeck.clip`, stamped with the time) so other windows of the same origin read the newest one on paste; a failed write removes the key rather than leave another window pasting something older. A clip names its deck and carries what its items point at that lives at deck level: media records (any string that is a key of `deck.media`, plus font media whose family a run uses), component definitions, named text styles and named colours. Pasting into the same deck works as before; pasting into another deck adds the missing records first, in the same step. Slides pasted into another deck take the destination's layout with the same name and kind, then the same kind, then the same name, then its content layout, as PowerPoint's default paste does with the destination theme; a placeholder the new layout has no slot for keeps the frame it had, read when it was copied. Every pasted slide gets fresh element ids all the way down nested groups (the old slide paste renamed only the top level), connector glue and animation targets follow the new ids (animations were left pointing at the old ones, and Duplicate still drops them as before), links to slides inside the pasted set follow too, and links to slides that only exist in the other deck are removed. Slide size is not adapted; a 4:3 slide pasted into a 16:9 deck keeps its coordinates. A paste from another deck waits for the clip's fonts (`ensureFonts` after `fontsOfDeck` registers carried font media) before it applies, so text never reflows after it appears. Copy Slides To on a thumbnail's menu lists the other open tabs (commands `copy-slides-to:<deck>`, added when a deck opens and removed when it closes, labelled by the deck's live title) and appends the selected slides to that deck in the background, with a toast; agents see the same commands under Home.

## 163. A tab switch keeps typing in its own deck · _v0.35.0 (editor/editor.ts notesInput, notesSave, dispose; app.ts detach, attach presence, Home closeDeck hook; ui/home.ts trashDecks)

The notes save ran 300 ms after the last key and read the shared notes field and the current slide when it fired. Switching tabs inside that window disposed the old Editor, and the new one filled the field with the other deck's notes, so the old timer wrote deck B's notes into deck A's slide; switching slides inside the window lost the typing the same way. The save now captures the slide id and the text at each keystroke, and `dispose` runs a pending save at once, so it lands in its own deck before the field is refilled. A title still being typed is committed by blurring the field before the listeners are dropped, which fires its `change` while the old Editor still owns it (the new Editor's listener would otherwise have renamed the next deck), and the peer timer is cleared. Closing the last tab also detaches the toolbar, inspector and drawing panes, so none of them keep a disposed Editor and its deck. Trashing a deck from Home closes its tab, which kept taking edits the engine refused. Attaching a deck sends presence at once, so collaborators see where you are without waiting for a click.

## 164. A blocked pop-up keeps the tab · _v0.35.0 (ui/windows.ts openWindow)

In a browser, `window.open` returns null when pop-ups are blocked and throws nothing, so Move Deck to New Window went on to close the tab and the deck disappeared from the window with nowhere to go. `openWindow` now throws when it gets no window, and the commands' existing error toast says what happened while the tab stays.

## 165. Each show talks to its own audience window · _v0.35.0 (present/show.ts openAudience, swapDisplays)

The show's BroadcastChannel was made only for an explicit Presenter View start, but the use-presenter-view preference with two screens, and turning Presenter View on during the show, open the audience window too; with no channel `post` did nothing and the audience never followed. `openAudience` makes the channel when the show has none (never for a remote show), before the window opens, so its hello is answered; `close` already closes it. In a browser every show named its audience pop-up `formdeck-audience`, so a presenter show in a second window opened over the first window's audience; the name now carries the deck id.

## 166. Review follow-ups to 162 and 163 · _v0.35.0 (editor/clipboard.ts setClip, getClip; editor/editor.ts setCurrent; app.ts closeDeck gone)

When a copy is too large for `localStorage`, the window now writes a stamp with no clip instead of nothing, and a window whose own clip is older than a stamp drops it, so no window pastes something older than the last copy made anywhere; the window that copied keeps its clip in memory. Changing slide runs a pending notes save first, so typing on the next slide inside 300 ms cannot replace the save of the previous one. `closeDeck(id, true)`, used after a deck is deleted (Home's Trash and Delete Deck), does not wait for pending steps the engine will never acknowledge.

## 167. Each deck window has its own audience window · _v0.35.1 (src-tauri/src/main.rs open_presenter, swap_presenter; src-tauri/capabilities/default.json windows)

The audience window was one window labelled `presenter` for the whole app, so a Presenter View started in a second deck window navigated the first window's audience window to its own deck and both consoles drove one screen; Swap Displays started from the audience window always swapped it with `main`. `open_presenter` now labels the audience window `presenter-<caller>` (`presenter-main`, `presenter-deck-3`) and reuses only the caller's own, and `swap_presenter` pairs a deck window with `presenter-<label>` and an audience window with the window named after its prefix. The capability covers `presenter-*` instead of `presenter`, so every audience window keeps the permissions the old one had. The browser build already names its pop-up per deck (165).

## 168. Files opened from the system reach a deck window after main closes · _v0.35.1 (src-tauri/src/main.rs deck_window, hand_over, single-instance callback)

`hand_over` gave files opened from the file manager, a second launch or macOS's Opened event to `main`, and queued them in `Pending` when `main` did not exist; `Pending` is read once, when `main` is built at start-up, so with `main` closed and a `deck-N` window still open (the app keeps running) the file was never opened and nothing came to the front. `deck_window` answers `main` when it exists, else the focused `deck-N` window, else the newest one, and both `hand_over` and the second-launch focus use it. Before any deck window exists (start-up) the queue still holds the files for `main`.

## 169. Edits survive a dropped connection, exactly once · _v0.36.0 (engine/doc.ts snapshot, dropPending, apply ids, Pending.sent, conn; live/socket.ts onopen, snapshot, dup, reject, connSeq)

A reconnect snapshot used to clear every pending step, so an edit sent just before the connection dropped (or made while offline) vanished. `snapshot()` now takes the snapshot as the base, re-applies the pending steps on top with their original ids (a step that no longer applies is dropped and its paths repaint), and returns those not yet sent on the current connection, which the socket sends once; queued offline copies are discarded so nothing goes twice. The engine answers a step it already applied with `dup`, and `dropPending` undoes the local copy (the snapshot already holds it), re-applying any later pending steps. A refused step is dropped at its `reject`, before the snapshot that follows, or it would be re-sent forever. Step ids carry a per-page random nonce, because the engine's applied-id record treats any repeat as done and the old `local-N` ids repeated across reloads and windows.

## 170. The window resyncs instead of drifting · _v0.36.0 (engine/doc.ts remote, rebase touched; live/socket.ts resync)

A pending step that failed to re-apply during a rebase was dropped without being counted as touched, so the view kept drawing it, and a foreign step that failed to apply locally was only logged, leaving the window different from the engine for good. Dropped steps now repaint their paths, a failed foreign step sends a fresh `sub` so the engine answers with a snapshot, and an `ops` message whose rev is not newer than the doc's is ignored (an echo of a still-pending step there drops the pending copy), so a message overlapping a snapshot is never applied twice.

## 171. New ids never collide, and a deleted deck lets go · _v0.36.0 (engine/doc.ts usedIds; live/socket.ts deleted, onDeleted, close)

`usedIds` covered slides, elements, comments and sections only, so `nextId` could mint an id already used by a master, layout, guide, animation, component (key or child), macro or custom show; it now walks all of them. On the engine's `deleted` message the socket stops the doc from sending, forgets it and its queued messages, rejects waiting opens and calls `onDeleted`; `close` is safe for a deck it no longer has.

## 172. A tab comes back as it was left · _v0.36.0 (app.ts OpenDeck.place view and master, remember, attach, viewsCtor preload; editor/editor.ts returnSlide)

`remember` kept only slide, selection and zoom and `attach` always hid the alternative view, so a deck left in Slide Sorter, Outline or Master view came back in Normal, and in Master view (where `current` is a layout or master id) at slide 1. A tab now keeps its view and, in Master view, the layout or master in front and the slide to return to; `attach` restores the slide and selection, then re-enters Master view or shows the sorter or outline. The views module is loaded once at start-up and the constructor kept, so a restored view is built and shown in the same frame as the editor, with no frame of the normal stage; if the module is somehow not loaded yet the old import path runs and a failure resets the editor to normal.

## 173. Collaborators keep their place and colour across tabs · _v0.36.0 (app.ts presence, peerSeq, onPresence; editor/editor.ts setPeer seen and colour, PEER_COLORS)

Presence for decks other than the active editor's was dropped and each new Editor started with no peers, so collaborators' cursors vanished on every tab switch until they moved. `app.ts` keeps presence per open deck (name, slide, selection, time, and a colour fixed when the collaborator first appears) and replays it into the new Editor in arrival order with the original timestamps, so expiry stays at 20 s and colours never change; a closed deck's entries go with it.

## 174. A deck deleted elsewhere closes its tab · _v0.36.0 (app.ts live.onDeleted; io/api.ts remove, removedHere)

When the engine reports a deck deleted, its tab closes through `closeDeck(id, true)` with a toast naming the deck. The toast is skipped for a deck this window deleted itself (Home's Trash, Delete Deck): `api.remove` records the id before the request, because the engine's message can arrive before the request returns.

## 175. Closing a window waits for unsaved edits · _v0.36.0 (app.ts beforeunload, onCloseRequested; src-tauri/capabilities/default.json core:window:allow-destroy)

A window closed with steps still unacknowledged lost them. In a browser, `beforeunload` asks for confirmation only while a deck has pending steps. In the desktop app the close-requested handler prevents the close only while something is pending, disposes the editor (flushing a notes or title edit), waits up to 5 s for acknowledgements, ignores further close requests meanwhile, then closes, falling back to destroy, and re-attaches the deck if both fail. Tauri's `onCloseRequested` destroys the window itself when the handler does not prevent it, which needs `core:window:allow-destroy`; without it no window could be closed.

## 176. A deck keeps at least one slide · _v0.36.0 (editor/commands.ts delete-slide; editor/editor.ts copy cut; editor/views.ts deleteSlide)

Deleting or cutting every slide left the editor with no current slide and an empty stage. Delete Slide, the outline's delete and Cut refuse when the selection is the whole deck, with "A deck needs at least one slide."; Cut still copies the slides.

## 177. Filmstrip drags end with their strip · _v0.36.0 (editor/filmstrip.ts life, dispose, down, touchDown, dragLayout)

The three drags (slide reorder by mouse, touch drag, layout drag in Master view) put pointer and touch listeners on the window that only their own pointerup removed, so a tab switch in the middle of a drag left them live on a disposed strip: the non-passive touchmove could block scrolling and a later pointerup could apply a reorder. Each drag has its own AbortController tied to a strip-lifetime controller that `dispose` aborts; ending that way clears the drop markers and cancels the press timer and applies nothing. A drag cannot start on a disposed strip (an abort listener added to an aborted signal never fires), and the mouse drag now ends on pointercancel too, without applying.

## 178. Duplicate keeps animations, and copied diagrams stay diagrams · _v0.36.0 (editor/actions.ts pairIds, reid, duplicateSlideOps; editor/clipboard.ts)

Duplicate Slide cleared `animations` because element ids change; it now keeps each animation whose target was copied, retargeted to the copy and given a fresh id, through `pairIds`, which moved here from the clipboard so paste and duplicate share it. Diagram children are named `${groupId}_${key}` by the generator and found by that prefix in `diagram-sync` and `shapeRole`, but `reid` gave them plain `e<n>` ids, so a duplicated or pasted diagram no longer re-laid out when its items changed. `reid` now names a diagram's direct children from the new group id with their old suffix (unique because the group id is), and gives any deeper descendants fresh ids.

## 179. The show says what it plays · _v0.36.0 (present/show.ts playlist, say, onDoc; present/show-dialogs.ts open)

A Set Up Show range or custom show that no longer fitted the deck (slides deleted or all hidden, the custom show deleted) fell back to the whole deck without a word. Every case now tells the presenter what actually plays: the custom show is empty so the range plays, or the range is empty so the whole deck plays; the audience window and remote viewers stay quiet. Set Up Show clamps a stale range for display only, never writing it until OK. When the current slide is deleted during a range or custom show, the replacement is the next surviving entry of that list (else the previous), found from the current position so a slide listed twice cannot send it backwards, with the position kept in step.

## 180. The macOS app menu follows the key window · _v0.37.0 (ui/native-menu.ts NativeMenus.watchNative; src-tauri/src/main.rs on_window_event)

On macOS the application menu is process-wide, but its items and their actions are made by whichever webview last called `setAsAppMenu`. When that window closed, the menu kept items whose handlers died with it, and nothing rebuilt it unless a DOM focus event happened to fire in another window, which macOS does not guarantee when it makes the next window key. The shell now emits `formdeck://window-closed` from a builder-level `on_window_event` on every `Destroyed`, for every window kind; each window that builds menus rebuilds when it hears it and `isFocused()` says it is key (again at 150 and 600 ms, in case key status lags the event), and on the native `onFocusChanged(true)` as well as the DOM events. Audience windows never build menus, so they cannot take the menu from a deck window. None of this is registered off macOS, where native menus are not built. Reasoned from the Tauri 2 API and checked with `cargo check`; there is no macOS machine here to run it on.

## 181. The status bar and the new-tab button hold still · _v0.37.0 (styles/shell.css .fd-st-save, .fd-tabs, .fd-tab-list; ui/tabs.ts DeckTabs.render)

The save indicator had a 112 px minimum, narrower than "Offline, reconnecting", so a save state change moved the hint and everything after it. It now has a fixed width of 24 characters plus its dot and gap, which fits every save label in every locale except the long offline wording of a few, which ellipsises instead of pushing. The + button followed the last tab, so it jumped whenever a tab opened, closed or was renamed, and because the whole strip scrolled it could scroll out of sight. Only the tab list scrolls now (`flex: 1 1 0`, hidden scrollbar), and the + sits pinned at the strip's right end; the active-tab scroll-into-view check measures the list instead of the strip. DOM and focus order are unchanged.

## 182. Pasted slides and objects fit a deck of another size · _v0.37.0 (editor/clipboard.ts sizeXf, scaleElement, scaleCarry, pasteSlidesOps; editor/editor.ts copy, pasteClip)

Slides or objects pasted from a 16:9 deck into a 4:3 one kept source coordinates and hung off the slide. Clips now carry the source slide size (optional, so a 0.36.0 clip pastes as before), and when it differs from the destination everything pasted is scaled uniformly by `min(dw / sw, dh / sh)` and centred, the way PowerPoint fits content: frames of every element and group child (children hold absolute coordinates), placeholder frames taken from the clip, line widths, shadow, glow, soft edge and reflection distances, bevels and depth, picture blur, table columns, rows and cell borders, chart axis lines, text insets, and in paragraphs, runs and level styles the font size, letter spacing, indents, paragraph spacing and point line spacing, plus motion paths (slide points) and carried components and named text styles. Ratios (adjust handles, crop, percent line spacing, path size, opacity) stay as they are. Equal sizes take no scaling path at all, so their ops are unchanged. `getClip` now keeps the last parsed clip with its raw text, so a menu's enabled check does not reparse a large clip on every pointer event.

## 183. Paste with Source Formatting · _v0.37.0 (editor/clipboard.ts SourceClip, slideClip, importSource; editor/editor.ts canPasteSource, pasteSource; editor/commands.ts paste-source; automation/command-meta.ts; app.ts Edit menu)

Slides pasted into another deck take its layouts and theme (162). The new command keeps the source look instead. A slides clip now also carries the layouts its slides use, their masters with each master's resolved theme (masters can carry their own theme in this model, so nothing has to be baked into elements), and the media and fonts those need. Paste with Source Formatting adds the master as a new preserved master with a fresh id and a unique name, and each used layout under it with a fresh id and no semantic (as Duplicate Master does), with fresh element and guide ids and the size scaling of 182; both are tagged with an `origin` of source deck and id, so a later paste from the same source reuses them instead of piling up copies. Fonts load first, and masters, layouts, carried records and slides go in one step, so one undo removes everything. The command is enabled only for a slides clip from another deck that carries a source section (a 0.36.0 clip does not), and appears in the Edit menu and the thumbnail menu.

## 184. The sorter and outline views load once and fail out loud · _v0.37.0 (app.ts loadViews, hooks.view, attach)

The views chunk was imported twice (a startup preload and again on every switch), and the switch set `ed.view` and hid the normal panes before the import resolved, so a slow load showed an empty frame and a failed one (offline, or an updated build whose old chunk is gone) left a half-switched view and an unhandled rejection. One cached `loadViews()` promise serves the preload, `attach` and the view hook, and is cleared on failure so a later switch retries. When the module is ready the switch is synchronous as before; otherwise the current view stays on screen until it resolves and then everything swaps in one step, with a sequence number dropping a result the user has already moved past. A failure toasts and leaves the view as it was.

## 185. A window showing Home stops counting as looking at a deck · _v0.37.0 (app.ts Home onVisible, live.onStatus, attach; live/socket.ts away; ui/home.ts onVisible)

The engine routes agent tools to the window whose last presence names the deck, and Home did not change that, so a tool could run in a window where nobody was looking at the deck. Home now reports real visibility changes; on open the window sends `{t: 'away'}`, on close it sends presence for the current editor again, and `attach` holds its presence while Home is still up. After a reconnect the window re-sends away or presence, which it never did before, so a reconnected window is ranked again. Engine side: backend 115.

## 186. Attaching the deck that is already attached does nothing · _v0.37.0 (app.ts attach)

`attach` skipped the teardown when given the attached doc but still built a second Editor and wired toolbar, inspector, draw tools, presence and listeners again, so handlers ran twice and the old Editor leaked. It now returns at once for the attached doc; every caller that also needs Home closed already closes it.

## 187. A thumbnail drag cancels outside the strip and on Escape · _v0.37.0 (editor/filmstrip.ts showDrop, down, touchDown, dragLayout)

The 0.36.0 check of a drag interrupted by a tab switch passed (Ctrl+Tab and the palette both left both decks untouched and no marker behind), but it found two gaps. Releasing a drag anywhere outside the strip, over the tab strip for instance, still moved the slides to the clamped end; and Escape did nothing, so the release still moved them. `showDrop` now treats the pointer as outside unless it is within the scroll box across the strip and within 12 px of it along the strip (the auto-scroll zones lie inside the box), and outside it clears the drop index and the markers, so a release there is a no-op and coming back shows them again. Every drag in the file (mouse and pen, touch, layout) listens for Escape in the capture phase while it is live and cancels through its own `kill()`, which aborts the listeners so the later pointer up is ignored; Escape is swallowed only then, so the editor's own Escape is untouched otherwise. Markers only toggle classes, so nothing changes size.

## 188. Peers leave when they leave, stay while they stay, and have names · _v0.37.0 (app.ts liveName, heartbeat, onPresence; live/socket.ts PresenceMessage, setName, lastPresence; editor/editor.ts removePeer; editor/stage.ts drawOverlay)

The first run of presence with three real clients (0.36.0) confirmed distinct, per-deck, tab-stable colours with no layout shift, and found three faults. A closed or reloaded peer stayed on screen until the 20 s TTL, a reload showing a ghost beside the new one, because nothing said a client had gone; the engine now does (backend 116) and the window drops that client from the deck's presence map and the editor's peers at once. A peer who sat still vanished after 20 s, because presence was sent only on slide or selection change; each window now re-sends its presence every 8 s while an editor is up, Home is closed and the socket is connected, skipping a beat if it sent presence in the last 7.5 s (so timer jitter cannot open a 16 s gap against the TTL, which stays as a safety net for older engines). Every label read the platform string ("Linux x86_64"); hello now carries the author name from settings when there is one (re-sent once `loadMe` resolves), else "Guest NN" with a number kept per window in session storage, and share guests keep their own name. The label is now escaped, since it is user text. Away (185) still sends a slide-less presence rather than gone, so a peer who visits Home keeps their colour.

## 189. The show counts what is left · _v0.37.0 (present/show.ts Show.prune, onDoc)

The first run of deletes during a ranged show (0.36.0) confirmed the replacement rule of 179: no crash or blank, next and previous stay on the surviving range slides, deletes outside the range change nothing, and an inserted slide does not join a running range. But the counter and the presenter's "Slide n of m" kept counting the deleted entries ("3 / 4" where "2 / 3" was right), because `onDoc` chose the replacement while `this.list` still held the deleted ids. `prune(keep)` now drops entries whose slide is gone, keeping order and the duplicates a custom show may list, and returns where the kept entry landed; the replacement path prunes before `go`, and when the shown slide survives the position is recomputed as its occurrence nearest the old one, searching forward first as 179 does. Goto messages to the audience window and remote viewers carry the corrected position. When no entry survives, the list is cleared so the counter reads against the deck, and the presenter (not the audience or remote viewers) is told that the range or custom show has no slides left and the whole deck plays.

## 190. Away holds until Home closes · _v0.37.0 (live/socket.ts away, resume, presence; app.ts Home onVisible, live.onStatus)

Review of 185 found that the Editor sends presence on every slide or selection change, including programmatic ones while Home is open (an agent tool moving the slide, a peer deleting the current slide, attach restoring the place), which re-marked the window active and sent agent tools back to a window showing Home. `away()` now sets a hold that makes `presence()` a no-op, and only `resume()` clears it: Home closing and a reconnect with Home closed resume before sending presence, and a reconnect with Home open sends away again. In Chrome, deleting the current slide from another client while Home was open produced no presence frame in 9 s, and closing Home sent exactly one.

## 191. One menu build per reason · _v0.37.0 (ui/native-menu.ts NativeMenus.build, watchNative)

Review of 180 found build storms: the native focus event built even before the first build (forcing a second through `again`), a focus built twice (DOM and native event), and a window-closed event built three times. `build(force)` now skips a non-forced call that would rebuild the same signature and text mode within 300 ms of the last build, and a non-forced call during a build of the same shape no longer queues another; the native focus handler waits for the first build; the window-closed reclaim forces one build when this window is key and skips its 150 and 600 ms retries once that succeeds.

## 192. A drifting finger keeps its drop · _v0.37.0 (editor/filmstrip.ts showDrop, touchDown, down)

Review of 187 found that the inside test gave slack only along the strip, so on the phone's horizontal strip a touch drag whose finger drifted a few pixels above or below it cancelled the drop. `showDrop` takes a cross-axis slack: 32 px for touch, 8 px for mouse and pen. The Escape and pointer cancel paths now also remove the `life` abort listener, which used to linger until dispose, one closure per cancelled drag.

## 193. Restore says when it repaired ids · _v0.37.0 (io/api.ts restoreVersion; ui/dialogs-file.ts VersionsDialog)

The engine's restore now returns how many duplicate ids it gave fresh ones (backend 112, 117), and the Versions dialog ignored the result. When the count is above zero the restore toast adds "1 duplicate id was given a new one." or "N duplicate ids were given new ones."; otherwise it reads as before. The engine's 404, 409 and 422 messages already reach the dialog's "Could not restore" line as written.

## 194. Source formatting is recognised by what it looks like · _v0.37.0 (editor/clipboard.ts canon, fnv1a, masterPrint, layoutPrint, importSource)

Review of 183 found the reuse key fragile: it was the source deck id plus the master or layout id, so the same source reopened under another id (Save As, a copy, a re-import) counted as new, and pptx and odp export dropped the key, so every later paste added another "Name 2" master. Decks have no stable identity to key on, so the key is now a fingerprint of the content: FNV-1a (32-bit, written here) over a canonical JSON (keys sorted, every `id` dropped) of the master's theme, background, text styles and elements, or the layout's name and elements. Names and ids stay out of it, so renames and re-ids still match; an edited source master is new, as it should be. Reuse also accepts the earlier key form. The key survives export and import (backend 121).

## 195. A late tool call is refused, not run · _v0.37.0 (live/socket.ts tool handler)

A window frozen past the engine's wait (a debugger pause, a hung main thread) used to run a buffered mutating tool call when it woke, after the caller had been told it timed out. Tool messages now carry `until` (backend 122); a call handled after that moment answers that it arrived too late and does nothing.

## 196. Renaming yourself reaches peers and mentions at once · _v0.37.0 (editor/mentions.ts setMe, ME_EVENT; ui/dialogs-file.ts preferences author; app.ts)

Peer labels use the author name (188), but `mentions.ts` read it once, so a name changed in Preferences reached neither the peer label nor the "mentions me" check until a reload. Changing the Author field now updates the cached name through `setMe`, which fires `formdeck:me`; the app re-sends hello with the new name, and peers see it with the next presence (at most 8 s, the heartbeat).

## 197. Panes act on the deck in front · _v0.37.0 (editor/editor.ts watchEditor, retireEditor, announceEditor, Editor.apply, alive, dispose; app.ts attach, detach; ui/dialogs-diagram.ts Pane; ui/dialogs-insert.ts FindPanel)

The first run of editing a duplicated diagram (0.36.0) passed: copies by Ctrl+D, Duplicate Slide and Copy Slides To got fresh `${group}_${key}` child ids, edits and undos touched only the copy, no id repeated in 30 snapshots, and reloads rendered both. It also found that the Diagram Text Pane kept the Editor it was opened with, so after a tab switch typing in it wrote to the previous deck. Find and Replace had the same fault. Modeless panes now register with a small registry in `editor.ts`: `attach` and `detach` call `retireEditor()` before disposing the old Editor (the diagram pane flushes pending typing to its own deck then) and `announceEditor()` with the new one (or null), and each pane rebinds; keyed list patching means a rebind does not rebuild rows that did not change. The diagram pane hides with no deck; Find re-runs its search on the new deck, or closes. The inspector panels, selection pane, format painter, crop tool, views, extensions and toolbar already rebind through `attach`, and the modal dialogs block tab switches. As a backstop a disposed Editor's `apply` returns false and its listeners are cleared, so nothing holding a stale Editor can write to a deck that is no longer in front.

## 198. Every duplicate moves, children included · _v0.37.0 (editor/editor.ts shiftElement, pasteClip)

Paste and Duplicate offset a copy by 12 pt by moving its frame, but group and diagram children hold absolute slide coordinates, so a duplicated group or diagram drew exactly on top of its original (its selection box alone moved), and repeating Ctrl+D never moved the visible shapes. `shiftElement` moves the element and every descendant, both for the pasted copy and for the clip that makes the next paste step 12 further. The run that found it reported two copies from one Ctrl+D; one of those was this undisplaced copy, and 80 duplicates at 1500 ms and 120 ms gaps made exactly one copy each.

## 199. Copy, cut, delete and duplicate follow the pane you are in · _v0.38.0 (editor/editor.ts pane, setPane, slideContext, copy, contextMenu, constructor; editor/commands.ts duplicate, delete; editor/views.ts AltViews)

After copying an object, clicking the thumbnail of the same slide and pressing Ctrl+C still copied the object, because the element selection survived and `copy()` copied elements whenever any were selected. PowerPoint decides by the pane with focus, and so does formdeck now. The editor keeps `pane` ('stage' or 'slides'): pointer down or focus on the stage sets it to stage, as does selecting elements from anywhere (inserting, Select All); pointer down or focus in the filmstrip or the Sorter sets it to slides, and the thumbnail context menu does too. `slideContext` (a slide holder with the Sorter showing or the slides pane active) makes Copy, Cut, Delete and Duplicate act on slides even with objects selected; paste is unchanged, an objects clip lands on the current slide and a slides clip after it. A thumbnail click also clears the element selection, as in PowerPoint; tabbing into the filmstrip keeps it, ignored until you return to the stage. Pane changes are a field write, so nothing redraws.

## 200. A failed views chunk recovers, and Reload brings the tabs back · _v0.38.0 (app.ts loadViews, reloadWindow, start-up restore; ui/toast.ts toast action)

184 cleared the cached promise after a failed load so a later switch could retry, but the browser's module map remembers a failed module URL for the life of the page, so every retry failed until a reload. When the error message names the chunk URL (Chrome and Firefox do), `loadViews` now imports `${url}?retry=n`, a fresh module instance (the failed one never ran), and keeps using fresh URLs for later attempts; one success is still shared by every caller. Where the message has no URL (Safari and WKWebView) or the retry fails too, the toast now carries a Reload button: `toast()` takes an optional `{label, run}` action that renders a real button in the existing undo-toast layout (12 s, keyboard reachable, deduplicated on its text). Reload writes the open tabs and the front deck to session storage, detaches the editor so pending notes and titles flush, waits up to 5 s for unacknowledged edits, then reloads; start-up restores those tabs in order with the front deck in front before falling back to `?deck=`. formdeck kept no tab list across a reload before.

## 201. Text in a flipped shape is never mirrored · _v0.38.0 (render/slide.ts textBlock)

The first comparison of formdeck against LibreOffice renders of nested rotated and flipped groups confirmed the 0.35.0 group bake to 0.01 pt in all 13 cases (and pixel-identical re-exports), and found that the window drew the text of any flipped element mirrored, because `boxStyle` applies the flip to the whole box. PowerPoint and LibreOffice never mirror text: under flipH it reads normally, under flipV (and flipH with flipV) it is turned 180 degrees. Since the bake turns a flipped group's flip into flips on its children, every text box in a flipped group was affected, not only flipped text boxes. The box flip stays (geometry, fill, line and pictures mirror as before), and the text layer gets a counter `scale(-1,1)` when exactly one of flipH and flipV is set: with flipH the two cancel, with flipV the result is a 180 degree turn, and with both the box flip already is one. The counter is about the text rectangle's own centre and composes with the vert270 rotation, so insets and anchoring do not move; a bottom-anchored box under flipV shows its text at the top, upside down, where LibreOffice puts it. Raster export walks the computed transforms, so PNG, PDF and video frames follow.

## 202. Reload never strands the window; arrows follow the pane · _v0.38.0 (app.ts reloadWindow, beforeunload, key handler, loadViews, start-up restore; editor/editor.ts flush; editor/stage.ts, editor/selection-pane.ts setPane callers)

Review of 199 and 200 found four faults. Reload detached the editor before waiting for unacknowledged edits, so with the engine down the browser asked "Leave site?" and a cancel left a window with no editor, while the desktop app reloaded and lost the edits. `Editor.flush()` now writes pending notes and the title without disposing; Reload flushes, waits up to 5 s with the editor attached, and if edits are still pending keeps everything as it is, forgets the saved tabs and says to reload when the connection is back; otherwise it marks the reload so the leave guard stays quiet, then detaches and reloads. With an object selected and the slides pane active, the arrow keys, F2, Enter, Tab and type-to-edit still acted on the object while Copy and Delete acted on slides; they now follow `slideContext` too, so the arrows step through slides. Restore opened the front deck a second time (two error toasts if it had been deleted); it now attaches the already opened tab. `loadViews` took the first URL anywhere in an error message; it now accepts only the dynamic-import failure forms of Chrome and Firefox with a `.js` URL. The review also suggested that `select()` should stop moving to the stage pane for selections the user did not make; no such caller exists today (undo, agents and peers do not select elements), while a dozen insert paths in other modules (Select All, group, camera, zoom, equations, 3D, merge, SVG) rely on it to put Delete back on the new object, so `select()` keeps that rule and the user-driven callers also say so explicitly.

## 203. A deck opened at start keeps its tab title · _v0.38.0 (app.ts startApp)

The last line of start-up set the page title to "formdeck" and the version, after the editor had already titled the page with the deck, so a window opened on a deck (from `?deck=`, a restore after Reload, or a file) showed the version instead of the deck's name until the next title change. It now sets that title only when no deck is open.

## 204. A locked element lets clicks through · _v0.38.2 (styles/slides.css .fd-el.is-locked)

A locked element could not be moved, but it still took the click: `.fd-slide.is-edit .fd-layer-content > .fd-el.is-locked { pointer-events: auto; }` put pointer events back for locked elements on the editing stage, so a locked background or frame covered everything under it and nothing there could be selected or dragged. Removed: that one rule. `.fd-el.is-deco, .fd-el.is-locked { pointer-events: none; }` now holds on the stage as it does everywhere else, so a click, a drag, the hover outline and the context menu reach the element below or the slide. A locked element is selected, unlocked, shown and hidden from the Selection pane; marquee and Select All already skipped it (stage.ts marquee filter, commands.ts select-all). Checked in Chrome at 4x CPU with a locked rectangle over a smaller one: the click picks the lower one and a drag moves it, the locked one stays.

## 205. Outside changes show in a text box that is open for editing · _v0.38.2 (editor/stage.ts update, syncEdit, noteEdit, commit, beginEdit, caretAt, caretPoint, paraText)

`SlideView.reconcile` skips a repaint of the element being edited unless only its position changed, because a repaint replaces the editable flow and the caret with it. So an agent's `set_text`, `edit_elements` or `apply_ops` on that element, an undo, or a change from another window was applied to the document but not shown until the person left the box. Worse, `commit` then read the stale page with the new document as its base and wrote the old words back, which could remove the outside change without a trace.

The stage now remembers what the open box last showed: `editSeen` (the element as JSON) and `editText` (the text of each paragraph as read from the page), set by `noteEdit` in `beginEdit`, after the person's own `commit`, and after each sync. `update` calls `syncEdit` when a box is open, no table cell is being edited and the change is not the stage's own commit (`committing`). `syncEdit` returns at once when the element is as last seen. Otherwise it (1) merges typing that has not been sent: `readParas(flow, doc)` gives the page's text with the document's formatting; paragraph by paragraph, text the person changed since `editText` is kept and the rest comes from the document; when the paragraph counts differ the person's text wins; a toast says so when both sides changed the same paragraph or the count; (2) saves the caret and selection as paragraph index and character offset (`caretAt`, bullet label left out), from the live selection or from `savedRange`; (3) lets the view repaint the element (`editingId` cleared for one `view.update()`), which is the repaint that used to wait for the exit; (4) puts the edit state back on the new flow: prompt removed, `contentEditable`, the input, key and paste handlers, focus only when the box had it (so a field in the inspector keeps the focus), the selection through `caretPoint`, and a fresh `savedRange` so the ribbon's next format command still has a range.

The arming lines repeat those in `beginEdit` on purpose; `beginEdit` was left as it is. Not covered: a change that arrives during IME composition, table cells (they keep the old behaviour), and a change that reaches the box only through the theme or a master, which the element's own JSON does not show. Checked in Chrome at 4x CPU against the engine with the agent tools: text set from outside shows at once with the box still editable and focused and the caret at the same offset, in one repaint; a fill set from outside shows at once; typing followed by an outside change to another paragraph keeps both; after Escape the document holds everything; no page errors.

## 206. A colour picked while editing is kept, and a caret colours the whole box · _v0.38.2 (render/text.ts readParas, WRAPPED; editor/stage.ts editFormat)

Reported as: pick a text colour, the pop-up closes, nothing changes. Two causes. With a selection across more than one run, the browser's `foreColor` puts the colour on a new span around the runs and removes it from each run's own style. The page shows the colour, but `readParas` rebuilt every `.fd-r` from its stored run (`strip(src)`) and `inlineDelta` could only see that the run's colour had changed, not to what, so the document kept the old colour and the text returned to it at the next repaint. `walk` now takes a third argument, the properties set by wrapper elements on the way down (`WRAPPED`: colour, highlight, bold, italic, underline, strike, font, size), and a run takes each of them that its own style no longer sets. A wrapper counts when it sets the property in its style or changes the value through its tag.

With only a caret, the browser colours the word under it at most, and nothing when the caret is between words or at the end. `editFormat` now returns false for `foreColor` and `hiliteColor` on a collapsed selection, so `colorFor` in app.ts falls through to `colorOps` and the whole text box takes the colour; entry 205 shows it without leaving the box. Bold, italic and the other commands keep the browser's caret behaviour, which sets the format for what is typed next. Checked in Chrome against the engine: two yellow runs on one line, the line selected, Font Colour white: both runs are white in the document after Escape and the next line is still yellow; with a caret only, the whole box turns white while editing.

## 207. A moved slide lands in the section the drop marker showed · _v0.39.0 (editor/actions.ts sectionAt, sectionMoveOps, moveSlidesOps; editor/views.ts Sorter.dropBy, showDrop, down; editor/filmstrip.ts both drop sites)

Reported as: a card dragged in Slide Sorter ends up somewhere other than where the marker was. The order was right; the section was not. A section is `{id, name, start}` and runs from its start slide to the next section's start, and `moveSlidesOps` only wrote `move` ops. Two things followed. A section's first slide carried the heading with it, so dragging the first card of a section to second place made the old second card fall into the section above. And an index between two sections is ambiguous: "after the last card of A" and "before the first card of B" are the same index, and the result was always A, even when the marker was drawn in B's row.

`moveSlidesOps` takes a fourth argument, the section the drop is shown in, and appends section ops to the same step. `sectionMoveOps` records each slide's section before the move, gives the moved slides the target section, and sets every section's start to its first slide in the new order; a section with no slide left is deleted, as `deleteSlideOps` does. The target must be the section of the slide before or after the insert point; anything else falls back to the section of the slide before it (the first section when there is none before). One case is left alone on purpose: when the moved slides are whole sections and the insert point is a section boundary, no section op is written, so sections can be reordered by dragging all their cards.

The sorter passes `sectionAt(doc, dropBy)`, the section of the card the marker is drawn beside (`showDrop` stores its index in `dropBy`). The rail draws its line above slide `dropAt`, so it passes `sectionAt(doc, dropAt)`; the rail has no way to show "end of the section above" and so cannot drop there. The outline's move up and down passes nothing and takes the fallback.

Not changed: the sorter scrolls 14 px per pointer event near its edges and not while the pointer rests, so in a short sorter (the terminal open below it) a drag toward the edge overshoots and the marker ends up beside a card the pointer was not aimed at. The marker and the result agree; the scroll is the rough part. Checked in Chrome against the engine with a 31 slide, 5 section deck: seven sorter drags inside and across sections and one Control Z restoring order and sections, at normal speed and at 4x CPU on a slow network; five rail drags and a whole section dragged in front of another, at normal speed.

## 208. An open menu holds while the pointer is on its way into it · _v0.39.0 (ui/menu.ts track, cameFrom, within, PopupMenu.hover, MenuBar.over)

Reported as: View then Normal became Insert then New Slide. With a menu open, `pointerenter` on another menu name opened that menu at once, and a straight line from a menu name to an item lower and to the right crosses the next name. Inside a menu the same happened to submenus: a diagonal into the submenu crosses the rows under its owner, and each of those closed it.

`track` keeps the last pointer position from one capture listener on the document; boundary events fire before the move event, so at `pointerenter` it is the position just before the pointer entered. That point is the apex of a wedge whose other corners are the two near corners of the open panel, widened by 8 px (`within`: under the bar for a menu, to the side for a submenu). `MenuBar.over` and `PopupMenu.hover` run on enter and on every move over the other name or row: inside the wedge the menu holds and a 260 ms timer restarts; outside it the switch or close happens at once; when the timer runs out and the pointer is still there (`:hover`), it happens then. Touch and pen have no hover path and act at once, as before.

The first attempt judged direction once at enter, from the last step, and then waited. At 4x CPU the pointer took longer than the wait to cross the name and all ten menus switched; a slow hand would do the same. Direction from two neighbouring samples is also noise at low speed. The wedge is a position test, so neither matters. Checked at normal speed and at 4x CPU on a slow network: ten straight moves that each entered the next name left the menu open, a sideways move switched within 40 ms, a diagonal that stops on the next name switched after the wait, a diagonal into Export kept it open, the row below closed it.

## 209. A picture with no media entry keeps its proportions · _v0.39.0 (render/slide.ts imageBlock)

`imageBlock` reads the picture's width and height from `deck.media[src]` and fell back to the frame's size, which made cover and contain do nothing: the img got the frame's width and height and the browser stretched the file into it. An agent that wrote picture elements through raw ops without the media table (the stand-in used for the walkthrough did) produced a deck of stretched pictures. When the size is unknown and the picture is neither cropped nor set to stretch, the img keeps the frame box and gets `object-fit` (cover or contain) and `object-position` from the focus point, which is the same placement the computed left, top, width and height give when the size is known. The frame box is unchanged, so nothing around it moves, and render/raster.ts already reads both properties for export. Backend entry 129 covers the lint finding and the listing in apply_ops. Checked: five pictures captured with their entries, then with the entries removed and the window reloaded; at most 0.002 percent of pixels differed. A change to the media table alone does not repaint slides that are already drawn; that was so before and is left.

## 210. Export: Clean copy to share on the formdeck tab · _v0.39.0 (ui/dialogs-file.ts ExportDialog fdec group, cleanArg, run; io/api.ts export, downloadUrl)

The formdeck tab of the Export dialog gains one box, off by default, and a line saying what a clean copy leaves out. `cleanArg` is true only on that tab with the box ticked; `api.export` and `api.downloadUrl` pass it as `clean`. The box sits in the same field grid as the other tabs' boxes. The work is in the engine (backend entry 131). "Share" already names the network share links (share-network), so the box says "Clean copy to share" and the option is called clean, not share.

## 211. The terminal panel can sit on the right · _v0.39.0 (ui/terminal-dock.ts setSide, installResize, head; styles/terminal.css is-dock-right rules; ui/icons.ts dockRight, dockBottom)

At the bottom the panel takes height, which a 16:9 slide in a 16:9 window has least of. `setSide` sets `is-dock-right` on the app root and the button's label; the layout is all CSS. With the class and `is-dock-open`, `.fd-app` has two columns (`minmax(0, 1fr)` and `min(var(--fd-dock-open-w), 60vw)`) and five rows; every child spans both columns except `.fd-main` (row 4, column 1) and `.fd-dock` (row 4, column 2). The panel is the same element in the same place in the document, so its tabs, xterm instances and sockets are untouched and the stage's own ResizeObserver refits the slide. `is-narrow` and `is-view-only` are excluded in the selectors, so those keep the bottom layout whatever the class says.

The resize handle is one element; CSS turns it into a left edge with `cursor: col-resize`, and `installResize` reads that cursor at pointerdown to know which variable to write. Asking the style keeps the drag right in a narrow window, where the class is set and the layout is not. Side and width are stored as `formdeck_dock_side` and `formdeck_dock_w`; io/ui-settings.ts mirrors them to the engine with `formdeck_dock_h`, so the desktop app keeps them across ports. The side is read in the constructor, before the panel is first shown, so it never opens at the bottom and then jumps. After a click on the button the keyboard goes back to the active terminal. Both icons are shown or hidden by CSS on the root class, so the button's content is never rewritten. No command was added: every command needs a use-when line and a place in the catalogue, and the button is enough.

Checked at 1920x1080, normal speed and 4x CPU on a slow network: slide 594x334 at the bottom, 812x457 on the right; same panel and terminal nodes, no node added or removed, same session id; frames recorded during the move show two states and none with the terminal or slide missing; reopening shows the panel only on the right, frame by frame; a reload reopens it on the right at the saved width with the session running; a 700 px window shows it at the bottom.

## 212. The window sends the engine's key with its writes · _v0.40.0 (io/window-key.ts, main.ts, live/socket.ts connect, ui/terminal-dock.ts connect, app.ts)

The engine now needs a per-launch key for every change and for reads of private data (backend log 132). `io/window-key.ts` takes it once at boot, before the first engine call (`main.ts` runs `loadWindowKey` ahead of `syncUiSettings`): the packaged shell sets `window.__FORMDECK_WINDOW_KEY` through an initialization script, which is read and deleted; from source the page asks `POST /api/window/key`, which answers once, and keeps the key in `sessionStorage` so a reload of the tab keeps working.

There are about thirty raw `fetch(` writes across dialogs, io/api.ts, the add-in and extension hosts and the share and chat panels, plus a `fetch` with `keepalive` on unload (ui-settings.ts). Editing each would leave the next new one unprotected, so `attach()` wraps `window.fetch` once: a request to this origin under `/api/` gets the header, every other request goes through untouched. The key lives in a module variable and the wrapper's closure; no other global holds it. Add-in and extension frames are sandboxed iframes without same-origin and the macro Worker has its own sealed `fetch`, so neither sees the page's wrapper; they reach the engine only through the page's bridge, as before. There is no XHR, `sendBeacon` or `WebSocket` outside the two sockets below. The one `EventSource` (chat events) is a read of a conversation the page already holds and cannot send a header, so it is unchanged.

Sockets: `live/socket.ts` and `ui/terminal-dock.ts` ask `POST /api/window/ticket` first and open the socket with `?ticket=`; a ticket is spent by one connection, so every reconnect asks again. A share-link guest has no key, gets no ticket and opens its socket without one (the engine lets a guest in by its share cookie). `app.ts` shows one toast when settings report `sealBroken`.

No element is added, moved or rebuilt, and the dock's look and its bottom and right placement are untouched. Checked against the Vite dev server and the engine in headless Chrome (ports 22300 and 22302): the page booted to Start, took the key from the bootstrap, and every non-GET request it made carried the header (key, ticket, catalogue mirror, settings, demo import, thumbnail PUT, terminal open); opening a demo deck and pressing Ctrl+` opened a shell with its prompt at the bottom, the side button moved it to the right, and no page error was logged. Not run: the packaged global (needs the desktop shell) and 4x throttling.

## 213. A reload from source tries the kept key first · _v0.40.0 (io/window-key.ts keptKeyWorks, loadWindowKey)

From source `loadWindowKey` asked `POST /api/window/key` on every boot, so every reload was refused (409) and the engine logged a second claim that never happened, then fell back to the key kept in `sessionStorage`. It now asks the kept key first: `keptKeyWorks` posts `/api/window/ticket` with the kept key in the header (the fetch wrapper is not attached yet, so the header is set by hand), and only when that is refused or the engine cannot be reached does the page ask the bootstrap route. The last line of the function still falls back to the kept key if both fail. The order is the one formpath uses. The ticket the probe obtains is never used and expires on its own. Nothing is drawn differently and no element is touched. Checked in headless Chrome against the Vite dev server and the engine (ports 24300 and 24302): load, then two reloads; the engine saw one `POST /api/window/key` and the page's write to `/api/settings` answered 200 after the load and after each reload.

## 214. A broken seal is one sentence in the Agents dialog · _v0.40.0 (ui/dialogs-file.ts AgentsDialog seal, noteSealBroken; app.ts boot; i18n part41)

When settings report `sealBroken` (backend entry 132), the page used to raise a toast at boot. The decision now lives where the user sees and changes it: `app.ts` calls `noteSealBroken()` once at boot, and `AgentsDialog` carries a `fd-note` paragraph, already in the dialog's markup and hidden, that `show()` reveals before the dialog is opened and then clears the flag, so the sentence is there on the first opening after boot and not on later ones. The dialog is built whole in its constructor and measured only once it opens, so nothing already on screen shifts and nothing is rebuilt. The sentence is "The saved agent permission was changed outside FormDeck, so it is back to Ask." The toast was removed so the notice is not shown twice. The string is in a new key part (keys/part41.json) with a matching locales/<code>/part41.json in all 25 locale folders, because the locale parts are complete in every language; the translations were written by hand and are not checked by a native speaker. Checked in headless Chrome (ports 24300 and 24302) with a stand-in keyring module on the engine's path: the choice was signed through a keyed write, then agentsAllowed was changed in settings.json by hand; the page's settings read `seal: broken`, no toast appeared at boot, the first opening of Agents showed the sentence in the card (English and German), and the second opening did not.

## 215. AMOLED Black, the profile and the flag · _v0.40.0 (ui/themes.ts THEMES.amoled, ThemeProfile.oled, applyTheme)

A true-black theme for OLED screens, id `amoled`, label "AMOLED Black", after High Contrast in THEMES, so the Preferences swatch grid (built from THEMES) lists it with no new control. Window, panels, node and canvas are `#000000`; `--bg-tertiary` is `#141414` because inputs, menus and selected rows have no other fill; borders `#262626` and `#3a3a3a`; text `#ededed`, `#a6a6a6`, `#858585` (17.9, 8.6 and 5.7 to 1 on black). FormDeck's names are the standard ones, plus its own `--grid-color` (white at 10 percent, the value High Contrast uses). The accent is the app's own and is untouched. `ThemeProfile.oled` makes `applyTheme` set `data-oled` on html and remove it for every other profile, touching the attribute only when it changes. CSS hangs on `data-oled`, never on the id.

## 216. AMOLED Black in the pre-paint script · _v0.40.0 (index.html OLED, PROFILES.amoled)

The script in index.html is a second copy of the profile table. It gets the `amoled` row (eleven entries: the ten names, then `--bg-node`) and an `OLED` table; it sets `data-oled` beside the other root settings before first paint, and it already sets the root background from the first entry, so the first frame is black. A theme in one table and not the other would paint Studio Dark first and then switch.

## 217. AMOLED Black, the tokens and the surfaces that mixed a tint · _v0.40.0 (styles/tokens.css, shell.css, ribbon.css, views.css, present.css, app-dialogs.css, terminal.css, dialogs.css)

`:root[data-oled]` sets `--bg-hover` to white at 10 percent and `--border-soft` to white at 12 percent (6 and 8 percent give almost no contrast over black). `--surface-1` mixes 55 percent of `--bg-primary` with `--bg-tertiary` and came out `#090909`, and `--surface-1` is also the hover fill of several lists, so the token is not changed; the large surfaces that paint it get a `data-oled` rule that takes `--bg-primary`. They were found by scanning the open window for elements of at least 2500 square pixels that are painted and are not `#000000`: filmstrip column and its resizer, ribbon body, document tabs, title bar (a gradient to `--surface-1`), Home card previews, the sorter header, the presenter view's notes, questions and top bar, the Preferences pages, group boxes, rail and fold button, the terminal dock's head and ask row. The modal scrim was a violet-tinted 45 percent black and is plain 60 percent black under the flag. Not changed on purpose: the slides and their thumbnails (document content; a title slide's own artwork extends past the page onto the pasteboard), the segmented controls and inputs (a border and `#090909` or `#141414` fill is how they show), the white call-to-action buttons, accent fills. Checked in headless Chrome against the Vite dev server and engine (ports 24300 and 24302) at 1440 by 900 with 4x CPU, a 200 kB/s network with 150 ms latency and the cache off: with `amoled` saved, a cold load (204 frames) and a hard reload (196 frames) showed `#000000` at the four corners and the centre and at three more points on every frame after navigation. A live switch Studio Dark to AMOLED Black and back, made from the Preferences swatches with the deck open (10874 elements, 4x CPU): no node added or removed, no bounding box moved by more than half a pixel, `data-oled` set and removed, `--bg-hover` 10 and 6 percent. After the rules the same scan finds only the slide stage's grid dots, the outline view's current row (accent at 10 percent), white buttons and the small segmented controls. Not checked: the desktop app, a real OLED screen, Safari and Firefox.

## 218. The dock is the family's shared module 2.0.1 · _v0.40.0 (src/dock/ copied from formvis 1ee307fc; src/dock-adapter.ts; styles/dock-tokens.css; styles/terminal.css; index.html; app.ts; automation/agent-bridge.ts; live/socket.ts; setup/agents.py dock_module; setup/i18n_tool.py SKIP)

`src/dock/` is another repository's folder: fifteen files copied byte for byte from formvis at 1ee307fc and never edited here. `./formdeck agents sync` (and `--check`) reads `MANIFEST.json`, hashes every file and fails naming the file that differs, is missing or is extra, or that imports anything but a sibling or `@xterm/`. Everything formdeck-specific is in `src/dock-adapter.ts`, and the look is in `styles/dock-tokens.css`.

What the adapter decides. Storage key `formdeck.dock` (nothing else used it); the three old keys `formdeck_dock_side`, `formdeck_dock_h` (`280px`) and `formdeck_dock_w` are read once by `readOldDock` and removed by the module. The chord is backtick as before and also J, with Cmd on macOS and Ctrl elsewhere; Ctrl+J and Cmd+J did nothing in formdeck before (only Alt+Mod+J, Chat). As before the chord does nothing while a dialog or a slide show is open, unless focus is in the dock. `passKey` hands back Shift+Mod+backtick (Claude Code) and Shift+Mod+P (Find a Command), the two the old dock let through; every other key typed in the dock stays there. Chat is formdeck's own pane (`chat: { pane }`), because it is more than the module's Chat: five providers, one conversation per deck, the connected agent with no key, settings and keys, "From Claude Code". The right side needs 900 px of window (the old `is-narrow` rule) and leaves the editor 440 px.

Two things the module does not do for formdeck, absorbed here. With an app-owned Chat pane the module hides its ask line on every tab (dock.css line 65), and formdeck's ask line ("Ask Claude Code to work on this deck", which adds the window's deck, slide and selection to the request) lives under the terminal tabs. So app.ts appends its own `form.fd-dock-ask` to `dock.root` and sends through `dock.claude(text)`; the adapter adds the context in `terminal.open('claude')`. On the Chat tab it is `visibility: hidden` and keeps its 40 px row, as the old row did. And the module's head has no narrow form: with all nine buttons the tab strip gets about 26 px in a 340 px column, so the minimum width of the right column is 460 px (it was 340; 460 was already the default).

The question an outside agent raises is the module's dialog now. `AgentBridge.consent` hands the engine's `consent` arguments to `outsideAgents.ask`, which keeps the request until the dialog answers (`{allowed}`, or `{allowed, once}`) or the engine says `consentGone` (live/socket.ts `onConsentGone`). The three lines of the old dialog are the request's notes. Escape is still "no". Only "Always allow" turns the stored setting on.

Layout. The dock's row and column exist only while `data-ft-dock="open"` is on `<html>`; the pre-paint script in index.html sets the four attributes and two properties from `formdeck.dock` (or the old keys) with the adapter's own limits, and `reserveDock` sets them again after the settings mirror has run and before the shell is built, because the mirror can bring a newer `formdeck.dock` from the engine. A guest gets no dock and no reserved track.

Removed. `src/ui/terminal-dock.ts` (300 lines: `class TerminalDock`, `isDockToggle`), the `.fd-dock*`, `.fd-term` rules of terminal.css, the lazy `import('./ui/terminal-dock')` with `getDock`, `showDock`, `setDock` in app.ts, the classes `is-dock-open` and `is-dock-right`, and the bridge's own dialog:

```ts
class Consent extends Dialog {
  private readonly lead = el('<p class="fd-note"></p>');
  private readonly allowBtn: HTMLButtonElement;
  private resolve: ((v: boolean) => void) | null = null;
  constructor() {
    super('Allow agents to edit?', 460);
    this.body.append(
      this.lead,
      el('<p class="fd-note">Agents edit live: you see every change as it happens on the slides.</p>'),
      el('<p class="fd-note">Every agent turn can be undone at once with Edit, Undo Agent Turn.</p>'),
      el('<p class="fd-note">You can turn this off any time in Agents.</p>'),
    );
    this.button('Not now', 'ghost', () => this.finish(false));
    this.allowBtn = this.button('Allow', 'primary', () => this.finish(true));
    this.onClose = () => this.finish(false);
  }
}
export function isDockToggle(e: KeyboardEvent): boolean {
  return (isMac ? e.metaKey : e.ctrlKey) && !e.altKey && (e.code === 'Backquote' || (e.shiftKey && e.code === 'KeyP'));
}
```

The whole old file is `git show 033f656:frontend/src/ui/terminal-dock.ts`.

Strings. The module's sentences show in English in every language: they are not in the tables, and `setup/i18n_tool.py` skips `dock/` so the check does not count another repository's literals (it counted 164 unkeyed strings before this entry and 169 after, the five being the adapter's and the bridge's own).

Seen in headless Chrome at 1440 by 900 against the Vite dev server and the engine from source (ports 33112 and 33111), same deck, same steps before and after: dock closed, 0 pixels differ; open on a terminal with the terminal's text hidden, 1010 pixels differ, all in the head row (three more buttons: Codex, Cursor and the menu; New before Chat; the family's side mark); open on Chat, 1096 pixels, all in the head row (the same, and the Chat tab's close mark is no longer orange). The dock's box is the same, 1440 by 280 at y 592. Elements: 10210, 10317, 10487 before; 10363, 10409, 10580 after (the dock is built at start now, and its terminal code is still loaded only on first use). `tsc --noEmit` is clean.

## 219. The dock is module 2.1.0 and the ask line is the module's · _v0.40.0 (src/dock/ copied from formvis 8bbdf61b; src/dock-adapter.ts; app.ts; ui/chat-panel.ts; styles/terminal.css; styles/dock-tokens.css)

The folder `src/dock/` is the 2.1.0 folder byte for byte (11 of its 15 files changed, none added or removed). Module 2.0.1 hid its ask line whenever the app owned Chat, so formdeck appended a line of its own to `dock.root`. 2.1.0 has `chat.ask`, and the adapter now says `chat: { pane, ask: 'line' }`: the module's line shows on every tab, under a terminal tab it opens Claude Code with the text (the adapter still adds the window's deck, slide and selection), on Chat it goes to formdeck's Chat through the pane's `send`. The pane's object is now `{ send, shown, hidden, closed, busy }`: `shown` connects the conversation's event stream at once, `hidden` and `closed` close it at once (the 1.5 second tick did both before and still runs), `busy` and a `send` that answers false leave the text in the line. `ChatPanel` gained `ask(text)`, `isBusy()` and `rest()`, and its own send button goes through `ask`. `readOldDock` returns `seen: true` with the layout it moves, so a person who had the old dock is not shown the guide. `--dock-stage-pad: 6px 4px 0 10px` gives the terminal the inset it had before 2.0.1 (the terminal's box is 10, 633, 1426 by 199 again; it was 8, 631, 1424 by 201 on 2.0.1).

Changed for the person: on Chat the ask row is no longer an empty 40 px row, it is the module's line ("Ask Claude about your deck (Enter to send)") and it sends to the Chat pane, beside the pane's own message box. Under a terminal the placeholder reads "Ask Claude Code to work on your deck" (was "this deck") and the mark is the module's glyph. `dock.focus()` on Chat now focuses that line, so the pane's `focus` was dropped.

Removed from app.ts:

```ts
      return { focus: () => pane.querySelector<HTMLTextAreaElement>('textarea')?.focus() };
```

```ts
    const askLine = el(`<form class="fd-dock-ask" autocomplete="off">
<span class="fd-dock-ask-mark">${icon('agent', 15)}</span>
<input class="fd-input fd-dock-ask-input" type="text" spellcheck="false" placeholder="Ask Claude Code to work on this deck" aria-label="Ask Claude Code">
<button type="submit" class="fd-tt-btn" title="Send to Claude Code" aria-label="Send to Claude Code">${icon('send', 14)}</button>
</form>`);
    const askInput = q<HTMLInputElement>(askLine, '.fd-dock-ask-input');
    askLine.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = askInput.value.trim();
      if (!text) return;
      askInput.value = '';
      void dock.claude(text).then((sent) => { if (!sent && !askInput.value) askInput.value = text; });
    });
    dock.root.appendChild(askLine);
```

```ts
    dock.onTab = () => {
      setClass(askLine, 'is-off', dock.activeKind() === 'chat');
      syncChrome();
    };
```

Removed from styles/terminal.css:

```css
:root[data-oled] .fd-dock-ask { background: var(--bg-primary); }
.fd-dock-ask { flex: none; display: flex; align-items: center; gap: var(--space-2); height: 40px; box-sizing: border-box; padding: 0 var(--space-2); background: var(--surface-1); border-top: 1px solid var(--line-0); }
.fd-dock-ask.is-off { visibility: hidden; }
.fd-dock-ask-mark { display: inline-grid; place-items: center; color: var(--accent-color); }
.fd-dock-ask-input { flex: 1; height: 28px; }
.fd-dock-ask .fd-tt-btn { width: 28px; height: 28px; }
```

Removed from ui/chat-panel.ts (`send`, now through `ask`):

```ts
    this.stick = true;
    try { await call(`/api/chat/${encodeURIComponent(this.cid)}/send`, 'POST', { text }); } catch (err) {
      this.box.value = text;
      this.syncControls();
      toast((err as Error).message, 'error');
    }
```

Seen in one headless Chrome session at 1440 by 900 (Vite dev server, engine from source with an empty data folder, stand-in agent programs), against captures taken on 2.0.1 with the same steps: dock closed, 0 pixels differ; open on a terminal with its text hidden, 558 pixels, all in the ask row (the mark at x 8 to 22 and the changed word at x 220 to 281); open on Chat, 57605 pixels, of which 57600 are the ask row (1440 by 40, shown where it was hidden) and 5 are inside the Chat pane with no cause found. Under 4x CPU: five tab switches between a shell and Chat, 195 frames, one layout; the side switch with a shell running kept the same terminal element and its output, with two layouts and none between. AMOLED Black and back re-coloured the open terminal in place. The guide showed for a new person ("Step 1 of 5") and not for a person with the old three keys, whose layout was moved with `seen`. `tsc --noEmit` clean, backend 255 passed before and after, `./formdeck agents sync --check` in step.

Added after commit 8c624d3, whose message says Deny is in this entry when it was not yet: in the same session, Deny in the window closed the question ("Allow an agent calling itself probe-agent to make changes in formdeck?", three notes, one element each), the caller was told "The person did not allow agents to edit decks in formdeck", and `agentsAllowed` and `agentsBlocked` were both false before and after. A second call straight after was refused without a question: the engine remembers a Deny for a while (`_declined` in backend/app/routers/mcp.py), so "the next call asks again" was not seen. The write-route sweep from outside the window, 77 write routes of the engine's own route list: with no key and no origin 74 answered 403, `POST /api/window/key` 409 (the key was already given to the window) and `/mcp` 202 and 204 (the door for outside agents, which asks the person); with no key and a foreign origin all 77 answered 403.

## 220. Chat has one input: the dock's ask line · _v0.40.0 (ui/chat-panel.ts; styles/chat.css; app.ts; src/dock-adapter.ts)

After entry 219 Chat showed two inputs, the pane's own message box and the dock's line. The owner's decision: the line is Chat's input everywhere. The pane's box and its Send button are removed (ChatPanel is built only in the dock, nothing else used them). The adapter still says `ask: 'line'` with the pane's `send`: on Chat the line sends to formdeck's Chat, under a terminal tab it opens Claude Code with the text and the window's deck, slide and selection. Chat has five providers, so the adapter's `strings` give formdeck's own sentences where the module's said Claude: on Chat the placeholder is "Ask about your deck (Enter to send)", the line's label is "Ask about your deck", the button's title is "Send", and the guide's step ends "Your assistant does it in formdeck." Under a terminal tab the placeholder is still "Ask Claude Code to work on your deck", which is where that text goes.

What the box did, and where it is now. Stop: a button in the pane's head, before Clear, shown only while the assistant works (the head's height does not change; the provider's name gives up the width). The two starting hints ("Tighten the wording on this slide", "Suggest stronger titles") filled the box; they now fill the line through a `fill` hook that app.ts answers by finding the input inside the public `.ft-dock-ask` form, and they send at once if it is not found. The module has no call for putting text in its line. The provider switch, the keys, Test, Clear, "Open in Claude Code" and the copy buttons were never in the box and are where they were. Alt+Mod+J still opens Chat, with focus in the line. A failed send still says why in a toast and the text stays in the line. Lost: a message of several lines (Shift+Enter); the line is one line. The sentence "Message the assistant (Enter to send, Shift+Enter for a new line)" is no longer used and is still listed in `src/i18n/keys/part06.json`.

Removed from ui/chat-panel.ts:

```ts
  private readonly box: HTMLTextAreaElement;
  private readonly sendBtn: HTMLButtonElement;
```

```ts
<div class="fd-chat-composer"><textarea class="fd-input" rows="2" placeholder="Message the assistant (Enter to send, Shift+Enter for a new line)" aria-label="Message"></textarea>
<button class="fd-btn fd-btn-primary fd-chat-send" type="button" data-a="send" title="Send" aria-label="Send">${icon('send', 14)}</button>
<button class="fd-btn fd-chat-stop" type="button" data-a="stop" title="Stop" aria-label="Stop" hidden>${icon('stop', 14)}</button></div>
```

```ts
    this.box = this.root.querySelector('textarea') as HTMLTextAreaElement;
    this.sendBtn = this.root.querySelector('[data-a="send"]') as HTMLButtonElement;
```

```ts
      if (a === 'send') void this.send();
```

```ts
      else if (a === 'hint') { this.box.value = t.closest<HTMLElement>('[data-a]')?.dataset.t ?? ''; this.box.focus(); }
    });
    this.box.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void this.send(); }
    });
    this.box.addEventListener('input', () => this.syncControls());
    this.box.addEventListener('focus', () => this.tick());
```

```ts
    const busy = this.status.busy;
    setHidden(this.sendBtn, busy);
    setHidden(this.stopBtn, !busy);
    this.sendBtn.disabled = !this.box.value.trim();
  }

  private async send(): Promise<void> {
    const text = this.box.value.trim();
    if (!this.cid) this.tick();
    if (!text || this.status.busy || !this.cid) return;
    this.box.value = '';
    this.syncControls();
    if (await this.ask(text)) return;
    this.box.value = text;
    this.syncControls();
  }
```

Removed from styles/chat.css:

```css
.fd-chat-composer { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: var(--space-2); flex: none; padding-top: var(--space-2); border-top: 1px solid var(--line-1); }
.fd-chat-composer textarea { display: block; box-sizing: border-box; height: 54px; padding: 6px 10px; resize: none; line-height: 1.4; user-select: text; -webkit-user-select: text; }
.fd-chat-send, .fd-chat-stop { width: var(--ctl-lg); height: var(--ctl-lg); padding: 0; }
.fd-chat-send[hidden], .fd-chat-stop[hidden] { display: none; }
```

Seen in one headless Chrome session at 1440 by 900 (Vite dev server, engine from source, stand-in agent programs): on Chat one input is visible in the dock, the line, with formdeck's sentences and no "Claude" in them; under 4x CPU a send from Chat reached `POST /api/chat/[deck]/send` (200) and showed in the list, a send from a terminal tab opened Claude Code with the text and the window's deck and slide, and six tab switches between a shell and Chat gave 225 frames with one layout; a hint filled the line and focused it; Chat settings still lists the five providers. Stop was not seen shown: no provider was answering, so the assistant was never working. `tsc --noEmit` clean.

## 221. The dock is module 2.2.0 and Antigravity is its fourth agent tab · _v0.41.0 (src/dock/ copied from formvis ddc893ae; src/dock-adapter.ts OwnKind, KINDS, record, formdeckDock tabs and agentStatus; app.ts)

`src/dock/` is the family's module 2.2.0, each of its 16 entries (15 files and MANIFEST.json; `agents.ts` is new) written from formvis at ddc893ae with `git show`, byte for byte; `./formdeck agents sync --check` finds the folder equal to its MANIFEST.json. In 2.2.0 the agent kinds are data and an adapter may name a kind of its own.

The adapter. It is typed `DockAdapter<'antigravity'>` (`OwnKind`), `tabs().builtin` lists `antigravity` after `cursor`, a terminal record may carry the kind `antigravity`, and `agentStatus()` returns the engine's fourth answer. When a program does not run, the engine's own sentence (`said`: where it looked, or why the found one does not start) is passed as `note`. `terminal.open('antigravity', ...)` needed no change: every kind but `shell` and `claude` already goes to `/api/agent/[kind]/open`. app.ts holds the dock as `Dock<'antigravity'>`. Steps 2 to 4 of the module's moving notes were not taken: `keyHeaders` is in use here, and formdeck has no automation ids on the dock and no reconnecting channel.

Checked: `tsc --noEmit` clean. Not looked at in a browser, with or without a stand-in `agy`: the button, the row, the banner in the tab and the pixel comparison against 2.1.0 are not seen. The engine side was seen without a window (backend entry 139).

## 222. The dock is module 2.2.1: its guide names all four programs · _v0.43.0 (src/dock/ copied from formvis 23b01889)

Every file of `src/dock/` was copied unchanged from FormVis at 23b01889; three differ from 2.2.0: `MANIFEST.json` (the version and two hashes), `CONTRACT.md` (its version line and the 2.2.1 note) and `strings.ts`, where the guide's two sentences for a computer that has Claude Code (`tourInstalledBody`, `tourReadyBody`) now end: "Codex, Cursor and Antigravity each get a button of their own here when they are on this computer." formdeck's adapter needs no change, and formdeck carries no translations of the module's sentences, so there is nothing to translate again.

Checked: the `tsc --noEmit` and `vite build` of the gate. Not looked at in a browser.

## 223. Every sentence that names the agent programs names all four · _v0.44.0 (editor/inspector.ts; ui/home.ts; ui/chat-panel.ts; ui/dialogs-file.ts; automation/command-meta.ts; i18n keys parts 01, 03, 06, 07, 08 and every locale)

Ten sentences a person can see named Claude Code, Codex and Cursor only, though formdeck connects Antigravity the same way (the dock has its tab since entry 221, and `./formdeck agents install` writes its config): the inspector's note on agents, the Home list item, the agents command's help, the chat panel's first step, its empty line and its connected note, the start-from-material dialog's first step, the Plugins switch in Preferences, the install note in the agent setup dialog, and the About dialog's quick start. Each now names Claude Code, Codex, Cursor and Antigravity, in that order. The command help said "Claude" alone and now says "Claude Code" like the rest.

Nine of them are lookup keys of the language tables; the key and its entry in all 25 tables were changed together, one edit each, so a table never falls back to English for them. Each language keeps its own list form (the comma before the last item or not, `、` in Japanese and Chinese) and its own case endings for the names (Czech, Finnish, Hungarian, Turkish, Portuguese articles). No native speaker has read the new wording. The About dialog's sentence had no key before and has none now; it shows in English in every language, as it did.

Checked: every table still parses and has as many entries as before; in each of the 26 files per sentence the entry names Antigravity once; `python3 setup/i18n_tool.py check` gives the same 171 lines before and after (strings in the code that have no key yet, none of them these).

## 224. Preferences has a place for Codex, Cursor and Antigravity · _v0.45.0 (ui/dialogs-file.ts PreferencesDialog programFields; i18n keys part42 and every locale)

Preferences, Plugins had a Program field for Claude Code only. A group "Other Agent Programs" now follows the Claude Code group, with a field for Codex, Cursor and Antigravity in that order, each empty unless a path is given (the finder then looks for the program itself). A change is saved at once to `codexBin`, `cursorBin` or `antigravityBin`, which the engine seals with the agent choice (backend entry 148); the fields are filled from the settings when Preferences opens. The labels are the programs' names and are marked not to be translated; the group's name and the one placeholder are a new key part (42) with an entry in all 25 tables. No native speaker has read them.

## 225. Every FormVis token name resolves, and shared names take FormVis's values · _v0.46.0 (styles/tokens.css; styles/light-mode.css; ui/themes.ts THEMES; index.html PROFILES)

The family's design names (wave 9 item V, "values"): formdeck sits on FormVis's palette (the same Studio Dark surfaces, text, borders, radii, shadows, light layer and 16-profile table), so FormVis's 189 token names are the family's names here too. The 29 it did not define are added with FormVis's values: the font-size scale `--fs-9` to `--fs-18`, the four small stacking names `--z-under` and `--z-local-2`, `-4`, `-5`, and the 17 `--cv-*` layout and canvas names. formdeck's own names stay as aliases where they mean the same thing: `--fd-9` to `--fd-18` read the `--fs-*` scale and `--fd-status-h` reads `--cv-status-h` (all the same sizes as before); `--fd-titlebar-h`, `--fd-tabs-h` and `--fd-options-h` keep formdeck's own sizes because they are not FormVis's. Shared names that differed take FormVis's value: `--text-muted` in Studio Dark and in 13 more profiles (the contrast pass of entry 52 had raised them; that was an audit's choice, not the owner's), the AMOLED profile's `--grid-color` (here and in the pre-paint table, which already carried FormVis's muted greys), `--surface-1` and `--line-0` under the OLED flag, and `--glass-shadow` in the light profiles, which now keeps the dark value as FormVis does. The accent, the base font size (12 px), every z-index value and the dock panel's own mapping (`dock-tokens.css`, the shared panel's sizes) are unchanged. No rule was rewritten.

Checked with the app's stylesheets in index.html order and its own `applyTheme`, every one of the 16 profiles: the 29 names were empty before and none of FormVis's 189 is empty after; per dark profile 4 values changed (`--text-muted` and the three that read it, `--line-3`, `--dock-text-muted`, `--dock-tab-text`), 5 in each light profile (the same and `--glass-shadow`), 4 in AMOLED (`--grid-color`, `--surface-1`, `--line-0`, `--dock-divider`), none in High Contrast. Muted text on the darkest panel surface (`--bg-tertiary`) goes from about 4.6:1 to between 2.7:1 (Light) and 4.2:1 (Terminal Green), 3.2:1 in Studio Dark, as in FormVis.

## 226. The Help dialog's agent step is translated · _v0.46.1 (i18n keys part43 and every locale)

The quick start in Help (the About block) had one step that stayed in English in every language: "Connect Claude Code, Codex, Cursor or Antigravity from Review > Agents. ...". The key scanner leaves out any string with `<` or `>` (it cannot tell text from markup), so the sentence never got a key. It is a new key part (43) written by hand, with an entry in all 25 tables; each names the Review tab and the Agents button with the words that language's tables already use for them and keeps the four program names as they are. The runtime matches the text node exactly, so nothing in the code changed. No native speaker has read the translations. The step above it, "Change it any time with Slide > Apply Template. Your content follows.", has no key for the same reason and was left as it is.

Checked: all 1,118 key and locale tables parse; `python3 setup/i18n_tool.py check` reports no missing entry in any language before and after, and the same 172 strings in the code with no key (none of them this one).

## 227. The i18n check passes: every sentence in the code has a key · _v0.46.2 (i18n keys part44 and every locale; setup/i18n_tool.py NOT_TEXT, NOT_TEXT_RE, FILL_TEMPLATE)

The check had failed since before the sprint with 172 strings in the code and no key. Each was read in its place in the code. 147 are sentences or labels a person reads (the extensions pane and its permission prompt, the tab and window commands, the Preferences sections, the video player switches, the paste and copy-slides commands, the extension API's refusals, which an extension shows its author, and the like); they are key part 44 with an entry in all 25 tables, together with the Help step "Change it any time with Slide > Apply Template. Your content follows." (the scanner skips it for its `>`, as it did the agent step of entry 226) and three sentences the dock shows filled in (below). Each table uses the words it already has for the app's own names (deck, slide, Slide Show, Set Up Show, speaker notes, Agents, Undo Agent Turn, Quick Access Toolbar, Video Playback, Poster Frame, ribbon) and keeps placeholders, numbers with units, file and command names (FormPortal, form.ext, extensions_list, app.commands, docs/FORMAT.md, set, ins, del, move) as they are; a `{1}` after a word is the English plural ending, which the runtime drops in every other language. No native speaker has read the translations.

25 are not sentences, and the scanner now leaves them out by its own rules rather than by a key: two fragments the quote matcher pairs across code (`), s.getPropertyValue(` and `: still ? '' :`); Tauri's own menu item ids and accelerator key name (Separator, Services, Quit, Minimize, Maximize, Fullscreen, Plus: the system draws their words); product and licence names (Antigravity, Apache License 2.0, Apache-2.0, the two copyright lines), the brand line "by nodemode.ai" (already `translate="no"` in the page) and the titles of the three demo decks, whose slides stay in English (`NOT_TEXT`); key chords and key codes (Shift+Mod+N, Mod+W, KeyJ), the window key's header name and a font's unicode range (`NOT_TEXT_RE`); and two dock fill templates, "Ask about your {noun} (Enter to send)" and the tour line with `{example}` and `{app}` (`FILL_TEMPLATE`): the page shows them filled in, so a key with `{noun}` would never match, and the filled sentences ("Ask about your deck (Enter to send)", "Ask about your deck", "Type what you want in this line, for example "tighten the wording on this slide", and press Enter. Your assistant does it in formdeck.") are what part 44 keys, as the dock's own module (skipped as a folder) is keyed by what it shows.

Checked: `python3 setup/i18n_tool.py check` prints "i18n check passed", exit 0 (172 unkeyed strings before); all 1,144 key and locale tables parse; every entry of part 44 in every language keeps the English placeholders. In the built window, with the language set in Preferences, the Help step and the Preferences sections and sentences ("Language and Density", "Theme and accent are shared with the other Form apps on this device.", Interface, Tools, New Decks, Plugins, Reset All Preferences...) show in German, Japanese and Russian, and in English for en. Not keyed, because the scanner does not see it (it is markup around a `<kbd>`): the Help line "to see every keyboard shortcut, or open Help > Keyboard Shortcuts."

## 228. The engine toast waits out a normal start, and a refused window is told why · _v0.46.2 (app.ts startApp useSettings, settleSettings, ENGINE_GRACE_MS; i18n keys part45 and every locale)

`startApp` asks the engine for the settings once (`GET /api/settings`) and, on any failure, showed "The formdeck engine is not answering yet; retrying." at once and never asked again. Two different failures led there. A browser window opened while another window holds the engine's one window key gets 409 for the key and 403 for the settings: the engine answered, so the sentence was wrong; this is what the throttled Light and AMOLED loads of the wave 12 check saw (each was a new browser context on the same engine, so only the first one, Studio Dark, held the key), not a slow first contact. A window that asks before its engine is up gets a network failure. Now the first answer is used as before; on a refusal by the window key the toast says "Another window holds the formdeck engine's key, so this one cannot change anything. Use that window, or restart formdeck." (key part 45, 25 tables, no native speaker has read them); on a network failure the window asks again every 0.5 s (claiming the window key first if it has none) and only after `ENGINE_GRACE_MS` (20 s from the first ask; the engine answered 4 s after its start on this two-processor machine, the shell itself waits up to 90 s) shows the "not answering" toast, then keeps asking every 2 s and uses the settings when they come, so "retrying" is true. The toast root is fixed and zero-sized, so nothing moves when it shows.

Checked, built window, Chromium, 4x CPU throttle, cache off: a cold load on a fresh engine in Studio Dark, Light and AMOLED (ground #111111, #ecebe6, #000000) draws Home at 1.3 to 1.8 s and shows no toast in 14 s; a second window without the key gets the key sentence at 1.7 s; with the engine stopped (page served apart, API calls refused) Home draws at 2.3 to 2.9 s and the "not answering" toast shows at 22.7 to 23.4 s in all three themes, with Home's box the same before and at the toast (0, 0, 1440, 900). Not settled: a window that starts 6 s before its engine got the key sentence at 9.6 s instead of claiming the key once the engine was up (seen only through the test's proxy; the desktop shell does not show the window before the engine's key line).

## 229. The Help line about keyboard shortcuts is translated · _v0.46.3 (i18n keys part46 and every locale)

The Help dialog's last line is "Press [key cap] to see every keyboard shortcut, or open Help > Keyboard Shortcuts."; the scanner does not see the text after the `<kbd>` (markup, and a `>`), so it never had a key. The text node after the key cap, "to see every keyboard shortcut, or open Help > Keyboard Shortcuts.", is key part 46, written by hand with an entry in all 25 tables, as parts 43 and 44 were. Each entry continues the word its table already has for "Press" before the key cap and uses its own words for Help and Keyboard Shortcuts. No native speaker has read them.

Checked: i18n check passed; all 1,196 tables parse; in the built window the line reads in German, Japanese and Russian ("Drücken Ctrl+/ und Sie sehen alle Tastenkombinationen, ...", "押す： Ctrl+/ ですべてのキーボードショートカットを表示できます。...", "Нажмите Ctrl+/ и вы увидите все сочетания клавиш, ...").

The case entry 228 left open (a window started before its engine) was the test's own proxy: run directly, with the built window served by `vite preview` on localhost:5297 and the real engine started on 8197 six seconds later, the page's key claim and settings calls get 502 from the preview's proxy every 0.5 s until the engine is up, then `POST /api/window/key` 200 and `GET /api/settings` 200 at 7.8 s, a stream ticket at 8.6 s, and no toast in 35 s. Nothing in the page changed for it. A page opened at 127.0.0.1:5297 instead is refused by the engine's local guard for every call (that origin is not in the default list, `localhost:5297` is: "formdeck answers this computer's own window and agents only"), and in that run the page showed the key sentence at 8.8 s; why that refusal reached the key branch was not found.

## 230. Help shows the third-party notices · (ui/notices.ts new; ui/dialogs-file.ts HelpDialog; styles/app-dialogs.css; i18n keys part47 and every locale)

formdeck has no About page in Preferences; its About block is the top of the Help dialog, so the notices go there, below Learn more, as a closed "Third-party notices" disclosure. Opening it the first time asks `GET /api/notices` and writes the text into a monospace box (fixed 280 px height, its own scroll; `translate="no"`, so the licence texts are never machine-translated). On a failure a sentence names THIRD-PARTY-NOTICES.txt beside the app and the next opening asks again. Nothing is rebuilt: the box and the sentence exist from the start and are patched. Key part 47 carries the two sentences in all 25 tables; no native speaker has read them.

Checked: i18n check passed; built window, Chromium, English, German and Japanese: the summary reads "Third-party notices", "Hinweise zu Drittanbietern", "サードパーティの通知", and opening it shows the whole file (1,490,149 characters) with the failure sentence hidden.

## 231. Bar dropdowns and their submenus keep under the bar, three quarters tall at most · _v0.47.0 (ui/menu.ts MENU_SHARE, MENU_PAD, menuCap, PopupMenu.floor, PopupMenu.openAt below, PopupMenu.openBeside)

FORM-MENU-OVERLAP-FIX 1.2.0 (group B). Entry 43 already kept a bar dropdown at `y`, but its cap was the room below `y` with a 160 px minimum, so in a short window the minimum pushed the menu past the window's bottom, and a submenu clamped its top to 4 px from the window top, over the bar. `openAt(x, y, true)` now records `floor = y` and caps the panel at `menuCap(y)`: at most 75% of `innerHeight` and never past `innerHeight - y - 4`, set inline before the panel is measured, while it is `visibility: hidden`. `openBeside` reads the root menu's floor, takes the same cap before measuring, and never places a submenu above that floor; it still opens beside its row. The ribbon's dropdowns and File menu use the same `below` path and get the same cap. The hover-aim code (`within`, `AIM_MS`) is unchanged; the bar already closes its menu on `resize`.

Removed:

```ts
const MIN_DROP = 160;
this.panel.style.maxHeight = below ? `${Math.max(MIN_DROP, window.innerHeight - y - 8)}px` : '';
const w = this.panel.offsetWidth, h = this.panel.offsetHeight, pad = 4;
const y = Math.max(pad, Math.min(row.top - pad, window.innerHeight - h - pad));
```

## 232. A cut-off menu shows that more rows are below · _v0.47.0 (ui/menu.ts MENU_CARD, moreHint, PopupMenu constructor, setItems, showSub, openAt, openBeside, showMore; ui/ribbon.ts ActionMenu; ui/home.ts card menu; styles/dialogs.css .fd-menu-list, .fd-menu-more)

The person who reported the overlap asked for a sign that a menu scrolls. Menus are glass, so a gradient painted over the rows would show as a band and a mask on the scrolling panel would fade its glass, border and shadow too. Every `.fd-menu` is now a card (`MENU_CARD`) that does not scroll, holding `.fd-menu-list`, which does, and the `.fd-menu-more` pill. The mask sits on the list, so the bottom rows fade into the card's own glass: opaque to `100% - min(88px, 40%)`, clear from `100% - min(22px, 10%)` while `--fd-menu-more` is 1. The pill is 56 by 12, 6 px above the bottom, glass border and background, a currentColor chevron, `pointer-events: none`. `moreHint` sets `has-more` while rows remain below (more than 1 px), on open and on every list scroll; at the last row both fade out in 160 ms and come back in 490 ms (the transition of the state entered). On open it runs with `no-fade` and a forced style read, so the hint is in place on the first painted frame and never fades in. `has-more` adds `scroll-padding-block-end`, so a row focused with the arrow keys is never left inside the fade. `--fd-menu-more` is a registered `@property` so the mask can animate; reduced motion switches with no fade.

Rows, separators, `subTop` and `scrollTop = 0` moved from the panel to the list; `has-checks`, `max-height`, position and visibility stay on the card. The ribbon's `ActionMenu` and Home's card menu share the class, so they take the same card and hint (their keyboard and focus code reads buttons by selector, which still finds them). Nothing outside these files reads a menu's children or `scrollTop`.

Removed:

```ts
this.panel = el('<div class="fd-menu" role="menu" hidden></div>');
this.panel.addEventListener('scroll', () => { if (this.panel.scrollTop !== this.subTop) this.closeSub(); }, { passive: true });
private readonly panel = el('<div class="fd-menu" role="menu" hidden></div>');
this.menu = el('<div class="fd-menu fd-home-menu" role="menu" hidden></div>');
```

## 233. Right-click menus keep under the bar and take the same cap · _v0.47.0 (ui/menu.ts barFloor, PopupMenu.openAt; ui/ribbon.ts ActionMenu.open; ui/home.ts openMenu)

`openAt(x, y)` without `below` (the editor's canvas and thumbnail menus, deck tabs, rulers, points, the table menu, Present and Share) clamped its top to 4 px from the window top, with only the stylesheet's `calc(100vh - 8px)` as a cap, so a long menu opened low in a short window slid over the menu bar. It now takes `barFloor()` (the bottom of `.fd-menubar` plus 4, or 4 when the bar is not drawn: macOS system menus, view-only), caps the panel at `menuCap(floor)` before measuring, and clamps its top to that floor instead of 4. It still opens at the pointer, flipped above or left when there is no room. Its submenus read that floor through `root()`, so the `null` branch in `openBeside` is now only a guard. The ribbon's `ActionMenu` (ribbon and Quick Access right-click, the Quick Access dropdown) and Home's card menu had their own copy of the clamp and get the same floor and cap.

Removed:

```ts
this.floor = below ? y : null;
this.panel.style.maxHeight = below ? `${menuCap(y)}px` : '';
const top = below ? y : Math.max(4, Math.min(fitsBelow ? y : y - h, window.innerHeight - h - 4));
const top = Math.max(4, Math.min(y + h <= window.innerHeight - 4 ? y : y - h, window.innerHeight - h - 4));
this.menu.style.top = `${Math.round(Math.max(4, Math.min(y, window.innerHeight - h - 4)))}px`;
```

## home-back (0.49.0). Back to decks on Home (ui/home.ts, styles/shell.css)

Home is not a tab. It is a fixed full-window section over the app, so the deck the person was working on stays attached underneath and `editor` still points at it. Back to decks therefore does not rebuild anything: it calls `hooks.openDeck(id)` for the active deck, and openDeck already hides Home when the deck is the one on screen.

Which deck. `setOpenDecks` already receives the tab list from `renderTabs`, and each entry carries `active`. Home keeps that list and goes to the active deck, else the last one. app.ts is not touched. With no deck open the button shows the Recent decks page; with no deck open and an empty library, or with Recent decks already showing, there is nothing to go to and it is disabled.

Space. The button sits in a `.fd-home-backrow` that is always in the markup, `var(--ctl-md)` high with a constant label, so enabling or disabling it changes only opacity. The main column's top padding drops from 32px to 16px (20px to 12px under 720px) so the title sits 24px lower than before, not 40px. Measured at 4x CPU: the button and the Home title keep the same x and y whether Home opened with no decks, with a deck, or after a deck closed.

aria-disabled, not disabled. A disabled button leaves the tab order and some browsers do not show its title, and the title is where the reason lives. aria-disabled keeps both; the click path checks the plan, so a disabled press does nothing. The look is `.fd-home-back[aria-disabled="true"]`: 0.45 opacity, no hover fill.

Focus. The editor's chrome stays in the tab order behind Home (about 80 Tab presses to reach anything on it, measured), and Home is the last child of #app, so Tab from the top of the page never reached the new button. `open()` now focuses it on the hidden-to-shown change, with preventScroll. Making the chrome `inert` while Home shows would be the larger fix; left to the lead.

Keys. Alt+Left (the browser's Back) was free in the keymap, menus and palette. Esc is also taken when a deck is open, but only after Home's own Esc steps ran: they add the event to a WeakSet so one press never both closes a menu and leaves Home. Text fields are skipped, so Esc still clears a search.

Changed lines:

```css
.fd-home-main { ...; padding: 32px 40px 56px; }
.fd-home-main { padding: 20px 16px 40px; }
```

```ts
setOpenDecks(list: Array<{ id: string; title: string }>): void {
if (!was) this.hooks.onVisible?.(true);
```

## copy-image (0.49.0). Copy Slide as Picture and pasting pictures (editor/slide-picture.ts new; editor/clipboard.ts; editor/editor.ts copySlidePicture, paste, pasteSystem, pasteHeld, pasteClip, contextMenu; editor/commands.ts; automation/command-meta.ts; app.ts Edit menu; ui/icons.ts copyPicture)

The shortcut. Alt+Mod+C: Ctrl+Alt+C on Windows and Linux, Option-Command-C on macOS. Every `keys:` list in the frontend was read: Mod+C is Copy, Shift+Mod+C Copy Formatting, Shift+Mod+V Paste Formatting, Alt+Mod+ takes A, H, J, M, N and 0 only. No menu accelerator, key tip or extension uses it. Key tips arm on a bare Alt press only, so a chord with Mod never opens them. comboOf reads the physical key (KeyC), so Option's dead key on macOS and AltGr+C on Polish or other layouts still read as Alt+Mod+C; while a text box has focus the key handler returns before commands, so AltGr typing is untouched. Neither macOS nor Windows nor GNOME binds Ctrl+Alt+C or Option-Command-C system-wide. Shift+Mod+C was the other obvious pick and is taken; a four-key chord was rejected as awkward.

What is drawn. The print renderer (`rasterSlide`, the same path as Export Slides as Pictures) at scale 2, so a 960 by 540 slide gives a 1920 by 1080 PNG. Rendering is serial in raster.ts, so several slides queue.

System clipboard. `navigator.clipboard.write([new ClipboardItem({ 'image/png': promise })])` is called inside the key press, before the PNG exists. WebKit (macOS and Linux webviews) allows clipboard writes only during a user gesture and accepts a promise for the data, so this is the one form that works there; Chromium and WebView2 accept it too. The native macOS menu runs the command from an IPC event, outside any gesture; the keyboard shortcut does not, because WebKit gives the page the key equivalent first and the key handler calls preventDefault, so the menu never fires. When the write is refused, the copy still lands in formdeck's clipboard and the toast says so. Only the first slide goes to the system clipboard (it holds one picture); every selected slide goes to formdeck's clipboard. No Rust clipboard code: the webview path covers the shortcut on every platform, and adding tauri-plugin-clipboard-manager would mean a new crate, npm package, capability and NOTICE row for the menu-click case only.

formdeck's clipboard. The PNGs are uploaded at copy time (`api.upload`), and the clip is an ordinary elements clip of image elements plus a `picture` field with the first picture's pixel size. That keeps localStorage small (media ids, not data URLs), works across windows and decks through the existing carry, and the paste path stays the one that already handles size scaling between decks. The clip is set only if no other copy happened while the slides were drawing (`getClip() === before`).

Placement. One picture: the whole slide, x 0, y 0, at the deck's size; a deck of another size scales and centres it through `sizeXf`. Several: cascaded by 24 points, scaled down just enough that the whole cascade fits (k = min(1, (W - 24(n-1)) / W, (H - 24(n-1)) / H)) and centred as a group. The first paste is not nudged (`if (!c.picture)`); later pastes of the same clip step by PASTE_STEP as before. Its media are added in the same deck too (`foreign || c.picture`), because they are new to every deck. One `apply` call, so one undo step, labelled Paste picture or Paste pictures.

Paste from the system clipboard. Before this release it did not work in Chromium or WebView2: Mod+V runs the Paste command, whose keydown preventDefault cancels the native paste event, so the window paste listener in app.ts never ran outside text boxes. Paste now reads `navigator.clipboard.read()` when formdeck's own clip may be stale: there is none, or the window lost focus (window blur) at or after it was made. A picture there is inserted with insertFiles (one undo step, Insert picture). If it has the same pixel size as formdeck's picture clip it is taken to be ours and the clip is pasted instead, so several copied slides stay several pictures. While the window keeps focus no read happens, so there is no permission prompt in the common case. A copy still drawing is awaited before Paste runs.

Toast. `toast()` appends to #toast-root, which is position fixed with zero width and height, so the page does not move: measured CLS 0 and an unchanged stage rectangle at 4x CPU throttling.

Changed lines:

```ts
export interface ElementsClip { kind: 'elements'; deck: string; items: SlideElement[]; carry: Carry; size?: { w: number; h: number } }
shiftElement(copy, PASTE_STEP, PASTE_STEP);
if (this.apply([...(foreign ? carryOps(this.doc.deck, carry) : []), ...ops, ...dirtyOp(s)], 'Paste')) { this.setPane('stage'); this.select(ids); }
'review-ready', 'review-approve', 'review-changes', '-', 'copy', 'paste', 'paste-source', ...(targets.length
{ label: 'Edit', items: ['undo', 'redo', 'undo-agent', '-', 'cut', 'copy', 'paste', 'paste-source', 'duplicate', 'delete', '-', 'select-all', 'find'] },
```

## dock-default (0.49.0). The dock opens on Claude Code (dock-default.ts new; app.ts the Dock construction and import)

What was wrong: the shared dock module chooses the first tab itself. On the first open `toggle()` runs the first-run guide, whose first line is `await this.showChat()`, so a new profile landed on Chat and saved `tab: "chat"`. After that `boot()` only knows two answers (a saved `chat` gives Chat, anything else gives a new shell), so a person who had chosen Claude Code was also sent to a shell whenever the engine had no live Claude tab. FormVis ships the same module file byte for byte, so it behaves the same; nothing in CONTRACT.md or MANIFEST.json states a default.

Where it is fixed: `src/dock/` is the family's folder, hashed by `./formdeck agents sync --check`, and is not edited here, so CONTRACT.md and MANIFEST.json are untouched. `FormdeckDock` in `src/dock-default.ts` extends `Dock<'antigravity'>` and overrides three public members and nothing private:

- `toggle(on, seed)`: only for the plain open (seed `'shell'`, dock closed, not from New Terminal) and only when the remembered tab is empty or `claude`. It calls `super.toggle(true, 'none')`, which keeps the module from seeding Chat or a shell, then `land()`.
- `land()`: uses the cached `agentStatus().claude.installed` (read when the dock mounts and when the window regains focus); if it is not a plain `true` it asks again before deciding, so a Claude Code installed since the last look is found. Installed or unknown: `show('claude')`. Not installed: `show('shell')`, then `claude()` once; the engine answers 409, and the module's own `fail()` puts its note with the install command and the copy button in the dock. No new text, no new element.
- `mount()`: a dock restored open with an empty or `claude` tab lands the same way.
- `newTerminal()` raises a flag around the call so New Terminal keeps meaning a shell.

A remembered `chat`, `shell`, `codex`, `cursor` or `antigravity` goes the module's way untouched. `show('chat')`, `claude()`, `program()` and every other explicit open pass seed `'none'` and never reach the new branch. Chat stays a tab and the head button stays.

Follow-ups (same release):
- One-time migration. The first-run guide used to open Chat and save it, so most profiles hold `tab: "chat"` without a choice and would never see the new default. On first construction under 0.49.0 `migrateDockDefault()` runs inside the `super()` argument, so before the module reads its state: if the marker key `formdeck.dockDefault049` is absent it sets it and, when the stored tab is `chat`, writes it back empty. After that a Chat the person picks is kept. The marker is its own key because the module rewrites its JSON from memory and drops unknown fields; the key matches the engine mirror's pattern, and the app starts after `syncUiSettings`, so the engine copy is not played back over the migration.
- Fallback is not a choice. The module saves `shell` on every selection, so the stored value cannot stay empty from outside. `formdeck.dockFallback` marks that the subclass chose the shell because Claude Code is missing; a remembered `shell` with the marker counts as empty, so the next open asks again and lands on Claude Code once it is installed. A click on a tab or the new-terminal button, or the New Terminal command, removes the marker; landing on Claude Code removes it too.
- Restore without a stray shell. `mount()` sets `data-ft-dock` to closed around `super.mount()` and calls the subclass `toggle(true)`, so the module's own mount-time seeding of a shell never runs. One task, no paint between; only when the guide has been seen (otherwise the open would start the tour on its own), else the old path stays.

Known limits: a person who really chose Chat before 0.49.0 sees Claude Code once (cannot be told apart from the guide's save) and then keeps whatever they pick. A restored dock whose guide was never finished can still show a shell beside Claude Code after an engine restart.

Zero shift: no element is added or moved. The dock's size is reserved by `reserveDock` before the first paint, and the only change is which tab is selected inside it; layout-shift entries stayed 0 (one 0.0018 once, with Chat remembered, which is the module's own path).

Checked with Playwright on a built bundle and a private engine, a fresh profile each time (the engine mirrors `formdeck.dock` into its settings, so each run resets it), `/api/agent/status` and `/api/agent/claude/open` stubbed, 4x CPU: fresh and installed gives only a Claude Code tab, saved `claude`; fresh and not installed gives a shell tab and the note with `npm install -g @anthropic-ai/claude-code`; remembered chat stays on Chat with no Claude request; remembered shell stays on the shell; saved `claude` with Claude not installed gives a shell and the note; first run already seen with an empty tab gives Claude Code. Dark and light at 1440 by 900 and 1280 by 800 landed on Claude Code with no layout shift. Unstubbed against the real engine on a box that has `claude`: the dock opened on a real Claude Code terminal.

## follow-ui (0.49.0). Follow agent in the status bar (editor/follow-agent.ts new, styles/follow.css new; live/socket.ts; app.ts the footer button, one import, the View item, the wiring after live.onConsentGone; ui/icons.ts follow)

The contract is follow-engine's docs/AGENT_FOCUS.md: `{t: "agent.focus", deck, slide, index, tool, agent, at}` on the live socket, sent only to window connections subscribed to the deck, coalesced to one per 250 ms, replayed on `sub`, and `GET /api/decks/{id}/agent-focus` for the last one. socket.ts only parses it into `AgentFocus` and calls `onAgentFocus`; everything else lives in one controller so app.ts carries a single wiring block.

One controller, no edits to views.ts, filmstrip.ts or stage.ts. The sorter's cards and the filmstrip's thumbs already carry `data-key` with the slide id, so the controller finds the node and toggles one class, `is-followed`, on it. The filmstrip already uses `is-agent` for its 1.2 s pulse on agent edits and removes it on a timer, so the ring needed its own class. A MutationObserver on `.fd-altview` (childList and the `hidden` attribute) and on `.fd-strip-scroll` (childList) puts the class back when the sorter is first built, cards reorder, or a tab switch rebuilds the strip. Only a class changes on one node; nothing is rebuilt.

Where the slide changes. In Normal view it calls `ed.setSlideSelection([id], id)`, the same path a click on a thumb takes, which also reveals the thumb. setCurrent does not move focus, so a person whose focus is in the dock terminal keeps it. In Slide Sorter the selection is left alone: the card gets the orange ring and `scrollIntoView({block: 'nearest'})`, smooth unless `prefers-reduced-motion: reduce`, then `auto`. Outline gets the filmstrip ring only.

When it waits. busy() is any of: the stage is editing text (`ed.stage.editing`), focus is in a text input, textarea, select or contenteditable outside the dock (`.ft-dock`) and the chat panel (`.fd-chat`), a dialog is open (`anyDialogOpen()` or any visible `[aria-modal="true"]`), a pointer is held (window capture listeners, which covers stage drags, filmstrip and sorter drags and the resizers without touching their code), or a key or input event happened outside the dock in the last 1.2 s. While busy only the filmstrip ring moves (and the strip scrolls unless a pointer is held); the newest focus is kept as pending and a 400 ms timer retries until busy() is false. Typing in the notes box or a placeholder therefore never loses the caret, and the slide change happens when the person leaves the text or stops for 1.2 s. The dock and chat are excluded because typing a prompt to the agent is exactly when the person wants to watch it.

Other decks. A focus for another deck that is open in a tab switches tabs (`openDeck`, which for an open tab is synchronous `attach`) only when not busy and the current deck has no pending ops; otherwise a notice offers "Go there". The notice is `position: fixed` above the button, placed from the button's rect, `z-index: var(--z-temp)`, toggled with `hidden`, so the bar never moves; it hides itself after 12 s. Decks that are not open are ignored, and nothing happens while Home is showing.

Turning it on. `set(true)` clears the idle clock (the click or Alt+Shift+F is not typing), then jumps to the last focus seen for the open deck, else asks the GET route, else takes the newest focus of any open deck. Off clears the rings, the pending move and the notice.

The button. Always in the markup with a constant label, so its width never changes; on and off differ only in colour, border colour and background. Off is `var(--text-primary)` (white in dark themes, #26241d in light), on is `var(--accent-color)` with `--accent-line` and `--accent-wash`. aria-pressed and the title are set by the controller; the `is-on` class is set by both the controller and syncChrome through the command's `checked`. The stored state is read in the constructor, which runs synchronously inside startApp before the first paint, so a remembered on state paints orange from the start. Key: `formdeck.followAgent`, which ui-settings mirrors to the engine's settings. Alt+Shift+F was free in every keys list, the menus and the palette. Guests get the command disabled, because the engine never sends them agent.focus. On phone widths the label is clipped (still read by screen readers) and the icon stays.

Checked with Playwright (Python, the Chromium in /tmp/rp-pw) against a private engine on 5642 serving a build of this working copy, MCP `update_slide` driving the agent, 4x CPU throttling, dark and light at 1440 by 900 and 1280 by 800, 34 checks each, all passing: off by default and not following; on is orange and aria-pressed; turning on jumps to the last known slide; Normal view follows and the filmstrip scrolls; typing in notes and in a slide placeholder keeps the caret, the text and the slide, rings the agent's thumb, and goes there after blur or Esc; Sorter rings and scrolls the card and the ring moves; another open deck switches tabs when idle and shows the notice while typing, and Go there switches; Alt+Shift+F turns it off; the status bar buttons keep their x and width through every toggle; layout-shift total from Follow is 0. Under reduced motion the sorter card is in view 60 ms after the focus. Two shifts seen in those runs are not Follow's: `.fd-st-agent` (the status bar's agent label) moves by a pixel when its own text changes width, also with Follow off; and with reduced motion `.fd-group-tab` in the right panel shifts every 30 ms, also with Follow off (panel work in progress in the working copy).

## 0.49.0 save-name: Save and Save As rename the deck everywhere

Cause. The deck's name is `deck.title` (the tab, the title field, `document.title`, the Home cards, the dock context and the copy-slides-to menu all read it live from the open deck). Save As only wrote a file and linked it in `meta.file`; nothing ever set `title` from the chosen file name, and Save on an unnamed deck wrote to the library without asking for a name. So the file had a new name and every view kept the old one.

Rule kept. `deck.title` stays the shown name; the file name is `meta.file.path`. Save As to a new file takes the file's name without its extension as the title (same path as the link, or a folder target, keeps the title the person chose). Plain Save of a linked deck changes nothing.

Browser. The save picker returns a handle with a name, no path. `saveAsFile` takes `stemOf(handle.name)`, asks the download for a copy carrying that title (new optional `title` argument on `downloadUrl`, so the file and the tab agree) and applies one `set title` op to the open deck.

Save on a new deck. `saveDialog` goes to Save As when the deck has no linked file, is named `Untitled deck` (or blank) and the window can name a file (desktop, or a browser with `showSaveFilePicker`). Otherwise it saves to the library as before.

Home. `setOpenDecks` now also calls `adopt`, which patches the name and path of an already built card in place (text and tooltip only; no card is added, removed or moved) so Home is right before `load()` returns. The card gets a tooltip `name\npath`; markup and size unchanged.

Zero shift. Measured CLS over Save and Save As at 4x CPU, dark and light: 0 at 1280 by 800; 4.5e-5 at 1440 by 900, which is the centred text inside the fixed-size title field re-centring when its value changes (field box unchanged). Tab nodes are patched, never rebuilt (same node before and after); tabs are a fixed 200px wide so neighbours do not move.

Changed lines:

```ts
-  if (saveAs) {
+  if (saveAs || (!linked && unnamed && canName)) {
-      const name = await deliver(t, api.downloadUrl(deck.id, format));
+      const name = await deliver(t, api.downloadUrl(deck.id, format, undefined, undefined, title));
-    const list = openDecks.map((t) => ({ id: t.id, title: t.doc.deck.title ?? '', active: editor?.doc === t.doc, saving: t.doc.hasPending }));
+    const list = openDecks.map((t) => ({ id: t.id, title: t.doc.deck.title ?? '', file: (t.doc.deck.meta?.file as { path?: string } | undefined)?.path ?? '', active: ...
```

Not changed, noticed. Ctrl+Shift+S (Save As) is not handled while the caret is inside a text box on the stage (only Mod+S, Mod+P and Mod+K are, in the `typing` branch of the window keydown handler); the menu and ribbon still work.

## slide-bg: one or two clicks to a slide background, with opacity (0.49.0)

Owner, 2 December 2026: "there needs to be better slide design and background settings - right now there are like 5 buttons you need to click through just to change the slide background color".

Before, measured in the built app at 4x CPU: Design tab, Format Background, the pane's Colour button, a swatch in the picker, Apply. Five clicks, and no opacity. From the right panel it was the same count (Slide tab, Format..., Colour, swatch, Apply), and at 1440 by 900 the Slide tab's Background row sat under about a thousand pixels of layout thumbnails.

After: the Format page's Nothing selected state carries a Slide background row with the ten theme colours (one click), an opacity slider with a percent field and Apply to all slides. The Design tab has a Background split button: its top half applies the last background colour (one click), its bottom half opens a menu of theme and recent colours, opacity, More colours, Gradient, Picture, Format Background, Apply to all and Reset (two clicks to any swatch). The Slide page's row is inline: a chip that opens the same menu, a Solid, Gradient, Picture, Pattern switch, opacity and Apply to all; More... opens the full pane, which also gained an Opacity row.

Why one shared module (editor/slide-bg.ts): the ribbon, both inspector rows, the menu, the pane and the new commands all apply the same fills to the same targets (selected slides, or the master or layout being edited), so they cannot drift. Opacity is the deck format's existing alpha (docs/FORMAT.md, Colours), read and written through colour-alpha's alphaOf and withAlpha; changing the opacity changes every colour of the fill (solid, gradient stops, pattern pair) or the picture's alpha.

Why a slot and not a ribbon `A()` item: a split button has two targets and a colour bar, which the generic large button does not have. The slot follows the ribbon's large grid and folds to one row at levels 1 and 2 and in the icons-only ribbon with its own rules in styles/slide-bg.css.

Why Variants and Colours here: "slide design is easier to reach too". Variants are four transforms of the current theme (swap light and dark, shift the accents once or twice, reverse them) shown as live mini slides; Colours lists nine schemes under formdeck's own names, checked against PowerPoint's theme and palette names (Office, Grayscale, Blue Warm, Blue, Blue II, Blue Green, Green, Green Yellow, Yellow, Yellow Orange, Orange, Orange Red, Red Orange, Red, Red Violet, Violet, Violet II, Median, Paper, Marquee, Slipstream, Aspect and the theme list in backend HASHOUT entry 78). Both write theme slots through themeOps as one undo step.

Zero shift. Every new control has fixed sizes; repaints patch values, classes, titles and custom properties only (setValue, setClass, setStyleVar), never markup. The rows stop their own click, input and change events so the inspector's delegated handlers (segClick would otherwise apply an empty Format step) never see them. Layout shift measured with a PerformanceObserver over the whole run (inspector swatch, opacity, Design tab menu, Slide page fill switch, schemes, variant) at 4x CPU: 0 in dark and light at 1440 by 900 and 1280 by 800, and the ribbon, stage and panel rectangles were identical before and after.

Moved in inspector.ts: the Layout section now follows the Slide section on the Slide page, so Background, Hidden and Transition are at the top and the long layout gallery is last.

```ts
-<div class="fd-prop-section" data-ms="slide"><div class="fd-panel-head"><span class="fd-panel-title">Layout</span></div><div class="fd-layout-grid"></div></div>
 <div class="fd-prop-section" data-ms="master">
-<div class="fd-prop-row"><span class="fd-prop-label">Background</span><div class="fd-prop-ctl"><button class="fd-btn fd-btn-sm" type="button" data-a="background">${icon('background', 14)}Format...</button></div></div>
+<div data-bgrow="full"></div>
```

Not changed, noticed. At 1280 by 800 the right panel starts hidden (the existing responsive rule), so the inspector route there is Show the Format pane and then a swatch (two clicks); the Design tab route is unchanged by width.

Follow-up (orchestrator). The Slide page no longer scrolls: the Layout gallery became one prop row with the current layout's name, and its button moves the same grid node into a popover (editor/layout-pop.ts, moveBefore where available) and back on close, so the SlideView thumbnails are reused and the panel row keeps its height (min-height reserved while the grid is away). Why not one visible row of cards: a 16:9 card at the panel's half width is about 96 px tall with its name, which still left the page 55 px over at 1280 by 800. Slide Background joined the Slide menu and the slide's right-click menu; run from a menu it opens the Background menu at the pointer (a right-click in the last 6 s), else at an opener on screen, else at the top of the stage, instead of falling back to the pane. Swatch indicators use colour-alpha's paintSwatch so translucent colours show over the checkerboard; the Slide page chip takes a checkerboard base layer only when the fill is translucent.

```ts
-<div class="fd-prop-section" data-ms="slide"><div class="fd-panel-head"><span class="fd-panel-title">Layout</span></div><div class="fd-layout-grid"></div></div>
+<div class="fd-prop-section" data-ms="slide"><div class="fd-prop-row fd-layout-row">...<div class="fd-layout-grid is-compact"></div></div></div>
-          if (at) openBgPop(at, at, ed); else ed.run('format-background');
-      setStyleVar(q(b, '.fd-swatch'), '--swatch', colorCss(c, theme));
```

## 0.49.0 colour-alpha: an Opacity row in the colour picker, alpha stored, drawn and exported

Owner's ask: "there is no color opacity/transparency slider either which needs to be updated".

Format. Nothing new was needed: a colour already takes `#RRGGBBAA` or `alpha` on a scheme colour (docs/FORMAT.md), `colorRgba`/`colorCss` already draw it (editor, thumbnails, sorter, show), the raster for PNG and PDF already paints `rgba()` fills, strokes and text, and pptx/colors.py already writes `<a:alpha>` in `a:srgbClr` and `a:schemeClr` and reads it back (alphaMod and alphaOff too). So opacity lives on the colour, not as a separate field; FORMAT.md now says so in a paragraph. A scratch round trip (write_pptx then read_pptx, outside the repo) returned `#1D5BD866`, `{scheme: accent2, alpha: 0.5}`, `#FF000080` text, `#2B7A3999` and `{scheme: accent3, alpha: 0.6}` backgrounds exactly.

Picker (ui/colorpop.ts). An Opacity row under Standard: a 28px checkerboard preview (`--sw` over a conic checker from `--cv-checker-a/b`, the same tokens as the family's transparency), an `.fd-slider` range 0 to 100 and a 64px percent field (arrows 1, Shift 10; Enter applies). Every returned colour goes through `out()` = `withAlpha(c, alpha)`: hex becomes `#RRGGBBAA` (or `#RRGGBB` at 100%), a scheme name becomes `{scheme, alpha}`, a scheme object keeps its mods. `alphaOf` and `withAlpha` are exported. The row starts at the alpha of `opts.current`, so a swatch picked afterwards keeps the element's opacity, and Enter or the preview re-applies the current colour at the new opacity (one step for "same colour, new transparency"). `opacity: false` hides the row (theme slots, show pen). The style follows FormVis's Opacity control (label, slider with the accent thumb, numeric field with a % unit), kept to formdeck's own `.fd-slider` and `.fd-input`.

Recent. The last ten colours returned, alpha included, kept under `formdeck.recentColours` (mirrored by ui-settings like the other `formdeck.` keys, so the engine keeps them across windows). A recent swatch is applied exactly as picked; drawn over the checker so translucent ones read as such.

Zero shift. The popover is built while hidden (as before); the Opacity row has fixed sizes, and slider and field changes patch one custom property on the preview and the other control's `value` only. Browser: under 4x CPU throttling, dark and light, 1440x900 and 1280x800, the bounding boxes of every node in the open picker were identical before and after moving the slider, stepping with keys and typing 40, and the layout-shift observer recorded no entries.

Callers. app.ts `colorFor` (ribbon Shape Fill, Shape Outline, Font Colour, Highlight) now passes `current: currentColor(ed, kind)` (new in editor/commands.ts: the resolved solid fill, outline colour, or first non-equation run's colour or highlight). Table cell fill, table pen, text effects (fill, outline, glow, 3-D colours), shape 3-D colours and chart axis colours already passed `current` and get the row as is. Theme colour slots and the show pen pass `opacity: false`:

```ts
-    const c = await pickColor(anchor, theme, {});
+    const c = await pickColor(anchor, theme, { current: theme.colors[slot] ?? null, opacity: false });
-    const c = await pickColor(this.penBtn, ed.doc.deck.theme, { current: this.pen });
+    const c = await pickColor(this.penBtn, ed.doc.deck.theme, { current: this.pen, opacity: false });
```

Typing. A text or highlight colour picked while a box is being edited goes through execCommand and back through `cssHex` (render/text.ts). Both ends dropped alpha:

```ts
-  return colorHex(c, theme);
-    if (kind === 'text' && c && ed.stage.editing && ed.stage.editFormat('foreColor', typeof c === 'string' && c.startsWith('#') ? c : cssOf(ed, c))) return;
-  if (/^#[0-9a-f]{6}$/i.test(t)) return t.toUpperCase();
-  return '#' + [m[1], m[2], m[3]].map((n) => ...).join('').toUpperCase();
```

`colorToHex` now gives `#RRGGBBAA` when translucent and `cssHex` reads `rgba()` (or percent alpha, or 8-digit hex) back as `#RRGGBBAA`, keeping `#RRGGBB` for opaque runs. Browser: Font Colour at 50% on selected text while editing stored `#C0000080`; reopening the picker showed 50.

White base. `.fd-slide-inner` got `background: #fff`. A 60% background showed the dark canvas through it in the editor while PNG/PDF (raster starts from white) and .pptx viewers composite over white. The raster walks only the inner's children, so exports are unchanged; opaque backgrounds cover it.

```css
-.fd-slide-inner { position: absolute; left: 0; top: 0; transform-origin: 0 0; overflow: hidden; }
```

Bug found in the browser pass. With the pointer resting on a theme swatch while typing the percent, Enter applied the hovered swatch (the preview's base followed hover). Enter and the preview now apply `current` only; hover still previews.

```ts
-        if (base !== null) this.close(this.out(base));
-    preview?.addEventListener('click', () => { if (base !== null) this.close(this.out(base)); });
```

Verified: a 40% fill (`#1D5BD866`) on a rectangle over a red ellipse and a 60% green slide background (`#00B05099`) set through the pickers; the canvas and thumbnail show both; the PNG export pixels are background (102,208,150), rect (73,161,176), rect over ellipse (147,53,129), each the expected over-white composite within 1; the PDF export rasterised with pdftoppm gives the same within 1.

Not changed, noticed. The picker's Custom button shows the native colour input inline as a black box (pre-existing; `.fd-colorpop-native` has no rule). Swatch indicators on the ribbon and in dialogs (`.fd-swatch` with `--swatch`) show a translucent colour over the surface, not over a checker. BgDlg.pick (slide-bg's) does not pass `current`, so its Opacity starts at 100%; asked in fd049-requests.md.

Follow-up 1, swatch checkerboard. `paintSwatch(node, css)` (colorpop.ts) sets `--swatch` and toggles `is-translucent` when the css alpha is strictly between 0 and 1, so 'transparent' (no fill) and opaque colours look as before. CSS adds an `is-translucent` variant to `.fd-swatch`, `.fd-tb-color::after`, `.fd-rb-color` bars and `.fd-tfx-swatch`: the colour as a one-stop gradient over the picker's conic checker. Setters moved to it (toolbar `paint`, table panel, text effects, shape 3-D, chart axis):

```ts
-    for (...) setStyleVar(n, '--swatch', css);
-      setStyleVar(sw, '--swatch', fill && fill.type === 'solid' ? colorCss(fill.color, theme) : 'transparent');
-    if (bb) setStyleVar(bb, '--swatch', colorCss(pen.color, theme));
-      setStyleVar(q(cb, '.fd-swatch'), '--swatch', colorCss(a.color ?? 'tx1', theme));
```

and the six text-effects and two shape-3d `setStyleVar(this.q('[data-ta="..."] .fd-tfx-swatch'), '--swatch', ...)` lines. A class was chosen over a second custom property so the many 'transparent' callers need no change. BgDlg's own swatches are slide-bg's; asked to switch them to paintSwatch.

Follow-up 2, Custom. FormVis's picker has a hex field beside its swatch and opens the system picker from a hidden `type=color` input whose value it sets first, then `showPicker()`. formdeck now does the same: the bottom row is No fill, a #RRGGBB field filled with the current colour (Enter applies with the opacity; invalid gets `aria-invalid` and a red border), and a 28px palette icon button that seeds the hidden input and calls `showPicker()` (click fallback). The icon-only button leaves the field room for seven monospace characters at 252px.

```ts
-    html += `<label class="fd-btn fd-btn-sm fd-btn-ghost">${icon('palette', 14)}Custom</label></div>`;
-    this.pop.querySelector('label')?.appendChild(this.custom);
```

Browser, 4x CPU, dark (studio) and light, 1440x900 and 1280x800: the ribbon fill bar of a 40% fill has is-translucent and shows the checker, the opaque outline bar does not; the hex field opens at #1D5BD8; typing #ff88 flags invalid, #ff8800 clears it; Custom calls showPicker with the input at #ff8800 and the popover stays open; Enter stores #FF880066 and the bar follows; picker and ribbon boxes unchanged while typing and no layout-shift entries.

## panel-reorder · 0.49.0 · the right panel's sections move and reorder together (ui/panel-dock.ts new, ui/panel-group.ts, editor/selection-pane.ts, editor/ribbon-galleries.ts, app.ts, automation/command-meta.ts, styles/panels.css, styles/shell.css, styles/responsive.css)

What "together" means, taken from FormVis 2.9 (ui/dock.ts `Dock.wire`, `move`, `drop`, `gapAt`; ui/panel-group.ts `tabDrag`, `moveTab`; app.ts `onDetach`, `onGapHint`): a panel group is a header of tabs over one page at a time. The group moves up or down the column by its grip or the bare header, a line labelled Move here marking the gap. A tab dropped on another group's header joins that group as a tab (Add as tab; a group holds seven at most, Full: 7 tabs). A tab pulled out of a group of several to a gap becomes a new group there (New group); a group's only tab dropped on a gap moves the group, as FormVis drags single-tab groups by their tab. FormVis's floating panels, column merging, splitters and icon strip are not ported: FormDeck has one properties column and the owner asked for moving and reordering in it. FormVis has no Esc and no keys for this; both are added: Esc cancels a group or tab drag (and the click after a cancelled tab drag), Alt+Up and Alt+Down move the group whose header holds focus (the grip, now a focusable button named for its group, or a tab). The key move puts the neighbour on the other side instead of moving the focused group, so focus never leaves its node. A right click on a header gives Move Panel Group Up, Move Panel Group Down and Reset Panel Layout; View has Reset Panel Layout. No ••• button was shown, because it widened every header and pushed the Format group's four tabs into the compact lettering.

Remembered per person: `formdeck.panelOrder` (group ids top to bottom), `formdeck.tabHomes` (tab to group, in strip order; it was already written by tab drags but never read) and `formdeck.customGroups` (groups made by detaching, `g` plus base-36 time). All three are formdeck.* keys, so io/ui-settings.ts mirrors them to the engine's settings.json and puts them back in localStorage before startApp. PanelDock is built in startApp right after the Selection pane's group and before the first await, so the made groups exist, the tabs are home with each group's remembered tab active, and the order is applied in the task that built the panel: nothing moves after first paint. A group absent from a saved order (a newer release's) takes its default place after its default predecessor, as FormVis's `load` does. Reset puts every tab home with the strip order of the first run, drops the made groups, removes the three keys and opens every group on its first shown tab.

Kept: collapse and expand (the minimise button and its remembered state) are untouched; pages move as nodes (moveBefore where the engine has it), so the slide-bg role's Background row in the Slide page and the Format page's Nothing selected section move with their page unchanged. Selection Pane (Alt+F10) used to hide the objects group itself; it now hides or reveals the Selection tab wherever it lives (`PanelGroup.setTabHidden`, `reveal`), so moving Selection into the Format group still works with the shortcut. Animation Pane looked in the format group (`PanelGroup.all.get('format')`); it now finds Animate with `ofTab` and reveals it. The stretch rule and the view-only rule named groups by id (`.fd-group[data-group="format"]`, `:not([data-group="review"])`); they now match the group holding the page through `data-page` and `:has`. Every other open group shrinks to no less than 96 px and scrolls inside, and the Format holder keeps at least half the column, so a moved tall page never makes the whole column scroll (Form shell standard 7).

Fix, reported by follow-ui: under prefers-reduced-motion the Format group's tabs recorded a layout shift every 20 to 40 ms. tokens.css line 199 gives every element `transition-duration: 0.01ms !important` under reduced motion, and with the initial `transition-property: all` that turns the tabs' padding and font size into transitions; `fitTabs` read scrollWidth right after switching class and saw the old sizes, and compared them with the strip's own clientWidth, which follows its tabs. Each frame chose the other lettering. Now the room is the strip plus the spacer beside it, hidden tabs are not counted, the class is set once, the header is observed as well as the strip, and `.fd-group-tab` transitions only colour, background, border and shadow. Removed: `new ResizeObserver(() => this.fitTabs()).observe(strip);`, `const need = [...strip.children].reduce((w, c) => w + (c as HTMLElement).scrollWidth, 0) + Math.max(0, strip.children.length - 1) * 2;` and `if (need <= strip.clientWidth - 2) return;`. Other removed lines: `if (e.button !== 0 || this.tabs.size < 2) return;`, `ghost.style.left = \`${ev.clientX + 8}px\`; ghost.style.top = \`${ev.clientY + 8}px\`;`, `if (from.tabs.size === 0) from.root.classList.add('is-empty');`, `setHidden(this.group.root, !this.open);` (twice), `this.group.setMinimised(false);`, `const group = PanelGroup.all.get('format');`, `group?.show('animate');`.

Verified (scratch Playwright outside the tree, production build served by a private engine on 5673 with its own data folder): group drag Review above Format by the grip with the marker and ghost shown; Esc mid-drag leaves the order and hides both; Alt+Up and Alt+Down on the focused grip, focus kept; Animate dropped on Review's header joins it; Design pulled to the bottom gap makes a new group; Esc on a tab drag changes nothing; minimise and expand; the right-click menu (Up disabled on the top group) and Move Panel Group Down; Selection moved into Format and Alt+F10 off and on; Animation Pane opening Animate in the Review group; View, Reset Panel Layout back to the default with the keys removed. Reloaded at 4x CPU in dark and light at 1440 by 900 and 1280 by 800 (sheet mode): the same groups, tabs, active tabs and minimised states, 0 layout-shift entries. Reduced motion at 4x CPU: 0 entries over 8 s and 0 class mutations, from 180 entries before the fix. Not verified: the Tauri webviews (WebKit has no moveBefore; the focus fallback re-focuses), touch drags.

## bgr-ui (0.49.0). Remove Background in the window (editor/remove-bg.ts, ui/bgr-model.ts, styles/remove-bg.css new; engine/model.ts, toolbar.ts picfmt group and register call, editor.ts element menu line, dialogs-file.ts Preferences Pictures group, icons.ts removeBg and restoreBg, app.ts Format, Picture items)

Where it lives. A Background group leads the Picture Format tab (large Remove Background, small Restore Background), so it reads as the first thing to do to a picture, before Adjust. The picture's right-click menu gains Crop, Remove Background (Cancel Remove Background while one runs) and Restore Background, the last only while it applies, so the menu does not grow a disabled row for every picture. Format, Picture in the menu bar lists both. The palette finds all three; Cancel names its own group, Format, because the catalogue otherwise takes the group from the menu bar and Cancel is in none.

Replace in place, keep the original. Only `src` and a new `bgRemoved: { orig, cut }` are set, in one `ed.apply`, so position, size, rotation, flips, crop, fit, focus, mask, adjustments and effects stay by construction and one undo puts everything back. `bgRemoved` holds the cut too, so Restore works only while `src` is still that cut: Change Picture or Edit with AI after a cut leave the field behind but cannot restore to a file the person no longer sees. A second cut on a cut keeps the first original. Both media stay in `deck.media`, as every replaced picture's media do today. A result that lands after the picture was deleted or its `src` changed is set aside with a toast, never written over the new picture. Coverage under 0.5 percent (the model found no subject, the picture would vanish) is not applied.

Progress in place, no layout shift. The run overlay is one absolutely placed node on `stage.viewport`, the crop tool's pattern: the slide's own picture node and its container are never touched or rebuilt. One rAF loop writes `width`, `height` and `transform` only when the stage offset, zoom or the picture's frame changes, hides the node on another slide, and counter-rotates the pill on a rotated picture (`--rbg-unrot`). The first 4x throttled run logged two layout-shift entries (1.3e-5 and 2.5e-5) on the Cancel button: the centred pill grew as the clock text grew and as Getting ready became Removing background. Fixed by putting the three phase texts in one grid cell (visibility only) and the clock in its own fixed 4.5ch tabular slot that is reserved from the start; after that every run logged none. The veil's sweep and the spinner animate transform only. The Preferences row's status line and bar keep their height in every state, and the row is mounted synchronously before the dialog opens, so the engine's answer fills text without moving the group.

First use. ensureModel asks the engine; installed, it returns at once; no runtime, it throws the cannot-run message; otherwise the first-use dialog names the model and its download size from the engine (decimal MB, so 176 MB as the engine, FormVis and FormLit say), downloads with a bar and a status line in a reserved slot, and resolves true when the engine reports installed, so the run goes on by itself. Closing it while downloading cancels the engine download (DELETE). The first version asked for the status first and sent DELETE only if it still said downloading; one throttled check sent none and the download ran on, so it now sends DELETE at once unless the dialog is showing an error (a failed download keeps its partial file for the engine's resume). The pill says Waiting for the model meanwhile.

Errors. One BgrError with a kind: a refused fetch, a guest window, 502 or 504 read as the engine not answering; 409 not installed; 503 cannot run (the engine's detail is shown as is); 404 with a detail is the picture's file missing; anything else shows the engine's detail. Cancel and Esc abort the fetch and leave the picture as it was.

Not changed. The simplified (single-row) toolbar's Picture group was left alone (slide-bg's file region); the command is in the palette and the right-click menu there. Agent cuts through MCP `remove_background` set only `src` until bgr-engine adds `bgRemoved` (asked in fd049-requests.md).

## lead (0.49.0). The editor stays out of the tab order under Home; the status bar agent label holds its width · (ui/home.ts open, close; styles/shell.css .fd-st-agent)

Home and inert. Home is `position: fixed; inset: 0` over the window, appended to `#app` beside `.fd-app`, so the editor shell under it (menu bar, ribbon, slide panel, inspector, dock) is never visible while it shows, but every control there stayed in the tab order: home-back measured about 80 Tab presses to come back around to Back to decks. `Home.open()` now sets `inert` on `#app > .fd-app` and `Home.close()` removes it, next to the existing `nm-home` body class. Node and property: one attribute on `.fd-app`; nothing is restyled, moved or rebuilt. Dialogs, menus, colour pickers and toasts mount in `#overlay-root` and `#toast-root`, which are outside `.fd-app`, so Home's own dialogs (template preview, intake, Preferences) keep working. Document-level shortcuts still fire, because inert only stops focus and pointer targeting inside the subtree. `attach()` focuses nothing before `home.close()` runs, so no focus call lands on an inert node. Checked at 4x CPU, dark and light, 1440x900 and 1280x800: 40 Tab presses on Home stay in Home; after a deck opens the shell is not inert and the title field takes focus; Home sets it again, Alt+Left clears it; layout shift 0 (one 6e-5 entry in one light run, also seen by home-back without this change).

Agent label. `.fd-st-agent` was `flex: none` with its width from its text, so "Agent · update slide 8" then "Agent · update slide 12" moved it by about a pixel (follow-ui found it; Follow on or off). It now has `width: calc(26ch + 18px)` (26 characters plus the 12 px icon and 6 px gap) and its text span ellipsises. The hint beside it is `flex: 1 1 0` and simply gets the rest. Checked at 4x CPU with four labels, short to over-long: the label's x and width and the right status group's x identical, the long one cut with an ellipsis, layout shift 0.

Window title after Home (verify V1). `Home.open()` sets `document.title = 'formdeck'` and nothing put the deck's name back when Home closed over the same deck, because `Editor.syncTitle` runs only on a title change. Home's `onVisible(false)` hook in app.ts, which already resumes the live channel, now also sets `` `${editor.doc.deck.title} · formdeck` `` when a deck is open: the editor's own form, so opening another deck from Home (its editor sets the title before Home closes) writes the same value again. Home stays unaware of the editor. Checked at 4x CPU: deck title, "formdeck" on Home, the deck title after Back to decks and after Esc.

## copy-image, web paste (0.49.0). Pictures copied or dragged from a website (editor/web-picture.ts new; editor/editor.ts pasteSystem, insertWebPicture, pasteTransfer; editor/slide-picture.ts systemPicture removed; io/api.ts mediaFromUrl; app.ts paste listener, dragover, onDrop, stageAt; backend services/web_image.py new, routers/media.py from-url, rationale here because the window drives it)

What arrives. Copy Image in Chrome, Safari and Firefox puts image/png (Firefox and Chrome add text/html too); a copied selection, some browsers and WebView2 put text/html with an <img> and no image; copying the address puts text/plain; a drag from another browser window carries text/uri-list and text/html, and a file only sometimes. The order is file, then the HTML's first <img> (the largest srcset candidate, else src), then uri-list, then text/plain. An <img> wins over a link because a selection that holds a picture also holds links. Relative src values are skipped: a clipboard fragment has no page address to resolve them against, and DOMParser would resolve them against formdeck's own origin.

Sure or not. An <img>, a data:image URL or an address whose path ends in a picture extension is sure: a failure shows "Could not paste the picture from <host>: <reason>". Any other single http(s) link is tried, because many picture addresses have no extension (CDNs, /pic?id=7); if the engine answers 415 the link is not a picture and Paste falls back to formdeck's own clipboard as before, with no toast. A drop says the host sent no picture, since there is nothing else to fall back to.

Engine fetch. httpx with follow_redirects off and at most five hops, each host resolved and checked first. Refused: loopback (the engine's own routes and other local services), link-local (cloud metadata at 169.254.169.254), multicast, reserved, unspecified. Private LAN addresses are allowed on purpose: intranet pages are a normal place to copy pictures from, and stock.py's stricter check is right for a remote catalogue but wrong here. The answer must be 200 with image/* (no octet-stream, unlike stock.py) and the bytes must sniff as an image. Cap 64 MB, on Content-Length and while streaming; the background-removal cap is 256 MB, but no slide picture from a web page needs more than 64. The route is a POST, so the window key guard applies. httpx honours HTTP(S)_PROXY and NO_PROXY from the environment, as the stock and add-in fetches do. data: URLs never reach the engine: fetch(dataUrl) in the window gives the blob, which is uploaded like a pasted file.

Paths. The Paste hotkey (keydown runs the Paste command and cancels the native event) reads navigator.clipboard.read() through clipboardSource when formdeck's clip may be stale, as before. A native paste event (Firefox, menu-driven paste, WebView2 when a page leaves the key alone) goes through the window listener to pasteTransfer. The window listener and the drop both skip text boxes. Placement is placeMedia's, the same as Insert Picture: at most 60% of the slide, centred or at the drop point, one undo step.

Desktop shell (read, not run). Paste hotkey: navigator.clipboard.read() is called inside the key press. WebView2 (Windows) supports it; WKWebView (macOS) supports it and may show its own Paste confirmation for content from another app; WebKitGTK has it only in newer versions, and where it is missing or refused Paste falls back to formdeck's clipboard. The native macOS menu's Paste item runs the command from IPC, outside any gesture, so a read there is likely refused. Drop: Tauri's own drag-drop handling is on (no dragDropEnabled false in tauri.conf.json, and app.ts listens to onDragDropEvent), so external drops never reach the page as HTML5 drops, and Tauri reports file paths only. A picture dragged from a browser into the desktop window therefore does nothing today. Fixing that needs a shell change: turn Tauri's handler off and take files through HTML5 drops, which loses real paths, or read URLs in the Rust drop handler. It was left for the lead.

Changed lines:

```ts
root.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); setHidden(drop, false); } });
const r = ed.stage.root.getBoundingClientRect();
const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
const at = inside ? { x: (e.clientX - r.left - ed.stage.ox) / ed.stage.k, y: (e.clientY - r.top - ed.stage.oy) / ed.stage.k } : undefined;
await ed.insertFiles(media, at);
const file = await systemPicture();
if (!file) { this.pasteHeld(); return; }
export async function systemPicture(): Promise<File | null> {
```

## panel-reorder, round 2 · 0.49.0 · the right panel's groups resize in height (ui/panel-sizes.ts new, ui/panel-dock.ts, styles/shell.css, styles/panels.css, styles/responsive.css, i18n part 58)

Owner, after the reorder: "we need to add a way to resize the section height like you can the width of the side-panel". FormVis has it (ui/dock.ts `splitters`, `sizeGroups`; styles/panels.css `.cv-dock-split`): a 6 px splitter between each pair of shown groups with -3 px margins so it takes no height, a drag sizing one group in px, a double-click forgetting that height. Taken from it: the zero-height hit area across the boundary, one handle per pair of shown groups, double-click to go back. Changed for FormDeck: FormVis stores px heights and lets Layers take the rest; FormDeck has no group that is always there to take the rest (Format can be minimised, moved or emptied), so heights are fractions of the column applied as flex-grow over a 0 basis. A window resize then keeps the proportions with no script, and the 1280 by 800 overlay sheet, which has its own height, works the same.

The handle is a child of the upper group (`.fd-group-split`, absolute, `bottom: -3px`, 6 px), so no node is inserted between groups and nothing reflows when handles appear: the groups' first paint is the same as before this change. Its look is `.fd-row-resizer`'s, the side panel splitters' horizontal sibling: a 1 px `--line-0` line (laid exactly on the group's own bottom border pixel, so nothing new is drawn at rest), `row-resize`, accent and scaleY(2) on hover, drag and focus. It does not take the `.fd-row-resizer` class itself, because `.fd-app.is-notes-hidden .fd-row-resizer` and `.is-narrow .fd-row-resizer` hide that one with the notes pane.

Sized mode: the column has `is-sized` once anything is stored; every open group is `flex: var(--fd-grow) 1 0px; min-height: 84px` (header 40 plus one row), minimised groups keep their header height, and the Format holder's `min-height: max(240px, 50%)` rule is limited to `.fd-props-col:not(.is-sized)`, so the default keeps it and a drag overrides it. The first resize measures the open groups and stores their heights as fractions, so the switch into sized mode moves nothing. A drag changes only the two groups' --fd-grow with their sum fixed, so the groups above and below stay put (measured: a third group's top constant within 0.07 px over a 20-step drag at 4x CPU, no layout-shift entry outside the pair). --fd-grow is the fraction times 100: a first build used the raw fraction, and with Review minimised Format kept only 0.53 of the free height, because flex-grow values summing under 1 hand out only that part of the free space; times 100 the sum is always over 1. A fraction-less group (new in a later release) takes the mean; a tab pulled out into a new group takes half its source's share.

Keys on the focused handle: ArrowUp and ArrowDown 16 px, with Shift 64 px, Home puts the upper group at its minimum and End the lower one; stopPropagation keeps the window's arrow keys (slide stepping, nudging) out of it. aria-valuenow is the upper group's percentage of the pair (valuemin 0, valuemax 100). Double-click restores the pair's default split: the column's `is-sized` is lifted for one synchronous read of the two heights and put back in the same task, so no frame shows the default layout, and the pair's total share is split in the default ratio.

Stored in `formdeck.panelHeights` (formdeck.* keys are mirrored to the person's engine settings by io/ui-settings.ts and back into localStorage before startApp); PanelDock builds PanelSizes after the saved order is applied, in the same task, before the first await. Reset Panel Layout forgets the key and lifts `is-sized`. A MutationObserver on the column (children) and on each group (class, hidden) re-syncs the handles: a handle shows only between two shown, open groups, so a minimised group has none above or below it; it does not run during a drag.

Verified (scratch Playwright, production build, private engine on 5673 with its own data folder): role separator, aria-orientation horizontal, tabindex 0, cursor row-resize; drag 150 px up moves height from Format to Review only (483/185 to 332.5/335.5), is-dragging during the drag; ArrowDown +16, Shift+ArrowDown +64, ArrowUp -16, Home Format 84.8, End Review 84.8, aria-valuenow following; double-click back to 482.5/185.5 against the default 483/185; a custom size kept through a reload at 4x CPU with 0 layout-shift entries, in dark and light at 1440 by 900 and 1280 by 800 (the sheet keeps the proportion, 301/267, and its handle takes keys); window 900 to 700 px high keeps the ratio (0.53 and 0.53); Review minimised: no handles, Format 627 px, opened again back to 354/314; reorder keeps each group's height; Design pulled into a new group shares Format's share (0.265 each); Reset Panel Layout lifts is-sized and removes the key. Reduced motion at 4x CPU: still 0 shift entries. German: the handle's aria-label and tooltip translate (part 58). Not verified: the Tauri webviews, touch drags.

## shell-fix (0.49.0). The top bar ends agent then gear, Preferences gets Agents, Show the agent dock, and Esc closes the right-click menus (app.ts title tools, syncChrome, view-terminal and agent-chat; ui/icons.ts agentDock, prefsGear; styles/shell.css .fd-tt-end; ui/dialogs-file.ts PreferencesDialog; ui/home.ts Preferences item and card menu Esc; ui/menu.ts PopupMenu; ui/ribbon.ts ActionMenu opener; i18n part 57)

Verify's V2 and V5 (Form shell standard lines 1 and 3).

Top bar. FormPortal ends its top bar with the agent button and then the gear (`fp75/frontend/index.html` lines 38 and 59); FormCite 0.15.2 did the same. formdeck had the gear between Redo and the separator, then `<button class="fd-tt-btn" type="button" data-cmd="view-terminal" title="Terminal and Claude Code">${icon('terminal', 16)}</button>` among the middle tools, and Export and Present at the far right. Now `.fd-title-tools` ends with a new `.fd-tt-end` group after Present: `button.fd-tt-btn.icon-btn.fd-tt-agent[data-cmd="view-terminal"][data-dock-toggle][aria-pressed]`, then `button.fd-tt-btn.icon-btn.fd-tt-prefs[data-cmd="preferences"][data-prefs-open][aria-haspopup="dialog"][aria-expanded]`. Both stay `data-cmd` buttons, so the existing click delegation, `syncChrome`'s disabled and `is-on` handling and `html.is-guest [data-cmd="view-terminal"]` keep working with no new listener. The old gear line (`data-cmd="preferences" title="Settings"`) and the terminal button are removed; Chat, Agents and Comment keep their places. Present stays the primary action just left of the pair, as line 1 allows.

Icons. formdeck's `settings` path is FormPortal's gear path, but its `<svg>` is `fill="currentColor"` with no stroke attributes, and its `agent` robot is a different drawing. `agentDock` and `prefsGear` are FormPortal's two SVGs with the same body, viewBox, stroke 1.7, caps and joins, minus `class="ic"` (FormPortal's own size class) and `aria-hidden` (formdeck's `icon()` span already carries it).

Size and spacing. FormPortal's `.top .icon-btn` is 30 by 30, 1 px edge, 7 px radius, raised surface, secondary ink, 16 px icon, 6 px gap. `.fd-tt-btn` already has the edge, radius, surface and ink, at `--ctl-md` (28 px standard). `.fd-tt-end > .icon-btn` sets 30 by 30 and `.fd-tt-end` a 6 px gap; the titlebar is 44 px (38 compact), so nothing grows. Hover keeps `.fd-tt-btn:hover` like its neighbours (FormCite dropped hover to match FormPortal's measured look; formdeck keeps one hover across the bar; one rule if the owner wants otherwise). `.fd-app.is-view-only .fd-tt-end { display: none; }` keeps the view-only bar as it was (`.fd-title-tools > .fd-tt-btn` hid the old gear there). Width: two 28 px buttons and two 8 px gaps (72) became the 66 px group and one 8 px gap (74), so the title field and the middle tools keep their space; at 1280 the 1280 px rule still hides Undo, Redo and the separator first.

Pressed state. `syncChrome` already sets `is-on` from `cmd.checked`; it now also sets `aria-pressed` to the same value on any bar button that carries the attribute, written only when it differs. `view-terminal.checked` is `dockOpen`. `agent-chat` gains `checked: () => dock?.isShowing('chat') === true`, so the Chat button (and its View item's check) is pressed while the dock is open on Chat: it opens the dock on Chat and does not close it, so pressed-for-any-open-dock would say the wrong thing about that button. The dock's own `onChange` and `onTab` already call `syncChrome`, so the button, Ctrl+` (the dock's own key), View and Preferences all update it. The dock's open state is the shared dock module's `formdeck.dock` key, which `index.html` already applies to `html[data-ft-dock]` before first paint.

View menu. `view-terminal` is labelled `Agent Dock` (was `Terminal`), with the `agentDock` icon; the id and `Mod+`` stay, so key maps, the palette, automation and `command-meta` are unchanged. New Terminal, Claude Code and Chat with Claude stay as they were.

Preferences. The other Form apps put the switch in an Agents section: FormCite `Agents`, group `Dock`, "Show the agent dock" with the hint "Also the agent button at the top right, View, Agent Dock, or Cmd/Ctrl+J"; FormLedger the same. PREF_ORDER gains `Agents` after Plugins (icon `agentDock`), body `grp('Dock', check('data-cmdtoggle="view-terminal"', 'Show the agent dock') + nt(...))`. It reuses the dialog's existing `data-cmdtoggle` mechanism: `syncTools` shows the row only when the command exists (hidden for guests, where there is no dock), checks it from `cmd.checked`, and a change runs the command, so there is no second copy of the dock state. The hint uses `formatKeys('Mod+`')`, so it reads Ctrl+` or the Mac form. Plugins keeps Outside Agents, Layout Ideas and the program paths: moving them would change a section people already know, and the standard asks only for the switch.

Gear aria-expanded. `PreferencesDialog.show` sets `aria-expanded="true"` on every `[data-prefs-open]` and `onClose` (unused by this dialog before) sets it back, written only when it differs. Home's sidebar Preferences item gets the same three attributes (FormLedger did the same for its Home button), so it follows too.

i18n. Part 57: Agent Dock, Agent dock, Show the agent dock, Dock, and the hint as a `{0}` pattern for the key; every language uses its existing words for View and Agents.

V5, Esc. `PopupMenu` had no key handling at all; Esc reached the window handler, which cleared the selection and left the menu open. A standalone `PopupMenu` (every right-click menu: slide thumbnails, master thumbnails, the sorter, the stage, elements, deck tabs, the ribbon and Quick Access Toolbar, the panel dock, rulers, tables, edit points, and the Present options) now adds one capture `keydown` listener on window in its constructor. When open, Esc closes an open submenu first, otherwise the menu, then gives focus back to the element that had it when the menu opened (`openAt` records `document.activeElement` when the panel was hidden, skipping body and the menu itself); `preventDefault` and `stopImmediatePropagation` keep the same Esc from also reaching the window handler that clears the selection. For a thumbnail that element is the slide list (`.fd-strip-list`, the listbox whose selected option is the thumbnail; thumbnails are options, not focus stops), so arrows go on from that slide. Bar menus (`MenuBar`) are not standalone and are unchanged.

Two right-click menus are not `PopupMenu`s, and checking them found both short:
- Home's deck-card menu (ui/home.ts) moves focus to its first row, and the panel lives in `#overlay-root`, outside Home's root, so the Esc branch in Home's root `keydown` (`if (!this.menu.hidden) { this.consumed.add(e); this.closeMenu(); return; }`) never saw the key: Esc left the menu open. The menu now has its own `keydown` for Esc: it closes the menu, marks the event consumed and stops it (so Home's document handler does not also take Esc as Back to decks), and gives focus back to what had it before `openMenu` focused the first row (the card). `menuBack` is recorded there.
- The ribbon's and Quick Access Toolbar's right-click menu (`ActionMenu` in ui/ribbon.ts) already closed on Esc with `close(true)`, but `contextMenu` opens it with no opener, so focus fell to the body. `open` now takes the focused element as the opener when none is passed (not the body, not its own rows). The QAT's More button still passes itself.

SF-1 (verify-b), dock-default.ts. Turning on Preferences, Agents, Show the agent dock opened the dock, and when its open animation settled the shared dock called its own `focus()`, which focused the Claude Code terminal (`xterm-helper-textarea`) behind the modal: Esc then went to the terminal and the dialog's focus trap was lost. dock/ is the family's shared module and stays unedited, and its focus paths (`settled`, `select`, a new tab, `restart`) call `term.focus()` directly in places, so overriding one method would not cover them. `FormdeckDock.mount` adds one `focusin` listener on the dock root: while `anyDialogOpen()`, focus goes back to `relatedTarget` when it came from outside the dock (the switch), else to the open `.fd-dialog`. With no dialog open it returns at once, so the dock behaves as before.

## auto-advance (0.49.0). An Auto-advance toggle, off by default, in the Slide Show tab, the show's controls bar and the presenter toolbar (present/auto-advance.ts, styles/auto-advance.css new; present/show.ts hooks; editor/toolbar.ts Start Slide Show group and two slots; present/show-commands.ts; ui/icons.ts autoAdvance; i18n part 59)

The owner asked for "a button for auto-advancing which is off by default". formdeck already advanced by itself only through per-slide timings: Transitions, Advance Slide, After (`transition.advanceAfter`), filled by hand or by Rehearse Timings, used when Set Up Show's "use timings" is on (`useTimings !== false`) or in kiosk mode, paused by S. Nothing advanced a slide with no timing. Auto-advance is a personal switch on top of that, not a deck setting: it lives in localStorage (`formdeck.autoAdvance` "1"/"0", `formdeck.autoAdvanceSeconds` 1 to 600, default 5) like Use Presenter View and Follow agent, so it never changes the file, the .pptx, or another person's show.

One rule for "when off, exactly as today". `armAuto` was:

    if (t === undefined || t === null || t < 0 || this.autoPaused || this.atEnd || this.audienceMode || this.rehearsal || this.rec || this.busy || this.closed) return;
    if (this.set.useTimings === false && !this.set.kiosk) return;
    ...
    this.autoTimer = window.setTimeout(() => { this.autoTimer = 0; this.next(); }, Math.max(0, (t - spent) / left) * 1000);

It now computes `timed` (a number, at least 0, and timings in use or kiosk) and returns on `!timed && !this.aa.on` plus the same flags, then computes the same wait. With Auto-advance off the two returns and the wait are the old ones, term for term, and the old `setTimeout` runs. With it on, a timed slide keeps its own wait (the same share of what is left per remaining step, so "the slide's timing wins"), an untimed step waits the interval, and the wait goes to the controller instead of a bare timeout. `clearAuto` also stops the controller, so every place that already reset the timing timer (go, advanceStep, prev, S, rehearsal, the end screen) resets or stops Auto-advance with no new call sites. Rehearsal, recording and the audience window stay excluded, as for timings.

Pauses. Hooking each pen, laser, menu, dialog and media event into show.ts would have spread lines across a file present-sharp is editing. The controller instead takes two checks from the show, `blocked()` (mode not pointer, so pen, eraser and laser; zoom pick or zoomed; an open pop menu; help; the All slides list; the slide picker grid) and `playing()` (the current slide's video, or its audio from the show's own map without creating one, playing and not ended), and polls them every 250 ms while a step is armed, plus once when the timer fires. A block holds the timer and keeps the time left; when it clears, the timer runs on from there. A video started by a click mid-step holds it, and its end lets the step finish. A looping video holds until it is paused; that is what "pause while it plays" means. With Auto-advance on, the same holds apply to a timed slide too, so a pen stroke never gets cut off by a timing; with it off they do not, as before.

End and loop. `next()` at the last step already shows the end screen and `setEnd(true)` clears the timer; `nav()` already wraps when Set Up Show loops (or kiosk), so Auto-advance follows the deck's own loop setting with no code of its own.

The key. The show keymap (`KEYS` and the Ctrl/Alt branch) uses N, P, B, W, H, G, L, E, S, F, J, digits, punctuation and Ctrl+P/I/E/L/M/S/H/A; plain A was free (Ctrl+A is handled in the modifier branch before `KEYS` and is unchanged). Kiosk keeps blocking it, as kiosk blocks every non-exit key. The editor gets no shortcut: the toggle is in the ribbon and in Find a Command.

Space and flash. The bar and the presenter toolbar each get one `.fd-show-aa` unit before More: the toggle and a 28 px (36 px in presenter view) by 4 px track that is always in the layout and only switches `visibility`; the fill shrinks by a Web Animations `scaleX` that pauses and resumes in place, so a running meter moves no box. The unit is inserted once at construction, before the show is mounted, and hidden in the audience window. The pressed state copies Follow agent's `.is-on` colours (accent wash, accent line as an inset shadow so no border changes size, accent colour) in both themes; the ribbon's own `is-on` mixes the colour toward the text in light mode, so `.fd-aa-rb.is-on` restates the accent colour there. The ribbon unit is two slots in one stacked unit of the Start Slide Show group, so the group collapses whole.

Verified (Playwright, Chromium from /tmp/rp-pw, a production build in /tmp/aa-dist on a private engine at 127.0.0.1:5687 with its own data folder, 4x CPU throttling, dark and light at 1440 by 900 and 1280 by 800, all four runs, 21 checks each, all passing; the Mill Street Roastery demo with a 20 s test clip added to slide 2 by the agent tools and a 1.5 s timing set on slide 3 through Transitions, After): off by default (ribbon not pressed, no key stored, seconds 5); ribbon toggle on and off in the accent colour with the group and button rects unchanged and no layout-shift entries; the seconds field clamps 999 to 600 and 0 to 1; with it off nothing moves in 7 s and the meter is hidden; A turns it on and slide 2 follows 5.1 to 5.5 s later; the bar's rects are the same with the meter on and off; a playing video holds the step for 7 s, and the step finishes 3.9 to 4.3 s after the clip ends; slide 3's 1.5 s timing moves on after 1.5 to 2.1 s, not 5; after a manual Right 2.5 s into a slide the next automatic step comes 5.1 to 5.5 s after the key; the pen, the laser, help and the slide picker each hold it for 6 s and it goes on after; the bar button turns it off and nothing moves for 7 s; it stops on the end screen and the show stays open; no layout shift without input during the show; the ribbon shows the remembered state after the show; Presenter View shows the toggle pressed with the meter running and moves on, its toolbar button turns it off, and the toolbar's rects do not change. Also: Find a Command lists Auto-advance under Slide Show and runs it; the show's help lists A; German translates the toggle, both tooltips, the label, the meter and the notice. Not verified: the Tauri webviews (presenter window on a real second display), audio-only slides (same code path as video, through the show's audio map), a deck with Set Up Show loop on, touch.

## poster-frame (0.49.0). A video's poster frame shows in the editor, the show and every thumbnail until it plays (render/slide.ts mediaBlock, elementHtml underlay, patchMedia; render/video-still.ts; styles/slides.css .fd-video rule; present/media-play.ts finish, preparePlayback)

The owner: "poster frame is not actually showing up in preview thumbnail or the slide or in presentation mode either". Reproduced in a production build with a real MP4 (one second each of red, green and blue): Poster Frame, Current Frame at 1.5 s stored a green JPEG in `poster`, Poster Frame, Picture stored a yellow PNG, and the agent's `edit_elements {poster}` stored a magenta PNG, every time in the model and in media. The filmstrip, the sorter and Presenter View's next slide (the 'thumb' mode) did draw the poster in Chromium; the editor, Slide Show and Presenter View's current slide (the 'edit' and 'show' modes) never did. Both those modes drew the element's underlay and the video's poster attribute from the engine's start still, and never looked at `poster`:

    const still = stage ? stillUrl(el.src, t0) : el.poster ? mediaUrl(el.poster) : '';

    const still = el.type === 'media' && el.kind === 'video' && (ctx.mode === 'edit' || ctx.mode === 'show') ? `background:url('${stillUrl(el.src, el.start ?? 0)}') center / contain no-repeat;` : '';

and once the video had loaded, `settle` sought it to `start` and marked it `is-frame`, so the video itself showed its first frame over everything. A `poster` attribute alone could not fix that: seeking clears the element's show-poster flag in every engine, and the show needs the clip parked at `start` to play at once.

The fix uses the underlay the editor already has. When the element has a poster and the mode is not print, the underlay is the poster (`background:url(poster) center / contain`, the same fit as the video's `object-fit: contain`), the video gets the `poster` attribute and the class `is-poster`, and the rule `.fd-video.is-poster:not(.is-played) { opacity: 0 }` keeps the video invisible over its poster until it really plays. The document's `playing` listener adds `is-played` next to `is-frame`. Only opacity changes; the video keeps its box, so nothing moves. Thumbnails get the same underlay and class, so they no longer depend on each webview's handling of `poster` on a paused `<video>` (only Chromium was checked) and never show the black video background while the poster loads.

When it shows again. Rewind after Playing: `finish` seeks to `start` and now also drops `is-played`, so the poster is back once the clip ends; without rewind the last frame stays, as PowerPoint does. `preparePlayback`'s reset of a paused clip drops it too, so a slide shown again in the show opens on its poster. The editor builds a new SlideView per slide, so leaving a slide after a preview brings the poster back there too. `patchMedia` keeps `is-played` across a patch only while the poster attribute is unchanged, so choosing a new poster after a preview shows the new one at once.

Keeping the person's poster. `store()` wrote every freshly captured start still into the poster attribute of every matching video; it now skips `is-poster` videos.

No flash. `prepareStills` (deck open, show start) also holds a decoded Image of each poster. Under 4x CPU a CDP screencast of going to the slide shows the previous slide, then the poster, with no frame between, in both themes and sizes; opening the show shows the same single black curtain frame as the build before this change, then the poster. No layout-shift entries without input.

Without a poster. Behaviour is unchanged in the editor, show and thumbnails (first frame at `start`, as before). Print mode, which the PNG, PDF, copy-as-picture and Home preview rasteriser uses, now sets the start still as the video's `poster` when there is no poster, so exports draw the first frame instead of a grey play icon. That was cheap because the window already captures and caches that still in the engine for every video when a deck opens; when no still exists yet the rasteriser falls back to the icon as before. Print mode never gets `is-poster` or an underlay, because `videoNode` in raster.ts reads only `v.poster` and does not draw element backgrounds.

Verified (Playwright, Chromium from /tmp/rp-pw, my build in /tmp/pf-dist, my engine on 127.0.0.1:5655 with data in /tmp/pf-data, 4x CPU, dark 1440 by 900 and light 1280 by 800): insert (second-frame poster), Current Frame, Picture and the agent route each show in the filmstrip and the editor; undo returns the previous poster; after reload the editor, filmstrip and sorter show it; Slide Show shows it before play, the video while playing, the last frame after the end without rewind and the poster again with rewind; Presenter View shows it as the current and as the next slide; PNG and PDF exports of slide 2 show it; Reset Poster Frame returns to the first frame and its undo to the poster; with no poster the PNG export shows the first frame (the earlier build drew the grey icon). Captures in /home/claude/work/captures/formdeck/0.49.0/poster-frame/. Not verified: the Tauri webviews (WebKitGTK, WKWebView, WebView2), the video export and GIF paths (they play the clip), ODP.

## present-sharp (0.49.0). Slide Show lays the slide out at screen size (render/slide.ts SlideView setScale, fit, lineBoxes, sameLines)

The bug, confirmed in the code: `setScale` gave every view, the show's included, `transform: scale(k)` on `.fd-slide-inner` over a slide laid out at design size (720x405 or 960x540), and `Show.playStep` runs `node.animate(fx.frames, ...)` on the element itself, cancelling it in `a.finished.then` when it ends. An accelerated opacity or transform animation gets its own compositing layer. WebKit also composites any transformed ancestor that has a composited descendant. On macOS, Core Animation rasterises a layer at device scale times page scale over its own bounds and then applies the layer transform, so during the animation the picture (and the slide under the scaled inner) is drawn at design size and stretched 2.67x. When the animation is cancelled the layer goes away and the paint is sharp again. No CSS hint makes a Core Animation layer under a scale(k) layer rasterise at k, so the narrower fix ("rasterise animated layers at the final scale") has no mechanism there. The only ways out are no scale transform above the layer, or no layer.

What shipped: the structural fix. Show views (mode `show`, created only by `Show.view`, which covers Slide Show, Presenter View's current slide, Rehearse, Record and Morph) get CSS `zoom: k` on `.fd-slide-inner` instead of the transform, so layout happens at screen size and every layer is screen-sized. Removed from setScale:

    const inner = `scale(${k})`;

Edit, thumb and print views keep the transform: the editor stage hit-tests and overlays in design units, and thumbnails, Presenter View's next-slide preview, the grid and the exports are static. The editor's animation preview plays on the editing stage, so it is not on this path and keeps the transform.

Why zoom and not render units: zoom is one style property, and offsetLeft/offsetWidth stay in design units in Chromium, Firefox and WebKit. That keeps `boxOf` and the effect frames, Morph's design-px `translate`, and the video-export path unchanged, and px lengths inside keyframes are zoomed by both engines (fly-in mid-frame rects match the transform build within 0.01 px). Rewriting every element's geometry in screen units would change the whole renderer and give the same font-size behaviour.

Measurement stays at design scale. `fit` used to run fitText and drawTextFx at whatever scale the view had:

    for (const tx of Array.from(node.querySelectorAll<HTMLElement>('.fd-tx'))) {

Now, when a zoomed node holds paragraphs, an autofit box or text effects, `fit` drops the inner's zoom, fits and draws at zoom 1 (the same layout the transform path measured, so autofit `--k` and the Text Art glyph boxes are identical to the editor and exports), takes the paragraphs' line boxes, puts the zoom back and takes them again. This avoids the older WebKit rule that divides getBoundingClientRect by the element's zoom. All of it happens in one task, so no frame is painted in between: no flash and no layout-shift entry.

Reflow guard: `lineBoxes` reads each `.fd-p`'s range client rects (left and width, normalised to design px by the inner's own measured width, so either zoom convention of getBoundingClientRect gives the same numbers), and `sameLines` compares them with a 1 px tolerance. If any line differs, the view sets `zoomOff` and goes back to the transform for good. A slide whose text would reflow under zoom therefore never shows that reflow; it keeps 0.47.0's rendering, and that slide keeps 0.47.0's blur. Cost: two layouts per fitted text node, paid when the show warms the next slide.

Known residual difference at rest: line boxes and element boxes stay put, but glyphs can sit up to about 1 CSS px higher or lower at 1920x1080 (1.5 px at 2560x1440), because both engines round font ascent and descent to whole pixels at the font's used size, which is now the screen size. Line-box tops moved by at most 1.0 design pt, mean 0.115, over 266 lines in three templates (Chromium). The offset is constant per box and does not grow down a paragraph, since line-height is unitless 1.2. Pictures are drawn at device size instead of being stretched, so they are sharper at rest too. If the owner wants glyph-for-glyph identity with 0.47.0 at rest, reverting is the one `zoom` line in setScale, and the bug comes back.

Verified (Playwright, /tmp/rp-pw, Chromium 1254 headless and WebKit 26.6 headless, deviceScaleFactor 2, 1920x1080 and 2560x1440, my engines on 5684-5686 and 5681-5683, builds from git archive: origin/main (0.47.0), HEAD, and HEAD plus this file):
- Line breaks identical, HEAD against after, in all 338 paragraphs in each of the four combinations: the probe deck plus a 7-slide corpus in 8 templates (aurora, meridian, consulting, linen, terminal, sketchbook, collage, boardroom).
- Element rects within 0.014 CSS px at rest and mid-animation; autofit `--k` identical (0.3 on an overfull box).
- Merriweather (variable, opsz axis) gives the same width under zoom.
- The guard tripped on none of 28 corpus slides in either engine, and did trip (back to the transform) on 7 of 7 when getClientRects was forced to disagree.
- The hyperlink shape hit-tests with a pointer cursor and jumps to its slide; transitions, Morph and fly-in run; no page or console errors.
- Sharpness, picture region, normalised Laplacian variance mid-fade (paused at 1000 of 2000 ms) over at rest: Chromium 2560x1440 0.502 before, 1.000 after. The other combinations are about 1.00 both ways, because headless WebKit screenshots repaint flat and Chromium rasterises at screen scale. The picture at rest at 1920: 1.328 before, 2.669 after.
- WebKit GTK headed under Xvfb with GDK_SCALE 2 and x11grab: the Linux port (TextureMapper, not Core Animation) keeps the picture sharp mid-fade in both builds, so the Mac blur does not reproduce on Linux.

Captures in /home/claude/work/captures/formdeck/0.49.0/present-sharp/.

Not verified: WKWebView on macOS, the engine with the bug (needs a Mac), WebView2, Firefox, the Tauri webviews.

PS-1 follow-up (cdaaeb7). verify-c found that Chromium's line tops drift under zoom: 3.1 pt on the last line of a 13 pt body at 1440x900. Cause: each `.fd-p` inherits the UI font as its strut (system font, 12 px, line-height 14.4) while the runs use the deck font, and the line box is their union. Both fonts' ascent and descent round to whole pixels at the used size, which zoom makes the screen size. That gives a constant offset per box in both engines, and in Chromium at k=2 a drift that grows down the box. Pinning the strut by CSS would change the editor and the exports too, so the show corrects instead. `fit` measures each flow's first line at zoom 1 and at zoom k and sets `translate: 0 -d` on the `.fd-tx > .fd-flow` (a px length, so zoomed with the box). `lineBoxes` now also records each line's top, and `sameLines` requires tops within 0.25 pt, so residual drift falls back to the transform. `setScale` re-fits when the zoom value changes, because d depends on k. Removed from setScale:

    if (this.zoomAt !== zoom) { this.zoomAt = zoom; this.inner.style.zoom = zoom; }

Result with verify-c's lines.py: line tops within 0.03 pt of 0.47.0 in Chromium and WebKit at 1440x900 and 1920x1080, line counts and widths identical. Chromium photo mid-fade over rest: 0.537 at 0.47.0, 1.002 now. Corpus at 1920: 26 of 28 slides stay zoomed in Chromium and 18 of 28 in WebKit; the rest fall back with 0.47.0's text and 0.47.0's blur.


## docs (preflight P3, 0.49.0)
- setup/i18n_tool.py NOT_TEXT: added U2-Net and the eight colour scheme names (names, not sentences), the 22 agent-only texts (command descriptions, "Use when" hints, parameter notes and results the person never sees), the six tooltips whose literal shortcut or Esc suffix the runtime strips before lookup, and seven strings that are built from keyed pieces or are not words (CSS and file names). Hand-written with the Edit tool.
- ui/dialogs-file.ts line 1894: 'Mod+<backtick>' written as 'Mod+\x60', the same character, so the scanner no longer pairs quotes across the file.
- Real misses found and keyed: part61 (Hex colour, Custom colour and their tooltips, a few MB, That is not a picture.) and part62 (Save As). `./formdeck i18n check` reports 0 problems.
