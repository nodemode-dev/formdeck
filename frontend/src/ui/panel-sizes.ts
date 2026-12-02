import { el, setHidden, setStyleVar } from './dom';
import { PanelGroup } from './panel-group';

const KEY = 'formdeck.panelHeights';
const MIN = 84;
const STEP = 16;
const BIG = 64;

function grow(fraction: number): string { return String(+(fraction * 100).toFixed(3)); }

function readHeights(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown;
    if (!v || typeof v !== 'object') return {};
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]) && e[1] > 0));
  } catch { return {}; }
}

export class PanelSizes {
  private fr: Record<string, number> = readHeights();
  private readonly handles = new WeakMap<HTMLElement, HTMLElement>();
  private readonly watch = new MutationObserver(() => this.sync());
  private drag: { a: PanelGroup; b: PanelGroup; y0: number; ha: number; hb: number; sum: number; handle: HTMLElement } | null = null;

  constructor(private readonly host: HTMLElement) {
    new MutationObserver(() => this.sync()).observe(host, { childList: true });
    this.apply();
    this.sync();
  }

  private groups(): PanelGroup[] {
    return [...this.host.children].map((c) => PanelGroup.all.get((c as HTMLElement).dataset.group ?? '')).filter((g): g is PanelGroup => !!g && g.root.parentElement === this.host);
  }
  private shown(g: PanelGroup): boolean { return !g.root.hidden && !g.root.classList.contains('is-empty') && g.root.getClientRects().length > 0; }
  private open(g: PanelGroup): boolean { return this.shown(g) && !g.root.classList.contains('is-min'); }
  private height(g: PanelGroup): number { return g.root.getBoundingClientRect().height; }

  private handleOf(g: PanelGroup): HTMLElement {
    let h = this.handles.get(g.root);
    if (h) return h;
    h = el('<div class="fd-group-split" role="separator" aria-orientation="horizontal" tabindex="0" aria-label="Resize panel groups" title="Drag to resize the groups, double-click to reset" aria-valuemin="0" aria-valuemax="100" hidden></div>');
    const handle = h;
    handle.addEventListener('pointerdown', (e) => this.down(e, handle));
    handle.addEventListener('keydown', (e) => this.key(e, handle));
    handle.addEventListener('dblclick', () => this.resetPair(handle));
    g.root.appendChild(handle);
    this.handles.set(g.root, handle);
    this.watch.observe(g.root, { attributes: true, attributeFilter: ['class', 'hidden'] });
    return handle;
  }

  private pairOf(handle: HTMLElement): [PanelGroup, PanelGroup] | null {
    const shown = this.groups().filter((g) => this.shown(g));
    const i = shown.findIndex((g) => g.root === handle.parentElement);
    const a = shown[i], b = shown[i + 1];
    return a && b && this.open(a) && this.open(b) ? [a, b] : null;
  }

  sync(): void {
    if (this.drag) return;
    const all = this.groups(), shown = all.filter((g) => this.shown(g));
    for (const g of all) {
      const h = this.handleOf(g), i = shown.indexOf(g), next = i >= 0 ? shown[i + 1] : undefined;
      const on = !!next && this.open(g) && this.open(next);
      setHidden(h, !on);
      if (on && next) this.value(h, this.height(g), this.height(next));
    }
    this.apply();
  }

  private value(h: HTMLElement, a: number, b: number): void {
    const v = String(Math.round((100 * a) / Math.max(1, a + b)));
    if (h.getAttribute('aria-valuenow') !== v) h.setAttribute('aria-valuenow', v);
  }

  private apply(): void {
    const ids = Object.keys(this.fr), sized = ids.length > 0;
    this.host.classList.toggle('is-sized', sized);
    const known = ids.filter((id) => PanelGroup.all.has(id));
    const mean = known.length ? known.reduce((s, id) => s + this.fr[id], 0) / known.length : 1;
    for (const g of this.groups()) {
      if (!sized) { if (g.root.style.getPropertyValue('--fd-grow')) g.root.style.removeProperty('--fd-grow'); continue; }
      setStyleVar(g.root, '--fd-grow', grow(this.fr[g.id] ?? mean));
    }
  }

  private ensure(): void {
    if (this.host.classList.contains('is-sized')) return;
    const open = this.groups().filter((g) => this.open(g));
    const total = open.reduce((s, g) => s + this.height(g), 0) || 1;
    for (const g of open) this.fr[g.id] = this.height(g) / total;
    this.apply();
  }

  private save(): void {
    const sum = Object.values(this.fr).reduce((s, v) => s + v, 0) || 1;
    for (const id of Object.keys(this.fr)) this.fr[id] = +(this.fr[id] / sum).toFixed(5);
    try { localStorage.setItem(KEY, JSON.stringify(this.fr)); } catch { return; }
    this.apply();
  }

  private set(a: PanelGroup, b: PanelGroup, ha: number, hb: number, handle: HTMLElement): void {
    const minA = Math.min(MIN, ha + hb - MIN), total = ha + hb;
    const fa = this.fr[a.id] ?? 0, fb = this.fr[b.id] ?? 0, sum = fa + fb || 1;
    const na = Math.max(minA, Math.min(total - MIN, ha));
    this.fr[a.id] = (sum * na) / total;
    this.fr[b.id] = sum - this.fr[a.id];
    setStyleVar(a.root, '--fd-grow', grow(this.fr[a.id]));
    setStyleVar(b.root, '--fd-grow', grow(this.fr[b.id]));
    this.value(handle, na, total - na);
  }

  private down(e: PointerEvent, handle: HTMLElement): void {
    if (e.button !== 0 || PanelGroup.locked()) return;
    const pair = this.pairOf(handle);
    if (!pair) return;
    e.preventDefault();
    this.ensure();
    const [a, b] = pair, ha = this.height(a), hb = this.height(b);
    this.drag = { a, b, y0: e.clientY, ha, hb, sum: ha + hb, handle };
    handle.classList.add('is-dragging');
    handle.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent): void => { const d = this.drag; if (d) this.set(d.a, d.b, d.ha + ev.clientY - d.y0, d.sum - (d.ha + ev.clientY - d.y0), d.handle); };
    const up = (): void => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      handle.classList.remove('is-dragging');
      this.drag = null;
      this.save();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  }

  private key(e: KeyboardEvent, handle: HTMLElement): void {
    if (e.altKey || e.ctrlKey || e.metaKey || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    const pair = this.pairOf(handle);
    if (!pair) return;
    e.preventDefault();
    e.stopPropagation();
    this.ensure();
    const [a, b] = pair, ha = this.height(a), hb = this.height(b), total = ha + hb;
    const step = e.shiftKey ? BIG : STEP;
    const na = e.key === 'Home' ? MIN : e.key === 'End' ? total - MIN : ha + (e.key === 'ArrowUp' ? -step : step);
    this.set(a, b, na, total - na, handle);
    this.save();
  }

  private resetPair(handle: HTMLElement): void {
    const pair = this.pairOf(handle);
    if (!pair || !this.host.classList.contains('is-sized')) return;
    const [a, b] = pair;
    this.host.classList.remove('is-sized');
    const da = this.height(a), db = this.height(b);
    this.host.classList.add('is-sized');
    const fa = this.fr[a.id] ?? 0, fb = this.fr[b.id] ?? 0, sum = fa + fb || 1;
    this.fr[a.id] = (sum * da) / Math.max(1, da + db);
    this.fr[b.id] = sum - this.fr[a.id];
    this.save();
    this.value(handle, da, db);
  }

  split(from: PanelGroup, to: PanelGroup): void {
    const f = this.fr[from.id];
    if (!f) return;
    this.fr[from.id] = f / 2;
    this.fr[to.id] = f / 2;
    this.save();
  }

  reset(): void {
    this.fr = {};
    try { localStorage.removeItem(KEY); } catch { void 0; }
    this.apply();
    this.sync();
  }
}
