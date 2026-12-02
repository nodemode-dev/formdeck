import type { ImageElement } from '../engine/model';
import { elPath, type Op } from '../engine/ops';
import { BgrError, ensureModel, bgrModel, type CutMedia } from '../ui/bgr-model';
import type { Command, Commands } from '../ui/commands';
import { anyDialogOpen } from '../ui/dialogs';
import { el, q, setClass, setHidden, setStyleVar, setText } from '../ui/dom';
import { icon } from '../ui/icons';
import { toast } from '../ui/toast';
import { dirtyOp } from './actions';
import { croppable } from './crop-tool';
import type { Editor } from './editor';

const RASTER = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', 'image/tiff']);
const TINY = 280;

type Phase = 'ready' | 'wait' | 'run';
interface Job { ed: Editor; slide: string; el: string; src: string; ctl: AbortController; root: HTMLElement; phases: HTMLElement[]; time: HTMLElement; started: number; key: string; frame: number; clock: number }

let job: Job | null = null;

const picture = (ed: Editor | null): ImageElement | null => (ed && ed.holderKind === 'slide' ? croppable(ed) : null);

function removable(ed: Editor | null): ImageElement | null {
  const pic = picture(ed);
  if (!ed || !pic) return null;
  const meta = ed.doc.deck.media[pic.src];
  return !meta || RASTER.has(meta.mime) ? pic : null;
}

function overlay(): { root: HTMLElement; phases: HTMLElement[]; time: HTMLElement } {
  const root = el(`<div class="fd-rbg-run" role="status" aria-live="polite" hidden><div class="fd-rbg-veil" aria-hidden="true"></div><div class="fd-rbg-pill">${icon('loading', 14)}<span class="fd-rbg-label"><span data-p="ready">Getting ready</span><span data-p="wait">Waiting for the model</span><span data-p="run">Removing background</span></span><span class="fd-rbg-clock" aria-hidden="true">0:00</span><button class="fd-rbg-cancel" type="button" title="Stop removing the background (Esc)" aria-label="Cancel Remove Background"><span class="fd-rbg-cancel-t">Cancel</span>${icon('close', 12)}</button></div></div>`);
  const pill = q(root, '.fd-rbg-pill');
  pill.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
  pill.addEventListener('dblclick', (e) => { e.stopPropagation(); });
  q(root, '.fd-rbg-cancel').addEventListener('click', (e) => { e.stopPropagation(); cancel(); });
  return { root, phases: Array.from(root.querySelectorAll<HTMLElement>('[data-p]')), time: q(root, '.fd-rbg-clock') };
}

function say(j: Job, phase: Phase): void {
  for (const n of j.phases) setClass(n, 'is-on', n.dataset.p === phase);
}

function paintClock(j: Job): void {
  const s = Math.floor((performance.now() - j.started) / 1000);
  setText(j.time, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  setClass(j.time, 'is-on', s >= 2);
}

function tick(): void {
  const j = job;
  if (!j) return;
  j.frame = 0;
  const ed = j.ed;
  if (!ed.alive) { cancel(); return; }
  const e = ed.holderKind === 'slide' && ed.current === j.slide ? ed.doc.element(j.slide, j.el) : undefined;
  const st = ed.stage;
  if (!e) {
    if (j.key !== 'off') { j.key = 'off'; setHidden(j.root, true); }
  } else {
    const f = st.frameOf(e);
    const k = st.k, rot = e.rot ?? 0;
    const key = `${st.ox}|${st.oy}|${k}|${f.x}|${f.y}|${f.w}|${f.h}|${rot}`;
    if (key !== j.key) {
      j.key = key;
      if (j.root.parentElement !== st.viewport) st.viewport.appendChild(j.root);
      const r = j.root.style;
      r.width = `${f.w * k}px`;
      r.height = `${f.h * k}px`;
      r.transform = `translate(${st.ox + f.x * k}px, ${st.oy + f.y * k}px)${rot ? ` rotate(${rot}deg)` : ''}`;
      setStyleVar(j.root, '--rbg-unrot', `${-rot}deg`);
      setClass(j.root, 'is-tiny', f.w * k < TINY || f.h * k < 48);
      setHidden(j.root, false);
    }
  }
  j.frame = requestAnimationFrame(tick);
}

function end(j: Job): void {
  if (job !== j) return;
  job = null;
  cancelAnimationFrame(j.frame);
  window.clearInterval(j.clock);
  window.removeEventListener('keydown', onKey, true);
  j.root.remove();
  j.ed.emit('edit');
}

function cancel(): void {
  const j = job;
  if (!j) return;
  j.ctl.abort();
  end(j);
}

function onKey(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || !job || anyDialogOpen()) return;
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)) return;
  e.preventDefault();
  e.stopPropagation();
  cancel();
}

function land(j: Job, m: CutMedia): void {
  const ed = j.ed;
  const cur = ed.doc.element(j.slide, j.el);
  const slide = ed.doc.slide(j.slide);
  if (!slide || !cur || cur.type !== 'image') { toast('The picture left the slide before its background was removed.', 'error'); return; }
  if (cur.src !== j.src) { toast('The picture changed while its background was being removed, so the result was set aside.', 'error'); return; }
  const p = elPath(j.slide, j.el);
  const ops: Op[] = [];
  if (!ed.doc.deck.media[m.id]) ops.push({ op: 'set', path: ['media', m.id], value: { name: m.name, mime: m.mime, w: m.w, h: m.h, bytes: m.bytes } });
  ops.push({ op: 'set', path: [...p, 'src'], value: m.id });
  ops.push({ op: 'set', path: [...p, 'bgRemoved'], value: { orig: originalOf(cur) ?? cur.src, cut: m.id } });
  ops.push(...dirtyOp(slide));
  const ok = ed.holderKind === 'slide' ? ed.apply(ops, 'Remove background') : ed.doc.apply(ops, 'Remove background') !== null;
  if (!ok) toast('The background could not be removed from this picture.', 'error');
}

async function start(E: () => Editor | null): Promise<void> {
  const ed = E();
  if (job) return;
  const s = ed?.slide;
  const pic = picture(ed);
  if (!ed || !s || !pic) { toast('Select one picture first.'); return; }
  const meta = ed.doc.deck.media[pic.src];
  if (meta && !RASTER.has(meta.mime)) { toast('Remove Background works on PNG, JPEG, WebP, GIF, BMP and TIFF pictures.', 'error'); return; }
  const { root, phases, time } = overlay();
  const j: Job = { ed, slide: s.id, el: pic.id, src: pic.src, ctl: new AbortController(), root, phases, time, started: performance.now(), key: '', frame: 0, clock: 0 };
  job = j;
  say(j, 'ready');
  j.clock = window.setInterval(() => paintClock(j), 1000);
  window.addEventListener('keydown', onKey, true);
  tick();
  ed.emit('edit');
  try {
    const ok = await ensureModel(() => { if (job === j) say(j, 'wait'); });
    if (job !== j || j.ctl.signal.aborted) return;
    if (!ok) { end(j); return; }
    say(j, 'run');
    j.started = performance.now();
    paintClock(j);
    const r = await bgrModel.cut(j.src, j.ctl.signal);
    if (job !== j || j.ctl.signal.aborted) return;
    end(j);
    if (typeof r.coverage === 'number' && r.coverage < 0.005) { toast('No clear subject was found in this picture, so it was left as it was.', 'error'); return; }
    land(j, r.media);
  } catch (e) {
    if (job !== j || j.ctl.signal.aborted) return;
    end(j);
    const err = e instanceof BgrError ? e : null;
    toast(err?.message ?? `Remove Background failed: ${e instanceof Error ? e.message : String(e)}`, 'error');
  }
}

function originalOf(pic: ImageElement | null | undefined): string | null {
  const b = pic?.bgRemoved;
  return b && b.cut === pic.src && b.orig ? b.orig : null;
}

function restore(E: () => Editor | null): void {
  const ed = E();
  const s = ed?.slide;
  const pic = picture(ed);
  const orig = originalOf(pic);
  if (!ed || !s || !pic || !orig) return;
  if (!ed.doc.deck.media[orig]) { toast('The original picture is no longer in this deck, so its background cannot be restored.', 'error'); return; }
  const p = elPath(s.id, pic.id);
  ed.apply([{ op: 'set', path: [...p, 'src'], value: orig }, { op: 'set', path: [...p, 'bgRemoved'] }, ...dirtyOp(s)], 'Restore background');
}

export const removeBgRunning = (): boolean => !!job;

export function registerRemoveBgCommands(cmds: Commands, E: () => Editor | null): void {
  const list: Command[] = [
    {
      id: 'remove-background', label: 'Remove Background', icon: 'removeBg', mutates: true,
      when: 'Use when a picture\'s background should become transparent, keeping its subject; the picture keeps its place, size, crop and effects, and Restore Background brings the original back.',
      enabled: () => !job && !!removable(E()), run: () => void start(E),
    },
    {
      id: 'restore-background', label: 'Restore Background', icon: 'restoreBg', mutates: true,
      when: 'Use when a picture whose background was removed should show its original background again.',
      enabled: () => { const ed = E(), o = originalOf(picture(ed)); return !job && !!ed && !!o && !!ed.doc.deck.media[o]; }, run: () => restore(E),
    },
    {
      id: 'remove-background-cancel', label: 'Cancel Remove Background', icon: 'close', group: 'Format', mutates: false,
      when: 'Use when a running Remove Background should stop and leave the picture as it was.',
      enabled: () => !!job, run: () => cancel(),
    },
  ];
  cmds.add(...list);
}
