import { Dock } from './dock/dock';
import type { DockAdapter, DockKind } from './dock/adapter';
import { DOCK_KEY, type OwnKind } from './dock-adapter';

export function savedDockTab(store: Pick<Storage, 'getItem'> = localStorage): string {
  try {
    const raw: unknown = JSON.parse(store.getItem(DOCK_KEY) ?? 'null');
    const tab = raw && typeof raw === 'object' ? (raw as { tab?: unknown }).tab : '';
    return typeof tab === 'string' ? tab : '';
  } catch { return ''; }
}

export function opensOnDefault(saved: string): boolean { return saved === '' || saved === 'claude'; }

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
  private installed: boolean | null = null;
  private plain = false;

  constructor(private readonly engine: DockAdapter<OwnKind>) { super(migrated(engine)); }

  private async probe(): Promise<boolean | null> {
    const said = await this.engine.agentStatus().catch(() => null);
    this.installed = said?.claude ? said.claude.installed : null;
    return this.installed;
  }

  private async land(): Promise<void> {
    const installed = this.installed === true ? true : await this.probe();
    if (installed !== false) { await this.show('claude'); return; }
    await this.show('shell');
    await this.claude();
  }

  override mount(host: HTMLElement, before: Node | null = null): void {
    const saved = savedDockTab();
    super.mount(host, before);
    window.addEventListener('focus', () => void this.probe());
    if (this.isOpen() && opensOnDefault(saved)) void this.land();
    else void this.probe();
  }

  override toggle(on: boolean = !this.isOpen(), seed: DockKind | 'none' = 'shell'): void {
    if (!on || this.isOpen() || seed !== 'shell' || this.plain || !opensOnDefault(savedDockTab())) { super.toggle(on, seed); return; }
    super.toggle(true, 'none');
    void this.land();
  }

  override newTerminal(): Promise<void> {
    this.plain = true;
    try { return super.newTerminal(); } finally { this.plain = false; }
  }
}
