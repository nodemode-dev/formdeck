import { Dock } from './dock/dock';
import type { DockAdapter, DockKind } from './dock/adapter';
import { DOCK_KEY, type OwnKind } from './dock-adapter';
import { anyDialogOpen } from './ui/dialogs';

export function savedDockTab(store: Pick<Storage, 'getItem'> = localStorage): string {
  try {
    const raw: unknown = JSON.parse(store.getItem(DOCK_KEY) ?? 'null');
    const tab = raw && typeof raw === 'object' ? (raw as { tab?: unknown }).tab : '';
    return typeof tab === 'string' ? tab : '';
  } catch { return ''; }
}

function guideSeen(): boolean {
  try { return (JSON.parse(localStorage.getItem(DOCK_KEY) ?? 'null') as { seen?: unknown } | null)?.seen === true; } catch { return false; }
}

export const DOCK_FALLBACK_KEY = 'formdeck.dockFallback';

export function opensOnDefault(saved: string, fellBack = false): boolean { return saved === '' || saved === 'claude' || (fellBack && saved === 'shell'); }

function fellBack(): boolean {
  try { return localStorage.getItem(DOCK_FALLBACK_KEY) === '1'; } catch { return false; }
}

function markFallback(on: boolean): void {
  try {
    if (on && !fellBack()) localStorage.setItem(DOCK_FALLBACK_KEY, '1');
    else if (!on && localStorage.getItem(DOCK_FALLBACK_KEY) !== null) localStorage.removeItem(DOCK_FALLBACK_KEY);
  } catch { return; }
}

export const DOCK_MOVED_KEY = 'formdeck.dockDefault049';

export function migrateDockDefault(store: Pick<Storage, 'getItem' | 'setItem'> = localStorage): void {
  try {
    if (store.getItem(DOCK_MOVED_KEY) !== null) return;
    store.setItem(DOCK_MOVED_KEY, '1');
    const raw: unknown = JSON.parse(store.getItem(DOCK_KEY) ?? 'null');
    if (raw && typeof raw === 'object' && (raw as { tab?: unknown }).tab === 'chat') store.setItem(DOCK_KEY, JSON.stringify({ ...raw, tab: '' }));
  } catch { return; }
}

function migrated(engine: DockAdapter<OwnKind>): DockAdapter<OwnKind> {
  migrateDockDefault();
  return engine;
}

export class FormdeckDock extends Dock<OwnKind> {
  private claudeFound: boolean | null = null;
  private plain = false;

  constructor(private readonly engine: DockAdapter<OwnKind>) { super(migrated(engine)); }

  private async probe(): Promise<boolean | null> {
    const said = await this.engine.agentStatus().catch(() => null);
    this.claudeFound = said?.claude ? said.claude.installed : null;
    return this.claudeFound;
  }

  private async land(): Promise<void> {
    const installed = this.claudeFound === true ? true : await this.probe();
    if (installed !== false) { markFallback(false); await this.show('claude'); return; }
    markFallback(true);
    await this.show('shell');
    await this.claude();
  }

  override mount(host: HTMLElement, before: Node | null = null): void {
    const saved = savedDockTab();
    const lands = opensOnDefault(saved, fellBack());
    const html = document.documentElement;
    const reopen = lands && guideSeen() && this.isOpen();
    if (reopen) html.setAttribute('data-ft-dock', 'closed');
    super.mount(host, before);
    this.root.addEventListener('focusin', (e) => {
      if (!anyDialogOpen()) return;
      const from = e.relatedTarget instanceof HTMLElement && !this.root.contains(e.relatedTarget) ? e.relatedTarget : document.querySelector<HTMLElement>('.fd-scrim:not([hidden]) .fd-dialog');
      from?.focus({ preventScroll: true });
    });
    window.addEventListener('focus', () => void this.probe());
    this.root.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('.ft-dock-tab, .ft-dock-new')) markFallback(false); });
    if (reopen) this.toggle(true);
    else if (this.isOpen() && lands) void this.land();
    else void this.probe();
  }

  override toggle(on: boolean = !this.isOpen(), seed: DockKind | 'none' = 'shell'): void {
    if (!on || this.isOpen() || seed !== 'shell' || this.plain || !opensOnDefault(savedDockTab(), fellBack())) { super.toggle(on, seed); return; }
    super.toggle(true, 'none');
    void this.land();
  }

  override newTerminal(): Promise<void> {
    this.plain = true;
    markFallback(false);
    try { return super.newTerminal(); } finally { this.plain = false; }
  }
}
