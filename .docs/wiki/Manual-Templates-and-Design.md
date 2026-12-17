# Manual: Templates and Design

How a deck looks: templates, layouts, colours, backgrounds, slide size and the Slide Master. Part of the [[User-Manual]].

## Templates

FormDeck ships 67 original templates in 9 categories: Pitch, Business, Minimal, Creative, Tech, Education, Report, Marketing and Event. Each has all 21 layouts (title, section, agenda, content, two content, comparison, picture left, picture right, full picture, gallery, big number, stats, quote, timeline, process, team, chart, table, title only, closing, blank) and a 17-slide sample deck. Because every template has the same layouts, changing template keeps your content.

- **Change Template** (Slide > Change Template, the Design tab, or the toolbar's template button) restyles every slide. Double-click a template to apply it at once. Text, pictures, charts and notes stay; one Undo takes it back. "Add as another slide master and keep the current design" adds it beside the current one instead.
- **Import your own**: in Change Template, Import a .pptx or .potx. Its masters, layouts, colours and fonts become a template under Imported. Opening a .potx with File > Open does the same.
- **File > Save as Template** saves the open deck's design the same way.
- **Default template** for new decks: Preferences > New Decks.
- **Download** a template as .pptx or .potx from its card, or all of them with `./formdeck templates export [dir]`.

## Crafter Ideas

Design > Crafter Ideas (or Slide > Crafter Ideas...) shows the current slide in every layout of its master. Click one to apply it; one Undo brings the slide back. With **Agent layout ideas** on (Preferences > Plugins, off by default), the connected agent suggests the placements instead.

## Layouts

Slide > Layout (grouped by master), the toolbar's layout list or the Slide tab's layout grid apply a layout to the selected slides. Slide > Reset Slide puts placeholders back where the layout has them.

## Backgrounds

- **Design tab, Background**: the top half applies the last colour you used; the lower half opens theme colours, recent colours, an Opacity slider, More colours, Gradient, Picture, Format Background, Apply to all slides and Reset to layout.
- **Format panel with nothing selected**: a Slide background row of ten swatches, More, opacity and Apply to all slides.
- **Slide > Format Background**: solid, two-colour linear or radial gradient, picture (Fill, Fit, Stretch or Tile, with transparency) or pattern, and Hide background graphics.

A translucent background is drawn over white, the same in the editor, the show, PNG, PDF and .pptx.

## Colours and Variants

Design > Colours offers nine schemes (Form, Harbor, Meadow, Kiln, Slate, Orchid, Tide, Citrus, Ink) and Customize colours. Design > Variants offers Light and dark, Accents shifted, Accents shifted twice and Accents reversed. Each is one undo step, and everything that uses theme colours follows. The Design tab of the properties panel also sets the heading and body fonts.

## Slide size

Slide > Slide Size: Widescreen 16:9, Google Slides 16:9, Standard 4:3, 16:10, A4 landscape and portrait, Letter, Square, Story 9:16, or a custom size in inches, centimetres or points. **Scale content** resizes everything; **Keep size** leaves it.

## The Slide Master

View > Slide Master edits the design every slide is built on. The slides panel lists each master with its layouts under it; Close Master View returns to the slides.

- **The master** holds what every layout shares: background, logos and the title and body placeholders. Formatting a placeholder here changes every layout and slide that has not overridden it.
- **A layout** adds its own placeholders and graphics; Hide Background Graphics leaves out the master's.
- **Slide > Insert Placeholder**: content, text, picture, chart, table, title, footer, date or slide number.
- **Insert Layout, Duplicate Layout, Rename, Delete Layout**; drag a layout to reorder it. Only an unused layout can be deleted.
- **Several masters**: Insert Slide Master, Insert Slide Master from Template, Duplicate and Delete Slide Master, and **Preserve Master** to keep one no slide uses.

Presenting, review status, comments, sections and the slide sorter are off while the master is open. Every change is one undo step.

## Related

[[Manual-Editing]] · [[Manual-Home-and-Decks]] · [[Intake-and-Compiler]]
