import { onSelectedText } from './browser-menu';
import type { Commands } from './commands';
import { el, setHidden, setText } from './dom';
import { PopupMenu } from './menu';
import { PanelGroup } from './panel-group';
import { PanelSizes } from './panel-sizes';

const ORDER = 'formdeck.panelOrder';
const CUSTOM = 'formdeck.customGroups';
const HOMES = 'formdeck.tabHomes';
const MENU = ['panel-move-up', 'panel-move-down', '-', 'panel-layout-reset'];

interface Custom { id: string; label: string }
interface Gap { before: HTMLElement | null; y: number }

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') as unknown; } catch { return null; }
}
function write(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { return; }
}
function forget(key: string): void {
  try { localStorage.removeItem(key); } catch { return; }
}
function customs(): Custom[] {
  const v = read(CUSTOM);
  return Array.isArray(v) ? v.filter((g): g is Custom => !!g && typeof g.id === 'string' && /^g[0-9a-z]+$/.test(g.id) && typeof g.label === 'string') : [];
}

export class PanelDock {
  private readonly marker = el('<div class="fd-panel-marker" aria-hidden="true" hidden></div>');
  private readonly menu: PopupMenu;
  private readonly sizes: PanelSizes;
  private readonly defaults: { order: string[]; homes: Record<string, string> };
  private drag: { g: PanelGroup; x0: number; y0: number; moving: boolean; at: Gap | null; ghost: HTMLElement | null } | null = null;
  private menuGroup: PanelGroup | null = null;
  private quiet = false;

  constructor(private readonly host: HTMLElement, commands: Commands) {
    this.defaults = { order: this.ids(), homes: this.homes() };
    host.appendChild(this.marker);
    for (const c of customs()) if (!PanelGroup.all.has(c.id)) new PanelGroup(host, c.id, [], c.label);
    PanelGroup.locked = () => !!host.closest('.is-view-only');
    this.quiet = true;
    PanelGroup.restoreHomes();
    this.dropEmpty();
    this.quiet = false;
    this.applyOrder(this.savedOrder());
    this.sizes = new PanelSizes(host);
    this.menu = new PopupMenu(commands, null, true);
    this.menu.onClose = () => { setTimeout(() => { this.menuGroup = null; }, 0); };
    PanelGroup.onMoved = () => { this.dropEmpty(); this.save(); };
    PanelGroup.onGapHint = (x, y, many) => this.gapHint(x, y, many);
    PanelGroup.onDetach = (tid, from, x, y) => this.detach(tid, from, x, y);
    host.addEventListener('pointerdown', (e) => this.down(e));
    host.addEventListener('keydown', (e) => this.key(e));
    host.addEventListener('contextmenu', (e) => this.context(e));
    commands.add(
      { id: 'panel-move-up', label: 'Move Panel Group Up', enabled: () => this.canStep(-1), run: () => { const g = this.target(); if (g) this.step(g, -1); } },
      { id: 'panel-move-down', label: 'Move Panel Group Down', enabled: () => this.canStep(1), run: () => { const g = this.target(); if (g) this.step(g, 1); } },
      { id: 'panel-layout-reset', label: 'Reset Panel Layout', run: () => this.reset() },
    );
  }

  private groups(): PanelGroup[] {
    return [...this.host.children].map((c) => PanelGroup.all.get((c as HTMLElement).dataset.group ?? '')).filter((g): g is PanelGroup => !!g && g.root.parentElement === this.host);
  }
  private ids(): string[] { return this.groups().map((g) => g.id); }
  private homes(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const g of this.groups()) for (const tid of g.tabIds) out[tid] = g.id;
    return out;
  }
  private shown(): PanelGroup[] {
    return this.groups().filter((g) => !g.root.hidden && !g.root.classList.contains('is-empty') && g.root.getClientRects().length > 0);
  }
  private savedOrder(): string[] {
    const v = read(ORDER);
    return Array.isArray(v) ? v.filter((id): id is string => typeof id === 'string') : [];
  }

  private applyOrder(saved: readonly string[]): void {
    const have = this.ids();
    if (!saved.length) return;
    const want = saved.filter((id) => have.includes(id));
    const def = this.defaults.order;
    for (const id of have) {
      if (want.includes(id)) continue;
      const i = def.indexOf(id), prev = i > 0 ? def.slice(0, i).reverse().find((p) => want.includes(p)) : undefined;
      want.splice(prev ? want.indexOf(prev) + 1 : i === 0 ? 0 : want.length, 0, id);
    }
    if (want.every((id, i) => have[i] === id)) return;
    for (const id of want) { const s = PanelGroup.all.get(id)?.root; if (s) this.put(s, this.marker); }
  }

  private put(node: HTMLElement, ref: Node | null): void {
    if (typeof this.host.moveBefore === 'function' && node.isConnected && this.host.isConnected) this.host.moveBefore(node, ref); else this.host.insertBefore(node, ref);
  }

  private save(): void {
    if (this.quiet) return;
    write(ORDER, this.ids());
  }

  private dropEmpty(): void {
    const keep = customs().filter((c) => { const g = PanelGroup.all.get(c.id); if (g && g.size > 0) return true; g?.remove(); return false; });
    if (keep.length) write(CUSTOM, keep); else forget(CUSTOM);
  }

  private gapAt(x: number, y: number): Gap | null {
    const r = this.host.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    const shown = this.shown();
    if (!shown.length) return { before: null, y: r.top };
    let best: Gap = { before: shown[0].root, y: shown[0].root.getBoundingClientRect().top }, dist = Infinity;
    for (let i = 0; i <= shown.length; i++) {
      const gy = i < shown.length ? shown[i].root.getBoundingClientRect().top : shown[shown.length - 1].root.getBoundingClientRect().bottom;
      const d = Math.abs(y - gy);
      if (d < dist) { dist = d; best = { before: i < shown.length ? shown[i].root : null, y: gy }; }
    }
    return best;
  }

  private placeMarker(at: Gap, label: string): void {
    const top = Math.max(0, Math.min(this.host.scrollHeight - 4, Math.round(at.y - this.host.getBoundingClientRect().top + this.host.scrollTop - 2)));
    if (this.marker.dataset.label !== label) this.marker.dataset.label = label;
    this.marker.classList.toggle('is-top', top - this.host.scrollTop < 14);
    const tf = `translateY(${top}px)`;
    if (this.marker.style.transform !== tf) this.marker.style.transform = tf;
    setHidden(this.marker, false);
  }

  private gapHint(x: number | null, y: number, many: boolean): void {
    const at = x === null ? null : this.gapAt(x, y);
    if (at) this.placeMarker(at, many ? 'New group' : 'Move here'); else if (!this.drag) setHidden(this.marker, true);
  }

  private detach(tid: string, from: PanelGroup, x: number, y: number): boolean {
    const at = this.gapAt(x, y);
    if (!at) return false;
    if (from.shownTabs < 2) { this.moveGroup(from, at.before); return false; }
    const id = `g${Date.now().toString(36)}`, label = from.labelOf(tid);
    const g = new PanelGroup(this.host, id, [], label);
    write(CUSTOM, [...customs(), { id, label }]);
    this.put(g.root, at.before ?? this.after(this.shown().at(-1)?.root ?? null));
    PanelGroup.moveTab(tid, from, g);
    this.sizes.split(from, g);
    return true;
  }

  private after(node: HTMLElement | null): Node | null { return node ? node.nextSibling : this.marker; }

  private moveGroup(g: PanelGroup, before: HTMLElement | null): void {
    const ref = before ?? this.after(this.shown().at(-1)?.root ?? null);
    if (ref === g.root || ref === g.root.nextSibling) return;
    const focus = document.activeElement as HTMLElement | null;
    this.put(g.root, ref);
    if (focus && g.root.contains(focus) && document.activeElement !== focus) focus.focus({ preventScroll: true });
    this.save();
  }

  private groupOf(t: EventTarget | null): PanelGroup | null {
    const head = (t as HTMLElement | null)?.closest?.('.fd-group-head');
    const sec = head?.parentElement;
    return sec && sec.parentElement === this.host ? PanelGroup.all.get(sec.dataset.group ?? '') ?? null : null;
  }

  private down(e: PointerEvent): void {
    const t = e.target as HTMLElement;
    const g = this.groupOf(t);
    if (!g || e.button !== 0 || this.drag || PanelGroup.locked() || t.closest('.fd-group-tab, button, input, select, textarea')) return;
    this.drag = { g, x0: e.clientX, y0: e.clientY, moving: false, at: null, ghost: null };
    document.addEventListener('pointermove', this.onMove, true);
    document.addEventListener('pointerup', this.onUp, true);
    document.addEventListener('pointercancel', this.onCancel, true);
    document.addEventListener('keydown', this.onEsc, true);
  }

  private readonly onMove = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d) return;
    if ((e.buttons & 1) === 0) { this.end(); return; }
    if (!d.moving && Math.abs(e.clientY - d.y0) < 5 && Math.abs(e.clientX - d.x0) < 5) return;
    if (!d.moving) {
      d.moving = true;
      d.g.root.classList.add('is-dragging');
      d.ghost = el('<div class="fd-panel-ghost" aria-hidden="true"></div>');
      setText(d.ghost, d.g.labelOf(d.g.current));
      document.body.appendChild(d.ghost);
    }
    e.preventDefault();
    if (d.ghost) d.ghost.style.transform = `translate3d(${Math.round(e.clientX + 12)}px, ${Math.round(e.clientY + 10)}px, 0)`;
    d.at = this.gapAt(e.clientX, e.clientY);
    if (d.at) this.placeMarker(d.at, 'Move here'); else setHidden(this.marker, true);
  };
  private readonly onUp = (): void => {
    const d = this.drag;
    this.end();
    if (d?.moving && d.at) this.moveGroup(d.g, d.at.before);
  };
  private readonly onCancel = (): void => this.end();
  private readonly onEsc = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || !this.drag) return;
    e.preventDefault();
    e.stopPropagation();
    this.end();
  };

  private end(): void {
    const d = this.drag;
    this.drag = null;
    document.removeEventListener('pointermove', this.onMove, true);
    document.removeEventListener('pointerup', this.onUp, true);
    document.removeEventListener('pointercancel', this.onCancel, true);
    document.removeEventListener('keydown', this.onEsc, true);
    d?.ghost?.remove();
    d?.g.root.classList.remove('is-dragging');
    setHidden(this.marker, true);
  }

  private key(e: KeyboardEvent): void {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    const g = this.groupOf(e.target);
    if (!g || PanelGroup.locked()) return;
    e.preventDefault();
    e.stopPropagation();
    this.step(g, e.key === 'ArrowUp' ? -1 : 1);
  }

  private neighbour(g: PanelGroup, dir: -1 | 1): PanelGroup | null {
    const shown = this.shown(), i = shown.indexOf(g);
    return i < 0 ? null : shown[i + dir] ?? null;
  }
  private canStep(dir: -1 | 1): boolean { const g = this.target(); return !!g && !!this.neighbour(g, dir); }

  private step(g: PanelGroup, dir: -1 | 1): void {
    const n = this.neighbour(g, dir);
    if (!n) return;
    this.put(n.root, dir < 0 ? g.root.nextSibling : g.root);
    this.save();
    g.root.scrollIntoView({ block: 'nearest' });
  }

  private target(): PanelGroup | null {
    if (this.menuGroup) return this.menuGroup;
    const a = document.activeElement as HTMLElement | null;
    const sec = a && this.host.contains(a) ? a.closest<HTMLElement>('.fd-group') : null;
    return sec ? PanelGroup.all.get(sec.dataset.group ?? '') ?? null : null;
  }

  private context(e: MouseEvent): void {
    const g = this.groupOf(e.target);
    if (!g || PanelGroup.locked() || onSelectedText(e)) return;
    e.preventDefault();
    this.menuGroup = g;
    this.menu.setItems(MENU);
    this.menu.openAt(e.clientX, e.clientY);
  }

  private reset(): void {
    this.quiet = true;
    PanelGroup.resetHomes(this.defaults.homes);
    this.dropEmpty();
    forget(ORDER);
    forget(HOMES);
    forget(CUSTOM);
    this.applyOrder(this.defaults.order);
    PanelGroup.resetStates();
    this.sizes.reset();
    this.quiet = false;
  }
}

export function installPanelDock(host: HTMLElement, commands: Commands): PanelDock {
  return new PanelDock(host, commands);
}
