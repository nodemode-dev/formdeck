import { onAndroid } from '../io/android';
import { guest } from '../io/guest';
import { Dialog } from './dialogs';
import { el, q, setClass, setDisabled, setHidden, setStyleVar, setText, setTitle } from './dom';
import '../styles/remove-bg.css';

export interface ModelStatus { installed: boolean; runtime: boolean; downloading: boolean; progress: number | null; size: number; name: string; error: string | null }
export interface CutMedia { id: string; name: string; mime: string; w?: number; h?: number; bytes: number }

export type BgrFault = 'offline' | 'missing' | 'cannot-run' | 'failed';

export class BgrError extends Error {
  constructor(readonly fault: BgrFault, message: string) { super(message); }
}

const BASE = '/api/background';
export const OFFLINE_TEXT = 'Remove Background needs the formdeck engine, and it is not answering. Start formdeck again, then try once more.';
const RUNTIME_TEXT = 'The background model cannot run on this computer: the engine has no model runtime. Reinstall formdeck to bring it back.';

export function formatSize(bytes: number): string {
  if (!bytes || bytes < 0) return 'a few MB';
  if (bytes < 1e6) return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
  const mb = bytes / 1e6;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (guest()) throw new BgrError('offline', OFFLINE_TEXT);
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, init);
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new BgrError('offline', OFFLINE_TEXT);
  }
  if (res.ok) return res.json() as Promise<T>;
  const body = await res.json().catch(() => ({})) as { detail?: unknown };
  const detail = typeof body.detail === 'string' && body.detail ? body.detail : '';
  if (res.status === 404 && !detail) throw new BgrError('offline', OFFLINE_TEXT);
  if (res.status === 404) throw new BgrError('failed', 'The picture\'s file is missing from the library, so its background cannot be removed.');
  if (res.status === 409) throw new BgrError('missing', detail || 'The background model is not installed yet.');
  if (res.status === 503) throw new BgrError('cannot-run', detail || RUNTIME_TEXT);
  if (res.status === 502 || res.status === 504) throw new BgrError('offline', OFFLINE_TEXT);
  throw new BgrError('failed', detail || `Remove Background failed (${res.status}).`);
}

const json = (method: string, body?: unknown, signal?: AbortSignal): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal });

export const bgrModel = {
  status: (): Promise<ModelStatus> => request<ModelStatus>('/model'),
  install: (): Promise<ModelStatus> => request<ModelStatus>('/model', json('POST', {})),
  remove: (): Promise<ModelStatus> => request<ModelStatus>('/model', { method: 'DELETE' }),
  cut: (media: string, signal: AbortSignal): Promise<{ media: CutMedia; coverage?: number }> => (onAndroid()
    ? import('../editor/remove-bg-window').then((m) => m.cutInWindow(media, signal))
    : request<{ media: CutMedia; coverage?: number }>('/remove', json('POST', { media }, signal))),
};

const listeners = new Set<(s: ModelStatus | null, err: BgrError | null) => void>();
let pollTimer = 0;

function announce(s: ModelStatus | null, err: BgrError | null): void {
  for (const fn of listeners) fn(s, err);
}

export function onModelStatus(fn: (s: ModelStatus | null, err: BgrError | null) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function refreshModel(): Promise<ModelStatus | null> {
  window.clearTimeout(pollTimer);
  pollTimer = 0;
  try {
    const s = await bgrModel.status();
    announce(s, null);
    if (s.downloading) pollTimer = window.setTimeout(() => void refreshModel(), 400);
    return s;
  } catch (e) {
    announce(null, e instanceof BgrError ? e : new BgrError('failed', String(e)));
    return null;
  }
}

async function act(run: () => Promise<ModelStatus>): Promise<ModelStatus | null> {
  try {
    const s = await run();
    announce(s, null);
    if (s.downloading) { window.clearTimeout(pollTimer); pollTimer = window.setTimeout(() => void refreshModel(), 400); }
    return s;
  } catch (e) {
    announce(null, e instanceof BgrError ? e : new BgrError('failed', String(e)));
    return null;
  }
}

export const installModel = (): Promise<ModelStatus | null> => act(bgrModel.install);
export const removeModel = (): Promise<ModelStatus | null> => act(bgrModel.remove);

function paintBar(bar: HTMLElement, s: ModelStatus | null): void {
  const on = !!s?.downloading;
  setClass(bar, 'is-on', on);
  setClass(bar, 'is-indeterminate', on && s?.progress == null);
  setStyleVar(bar, '--rbg-k', String(Math.round(Math.min(1, Math.max(0, s?.progress ?? 0)) * 1000) / 1000));
}

const pct = (s: ModelStatus): string => (s.progress == null ? '' : ` ${Math.round(s.progress * 100)}%`);

class FirstUse {
  private readonly d = new Dialog('Remove Background', 440);
  private readonly lead: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly line: HTMLElement;
  private readonly go: HTMLButtonElement;
  private readonly later: HTMLButtonElement;
  private resolve: ((ok: boolean) => void) | null = null;
  private off: (() => void) | null = null;
  private started = false;

  constructor() {
    this.d.body.append(el(`<div class="fd-rbg-first">
<p class="fd-note fd-rbg-lead"></p>
<p class="fd-note">It runs on this computer, so pictures never leave it. The download happens once and is kept for every deck; Preferences, Editing can remove it.</p>
<div class="fd-rbg-dl"><span class="fd-rbg-bar"><span></span></span><span class="fd-rbg-line" role="status" aria-live="polite"></span></div>
</div>`));
    this.lead = q(this.d.body, '.fd-rbg-lead');
    this.bar = q(this.d.body, '.fd-rbg-bar');
    this.line = q(this.d.body, '.fd-rbg-line');
    this.later = this.d.button('Not Now', 'ghost', () => this.d.close());
    this.go = this.d.button('Download', 'primary', () => void this.start());
    this.d.onClose = () => this.finish(false);
  }

  ask(s: ModelStatus): Promise<boolean> {
    this.resolve?.(false);
    this.started = false;
    setText(this.lead, `Remove Background needs its model the first time: ${s.name || 'U2-Net'}, a ${formatSize(s.size)} download.`);
    setText(this.later, 'Not Now');
    setText(this.go, 'Download');
    setDisabled(this.go, false);
    setClass(this.line, 'is-error', false);
    setText(this.line, '');
    paintBar(this.bar, null);
    this.off?.();
    this.off = onModelStatus((st, err) => this.paint(st, err));
    if (s.downloading) { this.started = true; this.paint(s, null); void refreshModel(); }
    return new Promise<boolean>((res) => { this.resolve = res; this.d.open(this.go); });
  }

  private async start(): Promise<void> {
    if (this.started && !this.line.classList.contains('is-error')) return;
    this.started = true;
    setDisabled(this.go, true);
    setText(this.go, 'Downloading...');
    setText(this.later, 'Cancel');
    setClass(this.line, 'is-error', false);
    setText(this.line, 'Starting the download...');
    await installModel();
  }

  private paint(s: ModelStatus | null, err: BgrError | null): void {
    if (!this.d.isOpen || !this.started) return;
    if (err || !s || s.error) {
      paintBar(this.bar, null);
      setClass(this.line, 'is-error', true);
      setText(this.line, err?.message ?? s?.error ?? OFFLINE_TEXT);
      setText(this.go, 'Try Again');
      setText(this.later, 'Not Now');
      setDisabled(this.go, err?.fault === 'cannot-run');
      return;
    }
    if (!s.runtime) { this.paint(null, new BgrError('cannot-run', s.error || RUNTIME_TEXT)); return; }
    paintBar(this.bar, s);
    if (s.installed && !s.downloading) {
      setText(this.line, 'Downloaded. Removing the background...');
      this.finish(true);
      this.d.close();
      return;
    }
    setText(this.line, `Downloading${pct(s)} of ${formatSize(s.size)}...`);
  }

  private finish(ok: boolean): void {
    this.off?.();
    this.off = null;
    const r = this.resolve;
    this.resolve = null;
    if (!ok && this.started && r && !this.line.classList.contains('is-error')) void removeModel();
    r?.(ok);
  }
}

let firstUse: FirstUse | null = null;

export async function ensureModel(onWait?: () => void): Promise<boolean> {
  const s = await bgrModel.status();
  if (!s.runtime) throw new BgrError('cannot-run', s.error || RUNTIME_TEXT);
  if (s.installed && !s.downloading) return true;
  onWait?.();
  firstUse ??= new FirstUse();
  return firstUse.ask(s);
}

export function syncModelRow(host: HTMLElement | null): void {
  if (!host) return;
  if (!host.querySelector('.fd-rbg-row')) mountModelRow(host);
  void refreshModel();
}

export function mountModelRow(host: HTMLElement): () => void {
  const row = el(`<div class="fd-field fd-prefs-run fd-rbg-row">
<span class="fd-rbg-row-text"><span>Background model</span><span class="fd-note fd-rbg-row-status" role="status" aria-live="polite"></span><span class="fd-rbg-bar"><span></span></span></span>
<span class="fd-rbg-row-btns"><button class="fd-btn fd-btn-ghost" type="button" data-bgr="install">Install</button><button class="fd-btn fd-btn-ghost" type="button" data-bgr="remove">Remove</button></span>
</div>`);
  host.append(row);
  const status = q(row, '.fd-rbg-row-status');
  const bar = q(row, '.fd-rbg-bar');
  const install = q<HTMLButtonElement>(row, '[data-bgr="install"]');
  const remove = q<HTMLButtonElement>(row, '[data-bgr="remove"]');
  let last: ModelStatus | null = null;
  const paint = (s: ModelStatus | null, err: BgrError | null): void => {
    last = s;
    paintBar(bar, s);
    setClass(status, 'is-error', !!err || !!s?.error || (!!s && !s.runtime));
    if (err || !s) {
      setText(status, err?.fault === 'offline' ? 'The engine is not answering, so the model cannot be checked.' : err?.message ?? '');
      setText(install, 'Install');
      setDisabled(install, err?.fault === 'offline' || err?.fault === 'cannot-run');
      setDisabled(remove, true);
      return;
    }
    const name = s.name || 'U2-Net';
    if (!s.runtime) setText(status, s.error || `${name}: cannot run here, the engine has no model runtime.`);
    else if (s.downloading) setText(status, `Downloading ${name}${pct(s)} of ${formatSize(s.size)}...`);
    else if (s.installed) setText(status, `${name} is installed (${formatSize(s.size)}). Remove Background works offline.`);
    else setText(status, s.error ? `${s.error}` : `Not installed. ${name} downloads once (${formatSize(s.size)}) the first time you remove a background, or now with Install.`);
    setText(install, s.downloading ? 'Cancel' : 'Install');
    setTitle(install, s.downloading ? 'Stop the download' : 'Download the background model now');
    setDisabled(install, !s.runtime || (s.installed && !s.downloading));
    setDisabled(remove, !s.installed || s.downloading);
  };
  install.addEventListener('click', () => void (last?.downloading ? removeModel() : installModel()));
  remove.addEventListener('click', () => void removeModel());
  onModelStatus(paint);
  setHidden(row, false);
  return () => void refreshModel();
}
