import { el, q, setClass, setDisabled, setText } from './dom';
import { icon } from './icons';
import type { Commands } from './commands';

export type MenuItem = string | '-' | SubMenu;
export interface SubMenu { label: string; items: MenuItem[] }
const isSub = (i: MenuItem): i is SubMenu => typeof i === 'object';
const MENU_SHARE = 0.75, MENU_PAD = 4;
export const menuCap = (top: number): number => Math.max(0, Math.min(Math.floor(window.innerHeight * MENU_SHARE), Math.floor(window.innerHeight - top - MENU_PAD)));
export const barFloor = (): number => { const r = document.querySelector('.fd-menubar')?.getBoundingClientRect(); return r && r.height > 0 ? r.bottom + MENU_PAD : MENU_PAD; };
export const MENU_CARD = '<div class="fd-menu" role="menu" hidden><div class="fd-menu-list" role="none"></div><div class="fd-menu-more" aria-hidden="true"><svg viewBox="0 0 12 8"><path d="M1.5 1.5 6 6l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>';

export function moreHint(panel: HTMLElement, list: HTMLElement, instant = false): void {
  const more = !panel.hidden && list.scrollHeight - list.clientHeight - list.scrollTop > 1;
  if (instant) setClass(panel, 'no-fade', true);
  setClass(panel, 'has-more', more);
  if (instant) { void getComputedStyle(panel.lastElementChild ?? panel).opacity; setClass(panel, 'no-fade', false); }
}

const AIM_MS = 260;
let px = NaN, py = NaN, tracking = false;

function track(): void {
  if (tracking) return;
  tracking = true;
  document.addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; }, { capture: true, passive: true });
}

interface Pt { x: number; y: number }

function cameFrom(e: PointerEvent): Pt | null {
  return e.pointerType === 'mouse' && !Number.isNaN(px) ? { x: px, y: py } : null;
}

function within(a: Pt, e: PointerEvent, r: DOMRect): boolean {
  const pad = 8;
  const [b, c]: Pt[] = r.top >= a.y ? [{ x: r.left - pad, y: r.top }, { x: r.right + pad, y: r.top }]
    : r.left >= a.x ? [{ x: r.left, y: r.top - pad }, { x: r.left, y: r.bottom + pad }]
    : r.right <= a.x ? [{ x: r.right, y: r.top - pad }, { x: r.right, y: r.bottom + pad }] : [a, a];
  const side = (p: Pt, q: Pt): number => (e.clientX - q.x) * (p.y - q.y) - (p.x - q.x) * (e.clientY - q.y);
  const d = [side(a, b), side(b, c), side(c, a)];
  return b !== a && !(d.some((v) => v < 0) && d.some((v) => v > 0));
}

export class PopupMenu {
  readonly panel: HTMLElement;
  private readonly list: HTMLElement;
  private rows: Array<{ id: string; node: HTMLButtonElement }> = [];
  private subs: Array<{ sub: SubMenu; node: HTMLButtonElement; menu: PopupMenu }> = [];
  private seps: HTMLElement[] = [];
  private key = '';
  private openSub: PopupMenu | null = null;
  private subTop = 0;
  private aim = 0;
  private from: Pt | null = null;
  private floor: number | null = null;
  private back: HTMLElement | null = null;
  onClose: (() => void) | null = null;

  constructor(private readonly commands: Commands, private readonly parent: PopupMenu | null = null, standalone = false) {
    track();
    this.panel = el(MENU_CARD);
    this.list = q(this.panel, '.fd-menu-list');
    document.getElementById('overlay-root')?.appendChild(this.panel);
    this.panel.addEventListener('contextmenu', (e) => e.preventDefault());
    this.list.addEventListener('scroll', () => { if (this.list.scrollTop !== this.subTop) this.closeSub(); this.showMore(); }, { passive: true });
    if (standalone) document.addEventListener('pointerdown', (e) => { if (this.isOpen && !this.contains(e.target as Node)) this.close(); }, true);
    if (standalone) window.addEventListener('keydown', (e) => this.escape(e), true);
  }

  private escape(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !this.isOpen) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (this.openSub?.isOpen) { this.closeSub(); return; }
    const back = this.back;
    this.close();
    if (back?.isConnected) back.focus({ preventScroll: true });
  }

  get isOpen(): boolean { return !this.panel.hidden; }

  contains(t: Node): boolean { return this.panel.contains(t) || !!this.openSub?.contains(t); }

  setItems(items: MenuItem[]): void {
    const key = JSON.stringify(items);
    if (key === this.key) return;
    this.key = key;
    this.closeSub();
    for (const s of this.subs) s.menu.panel.remove();
    this.list.textContent = '';
    this.rows = [];
    this.subs = [];
    this.seps = [];
    this.panel.classList.toggle('has-checks', items.some((i) => typeof i === 'string' && i !== '-' && !!this.commands.get(i)?.checked));
    for (const item of items) {
      if (item === '-') { const s = el('<div class="fd-menu-sep"></div>'); this.seps.push(s); this.list.appendChild(s); continue; }
      if (isSub(item)) {
        const node = el<HTMLButtonElement>(`<button class="fd-menu-item fd-menu-sub" role="menuitem" aria-haspopup="menu" type="button"><span class="fd-menu-check"></span><span class="fd-menu-label"></span><span class="fd-menu-keys">${icon('chevronRight', 12)}</span></button>`);
        setText(q(node, '.fd-menu-label'), item.label);
        node.dataset.sub = item.label.toLowerCase();
        const menu = new PopupMenu(this.commands, this);
        menu.setItems(item.items);
        node.addEventListener('pointerenter', (e) => this.hover(e, node, () => this.showSub(menu, node), true));
        node.addEventListener('pointermove', (e) => this.hover(e, node, () => this.showSub(menu, node), false));
        node.addEventListener('click', () => this.showSub(menu, node));
        this.subs.push({ sub: item, node, menu });
        this.list.appendChild(node);
        continue;
      }
      const cmd = this.commands.get(item);
      if (!cmd) continue;
      const node = el<HTMLButtonElement>(`<button class="fd-menu-item" role="menuitem" type="button"><span class="fd-menu-check">${icon('check', 14)}</span><span class="fd-menu-label"></span><span class="fd-menu-keys"></span></button>`);
      setText(q(node, '.fd-menu-keys'), this.commands.keyLabel(cmd));
      node.dataset.cmd = item;
      node.addEventListener('pointerenter', (e) => this.hover(e, node, () => this.closeSub(), true));
      node.addEventListener('pointermove', (e) => this.hover(e, node, () => this.closeSub(), false));
      node.addEventListener('click', () => { this.root().close(); this.commands.run(item); });
      this.rows.push({ id: item, node });
      this.list.appendChild(node);
    }
  }

  private root(): PopupMenu { let m: PopupMenu = this; while (m.parent) m = m.parent; return m; }

  private hover(e: PointerEvent, row: HTMLElement, act: () => void, entered: boolean): void {
    const sub = this.openSub;
    if (!sub?.isOpen) { if (entered) act(); return; }
    if (entered) this.from = cameFrom(e);
    window.clearTimeout(this.aim);
    if (!this.from || !within(this.from, e, sub.panel.getBoundingClientRect())) { act(); return; }
    this.aim = window.setTimeout(() => { if (row.matches(':hover')) act(); }, AIM_MS);
  }

  private showSub(menu: PopupMenu, row: HTMLElement): void {
    if (this.openSub === menu && menu.isOpen) return;
    this.closeSub();
    this.openSub = menu;
    this.subTop = this.list.scrollTop;
    setClass(row, 'is-open', true);
    menu.onClose = () => setClass(row, 'is-open', false);
    const r = row.getBoundingClientRect();
    menu.openBeside(r);
  }

  private closeSub(): void {
    const s = this.openSub;
    this.openSub = null;
    s?.close();
  }

  openAt(x: number, y: number, below = false): void {
    if (this.panel.hidden) { const a = document.activeElement; this.back = a instanceof HTMLElement && a !== document.body && !this.panel.contains(a) ? a : null; }
    const floor = below ? y : barFloor();
    this.floor = floor;
    this.refresh();
    this.panel.style.visibility = 'hidden';
    this.panel.style.maxHeight = `${menuCap(floor)}px`;
    this.panel.hidden = false;
    this.list.scrollTop = 0;
    const w = this.panel.offsetWidth, h = this.panel.offsetHeight;
    const fitsRight = x + w <= window.innerWidth - 4, fitsBelow = y + h <= window.innerHeight - 4;
    const left = Math.max(4, Math.min(fitsRight ? x : x - w, window.innerWidth - w - 4));
    const top = below ? y : Math.max(floor, Math.min(fitsBelow ? y : y - h, window.innerHeight - h - 4));
    this.panel.style.left = `${Math.round(left)}px`;
    this.panel.style.top = `${Math.round(top)}px`;
    this.showMore(true);
    this.panel.style.visibility = '';
  }

  private openBeside(row: DOMRect): void {
    this.refresh();
    this.panel.style.visibility = 'hidden';
    this.panel.hidden = false;
    const floor = this.root().floor, pad = MENU_PAD;
    this.panel.style.maxHeight = floor === null ? '' : `${menuCap(floor)}px`;
    this.list.scrollTop = 0;
    const w = this.panel.offsetWidth, h = this.panel.offsetHeight;
    const right = row.right - 2, left = row.left - w + 2;
    const x = right + w <= window.innerWidth - pad ? right : Math.max(pad, left);
    const y = Math.max(floor ?? pad, Math.min(row.top - pad, window.innerHeight - h - pad));
    this.panel.style.left = `${Math.round(x)}px`;
    this.panel.style.top = `${Math.round(y)}px`;
    this.showMore(true);
    this.panel.style.visibility = '';
  }

  private showMore(instant = false): void { moreHint(this.panel, this.list, instant); }

  private refresh(): void {
    for (const r of this.rows) {
      const cmd = this.commands.get(r.id);
      if (!cmd) continue;
      setText(q(r.node, '.fd-menu-label'), this.commands.label(cmd));
      setDisabled(r.node, !this.commands.enabled(cmd));
      setClass(r.node, 'is-checked', !!cmd.checked?.());
    }
  }

  close(): void {
    window.clearTimeout(this.aim);
    this.closeSub();
    if (this.panel.hidden) return;
    this.panel.hidden = true;
    this.onClose?.();
  }
}

export interface MenuDef { label: string; items: MenuItem[] | (() => MenuItem[]) }

const itemsOf = (def: MenuDef): MenuItem[] => (typeof def.items === 'function' ? def.items() : def.items);

export class MenuBar {
  private readonly menus: Array<{ btn: HTMLButtonElement; menu: PopupMenu; def: MenuDef }> = [];
  private openIndex = -1;
  private aim = 0;
  private from: Pt | null = null;

  constructor(host: HTMLElement, commands: Commands, defs: MenuDef[]) {
    defs.forEach((def, i) => {
      const btn = el<HTMLButtonElement>('<button class="fd-menu-btn" type="button" aria-haspopup="menu"></button>');
      btn.textContent = def.label;
      btn.dataset.menu = def.label.toLowerCase();
      host.appendChild(btn);
      const menu = new PopupMenu(commands);
      menu.setItems(itemsOf(def));
      menu.onClose = () => { if (this.openIndex === i) { this.openIndex = -1; setClass(btn, 'is-open', false); } };
      btn.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; e.preventDefault(); if (this.openIndex === i) this.close(); else this.open(i); });
      btn.addEventListener('pointerenter', (e) => this.over(i, e, true));
      btn.addEventListener('pointermove', (e) => this.over(i, e, false));
      this.menus.push({ btn, menu, def });
    });
    document.addEventListener('pointerdown', (e) => {
      if (this.openIndex < 0) return;
      const m = this.menus[this.openIndex];
      const t = e.target as Node;
      if (!m.menu.contains(t) && !m.btn.contains(t)) this.close();
    }, true);
    window.addEventListener('blur', () => this.close());
    window.addEventListener('resize', () => this.close());
  }

  get isOpen(): boolean { return this.openIndex >= 0; }

  private over(i: number, e: PointerEvent, entered: boolean): void {
    if (this.openIndex < 0 || this.openIndex === i) { if (entered) window.clearTimeout(this.aim); return; }
    if (entered) this.from = cameFrom(e);
    window.clearTimeout(this.aim);
    if (!this.from || !within(this.from, e, this.menus[this.openIndex].menu.panel.getBoundingClientRect())) { this.open(i); return; }
    this.aim = window.setTimeout(() => { if (this.openIndex >= 0 && this.openIndex !== i && this.menus[i].btn.matches(':hover')) this.open(i); }, AIM_MS);
  }

  open(i: number): void {
    this.close();
    const m = this.menus[i];
    m.menu.setItems(itemsOf(m.def));
    const b = m.btn.getBoundingClientRect();
    this.openIndex = i;
    setClass(m.btn, 'is-open', true);
    m.menu.openAt(b.left, b.bottom + 4, true);
  }

  close(): void {
    window.clearTimeout(this.aim);
    if (this.openIndex < 0) return;
    const m = this.menus[this.openIndex];
    this.openIndex = -1;
    setClass(m.btn, 'is-open', false);
    m.menu.close();
  }
}
