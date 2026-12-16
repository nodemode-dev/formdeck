import { icon } from './icons';

export type TitlebarMode = 'own' | 'desktop' | 'mac' | 'none';
export interface TitlebarState { mode: TitlebarMode; desktop: boolean; setting: boolean }

const EDGES = ['North', 'South', 'East', 'West', 'NorthEast', 'NorthWest', 'SouthEast', 'SouthWest'] as const;
type Edge = typeof EDGES[number];

const inDesktop = (): boolean => '__TAURI_INTERNALS__' in window;

export function titlebarMode(): TitlebarMode {
  const root = document.documentElement.classList;
  return root.contains('tb-own') ? 'own' : root.contains('tb-desktop') ? 'desktop' : root.contains('tb-mac') ? 'mac' : 'none';
}

export const WINDOW_CONTROLS = `<div class="fd-win-ctl" role="group" aria-label="Window">
<button class="fd-win-btn" type="button" data-win="min" title="Minimise" aria-label="Minimise">${icon('winMin', 16)}</button>
<button class="fd-win-btn" type="button" data-win="max" title="Maximise" aria-label="Maximise"><span class="fd-win-max">${icon('winMax', 16)}</span><span class="fd-win-restore">${icon('winRestore', 16)}</span></button>
<button class="fd-win-btn is-close" type="button" data-win="close" title="Close" aria-label="Close">${icon('winClose', 16)}</button>
</div>`;

export function bindTitlebar(bar: HTMLElement): void {
  const mode = titlebarMode();
  if ((mode !== 'own' && mode !== 'desktop') || !inDesktop()) return;
  bar.setAttribute('data-tauri-drag-region', '');
  void import('@tauri-apps/api/window').then(({ getCurrentWindow }) => {
    const win = getCurrentWindow();
    const btn = bar.querySelector<HTMLElement>('[data-win="max"]');
    const paint = async (): Promise<void> => {
      const max = await win.isMaximized().catch(() => false);
      if (!btn) return;
      if (btn.classList.contains('is-max') !== max) btn.classList.toggle('is-max', max);
      const label = max ? 'Restore' : 'Maximise';
      if (btn.title !== label) { btn.title = label; btn.setAttribute('aria-label', label); }
    };
    for (const b of Array.from(bar.querySelectorAll<HTMLElement>('[data-win]'))) {
      b.addEventListener('click', () => {
        const act = b.dataset.win;
        if (act === 'min') void win.minimize();
        if (act === 'max') void win.toggleMaximize().then(paint);
        if (act === 'close') void win.close();
      });
    }
    void win.onResized(() => void paint());
    void paint();
    const edges = document.createElement('div');
    edges.className = 'fd-win-edges';
    for (const edge of EDGES) {
      const grip = document.createElement('div');
      grip.className = `fd-win-edge is-${edge.toLowerCase()}`;
      grip.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        void win.startResizeDragging(edge as Edge);
      });
      edges.appendChild(grip);
    }
    document.body.appendChild(edges);
  }).catch(() => undefined);
}

export async function titlebarState(): Promise<TitlebarState | null> {
  if (!inDesktop()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<TitlebarState>('titlebar_get');
  } catch {
    return null;
  }
}

export async function useDesktopTitlebar(desktop: boolean): Promise<TitlebarState | null> {
  if (!inDesktop()) return null;
  const { invoke } = await import('@tauri-apps/api/core');
  const state = await invoke<TitlebarState>('titlebar_set', { desktop });
  const root = document.documentElement.classList;
  root.toggle('tb-own', state.mode === 'own');
  root.toggle('tb-desktop', state.mode === 'desktop');
  return state;
}
