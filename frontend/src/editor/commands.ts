import type { Color, ShapeElement, SlideElement } from '../engine/model';
import { elPath, slidePath, type Op } from '../engine/ops';
import { chain, fillOf, levelStyle, lineOf } from '../engine/resolve';
import { PRESET_GROUPS } from '../engine/geometry/presets';
import type { Command, Commands } from '../ui/commands';
import { promptName, confirmAction } from '../ui/dialogs';
import { toast } from '../ui/toast';
import type { Editor } from './editor';
import { stepSize } from '../render/fonts';
import { alignOps, bodyPropOps, changeLayoutOps, deleteSlideOps, dirtyOp, distributeOps, groupOps, newShape, newTextBox, paraStyleOps, runStyleOps, ungroupOps, zOrderOps } from './actions';
import { tableColorOps } from './table-edit';
import { isPreviewing, selectedMedia, togglePreview } from './media-preview';
import { collab } from './collab-state';
import { myName } from './mentions';

export interface AppHooks {
  editor(): Editor | null;
  home(): void;
  closeDeck(id: string): void;
  newDeck(): void;
  openFile(): void;
  save(as?: boolean): void;
  exportAs(format: 'pptx' | 'potx' | 'pdf' | 'png' | 'fdec' | 'odp'): void;
  print(): void;
  present(from: 'start' | 'current', presenter?: boolean): void;
  view(v: 'normal' | 'sorter' | 'outline'): void;
  toggle(part: 'notes' | 'strip' | 'props'): void;
  shown(part: 'notes' | 'strip' | 'props'): boolean;
  templates(): void;
  insertTable(): void;
  insertChart(): void;
  editChart(): void;
  slideSize(): void;
  background(): void;
  preferences(): void;
  intake(): void;
  pdfPages(): void;
  help(): void;
  shortcuts(): void;
  versions(): void;
  saveAsTemplate(): void;
  comment(): void;
  altText(): void;
  agents(): void;
  textColor(anchor?: HTMLElement): void;
  fillColor(anchor?: HTMLElement): void;
  lineColor(anchor?: HTMLElement): void;
  highlight(anchor?: HTMLElement): void;
  shapes(anchor?: HTMLElement): void;
  findReplace(): void;
}

const isText = (e: SlideElement): e is ShapeElement => e.type === 'shape';
type ParaOf = NonNullable<ShapeElement['text']>['paras'][number];
const styledRuns = (e: ShapeElement): Array<{ r: ParaOf['runs'][number]; p: ParaOf }> => {
  const all = (e.text?.paras ?? []).flatMap((p) => p.runs.map((r) => ({ r, p })));
  const filled = all.filter(({ r }) => r.t !== '');
  return filled.length ? filled : all;
};

const RESET_EL = ['x', 'y', 'w', 'h', 'rot', 'fill', 'line', 'effects', 'opacity', 'sp3d', 'scene3d', 'adj'] as const;
const RESET_BODY = ['anchor', 'autofit', 'inset', 'wrap', 'cols', 'vert', 'warp'] as const;
const RESET_PARA = ['align', 'lineSpacing', 'spaceBefore', 'spaceAfter', 'bullet'] as const;
const RESET_RUN = ['b', 'i', 'u', 's', 'sz', 'font', 'color', 'hl', 'sup', 'sub', 'caps', 'spc', 'fill', 'ln', 'fx'] as const;

export function resetOps(slideId: string, els: SlideElement[]): Op[] {
  const ops: Op[] = [];
  for (const e of els) {
    const rec = e as unknown as Record<string, unknown>;
    for (const k of RESET_EL) if (rec[k] !== undefined) ops.push({ op: 'set', path: [...elPath(slideId, e.id), k] });
    if (e.type !== 'shape' || !e.text) continue;
    const body = e.text as unknown as Record<string, unknown>;
    for (const k of RESET_BODY) if (body[k] !== undefined) ops.push({ op: 'set', path: [...elPath(slideId, e.id), 'text', k] });
    const paras = e.text.paras.map((p) => {
      const np = { ...p } as Record<string, unknown>;
      for (const k of RESET_PARA) delete np[k];
      np.runs = p.runs.map((r) => { const nr = { ...r } as Record<string, unknown>; for (const k of RESET_RUN) delete nr[k]; return nr; });
      return np;
    });
    if (JSON.stringify(paras) !== JSON.stringify(e.text.paras)) ops.push({ op: 'set', path: [...elPath(slideId, e.id), 'text', 'paras'], value: paras });
  }
  return ops;
}

export function registerCommands(cmds: Commands, h: AppHooks): void {
  const E = (): Editor | null => h.editor();
  const has = (): boolean => !!E();
  const sel = (): SlideElement[] => E()?.selected() ?? [];
  const hasSel = (): boolean => sel().length > 0;
  const textSel = (): ShapeElement[] => sel().filter(isText);
  const editing = (): boolean => !!E()?.stage.editing;
  const apply = (ops: Op[], label: string): void => { if (ops.length) E()?.apply(ops, label); };
  const slide = () => E()?.slide;
  const runStyle = (key: 'b' | 'i' | 'u' | 's', exec: 'bold' | 'italic' | 'underline' | 'strikeThrough', label: string): void => {
    const ed = E();
    const s = slide();
    if (!ed || !s) return;
    if (ed.stage.editing && ed.stage.editFormat(exec)) return;
    const els = textSel();
    const allOn = els.every((e) => styledRuns(e).every(({ r, p }) => !!(r[key] ?? levelStyle(chain(ed.doc.deck, s, e), p.lvl ?? 0)[key as 'b' | 'i'])));
    apply(runStyleOps(ed.doc.deck, s, els, { [key]: allOn ? false : true }), label);
  };
  const scriptToggle = (key: 'sup' | 'sub', label: string): void => {
    const ed = E();
    const s = slide();
    if (!ed || !s) return;
    if (ed.stage.editing && ed.stage.editFormat(key === 'sup' ? 'superscript' : 'subscript')) return;
    const els = textSel();
    const allOn = els.length > 0 && els.every((e) => styledRuns(e).every(({ r }) => !!r[key]));
    apply(runStyleOps(ed.doc.deck, s, els, allOn ? { [key]: undefined } : { [key]: true, [key === 'sup' ? 'sub' : 'sup']: undefined }), label);
  };
  const capsToggle = (mode: 'all' | 'small'): void => {
    const ed = E();
    const s = slide();
    if (!ed || !s) return;
    if (ed.stage.editing) ed.stage.endEdit();
    const els = textSel();
    const allOn = els.length > 0 && els.every((e) => styledRuns(e).every(({ r, p }) => (r.caps ?? levelStyle(chain(ed.doc.deck, s, e), p.lvl ?? 0).caps) === mode));
    apply(runStyleOps(ed.doc.deck, s, els, { caps: allOn ? undefined : mode }), mode === 'all' ? 'All caps' : 'Small caps');
  };
  const caseMode = (all: string): 'lower' | 'upper' | 'title' => (all === all.toLowerCase() ? 'upper' : all === all.toUpperCase() ? 'title' : 'lower');
  const recase = (mode: 'lower' | 'upper' | 'title') => (t: string, prev: string): string => {
    if (mode === 'lower') return t.toLowerCase();
    if (mode === 'upper') return t.toUpperCase();
    let last = prev;
    let out = '';
    for (const ch of t) { out += last === '' || /\s/.test(last) ? ch.toUpperCase() : ch.toLowerCase(); last = ch; }
    return out;
  };
  const changeCase = (): void => {
    const ed = E();
    const s = slide();
    if (!ed || !s) return;
    if (ed.stage.editing && ed.stage.editMapText((all) => recase(caseMode(all)))) return;
    ed.stage.commit();
    const els = textSel().filter((e) => e.text?.paras.length);
    if (!els.length) return;
    const mode = caseMode(els.map((e) => (e.text?.paras ?? []).map((p) => p.runs.map((r) => r.t).join('')).join('\n')).join('\n'));
    const ops: Op[] = els.map((e) => {
      const fn = recase(mode);
      const paras = structuredClone(e.text?.paras ?? []);
      for (const p of paras) { let prev = ''; for (const r of p.runs) { r.t = fn(r.t, prev); prev = r.t.slice(-1) || prev; } }
      return { op: 'set', path: [...elPath(s.id, e.id), 'text', 'paras'], value: paras } as Op;
    });
    apply([...ops, ...dirtyOp(s)], 'Change case');
  };
  const runOn = (key: 'b' | 'i' | 'u' | 's'): boolean => {
    const ed = E();
    const s = slide();
    if (!ed || !s) return false;
    const els = textSel().filter((e) => e.text?.paras.length);
    return els.length > 0 && els.every((e) => styledRuns(e).every(({ r, p }) => !!(r[key] ?? levelStyle(chain(ed.doc.deck, s, e), p.lvl ?? 0)[key as 'b' | 'i'])));
  };
  const paraAlign = (a: 'l' | 'c' | 'r' | 'j'): Command => ({
    id: `text-align-${a}`, label: { l: 'Align Left', c: 'Center', r: 'Align Right', j: 'Justify' }[a], keys: [`Mod+${{ l: 'L', c: 'E', r: 'R', j: 'J' }[a]}`],
    icon: { l: 'alignLeft', c: 'alignCenter', r: 'alignRight', j: 'alignJustify' }[a],
    enabled: () => textSel().length > 0, checked: () => { const t = textSel()[0]; const ed = E(); const s = slide(); if (!t || !ed || !s) return false; const p = t.text?.paras[0]; return (p?.align ?? levelStyle(chain(ed.doc.deck, s, t), 0).align ?? 'l') === a; },
    run: () => { const s = slide(); if (s) { E()?.stage.commit(); apply(paraStyleOps(s, textSel(), { align: a }), 'Align text'); } },
  });
  const sizeStep = (dir: 1 | -1): void => {
    const ed = E();
    const s = slide();
    if (!ed || !s) return;
    if (ed.stage.editing) {
      const node = ed.stage.view?.nodeFor(ed.stage.editing);
      const sel = window.getSelection();
      const at = sel?.anchorNode instanceof Element ? sel.anchorNode : sel?.anchorNode?.parentElement;
      const px = at && node?.contains(at) ? parseFloat(getComputedStyle(at).fontSize) : NaN;
      const k = parseFloat(getComputedStyle(node?.querySelector('.fd-flow') ?? document.body).getPropertyValue('--k')) || 1;
      if (Number.isFinite(px) && ed.stage.editFormat('fontSize', String(stepSize(px / k, dir)))) return;
    }
    ed.stage.commit();
    apply(runStyleOps(ed.doc.deck, s, textSel(), (r, lvl) => ({ sz: stepSize(r.sz ?? lvl.sz ?? 18, dir) })), dir > 0 ? 'Increase font size' : 'Decrease font size');
  };
  const insertShape = (geom: string): void => {
    const ed = E();
    if (!ed) return;
    const d = ed.doc.deck.size;
    const line = geom === 'line' || geom.includes('Connector');
    const w = line ? 200 : 160, hh = line ? 0 : geom === 'rect' || geom === 'roundRect' ? 100 : 140;
    ed.insert(newShape(geom, { x: Math.round(d.w / 2 - w / 2), y: Math.round(d.h / 2 - hh / 2), w, h: line ? 1 : hh }) as SlideElement, 'Insert shape');
  };
  const reviewOn = (): boolean => !!E() && collab.statusVisible;
  const reviewLabel = (text: string): (() => string) => () => (collab.statusVisible ? text : `${text} (review is off)`);
  const setReview = (on: boolean): void => {
    const name = myName();
    const value = { enabled: true, ...(name && name !== 'You' ? { by: name } : {}), at: new Date().toISOString() };
    apply([on ? { op: 'set', path: ['review'], value } : { op: 'set', path: ['review'] }] as Op[], on ? 'Turn on review' : 'Turn off review');
  };
  const reviewStatus = (st: 'review' | 'approved' | 'changes' | 'draft'): void => {
    const ed = E();
    if (!ed) return;
    const ids = ed.slideSel.length ? ed.slideSel : [ed.current];
    apply(ids.map((id) => ({ op: 'set', path: [...slidePath(id), 'review'], value: { status: st, by: 'user', at: new Date().toISOString() } }) as Op), st === 'approved' ? 'Approve slide' : st === 'changes' ? 'Request changes' : 'Mark ready for review');
  };

  const list: Command[] = [
    { id: 'home', label: 'Home', keys: ['Alt+Mod+H'], icon: 'slides', run: () => h.home() },
    { id: 'new-deck', label: 'New Deck', keys: ['Alt+Mod+N'], icon: 'newFile', run: () => h.newDeck() },
    { id: 'open', label: 'Open...', keys: ['Mod+O'], icon: 'load', run: () => h.openFile() },
    { id: 'save', label: 'Save', keys: ['Mod+S'], icon: 'save', enabled: has, run: () => h.save(false) },
    { id: 'save-as', label: 'Save As...', keys: ['Shift+Mod+S'], enabled: has, run: () => h.save(true) },
    { id: 'save-version', label: 'Save Version...', enabled: has, run: () => h.versions() },
    { id: 'save-template', label: 'Save as Template...', enabled: has, run: () => h.saveAsTemplate() },
    { id: 'export-pptx', label: 'Export as PowerPoint (.pptx)', icon: 'filePptx', enabled: has, run: () => h.exportAs('pptx') },
    { id: 'export-potx', label: 'Export as PowerPoint Template (.potx)', enabled: has, run: () => h.exportAs('potx') },
    { id: 'export-odp', label: 'Export as OpenDocument Presentation (.odp)', icon: 'fileOdp', enabled: has, run: () => h.exportAs('odp') },
    { id: 'export-pdf', label: 'Export as PDF', icon: 'filePdf', enabled: has, run: () => h.exportAs('pdf') },
    { id: 'export-png', label: 'Export Slides as Pictures', icon: 'fileImage', enabled: has, run: () => h.exportAs('png') },
    { id: 'export-fdec', label: 'Download formdeck File (.fdec)', icon: 'download', enabled: has, run: () => h.exportAs('fdec') },
    { id: 'export-web', label: 'Publish as Web Page (.html)...', icon: 'link', enabled: has, run: () => { const ed = E(); if (ed) void import('../ui/dialogs-publish').then((m) => m.publishDialog(ed)); } },
    { id: 'print', label: 'Print or Save as PDF...', keys: ['Mod+P'], enabled: has, run: () => h.print() },
    { id: 'undo', label: 'Undo', keys: ['Mod+Z'], icon: 'undo', enabled: () => !!E()?.doc.canUndo, run: () => { const ed = E(); if (!ed) return; ed.stage.endEdit(); ed.live.undo(ed.doc.id); } },
    { id: 'redo', label: 'Redo', keys: ['Shift+Mod+Z', 'Mod+Y'], icon: 'redo', enabled: () => !!E()?.doc.canRedo, run: () => { const ed = E(); if (ed) ed.live.redo(ed.doc.id); } },
    { id: 'undo-agent', label: 'Undo Agent Turn', enabled: () => !!E()?.doc.canUndo, run: () => { const ed = E(); if (ed) ed.live.undo(ed.doc.id, 'turn'); } },
    { id: 'cut', label: 'Cut', keys: ['Mod+X'], enabled: () => has() && !editing(), run: () => E()?.copy(true) },
    { id: 'copy', label: 'Copy', keys: ['Mod+C'], enabled: () => has() && !editing(), run: () => E()?.copy(false) },
    { id: 'copy-slide-picture', label: () => ((E()?.slideSel.length ?? 0) > 1 ? 'Copy Slides as Pictures' : 'Copy Slide as Picture'), keys: ['Alt+Mod+C'], icon: 'copyPicture', enabled: () => has() && E()?.holderKind === 'slide', run: () => E()?.copySlidePicture() },
    { id: 'paste', label: 'Paste', keys: ['Mod+V'], enabled: () => has() && !editing(), run: () => E()?.paste() },
    { id: 'paste-source', label: 'Paste with Source Formatting', enabled: () => has() && !editing() && !!E()?.canPasteSource(), run: () => E()?.pasteSource() },
    { id: 'duplicate', label: 'Duplicate', keys: ['Mod+D'], icon: 'duplicate', enabled: () => has() && !editing(), run: () => { const ed = E(); if (!ed) return; if (ed.selection.length && !ed.slideContext) { ed.copy(false); ed.paste(); } else ed.duplicateSlides(); } },
    { id: 'delete', label: 'Delete', keys: ['Delete', 'Backspace'], icon: 'delete', enabled: () => has() && !editing(), run: () => { const ed = E(); if (!ed) return; if (ed.selection.length && !ed.slideContext) ed.deleteSelection(); else ed.run('delete-slide'); } },
    { id: 'select-all', label: 'Select All', keys: ['Mod+A'], enabled: () => has() && !editing(), run: () => { const ed = E(); const s = ed?.slide; if (ed && s) ed.select(s.elements.filter((e) => !e.locked).map((e) => e.id)); } },
    { id: 'find', label: 'Find and Replace...', keys: ['Mod+F'], icon: 'find', enabled: has, run: () => h.findReplace() },
    { id: 'view-normal', label: 'Normal', icon: 'slide', checked: () => E()?.view === 'normal', enabled: has, run: () => h.view('normal') },
    { id: 'view-sorter', label: 'Slide Sorter', icon: 'sorter', checked: () => E()?.view === 'sorter', enabled: has, run: () => h.view('sorter') },
    { id: 'view-outline', label: 'Outline', icon: 'outline', checked: () => E()?.view === 'outline', enabled: has, run: () => h.view('outline') },
    { id: 'zoom-in', label: 'Zoom In', keys: ['Mod+='], icon: 'zoomIn', enabled: has, run: () => { const st = E()?.stage; if (st) st.setZoom(st.zoomPct / 100 * 1.25); } },
    { id: 'zoom-out', label: 'Zoom Out', keys: ['Mod+-'], icon: 'zoomOut', enabled: has, run: () => { const st = E()?.stage; if (st) st.setZoom(st.zoomPct / 100 / 1.25); } },
    { id: 'zoom-fit', label: 'Fit to Window', keys: ['Mod+0'], icon: 'zoomFit', enabled: has, run: () => E()?.stage.setZoom('fit') },
    { id: 'zoom-100', label: 'Actual Size', keys: ['Alt+Mod+0'], enabled: has, run: () => E()?.stage.setZoom(1) },
    { id: 'toggle-notes', label: 'Speaker Notes', icon: 'notes', checked: () => h.shown('notes'), run: () => h.toggle('notes') },
    { id: 'toggle-strip', label: 'Slides Panel', icon: 'slides', run: () => h.toggle('strip') },
    { id: 'toggle-props', label: 'Properties Panel', icon: 'panelProps', run: () => h.toggle('props') },
    { id: 'new-slide', label: 'New Slide', keys: ['Mod+M'], icon: 'slideAdd', enabled: has, run: () => E()?.addSlide() },
    { id: 'duplicate-slide', label: 'Duplicate Slide', keys: ['Shift+Mod+D'], icon: 'duplicate', enabled: has, run: () => E()?.duplicateSlides() },
    { id: 'delete-slide', label: 'Delete Slide', icon: 'delete', enabled: () => (E()?.doc.deck.slides.length ?? 0) > 0, run: () => { const ed = E(); if (!ed) return; const ids = ed.slideSel.length ? ed.slideSel : [ed.current]; if (ed.doc.deck.slides.every((s) => ids.includes(s.id))) { toast('A deck needs at least one slide.'); return; } apply(deleteSlideOps(ed.doc, ids), ids.length > 1 ? 'Delete slides' : 'Delete slide'); } },
    { id: 'hide-slide', label: 'Hide Slide', icon: 'eyeOff', checked: () => !!slide()?.hidden, enabled: has, run: () => { const ed = E(); if (!ed) return; const ids = ed.slideSel.length ? ed.slideSel : [ed.current]; const hide = !ed.doc.slide(ids[0])?.hidden; apply(ids.map((id) => ({ op: 'set', path: [...slidePath(id), 'hidden'], value: hide }) as Op), hide ? 'Hide slide' : 'Show slide'); } },
    { id: 'reset-slide', label: 'Reset Slide', enabled: has, run: () => { const s = slide(); if (s) apply(resetOps(s.id, s.elements.filter((e) => e.ph)), 'Reset slide'); } },
    { id: 'reset-placeholder', label: 'Reset Placeholder', enabled: () => sel().some((e) => !!e.ph), run: () => { const s = slide(); if (s) apply(resetOps(s.id, sel().filter((e) => e.ph)), 'Reset placeholder'); } },
    { id: 'add-section', label: 'Add Section', enabled: has, run: async () => { const ed = E(); if (!ed) return; const name = await promptName('Add Section', 'Untitled section', 'Add'); if (!name) return; const start = ed.current; const exists = (ed.doc.deck.sections ?? []).find((x) => x.start === start); apply(exists ? [{ op: 'set', path: ['sections', { id: exists.id }, 'name'], value: name }] : [{ op: 'ins', path: ['sections'], value: { id: ed.doc.nextId('sec'), name, start } }], 'Add section'); } },
    { id: 'rename-section', label: 'Rename Section...', enabled: () => { const ed = E(); return !!ed && sectionOf(ed) !== null; }, run: async () => { const ed = E(); if (!ed) return; const sec = sectionOf(ed); if (!sec) return; const name = await promptName('Rename Section', sec.name, 'Rename'); if (name) apply([{ op: 'set', path: ['sections', { id: sec.id }, 'name'], value: name }], 'Rename section'); } },
    { id: 'format-background', label: 'Format Background...', icon: 'background', enabled: has, run: () => h.background() },
    { id: 'slide-size', label: 'Slide Size...', enabled: has, run: () => h.slideSize() },
    { id: 'apply-template', label: 'Change Template...', icon: 'template', enabled: has, run: () => h.templates() },
    { id: 'review-enable', label: 'Turn On Review', icon: 'approve', enabled: () => !!E() && !collab.statusVisible, run: () => void confirmAction('Turn On Review', 'Review is for working on this deck with other people: they can comment and mark slides Ready, Changes or Approved. Turn it on only if you plan to share this deck. Next you can choose how to share it.', 'Turn On').then((ok) => { if (!ok) return; setReview(true); cmds.run('share-network'); }) },
    { id: 'review-disable', label: 'Turn Off Review', icon: 'approve', enabled: reviewOn, run: () => void confirmAction('Turn Off Review', 'Status badges, comments and the review tools will be hidden. Slide statuses and comments are kept in the deck and come back if you turn review on again.', 'Turn Off').then((ok) => { if (ok) setReview(false); }) },
    { id: 'review-toggle', label: () => (collab.statusVisible ? 'Turn Off Review' : 'Turn On Review'), enabled: has, checked: () => collab.statusVisible, run: () => setReview(!collab.statusVisible) },
    { id: 'review-ready', label: reviewLabel('Mark Ready for Review'), icon: 'send', enabled: () => reviewOn() && has(), run: () => reviewStatus('review') },
    { id: 'review-approve', label: reviewLabel('Approve Slide'), icon: 'approve', keys: ['Alt+Mod+A'], enabled: reviewOn, run: () => reviewStatus('approved') },
    { id: 'review-changes', label: reviewLabel('Request Changes'), icon: 'requestChanges', enabled: reviewOn, run: () => reviewStatus('changes') },
    { id: 'review-draft', label: reviewLabel('Back to Draft'), enabled: reviewOn, run: () => reviewStatus('draft') },
    { id: 'check-deck', label: 'Check Deck...', icon: 'success', enabled: has, run: () => { const ed = E(); if (ed) void import('../ui/check-dialog').then((m) => m.checkDeck(ed)); } },
    { id: 'macro-dialog', label: 'Macros...', keys: ['Alt+F8'], icon: 'code', enabled: has, run: () => { const ed = E(); if (ed) void import('../ui/dialogs-macros').then((m) => m.openMacroDialog(ed)); } },
    { id: 'macro-editor', label: 'Macro Editor...', keys: ['Alt+F11'], icon: 'code', enabled: has, run: () => { const ed = E(); if (ed) void import('../ui/dialogs-macros').then((m) => m.openMacroEditor(ed)); } },
    { id: 'spelling', label: 'Spelling...', keys: ['F7'], icon: 'spelling', enabled: has, run: () => { const ed = E(); if (ed) void import('../ui/dialogs-spelling').then((m) => m.openSpelling(ed)); } },
    { id: 'language', label: 'Language...', icon: 'language', enabled: has, run: () => { const ed = E(); if (ed) void import('../ui/dialogs-spelling').then((m) => m.openLanguage(ed)); } },
    { id: 'review-activity', label: 'Activity...', icon: 'history', enabled: () => !!E(), run: () => { const ed = E(); if (ed) void import('../ui/review-dialogs').then((m) => m.activityDialog(ed)); } },
    { id: 'review-compare', label: 'Compare...', icon: 'compare', enabled: has, run: () => { const ed = E(); if (ed) void import('../ui/review-dialogs').then((m) => m.compareDialog(ed)); } },
    { id: 'add-comment', label: reviewLabel('New Comment'), keys: ['Alt+Mod+M'], icon: 'comment', enabled: reviewOn, run: () => h.comment() },
    { id: 'insert-text', label: 'Text Box', icon: 'textBox', enabled: has, run: () => { const ed = E(); if (!ed) return; const d = ed.doc.deck.size; const id = ed.insert(newTextBox({ x: Math.round(d.w / 2 - 160), y: Math.round(d.h / 2 - 30), w: 320, h: 60 }) as SlideElement, 'Insert text box'); if (id) requestAnimationFrame(() => ed.stage.beginEdit(id)); } },
    { id: 'insert-image', label: 'Picture...', icon: 'image', enabled: has, run: () => void E()?.pickImage() },
    { id: 'insert-media', label: 'Video or Audio...', icon: 'video', enabled: has, run: () => void E()?.pickImage() },
    { id: 'media-play', label: () => (isPreviewing(E()) ? 'Pause' : 'Play'), keys: ['Alt+P'], icon: 'play', enabled: () => !!selectedMedia(E()), run: () => togglePreview(E()) },
    { id: 'insert-shapes', label: 'Shapes...', icon: 'shapes', enabled: has, run: () => h.shapes() },
    { id: 'insert-line', label: 'Line', icon: 'line', enabled: has, run: () => insertShape('line') },
    { id: 'insert-arrow', label: 'Arrow', icon: 'arrow', enabled: has, run: () => { const ed = E(); if (!ed) return; const d = ed.doc.deck.size; ed.insert({ ...newShape('straightConnector1', { x: d.w / 2 - 100, y: d.h / 2, w: 200, h: 1 }), line: { color: 'tx1', width: 2, tail: { type: 'triangle' } } } as SlideElement, 'Insert arrow'); } },
    { id: 'insert-table', label: 'Table...', icon: 'table', enabled: has, run: () => h.insertTable() },
    { id: 'insert-chart', label: 'Chart...', icon: 'chart', enabled: has, run: () => h.insertChart() },
    { id: 'insert-pdf-pages', label: 'Slides from PDF Pages...', icon: 'filePdf', enabled: () => E()?.holderKind === 'slide', run: () => h.pdfPages() },
    { id: 'edit-chart', label: 'Edit Chart Data...', icon: 'chartBar', enabled: () => sel().some((e) => e.type === 'chart'), run: () => h.editChart() },
    { id: 'chart-refresh', label: 'Refresh Data', icon: 'chartBar', enabled: () => sel().some((e) => e.type === 'chart' && !!e.chart.link), run: () => { const ed = E(); if (ed) void import('./chart-links').then((m) => m.refreshCharts(ed, sel().map((e) => e.id))); } },
    { id: 'chart-break-link', label: 'Break Link', enabled: () => sel().some((e) => e.type === 'chart' && !!e.chart.link), run: () => { const ed = E(); if (ed) void import('./chart-links').then((m) => { const ops = m.breakLinkOps(ed, sel().map((e) => e.id)); if (ops.length) ed.apply(ops, 'Break chart link'); }); } },
    { id: 'replace-image', label: 'Replace Picture...', icon: 'image', enabled: () => sel().some((e) => e.type === 'image'), run: () => { const ed = E(); const s = slide(); const img = sel().find((e) => e.type === 'image'); if (!ed || !s || !img) return; const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.onchange = async () => { const f = input.files?.[0]; if (!f) return; const { api } = await import('../io/api'); const [m] = await api.upload([f]); apply([{ op: 'set', path: ['media', m.id], value: { name: m.name, mime: m.mime, w: m.w, h: m.h, bytes: m.bytes } }, { op: 'set', path: [...elPath(s.id, img.id), 'src'], value: m.id }, { op: 'set', path: [...elPath(s.id, img.id), 'crop'] }, ...dirtyOp(s)], 'Replace picture'); }; input.click(); } },
    { id: 'alt-text', label: 'Alt Text...', enabled: hasSel, run: () => h.altText() },
    { id: 'bold', label: 'Bold', keys: ['Mod+B'], icon: 'bold', enabled: () => textSel().length > 0 || editing(), checked: () => runOn('b'), run: () => runStyle('b', 'bold', 'Bold') },
    { id: 'italic', label: 'Italic', keys: ['Mod+I'], icon: 'italic', enabled: () => textSel().length > 0 || editing(), checked: () => runOn('i'), run: () => runStyle('i', 'italic', 'Italic') },
    { id: 'underline', label: 'Underline', keys: ['Mod+U'], icon: 'underline', enabled: () => textSel().length > 0 || editing(), checked: () => runOn('u'), run: () => runStyle('u', 'underline', 'Underline') },
    { id: 'strike', label: 'Strikethrough', keys: ['Shift+Mod+X'], icon: 'strike', enabled: () => textSel().length > 0 || editing(), checked: () => runOn('s'), run: () => runStyle('s', 'strikeThrough', 'Strikethrough') },
    { id: 'grow-font', label: 'Increase Font Size', keys: ['Shift+Mod+.'], enabled: () => textSel().length > 0, run: () => sizeStep(1) },
    { id: 'shrink-font', label: 'Decrease Font Size', keys: ['Shift+Mod+,'], enabled: () => textSel().length > 0, run: () => sizeStep(-1) },
    { id: 'change-case', label: 'Change Case', keys: ['Shift+F3'], icon: 'allCaps', enabled: () => textSel().length > 0 || editing(), run: changeCase },
    { id: 'clear-format', label: 'Clear Formatting', keys: ['Mod+\\', 'Mod+Space'], icon: 'clearFormat', enabled: () => textSel().length > 0, run: () => { const s = slide(); const ed = E(); if (ed?.stage.editing && ed.stage.editFormat('removeFormat')) return; if (s && ed) apply(runStyleOps(ed.doc.deck, s, textSel(), { b: undefined, i: undefined, u: undefined, s: undefined, color: undefined, sz: undefined, font: undefined, hl: undefined }), 'Clear formatting'); } },
    { id: 'text-color', label: 'Text Colour...', icon: 'textColor', enabled: () => textSel().length > 0 || editing(), run: () => h.textColor() },
    { id: 'highlight', label: 'Highlight...', icon: 'highlight', enabled: () => textSel().length > 0 || editing(), run: () => h.highlight() },
    { id: 'superscript', label: 'Superscript', keys: ['Shift+Mod+='], icon: 'superscript', enabled: () => textSel().length > 0 || editing(), checked: () => textSel().some((e) => (e.text?.paras ?? []).some((p) => p.runs.some((r) => r.t && r.sup))), run: () => scriptToggle('sup', 'Superscript') },
    { id: 'subscript', label: 'Subscript', keys: ['Shift+Mod+-'], icon: 'subscript', enabled: () => textSel().length > 0 || editing(), checked: () => textSel().some((e) => (e.text?.paras ?? []).some((p) => p.runs.some((r) => r.t && r.sub))), run: () => scriptToggle('sub', 'Subscript') },
    { id: 'all-caps', label: 'All Caps', keys: ['Shift+Mod+A'], icon: 'allCaps', enabled: () => textSel().length > 0, run: () => capsToggle('all') },
    { id: 'small-caps', label: 'Small Caps', icon: 'smallCaps', enabled: () => textSel().length > 0, run: () => capsToggle('small') },
    { id: 'insert-link', label: 'Link...', keys: ['Mod+K'], icon: 'link', enabled: () => editing() || sel().length > 0, run: () => { const ed = E(); if (ed) void import('../ui/link-dialog').then((m) => m.linkDialog(ed)); } },
    { id: 'fill-color', label: 'Fill Colour...', icon: 'fill', enabled: () => textSel().length > 0, run: () => h.fillColor() },
    { id: 'line-color', label: 'Outline Colour...', icon: 'pen', enabled: () => sel().some((e) => e.type === 'shape' || e.type === 'image'), run: () => h.lineColor() },
    paraAlign('l'), paraAlign('c'), paraAlign('r'), paraAlign('j'),
    { id: 'bullets', label: 'Bullets', keys: ['Shift+Mod+8'], icon: 'bulletList', enabled: () => textSel().length > 0, checked: () => bulletKind(E(), 'char'), run: () => { const s = slide(); const on = bulletKind(E(), 'char'); if (s) apply(paraStyleOps(s, textSel(), { bullet: on ? { type: 'none' } : { type: 'char', char: '•' } }), 'Bullets'); } },
    { id: 'numbering', label: 'Numbering', keys: ['Shift+Mod+7'], icon: 'numberList', enabled: () => textSel().length > 0, checked: () => bulletKind(E(), 'auto'), run: () => { const s = slide(); const on = bulletKind(E(), 'auto'); if (s) apply(paraStyleOps(s, textSel(), { bullet: on ? { type: 'none' } : { type: 'auto', scheme: 'arabicPeriod' } }), 'Numbering'); } },
    { id: 'indent', label: 'Increase List Level', icon: 'indent', enabled: () => textSel().length > 0, run: () => { const s = slide(); if (s) apply(paraStyleOps(s, textSel(), (p) => ({ lvl: Math.min(8, (p.lvl ?? 0) + 1) })), 'Increase list level'); } },
    { id: 'outdent', label: 'Decrease List Level', icon: 'outdent', enabled: () => textSel().length > 0, run: () => { const s = slide(); if (s) apply(paraStyleOps(s, textSel(), (p) => ({ lvl: Math.max(0, (p.lvl ?? 0) - 1) || undefined })), 'Decrease list level'); } },
    ...(['t', 'm', 'b'] as const).map((a) => ({ id: `anchor-${a}`, label: { t: 'Align Top', m: 'Align Middle', b: 'Align Bottom' }[a], icon: { t: 'alignTop', m: 'alignMiddle', b: 'alignBottom' }[a], enabled: () => textSel().length > 0, checked: () => textSel()[0]?.text?.anchor === a, run: () => { const s = slide(); if (s) apply(bodyPropOps(s, textSel(), 'anchor', a), 'Vertical alignment'); } }) as Command),
    { id: 'bring-front', label: 'Bring to Front', keys: ['Shift+Mod+]'], icon: 'bringFront', enabled: hasSel, run: () => { const s = slide(); const ed = E(); if (s && ed) apply(zOrderOps(s, ed.selection, 'front'), 'Bring to front'); } },
    { id: 'bring-forward', label: 'Bring Forward', keys: ['Mod+]'], icon: 'bringForward', enabled: hasSel, run: () => { const s = slide(); const ed = E(); if (s && ed) apply(zOrderOps(s, ed.selection, 'forward'), 'Bring forward'); } },
    { id: 'send-backward', label: 'Send Backward', keys: ['Mod+['], icon: 'sendBackward', enabled: hasSel, run: () => { const s = slide(); const ed = E(); if (s && ed) apply(zOrderOps(s, ed.selection, 'backward'), 'Send backward'); } },
    { id: 'send-back', label: 'Send to Back', keys: ['Shift+Mod+['], icon: 'sendBack', enabled: hasSel, run: () => { const s = slide(); const ed = E(); if (s && ed) apply(zOrderOps(s, ed.selection, 'back'), 'Send to back'); } },
    ...(['left', 'center', 'right', 'top', 'middle', 'bottom'] as const).map((a) => ({ id: `align-${a}`, label: `Align ${a[0].toUpperCase()}${a.slice(1)}`, icon: { left: 'alignLeftEdge', center: 'alignHcenterEdge', right: 'alignRightEdge', top: 'alignTopEdge', middle: 'alignVcenterEdge', bottom: 'alignBottomEdge' }[a], enabled: hasSel, run: () => { const s = slide(); const ed = E(); if (s && ed) apply(alignOps(ed.doc.deck, s, ed.selection, a, ed.selection.length === 1), 'Align'); } }) as Command),
    { id: 'distribute-h', label: 'Distribute Horizontally', icon: 'distributeH', enabled: () => sel().length >= 3, run: () => { const s = slide(); const ed = E(); if (s && ed) apply(distributeOps(ed.doc.deck, s, ed.selection, 'h'), 'Distribute'); } },
    { id: 'distribute-v', label: 'Distribute Vertically', icon: 'distributeV', enabled: () => sel().length >= 3, run: () => { const s = slide(); const ed = E(); if (s && ed) apply(distributeOps(ed.doc.deck, s, ed.selection, 'v'), 'Distribute'); } },
    { id: 'group', label: 'Group', keys: ['Mod+G'], icon: 'group', enabled: () => sel().length > 1, run: () => { const s = slide(); const ed = E(); if (!s || !ed) return; const r = groupOps(ed.doc, s, ed.selection); if (r && ed.apply(r.ops, 'Group')) ed.select([r.id]); } },
    { id: 'ungroup', label: 'Ungroup', keys: ['Shift+Mod+G'], icon: 'ungroup', enabled: () => sel().some((e) => e.type === 'group'), run: () => { const s = slide(); const ed = E(); if (!s || !ed) return; const r = ungroupOps(s, ed.selection); if (ed.apply(r.ops, 'Ungroup')) ed.select(r.ids); } },
    { id: 'flip-h', label: 'Flip Horizontal', icon: 'flipH', enabled: hasSel, run: () => { const s = slide(); if (s) apply(sel().map((e) => ({ op: 'set', path: [...elPath(s.id, e.id), 'flipH'], value: !e.flipH }) as Op), 'Flip horizontal'); } },
    { id: 'flip-v', label: 'Flip Vertical', icon: 'flipV', enabled: hasSel, run: () => { const s = slide(); if (s) apply(sel().map((e) => ({ op: 'set', path: [...elPath(s.id, e.id), 'flipV'], value: !e.flipV }) as Op), 'Flip vertical'); } },
    { id: 'rotate-90', label: 'Rotate Right 90°', icon: 'rotate', enabled: hasSel, run: () => { const s = slide(); if (s) apply(sel().map((e) => ({ op: 'set', path: [...elPath(s.id, e.id), 'rot'], value: ((e.rot ?? 0) + 90) % 360 }) as Op), 'Rotate'); } },
    { id: 'lock', label: 'Lock', icon: 'lock', checked: () => !!sel()[0]?.locked, enabled: hasSel, run: () => { const s = slide(); if (!s) return; const lock = !sel()[0]?.locked; apply(sel().map((e) => ({ op: 'set', path: [...elPath(s.id, e.id), 'locked'], value: lock }) as Op), lock ? 'Lock' : 'Unlock'); } },
    { id: 'present-start', label: 'From Beginning', keys: ['F5'], icon: 'present', enabled: has, run: () => h.present('start') },
    { id: 'present-current', label: 'From Current Slide', keys: ['Shift+F5'], icon: 'presentFromHere', enabled: has, run: () => h.present('current') },
    { id: 'presenter-view', label: 'Presenter View', keys: ['Alt+F5'], icon: 'presenter', enabled: has, run: () => h.present('current', true) },
    { id: 'intake', label: 'Start from Your Material...', icon: 'inbox', run: () => h.intake() },
    { id: 'agents', label: 'Agents and MCP...', icon: 'agent', run: () => h.agents() },
    { id: 'preferences', label: 'Preferences...', keys: ['Mod+,'], icon: 'settings', run: () => h.preferences() },
    { id: 'help', label: 'formdeck Help', keys: ['F1'], icon: 'info', run: () => h.help() },
    { id: 'shortcuts', label: 'Keyboard Shortcuts', keys: ['Mod+/'], run: () => h.shortcuts() },
    { id: 'delete-deck', label: 'Delete Deck...', enabled: has, run: async () => { const ed = E(); if (!ed) return; if (await confirmAction('Delete deck', `Move "${ed.doc.deck.title}" to the trash folder in your library?`, 'Delete', true)) { const { api } = await import('../io/api'); await api.remove(ed.doc.id); toast('Moved to the trash folder.'); h.closeDeck(ed.doc.id); } } },
  ];
  for (const g of PRESET_GROUPS) for (const it of g.items) list.push({ id: `shape:${it.geom}`, label: it.label, enabled: has, run: () => insertShape(it.geom) });
  cmds.add(...list);
}

function sectionOf(ed: Editor): { id: string; name: string } | null {
  const deck = ed.doc.deck;
  const idx = deck.slides.findIndex((s) => s.id === ed.current);
  let found: { id: string; name: string } | null = null;
  for (const sec of deck.sections ?? []) {
    const at = deck.slides.findIndex((s) => s.id === sec.start);
    if (at >= 0 && at <= idx && (!found || at >= deck.slides.findIndex((s) => s.id === (deck.sections ?? []).find((x) => x.id === found?.id)?.start))) found = sec;
  }
  return found;
}

function bulletKind(ed: Editor | null, kind: 'char' | 'auto'): boolean {
  const s = ed?.slide;
  if (!ed || !s) return false;
  const t = ed.selected().find((e): e is ShapeElement => e.type === 'shape' && !!e.text?.paras.length);
  if (!t?.text) return false;
  const p = t.text.paras[0];
  const b = p.bullet !== undefined ? p.bullet : levelStyle(chain(ed.doc.deck, s, t), p.lvl ?? 0).bullet;
  return !!b && b.type === kind;
}

export function layoutCommands(cmds: Commands, ed: Editor): void {
  for (const l of ed.doc.deck.layouts) {
    const id = `layout:${l.id}`;
    if (cmds.get(id)) cmds.remove(id);
    cmds.add({
      id, label: l.name, checked: () => ed.slide?.layout === l.id,
      run: () => {
        const ids = ed.slideSel.length ? ed.slideSel : [ed.current];
        ed.apply(ids.flatMap((sid) => { const s = ed.doc.slide(sid); return s ? changeLayoutOps(ed.doc.deck, s, l) : []; }), 'Change layout');
      },
    });
  }
}

export function colorOps(ed: Editor, kind: 'text' | 'fill' | 'line' | 'hl', c: Color | null): Op[] {
  const s = ed.slide;
  if (!s) return [];
  const cells = tableColorOps(ed, kind, c);
  if (cells) return cells;
  const els = ed.selected();
  if (kind === 'text') return runStyleOps(ed.doc.deck, s, els, { color: c ?? undefined });
  if (kind === 'hl') return runStyleOps(ed.doc.deck, s, els, { hl: c ?? undefined });
  if (kind === 'fill') return els.filter((e) => e.type === 'shape').map((e) => ({ op: 'set', path: [...elPath(s.id, e.id), 'fill'], value: c === null ? { type: 'none' } : { type: 'solid', color: c } }) as Op);
  return els.filter((e) => e.type === 'shape' || e.type === 'image').map((e) => {
    const cur = (e as { line?: { width?: number } | null }).line;
    return { op: 'set', path: [...elPath(s.id, e.id), 'line'], value: c === null ? { type: 'none' } : { color: c, width: cur && 'width' in cur && cur.width ? cur.width : 1.5 } } as Op;
  });
}

export function currentColor(ed: Editor, kind: 'text' | 'fill' | 'line' | 'hl'): Color | null {
  const s = ed.slide;
  const el = s ? ed.selected()[0] : undefined;
  if (!s || !el) return null;
  if (kind === 'fill' || kind === 'line') {
    if (el.type !== 'shape' && !(kind === 'line' && el.type === 'image')) return null;
    const c = chain(ed.doc.deck, s, el);
    if (kind === 'fill') { const f = fillOf(c); return f && f.type === 'solid' ? f.color : null; }
    const l = lineOf(c);
    return l && l.type !== 'none' ? l.color ?? null : null;
  }
  if (el.type !== 'shape' || !el.text) return null;
  const run = el.text.paras.flatMap((p) => p.runs).find((r) => r.t && !r.math);
  return (kind === 'text' ? run?.color : run?.hl) ?? null;
}
