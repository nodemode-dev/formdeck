import { toast } from './toast';

export interface EntryStatus { outcome: string; appimage: boolean; enabled: boolean; path: string }

const SHOWN_KEY = 'formdeck.desktopEntryShown';
let known: EntryStatus | null = null;

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  if (!('__TAURI_INTERNALS__' in window)) return null;
  try { return await (await import('@tauri-apps/api/core')).invoke<T>(cmd, args); } catch { return null; }
}

export function entryStatus(): EntryStatus | null { return known; }

export async function setEntry(on: boolean): Promise<void> {
  await call('desktop_entry_set', { on });
  known = await call<EntryStatus>('desktop_entry_status') ?? known;
}

export async function announceEntry(): Promise<void> {
  known = await call<EntryStatus>('desktop_entry_status');
  if (known?.outcome !== 'added') return;
  try {
    if (sessionStorage.getItem(SHOWN_KEY) === '1') return;
    sessionStorage.setItem(SHOWN_KEY, '1');
  } catch { return; }
  const label = (await import('@tauri-apps/api/webviewWindow').then((m) => m.getCurrentWebviewWindow().label).catch(() => ''));
  if (label !== 'main') return;
  toast('FormDeck was added to your applications menu. You can remove it now or turn this off at any time in Preferences.', 'info', { label: 'Remove', run: () => void setEntry(false) });
}
