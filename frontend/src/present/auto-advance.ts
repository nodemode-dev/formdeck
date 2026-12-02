import type { Commands } from '../ui/commands';
import { el, q, setClass, setValue } from '../ui/dom';
import { icon } from '../ui/icons';
import '../styles/auto-advance.css';

export const AA_KEY = 'formdeck.autoAdvance';
export const AA_SECS_KEY = 'formdeck.autoAdvanceSeconds';
export const AA_EVENT = 'formdeck:auto-advance';
export const AA_MIN = 1;
export const AA_MAX = 600;
export const AA_DEFAULT = 5;
const POLL_MS = 250;
const CMD = 'auto-advance';
const TIP = 'Advance to the next step automatically after a number of seconds';
const SECS_TIP = 'Seconds between steps when Auto-advance is on (1 to 600)';

export function autoAdvanceOn(): boolean {
  try { return localStorage.getItem(AA_KEY) === '1'; } catch { return false; }
}

export function autoAdvanceSeconds(): number {
  let n = AA_DEFAULT;
  try { n = Number(localStorage.getItem(AA_SECS_KEY) ?? AA_DEFAULT); } catch { n = AA_DEFAULT; }
  return Number.isFinite(n) && n >= AA_MIN ? Math.min(AA_MAX, Math.round(n)) : AA_DEFAULT;
}

function announce(): void { window.dispatchEvent(new CustomEvent(AA_EVENT)); }

export function setAutoAdvance(on: boolean): void {
  try { localStorage.setItem(AA_KEY, on ? '1' : '0'); } catch { void 0; }
  announce();
}

export function setAutoAdvanceSeconds(n: number): void {
  const v = Math.min(AA_MAX, Math.max(AA_MIN, Math.round(n)));
  try { localStorage.setItem(AA_SECS_KEY, String(v)); } catch { void 0; }
  announce();
}

function paintToggles(): void {
  const on = autoAdvanceOn();
  for (const b of Array.from(document.querySelectorAll<HTMLElement>(`.fd-aa-rb[data-cmd="${CMD}"]`))) {
    setClass(b, 'is-on', on);
    if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
  }
  const secs = String(autoAdvanceSeconds());
  for (const i of Array.from(document.querySelectorAll<HTMLInputElement>('.fd-aa-secs'))) setValue(i, secs);
}

export function registerAutoAdvance(cmds: Commands): void {
  cmds.add({
    id: CMD,
    label: 'Auto-advance',
    icon: 'autoAdvance',
    checked: autoAdvanceOn,
    enabled: () => true,
    group: 'Slide Show',
    description: 'Turns Auto-advance on or off: when on, a slide show moves to the next animation or slide after the set number of seconds, unless the slide has its own timing.',
    when: 'Use when the show should move on by itself every few seconds, for example on an unattended screen or a timed talk.',
    params: {
      on: { type: 'boolean', description: 'true turns it on, false turns it off; left out, it toggles.' },
      seconds: { type: 'integer', min: AA_MIN, max: AA_MAX, description: 'Seconds between steps, 1 to 600. Default 5.' },
    },
    run: (p) => {
      const secs = Number(p?.seconds);
      if (p && p.seconds !== undefined && Number.isFinite(secs)) setAutoAdvanceSeconds(secs);
      setAutoAdvance(typeof p?.on === 'boolean' ? p.on : !autoAdvanceOn());
      return autoAdvanceOn() ? `Auto-advance is on, every ${autoAdvanceSeconds()} seconds.` : 'Auto-advance is off.';
    },
  });
  window.addEventListener(AA_EVENT, paintToggles);
  window.addEventListener('storage', (e) => { if (e.key === AA_KEY || e.key === AA_SECS_KEY) paintToggles(); });
}

export function autoAdvanceToggleSlot(): HTMLElement {
  const box = el(`<span class="fd-rb-slot"><button class="fd-rb-btn is-small has-text fd-aa-rb" type="button" data-cmd="${CMD}" data-label="${TIP}" title="${TIP}" aria-pressed="false">${icon('autoAdvance', 16)}<span class="fd-rb-t">Auto-advance</span></button></span>`);
  const b = q(box, '.fd-aa-rb');
  const on = autoAdvanceOn();
  setClass(b, 'is-on', on);
  b.setAttribute('aria-pressed', String(on));
  return box;
}

export function autoAdvanceSecondsSlot(): HTMLElement {
  const box = el(`<span class="fd-rb-slot fd-rb-field"><span class="fd-rb-flabel">Seconds:</span><input class="fd-tb-field is-num fd-rb-num fd-aa-secs" type="number" min="${AA_MIN}" max="${AA_MAX}" step="1" inputmode="numeric" aria-label="${SECS_TIP}" title="${SECS_TIP}"></span>`);
  const input = q<HTMLInputElement>(box, '.fd-aa-secs');
  input.value = String(autoAdvanceSeconds());
  const commit = (): void => {
    const n = Number(input.value);
    if (input.value.trim() !== '' && Number.isFinite(n)) setAutoAdvanceSeconds(n);
    input.value = String(autoAdvanceSeconds());
  };
  input.addEventListener('change', commit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); input.blur(); }
    else if (e.key === 'Escape') { input.value = String(autoAdvanceSeconds()); input.blur(); }
  });
  return box;
}

export interface AutoAdvanceHost {
  root: HTMLElement;
  bar: HTMLElement;
  tools: HTMLElement;
  audience: boolean;
  blocked: () => boolean;
  playing: () => boolean;
  rearm: () => void;
  advance: () => void;
  flash: (text: string) => void;
}

interface Meter { track: HTMLElement; fill: HTMLElement; anim: Animation | null }

export class ShowAutoAdvance {
  on = autoAdvanceOn();
  private timer = 0;
  private poll = 0;
  private total = 0;
  private left = 0;
  private from = 0;
  private armed = false;
  private held = false;
  private shownLeft = -1;
  private readonly btns: HTMLButtonElement[] = [];
  private readonly meters: Meter[] = [];
  private readonly onPref = (): void => this.apply(autoAdvanceOn());

  constructor(private readonly h: AutoAdvanceHost) {
    this.mount(h.bar, 16);
    this.mount(h.tools, 18);
    this.paint();
    window.addEventListener(AA_EVENT, this.onPref);
  }

  private mount(host: HTMLElement, size: number): void {
    const wrap = el(`<span class="fd-show-aa"${this.h.audience ? ' hidden' : ''}><button class="fd-icon-btn fd-show-aa-btn" type="button" title="Auto-advance (A)" aria-label="Auto-advance" aria-pressed="false">${icon('autoAdvance', size)}</button><span class="fd-show-aa-track" role="progressbar" aria-label="Time left before the next step" aria-valuemin="0"><span class="fd-show-aa-fill"></span></span></span>`);
    const b = q<HTMLButtonElement>(wrap, '.fd-show-aa-btn');
    b.addEventListener('click', () => { this.toggle(); this.h.root.focus({ preventScroll: true }); });
    this.btns.push(b);
    this.meters.push({ track: q(wrap, '.fd-show-aa-track'), fill: q(wrap, '.fd-show-aa-fill'), anim: null });
    host.insertBefore(wrap, host.querySelector(':scope > [data-act="more"]'));
  }

  ms(): number { return autoAdvanceSeconds() * 1000; }

  toggle(): void { setAutoAdvance(!this.on); }

  private apply(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    this.paint();
    this.stop();
    this.h.rearm();
    this.h.flash(on ? 'Auto-advance on' : 'Auto-advance off');
  }

  private paint(): void {
    for (const b of this.btns) {
      setClass(b, 'is-aa-on', this.on);
      if (b.getAttribute('aria-pressed') !== String(this.on)) b.setAttribute('aria-pressed', String(this.on));
    }
  }

  arm(ms: number): void {
    this.stop();
    this.total = Math.max(1, ms);
    this.left = Math.max(0, ms);
    this.armed = true;
    for (const m of this.meters) {
      m.anim = m.fill.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: this.total, easing: 'linear', fill: 'forwards' });
      m.anim.currentTime = this.total - this.left;
      m.track.setAttribute('aria-valuemax', String(Math.round(this.total / 1000)));
      setClass(m.track, 'is-running', true);
    }
    this.poll = window.setInterval(() => this.check(), POLL_MS);
    if (this.h.blocked() || this.h.playing()) this.hold(); else this.run();
  }

  stop(): void {
    window.clearTimeout(this.timer);
    window.clearInterval(this.poll);
    this.timer = 0;
    this.poll = 0;
    this.armed = false;
    this.held = false;
    this.shownLeft = -1;
    for (const m of this.meters) {
      m.anim?.cancel();
      m.anim = null;
      setClass(m.track, 'is-running', false);
      setClass(m.track, 'is-held', false);
    }
  }

  private run(): void {
    this.held = false;
    this.from = performance.now();
    this.timer = window.setTimeout(() => this.fire(), this.left);
    for (const m of this.meters) { m.anim?.play(); setClass(m.track, 'is-held', false); }
    this.label();
  }

  private hold(): void {
    if (!this.held && this.timer) this.left = Math.max(0, this.left - (performance.now() - this.from));
    window.clearTimeout(this.timer);
    this.timer = 0;
    this.held = true;
    for (const m of this.meters) { m.anim?.pause(); if (m.anim) m.anim.currentTime = this.total - this.left; setClass(m.track, 'is-held', true); }
    this.label();
  }

  private check(): void {
    if (!this.armed) return;
    const stopped = this.h.blocked() || this.h.playing();
    if (stopped && !this.held) this.hold();
    else if (!stopped && this.held) this.run();
    else this.label();
  }

  private fire(): void {
    this.timer = 0;
    if (this.h.blocked() || this.h.playing()) { this.left = 0; this.held = false; this.hold(); return; }
    this.stop();
    this.h.advance();
  }

  private label(): void {
    const left = this.held ? this.left : Math.max(0, this.left - (performance.now() - this.from));
    const s = Math.ceil(left / 1000);
    if (s === this.shownLeft) return;
    this.shownLeft = s;
    for (const m of this.meters) m.track.setAttribute('aria-valuenow', String(s));
  }

  dispose(): void {
    this.stop();
    window.removeEventListener(AA_EVENT, this.onPref);
  }
}
