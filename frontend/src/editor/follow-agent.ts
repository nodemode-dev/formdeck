import { guest } from '../io/guest';
import type { AgentFocus } from '../live/socket';
import type { Commands } from '../ui/commands';
import { anyDialogOpen } from '../ui/dialogs';
import { el, q, setClass, setHidden, setStyleVar, setText } from '../ui/dom';
import { icon } from '../ui/icons';
import type { Editor } from './editor';
import '../styles/follow.css';

export const FOLLOW_KEY = 'formdeck.followAgent';
const IDLE_MS = 1200;
const POLL_MS = 400;
const NOTE_MS = 12000;
const TEXT_INPUTS = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number', '']);

async function lastFocus(deck: string): Promise<AgentFocus | null> {
  const res = await fetch(`/api/decks/${encodeURIComponent(deck)}/agent-focus`);
  if (!res.ok) return null;
  const m = ((await res.json()) as { focus?: Record<string, unknown> | null }).focus;
  if (!m || typeof m.deck !== 'string' || typeof m.slide !== 'string') return null;
  return { deck: m.deck, slide: m.slide, index: typeof m.index === 'number' ? m.index : null, tool: typeof m.tool === 'string' ? m.tool : '', agent: typeof m.agent === 'string' ? m.agent : '', at: typeof m.at === 'number' ? m.at : Date.now() };
}

export interface FollowHooks {
  root: HTMLElement;
  commands: Commands;
  editor: () => Editor | null;
  homeOpen: () => boolean;
  isOpen: (deck: string) => boolean;
  title: (deck: string) => string;
  switchTo: (deck: string) => void;
  lastKnown?: (deck: string) => Promise<AgentFocus | null>;
}

export class FollowAgent {
  on = false;
  private readonly last = new Map<string, AgentFocus>();
  private pending: AgentFocus | null = null;
  private poll = 0;
  private noteTimer = 0;
  private lastKey = 0;
  private pressed = false;
  private noteFor: AgentFocus | null = null;
  private stripMark: HTMLElement | null = null;
  private sortMark: HTMLElement | null = null;
  private readonly btn: HTMLButtonElement;
  private readonly altView: HTMLElement;
  private readonly note: HTMLElement;
  private readonly noteText: HTMLElement;
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly h: FollowHooks) {
    this.btn = q<HTMLButtonElement>(h.root, '.fd-st-follow');
    this.altView = q(h.root, '.fd-altview');
    this.note = el(`<div class="fd-follow-note" role="status" hidden><span class="fd-follow-note-icon">${icon('follow', 14)}</span><span class="fd-follow-note-text"></span><button class="fd-follow-note-go" type="button">Go there</button><button class="fd-icon-btn is-sm fd-follow-note-x" type="button" title="Dismiss" aria-label="Dismiss">${icon('close', 12)}</button></div>`);
    this.noteText = q(this.note, '.fd-follow-note-text');
    h.root.appendChild(this.note);
    q(this.note, '.fd-follow-note-go').addEventListener('click', () => this.goToNote());
    q(this.note, '.fd-follow-note-x').addEventListener('click', () => this.hideNote());
    try { this.on = !guest() && localStorage.getItem(FOLLOW_KEY) === '1'; } catch { this.on = false; }
    this.paint();
    h.commands.add({
      id: 'follow-agent',
      label: 'Follow Agent',
      keys: ['Alt+Shift+F'],
      icon: 'follow',
      checked: () => this.on,
      enabled: () => !guest(),
      run: () => this.toggle(),
      group: 'View',
      description: 'Turns Follow agent on or off: when on, the editor goes to the slide the agent is working on as it moves.',
      when: 'Use when the person wants the window to keep up with an agent that is editing the deck.',
    });
    window.addEventListener('pointerdown', () => { this.pressed = true; }, { capture: true });
    const lift = (): void => { this.pressed = false; };
    window.addEventListener('pointerup', lift, { capture: true });
    window.addEventListener('pointercancel', lift, { capture: true });
    window.addEventListener('blur', lift);
    window.addEventListener('keydown', (e) => { if (!this.outside(e.target)) this.lastKey = performance.now(); }, { capture: true });
    window.addEventListener('input', (e) => { if (!this.outside(e.target)) this.lastKey = performance.now(); }, { capture: true });
    const watch = new MutationObserver(() => this.remark());
    watch.observe(this.altView, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
    watch.observe(q(h.root, '.fd-strip-scroll'), { subtree: true, childList: true });
  }

  toggle(): void {
    this.set(!this.on);
  }

  set(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    try { localStorage.setItem(FOLLOW_KEY, on ? '1' : '0'); } catch { void 0; }
    this.paint();
    if (!on) { this.clear(); return; }
    this.lastKey = 0;
    void this.jump();
  }

  focus(f: AgentFocus): void {
    const prev = this.last.get(f.deck);
    if (prev && prev.at > f.at) return;
    this.last.set(f.deck, f);
    if (!this.on || this.h.homeOpen()) return;
    const ed = this.h.editor();
    if (!ed) return;
    if (f.deck === ed.doc.id) { this.hideNote(); this.follow(ed, f, true); return; }
    if (!this.h.isOpen(f.deck)) return;
    if (this.busy(ed) || ed.doc.hasPending) { this.showNote(f); return; }
    this.switchDeck(f);
  }

  private async jump(): Promise<void> {
    const ed = this.h.editor();
    if (!ed || this.h.homeOpen()) return;
    let f = this.last.get(ed.doc.id) ?? null;
    if (!f) {
      try { f = await (this.h.lastKnown ?? lastFocus)(ed.doc.id); } catch { f = null; }
      if (f && this.on && this.h.editor() === ed) this.last.set(f.deck, f);
    }
    if (!this.on || this.h.editor() !== ed) return;
    if (f) { this.follow(ed, f, true); return; }
    let newest: AgentFocus | null = null;
    for (const g of this.last.values()) if (this.h.isOpen(g.deck) && (!newest || g.at > newest.at)) newest = g;
    if (newest) this.focus(newest);
  }

  private slideOf(ed: Editor, f: AgentFocus): string | null {
    const slides = ed.doc.deck.slides;
    if (f.slide && slides.some((s) => s.id === f.slide)) return f.slide;
    if (f.index !== null && f.index >= 0 && f.index < slides.length) return slides[f.index].id;
    return null;
  }

  private follow(ed: Editor, f: AgentFocus, scroll: boolean): void {
    const id = this.slideOf(ed, f);
    if (!id || ed.holderKind !== 'slide') return;
    this.mark(ed, id, scroll);
    if (ed.view !== 'normal') { this.pending = null; return; }
    if (id === ed.current) { this.pending = null; return; }
    if (this.busy(ed)) { this.pending = f; this.wait(); return; }
    this.pending = null;
    ed.setSlideSelection([id], id);
  }

  private mark(ed: Editor, id: string | null, scroll: boolean): void {
    const strip = id ? this.find(`.fd-strip-scroll .fd-thumb[data-key="${CSS.escape(id)}"]:not([data-holder])`) : null;
    this.stripMark = this.swap(this.stripMark, strip);
    const card = id && ed.view === 'sorter' ? this.find(`.fd-altview .fd-sort-card[data-key="${CSS.escape(id)}"]`) : null;
    this.sortMark = this.swap(this.sortMark, card);
    if (!scroll || this.pressed) return;
    const behavior: ScrollBehavior = this.motion.matches ? 'auto' : 'smooth';
    if (card && !card.hidden) card.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior });
    else if (strip && ed.view === 'normal' && id !== ed.current) strip.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior });
  }

  private remark(): void {
    if (!this.on) return;
    const ed = this.h.editor();
    if (!ed) return;
    const f = this.last.get(ed.doc.id);
    const id = f ? this.slideOf(ed, f) : null;
    const want = id && ed.view === 'sorter' ? this.find(`.fd-altview .fd-sort-card[data-key="${CSS.escape(id)}"]`) : null;
    if (want !== this.sortMark) this.sortMark = this.swap(this.sortMark, want);
    const thumb = id ? this.find(`.fd-strip-scroll .fd-thumb[data-key="${CSS.escape(id)}"]:not([data-holder])`) : null;
    if (thumb !== this.stripMark) this.stripMark = this.swap(this.stripMark, thumb);
  }

  private find(sel: string): HTMLElement | null {
    return this.h.root.querySelector<HTMLElement>(sel);
  }

  private swap(old: HTMLElement | null, next: HTMLElement | null): HTMLElement | null {
    if (old && old !== next) setClass(old, 'is-followed', false);
    if (next) setClass(next, 'is-followed', true);
    return next;
  }

  private outside(t: EventTarget | null): boolean {
    return !!(t instanceof Element && t.closest('.ft-dock, .fd-chat, .fd-follow-note, .fd-st-follow'));
  }

  private typing(ed: Editor): boolean {
    if (ed.stage.editing) return true;
    const a = document.activeElement;
    if (!(a instanceof HTMLElement) || a === document.body || this.outside(a)) return false;
    if (a.isContentEditable || a instanceof HTMLTextAreaElement || a instanceof HTMLSelectElement) return true;
    if (a instanceof HTMLInputElement) return TEXT_INPUTS.has(a.type);
    return a.getAttribute('role') === 'textbox';
  }

  private dialogOpen(): boolean {
    if (anyDialogOpen()) return true;
    for (const d of Array.from(document.querySelectorAll<HTMLElement>('[aria-modal="true"]'))) if (d.getClientRects().length) return true;
    return false;
  }

  private busy(ed: Editor): boolean {
    return this.pressed || this.typing(ed) || this.dialogOpen() || performance.now() - this.lastKey < IDLE_MS;
  }

  private wait(): void {
    if (this.poll) return;
    const tick = (): void => {
      this.poll = 0;
      const f = this.pending;
      const ed = this.h.editor();
      if (!f || !this.on || !ed || f.deck !== ed.doc.id) { this.pending = null; return; }
      if (this.h.homeOpen() || this.busy(ed)) { this.poll = window.setTimeout(tick, POLL_MS); return; }
      this.follow(ed, f, true);
    };
    this.poll = window.setTimeout(tick, POLL_MS);
  }

  private switchDeck(f: AgentFocus): void {
    this.hideNote();
    this.h.switchTo(f.deck);
    const ed = this.h.editor();
    if (ed && ed.doc.id === f.deck) this.follow(ed, f, true);
  }

  private showNote(f: AgentFocus): void {
    this.noteFor = f;
    setText(this.noteText, f.agent && f.agent !== 'agent' ? `${f.agent} is working in ${this.h.title(f.deck)}` : `The agent is working in ${this.h.title(f.deck)}`);
    const r = this.btn.getBoundingClientRect();
    setStyleVar(this.note, '--follow-note-r', `${Math.max(8, Math.round(window.innerWidth - r.right))}px`);
    setStyleVar(this.note, '--follow-note-b', `${Math.max(8, Math.round(window.innerHeight - r.top + 6))}px`);
    setHidden(this.note, false);
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => this.hideNote(), NOTE_MS);
  }

  private hideNote(): void {
    window.clearTimeout(this.noteTimer);
    this.noteFor = null;
    setHidden(this.note, true);
  }

  private goToNote(): void {
    const f = this.noteFor;
    this.hideNote();
    if (!f || !this.h.isOpen(f.deck)) return;
    this.h.editor()?.flush();
    this.switchDeck(f);
  }

  private clear(): void {
    this.pending = null;
    window.clearTimeout(this.poll);
    this.poll = 0;
    this.stripMark = this.swap(this.stripMark, null);
    this.sortMark = this.swap(this.sortMark, null);
    this.hideNote();
  }

  private paint(): void {
    setClass(this.btn, 'is-on', this.on);
    const pressed = String(this.on);
    if (this.btn.getAttribute('aria-pressed') !== pressed) this.btn.setAttribute('aria-pressed', pressed);
    const tip = this.on ? 'Follow agent is on: the editor goes to the slide the agent is working on (Alt+Shift+F)' : 'Follow agent: go to the slide the agent is working on as it moves (Alt+Shift+F)';
    if (this.btn.title !== tip) this.btn.title = tip;
  }
}
