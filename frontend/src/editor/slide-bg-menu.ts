import type { Color, Theme } from '../engine/model';
import { colorCss, colorHex } from '../engine/resolve';
import { pickColor } from '../ui/colorpop';
import { el, q, setClass, setDisabled, setHidden, setStyleVar, setTitle, setValue } from '../ui/dom';
import { icon } from '../ui/icons';
import { watchEditor, type Editor } from './editor';
import { editorTheme } from './master-view';
import type { Command, Commands } from '../ui/commands';
import { alphaOf, applyBg, applyBgColor, baseColor, bgToAll, chooseBgPicture, currentBg, fillAlpha, fillColor, kindFill, recentBgColors, rememberBgColor, resetBg, setBgAlpha, withAlpha } from './slide-bg';
import { COLOUR_SCHEMES, THEME_VARIANTS, activeScheme, applyScheme, applyVariant, themeColors } from './theme-variants';
import '../styles/slide-bg.css';

const SLOTS = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'] as const;
const NAMES: Record<string, string> = { lt1: 'Background 1', dk1: 'Text 1', lt2: 'Background 2', dk2: 'Text 2', accent1: 'Accent 1', accent2: 'Accent 2', accent3: 'Accent 3', accent4: 'Accent 4', accent5: 'Accent 5', accent6: 'Accent 6' };
const ROWS: Array<{ label: string; mod?: { lumMod?: number; lumOff?: number } }> = [
  { label: '' }, { label: 'Lighter 80%', mod: { lumMod: 0.2, lumOff: 0.8 } }, { label: 'Lighter 40%', mod: { lumMod: 0.6, lumOff: 0.4 } }, { label: 'Darker 25%', mod: { lumMod: 0.75 } }, { label: 'Darker 50%', mod: { lumMod: 0.5 } },
];

let bound: Editor | null = null;
const painters = new Set<() => void>();
let offEd: Array<() => void> = [];

function paintAll(): void { for (const p of painters) p(); }

watchEditor({
  bind: (ed) => {
    for (const off of offEd) off();
    offEd = [];
    bound = ed;
    if (ed) offEd = [ed.on('doc', paintAll), ed.on('current', paintAll), ed.on('selection', paintAll)];
    paintAll();
  },
});

export function boundEditor(): Editor | null { return bound; }

export function colorLabel(c: Color, theme: Theme): string {
  const b = baseColor(c);
  const slot = typeof b === 'string' ? b : b.scheme;
  const name = NAMES[slot];
  const a = alphaOf(c);
  const pct = a < 0.999 ? `, ${Math.round(a * 100)}% opacity` : '';
  if (!name) return `${colorHex(b, theme)}${pct}`;
  return `${typeof b === 'string' ? name : `${name}, ${colorHex(b, theme)}`}${pct}`;
}

export function swatchesHtml(theme: Theme, rows = ROWS.length): string {
  let html = '';
  for (const r of ROWS.slice(0, rows)) {
    for (const s of SLOTS) {
      const c: Color = r.mod ? { scheme: s, ...r.mod } : s;
      const css = colorCss(c, theme);
      html += `<button type="button" class="fd-swatch" data-c='${JSON.stringify(c)}' title="${NAMES[s]}${r.label ? `, ${r.label}` : ''}" aria-label="${NAMES[s]}${r.label ? `, ${r.label}` : ''}" style="--swatch:${css};background:${css}"></button>`;
    }
  }
  return html;
}

export function paintSwatches(host: HTMLElement, theme: Theme): void {
  for (const b of Array.from(host.querySelectorAll<HTMLElement>('[data-c]'))) {
    const css = colorCss(JSON.parse(b.dataset.c ?? '"lt1"') as Color, theme);
    setStyleVar(b, '--swatch', css);
    if (b.style.background !== css) b.style.background = css;
  }
}

export function paintRecent(host: HTMLElement, theme: Theme): void {
  const list = recentBgColors();
  const cells = Array.from(host.querySelectorAll<HTMLButtonElement>('[data-recent]'));
  cells.forEach((b, i) => {
    const c = list[i];
    setDisabled(b, !c);
    setClass(b, 'is-empty', !c);
    const css = c ? colorCss(c, theme) : '';
    b.dataset.c = c ? JSON.stringify(c) : '';
    setStyleVar(b, '--swatch', css || 'transparent');
    setTitle(b, c ? colorLabel(c, theme) : 'No recent colour yet');
    b.setAttribute('aria-label', c ? `Recent: ${colorLabel(c, theme)}` : 'No recent colour yet');
  });
}

export const recentHtml = (n = 8): string => Array.from({ length: n }, () => '<button type="button" class="fd-swatch fd-bg-recent" data-recent disabled></button>').join('');

export abstract class Pop {
  readonly root: HTMLElement;
  protected opener: HTMLElement | null = null;

  constructor(cls: string, label: string) {
    this.root = el(`<div class="fd-pop fd-bgpop ${cls}" hidden role="dialog" aria-label="${label}"></div>`);
    document.getElementById('overlay-root')?.appendChild(this.root);
    document.addEventListener('pointerdown', (e) => { if (!this.root.hidden && !this.root.contains(e.target as Node) && !this.opener?.contains(e.target as Node)) this.close(false); }, true);
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(true); return; }
      if (e.key.startsWith('Arrow')) this.arrow(e);
    });
    window.addEventListener('blur', () => this.close(false));
  }

  get isOpen(): boolean { return !this.root.hidden; }

  protected place(anchor: HTMLElement): void {
    setHidden(this.root, false);
    const r = anchor.getBoundingClientRect();
    const w = this.root.offsetWidth, h = this.root.offsetHeight;
    this.root.style.left = `${Math.round(Math.max(4, Math.min(r.left, window.innerWidth - w - 4)))}px`;
    this.root.style.top = `${Math.round(r.bottom + 4 + h <= window.innerHeight ? r.bottom + 4 : Math.max(4, r.top - h - 4))}px`;
  }

  protected show(anchor: HTMLElement, opener: HTMLElement): void {
    this.opener = opener;
    opener.setAttribute('aria-expanded', 'true');
    this.place(anchor);
    (this.root.querySelector<HTMLElement>('.is-on[data-c], [data-c], button:not(:disabled)'))?.focus({ preventScroll: true });
  }

  close(refocus: boolean): void {
    if (this.root.hidden) return;
    setHidden(this.root, true);
    this.opener?.setAttribute('aria-expanded', 'false');
    if (refocus) this.opener?.focus({ preventScroll: true });
    this.opener = null;
  }

  private arrow(e: KeyboardEvent): void {
    const t = e.target as HTMLElement;
    const grid = t.closest<HTMLElement>('.fd-bgpop-grid');
    if (!grid || !t.matches('button')) return;
    const cells = Array.from(grid.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    const at = cells.indexOf(t as HTMLButtonElement);
    const cols = Number(grid.dataset.cols ?? 10);
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' ? cols : e.key === 'ArrowUp' ? -cols : 0;
    const next = cells[at + step];
    if (!step || !next) return;
    e.preventDefault();
    next.focus({ preventScroll: true });
  }
}

class BgPop extends Pop {
  private ed: Editor | null = null;
  private readonly alpha: HTMLInputElement;
  private readonly pct: HTMLInputElement;
  private readonly grid: HTMLElement;
  private readonly recent: HTMLElement;
  private theme: Theme | null = null;

  constructor() {
    super('fd-bgpop-bg', 'Slide background');
    this.root.innerHTML = `<div class="fd-pop-head">Theme colours</div><div class="fd-bgpop-grid" data-cols="10"></div>
<div class="fd-pop-head">Recent colours</div><div class="fd-bgpop-grid fd-bgpop-recent" data-cols="8">${recentHtml()}</div>
<div class="fd-bgpop-alpha"><span class="fd-bgpop-label" id="fd-bgpop-alpha-l">Opacity</span><input class="fd-slider" type="range" min="0" max="100" step="1" data-f="alpha" aria-labelledby="fd-bgpop-alpha-l"><label class="fd-bgpop-pct"><input class="fd-input" type="number" min="0" max="100" step="1" data-f="pct" aria-label="Opacity, percent"><span>%</span></label></div>
<div class="fd-pop-sep"></div>
<div class="fd-bgpop-acts" role="group" aria-label="More background options">
<button type="button" class="fd-bgpop-act" data-a="more">${icon('palette', 14)}<span>More colours...</span></button>
<button type="button" class="fd-bgpop-act" data-a="gradient">${icon('gradient', 14)}<span>Gradient</span></button>
<button type="button" class="fd-bgpop-act" data-a="picture">${icon('image', 14)}<span>Picture...</span></button>
<button type="button" class="fd-bgpop-act" data-a="pane">${icon('background', 14)}<span>Format Background...</span></button>
<button type="button" class="fd-bgpop-act" data-a="all">${icon('slides', 14)}<span>Apply to all slides</span></button>
<button type="button" class="fd-bgpop-act" data-a="reset">${icon('refresh', 14)}<span>Reset to layout</span></button>
</div>`;
    this.grid = q(this.root, '.fd-bgpop-grid');
    this.recent = q(this.root, '.fd-bgpop-recent');
    this.alpha = q<HTMLInputElement>(this.root, '[data-f="alpha"]');
    this.pct = q<HTMLInputElement>(this.root, '[data-f="pct"]');
    this.root.addEventListener('click', (e) => this.click(e));
    this.alpha.addEventListener('input', () => this.setAlpha(Number(this.alpha.value), true));
    this.alpha.addEventListener('change', () => this.setAlpha(Number(this.alpha.value), false));
    this.pct.addEventListener('change', () => this.setAlpha(Number(this.pct.value), false));
    this.pct.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.setAlpha(Number(this.pct.value), false); } });
    painters.add(() => { if (this.isOpen) this.paint(); });
  }

  open(anchor: HTMLElement, opener: HTMLElement, ed: Editor): void {
    if (this.isOpen && this.opener === opener) { this.close(true); return; }
    this.close(false);
    this.ed = ed;
    this.paint();
    this.show(anchor, opener);
  }

  private paint(): void {
    const ed = this.ed;
    if (!ed) return;
    const theme = editorTheme(ed);
    if (this.theme !== theme || !this.grid.childElementCount) {
      if (!this.grid.childElementCount) this.grid.innerHTML = swatchesHtml(theme);
      else paintSwatches(this.grid, theme);
      this.theme = theme;
    }
    paintRecent(this.recent, theme);
    const f = currentBg(ed);
    const cur = f && f.type === 'solid' ? JSON.stringify(baseColor(f.color)) : '';
    for (const b of Array.from(this.root.querySelectorAll<HTMLElement>('[data-c]'))) setClass(b, 'is-on', !!cur && b.dataset.c === cur);
    const a = String(Math.round(fillAlpha(f) * 100));
    setValue(this.alpha, a);
    setValue(this.pct, a);
    const slide = ed.holderKind === 'slide';
    setHidden(q(this.root, '[data-a="all"]'), !slide);
  }

  private setAlpha(v: number, live: boolean): void {
    const ed = this.ed;
    if (!ed || !Number.isFinite(v)) return;
    const n = Math.max(0, Math.min(100, Math.round(v)));
    setValue(this.pct, String(n));
    if (document.activeElement !== this.alpha) setValue(this.alpha, String(n));
    setBgAlpha(ed, n / 100, live);
  }

  private click(e: MouseEvent): void {
    const ed = this.ed;
    if (!ed) return;
    const t = e.target as HTMLElement;
    const sw = t.closest<HTMLElement>('[data-c]');
    if (sw?.dataset.c) {
      applyBgColor(ed, JSON.parse(sw.dataset.c) as Color, Number(this.alpha.value) / 100);
      this.close(true);
      return;
    }
    const a = t.closest<HTMLElement>('[data-a]')?.dataset.a;
    if (!a) return;
    const anchor = this.opener ?? this.root;
    if (a === 'more') { this.close(false); void moreColours(ed, anchor); return; }
    if (a === 'gradient') { const f = kindFill(ed, 'gradient'); if (f) applyBg(ed, f); this.close(false); ed.run('format-background'); return; }
    if (a === 'picture') { this.close(true); chooseBgPicture(ed); return; }
    if (a === 'pane') { this.close(false); ed.run('format-background'); return; }
    if (a === 'all') { bgToAll(ed); this.close(true); return; }
    if (a === 'reset') { resetBg(ed); this.paint(); }
  }
}

export async function moreColours(ed: Editor, anchor: HTMLElement): Promise<void> {
  const f = currentBg(ed);
  const theme = editorTheme(ed);
  const current = f && f.type === 'solid' ? f.color : withAlpha(fillColor(f), fillAlpha(f), theme);
  const c = await pickColor(anchor, theme, { current, opacity: true });
  if (c === undefined || c === null) return;
  applyBgColor(ed, c, alphaOf(c));
}

class SchemePop extends Pop {
  private ed: Editor | null = null;

  constructor() {
    super('fd-bgpop-schemes', 'Colour schemes');
    this.root.innerHTML = `<div class="fd-pop-head">Colour schemes</div><div class="fd-bgpop-schemes" role="listbox" aria-label="Colour schemes">${COLOUR_SCHEMES.map((s) => `<button type="button" class="fd-bgpop-scheme" role="option" aria-selected="false" data-scheme="${s.id}"><span class="fd-bgpop-chips">${['dk1', 'lt1', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map((k) => `<span style="background:${s.colors[k as keyof typeof s.colors]}"></span>`).join('')}</span><span class="fd-bgpop-sname">${s.label}</span></button>`).join('')}</div>
<div class="fd-pop-sep"></div><div class="fd-bgpop-acts"><button type="button" class="fd-bgpop-act" data-a="custom">${icon('palette', 14)}<span>Customize colours...</span></button></div>`;
    this.root.addEventListener('click', (e) => {
      const ed = this.ed;
      const t = e.target as HTMLElement;
      const s = t.closest<HTMLElement>('[data-scheme]')?.dataset.scheme;
      if (ed && s) { applyScheme(ed, s); this.close(true); return; }
      if (ed && t.closest('[data-a="custom"]')) { this.close(false); openDesignPanel(); }
    });
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const rows = Array.from(this.root.querySelectorAll<HTMLButtonElement>('[data-scheme]'));
      const at = rows.indexOf(document.activeElement as HTMLButtonElement);
      if (at < 0) return;
      e.preventDefault();
      rows[(at + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length]?.focus({ preventScroll: true });
    });
  }

  open(anchor: HTMLElement, opener: HTMLElement, ed: Editor): void {
    if (this.isOpen && this.opener === opener) { this.close(true); return; }
    this.close(false);
    this.ed = ed;
    const on = activeScheme(ed);
    for (const b of Array.from(this.root.querySelectorAll<HTMLElement>('[data-scheme]'))) { setClass(b, 'is-on', b.dataset.scheme === on); b.setAttribute('aria-selected', String(b.dataset.scheme === on)); }
    this.show(anchor, opener);
    this.root.querySelector<HTMLElement>('[data-scheme].is-on')?.focus({ preventScroll: true });
  }
}

function openDesignPanel(): void {
  const tab = document.querySelector<HTMLElement>('.fd-group-tab[data-tab="design"]');
  tab?.click();
  tab?.focus({ preventScroll: true });
}

let bgPop: BgPop | null = null;
let schemePop: SchemePop | null = null;

export function openBgPop(anchor: HTMLElement, opener: HTMLElement, ed: Editor): void {
  bgPop ??= new BgPop();
  bgPop.open(anchor, opener, ed);
}

export function bgSplit(getEd: () => Editor | null): HTMLElement {
  const node = el(`<span class="fd-rb-slot fd-bgsplit" role="group" aria-label="Background">
<button class="fd-bgsplit-main" type="button" data-label="Background"><span class="fd-rb-ic">${icon('background', 28)}</span><span class="fd-bgsplit-bar"></span></button>
<button class="fd-bgsplit-drop" type="button" aria-haspopup="dialog" aria-expanded="false" title="Background colour, opacity, gradient and picture" aria-label="Background options"><span class="fd-rb-lbl"><span>Background</span>${icon('chevronDown', 10)}</span></button>
</span>`);
  const main = q<HTMLButtonElement>(node, '.fd-bgsplit-main');
  const drop = q<HTMLButtonElement>(node, '.fd-bgsplit-drop');
  const bar = q(node, '.fd-bgsplit-bar');
  const paint = (): void => {
    const ed = getEd() ?? bound;
    setDisabled(main, !ed?.slide);
    setDisabled(drop, !ed?.slide);
    if (!ed) return;
    const theme = editorTheme(ed);
    const c = recentBgColors()[0];
    setStyleVar(bar, '--swatch', c ? colorCss(c, theme) : 'transparent');
    setClass(bar, 'is-empty', !c);
    const label = c ? `Apply ${colorLabel(c, theme)} to the slide background` : 'Choose a slide background colour';
    setTitle(main, label);
    main.setAttribute('aria-label', label);
  };
  painters.add(paint);
  paint();
  main.addEventListener('click', (e) => {
    e.stopPropagation();
    const ed = getEd() ?? bound;
    if (!ed) return;
    const c = recentBgColors()[0];
    if (!c) { openBgPop(node, drop, ed); return; }
    applyBgColor(ed, c, fillAlpha(currentBg(ed)));
    paintAll();
  });
  drop.addEventListener('click', (e) => {
    e.stopPropagation();
    const ed = getEd() ?? bound;
    if (ed) openBgPop(node, drop, ed);
  });
  return node;
}

export function schemesButton(getEd: () => Editor | null): HTMLElement {
  const node = el(`<span class="fd-rb-slot fd-bgschemes"><button class="fd-bgsplit-one" type="button" aria-haspopup="dialog" aria-expanded="false" title="Colour schemes for the theme" aria-label="Colours"><span class="fd-rb-ic">${icon('palette', 28)}</span><span class="fd-rb-lbl"><span>Colours</span>${icon('chevronDown', 10)}</span></button></span>`);
  const b = q<HTMLButtonElement>(node, 'button');
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    const ed = getEd() ?? bound;
    if (!ed) return;
    schemePop ??= new SchemePop();
    schemePop.open(node, b, ed);
  });
  painters.add(() => setDisabled(b, !(getEd() ?? bound)));
  return node;
}

export function variantsGallery(getEd: () => Editor | null): HTMLElement {
  const node = el(`<span class="fd-rb-slot fd-variants" role="group" aria-label="Variants">${THEME_VARIANTS.map((v) => `<button class="fd-variant" type="button" data-variant="${v.id}" title="${v.title}" aria-label="${v.label}"><span class="fd-variant-bg"><span class="fd-variant-title"></span><span class="fd-variant-dots"><span></span><span></span><span></span><span></span></span></span></button>`).join('')}</span>`);
  const paint = (): void => {
    const ed = getEd() ?? bound;
    if (!ed) return;
    const cur = themeColors(ed);
    for (const b of Array.from(node.querySelectorAll<HTMLElement>('[data-variant]'))) {
      const v = THEME_VARIANTS.find((x) => x.id === b.dataset.variant);
      if (!v) continue;
      const c = v.make(cur);
      setStyleVar(b, '--v-bg', c.lt1 ?? '#ffffff');
      setStyleVar(b, '--v-tx', c.dk1 ?? '#000000');
      ['accent1', 'accent2', 'accent3', 'accent4'].forEach((k, i) => setStyleVar(b, `--v-a${i + 1}`, c[k] ?? '#888888'));
    }
  };
  painters.add(paint);
  paint();
  node.addEventListener('click', (e) => {
    e.stopPropagation();
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-variant]')?.dataset.variant;
    const ed = getEd() ?? bound;
    if (id && ed) applyVariant(ed, id);
  });
  return node;
}

export function bgPainter(fn: () => void): () => void {
  painters.add(fn);
  return () => { painters.delete(fn); };
}

function visibleOpener(): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>('.fd-bgsplit-drop, .fd-bgrow [data-bg="pop"]'));
  return all.find((n) => n.offsetParent !== null && !n.closest('[hidden]')) ?? null;
}

let lastMenuAt = { x: 0, y: 0, t: 0 };
document.addEventListener('contextmenu', (e) => { lastMenuAt = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
let pointAnchor: HTMLElement | null = null;

function anchorAt(x: number, y: number): HTMLElement {
  pointAnchor ??= el('<span class="fd-bgpop-point" aria-hidden="true"></span>');
  if (!pointAnchor.isConnected) document.getElementById('overlay-root')?.appendChild(pointAnchor);
  pointAnchor.style.left = `${Math.round(x)}px`;
  pointAnchor.style.top = `${Math.round(y)}px`;
  return pointAnchor;
}

function menuAnchor(): { anchor: HTMLElement; opener: HTMLElement } {
  const focus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
  if (Date.now() - lastMenuAt.t < 6000) { const a = anchorAt(lastMenuAt.x, lastMenuAt.y); return { anchor: a, opener: focus ?? a }; }
  const at = visibleOpener();
  if (at) return { anchor: at, opener: at };
  const r = document.querySelector('.fd-stage')?.getBoundingClientRect();
  const a = anchorAt(r ? r.left + r.width / 2 - 134 : 80, r ? r.top + 12 : 80);
  return { anchor: a, opener: focus ?? a };
}

export function registerBgCommands(cmds: Commands, E: () => Editor | null): void {
  const has = (): boolean => !!E()?.slide;
  const inSlides = (): boolean => { const ed = E(); return !!ed?.slide && ed.holderKind === 'slide'; };
  cmds.add(
    {
      id: 'slide-background', label: 'Slide Background...', icon: 'background', enabled: has, group: 'Design', mutates: true,
      description: 'Set the background colour and its opacity for the selected slides, or for every slide.',
      when: 'Use when a slide, or every slide, needs a plain background colour, optionally see-through.',
      params: {
        color: { type: 'string', format: 'color', description: 'Colour', required: true, example: '#1D5BD8 or accent2' },
        opacity: { type: 'number', description: 'Opacity (%)', min: 0, max: 100, example: '100' },
        all: { type: 'boolean', description: 'Apply to all slides' },
      },
      run: (p) => {
        const ed = E();
        if (!ed?.slide) throw new Error('Open a slide first.');
        if (!p) {
          const { anchor, opener } = menuAnchor();
          requestAnimationFrame(() => openBgPop(anchor, opener, ed));
          return undefined;
        }
        const color = p.color as Color;
        const a = typeof p.opacity === 'number' ? Math.max(0, Math.min(100, p.opacity)) / 100 : alphaOf(color);
        if (p.all === true && ed.holderKind === 'slide') {
          rememberBgColor(baseColor(color));
          applyBg(ed, { type: 'solid', color: withAlpha(color, a, editorTheme(ed)) }, { all: true });
        } else applyBgColor(ed, color, a);
        return `Background is now ${String(p.color)}${a < 1 ? ` at ${Math.round(a * 100)}% opacity` : ''}${p.all === true ? ' on every slide' : ''}.`;
      },
    },
    { id: 'background-all', label: 'Apply Background to All Slides', icon: 'slides', enabled: inSlides, group: 'Design', mutates: true, when: 'Use when every slide should share the current slide\'s background.', run: () => { const ed = E(); if (ed) bgToAll(ed); } },
    { id: 'background-reset', label: 'Reset Background', icon: 'refresh', enabled: has, group: 'Design', mutates: true, when: 'Use when the selected slides should go back to their layout\'s background.', run: () => { const ed = E(); if (ed) resetBg(ed); } },
    { id: 'background-picture', label: 'Background Picture...', icon: 'image', enabled: has, group: 'Design', mutates: true, when: 'Use when a picture from this computer should fill the slide background.', run: () => { const ed = E(); if (ed) chooseBgPicture(ed); } },
    ...COLOUR_SCHEMES.map((s): Command => ({ id: `theme-colours-${s.id}`, label: `Colours: ${s.label}`, icon: 'palette', enabled: () => !!E(), group: 'Design', mutates: true, when: `Use when the theme should take the ${s.label} colour scheme on every slide of this master.`, run: () => { const ed = E(); if (ed) applyScheme(ed, s.id); } })),
    ...THEME_VARIANTS.map((v): Command => ({ id: `theme-variant-${v.id}`, label: `Variant: ${v.label}`, icon: 'theme', enabled: () => !!E(), group: 'Design', mutates: true, when: `Use when you want to ${v.title.charAt(0).toLowerCase()}${v.title.slice(1)}.`, run: () => { const ed = E(); if (ed) applyVariant(ed, v.id); } })),
  );
}
