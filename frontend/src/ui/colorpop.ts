import type { Color, SchemeColor, Theme } from '../engine/model';
import { colorCss, colorHex } from '../engine/resolve';
import { el, setClass, setHidden, setStyleVar, setValue } from './dom';
import { icon } from './icons';

const SLOTS = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'] as const;
const MODS: Array<{ label: string; mod?: { lumMod?: number; lumOff?: number } }> = [
  { label: '' }, { label: 'Lighter 80%', mod: { lumMod: 0.2, lumOff: 0.8 } }, { label: 'Lighter 60%', mod: { lumMod: 0.4, lumOff: 0.6 } },
  { label: 'Lighter 40%', mod: { lumMod: 0.6, lumOff: 0.4 } }, { label: 'Darker 25%', mod: { lumMod: 0.75 } }, { label: 'Darker 50%', mod: { lumMod: 0.5 } },
];
const STANDARD = ['#C00000', '#FF0000', '#FFC000', '#FFFF00', '#92D050', '#00B050', '#00B0F0', '#0070C0', '#002060', '#7030A0'];
const NAMES: Record<string, string> = { lt1: 'Background 1', dk1: 'Text 1', lt2: 'Background 2', dk2: 'Text 2', accent1: 'Accent 1', accent2: 'Accent 2', accent3: 'Accent 3', accent4: 'Accent 4', accent5: 'Accent 5', accent6: 'Accent 6' };

export function cssAlpha(css: string): number {
  const t = css.trim();
  const rgba = /^rgba?\([^)]*?[,/]\s*([\d.]+)(%?)\s*\)$/.exec(t);
  if (rgba && (t.includes('/') || t.split(',').length >= 4)) return Math.max(0, Math.min(1, Number(rgba[1]) / (rgba[2] ? 100 : 1)));
  const hex = /^#[0-9a-f]{6}([0-9a-f]{2})$/i.exec(t);
  if (hex) return parseInt(hex[1], 16) / 255;
  return t === 'transparent' ? 0 : 1;
}

export function paintSwatch(node: HTMLElement | null, css: string): void {
  if (!node) return;
  setStyleVar(node, '--swatch', css);
  const a = cssAlpha(css);
  setClass(node, 'is-translucent', a > 0 && a < 0.999);
}

export function alphaOf(c: Color | null | undefined): number {
  if (c === null || c === undefined) return 1;
  if (typeof c === 'string') {
    const m = /^#[0-9a-f]{6}([0-9a-f]{2})$/i.exec(c);
    return m ? parseInt(m[1], 16) / 255 : 1;
  }
  return typeof c.alpha === 'number' && Number.isFinite(c.alpha) ? Math.max(0, Math.min(1, c.alpha)) : 1;
}

export function withAlpha(c: Color, a: number): Color {
  const v = Math.round(Math.max(0, Math.min(1, Number.isFinite(a) ? a : 1)) * 1000) / 1000;
  if (typeof c === 'string') {
    if (c.startsWith('#')) {
      const h = c.replace('#', '');
      const hex = (h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6)).toUpperCase();
      return v >= 0.999 ? `#${hex}` : `#${hex}${Math.round(v * 255).toString(16).padStart(2, '0').toUpperCase()}`;
    }
    return v >= 0.999 ? c : { scheme: c as SchemeColor['scheme'], alpha: v };
  }
  const rest: SchemeColor = { ...c };
  delete rest.alpha;
  if (v < 0.999) return { ...rest, alpha: v };
  return Object.keys(rest).length > 1 ? rest : rest.scheme;
}

const RECENT_KEY = 'formdeck.recentColours';
const RECENT_MAX = 10;
const SCHEME_WORDS = new Set<string>([...SLOTS, 'hlink', 'folHlink', 'tx1', 'tx2', 'bg1', 'bg2']);
function readRecent(): Color[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown;
    if (!Array.isArray(v)) return [];
    return v.filter((c): c is Color => typeof c === 'string' ? /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(c) || SCHEME_WORDS.has(c) : !!c && typeof c === 'object' && SCHEME_WORDS.has(String((c as SchemeColor).scheme))).slice(0, RECENT_MAX);
  } catch { return []; }
}
function rememberRecent(c: Color): void {
  const key = JSON.stringify(c);
  const next = [c, ...readRecent().filter((x) => JSON.stringify(x) !== key)].slice(0, RECENT_MAX);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { return; }
}
function recentTitle(c: Color): string {
  const a = Math.round(alphaOf(c) * 100);
  const name = typeof c === 'string' ? (c.startsWith('#') ? c.slice(0, 7) : NAMES[c] ?? c) : NAMES[c.scheme] ?? c.scheme;
  return a < 100 ? `${name}, ${a}% opacity` : name;
}

export class ColorPop {
  private readonly pop: HTMLElement;
  private resolve: ((c: Color | null | undefined) => void) | null = null;
  private readonly custom: HTMLInputElement;
  private alpha = 1;
  private useAlpha = true;

  constructor() {
    this.pop = el('<div class="fd-pop fd-colorpop" hidden role="dialog" aria-label="Colour"></div>');
    this.custom = el<HTMLInputElement>('<input type="color" class="fd-colorpop-native" tabindex="-1" aria-hidden="true">');
    document.getElementById('overlay-root')?.appendChild(this.pop);
    document.addEventListener('pointerdown', (e) => { if (!this.pop.hidden && !this.pop.contains(e.target as Node)) this.close(undefined); }, true);
    this.pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(undefined); });
  }

  open(anchor: HTMLElement, theme: Theme, opts: PickOpts = {}): Promise<Color | null | undefined> {
    this.close(undefined);
    this.useAlpha = opts.opacity !== false;
    this.alpha = this.useAlpha ? alphaOf(opts.current) : 1;
    let html = `<div class="fd-pop-head">Theme colours</div><div class="fd-colorpop-grid">`;
    for (const m of MODS) {
      for (const s of SLOTS) {
        const c: Color = m.mod ? { scheme: s, ...m.mod } : s;
        html += `<button type="button" class="fd-swatch" data-c='${JSON.stringify(c)}' title="${NAMES[s]}${m.label ? `, ${m.label}` : ''}" style="--swatch:${colorCss(c, theme)};background:${colorCss(c, theme)}"></button>`;
      }
    }
    html += `</div><div class="fd-pop-head">Tint or shade</div><div class="fd-colorpop-row fd-colorpop-tint"><select class="fd-input" data-tint-slot aria-label="Theme colour">${SLOTS.map((s) => `<option value="${s}"${s === 'accent1' ? ' selected' : ''}>${NAMES[s]}</option>`).join('')}</select><input class="fd-input" type="number" min="-100" max="100" step="5" value="40" data-tint-pct aria-label="Lighter (positive) or darker (negative), percent" title="Lighter (positive) or darker (negative), percent"><span class="fd-colorpop-tint-sw" data-tint-sw></span><button type="button" class="fd-btn fd-btn-sm" data-tint-apply>Apply</button></div>`;
    html += `<div class="fd-pop-head">Standard</div><div class="fd-colorpop-grid">${STANDARD.map((h) => `<button type="button" class="fd-swatch" data-c='"${h}"' title="${h}" style="background:${h}"></button>`).join('')}</div>`;
    const recent = readRecent();
    if (recent.length) html += `<div class="fd-pop-head">Recent</div><div class="fd-colorpop-grid">${recent.map((c, i) => `<button type="button" class="fd-swatch fd-colorpop-recent" data-recent="${i}" title="${recentTitle(c)}" style="--rc:${colorCss(c, theme)}"></button>`).join('')}</div>`;
    if (this.useAlpha) {
      const pctNow = Math.round(this.alpha * 100);
      html += `<div class="fd-pop-head">Opacity</div><div class="fd-colorpop-row fd-colorpop-alpha"><button type="button" class="fd-colorpop-alpha-sw" data-alpha-use title="Use this colour at this opacity" aria-label="Use this colour at this opacity"></button><input class="fd-slider" type="range" min="0" max="100" step="1" value="${pctNow}" data-alpha-range aria-label="Opacity" title="Opacity"><span class="fd-colorpop-num"><input class="fd-input" type="number" min="0" max="100" step="1" value="${pctNow}" data-alpha-pct aria-label="Opacity, percent" title="Opacity, percent: arrows step 1, Shift with arrows 10"><span aria-hidden="true">%</span></span></div>`;
    }
    html += `<div class="fd-pop-sep"></div><div class="fd-colorpop-row">`;
    if (opts.none) html += `<button type="button" class="fd-btn fd-btn-sm fd-btn-ghost" data-none>${icon('remove', 14)}${opts.none}</button>`;
    const curHex = opts.current === null || opts.current === undefined ? '' : colorHex(opts.current, theme);
    html += `<input class="fd-input fd-colorpop-hex" type="text" maxlength="7" spellcheck="false" autocomplete="off" value="${curHex}" placeholder="#RRGGBB" data-hex aria-label="Hex colour" title="Hex colour: type #RRGGBB and press Enter"><button type="button" class="fd-btn fd-btn-sm fd-btn-ghost fd-colorpop-sys" data-custom title="Custom colour: the system colour picker" aria-label="Custom colour">${icon('palette', 14)}</button></div>`;
    this.pop.innerHTML = html;
    const current = opts.current ?? null;
    const hexField = this.pop.querySelector<HTMLInputElement>('[data-hex]');
    hexField?.parentElement?.appendChild(this.custom);
    let base: Color | null = current;
    const preview = this.pop.querySelector<HTMLButtonElement>('[data-alpha-use]');
    const range = this.pop.querySelector<HTMLInputElement>('[data-alpha-range]');
    const field = this.pop.querySelector<HTMLInputElement>('[data-alpha-pct]');
    const paint = (): void => {
      if (!preview) return;
      setStyleVar(preview, '--sw', base === null ? 'transparent' : colorCss(withAlpha(base, this.alpha), theme));
      preview.disabled = current === null;
    };
    const setPct = (p: number, from?: HTMLInputElement): void => {
      const v = Math.max(0, Math.min(100, Math.round(Number.isFinite(p) ? p : 100)));
      this.alpha = v / 100;
      if (range && range !== from) setValue(range, String(v));
      if (field && field !== from) setValue(field, String(v));
      paint();
    };
    range?.addEventListener('input', () => setPct(Number(range.value), range));
    field?.addEventListener('input', () => { if (field.value !== '') setPct(Number(field.value), field); });
    field?.addEventListener('change', () => { setPct(Number(field.value)); field.value = String(Math.round(this.alpha * 100)); });
    field?.addEventListener('keydown', (e) => {
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.shiftKey) {
        e.preventDefault();
        setPct(Math.round(this.alpha * 100) + (e.key === 'ArrowUp' ? 10 : -10));
        field.value = String(Math.round(this.alpha * 100));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        setPct(Number(field.value));
        if (current !== null) this.close(this.out(current));
      }
    });
    preview?.addEventListener('click', () => { if (current !== null) this.close(this.out(current)); });
    paint();
    this.pop.querySelectorAll<HTMLButtonElement>('[data-c]').forEach((b) => {
      const c = JSON.parse(b.dataset.c ?? 'null') as Color;
      b.addEventListener('click', () => this.close(this.out(c)));
      b.addEventListener('pointerenter', () => { base = c; paint(); });
      b.addEventListener('pointerleave', () => { base = current; paint(); });
    });
    this.pop.querySelectorAll<HTMLButtonElement>('[data-recent]').forEach((b) => {
      const c = recent[Number(b.dataset.recent)];
      if (c !== undefined) b.addEventListener('click', () => this.close(this.useAlpha ? c : withAlpha(c, 1)));
    });
    this.pop.querySelector('[data-none]')?.addEventListener('click', () => this.close(null));
    const slot = this.pop.querySelector<HTMLSelectElement>('[data-tint-slot]');
    const pct = this.pop.querySelector<HTMLInputElement>('[data-tint-pct]');
    const sw = this.pop.querySelector<HTMLElement>('[data-tint-sw]');
    const tint = (): Color | null => {
      const p = Math.max(-100, Math.min(100, Number(pct?.value ?? 0))) / 100;
      if (!slot || !Number.isFinite(p)) return null;
      const s = slot.value as (typeof SLOTS)[number];
      if (p === 0) return s;
      return p > 0 ? { scheme: s, lumMod: Math.round((1 - p) * 1000) / 1000, lumOff: Math.round(p * 1000) / 1000 } : { scheme: s, lumMod: Math.round((1 + p) * 1000) / 1000 };
    };
    const show = (): void => { const c = tint(); if (sw && c) sw.style.background = colorCss(c, theme); };
    slot?.addEventListener('change', show);
    pct?.addEventListener('input', show);
    show();
    this.pop.querySelector('[data-tint-apply]')?.addEventListener('click', () => { const c = tint(); if (c) this.close(this.out(c)); });
    const readHex = (v: string): string | null => {
      const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim());
      if (!m) return null;
      const h = m[1].length === 3 ? m[1].split('').map((x) => x + x).join('') : m[1];
      return `#${h.toUpperCase()}`;
    };
    hexField?.addEventListener('input', () => {
      const h = readHex(hexField.value);
      hexField.toggleAttribute('aria-invalid', hexField.value.trim() !== '' && !h);
      base = h ?? current;
      paint();
    });
    hexField?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const h = readHex(hexField.value);
      if (h) this.close(this.out(h));
      else hexField.setAttribute('aria-invalid', '');
    });
    this.custom.value = readHex(curHex) ?? '#000000';
    this.custom.oninput = () => { if (hexField) hexField.value = this.custom.value.toUpperCase(); base = this.custom.value.toUpperCase(); paint(); };
    this.custom.onchange = () => this.close(this.out(this.custom.value.toUpperCase()));
    this.pop.querySelector('[data-custom]')?.addEventListener('click', () => {
      const h = readHex(hexField?.value ?? '');
      if (h) this.custom.value = h;
      try { this.custom.showPicker(); } catch { this.custom.click(); }
    });
    setHidden(this.pop, false);
    const r = anchor.getBoundingClientRect();
    const w = this.pop.offsetWidth, h = this.pop.offsetHeight;
    this.pop.style.left = `${Math.round(Math.max(4, Math.min(r.left, window.innerWidth - w - 4)))}px`;
    this.pop.style.top = `${Math.round(r.bottom + 6 + h <= window.innerHeight ? r.bottom + 6 : Math.max(4, r.top - h - 6))}px`;
    return new Promise((ok) => { this.resolve = ok; });
  }

  private out(c: Color): Color {
    return this.useAlpha ? withAlpha(c, this.alpha) : c;
  }

  close(v: Color | null | undefined): void {
    if (this.pop.hidden) return;
    setHidden(this.pop, true);
    const r = this.resolve;
    this.resolve = null;
    if (v !== null && v !== undefined && r) rememberRecent(v);
    r?.(v);
  }
}

export interface PickOpts { none?: string; current?: Color | null; opacity?: boolean }

let shared: ColorPop | null = null;
export function pickColor(anchor: HTMLElement, theme: Theme, opts: PickOpts = {}): Promise<Color | null | undefined> {
  shared ??= new ColorPop();
  return shared.open(anchor, theme, opts);
}
