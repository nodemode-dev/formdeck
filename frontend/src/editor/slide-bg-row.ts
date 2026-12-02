import type { Color } from '../engine/model';
import { el, q, setClass, setDisabled, setHidden, setStyleVar, setTitle, setValue } from '../ui/dom';
import { icon } from '../ui/icons';
import { boundEditor, bgPainter, colorLabel, openBgPop, paintSwatches } from './slide-bg-menu';
import { CHECKER, applyBgColor, bgToAll, currentBg, fillAlpha, fillColor, fillCss, fillKind, setBgAlpha, setBgKind, type BgKind } from './slide-bg';
import { editorTheme } from './master-view';

const KINDS: Array<[BgKind, string, string]> = [['solid', 'Solid colour', '<span class="fd-bgrow-solid" aria-hidden="true"></span>'], ['gradient', 'Gradient', icon('gradient', 14)], ['image', 'Picture', icon('image', 14)], ['pattern', 'Pattern', icon('grid', 14)]];
const QUICK = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
const QUICK_NAMES: Record<string, string> = { lt1: 'Background 1', dk1: 'Text 1', lt2: 'Background 2', dk2: 'Text 2', accent1: 'Accent 1', accent2: 'Accent 2', accent3: 'Accent 3', accent4: 'Accent 4', accent5: 'Accent 5', accent6: 'Accent 6' };

let seq = 0;

export class SlideBgRow {
  readonly el: HTMLElement;
  private readonly alpha: HTMLInputElement;
  private readonly pct: HTMLInputElement;
  private readonly sw: HTMLButtonElement | null;
  private readonly all: HTMLButtonElement;
  private themeKey = '';

  constructor(private readonly mode: 'full' | 'quick') {
    const id = `fd-bgrow-${++seq}`;
    const alphaRow = `<div class="fd-prop-row"><span class="fd-prop-label" id="${id}-a">Opacity</span><div class="fd-prop-ctl fd-bgrow-alpha"><input class="fd-slider" type="range" min="0" max="100" step="1" data-bg="alpha" aria-labelledby="${id}-a"><label class="fd-bgrow-pct"><input class="fd-input" type="number" min="0" max="100" step="1" data-bg="pct" aria-label="Background opacity, percent"><span>%</span></label></div></div>`;
    const acts = `<div class="fd-prop-row"><span class="fd-prop-label"></span><div class="fd-prop-ctl fd-bgrow-acts"><button class="fd-btn fd-btn-sm" type="button" data-bg="all">${icon('slides', 14)}Apply to all slides</button><button class="fd-btn fd-btn-sm fd-btn-ghost" type="button" data-bg="pane" title="Format Background: gradient stops, picture fit, pattern and hide background graphics">More...</button></div></div>`;
    if (mode === 'full') {
      this.el = el(`<div class="fd-bgrow is-full">
<div class="fd-prop-row"><span class="fd-prop-label" id="${id}-k">Background</span><div class="fd-prop-ctl fd-bgrow-main"><button class="fd-bgrow-sw" type="button" data-bg="pop" aria-haspopup="dialog" aria-expanded="false"><span class="fd-bgrow-chip"></span>${icon('chevronDown', 10)}</button><div class="fd-seg is-quiet fd-bgrow-kind" role="radiogroup" aria-labelledby="${id}-k">${KINDS.map(([k, label, ic]) => `<button type="button" role="radio" aria-checked="false" data-kind="${k}" title="${label}" aria-label="${label}">${ic}</button>`).join('')}</div></div></div>
${alphaRow}${acts}</div>`);
    } else {
      this.el = el(`<div class="fd-bgrow is-quick"><div class="fd-panel-head"><span class="fd-panel-title">Slide background</span></div>
<div class="fd-bgrow-quick" role="group" aria-label="Slide background colour">${QUICK.map((s) => `<button type="button" class="fd-swatch" data-c='"${s}"' title="${QUICK_NAMES[s]}" aria-label="${QUICK_NAMES[s]}"></button>`).join('')}<button type="button" class="fd-bgrow-more" data-bg="pop" aria-haspopup="dialog" aria-expanded="false" title="More background colours, gradient and picture" aria-label="More background options">${icon('more3', 14)}</button></div>
${alphaRow}${acts}</div>`);
    }
    this.alpha = q<HTMLInputElement>(this.el, '[data-bg="alpha"]');
    this.pct = q<HTMLInputElement>(this.el, '[data-bg="pct"]');
    this.sw = mode === 'full' ? q<HTMLButtonElement>(this.el, '[data-bg="pop"]') : null;
    this.all = q<HTMLButtonElement>(this.el, '[data-bg="all"]');
    for (const ev of ['click', 'input', 'change'] as const) this.el.addEventListener(ev, (e) => e.stopPropagation());
    this.el.addEventListener('click', (e) => this.click(e));
    this.alpha.addEventListener('input', () => this.setAlpha(Number(this.alpha.value), true));
    this.alpha.addEventListener('change', () => this.setAlpha(Number(this.alpha.value), false));
    this.pct.addEventListener('change', () => this.setAlpha(Number(this.pct.value), false));
    this.pct.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.setAlpha(Number(this.pct.value), false); } });
    bgPainter(() => this.paint());
    this.paint();
  }

  private click(e: MouseEvent): void {
    const ed = boundEditor();
    if (!ed) return;
    const t = e.target as HTMLElement;
    const c = t.closest<HTMLElement>('[data-c]')?.dataset.c;
    if (c) { applyBgColor(ed, JSON.parse(c) as Color, Number(this.alpha.value) / 100); return; }
    const k = t.closest<HTMLElement>('[data-kind]')?.dataset.kind as BgKind | undefined;
    if (k) { setBgKind(ed, k); return; }
    const b = t.closest<HTMLElement>('[data-bg]');
    if (!b) return;
    if (b.dataset.bg === 'pop') openBgPop(b, b, ed);
    else if (b.dataset.bg === 'all') bgToAll(ed);
    else if (b.dataset.bg === 'pane') ed.run('format-background');
  }

  private setAlpha(v: number, live: boolean): void {
    const ed = boundEditor();
    if (!ed || !Number.isFinite(v)) return;
    const n = Math.max(0, Math.min(100, Math.round(v)));
    setValue(this.pct, String(n));
    if (document.activeElement !== this.alpha) setValue(this.alpha, String(n));
    setBgAlpha(ed, n / 100, live);
  }

  private paint(): void {
    if (!this.el.isConnected) return;
    const ed = boundEditor();
    const f = ed ? currentBg(ed) : null;
    const on = !!ed?.slide;
    for (const n of Array.from(this.el.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input'))) setDisabled(n, !on);
    if (!ed || !f) return;
    const theme = editorTheme(ed);
    const a = String(Math.round(fillAlpha(f) * 100));
    setValue(this.alpha, a);
    setValue(this.pct, a);
    setHidden(this.all, ed.holderKind !== 'slide');
    const kind = fillKind(f);
    if (this.sw) {
      const see = f.type !== 'image' && fillAlpha(f) < 0.999;
      const chip = q(this.sw, '.fd-bgrow-chip');
      setStyleVar(chip, '--chip', fillCss(f, theme, see ? CHECKER : '#ffffff'));
      setClass(chip, 'is-translucent', see);
      const label = f.type === 'solid' ? `Background colour: ${colorLabel(f.color, theme)}` : `Background: ${kind === 'image' ? 'picture' : kind}`;
      setTitle(this.sw, label);
      this.sw.setAttribute('aria-label', label);
      for (const b of Array.from(this.el.querySelectorAll<HTMLElement>('[data-kind]'))) { setClass(b, 'is-on', b.dataset.kind === kind); b.setAttribute('aria-checked', String(b.dataset.kind === kind)); }
    } else {
      const key = JSON.stringify(theme.colors);
      if (key !== this.themeKey) { paintSwatches(this.el, theme); this.themeKey = key; }
      const cur = f.type === 'solid' ? JSON.stringify(fillColor(f)) : '';
      for (const b of Array.from(this.el.querySelectorAll<HTMLElement>('[data-c]'))) setClass(b, 'is-on', b.dataset.c === cur);
    }
  }
}
