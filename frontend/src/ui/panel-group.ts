import { el, setHidden, setText } from './dom';
import { icon } from './icons';

export interface GroupTab { id: string; label: string; body: HTMLElement }

const KEY = 'formdeck.groups';
function loadState(): Record<string, { tab?: string; min?: boolean }> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, { tab?: string; min?: boolean }>; } catch { return {}; }
}
function saveState(id: string, patch: { tab?: string; min?: boolean }): void {
  try { const s = loadState(); s[id] = { ...s[id], ...patch }; localStorage.setItem(KEY, JSON.stringify(s)); } catch { return; }
}

const HOMES = 'formdeck.tabHomes';
function forget(key: string): void {
  try { localStorage.removeItem(key); } catch { return; }
}

export class PanelGroup {
  static readonly all = new Map<string, PanelGroup>();
  static readonly MAX_TABS = 7;
  get full(): boolean { return this.tabs.size >= PanelGroup.MAX_TABS; }
  static onMoved: (() => void) | null = null;
  static onDetach: ((tid: string, from: PanelGroup, x: number, y: number) => boolean) | null = null;
  static onGapHint: ((x: number | null, y: number, many: boolean) => void) | null = null;
  get size(): number { return this.tabs.size; }
  get tabIds(): string[] { return [...this.tabs.keys()]; }
  get shownTabs(): number { let n = 0; for (const t of this.tabs.values()) if (!t.btn.hidden) n++; return n; }
  static ofTab(tid: string): PanelGroup | undefined { return [...PanelGroup.all.values()].find((g) => g.tabs.has(tid)); }
  labelOf(tid: string): string { return this.tabs.get(tid)?.btn.textContent ?? tid; }
  remove(): void { PanelGroup.all.delete(this.id); this.root.remove(); }
  readonly root: HTMLElement;
  private readonly tabs = new Map<string, { btn: HTMLButtonElement; body: HTMLElement }>();
  private active = '';
  onTab: ((id: string) => void) | null = null;
  static menuHost: ((anchor: HTMLElement, ids: string[], group: PanelGroup) => void) | null = null;
  private menu: (() => string[]) | null = null;
  setMenu(items: () => string[]): void { this.menu = items; setHidden(this.root.querySelector('.fd-group-more') as HTMLElement, false); }

  constructor(host: HTMLElement, readonly id: string, list: readonly GroupTab[], label: string) {
    this.root = el(`<section class="fd-${id} fd-group" aria-label="${label}"><div class="fd-panel-head fd-group-head"><span class="fd-group-grip" role="button" tabindex="0" title="Drag to move the group, or press Alt+Up or Alt+Down" aria-label="Move the ${label} group" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown">${icon('grip', 14)}</span><div class="fd-group-tabs" role="tablist"></div><span></span><button class="fd-group-more" type="button" data-cmd="panel-menu" title="Panel menu" aria-label="Panel menu" hidden>${icon('more3', 16)}</button><button class="fd-group-min" type="button" data-cmd="minimise" title="Minimise" aria-label="Minimise">${icon('minus', 12)}</button></div><div class="fd-group-body"></div></section>`);
    const strip = this.root.querySelector('.fd-group-tabs') as HTMLElement;
    const more = this.root.querySelector('.fd-group-more') as HTMLElement;
    more.addEventListener('click', () => { const ids = this.menu?.() ?? []; if (ids.length) PanelGroup.menuHost?.(more, ids, this); });
    this.root.dataset.group = id;
    PanelGroup.all.set(id, this);
    for (const t of list) { t.body.classList.add('fd-group-page'); this.attach(t.id, t.label, t.body); }
    const saved = loadState()[id] ?? {};
    if (list.length) this.show(saved.tab && this.tabs.has(saved.tab) ? saved.tab : list[0].id, false);
    else this.root.classList.add('is-empty');
    this.setMinimised(!!saved.min, false);
    (this.root.querySelector('.fd-group-min') as HTMLElement).addEventListener('click', () => this.setMinimised(!this.root.classList.contains('is-min')));
    host.appendChild(this.root);
    const fit = new ResizeObserver(() => this.fitTabs());
    fit.observe(strip);
    fit.observe(this.root.querySelector('.fd-group-head') as HTMLElement);
    void document.fonts?.ready.then(() => this.fitTabs());
  }

  fitTabs(): void {
    const strip = this.root.querySelector('.fd-group-tabs') as HTMLElement;
    const space = this.root.querySelector(':scope > .fd-group-head > span:not(.fd-group-grip)') as HTMLElement | null;
    const room = strip.clientWidth + (space?.clientWidth ?? 0);
    if (!strip.clientWidth) return;
    const shown = [...strip.children].filter((c) => !(c as HTMLElement).hidden) as HTMLElement[];
    let pick = 'is-tight';
    for (const step of ['', 'is-compact', 'is-tight']) {
      strip.classList.remove('is-compact', 'is-tight');
      if (step) strip.classList.add(step);
      const need = shown.reduce((w, c) => w + c.scrollWidth, 0) + Math.max(0, shown.length - 1) * 2;
      if (need <= room - 2) { pick = step; break; }
    }
    strip.classList.remove('is-compact', 'is-tight');
    if (pick) strip.classList.add(pick);
  }

  get current(): string { return this.active; }

  addTab(tid: string, label: string, page: HTMLElement, before?: string): void {
    page.classList.add('fd-group-page');
    this.attach(tid, label, page);
    const b = before ? this.tabs.get(before)?.btn : null, t = this.tabs.get(tid);
    if (b && t) b.before(t.btn);
    setHidden(page, this.active !== tid);
    if (!this.active || loadState()[this.id]?.tab === tid) this.show(tid, false);
  }
  has(tid: string): boolean { return this.tabs.has(tid); }

  private attach(tid: string, label: string, page: HTMLElement): void {
    const strip = this.root.querySelector('.fd-group-tabs') as HTMLElement, body = this.root.querySelector('.fd-group-body') as HTMLElement;
    const btn = el<HTMLButtonElement>('<button class="fd-group-tab" type="button" role="tab"></button>');
    setText(btn, label);
    btn.title = label;
    btn.dataset.tab = tid;
    btn.addEventListener('click', (e) => { if (PanelGroup.justDragged) { e.preventDefault(); PanelGroup.justDragged = false; return; } this.show(tid); });
    btn.addEventListener('pointerdown', (e) => this.tabDrag(e, tid, btn));
    strip.appendChild(btn);
    page.dataset.page = tid;
    if (typeof body.moveBefore === 'function' && page.isConnected && body.isConnected) body.moveBefore(page, null); else body.appendChild(page);
    this.tabs.set(tid, { btn, body: page });
    this.syncEmpty();
    requestAnimationFrame(() => this.fitTabs());
  }

  private syncEmpty(): void { this.root.classList.toggle('is-empty', this.shownTabs === 0); }

  static setTabHidden(tid: string, hidden: boolean): void {
    const g = PanelGroup.ofTab(tid), t = g?.tabs.get(tid);
    if (!g || !t) return;
    setHidden(t.btn, hidden);
    if (hidden && g.active === tid) {
      const next = [...g.tabs].find(([k, v]) => k !== tid && !v.btn.hidden)?.[0];
      if (next) g.show(next, false); else setHidden(t.body, true);
    } else if (!hidden && (!g.active || g.active === tid)) g.show(tid, false);
    g.syncEmpty();
    requestAnimationFrame(() => g.fitTabs());
  }

  static reveal(tid: string): PanelGroup | undefined {
    const g = PanelGroup.ofTab(tid);
    if (!g) return undefined;
    PanelGroup.setTabHidden(tid, false);
    g.setMinimised(false);
    g.show(tid);
    return g;
  }

  arrangeTabs(order: readonly string[]): void {
    const strip = this.root.querySelector('.fd-group-tabs') as HTMLElement;
    const want = order.map((tid) => this.tabs.get(tid)?.btn).filter((b): b is HTMLButtonElement => !!b);
    const now = [...strip.children].filter((c) => want.includes(c as HTMLButtonElement));
    if (want.every((b, i) => now[i] === b)) return;
    for (const b of want) strip.appendChild(b);
    const ordered = new Map<string, { btn: HTMLButtonElement; body: HTMLElement }>();
    for (const b of strip.children) { const tid = (b as HTMLElement).dataset.tab ?? ''; const v = this.tabs.get(tid); if (v) ordered.set(tid, v); }
    for (const [k, v] of this.tabs) if (!ordered.has(k)) ordered.set(k, v);
    this.tabs.clear();
    for (const [k, v] of ordered) this.tabs.set(k, v);
  }

  private static justDragged = false;
  private tabDrag(e: PointerEvent, tid: string, btn: HTMLButtonElement): void {
    if (e.button !== 0 || PanelGroup.locked()) return;
    const x0 = e.clientX, y0 = e.clientY, many = this.shownTabs > 1;
    let ghost: HTMLElement | null = null, target: PanelGroup | null = null;
    const over = (ev: PointerEvent): PanelGroup | null => {
      const head = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest('.fd-group-head');
      const g = head ? PanelGroup.all.get((head.closest('.fd-group') as HTMLElement | null)?.dataset.group ?? '') ?? null : null;
      return g && g !== this ? g : null;
    };
    const move = (ev: PointerEvent): void => {
      if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      if (!ghost) { ghost = el('<div class="fd-tab-ghost"></div>'); setText(ghost, btn.textContent ?? ''); document.body.appendChild(ghost); }
      ghost.style.transform = `translate3d(${Math.round(ev.clientX + 8)}px, ${Math.round(ev.clientY + 8)}px, 0)`;
      const t = over(ev);
      if (t !== target) { target?.root.classList.remove('is-tab-target', 'is-tab-full'); target = t; target?.root.classList.add(t?.full ? 'is-tab-full' : 'is-tab-target'); }
      PanelGroup.onGapHint?.(t ? null : ev.clientX, ev.clientY, many);
    };
    const end = (): void => {
      PanelGroup.onGapHint?.(null, 0, many);
      document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', cancel, true);
      document.removeEventListener('keydown', key, true);
      ghost?.remove();
      target?.root.classList.remove('is-tab-target', 'is-tab-full');
      if (ghost) { PanelGroup.justDragged = true; setTimeout(() => { PanelGroup.justDragged = false; }, 0); }
    };
    const up = (ev: PointerEvent): void => {
      end();
      if (ghost && target) { if (!target.full) { PanelGroup.moveTab(tid, this, target); PanelGroup.saveHomes(); } }
      else if (ghost && PanelGroup.onDetach?.(tid, this, ev.clientX, ev.clientY)) PanelGroup.saveHomes();
    };
    const cancel = (): void => end();
    const key = (ev: KeyboardEvent): void => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault(); ev.stopPropagation(); end();
      if (ghost) document.addEventListener('pointerup', () => { PanelGroup.justDragged = true; setTimeout(() => { PanelGroup.justDragged = false; }, 0); }, { capture: true, once: true });
    };
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', cancel, true);
    document.addEventListener('keydown', key, true);
  }

  static locked: () => boolean = () => false;

  static moveTab(tid: string, from: PanelGroup, to: PanelGroup, remember = true): void {
    const t = from.tabs.get(tid);
    if (!t || from === to || to.full) return;
    const label = t.btn.textContent ?? tid, hidden = t.btn.hidden;
    t.btn.remove();
    from.tabs.delete(tid);
    requestAnimationFrame(() => from.fitTabs());
    to.attach(tid, label, t.body);
    if (hidden) { setHidden(t.body, true); PanelGroup.setTabHidden(tid, true); } else to.show(tid, remember);
    if (from.active === tid) {
      from.active = '';
      const next = [...from.tabs].find(([, v]) => !v.btn.hidden)?.[0] ?? from.tabs.keys().next().value;
      if (next) from.show(next, remember);
    }
    from.syncEmpty();
    PanelGroup.onMoved?.();
  }

  static saveHomes(): void {
    const homes: Record<string, string> = {};
    for (const [gid, g] of PanelGroup.all) for (const tid of g.tabs.keys()) homes[tid] = gid;
    try { localStorage.setItem(HOMES, JSON.stringify(homes)); } catch { return; }
  }
  static restoreHomes(): void {
    let homes: Record<string, string> = {};
    try { homes = JSON.parse(localStorage.getItem(HOMES) ?? '{}') as Record<string, string>; } catch { return; }
    if (!homes || typeof homes !== 'object') return;
    const saved = loadState();
    PanelGroup.place(homes);
    for (const [gid, g] of PanelGroup.all) {
      const tab = saved[gid]?.tab, t = tab ? g.tabs.get(tab) : undefined;
      if (tab && t && !t.btn.hidden && g.active !== tab) g.show(tab, false);
    }
  }

  private static place(homes: Record<string, string>): void {
    for (const [tid, gid] of Object.entries(homes)) {
      const to = typeof gid === 'string' ? PanelGroup.all.get(gid) : undefined, from = PanelGroup.ofTab(tid);
      if (to && from && from !== to) PanelGroup.moveTab(tid, from, to, false);
    }
    for (const [gid, g] of PanelGroup.all) g.arrangeTabs(Object.keys(homes).filter((tid) => homes[tid] === gid));
  }

  static resetStates(): void {
    forget(KEY);
    for (const g of PanelGroup.all.values()) { const first = [...g.tabs].find(([, v]) => !v.btn.hidden)?.[0]; if (first) g.show(first, false); g.setMinimised(false, false); }
  }

  static resetHomes(defaults: Record<string, string>): void {
    forget(HOMES);
    PanelGroup.place(defaults);
  }

  show(id: string, remember = true): void {
    if (!this.tabs.has(id)) return;
    this.active = id;
    for (const [tid, t] of this.tabs) {
      const on = tid === id;
      t.btn.classList.toggle('is-active', on);
      t.btn.setAttribute('aria-selected', String(on));
      setHidden(t.body, !on);
    }
    if (remember) saveState(this.id, { tab: id });
    this.onTab?.(id);
  }

  setMinimised(min: boolean, remember = true): void {
    this.root.classList.toggle('is-min', min);
    setHidden(this.root.querySelector('.fd-group-body') as HTMLElement, min);
    if (remember) saveState(this.id, { min });
  }
}
