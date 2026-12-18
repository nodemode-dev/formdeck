# Renderer and Export

One renderer draws every slide in formdeck: the editor canvas, the thumbnails, the slide show, printing, and the pictures behind PDF, PNG, GIF and video export. It lives in the window (`frontend/src/render/`), because the browser is what lays out text. The engine composes the final files from what the window draws, and writes .pptx and .odp itself from the deck model.

## Layout

| Path | What lives there |
| --- | --- |
| `frontend/src/render/slide.ts` | `SlideView`: a slide as DOM laid out in points (1px = 1pt at scale 1) under one transform; `update(touched)` patches only the named elements |
| `frontend/src/render/text.ts`, `text-fx.ts`, `text-warps.json` | Text as HTML so the browser breaks lines, autofit, Text Art effects and warps |
| `frontend/src/render/chart.ts`, `table.ts`, `math.ts`, `paint.ts` | Charts as SVG, tables, equations, fills and outlines |
| `frontend/src/render/model3d.ts`, `fx3d.ts`, `video-still.ts` | 3D models and 3D effects, poster frames of videos |
| `frontend/src/render/fonts.ts`, `full-fonts/` | Font loading for the bundled `@fontsource` families |
| `frontend/src/render/raster.ts` | `rasterSlide`, `contactSheet` and `toBlob`: a slide drawn offscreen and read back as a display list, then painted on a canvas |
| `frontend/src/render/pdf-struct.ts` | The tag structure for accessible PDF (reading order, headings, lists, tables, figures) |
| `frontend/src/present/video-export.ts` | MP4 or WebM export, one frame per slide with timings and fades |
| `backend/app/routers/exports.py` | `compose` (PDF, handouts, PNG or JPEG pages and the .zip), outline as text or RTF, animated GIF, `export-file` |
| `backend/app/services/pdf_fonts.py`, `pdf_tags.py` | Live embedded text where a font can be embedded, and the PDF/UA tags |
| `backend/app/services/pptx/` | `.pptx` and `.potx` reading (`reader.py` and the `read_*.py` modules) and writing (`writer.py` and the `write_*.py` modules), font embedding (`embed_fonts.py`) |
| `backend/app/services/odp/` | `.odp` and `.otp` reading and writing |

## How it works

Shapes are inline SVG from the Office presets, so all 187 preset shapes are editable geometry. Autofit computes one scale per text box and writes it, so every surface shows the same line breaks.

For raster export, `raster.ts` mounts a `SlideView` offscreen, walks it into a display list (backgrounds, SVG geometry, pictures with crop and filters, text line by line) and paints a canvas. Each text line also becomes a text item. The window sends the pictures and text items to `POST /api/decks/{deck_id}/compose`, which writes the PDF (slide picture full bleed, an invisible searchable text layer or live text, an outline of slide titles, tags) or the picture files, and hands the result back as a download or, for agents, at the path they asked for.

Agent contact sheets (`render_slides`) and measuring for `lint_deck` use the same path through the window bridge, which is why those tools need a window open.

## The contract

1. Every surface draws through `SlideView`; never add a second renderer for one surface, or exports drift from the editor.
2. `update(touched)` must stay incremental: a step that touches one element must not rebuild the slide.
3. Anything new the model can hold needs a reader and a writer in `services/pptx/` (and `services/odp/` where OpenDocument has it), or an entry in the toast that lists what was not kept.
4. Raster export must produce text items for every visible text line, or the PDF loses its searchable layer.

## Gotchas

- PDF, PNG, GIF and video export need the window, because the engine cannot lay out text. The headless `build-deck` writes .pptx, .potx and .fdec.
- Fonts that cannot be embedded fall back to a picture with an invisible text layer on that page, so a strict PDF/UA checker may still report issues. `./formdeck pdf-check FILE.pdf` runs veraPDF.
- Video export uses the browser's encoder: `videoFormat()` picks MP4 or WebM by what the web view supports.

## Related

[[Manual-Import-Export-and-Print]] · [[Engine-and-Live-Channel]] · [[Manual-Presenting]]
