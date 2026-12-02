import type { Color, Fill, SchemeColor, SchemeName, Theme } from '../engine/model';
import { slidePath, type Op } from '../engine/ops';
import { backgroundOf, colorCss, colorHex } from '../engine/resolve';
import { api } from '../io/api';
import { cssBackground } from '../render/paint';
import { mediaUrl } from '../render/slide';
import { toast } from '../ui/toast';
import type { Editor } from './editor';
import { editorTheme } from './master-view';

export type BgKind = 'solid' | 'gradient' | 'image' | 'pattern';

const RECENT_KEY = 'formdeck.bgRecent';
const RECENT_MAX = 8;
const SCHEMES = new Set<string>(['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink', 'tx1', 'bg1', 'tx2', 'bg2']);

const clamp01 = (v: number): number => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 1));
const r3 = (v: number): number => Math.round(v * 1000) / 1000;

export function bgTargets(ed: Editor): string[] {
  if (ed.holderKind !== 'slide') return ed.holder ? [ed.current] : [];
  const ids = ed.slideSel.length ? ed.slideSel : [ed.current];
  return ids.filter((id) => !!ed.doc.slide(id));
}

export function currentBg(ed: Editor): Fill | null {
  const s = ed.slide;
  return s ? backgroundOf(ed.doc.deck, s) : null;
}

export function alphaOf(c: Color | null | undefined): number {
  if (c === null || c === undefined) return 1;
  if (typeof c === 'string') return /^#[0-9a-f]{8}$/i.test(c) ? r3(parseInt(c.slice(7, 9), 16) / 255) : 1;
  return clamp01(c.alpha ?? 1);
}

export function baseColor(c: Color): Color {
  if (typeof c === 'string') return /^#[0-9a-f]{8}$/i.test(c) ? c.slice(0, 7).toUpperCase() : c;
  const { alpha: _a, ...rest } = c;
  void _a;
  return Object.keys(rest).length === 1 ? rest.scheme : rest;
}

export function withAlpha(c: Color, alpha: number, theme: Theme): Color {
  const a = r3(clamp01(alpha));
  const base = baseColor(c);
  if (a >= 0.999) return base;
  if (typeof base === 'string') {
    if (SCHEMES.has(base)) return { scheme: base as SchemeName, alpha: a };
    const hex = base.startsWith('#') && base.length === 7 ? base.toUpperCase() : colorHex(base, theme);
    return hex + Math.round(a * 255).toString(16).padStart(2, '0').toUpperCase();
  }
  return { ...(base as SchemeColor), alpha: a };
}

export function fillAlpha(f: Fill | null): number {
  if (!f) return 1;
  if (f.type === 'solid') return alphaOf(f.color);
  if (f.type === 'gradient') return alphaOf(f.stops[0]?.color);
  if (f.type === 'image') return clamp01(f.alpha ?? 1);
  if (f.type === 'pattern') return alphaOf(f.bg);
  return 1;
}

export function fillWithAlpha(f: Fill, alpha: number, theme: Theme): Fill {
  if (f.type === 'solid') return { type: 'solid', color: withAlpha(f.color, alpha, theme) };
  if (f.type === 'gradient') return { ...f, stops: f.stops.map((s) => ({ ...s, color: withAlpha(s.color, alpha, theme) })) };
  if (f.type === 'pattern') return { ...f, fg: withAlpha(f.fg, alpha, theme), bg: withAlpha(f.bg, alpha, theme) };
  if (f.type === 'image') {
    const a = r3(clamp01(alpha));
    const out: Extract<Fill, { type: 'image' }> = { type: 'image', src: f.src };
    if (f.mode) out.mode = f.mode;
    if (a < 0.999) out.alpha = a;
    return out;
  }
  return f;
}

export function fillColor(f: Fill | null): Color {
  if (!f) return 'lt1';
  if (f.type === 'solid') return baseColor(f.color);
  if (f.type === 'gradient') return baseColor(f.stops[0]?.color ?? 'lt1');
  if (f.type === 'pattern') return baseColor(f.bg);
  return 'lt1';
}

export function fillKind(f: Fill | null): BgKind {
  return !f || f.type === 'none' ? 'solid' : f.type;
}

export function fillCss(f: Fill | null, theme: Theme): string {
  if (!f || f.type === 'none') return '#ffffff';
  if (f.type === 'solid') { const c = colorCss(f.color, theme); return `linear-gradient(${c}, ${c}), #ffffff`; }
  if (f.type === 'pattern') { const bg = colorCss(f.bg, theme); return cssBackground({ ...f, bg: '#00000000' }, theme, mediaUrl).replace(/, rgba\(0,0,0,0\)$/, `, linear-gradient(${bg}, ${bg}), #ffffff`); }
  return `${cssBackground(f, theme, mediaUrl)}, #ffffff`;
}

export function colorSwatchCss(c: Color, theme: Theme): string {
  return colorCss(c, theme);
}

export function bgOps(ed: Editor, ids: string[], f: Fill | null): Op[] {
  const want = JSON.stringify(f);
  return ids.flatMap((id) => {
    const s = ed.slideLike(id);
    return s && JSON.stringify(s.background ?? null) !== want ? [{ op: 'set', path: [...slidePath(id), 'background'], value: f } as Op] : [];
  });
}

export function applyBg(ed: Editor, f: Fill, opts: { all?: boolean; live?: boolean } = {}): boolean {
  const ids = opts.all && ed.holderKind === 'slide' ? ed.doc.deck.slides.map((s) => s.id) : bgTargets(ed);
  const ops = bgOps(ed, ids, f);
  if (!ops.length) return false;
  return ed.apply(ops, 'Format background', opts.live ? 'bg-live' : 'bg');
}

export function applyBgColor(ed: Editor, c: Color, alpha?: number): boolean {
  const theme = editorTheme(ed);
  const a = alpha ?? alphaOf(c);
  rememberBgColor(baseColor(c));
  return applyBg(ed, { type: 'solid', color: withAlpha(c, a, theme) });
}

export function setBgAlpha(ed: Editor, alpha: number, live = false): boolean {
  const f = currentBg(ed);
  if (!f || f.type === 'none') return false;
  return applyBg(ed, fillWithAlpha(f, alpha, editorTheme(ed)), { live });
}

export function kindFill(ed: Editor, kind: BgKind): Fill | null {
  const f = currentBg(ed);
  if (f && f.type === kind) return f;
  const theme = editorTheme(ed);
  const c = fillColor(f);
  const a = fillAlpha(f);
  if (kind === 'solid') return { type: 'solid', color: withAlpha(c, a, theme) };
  if (kind === 'gradient') {
    const to: Color = JSON.stringify(c) === JSON.stringify('accent1') ? 'lt1' : 'accent1';
    return { type: 'gradient', kind: 'linear', angle: 90, stops: [{ pos: 0, color: withAlpha(c, a, theme) }, { pos: 1, color: withAlpha(to, a, theme) }] };
  }
  if (kind === 'pattern') return { type: 'pattern', pattern: 'dots', fg: withAlpha('tx1', a, theme), bg: withAlpha(c, a, theme) };
  return null;
}

export function setBgKind(ed: Editor, kind: BgKind): void {
  if (kind === 'image') { chooseBgPicture(ed); return; }
  const f = kindFill(ed, kind);
  if (f) applyBg(ed, f);
}

export function resetBg(ed: Editor): boolean {
  const ops = bgTargets(ed).flatMap((id) => {
    const s = ed.slideLike(id);
    return s && s.background ? [{ op: 'set', path: [...slidePath(id), 'background'], value: null } as Op] : [];
  });
  if (!ops.length) return false;
  return ed.apply(ops, 'Reset background', 'bg');
}

export function bgToAll(ed: Editor): void {
  const s = ed.slide;
  if (!s || ed.holderKind !== 'slide') return;
  const ids = ed.doc.deck.slides.map((x) => x.id);
  const ops = bgOps(ed, ids, s.background ?? null);
  if (ops.length) ed.apply(ops, 'Format background', 'bg');
  toast(`Background applied to all ${ids.length} slides.`);
}

export function chooseBgPicture(ed: Editor): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const [m] = await api.upload([file]);
      const prev = currentBg(ed);
      const media: Op[] = ed.doc.deck.media[m.id] ? [] : [{ op: 'set', path: ['media', m.id], value: { name: m.name, mime: m.mime, w: m.w, h: m.h, bytes: m.bytes } }];
      const f: Extract<Fill, { type: 'image' }> = { type: 'image', src: m.id, mode: prev?.type === 'image' ? prev.mode ?? 'cover' : 'cover' };
      if (prev?.type === 'image' && prev.alpha !== undefined && prev.alpha < 1) f.alpha = prev.alpha;
      ed.apply([...media, ...bgOps(ed, bgTargets(ed), f)], 'Format background', 'bg');
    } catch (e) {
      toast(`Could not add ${file.name}: ${e instanceof Error ? e.message : String(e)}`, 'error');
    }
  };
  input.click();
}

export function recentBgColors(): Color[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((c): c is Color => typeof c === 'string' || (!!c && typeof c === 'object' && typeof (c as SchemeColor).scheme === 'string')).slice(0, RECENT_MAX) : [];
  } catch { return []; }
}

export function rememberBgColor(c: Color): void {
  const key = JSON.stringify(c);
  const next = [c, ...recentBgColors().filter((x) => JSON.stringify(x) !== key)].slice(0, RECENT_MAX);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { return; }
}
