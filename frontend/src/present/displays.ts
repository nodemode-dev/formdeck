export interface ShowDisplay { id: string; builtin: boolean; here: boolean; left: number; top: number; width: number; height: number; screen?: Screen }
export interface Displays { displays: ShowDisplay[]; count: number; certain: boolean; mirrored: boolean; extendable: boolean; slidesOpen: boolean }
export interface Places { slides: ShowDisplay | null; notes: ShowDisplay | null }

interface DetailedScreen extends Screen { left: number; top: number; isInternal?: boolean }
interface ScreenDetails { screens: DetailedScreen[]; currentScreen: DetailedScreen }

export const IN_DESKTOP = '__TAURI_INTERNALS__' in window;

async function ask<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  return (await import('@tauri-apps/api/core')).invoke<T>(command, args);
}

function fromShell(d: Omit<Displays, 'count' | 'certain'>): Displays {
  return { ...d, count: d.displays.length, certain: true };
}

export async function showDisplays(): Promise<Displays> {
  const none: Displays = { displays: [], count: 0, certain: false, mirrored: false, extendable: false, slidesOpen: false };
  if (IN_DESKTOP) {
    try { return fromShell(await ask('show_displays')); } catch { return none; }
  }
  const scr = window.screen as Screen & { isExtended?: boolean };
  if (scr.isExtended === false) return { ...none, count: 1 };
  const details = (window as unknown as { getScreenDetails?: () => Promise<ScreenDetails> }).getScreenDetails;
  if (!scr.isExtended || !details) return none;
  try {
    const d = await details.call(window);
    const at = (s: DetailedScreen): string => `${s.left},${s.top}`;
    const apart = d.screens.filter((s, i) => d.screens.findIndex((x) => at(x) === at(s)) === i);
    const displays = apart.map((s) => ({ id: at(s), builtin: !!s.isInternal, here: at(s) === at(d.currentScreen), left: s.left, top: s.top, width: s.width, height: s.height, screen: s }));
    return { ...none, displays, count: displays.length, mirrored: displays.length === 1 };
  } catch {
    return { ...none, count: 2 };
  }
}

export async function extendDisplays(): Promise<Displays> {
  return fromShell(await ask('extend_displays'));
}

export async function placeShow(at: Places, mine: boolean, url?: string): Promise<void> {
  await ask('place_show', { url: url ?? null, slides: at.slides?.id ?? null, notes: at.notes?.id ?? null, mine });
}

export async function endShow(): Promise<void> {
  await ask('end_show').catch(() => undefined);
}

export function pickDisplays(list: ShowDisplay[], chosen = ''): Places {
  const here = list.find((d) => d.here) ?? list[0] ?? null;
  if (list.length < 2) return { slides: null, notes: here };
  const outside = list.filter((d) => !d.builtin);
  const elsewhere = (outside.length ? outside : list).find((d) => !d.here);
  const slides = list.find((d) => d.id === chosen) ?? elsewhere ?? outside[0] ?? list[0];
  const notes = here !== slides ? here : list.find((d) => d.builtin && d !== slides) ?? list.find((d) => d !== slides) ?? null;
  return { slides, notes };
}

export function nextDisplay(list: ShowDisplay[], now: ShowDisplay | null): string {
  return list[(list.findIndex((d) => d.id === now?.id) + 1) % list.length]?.id ?? '';
}

export const arrangement = (d: Displays): string => `${d.count}:${d.mirrored ? 'same' : ''}:${d.displays.map((x) => `${x.id}@${x.left},${x.top},${x.width}x${x.height}`).join(' ')}`;

export async function screensJoined(deck: string): Promise<number> {
  try {
    const r = await fetch(`/api/share/screen?deck=${encodeURIComponent(deck)}`, { cache: 'no-store' });
    return r.ok ? ((await r.json()) as { joined?: number }).joined ?? 0 : 0;
  } catch {
    return 0;
  }
}
