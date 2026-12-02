import { Dock } from './dock/dock';
import type { DockAdapter } from './dock/adapter';
import { DOCK_KEY, type OwnKind } from './dock-adapter';

export function savedDockTab(store: Pick<Storage, 'getItem'> = localStorage): string {
  try {
    const raw: unknown = JSON.parse(store.getItem(DOCK_KEY) ?? 'null');
    const tab = raw && typeof raw === 'object' ? (raw as { tab?: unknown }).tab : '';
    return typeof tab === 'string' ? tab : '';
  } catch { return ''; }
}

export function opensOnDefault(saved: string): boolean { return saved === '' || saved === 'claude'; }

export class FormdeckDock extends Dock<OwnKind> {
  private installed: boolean | null = null;

  constructor(private readonly engine: DockAdapter<OwnKind>) { super(engine); }

  private async probe(): Promise<boolean | null> {
    const said = await this.engine.agentStatus().catch(() => null);
    this.installed = said?.claude ? said.claude.installed : null;
    return this.installed;
  }

  override mount(host: HTMLElement, before: Node | null = null): void {
    super.mount(host, before);
    window.addEventListener('focus', () => void this.probe());
    void this.probe();
  }
}
