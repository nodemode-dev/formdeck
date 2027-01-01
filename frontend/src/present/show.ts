import type { DeckDoc, DocEvent } from '../engine/doc';
import type { MediaElement, ShapeElement, ShowSettings, Slide, SlideElement } from '../engine/model';
import { slidePath, type Op, type Touched } from '../engine/ops';
import { onSelectedText } from '../ui/browser-menu';
import { LiveClient } from '../live/socket';
import { ensureFonts, fontsOfDeck } from '../render/fonts';
import { mediaUrl, SlideView } from '../render/slide';
import { el, patchList, q, reserve, setClass, setDisabled, setHidden, setHtml, setStyleVar, setText, setTitle } from '../ui/dom';
import { icon } from '../ui/icons';
import { toast } from '../ui/toast';
import { confirmAction } from '../ui/dialogs';
import { Captions, CaptionView, bindCaptionFields, captionFields, captionsSupported, type CapLine, type CaptionPrefs } from './captions';
import { SpeechCoach, coachSummary } from './coach';
import { camerasOf } from '../editor/camera';
import { plainText } from '../engine/resolve';
import { effectFx, morph, transitionPlan, type Box, type Dir } from './effects';
import { mutedOf, preparePlayback, seekBookmark } from './media-play';
import { prepareStills } from '../render/video-still';
import { Recorder } from './recorder';
import { buildState, buildSteps, displaced, type Item, type Step, type Unit } from './steps';
import { usePresenterView } from './presenter-prefs';
import { arrangement, endShow, extendDisplays, IN_DESKTOP, nextDisplay, pickDisplays, placeShow, screensJoined, showDisplays, type Displays } from './displays';
import { ShowAutoAdvance } from './auto-advance';
import { horizontalSwipe, installInputKind, isTouchInput } from '../ui/touch';

export interface ShowOptions { doc: DeckDoc; start: number; presenter: boolean; live: LiveClient; onEnd?: (slideId: string) => void; from?: 'start' | 'current'; custom?: string; record?: boolean; rehearse?: boolean; coach?: boolean; remote?: boolean; screen?: boolean }

interface Stroke { c: string; w: number; p: number[]; h?: 1 }
type Mode = 'pointer' | 'pen' | 'eraser' | 'laser';
type Blank = 'black' | 'white' | 'normal';
type Msg =
  | { type: 'goto'; slide: string; step: number; end?: boolean; pos?: number }
  | { type: 'cc'; on: boolean; lines: CapLine[]; prefs: CaptionPrefs }
  | { type: 'cc-toggle' }
  | { type: Blank }
  | { type: 'ink'; slide: string; strokes: Stroke[]; at?: number }
  | { type: 'laser'; x: number; y: number; on: boolean }
  | { type: 'zoom'; x: number; y: number; on: boolean; k?: number }
  | { type: 'media'; slide: string; id: string; play: boolean; t: number }
  | { type: 'hello' }
  | { type: 'end' };

const TAURI = IN_DESKTOP;
const ONE_DISPLAY = 'FormDeck sees one display. If a projector is showing the same picture as this screen, the audience would see your notes. To keep them private, extend the displays in your system\'s display settings, then choose Show Presenter View.';
const FILL = 'formdeck-fill';
const WATCH_MS = 1000;
const IDLE_MS = 2500;
const NOTES_KEY = 'formdeck.notesSize';
const SPLIT_KEY = 'formdeck.presenterSplit';
const PEN_W = 0.0045;
const MARKER = '#facc15';
const INKS: Array<[string, string]> = [['#ef4444', 'Red'], ['#facc15', 'Yellow'], ['#3b82f6', 'Blue'], ['#ffffff', 'White']];
const KEYS: Record<string, string> = {
  ArrowRight: 'next', ArrowDown: 'next', ' ': 'next', Enter: 'next', PageDown: 'next', n: 'next', N: 'next',
  ArrowLeft: 'prev', ArrowUp: 'prev', Backspace: 'prev', PageUp: 'prev', p: 'prev', P: 'prev', Home: 'first', End: 'last',
  b: 'black', B: 'black', '.': 'black', w: 'white', W: 'white', ',': 'white', Escape: 'escape', '+': 'zoom-in', '=': 'zoom-in', '-': 'zoom-out', h: 'next-hidden', H: 'next-hidden', F1: 'help',
  g: 'grid', G: 'grid', l: 'laser', L: 'laser', e: 'clear', E: 'clear', s: 'auto', S: 'auto', f: 'fullscreen', F: 'fullscreen', j: 'captions', J: 'captions', a: 'auto-advance', A: 'auto-advance',
};
const NAV = new Set(['next', 'prev', 'first', 'last', 'grid', 'auto']);
const svg = (body: string, size: number): string => `<span class="icon" style="width:${size}px;height:${size}px" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`;
const BLANK_ICON = '<rect x="3.5" y="5" width="17" height="12" rx="1.5" fill="currentColor"/><path d="M9 20h6"/>';
const PAUSE_ICON = '<path d="M9 6v12M15 6v12"/>';
const btn = (act: string, title: string, ic: string): string => `<button class="fd-icon-btn" type="button" data-act="${act}" title="${title}" aria-label="${title}">${ic}</button>`;
const item = (act: string, label: string, keys = ''): string => `<button class="fd-menu-item" type="button" data-act="${act}"><span class="fd-menu-label">${label}</span><span class="fd-menu-keys">${keys}</span></button>`;
const TOOLS = btn('pen', 'Pen (Ctrl+P)', icon('pen', 16)) + btn('laser', 'Laser pointer (L)', icon('laser', 16)) + btn('black', 'Black screen (B)', svg(BLANK_ICON, 16)) + btn('grid', 'All slides (G)', icon('grid', 16)) + btn('captions', 'Captions (J)', icon('captions', 16));
const CC_SET = '<div class="fd-show-ccset"></div>';

const ROOT = `<div class="fd-show" tabindex="-1" role="application" aria-roledescription="slide show" aria-label="Slide show">
<div class="fd-show-stage">
<div class="fd-show-frame"><div class="fd-show-zoomwrap"><div class="fd-show-layer"></div><div class="fd-show-layer"></div><canvas class="fd-show-ink"></canvas></div><div class="fd-show-zoombox" hidden></div><div class="fd-show-laser" hidden></div></div>
<div class="fd-show-cc" aria-live="polite" hidden><div class="fd-show-cc-line" hidden><span></span></div><div class="fd-show-cc-line" hidden><span></span></div></div>
<div class="fd-show-stash" aria-hidden="true"></div>
<div class="fd-show-blank" hidden></div>
<div class="fd-show-end" hidden><span>End of slide show. Click to exit.</span></div>
<div class="fd-show-chip" role="status" hidden></div>
<button class="fd-show-tmenu fd-icon-btn" type="button" data-act="touch-bar" title="Show controls" aria-label="Show controls" aria-expanded="false">${icon('more3', 18)}</button>
</div>
<div class="fd-show-bar" role="toolbar" aria-label="Slide show controls">
${btn('prev', 'Previous (Left)', icon('chevronLeft', 16))}<span class="fd-show-count"></span>${btn('next', 'Next (Right)', icon('chevronRight', 16))}<span class="fd-sep"></span>${TOOLS}${btn('more', 'More', icon('more3', 16))}${btn('end', 'End Show (Esc)', icon('close', 16))}
</div>
<div class="fd-show-console" hidden>
<header class="fd-show-ptop">
<span class="fd-show-flex"></span>
<button class="fd-btn fd-btn-sm fd-btn-ghost" type="button" data-act="display" aria-haspopup="menu" title="Display settings">${icon('presenter', 14)}Display Settings</button>
<button class="fd-btn fd-btn-sm fd-btn-ghost" type="button" data-act="end">End Slide Show</button>
</header>
<div class="fd-show-pclock"><span class="fd-show-timer" role="timer" aria-label="Elapsed time">0:00</span><button class="fd-icon-btn is-sm" type="button" data-act="timer-pause" title="Pause the timer"></button><button class="fd-icon-btn is-sm" type="button" data-act="timer-reset" title="Restart the timer">${icon('refresh', 14)}</button><span class="fd-show-status"></span><span class="fd-show-flex"></span><span class="fd-show-clock" aria-label="Current time"></span></div>
<div class="fd-show-ptools" role="toolbar" aria-label="Presenter tools">${btn('pen', 'Pen and laser pointer tools', icon('pen', 18))}${btn('grid', 'See all slides (G)', icon('grid', 18))}${btn('zoom', 'Zoom into the slide', icon('zoomIn', 18))}${btn('captions', 'Toggle subtitles (J)', icon('captions', 18))}${btn('black', 'Black or unblack slide show (B)', svg(BLANK_ICON, 18))}${btn('more', 'More slide show options', icon('more3', 18))}</div>
<div class="fd-show-pnav">${btn('prev', 'Previous (Left)', icon('chevronLeft', 20))}<span class="fd-show-pcount"></span>${btn('next', 'Next (Right)', icon('chevronRight', 20))}</div>
<div class="fd-show-split" role="separator" aria-orientation="vertical" aria-label="Resize the slide and notes panes" tabindex="0"></div>
<aside class="fd-show-side">
<div class="fd-show-label">Next Slide</div>
<div class="fd-show-next"><div class="fd-show-next-slot"></div><div class="fd-show-next-end" hidden>End of slide show</div></div>
<div class="fd-show-notes" aria-label="Speaker notes"></div>
<div class="fd-show-notes-foot">${btn('notes-plus', 'Make the text larger', '<span class="fd-show-aa" aria-hidden="true">A<sup>+</sup></span>')}${btn('notes-minus', 'Make the text smaller', '<span class="fd-show-aa" aria-hidden="true">A<sup>-</sup></span>')}</div>
<div class="fd-show-label fd-show-qlabel">Questions</div>
<div class="fd-show-qa" role="log" aria-live="polite" aria-label="Questions from the audience"><p class="fd-show-q-none">People following through a share link can ask questions here.</p></div>
</aside>
</div>
<div class="fd-show-pop fd-show-display" hidden>${item('use-display', 'Show Slides on the Other Display')}${item('swap', 'Swap Presenter View and Slide Show')}${item('duplicate', 'Duplicate Slide Show')}<div class="fd-menu-sep"></div>${item('show-screen', 'Show on Another Computer...')}</div>
<div class="fd-show-pop fd-show-pens" hidden><div class="fd-show-swatches">${INKS.map(([c, n]) => `<button class="fd-show-swatch" type="button" data-act="color" data-color="${c}" title="${n} pen" aria-label="${n} pen" style="--swatch:${c}"></button>`).join('')}</div>${item('highlighter', 'Highlighter', 'Ctrl+I')}${item('laser', 'Laser pointer', 'L')}${item('eraser', 'Eraser', 'Ctrl+E')}${item('clear', 'Erase all ink on slide', 'E')}${item('pointer', 'Stop drawing', 'Esc')}</div>
<div class="fd-show-pop fd-show-more" hidden>${item('presenter-on', 'Show Presenter View')}${item('presenter-off', 'Hide Presenter View')}${item('white', 'White screen', 'W')}${item('auto', 'Pause automatic advance', 'S')}${item('bar', 'Hide controls', 'Ctrl+H')}${item('fullscreen', 'Full screen', 'F')}<div class="fd-menu-sep"></div>${item('captions', 'Turn on captions', 'J')}${CC_SET}<div class="fd-menu-sep"></div>${item('end', 'End show', 'Esc')}</div>
<div class="fd-show-grid" hidden><div class="fd-show-grid-head"><span class="fd-show-grid-title">All slides</span><span class="fd-show-grid-hint">Arrow keys to move, Enter to open, Esc to close</span>${btn('grid-close', 'Close (Esc)', icon('close', 16))}</div><div class="fd-show-grid-list"></div></div>
<div class="fd-show-rehearse" hidden><span class="fd-show-rehearse-msg"><span class="fd-show-rehearse-text"></span><span class="fd-show-coach-text" hidden></span></span><button class="fd-btn fd-btn-primary fd-btn-sm" type="button" data-act="keep">Keep timings</button><button class="fd-btn fd-btn-ghost fd-btn-sm" type="button" data-act="discard">Discard</button></div>
</div>`;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const natural = (n: HTMLElement): number => (n.style.opacity === '' ? 1 : Number(n.style.opacity));

function fmt(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

function boxOf(node: HTMLElement, stop: HTMLElement): Box {
  let x = 0, y = 0;
  for (let n: HTMLElement | null = node; n && n !== stop; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight };
}

function mediaOf(list: SlideElement[], out: MediaElement[] = []): MediaElement[] {
  for (const e of list) { if (e.type === 'media') out.push(e); else if (e.type === 'group') mediaOf(e.children, out); }
  return out;
}

function openUrl(url: string): void {
  if (/^(https?:|mailto:)/i.test(url)) window.open(url, '_blank', 'noopener');
}

class Thumbs {
  private readonly items = new Map<string, { node: HTMLElement; frame: HTMLElement; num: HTMLElement; view: SlideView | null }>();
  private readonly io: IntersectionObserver;
  private current = '';

  constructor(private readonly doc: DeckDoc, readonly host: HTMLElement, private readonly width: number, private readonly pick: (id: string) => void) {
    this.io = new IntersectionObserver((en) => { for (const x of en) if (x.isIntersecting) this.mount((x.target as HTMLElement).dataset.key ?? ''); }, { root: host, rootMargin: '240px' });
  }

  sync(t?: Touched): void {
    const deck = this.doc.deck;
    const k = this.width / deck.size.w;
    const aspect = `${deck.size.w} / ${deck.size.h}`;
    patchList(this.host, deck.slides, {
      key: (s) => s.id,
      create: (s) => {
        const node = el(`<button class="fd-show-thumb" type="button"><span class="fd-show-thumb-frame"></span><span class="fd-show-thumb-num"></span></button>`);
        const frame = q(node, '.fd-show-thumb-frame');
        reserve(frame, { width: this.width, aspect });
        node.addEventListener('click', () => this.pick(s.id));
        this.items.set(s.id, { node, frame, num: q(node, '.fd-show-thumb-num'), view: null });
        this.io.observe(node);
        return node;
      },
      update: (_node, s) => {
        const it = this.items.get(s.id);
        if (!it || !t || !(t.all || t.theme || t.layouts || t.masters || t.size || t.media || t.order || t.slides.has(s.id))) return;
        if (t.size) reserve(it.frame, { width: this.width, aspect });
        if (it.view) { if (t.size) it.view.setScale(k); it.view.update(t); it.view.fitAll(); }
      },
    });
    deck.slides.forEach((s, i) => {
      const it = this.items.get(s.id);
      if (!it) return;
      setText(it.num, String(i + 1));
      setClass(it.node, 'is-hidden-slide', !!s.hidden);
    });
    for (const [id, it] of this.items) if (!this.doc.slide(id)) { this.io.unobserve(it.node); this.items.delete(id); }
  }

  private mount(id: string): void {
    const it = this.items.get(id);
    if (!it || it.view) return;
    const v = new SlideView(() => this.doc.deck, id, 'thumb');
    v.setScale(this.width / this.doc.deck.size.w);
    v.update();
    it.frame.appendChild(v.el);
    v.fitAll();
    it.view = v;
  }

  mark(id: string, scroll: boolean): void {
    for (const [k, it] of this.items) setClass(it.node, 'is-current', k === id);
    if (scroll && id !== this.current) this.items.get(id)?.node.scrollIntoView({ block: 'nearest', inline: 'center' });
    this.current = id;
  }

  focus(i: number): void {
    const id = this.doc.deck.slides[i]?.id;
    for (const [k, it] of this.items) setClass(it.node, 'is-focus', k === id);
    if (id) this.items.get(id)?.node.scrollIntoView({ block: 'nearest' });
  }

  columns(): number {
    const nodes = Array.from(this.host.children) as HTMLElement[];
    const top = nodes[0]?.offsetTop ?? 0;
    return Math.max(1, nodes.filter((n) => n.offsetTop === top).length);
  }

  dispose(): void { this.io.disconnect(); }
}

let active: Show | null = null;

class Show {
  private readonly doc: DeckDoc;
  private readonly root: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly frame: HTMLElement;
  private readonly layers: [HTMLElement, HTMLElement];
  private readonly stash: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly laser: HTMLElement;
  private readonly blankEl: HTMLElement;
  private readonly endEl: HTMLElement;
  private readonly chip: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly countEl: HTMLElement;
  private readonly pens: HTMLElement;
  private readonly more: HTMLElement;
  private readonly displayPop: HTMLElement;
  private zoomed: { x: number; y: number } | null = null;
  private panFrom: { x: number; y: number; zx: number; zy: number } | null = null;
  private solo = false;
  private nudgeSplit: (d: number) => void = () => undefined;
  private zoomPick = false;
  private zoomLvl = 2;
  private inkOff = false;
  private helpEl: HTMLElement | null = null;
  private allsEl: HTMLElement | null = null;
  private hot: HTMLElement | null = null;
  private readonly gridEl: HTMLElement;
  private readonly rehearseEl: HTMLElement;
  private readonly consoleEl: HTMLElement;
  private readonly nextBox: HTMLElement;
  private readonly nextSlot: HTMLElement;
  private readonly nextEnd: HTMLElement;
  private readonly notes: HTMLElement;
  private readonly prevFocus: Element | null;
  private readonly views = new Map<string, SlideView>();
  private readonly previews = new Map<string, SlideView>();
  private readonly ink = new Map<string, Stroke[]>();
  private readonly audio = new Map<string, HTMLAudioElement>();
  private readonly mediaSteps = new WeakMap<Step, MediaElement>();
  private holds: Array<{ view: SlideView; anim: Animation }> = [];
  private running: Animation[] = [];
  private readonly offs: Array<() => void> = [];
  private steps: Step[] = [[]];
  private cur = '';
  private curIndex = 0;
  private step = 0;
  private front = 0;
  private k = 1;
  private fw = 0;
  private fh = 0;
  private busy = 1;
  private rushing = false;
  private wake: (() => void) | null = null;
  private queued: (() => void) | null = null;
  private atEnd = false;
  private closed = false;
  private remote = false;
  private swallow = false;
  private stale = false;
  private tapped = false;
  private swipedAt = 0;
  private mode: Mode = 'pointer';
  private blank: Blank = 'normal';
  private pen = INKS[0][0];
  private marker = false;
  private zoomBack: { from: string; to: string } | null = null;
  private penBefore = INKS[0][0];
  private typed = '';
  private enteredAt = 0;
  private autoTimer = 0;
  private autoPaused = false;
  private pausedAt = 0;
  private idleTimer = 0;
  private chipTimer = 0;
  private tick = 0;
  private wheelAt = 0;
  private inkPost = 0;
  private laserPost = 0;
  private full: 'dom' | 'tauri' | 'shell' | null = null;
  private slidesOn = '';
  private arranged = '';
  private lost = false;
  private arrived = false;
  private copied = false;
  private slidesClosed = false;
  private screens = 0;
  private looking = false;
  private lookedAt = 0;
  private wasFull = false;
  private escHeld = false;
  private screenLock: WakeLockSentinel | null = null;
  private waking = false;
  private chan: BroadcastChannel | null = null;
  private readonly qaLabel: HTMLElement;
  private readonly qaList: HTMLElement;
  private audienceWin: Window | null = null;
  private presenting = false;
  private muted = false;
  private grid: Thumbs | null = null;
  private gridFocus = 0;
  private notesFor = '';
  private nfs = 18;
  private t0 = performance.now();
  private timerPausedAt = 0;
  private timerPaused = 0;
  private rehearsal: Map<string, number> | null = null;
  private rehearseAt = 0;
  private coach: SpeechCoach | null = null;
  private coachCc = false;
  private camStream: Promise<MediaStream | null> | null = null;
  private asked = false;
  private drawing: Stroke | null = null;
  private readonly set: ShowSettings;
  private list: string[] | null = null;
  private pos = -1;
  private readonly rec: Recorder | null = null;
  private readonly ccView: CaptionView;
  private ccSync: ((p: CaptionPrefs) => void) | null = null;
  private cc: Captions | null = null;
  private ccOn = false;
  private ccLines: CapLine[] = [];
  private ccPrefs: CaptionPrefs = Captions.prefs();
  private readonly aa: ShowAutoAdvance;

  constructor(private readonly opts: ShowOptions, private readonly audienceMode: boolean) {
    this.doc = opts.doc;
    this.set = opts.doc.deck.show ?? {};
    prepareStills(opts.doc.deck);
    this.prevFocus = document.activeElement;
    this.root = el(ROOT);
    const r = this.root;
    this.stage = q(r, '.fd-show-stage');
    this.frame = q(r, '.fd-show-frame');
    const ls = Array.from(r.querySelectorAll<HTMLElement>('.fd-show-layer'));
    this.layers = [ls[0], ls[1]];
    this.stash = q(r, '.fd-show-stash');
    this.canvas = q<HTMLCanvasElement>(r, '.fd-show-ink');
    this.laser = q(r, '.fd-show-laser');
    this.blankEl = q(r, '.fd-show-blank');
    this.qaLabel = q(r, '.fd-show-qlabel');
    this.qaList = q(r, '.fd-show-qa');
    this.endEl = q(r, '.fd-show-end');
    this.chip = q(r, '.fd-show-chip');
    this.bar = q(r, '.fd-show-bar');
    this.countEl = q(r, '.fd-show-count');
    this.pens = q(r, '.fd-show-pens');
    this.more = q(r, '.fd-show-more');
    this.displayPop = q(r, '.fd-show-display');
    this.gridEl = q(r, '.fd-show-grid');
    this.rehearseEl = q(r, '.fd-show-rehearse');
    this.consoleEl = q(r, '.fd-show-console');
    this.nextBox = q(r, '.fd-show-next');
    this.nextSlot = q(r, '.fd-show-next-slot');
    this.nextEnd = q(r, '.fd-show-next-end');
    this.notes = q(r, '.fd-show-notes');
    try { this.nfs = clamp(Number(localStorage.getItem(NOTES_KEY)) || 18, 12, 44); } catch { this.nfs = 18; }
    setStyleVar(this.notes, '--notes-fs', `${this.nfs}px`);
    setClass(r, 'is-audience', audienceMode);
    this.ccView = new CaptionView(q(r, '.fd-show-cc'));
    const pen = /^#[0-9a-f]{6}$/i.test(this.set.pen ?? '') ? (this.set.pen as string).toLowerCase() : '';
    if (pen) {
      this.pen = pen;
      if (!INKS.some(([c]) => c === pen)) q(this.pens, '.fd-show-swatches').appendChild(el(`<button class="fd-show-swatch" type="button" data-act="color" data-color="${pen}" title="Show pen" aria-label="Show pen" style="--swatch:${pen}"></button>`));
    }
    setClass(r, 'is-kiosk', !!opts.screen || !!this.set.kiosk && !audienceMode);
    if (opts.record && !audienceMode) {
      this.rec = new Recorder({ doc: this.doc, flash: (t, ms) => this.flash(t, ms), step: () => this.step });
      r.insertBefore(this.rec.bar, r.firstChild);
      setClass(r, 'is-recording', true);
    }
    this.wireCaptions();
    this.syncTimerButton();
    this.aa = new ShowAutoAdvance({
      root: r, bar: this.bar, tools: q(r, '.fd-show-ptools'), audience: audienceMode,
      blocked: () => this.mode !== 'pointer' || this.zoomPick || !!this.zoomed || this.popOpen() || !this.gridEl.hidden || !!(this.helpEl && !this.helpEl.hidden) || !!(this.allsEl && !this.allsEl.hidden),
      playing: () => {
        const s = this.doc.slide(this.cur), v = this.views.get(this.cur);
        return !!s && mediaOf(s.elements).some((m) => { const a = m.kind === 'audio' ? this.audio.get(`${this.cur}:${m.id}`) : v ? this.nodeOf(v, m.id)?.querySelector('video') : null; return !!a && !a.paused && !a.ended; });
      },
      rearm: () => this.armAuto(),
      advance: () => this.next(),
      flash: (text) => this.flash(text),
    });
  }

  focus(): void {
    this.root.focus({ preventScroll: true });
    this.audienceWin?.focus();
  }

  async start(): Promise<void> {
    document.body.classList.add('fd-showing');
    (document.getElementById('overlay-root') ?? document.body).appendChild(this.root);
    this.root.focus({ preventScroll: true });
    this.listen();
    void this.stayAwake();
    this.holdScreen(true);
    if ((this.audienceMode || this.opts.presenter) && !this.opts.remote) {
      this.chan = new BroadcastChannel(`formdeck-show-${this.doc.id}`);
      this.chan.onmessage = (e: MessageEvent<Msg>) => this.onMsg(e.data);
    }
    if (!this.audienceMode) this.opts.live.onQuestion = (item) => this.addQuestion(item);
    if (this.opts.remote && !this.opts.screen) this.mountAsk();
    let presenter = this.opts.presenter;
    if (!presenter && !this.audienceMode && !this.opts.record && !this.opts.rehearse && usePresenterView()) presenter = (await showDisplays()).count >= 2 || await screensJoined(this.doc.id) > 0;
    if (this.closed) return;
    const opened = presenter && !this.audienceMode ? this.openAudience().catch(() => this.noAudience()) : null;
    if (opened) this.flash('', -1);
    else if (!this.audienceMode) void this.fullscreen(true);
    else if (!TAURI && !document.fullscreenElement && new URLSearchParams(location.search).get('placed') !== '1') this.flash('Click anywhere or press F for full screen', 6000);
    if (this.audienceMode) this.post({ type: 'hello' });
    await ensureFonts(fontsOfDeck(this.doc.deck));
    await opened;
    if (this.closed) return;
    this.layout(true);
    const slides = this.doc.deck.slides;
    if (!slides.length) { toast('This deck has no slides to present.'); await this.close(); return; }
    let first = slides[clamp(this.opts.start, 0, slides.length - 1)];
    if (first.hidden) first = slides.slice(slides.indexOf(first)).find((s) => !s.hidden) ?? first;
    this.list = this.playlist();
    const head = this.list?.find((id) => this.doc.slide(id));
    if (this.list && head) { first = this.doc.slide(head) as Slide; this.pos = this.list.indexOf(head); } else this.list = null;
    this.t0 = performance.now();
    this.busy--;
    if (this.rec) void this.rec.init();
    await this.go(first.id, 'start', false, this.pos);
    if (this.opts.rehearse && !this.rehearsal) this.toggleRehearse();
    if (this.opts.coach) this.startCoach();
  }

  private async stayAwake(): Promise<void> {
    if (this.closed || this.waking || document.visibilityState !== 'visible' || (this.screenLock && !this.screenLock.released)) return;
    this.waking = true;
    try {
      const lock = await navigator.wakeLock?.request('screen');
      if (this.closed) void lock?.release();
      else this.screenLock = lock ?? null;
    } catch {
      this.screenLock = null;
    }
    this.waking = false;
  }

  private async holdEscape(): Promise<void> {
    const keys = (navigator as Navigator & { keyboard?: { lock?: (codes: string[]) => Promise<void> } }).keyboard;
    if (!keys?.lock) return;
    try {
      await keys.lock(['Escape']);
      this.escHeld = !this.closed;
    } catch {
      this.escHeld = false;
    }
  }

  private startCoach(): void {
    if (!captionsSupported()) { this.flash('Speech Rehearsal needs Chrome or Edge and a microphone.', 4000); return; }
    this.coach = new SpeechCoach(this.ccPrefs.lang);
    this.coachCc = !this.ccOn;
    if (!this.ccOn) this.toggleCaptions();
    if (this.cc) this.cc.onHeard = (raw) => { const tip = this.coach?.heard(raw, this.slideWords(this.cur)); if (tip) this.flash(tip, 2500); };
    window.setTimeout(() => { if (!this.closed) this.flash('Speech Rehearsal is listening: pace, filler words and reading the slide.', 3000); }, 2600);
  }

  private slideWords(id: string): string {
    const s = this.doc.slide(id);
    const out: string[] = [];
    const walk = (els: SlideElement[]): void => {
      for (const e of els) {
        if (e.type === 'group') walk(e.children);
        else if ('text' in e && e.text) out.push(plainText(e.text));
      }
    };
    if (s) walk(s.elements);
    return out.join('\n');
  }

  private fromStart(): boolean {
    return this.opts.from ? this.opts.from === 'start' : this.opts.start === 0;
  }

  private playlist(): string[] | null {
    const deck = this.doc.deck;
    const custom = this.opts.custom ?? (this.fromStart() ? this.set.customShow : null);
    const cs = custom ? deck.customShows?.find((c) => c.id === custom) : undefined;
    if (cs?.slides.some((id) => this.doc.slide(id))) return [...cs.slides];
    const say = this.audienceMode || this.opts.remote ? (): void => undefined : toast;
    const r = this.fromStart() ? this.set.range : null;
    const ok = !!r && r.from >= 1;
    const ids = ok ? deck.slides.slice(r.from - 1, Math.max(r.from, r.to)).filter((s) => !s.hidden).map((s) => s.id) : [];
    if (ids.length) {
      if (custom) say('That custom show has no slides, so the slide range plays.');
      return ids;
    }
    if (custom) say('That custom show has no slides, so the whole deck plays.');
    else if (ok) say('The slide range in Set Up Show has no slides to play, so the whole deck plays.');
    return null;
  }

  private nav(dir: 1 | -1): [Slide, number] | undefined {
    const list = this.list;
    if (!list) {
      const s = this.adjacent(dir);
      if (s || dir < 0 || !this.looping()) return s ? [s, -1] : undefined;
      const first = this.doc.deck.slides.find((x) => !x.hidden);
      return first ? [first, -1] : undefined;
    }
    for (let i = this.pos + dir; i >= 0 && i < list.length; i += dir) { const s = this.doc.slide(list[i]); if (s) return [s, i]; }
    if (dir < 0 || !this.looping()) return undefined;
    const i = list.findIndex((id) => this.doc.slide(id));
    return i < 0 ? undefined : [this.doc.slide(list[i]) as Slide, i];
  }

  private holdScreen(on: boolean): void {
    if (TAURI) void import('@tauri-apps/api/core').then((m) => m.invoke('keep_awake', { on })).catch(() => undefined);
  }

  private looping(): boolean { return !!(this.set.loop || this.set.kiosk) && !this.rehearsal && !this.rec; }

  private listen(): void {
    const win = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, capture = false): void => {
      window.addEventListener(type, fn, capture);
      this.offs.push(() => window.removeEventListener(type, fn, capture));
    };
    win('keydown', (e) => { this.onKey(e); this.fillAudience(); }, true);
    win('pointerup', () => this.fillAudience(), true);
    if (this.audienceMode && !TAURI && !this.opts.remote) win('message', (e) => { if (e.origin === location.origin && e.data === FILL) void this.fullscreen(true); });
    win('paste', (e) => e.stopPropagation(), true);
    win('pagehide', () => { if (!this.audienceMode && !this.closed) this.post({ type: 'end' }); });
    const awake = (): void => void this.stayAwake();
    document.addEventListener('visibilitychange', awake);
    this.offs.push(() => document.removeEventListener('visibilitychange', awake));
    const fs = (): void => {
      if (!TAURI && document.fullscreenElement && !this.closed) void this.holdEscape();
      else this.escHeld = false;
      if (this.full !== 'dom' || document.fullscreenElement || this.closed) return;
      if (this.audienceMode) this.full = null; else void this.exit();
    };
    document.addEventListener('fullscreenchange', fs);
    this.offs.push(() => document.removeEventListener('fullscreenchange', fs));
    this.offs.push(this.doc.on((e) => this.onDoc(e)));
    const ro = new ResizeObserver(() => this.layout());
    ro.observe(this.stage);
    ro.observe(this.nextBox);
    this.offs.push(() => ro.disconnect());
    this.tick = window.setInterval(() => this.onTick(), 250);
    const r = this.root;
    r.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') this.activity();
      if (this.mode === 'laser') this.moveLaser(e);
      if (this.zoomPick) this.zoomHover(e);
      const pan = this.panFrom;
      if (pan && this.zoomed && e.buttons & 1) {
        const fr = this.frame.getBoundingClientRect();
        const lvl = this.zoomLvl, span = 1 - 1 / lvl;
        this.applyZoom({ x: clamp(pan.zx - (e.clientX - pan.x) / Math.max(1, fr.width) / lvl, 0, span), y: clamp(pan.zy - (e.clientY - pan.y) / Math.max(1, fr.height) / lvl, 0, span) }, lvl);
      }
    });
    this.stage.addEventListener('pointerdown', (e) => { this.panFrom = this.zoomed && e.button === 0 ? { x: e.clientX, y: e.clientY, zx: this.zoomed.x, zy: this.zoomed.y } : null; });
    r.addEventListener('pointerup', () => { this.panFrom = null; });
    const split = q(r, '.fd-show-split');
    const setSplit = (pct: number): void => {
      const v = clamp(pct, 35, 80);
      setStyleVar(this.root, '--pv-cur', `${v.toFixed(1)}%`);
      split.setAttribute('aria-valuenow', String(Math.round(v)));
      try { localStorage.setItem(SPLIT_KEY, String(v)); } catch { return; }
    };
    try { const saved = Number(localStorage.getItem(SPLIT_KEY)); if (saved) setSplit(saved); } catch { setSplit(60); }
    if (!split.getAttribute('aria-valuenow')) split.setAttribute('aria-valuenow', '60');
    split.setAttribute('aria-valuemin', '35');
    split.setAttribute('aria-valuemax', '80');
    split.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      split.setPointerCapture(e.pointerId);
      const move = (ev: PointerEvent): void => { setSplit((ev.clientX / Math.max(1, this.root.clientWidth)) * 100); };
      const up = (): void => { split.removeEventListener('pointermove', move); split.removeEventListener('pointerup', up); this.layout(true); };
      split.addEventListener('pointermove', move);
      split.addEventListener('pointerup', up);
    });
    this.nudgeSplit = (d) => { setSplit(Number(split.getAttribute('aria-valuenow') || 60) + d); this.layout(true); };
    r.addEventListener('pointerdown', (e) => {
      const t = e.target as HTMLElement;
      if (this.popOpen() && !t.closest('.fd-show-pop') && !t.closest('[data-act="pen"], [data-act="more"], [data-act="display"]')) { this.closePops(); this.swallow = true; }
    }, true);
    r.addEventListener('click', (e) => {
      if (this.opts.screen) { this.fillScreen(); return; }
      const t = e.target as HTMLElement;
      const b = t.closest<HTMLElement>('[data-act]');
      const swallow = this.swallow;
      this.swallow = false;
      if (b && r.contains(b)) { this.act(b.dataset.act ?? '', b); r.focus({ preventScroll: true }); return; }
      if (!swallow && t.closest('.fd-show-stage')) this.stageClick(e, t);
    });
    r.addEventListener('contextmenu', (e) => { if (onSelectedText(e)) return; e.preventDefault(); if (isTouchInput()) return; if (this.zoomed || this.zoomPick) { this.unzoom(); return; } if ((e.target as HTMLElement).closest('.fd-show-stage') && this.mode === 'pointer' && !this.kiosk()) this.prev(); });
    this.stage.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) < 4 || performance.now() - this.wheelAt < 320 || !this.gridEl.hidden || this.kiosk()) return;
      this.wheelAt = performance.now();
      if (e.deltaY > 0) this.next(); else this.prev();
    }, { passive: true });
    this.stage.addEventListener('pointerleave', () => { if (this.mode === 'laser') { this.showLaser(-1, -1); this.post({ type: 'laser', x: 0, y: 0, on: false }); } });
    installInputKind();
    this.touchGestures();
    this.canvas.addEventListener('pointerdown', (e) => this.inkDown(e));
    this.canvas.addEventListener('pointermove', (e) => this.inkMove(e));
    this.canvas.addEventListener('pointerup', () => this.inkUp());
    this.canvas.addEventListener('pointercancel', () => this.inkUp());
  }

  private touchGestures(): void {
    const pts = new Map<number, { x: number; y: number }>();
    let swipe: { x: number; y: number; t: number; id: number } | null = null;
    let two: { t: number; ok: boolean } | null = null;
    this.stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { swipe = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; two = null; } else { swipe = null; two = { t: performance.now(), ok: true }; }
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch') return;
      const from = pts.get(e.pointerId);
      const s = swipe;
      pts.delete(e.pointerId);
      if (two && from && (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 14 || e.type !== 'pointerup')) two.ok = false;
      if (two && !pts.size) {
        const hit = two.ok && performance.now() - two.t < 450;
        two = null;
        if (hit) { this.swipedAt = performance.now(); this.touchBar(); }
        return;
      }
      if (!s || s.id !== e.pointerId) return;
      swipe = null;
      if (e.type !== 'pointerup' || this.mode !== 'pointer' || this.zoomed || this.zoomPick || !this.gridEl.hidden || this.kiosk() || !this.rehearseEl.hidden) return;
      const dir = horizontalSwipe(e.clientX - s.x, e.clientY - s.y, performance.now() - s.t);
      if (!dir) return;
      this.swipedAt = performance.now();
      if (dir > 0) this.next(); else this.prev();
    };
    this.stage.addEventListener('pointerup', end);
    this.stage.addEventListener('pointercancel', end);
  }

  private touchBar(): void {
    const on = !this.root.classList.contains('is-touchbar');
    setClass(this.root, 'is-touchbar', on);
    this.root.querySelector('.fd-show-tmenu')?.setAttribute('aria-expanded', String(on));
    if (!on) this.closePops();
  }

  private audienceUrl(slide: number): string {
    return `${location.origin}/?audience=1&deck=${encodeURIComponent(this.doc.id)}&slide=${slide}&from=${this.fromStart() ? 'start' : 'current'}${this.opts.custom ? `&custom=${encodeURIComponent(this.opts.custom)}` : ''}`;
  }

  private consoleOn(on: boolean): void {
    this.presenting = on;
    setClass(this.root, 'is-presenter', on);
    setHidden(this.consoleEl, !on);
    this.layout(true);
    this.syncUi();
  }

  private async openAudience(): Promise<void> {
    let d = await showDisplays();
    if (d.count === 1 && d.extendable) d = await extendDisplays().catch(() => d);
    const joined = await screensJoined(this.doc.id);
    if (this.closed) { if (TAURI) void endShow(); return; }
    this.screens = joined;
    this.arranged = arrangement(d);
    this.copied = d.mirrored;
    this.lost = this.arrived = this.slidesClosed = false;
    if (!this.chan && !this.opts.remote) { this.chan = new BroadcastChannel(`formdeck-show-${this.doc.id}`); this.chan.onmessage = (e: MessageEvent<Msg>) => this.onMsg(e.data); }
    if (d.count === 1) { await this.oneDisplay(d); return; }
    const url = this.audienceUrl(Math.max(0, this.cur ? this.curIndex : this.opts.start));
    this.solo = false;
    this.muted = true;
    this.consoleOn(true);
    const at = pickDisplays(d.displays, this.slidesOn);
    if (TAURI) {
      const mine = this.full === 'tauri' && !this.wasFull;
      this.full = 'shell';
      this.slidesOn = at.slides?.id ?? '';
      this.looking = true;
      await placeShow(at, mine, url).catch(() => this.noAudience());
      this.looking = false;
      this.lookedAt = performance.now();
      return;
    }
    const o = at.slides;
    if (o && at.notes?.screen) {
      try { await document.documentElement.requestFullscreen({ navigationUI: 'hide', screen: at.notes.screen } as FullscreenOptions); this.full = 'dom'; } catch { this.full = null; }
    }
    const w = window.open(`${url}${o ? '&placed=1' : ''}`, `formdeck-audience-${this.doc.id}`, o ? `popup,fullscreen,left=${o.left},top=${o.top},width=${o.width},height=${o.height}` : 'popup');
    if (w) this.audienceWin = w;
    else this.noAudience();
  }

  private async oneDisplay(d: Displays): Promise<void> {
    const safe = !d.mirrored && (d.certain || this.screens > 0);
    const notes = safe || await confirmAction('Presenter View', ONE_DISPLAY, 'Show My Notes Here', false, 'Show Slides Only');
    if (this.closed) return;
    this.root.focus({ preventScroll: true });
    if (notes) { this.presenterHere(); return; }
    this.solo = false;
    this.muted = false;
    if (this.presenting) this.consoleOn(false);
    void this.fullscreen(true);
  }

  private async watchDisplays(): Promise<void> {
    if (this.looking || performance.now() - this.lookedAt < WATCH_MS) return;
    this.looking = true;
    try {
      if (this.solo) this.screens = await screensJoined(this.doc.id);
      if (!TAURI && this.solo && this.copied) this.copied = (await showDisplays()).mirrored;
      if (!TAURI) { this.arrived = this.solo && !this.copied && (window.screen as Screen & { isExtended?: boolean }).isExtended === true; return; }
      let d = await showDisplays();
      if (this.closed || !d.count) return;
      this.slidesClosed = !this.solo && !d.slidesOpen;
      if (arrangement(d) === this.arranged) return;
      if (this.solo) { await this.openAudience(); return; }
      if (d.count === 1 && d.extendable) d = await extendDisplays().catch(() => d);
      if (this.closed) return;
      this.arranged = arrangement(d);
      this.lost = d.count === 1;
      if (d.slidesOpen) await placeShow(pickDisplays(d.displays, this.slidesOn), false).catch(() => undefined);
    } finally {
      this.looking = false;
      this.lookedAt = performance.now();
    }
  }

  private statusText(): string {
    if (this.lost) return 'The projector was disconnected. The slides return when it is back.';
    if (this.slidesClosed || this.audienceWin?.closed) return 'Audience window closed';
    if (this.arrived) return 'A second display is connected.';
    if (this.solo) return this.screens ? 'The slides are on another computer.' : 'One display: an audience would see your notes too.';
    return this.rehearsal ? 'Rehearsing' : '';
  }

  private presenterHere(): void {
    this.solo = true;
    this.muted = false;
    this.consoleOn(true);
    void this.fullscreen(true);
  }

  private duplicate(): void {
    if (!this.presenting) return;
    const hadAudience = !this.solo;
    this.solo = false;
    this.muted = hadAudience;
    this.consoleOn(false);
    void this.fullscreen(true);
  }

  private async presenterOn(): Promise<void> {
    if (this.presenting || this.audienceMode) return;
    if (this.audienceWin && !this.audienceWin.closed || this.full === 'shell' && !this.slidesClosed) { this.muted = true; this.consoleOn(true); return; }
    await this.openAudience();
  }

  private noAudience(): void {
    if (this.closed) return;
    this.presenting = false;
    this.muted = false;
    setClass(this.root, 'is-presenter', false);
    setHidden(this.consoleEl, true);
    toast('The slide show window could not open, so the show runs in this window. Allow pop-ups for formdeck to use Presenter View with a second display.');
    void this.fullscreen(true);
    this.layout(true);
    this.syncUi();
  }

  private async swapDisplays(): Promise<void> {
    const d = await showDisplays();
    if (this.solo || d.count === 1) { this.flash('There is no second display to swap with.', 2600); return; }
    const at = pickDisplays(d.displays, nextDisplay(d.displays, pickDisplays(d.displays, this.slidesOn).slides));
    if (TAURI) {
      const before = this.slidesOn;
      this.slidesOn = at.slides?.id ?? '';
      try { await placeShow(at, false); } catch { this.slidesOn = before; this.flash('Could not swap the displays.', 2600); }
      return;
    }
    if (this.audienceWin && !this.audienceWin.closed) {
      const aw = this.audienceWin;
      if (at.slides && at.notes?.screen) {
        try {
          await document.documentElement.requestFullscreen({ navigationUI: 'hide', screen: at.notes.screen } as FullscreenOptions);
          this.full = 'dom';
          this.slidesOn = at.slides.id;
          if (aw.document.fullscreenElement) await aw.document.exitFullscreen().catch(() => undefined);
          aw.moveTo(at.slides.left, at.slides.top);
          aw.resizeTo(at.slides.width, at.slides.height);
          return;
        } catch { this.full = document.fullscreenElement ? 'dom' : null; }
      }
      aw.focus();
      this.flash('Move the slide show window to the other display, then click it or press F for full screen.', 4200);
      return;
    }
    const url = this.audienceUrl(Math.max(0, this.curIndex));
    this.audienceWin = window.open(url, `formdeck-audience-${this.doc.id}`, 'popup');
    if (!this.audienceWin) toast('The audience window was blocked. Allow pop-ups for formdeck.');
  }

  private async fullscreen(on: boolean): Promise<void> {
    if (this.full === 'shell') {
      if (on) return;
      this.full = null;
      await endShow();
      return;
    }
    if (TAURI) {
      try {
        const w = (await import('@tauri-apps/api/window')).getCurrentWindow();
        if (on && this.full !== 'tauri') { this.wasFull = await w.isFullscreen(); if (!this.wasFull) await w.setFullscreen(true); this.full = 'tauri'; }
        else if (!on && this.full === 'tauri') { this.full = null; if (!this.wasFull) await w.setFullscreen(false); }
        return;
      } catch {
        if (!on) return;
      }
    }
    if (on) {
      if (document.fullscreenElement) return;
      try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); this.full = 'dom'; } catch { this.full = null; }
    } else if (this.full === 'dom') {
      this.full = null;
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    }
  }

  private fillAudience(): void {
    const w = this.audienceWin;
    if (TAURI || !w || w.closed) return;
    try {
      if (w.document.fullscreenElement || navigator.userActivation?.isActive !== true) return;
      w.postMessage(FILL, { targetOrigin: location.origin, delegate: 'fullscreen' } as WindowPostMessageOptions);
    } catch { return; }
  }

  private fillScreen(): void {
    this.flash('', -1);
    void this.fullscreen(true);
  }

  private post(m: Msg): void {
    if (this.remote || this.closed) return;
    const out = m.type === 'goto' && m.pos === undefined && this.list ? { ...m, pos: this.pos } : m;
    this.chan?.postMessage(out);
    if (!this.audienceMode && !this.opts.remote) this.opts.live.show(this.doc.id, out as unknown as Record<string, unknown>);
  }

  feed(m: Record<string, unknown>): void { this.onMsg(m as unknown as Msg); }

  private mountAsk(): void {
    const form = el<HTMLFormElement>('<form class="fd-show-ask"><input class="fd-input fd-show-ask-name" type="text" maxlength="40" placeholder="Your name" aria-label="Your name" autocomplete="name"><input class="fd-input fd-show-ask-text" type="text" maxlength="500" placeholder="Ask the presenter a question" aria-label="Ask the presenter a question" autocomplete="off"><button class="fd-btn fd-btn-sm" type="submit">Ask</button></form>');
    const input = q<HTMLInputElement>(form, '.fd-show-ask-text');
    const name = q<HTMLInputElement>(form, '.fd-show-ask-name');
    try { name.value = localStorage.getItem('formdeck_guest_name') ?? ''; } catch { name.value = ''; }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      try { localStorage.setItem('formdeck_guest_name', name.value.trim()); } catch { void 0; }
      this.opts.live.ask(this.doc.id, text, name.value.trim());
      input.value = '';
      input.blur();
    });
    this.root.appendChild(form);
  }

  private addQuestion(item: { deck: string; id: string; name: string; text: string; at: number }): void {
    if (item.deck !== this.doc.id || this.qaList.querySelector(`[data-q="${CSS.escape(item.id)}"]`)) return;
    const row = el('<div class="fd-show-q"><span class="fd-show-q-by"></span><span class="fd-show-q-text"></span></div>');
    row.dataset.q = item.id;
    setText(q(row, '.fd-show-q-by'), item.name);
    setText(q(row, '.fd-show-q-text'), item.text);
    this.qaList.querySelector('.fd-show-q-none')?.remove();
    this.qaList.appendChild(row);
    this.qaList.scrollTop = this.qaList.scrollHeight;
    setText(this.qaLabel, `Questions: ${this.qaList.children.length}`);
  }

  private onMsg(m: Msg): void {
    if (this.closed) return;
    if (m.type === 'hello') { if (!this.audienceMode) this.hello(); return; }
    if (m.type === 'end') { void this.close(); return; }
    if (m.type === 'goto') { this.run(() => this.follow(m)); return; }
    if (m.type === 'cc-toggle') { if (!this.audienceMode) this.toggleCaptions(); return; }
    this.remote = true;
    try {
      if (m.type === 'cc') { this.applyPrefs(m.prefs, false); if (this.audienceMode) this.showCaption(m.on, m.lines); }
      else if (m.type === 'black' || m.type === 'white' || m.type === 'normal') this.setBlank(m.type);
      else if (m.type === 'ink') {
        let strokes = m.strokes;
        if (m.at !== undefined) { strokes = [...(this.ink.get(m.slide) ?? [])]; strokes.splice(m.at, 1, ...m.strokes); }
        this.ink.set(m.slide, strokes);
        if (m.slide === this.cur) this.drawInk();
      }
      else if (m.type === 'laser') this.showLaser(m.on ? m.x : -1, m.y);
      else if (m.type === 'zoom') this.applyZoom(m.on ? { x: m.x, y: m.y } : null, m.k ?? 2);
      else if (m.type === 'media') {
        const a = this.mediaNode(m.slide, m.id);
        if (a && m.play === a.paused) {
          if (Math.abs(a.currentTime - m.t) > 0.5) a.currentTime = m.t;
          if (m.play) this.playMedia(a); else a.pause();
        }
      }
    } finally {
      this.remote = false;
    }
  }

  private hello(): void {
    if (!this.cur) return;
    this.post({ type: 'goto', slide: this.cur, step: this.step, end: this.atEnd });
    if (this.blank !== 'normal') this.post({ type: this.blank });
    for (const [slide, strokes] of this.ink) this.post({ type: 'ink', slide, strokes });
    if (this.ccOn) this.postCaption();
  }

  private follow(m: { slide: string; step: number; end?: boolean; pos?: number }): void {
    this.remote = true;
    try {
      if (m.slide === this.cur && m.step === this.step && !!m.end === this.atEnd) return;
      if (m.end && m.slide === this.cur) { this.setEnd(true); return; }
      if (m.slide === this.cur && !this.atEnd && m.step === this.step + 1) { this.next(); return; }
      if (m.slide === this.cur && this.atEnd && m.step === this.step) { this.setEnd(false); return; }
      if (m.step === 0 && !this.atEnd && m.slide === this.neighbor(1)?.id && this.step >= this.steps.length - 1) { void this.go(m.slide, 'start', true, m.pos); return; }
      if (this.doc.slide(m.slide)) void this.go(m.slide, m.step, false, m.pos).then(() => { if (m.end) this.setEnd(true); });
    } finally {
      this.remote = false;
    }
  }

  private run(fn: () => void): void {
    if (this.busy) { this.rush(); this.queued = fn; } else fn();
  }

  private drain(): void {
    if (this.busy) return;
    const view = this.stale ? this.views.get(this.cur) : undefined;
    this.stale = false;
    if (view) { this.steps = this.stepsFor(view); this.step = clamp(this.step, 0, this.steps.length - 1); this.applyState(view, this.steps, this.step); }
    if (!this.queued) return;
    const fn = this.queued;
    this.queued = null;
    fn();
  }

  private rush(): void {
    this.rushing = true;
    this.wake?.();
    for (const a of [...this.running]) { try { a.finish(); } catch { a.cancel(); } }
  }

  private onKey(e: KeyboardEvent): void {
    if (this.closed || (e.target as Element | null)?.closest?.('.fd-scrim')) return;
    e.stopPropagation();
    if (this.opts.screen) { if (e.key.toLowerCase() === 'f') { e.preventDefault(); this.fillScreen(); } return; }
    if ((e.target as Element | null)?.closest?.('.fd-show-ask')) { if (e.key === 'Escape') (e.target as HTMLElement).blur(); return; }
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if ((e.target as Element | null)?.classList?.contains('fd-show-split') && (k === 'ArrowLeft' || k === 'ArrowRight')) { e.preventDefault(); this.nudgeSplit(k === 'ArrowLeft' ? -2 : 2); return; }
    if ((e.target as Element | null)?.closest?.('.fd-show-ccset')) { if (k === 'Escape') { e.preventDefault(); this.closePops(); this.root.focus({ preventScroll: true }); } return; }
    if (this.helpEl && !this.helpEl.hidden) { if (k === 'Escape' || k === 'F1') { e.preventDefault(); this.toggleHelp(); } return; }
    if (this.allsEl && !this.allsEl.hidden) { this.allsKey(e); return; }
    if (!this.gridEl.hidden) { this.gridKey(e); return; }
    if (!this.rehearseEl.hidden) {
      if (k === 'Escape') { e.preventDefault(); this.rehearsal = null; void this.exit(); }
      else if (k === 'Enter') { e.preventDefault(); this.keepTimings(); }
      return;
    }
    if (this.kiosk() && !/^(Escape|-|f|F|j|J)$/.test(k)) return;
    if (mod || e.altKey) {
      const low = k.toLowerCase();
      if (mod && low === 'p') { const was = this.marker; this.usePen(); this.setMode(this.mode === 'pen' && !was ? 'pointer' : 'pen'); }
      else if (mod && low === 'i') { if (this.mode === 'pen' && this.marker) this.setMode('pointer'); else this.useMarker(); }
      else if (mod && low === 'e') this.act('eraser');
      else if (mod && low === 'l') this.act('laser');
      else if (mod && low === 'm') this.toggleInkShown();
      else if (mod && low === 's') this.toggleAllSlides();
      else if (mod && low === 'h') { setClass(this.root, 'is-bar-off', true); setClass(this.root, 'is-ptr-off', true); this.closePops(); }
      else if (mod && low === 'a') { setClass(this.root, 'is-bar-off', false); setClass(this.root, 'is-ptr-off', false); this.setMode('pointer'); }
      else if (e.altKey && !mod && (k === 'Home' || k === 'End')) this.bookmark(k === 'End' ? 1 : -1);
      else if (e.altKey && !mod && this.mediaKey(e, low)) { }
      else return;
      e.preventDefault();
      return;
    }
    if (k === 'Tab') { e.preventDefault(); this.hotspot(e.shiftKey ? -1 : 1); return; }
    if (k === 'Enter' && this.hot?.isConnected && !this.typed) { e.preventDefault(); this.followHot(); return; }
    if (/^[0-9]$/.test(k)) { e.preventDefault(); this.typed = (this.typed + k).slice(-4); this.flash(`Go to slide ${this.typed}`, 0); return; }
    if (k === 'Enter' && this.typed) {
      e.preventDefault();
      const s = this.doc.deck.slides[Number(this.typed) - 1];
      this.typed = '';
      this.flash('', -1);
      if (s) this.jump(s.id);
      return;
    }
    if (this.typed) { this.typed = ''; this.flash('', -1); }
    const name = KEYS[k];
    if (!name) return;
    e.preventDefault();
    this.act(name);
  }

  private gridKey(e: KeyboardEvent): void {
    const n = this.doc.deck.slides.length, cols = this.grid?.columns() ?? 1;
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols, Home: -n, End: n, PageDown: cols * 3, PageUp: -cols * 3 };
    const d = moves[e.key];
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (d !== undefined) { e.preventDefault(); this.gridFocus = clamp(this.gridFocus + d, 0, n - 1); this.grid?.focus(this.gridFocus); return; }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const s = this.doc.deck.slides[this.gridFocus];
      this.toggleGrid();
      if (s) this.jump(s.id);
      return;
    }
    if (e.key === 'Escape' || e.key === 'g' || e.key === 'G' || e.key === '-') { e.preventDefault(); this.toggleGrid(); }
  }

  private kiosk(): boolean { return !!this.opts.screen || !!this.set.kiosk && !this.audienceMode && !this.rec; }

  private act(name: string, anchor?: HTMLElement): void {
    if (this.kiosk() && NAV.has(name)) return;
    switch (name) {
      case 'next': this.next(); break;
      case 'prev': this.prev(); break;
      case 'first':
      case 'last': {
        const ids = this.list ?? this.doc.deck.slides.filter((s) => !s.hidden).map((s) => s.id);
        const order = name === 'first' ? ids.map((id, i) => [id, i] as const) : ids.map((id, i) => [id, i] as const).reverse();
        const hit = order.find(([id]) => this.doc.slide(id));
        if (hit) this.run(() => void this.go(hit[0], name === 'first' ? 'start' : 'built', false, this.list ? hit[1] : undefined));
        break;
      }
      case 'captions': this.toggleCaptions(); break;
      case 'rec-toggle': this.rec?.toggle(); break;
      case 'rec-stop': void this.exit(); break;
      case 'rec-retake': this.rec?.retake(); break;
      case 'black': this.setBlank(this.blank === 'black' ? 'normal' : 'black'); break;
      case 'white': this.setBlank(this.blank === 'white' ? 'normal' : 'white'); this.closePops(); break;
      case 'escape':
        if (this.popOpen()) this.closePops();
        else if (this.zoomed || this.zoomPick) this.unzoom();
        else if (this.mode !== 'pointer') this.setMode('pointer');
        else void this.exit();
        break;
      case 'grid':
      case 'grid-close': this.toggleGrid(); break;
      case 'laser': this.setMode(this.mode === 'laser' ? 'pointer' : 'laser'); break;
      case 'eraser': this.setMode(this.mode === 'eraser' ? 'pen' : 'eraser'); break;
      case 'pen':
        if (anchor) this.togglePop(this.pens, anchor);
        if (this.mode !== 'pen' && this.mode !== 'eraser') this.setMode('pen');
        break;
      case 'color': this.pen = anchor?.dataset.color ?? this.pen; this.marker = false; this.setMode('pen'); break;
      case 'highlighter': this.useMarker(); break;
      case 'clear': this.clearInk(); break;
      case 'pointer': this.setMode('pointer'); this.closePops(); break;
      case 'more': if (anchor) this.togglePop(this.more, anchor); break;
      case 'auto': this.toggleAuto(); this.closePops(); break;
      case 'auto-advance': this.aa.toggle(); break;
      case 'bar': this.root.classList.toggle('is-bar-off'); this.closePops(); break;
      case 'touch-bar': this.touchBar(); break;
      case 'fullscreen': if (this.full !== 'shell') void this.fullscreen(!(document.fullscreenElement || this.full === 'tauri')); this.closePops(); break;
      case 'end': this.closePops(); void this.exit(); break;
      case 'timer-pause':
        if (this.timerPausedAt) { this.timerPaused += performance.now() - this.timerPausedAt; this.timerPausedAt = 0; } else this.timerPausedAt = performance.now();
        this.syncTimerButton();
        break;
      case 'timer-reset': this.t0 = performance.now(); this.timerPaused = 0; if (this.timerPausedAt) this.timerPausedAt = this.t0; this.onTick(); break;
      case 'notes-minus':
      case 'notes-plus':
        this.nfs = clamp(this.nfs + (name === 'notes-plus' ? 2 : -2), 12, 44);
        setStyleVar(this.notes, '--notes-fs', `${this.nfs}px`);
        try { localStorage.setItem(NOTES_KEY, String(this.nfs)); } catch { break; }
        break;
      case 'rehearse': this.toggleRehearse(); break;
      case 'display': if (anchor) this.togglePop(this.displayPop, anchor); break;
      case 'swap': this.closePops(); void this.swapDisplays(); break;
      case 'use-display': this.closePops(); void this.openAudience(); break;
      case 'show-screen': this.closePops(); void import('../ui/dialogs-screen').then((m) => m.screenDialog(this.doc.id)); break;
      case 'duplicate': this.closePops(); this.duplicate(); break;
      case 'presenter-on': this.closePops(); void this.presenterOn(); break;
      case 'presenter-off': this.closePops(); this.duplicate(); break;
      case 'zoom':
        if (this.zoomed || this.zoomPick) this.unzoom();
        else { this.zoomPick = true; this.setMode('pointer'); setClass(this.root, 'is-zoompick', true); this.flash('Click the part of the slide to zoom into. Esc returns.', 2600); }
        break;
      case 'zoom-in': this.stepZoom(1); break;
      case 'zoom-out': this.stepZoom(-1); break;
      case 'next-hidden': {
        const slides = this.doc.deck.slides;
        const at = slides.findIndex((s) => s.id === this.cur);
        const nxt = slides.slice(at + 1).find((s) => s.hidden);
        if (nxt) this.jump(nxt.id);
        break;
      }
      case 'help': this.toggleHelp(); break;
      case 'keep': this.keepTimings(); break;
      case 'discard': this.rehearsal = null; void this.exit(); break;
    }
    this.syncTools();
  }

  private stageClick(e: MouseEvent, t: HTMLElement): void {
    if (e.button !== 0 || this.mode === 'pen' || this.mode === 'eraser' || !this.rehearseEl.hidden || performance.now() - this.swipedAt < 450) return;
    if (this.zoomPick) { this.zoomPick = false; setClass(this.root, 'is-zoompick', false); setHidden(q(this.frame, '.fd-show-zoombox'), true); this.applyZoom(this.zoomAt(e)); this.syncTools(); return; }
    if (this.zoomed) return;
    if (this.audienceMode && !TAURI && !this.tapped && !document.fullscreenElement) { this.tapped = true; this.flash('', -1); void this.fullscreen(true); return; }
    if (this.atEnd) { this.next(); return; }
    if (this.blank !== 'normal') { this.setBlank('normal'); return; }
    const rl = t.closest<HTMLElement>('.fd-r[data-link]');
    if (rl) { const v = rl.dataset.link ?? ''; if (v.startsWith('#')) this.jump(v.slice(1)); else openUrl(v); return; }
    const node = t.closest<HTMLElement>('.fd-el[data-id]');
    const elm = node?.dataset.id ? this.doc.element(this.cur, node.dataset.id) : undefined;
    if (elm?.link) {
      if ('url' in elm.link) openUrl(elm.link.url);
      else { this.zoomBack = elm.link.back && this.doc.slide(elm.link.slide) ? { from: this.cur, to: elm.link.slide } : null; this.jump(elm.link.slide); }
      return;
    }
    if (elm?.type === 'media') {
      const a = elm.kind === 'audio' ? this.audioFor(this.cur, elm) : node?.querySelector('video');
      if (a && !(a instanceof HTMLVideoElement && a.controls)) { if (a.paused) this.playMedia(a); else a.pause(); }
      return;
    }
    if (this.doc.slide(this.cur)?.transition?.advanceOnClick === false || this.kiosk()) return;
    this.next();
  }

  private jump(id: string): void {
    if (this.doc.slide(id)) this.run(() => void this.go(id, 'start', true));
  }

  next(): void {
    if (this.closed) return;
    if (this.busy) { this.rush(); return; }
    if (this.atEnd) { void this.exit(); return; }
    if (this.step < this.steps.length - 1) { void this.advanceStep(); return; }
    const zb = this.zoomBack;
    this.zoomBack = null;
    if (zb && zb.to === this.cur && this.doc.slide(zb.from)) { void this.go(zb.from, 'built', true); return; }
    const n = this.nav(1);
    if (n) { void this.go(n[0].id, 'start', true, n[1]); return; }
    this.setEnd(true);
  }

  prev(): void {
    if (this.closed) return;
    if (this.busy) { this.rush(); return; }
    if (this.atEnd) { this.setEnd(false); return; }
    if (this.step > 0) {
      this.step--;
      this.stepMedia(this.step, false);
      this.post({ type: 'goto', slide: this.cur, step: this.step });
      const v = this.views.get(this.cur);
      if (v) this.applyState(v, this.steps, this.step);
      this.rec?.back();
      this.armAuto();
      this.syncUi();
      return;
    }
    const p = this.nav(-1);
    if (p) void this.go(p[0].id, 'built', false, p[1]);
  }

  private setEnd(on: boolean): void {
    this.atEnd = on;
    setHidden(this.endEl, !on);
    this.post({ type: 'goto', slide: this.cur, step: this.step, end: on });
    if (on) this.clearAuto(); else this.armAuto();
    this.syncUi();
  }

  private neighbor(dir: 1 | -1): Slide | undefined {
    return this.nav(dir)?.[0];
  }

  private adjacent(dir: 1 | -1): Slide | undefined {
    const slides = this.doc.deck.slides;
    let i = slides.findIndex((s) => s.id === this.cur);
    if (i < 0) i = dir > 0 ? this.curIndex - 1 : this.curIndex;
    for (i += dir; i >= 0 && i < slides.length; i += dir) if (!slides[i].hidden) return slides[i];
    return undefined;
  }

  private view(id: string): SlideView {
    let v = this.views.get(id);
    if (v) return v;
    v = new SlideView(() => this.doc.deck, id, 'show');
    v.setScale(this.k);
    v.update();
    this.stash.appendChild(v.el);
    v.fitAll();
    this.tame(v);
    this.views.set(id, v);
    return v;
  }

  private drop(id: string): void {
    const v = this.views.get(id);
    if (!v) return;
    this.views.delete(id);
    this.holds = this.holds.filter((h) => { if (h.view !== v) return true; h.anim.cancel(); return false; });
    for (const m of Array.from(v.el.querySelectorAll('video'))) m.pause();
    v.el.remove();
  }

  private warm(): void {
    if (this.closed || this.busy) return;
    const keep = new Set([this.cur]);
    for (const s of [this.neighbor(1), this.neighbor(-1)]) if (s) { keep.add(s.id); this.view(s.id); }
    const next = this.neighbor(1);
    if (next) void this.decode(this.view(next.id), false);
    for (const id of [...this.views.keys()]) if (!keep.has(id) && !this.layers.some((l) => l.contains(this.views.get(id)?.el ?? null))) this.drop(id);
  }

  private stepsFor(view: SlideView): Step[] {
    const s = view.slide;
    const steps = s && !this.set.noAnimation ? buildSteps(s, (id) => this.paras(view, id).length, this.doc.deck.size) : [[]];
    for (const m of s ? mediaOf(s.elements) : []) {
      if (!m.sequence || m.autoplay || m.narration) continue;
      const st: Step = [];
      this.mediaSteps.set(st, m);
      steps.push(st);
    }
    return steps;
  }

  private stepMedia(upto: number, play: boolean): void {
    for (let i = this.steps.length - 1; i >= 0; i--) {
      const m = this.mediaSteps.get(this.steps[i]);
      if (!m || (play ? i !== upto : i <= upto)) continue;
      const a = this.mediaNode(this.cur, m.id);
      if (!a) continue;
      if (play) this.playMedia(a);
      else { a.pause(); this.prep(a, m, a.closest<HTMLElement>('.fd-el')); }
    }
  }

  private bookmark(dir: 1 | -1): void {
    const s = this.doc.slide(this.cur);
    const nodes = (s ? mediaOf(s.elements) : []).filter((m) => m.bookmarks?.length).map((m) => this.mediaNode(this.cur, m.id)).filter((a): a is HTMLMediaElement => !!a);
    const a = nodes.find((n) => !n.paused) ?? nodes.find((n) => n.currentTime > 0) ?? nodes[0];
    if (a && !seekBookmark(a, dir)) this.flash(dir > 0 ? 'No later bookmark' : 'No earlier bookmark');
  }

  private nodeOf(view: SlideView, id: string): HTMLElement | null {
    return view.nodeFor(id) ?? view.content.querySelector<HTMLElement>(`.fd-el[data-id="${CSS.escape(id)}"]`);
  }

  private paras(view: SlideView, id: string): HTMLElement[] {
    const node = this.nodeOf(view, id);
    return node ? Array.from(node.querySelectorAll<HTMLElement>('.fd-flow > p.fd-p')).filter((p) => (p.textContent ?? '').trim() !== '') : [];
  }

  private unitNode(view: SlideView, u: Unit): HTMLElement | null {
    return u.para < 0 ? this.nodeOf(view, u.id) : this.paras(view, u.id)[u.para] ?? null;
  }

  private fxFor(view: SlideView, it: Item, node: HTMLElement): ReturnType<typeof effectFx> {
    const size = this.doc.deck.size;
    return effectFx(it.fx, it.kind, it.dir, boxOf(node, view.inner), size.w, size.h, it.unit.para < 0 ? natural(node) : 1, it.motion);
  }

  private applyState(view: SlideView, steps: Step[], upto: number): void {
    this.holds = this.holds.filter((h) => { if (h.view !== view) return true; h.anim.cancel(); return false; });
    const { hidden, held } = buildState(steps, upto);
    for (const n of Array.from(view.el.querySelectorAll('.fd-anim-hidden'))) n.classList.remove('fd-anim-hidden');
    for (const u of hidden) this.unitNode(view, u)?.classList.add('fd-anim-hidden');
    for (const it of held) {
      const node = this.unitNode(view, it.unit);
      if (!node) continue;
      const f = this.fxFor(view, it, node).frames;
      const last = f[f.length - 1];
      this.holds.push({ view, anim: node.animate([last, last], { duration: 0, fill: 'forwards' }) });
    }
    const slide = view.slide;
    if (slide) for (const e of slide.elements) if (e.link) this.nodeOf(view, e.id)?.classList.add('is-link');
  }

  private async playStep(view: SlideView, step: Step): Promise<void> {
    const anims: Animation[] = [];
    for (const it of step) {
      const node = this.unitNode(view, it.unit);
      if (!node) continue;
      const fx = this.fxFor(view, it, node);
      node.classList.remove('fd-anim-hidden');
      const a = node.animate(fx.frames, { duration: this.rushing ? 0 : fx.instant ? 1 : Math.max(1, it.dur), delay: this.rushing ? 0 : it.start, fill: 'both', easing: fx.easing });
      anims.push(a);
      void a.finished.then(() => {
        if (it.kind === 'exit') node.classList.add('fd-anim-hidden');
        if (fx.hold) this.holds.push({ view, anim: a }); else a.cancel();
      }, () => undefined);
    }
    if (!anims.length) return;
    this.running.push(...anims);
    await Promise.allSettled(anims.map((a) => a.finished));
    this.running = this.running.filter((a) => !anims.includes(a));
  }

  private async decode(view: SlideView, wait = true): Promise<void> {
    const imgs = Array.from(view.el.querySelectorAll('img'));
    const vids = Array.from(view.el.querySelectorAll('video')).filter((v) => v.readyState < 2 && !v.error);
    if ((!imgs.length && !vids.length) || this.rushing) return;
    const frame = (v: HTMLVideoElement): Promise<void> => new Promise<void>((r) => { v.addEventListener('loadeddata', () => r(), { once: true }); v.addEventListener('error', () => r(), { once: true }); });
    const all = Promise.allSettled([...imgs.map((i) => i.decode()), ...vids.map(frame)]);
    if (!wait) return;
    await Promise.race([all, new Promise<void>((r) => { this.wake = r; window.setTimeout(r, 1500); })]);
    this.wake = null;
  }

  private put(layer: HTMLElement, view: SlideView): void {
    for (const c of Array.from(layer.children)) if (c !== view.el) this.stash.appendChild(c);
    if (view.el.parentElement !== layer) layer.appendChild(view.el);
  }

  private async swap(from: SlideView | null, to: SlideView, slide: Slide, animate: boolean, moved?: Map<string, [number, number]>): Promise<void> {
    const front = this.layers[this.front], back = this.layers[1 - this.front];
    if (from === to) { this.put(front, to); return; }
    await this.decode(to);
    if (this.closed) return;
    const tr = animate && from ? slide.transition : null;
    const dur = this.rushing ? 0 : Math.max(0, (tr?.duration ?? 0.7) * 1000);
    back.classList.add('is-top');
    this.put(back, to);
    let anims: Animation[] = [];
    if (tr && tr.type !== 'none' && dur > 0 && from) {
      const prev = from.slide;
      anims = (tr.type === 'morph' && prev ? morph(from, to, this.doc.deck, prev, slide, dur, moved) : null) ?? this.layerAnims(front, back, tr.type === 'morph' ? 'fade' : tr.type, tr.dir, dur);
    }
    if (anims.length) {
      this.running.push(...anims);
      await Promise.allSettled(anims.map((a) => a.finished));
      this.running = this.running.filter((a) => !anims.includes(a));
      for (const a of anims) a.cancel();
    }
    for (const l of this.layers) { l.classList.remove('is-top'); l.style.removeProperty('transform-origin'); }
    for (const c of Array.from(front.children)) this.stash.appendChild(c);
    this.front = 1 - this.front;
  }

  private layerAnims(front: HTMLElement, back: HTMLElement, type: string, dir: Dir | undefined, dur: number): Animation[] {
    const plan = transitionPlan(type, dir);
    if (!plan) return [];
    const opt: KeyframeAnimationOptions = { duration: dur, easing: plan.easing, fill: 'both' };
    if (plan.fromTop) { front.classList.add('is-top'); back.classList.remove('is-top'); }
    if (plan.origins) { front.style.transformOrigin = plan.origins[0]; back.style.transformOrigin = plan.origins[1]; }
    const out: Animation[] = [];
    if (plan.from) out.push(front.animate(plan.from, opt));
    if (plan.to) out.push(back.animate(plan.to, opt));
    return out;
  }

  private posOf(id: string): number {
    const list = this.list;
    if (!list) return -1;
    if (list[this.pos] === id) return this.pos;
    const i = list.indexOf(id, Math.max(0, this.pos));
    if (i >= 0 || list.includes(id)) return i >= 0 ? i : list.indexOf(id);
    this.list = null;
    return -1;
  }

  private async go(id: string, at: 'start' | 'built' | number, animate: boolean, pos?: number): Promise<void> {
    const slide = this.doc.slide(id);
    if (!slide || this.closed) return;
    if ((this.zoomed || this.zoomPick) && id !== this.cur && !this.remote) this.unzoom();
    this.busy++;
    try {
      this.clearAuto();
      const prevId = this.cur;
      const from = prevId ? this.views.get(prevId) ?? null : null;
      const to = this.view(id);
      const steps = this.stepsFor(to);
      const last = steps.length - 1;
      const target = at === 'built' ? last : at === 'start' ? 0 : clamp(at, 0, last);
      const moved = from && prevId !== id ? displaced(this.steps, this.step) : undefined;
      this.pos = pos !== undefined && pos >= 0 && this.list?.[pos] === id ? pos : this.posOf(id);
      this.post({ type: 'goto', slide: id, step: target });
      this.rehearseMark();
      this.rec?.leave(id);
      if (from && prevId !== id) this.mediaLeave(from, prevId);
      if (this.atEnd) { this.atEnd = false; setHidden(this.endEl, true); }
      this.cur = id;
      this.curIndex = this.doc.slideIndex(id);
      this.steps = steps;
      this.step = target;
      this.enteredAt = performance.now();
      if (this.autoPaused) this.pausedAt = this.enteredAt;
      this.applyState(to, steps, at === 'start' ? -1 : target);
      this.clearCanvas();
      this.syncUi();
      await this.swap(from, to, slide, animate, moved);
      if (!this.closed && this.cur === id) { this.rec?.enter(id, this.enteredAt); this.mediaEnter(to, this.doc.slide(id) ?? slide); }
      if (at === 'start' && steps[0].length && !this.closed) await this.playStep(to, steps[0]);
    } finally {
      this.busy--;
      if (!this.busy) this.rushing = false;
    }
    if (this.closed) return;
    this.drawInk();
    this.armAuto();
    requestAnimationFrame(() => this.warm());
    this.drain();
  }

  private async advanceStep(): Promise<void> {
    const view = this.views.get(this.cur);
    if (!view) return;
    this.clearAuto();
    this.step++;
    this.stepMedia(this.step, true);
    this.rec?.click(this.step);
    this.post({ type: 'goto', slide: this.cur, step: this.step });
    this.busy++;
    try {
      await this.playStep(view, this.steps[this.step] ?? []);
    } finally {
      this.busy--;
      if (!this.busy) this.rushing = false;
    }
    if (this.closed) return;
    this.armAuto();
    this.syncUi();
    this.drain();
  }

  private armAuto(): void {
    this.clearAuto();
    const t = this.doc.slide(this.cur)?.transition?.advanceAfter;
    const timed = typeof t === 'number' && t >= 0 && (this.set.useTimings !== false || !!this.set.kiosk);
    if ((!timed && !this.aa.on) || this.autoPaused || this.atEnd || this.audienceMode || this.rehearsal || this.rec || this.busy || this.closed) return;
    const left = Math.max(1, this.steps.length - this.step);
    const spent = (performance.now() - this.enteredAt) / 1000;
    const wait = timed ? Math.max(0, (t - spent) / left) * 1000 : this.aa.ms();
    if (this.aa.on) { this.aa.arm(wait); return; }
    this.autoTimer = window.setTimeout(() => { this.autoTimer = 0; this.next(); }, wait);
  }

  private clearAuto(): void {
    window.clearTimeout(this.autoTimer);
    this.autoTimer = 0;
    this.aa.stop();
  }

  private toggleAuto(): void {
    this.autoPaused = !this.autoPaused;
    if (this.autoPaused) { this.pausedAt = performance.now(); this.clearAuto(); }
    else { this.enteredAt += performance.now() - this.pausedAt; this.armAuto(); }
    setText(this.more.querySelector('[data-act="auto"] .fd-menu-label'), this.autoPaused ? 'Resume automatic advance' : 'Pause automatic advance');
    this.flash(this.autoPaused ? 'Automatic advance paused. Press S to resume.' : 'Automatic advance resumed');
  }

  private onDoc(e: DocEvent): void {
    if (this.closed) return;
    const t = e.touched, deck = this.doc.deck;
    const broad = t.all || t.theme || t.layouts || t.masters || t.size || t.media || t.order;
    for (const [id, v] of this.views) {
      if (!this.doc.slide(id)) { this.drop(id); continue; }
      if (broad || t.slides.has(id)) { v.update(t); v.fitAll(); this.tame(v); }
    }
    for (const [id, v] of this.previews) {
      if (!this.doc.slide(id)) { v.el.remove(); this.previews.delete(id); }
      else if (broad || t.slides.has(id)) { v.update(t); v.fitAll(); }
    }
    if (t.size) this.layout(true);
    this.grid?.sync(t);
    if (!deck.slides.length) { void this.close(); return; }
    if (!this.doc.slide(this.cur)) {
      const list = this.list;
      if (list) {
        const at = list[this.pos] === this.cur ? this.pos : list.indexOf(this.cur);
        const base = at >= 0 ? at : this.pos;
        let k = -1;
        for (let j = base + 1; j < list.length && k < 0; j++) if (this.doc.slide(list[j])) k = j;
        for (let j = Math.min(base, list.length) - 1; j >= 0 && k < 0; j--) if (this.doc.slide(list[j])) k = j;
        if (k >= 0) {
          const id = list[k];
          const nk = this.prune(k);
          this.run(() => void this.go(id, 'built', false, nk));
          return;
        }
        this.prune(-1);
        if (!this.audienceMode && !this.opts.remote) toast('The slide range or custom show no longer has any slides, so the whole deck plays.');
      }
      const i = clamp(this.curIndex, 0, deck.slides.length - 1);
      const s = deck.slides.slice(i).find((x) => !x.hidden) ?? deck.slides.slice(0, i).reverse().find((x) => !x.hidden) ?? deck.slides[i];
      this.run(() => void this.go(s.id, 'built', false));
      return;
    }
    this.curIndex = this.doc.slideIndex(this.cur);
    if (this.list) {
      const l = this.list;
      const at = l[this.pos] === this.cur ? this.pos : l.indexOf(this.cur, Math.max(0, this.pos));
      const nk = this.prune(at >= 0 ? at : l.indexOf(this.cur));
      if (nk >= 0) this.pos = nk;
    }
    const view = this.views.get(this.cur);
    if (view && (broad || t.slides.has(this.cur))) {
      this.steps = this.stepsFor(view);
      this.step = clamp(this.step, 0, this.steps.length - 1);
      if (this.busy) this.stale = true;
      else this.applyState(view, this.steps, this.step);
    }
    this.syncUi();
  }

  private prune(keep: number): number {
    const list = this.list;
    if (!list) return -1;
    const next: string[] = [];
    let out = -1;
    list.forEach((id, i) => {
      if (i === keep) out = next.length;
      if (this.doc.slide(id)) next.push(id);
    });
    if (next.length === list.length) return keep;
    this.list = next.length ? next : null;
    return next.length ? out : -1;
  }

  private tame(view: SlideView): void {
    const slide = view.slide;
    if (!slide) return;
    const isCur = view.slideId === this.cur && !this.busy;
    for (const m of mediaOf(slide.elements)) {
      if ((m.hideInShow && m.kind === 'audio') || m.narration) this.nodeOf(view, m.id)?.classList.add('is-show-hidden');
      if (m.kind !== 'video') continue;
      const v = this.nodeOf(view, m.id)?.querySelector('video');
      if (v?.dataset.tamed) this.prep(v, m, this.nodeOf(view, m.id), false);
      if (!v || v.dataset.tamed) continue;
      v.dataset.tamed = '1';
      v.autoplay = false;
      v.pause();
      this.prep(v, m, this.nodeOf(view, m.id));
      const sid = view.slideId;
      v.addEventListener('play', () => this.post({ type: 'media', slide: sid, id: m.id, play: true, t: v.currentTime }));
      v.addEventListener('pause', () => this.post({ type: 'media', slide: sid, id: m.id, play: false, t: v.currentTime }));
      if (isCur && m.autoplay) this.playMedia(v);
    }
    if (!this.opts.remote) for (const c of camerasOf(slide.elements)) this.cameraIn(view, c);
  }

  private cameraStream(): Promise<MediaStream | null> {
    this.camStream ??= navigator.mediaDevices?.getUserMedia
      ? navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }).catch(() => { this.flash('The camera could not be opened. Check the camera permission.', 4000); return null; })
      : Promise.resolve(null);
    return this.camStream;
  }

  private cameraIn(view: SlideView, e: ShapeElement): void {
    const node = this.nodeOf(view, e.id);
    if (!node || node.querySelector('.fd-show-cam')) return;
    const v = document.createElement('video');
    v.className = 'fd-show-cam';
    v.muted = true;
    v.playsInline = true;
    v.hidden = true;
    if (e.geom === 'ellipse') v.classList.add('is-round');
    else if (e.geom === 'roundRect') v.classList.add('is-rounded');
    node.appendChild(v);
    void this.cameraStream().then((s) => {
      if (!s || this.closed) return;
      v.srcObject = s;
      v.addEventListener('loadeddata', () => setHidden(v, false), { once: true });
      void v.play().catch(() => undefined);
    });
  }

  private prep(a: HTMLMediaElement, m: MediaElement, node: HTMLElement | null = null, reset = true): void {
    preparePlayback(a, m, node, this.muted, reset);
  }

  private audioFor(slideId: string, m: MediaElement): HTMLAudioElement {
    const key = `${slideId}:${m.id}`;
    let a = this.audio.get(key);
    if (!a) {
      const au = new Audio(mediaUrl(m.src));
      au.preload = 'auto';
      au.addEventListener('play', () => this.post({ type: 'media', slide: slideId, id: m.id, play: true, t: au.currentTime }));
      au.addEventListener('pause', () => this.post({ type: 'media', slide: slideId, id: m.id, play: false, t: au.currentTime }));
      this.audio.set(key, au);
      a = au;
    }
    this.prep(a, m);
    return a;
  }

  private mediaNode(slideId: string, id: string): HTMLMediaElement | null {
    const m = this.doc.element(slideId, id);
    if (!m || m.type !== 'media') return null;
    if (m.kind === 'audio') return this.audioFor(slideId, m);
    const v = this.views.get(slideId);
    return v ? this.nodeOf(v, id)?.querySelector('video') ?? null : null;
  }

  private playMedia(a: HTMLMediaElement): void {
    a.muted = this.muted || mutedOf(a);
    void a.play().catch(() => {
      if (!a.muted && !this.soundHinted) { this.soundHinted = true; this.flash('Sound blocked: press Alt+U or click to unmute', 4000); }
      a.muted = true;
      return a.play().catch(() => undefined);
    });
  }

  private soundHinted = false;

  private mediaKey(e: KeyboardEvent, low: string): boolean {
    const s = this.doc.deck.slides.find((x) => x.id === this.cur);
    const nodes = (s ? mediaOf(s.elements) : []).map((m) => this.mediaNode(this.cur, m.id)).filter((a): a is HTMLMediaElement => !!a);
    const a = nodes.find((n) => !n.paused) ?? nodes[0];
    const k = e.key;
    if (low === 'p' && !e.shiftKey) { if (a) { if (a.paused) this.playMedia(a); else a.pause(); } }
    else if (low === 'q' && !e.shiftKey) { if (a) { a.pause(); a.currentTime = 0; } }
    else if (low === 'u' && !e.shiftKey) {
      this.muted = !this.muted;
      for (const n of nodes) n.muted = this.muted;
      this.flash(this.muted ? 'Sound off' : 'Sound on', 1200);
    } else if ((k === 'ArrowUp' || k === 'ArrowDown') && !e.shiftKey) {
      for (const n of nodes) n.volume = clamp(n.volume + (k === 'ArrowUp' ? 0.1 : -0.1), 0, 1);
      if (a) this.flash(`Volume ${Math.round(a.volume * 100)}%`, 1200);
    } else if ((k === 'PageDown' || k === 'PageUp') && e.shiftKey) {
      if (a) a.currentTime = clamp(a.currentTime + (k === 'PageDown' ? 3 : -3), 0, Number.isFinite(a.duration) ? a.duration : a.currentTime + 3);
    } else return false;
    return true;
  }

  private mediaEnter(view: SlideView, slide: Slide): void {
    for (const m of mediaOf(slide.elements)) {
      if (m.kind === 'video') {
        const v = this.nodeOf(view, m.id)?.querySelector('video');
        if (!v) continue;
        this.prep(v, m, this.nodeOf(view, m.id));
        if (m.autoplay) this.playMedia(v);
      } else if (m.autoplay && !(m.narration && (this.set.noNarration || this.rec))) this.playMedia(this.audioFor(slide.id, m));
    }
  }

  private mediaLeave(view: SlideView, slideId: string): void {
    for (const v of Array.from(view.el.querySelectorAll('video'))) v.pause();
    for (const [k, a] of this.audio) if (k.startsWith(`${slideId}:`)) a.pause();
  }

  private layout(force = false): void {
    if (this.closed) return;
    const size = this.doc.deck.size;
    const dock = this.ccView.dock(this.stage.clientHeight);
    const W = this.stage.clientWidth, H = this.stage.clientHeight - dock.top - dock.bottom;
    if (W && H > 0) {
      const k = Math.min(W / size.w, H / size.h);
      const fw = Math.round(size.w * k * 100) / 100, fh = Math.round(size.h * k * 100) / 100;
      if (force || k !== this.k || fw !== this.fw || fh !== this.fh) {
        this.k = k;
        this.fw = fw;
        this.fh = fh;
        this.frame.style.width = `${fw}px`;
        this.frame.style.height = `${fh}px`;
        for (const v of this.views.values()) v.setScale(k);
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = Math.max(1, Math.round(fw * dpr));
        this.canvas.height = Math.max(1, Math.round(fh * dpr));
        this.drawInk();
      }
      this.ccView.place(this.stage, this.fw, this.fh);
    }
    this.syncNext();
  }

  private activity(): void {
    if (this.presenting) return;
    setClass(this.root, 'is-active', true);
    setClass(this.root, 'is-idle', false);
    window.clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => {
      if (this.popOpen() || this.bar.matches(':hover')) { this.activity(); return; }
      setClass(this.root, 'is-active', false);
      setClass(this.root, 'is-idle', true);
    }, IDLE_MS);
  }

  private flash(text: string, ms = 1800): void {
    window.clearTimeout(this.chipTimer);
    setText(this.chip, text);
    setHidden(this.chip, ms < 0 || !text);
    if (ms > 0) this.chipTimer = window.setTimeout(() => setHidden(this.chip, true), ms);
  }

  private togglePop(pop: HTMLElement, anchor: HTMLElement): void {
    const open = pop.hidden;
    this.closePops();
    if (!open) return;
    setHidden(pop, false);
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = `${clamp(r.left, 8, window.innerWidth - w - 8)}px`;
    pop.style.top = `${r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8}px`;
    setClass(this.root, 'is-pinned', true);
  }

  private closePops(): void {
    setHidden(this.pens, true);
    setHidden(this.more, true);
    setHidden(this.displayPop, true);
    setClass(this.root, 'is-pinned', false);
  }

  private applyZoom(z: { x: number; y: number } | null, lvl = 2): void {
    this.zoomed = z;
    this.zoomLvl = z ? lvl : 2;
    const wrap = q(this.frame, '.fd-show-zoomwrap');
    setClass(this.frame, 'is-zoomed', !!z);
    wrap.style.transform = z ? `scale(${lvl}) translate(${(-z.x * 100).toFixed(3)}%, ${(-z.y * 100).toFixed(3)}%)` : '';
    this.post(z ? { type: 'zoom', x: z.x, y: z.y, on: true, k: lvl } : { type: 'zoom', x: 0, y: 0, on: false });
  }

  private stepZoom(dir: 1 | -1): void {
    this.zoomPick = false;
    setClass(this.root, 'is-zoompick', false);
    setHidden(q(this.frame, '.fd-show-zoombox'), true);
    const from = this.zoomed ? this.zoomLvl : 1;
    const to = dir > 0 ? (from < 2 ? 2 : 4) : from > 2 ? 2 : 1;
    if (to === from) return;
    if (to === 1) { this.applyZoom(null); this.syncTools(); return; }
    const z = this.zoomed ?? { x: 0, y: 0 };
    const cx = this.zoomed ? z.x + 0.5 / from : 0.5, cy = this.zoomed ? z.y + 0.5 / from : 0.5, span = 1 - 1 / to;
    this.applyZoom({ x: clamp(cx - 0.5 / to, 0, span), y: clamp(cy - 0.5 / to, 0, span) }, to);
    this.syncTools();
  }

  private unzoom(): void {
    this.zoomPick = false;
    setClass(this.root, 'is-zoompick', false);
    setHidden(q(this.frame, '.fd-show-zoombox'), true);
    if (this.zoomed) this.applyZoom(null);
    this.syncTools();
  }

  private zoomAt(e: PointerEvent | MouseEvent): { x: number; y: number } {
    const r = this.frame.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / Math.max(1, r.width) - 0.25, 0, 0.5), y: clamp((e.clientY - r.top) / Math.max(1, r.height) - 0.25, 0, 0.5) };
  }

  private zoomHover(e: PointerEvent): void {
    const box = q(this.frame, '.fd-show-zoombox');
    if (!this.zoomPick) { setHidden(box, true); return; }
    const z = this.zoomAt(e);
    box.style.left = `${z.x * 100}%`;
    box.style.top = `${z.y * 100}%`;
    setHidden(box, false);
  }

  private popOpen(): boolean { return !this.pens.hidden || !this.more.hidden || !this.displayPop.hidden; }

  private useMarker(): void {
    if (!this.marker) { this.penBefore = this.pen; this.pen = MARKER; }
    this.marker = true;
    this.setMode('pen');
  }

  private usePen(): void {
    if (this.marker) { this.pen = this.penBefore; this.marker = false; }
  }

  private setMode(m: Mode): void {
    if (this.mode === 'laser' && m !== 'laser') { this.showLaser(-1, -1); this.post({ type: 'laser', x: 0, y: 0, on: false }); }
    this.mode = m;
    if (m === 'pen' && this.inkOff) { this.inkOff = false; this.drawInk(); }
    setClass(this.root, 'is-pen', m === 'pen');
    setClass(this.root, 'is-eraser', m === 'eraser');
    setClass(this.root, 'is-laser', m === 'laser');
    if (m === 'pen') this.flash(this.full === 'dom' && !this.escHeld ? 'Pen on. Ctrl+A to stop drawing.' : 'Pen on. Esc to stop drawing.');
    this.syncTools();
  }

  private setBlank(kind: Blank): void {
    this.blank = kind;
    setHidden(this.blankEl, kind === 'normal');
    setClass(this.blankEl, 'is-white', kind === 'white');
    this.post({ type: kind });
    this.syncTools();
  }

  private toggleGrid(): void {
    if (!this.gridEl.hidden) { setHidden(this.gridEl, true); this.syncTools(); return; }
    this.closePops();
    this.grid ??= new Thumbs(this.doc, q(this.gridEl, '.fd-show-grid-list'), window.innerWidth <= 720 ? 156 : 232, (id) => { setHidden(this.gridEl, true); this.syncTools(); this.jump(id); });
    this.grid.sync();
    setHidden(this.gridEl, false);
    this.gridFocus = Math.max(0, this.doc.slideIndex(this.cur));
    this.grid.mark(this.cur, true);
    this.grid.focus(this.gridFocus);
    this.syncTools();
  }

  private moveLaser(e: PointerEvent): void {
    const r = this.frame.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    this.showLaser(x, y);
    if (this.laserPost) return;
    this.laserPost = requestAnimationFrame(() => {
      this.laserPost = 0;
      const on = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      this.post({ type: 'laser', x, y, on });
    });
  }

  private showLaser(x: number, y: number): void {
    const on = x >= 0 && x <= 1 && y >= 0 && y <= 1;
    setHidden(this.laser, !on);
    if (on) this.laser.style.transform = `translate(${Math.round(x * this.fw * 10) / 10}px, ${Math.round(y * this.fh * 10) / 10}px)`;
  }

  private strokes(): Stroke[] {
    let list = this.ink.get(this.cur);
    if (!list) { list = []; this.ink.set(this.cur, list); }
    return list;
  }

  private norm(e: PointerEvent): [number, number] {
    const r = this.frame.getBoundingClientRect();
    const short = (v: number): number => Math.round(v * 10000) / 10000;
    return [short((e.clientX - r.left) / (r.width || 1)), short((e.clientY - r.top) / (r.height || 1))];
  }

  private inkDown(e: PointerEvent): void {
    if (this.mode !== 'pen' && this.mode !== 'eraser') return;
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    const [x, y] = this.norm(e);
    if (this.mode === 'eraser') { this.erase(x, y); return; }
    const s: Stroke = this.marker ? { c: this.pen, w: PEN_W * 5, p: [x, y, x, y], h: 1 } : { c: this.pen, w: PEN_W, p: [x, y, x, y] };
    this.strokes().push(s);
    this.drawing = s;
    if (s.h) this.drawInk(); else this.paintStroke(s, s.p.length - 4);
  }

  private inkMove(e: PointerEvent): void {
    if (!(e.buttons & 1)) return;
    const [x, y] = this.norm(e);
    if (this.mode === 'eraser') { this.erase(x, y); return; }
    const s = this.drawing;
    if (!s) return;
    const n = s.p.length;
    if (Math.hypot((x - s.p[n - 2]) * (this.fw || 1), (y - s.p[n - 1]) * (this.fh || 1)) < 1) return;
    s.p.push(x, y);
    if (s.h) this.drawInk(); else this.paintStroke(s, s.p.length - 4);
    if (!this.inkPost) this.inkPost = requestAnimationFrame(() => {
      this.inkPost = 0;
      const at = this.drawing ? this.strokes().indexOf(this.drawing) : -1;
      if (at >= 0) this.post({ type: 'ink', slide: this.cur, strokes: [this.drawing as Stroke], at });
    });
  }

  private inkUp(): void {
    if (!this.drawing) return;
    this.drawing = null;
    this.postInk();
  }

  private erase(x: number, y: number): void {
    const list = this.strokes();
    const W = this.fw || 1, H = this.fh || 1;
    const keep = list.filter((s) => { for (let i = 0; i < s.p.length; i += 2) if (Math.hypot((s.p[i] - x) * W, (s.p[i + 1] - y) * H) < 12) return false; return true; });
    if (keep.length === list.length) return;
    this.ink.set(this.cur, keep);
    this.drawInk();
    this.postInk();
  }

  private clearInk(): void {
    if (!(this.ink.get(this.cur) ?? []).length) return;
    this.ink.set(this.cur, []);
    this.drawInk();
    this.postInk();
    this.closePops();
  }

  private postInk(): void {
    this.post({ type: 'ink', slide: this.cur, strokes: this.ink.get(this.cur) ?? [] });
  }

  private clearCanvas(): void {
    this.canvas.getContext('2d')?.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private toggleInkShown(): void {
    this.inkOff = !this.inkOff;
    this.drawInk();
    this.flash(this.inkOff ? 'Ink markup hidden' : 'Ink markup shown');
  }

  private toggleHelp(): void {
    if (!this.helpEl) {
      const rows: Array<[string, string]> = [
        ['N, Enter, Space, Right, Down, Page Down', 'Next slide or animation'], ['P, Backspace, Left, Up, Page Up', 'Previous slide or animation'], ['Number then Enter', 'Go to that slide'],
        ['B or .', 'Black screen'], ['W or ,', 'White screen'], ['S', 'Stop or restart automatic show'], ['A', 'Auto-advance on or off'], ['Esc', 'Stop drawing, leave zoom or end show'],
        ['Ctrl+P', 'Pen'], ['Ctrl+I', 'Highlighter'], ['Ctrl+E', 'Eraser'], ['E', 'Erase all ink on slide'], ['Ctrl+M', 'Show or hide ink markup'],
        ['Ctrl+L', 'Laser pointer'], ['Ctrl+H', 'Hide pointer and buttons'], ['Ctrl+A', 'Show pointer and buttons'], ['+ or =', 'Zoom in'], ['-', 'Zoom out'],
        ['G', 'See all slides'], ['Ctrl+S', 'All Slides list'], ['H', 'Go to next hidden slide'], ['Tab, Shift+Tab', 'Next or previous link'], ['Home, End', 'First or last slide'], ['F1', 'Show this help'],
      ];
      const box = document.createElement('div');
      box.className = 'fd-show-help';
      box.hidden = true;
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', 'Slide show help');
      const head = document.createElement('div');
      head.className = 'fd-show-help-head';
      head.textContent = 'Slide show help';
      const list = document.createElement('dl');
      list.className = 'fd-show-help-list';
      for (const [key, what] of rows) {
        const dt = document.createElement('dt');
        dt.textContent = key;
        const dd = document.createElement('dd');
        dd.textContent = what;
        list.append(dt, dd);
      }
      box.append(head, list);
      box.addEventListener('pointerdown', () => this.toggleHelp());
      this.root.appendChild(box);
      this.helpEl = box;
    }
    setHidden(this.helpEl, !this.helpEl.hidden);
  }

  private toggleAllSlides(): void {
    if (this.allsEl && !this.allsEl.hidden) { setHidden(this.allsEl, true); return; }
    if (!this.allsEl) {
      const box = document.createElement('div');
      box.className = 'fd-show-alls';
      box.hidden = true;
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', 'All slides');
      this.root.appendChild(box);
      this.allsEl = box;
    }
    const box = this.allsEl;
    box.textContent = '';
    const head = document.createElement('div');
    head.className = 'fd-show-help-head';
    head.textContent = 'All slides';
    box.appendChild(head);
    this.doc.deck.slides.forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fd-show-alls-item';
      b.dataset.id = s.id;
      const title = s.elements.find((x) => x.type === 'shape' && (x.ph?.type === 'title' || x.ph?.type === 'ctrTitle'));
      const label = (title && title.type === 'shape' && title.text ? title.text.paras.map((p) => p.runs.map((r) => (r.t === '\n' ? ' ' : r.t)).join('')).join(' ').trim() : '') || s.name || '';
      b.textContent = `${i + 1}. ${label || 'Slide ' + (i + 1)}${s.hidden ? ' (hidden)' : ''}`;
      b.addEventListener('click', () => { setHidden(box, true); this.jump(s.id); });
      box.appendChild(b);
    });
    setHidden(box, false);
    (box.querySelector<HTMLElement>(`[data-id="${this.cur}"]`) ?? box.querySelector<HTMLElement>('button'))?.focus({ preventScroll: false });
  }

  private allsKey(e: KeyboardEvent): void {
    const box = this.allsEl;
    if (!box) return;
    const items = Array.from(box.querySelectorAll<HTMLElement>('.fd-show-alls-item'));
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); setHidden(box, true); return; }
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (d) { e.preventDefault(); items[clamp(at + d, 0, items.length - 1)]?.focus(); return; }
    if (e.key === 'Enter') { e.preventDefault(); items[Math.max(0, at)]?.click(); }
  }

  private hotspot(dir: 1 | -1): void {
    const all = Array.from(this.frame.querySelectorAll<HTMLElement>('.fd-r[data-link], .fd-el.is-link')).filter((n) => n.getClientRects().length > 0);
    this.hot?.classList.remove('is-hot');
    if (!all.length) { this.hot = null; return; }
    const at = this.hot ? all.indexOf(this.hot) : -1;
    const next = at < 0 ? (dir > 0 ? 0 : all.length - 1) : (at + dir + all.length) % all.length;
    this.hot = all[next];
    this.hot.classList.add('is-hot');
  }

  private followHot(): void {
    const n = this.hot;
    if (!n) return;
    n.classList.remove('is-hot');
    this.hot = null;
    this.stageClick(new MouseEvent('click', { button: 0 }), n);
  }

  private drawInk(): void {
    this.clearCanvas();
    if (this.inkOff) return;
    for (const s of this.ink.get(this.cur) ?? []) this.paintStroke(s, 0);
  }

  private paintStroke(s: Stroke, from: number): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx || s.p.length < 4) return;
    const W = this.canvas.width, H = this.canvas.height;
    ctx.save();
    ctx.strokeStyle = s.c;
    ctx.lineWidth = Math.max(1, s.w * W);
    ctx.lineCap = s.h ? 'butt' : 'round';
    ctx.lineJoin = 'round';
    if (s.h) ctx.globalAlpha = 0.38;
    ctx.beginPath();
    const i0 = s.h ? 0 : Math.max(0, from);
    ctx.moveTo(s.p[i0] * W, s.p[i0 + 1] * H);
    for (let i = i0 + 2; i < s.p.length; i += 2) ctx.lineTo(s.p[i] * W, s.p[i + 1] * H);
    ctx.stroke();
    ctx.restore();
  }

  private syncUi(): void {
    const slides = this.doc.deck.slides;
    const i = slides.findIndex((s) => s.id === this.cur);
    const [n, of] = this.list && this.pos >= 0 ? [this.pos + 1, this.list.length] : [i + 1, slides.length];
    setText(this.countEl, `${n} / ${of}`);
    if (this.presenting) {
      setText(q(this.root, '.fd-show-pcount'), this.atEnd ? 'End of show' : `Slide ${n} of ${of}`);
      const s = slides[i];
      const text = s?.notes?.trim() ?? '';
      setText(this.notes, text || 'No speaker notes for this slide.');
      setClass(this.notes, 'is-empty', !text);
      if (this.notesFor !== this.cur) { this.notes.scrollTop = 0; this.notesFor = this.cur; }
      this.syncNext();
    }
    if (!this.gridEl.hidden) this.grid?.mark(this.cur, false);
    this.syncTools();
  }

  private syncNext(): void {
    if (!this.presenting) return;
    const deck = this.doc.deck;
    setStyleVar(this.nextBox, '--ar', `${deck.size.w} / ${deck.size.h}`);
    const n = this.atEnd ? undefined : this.neighbor(1);
    setHidden(this.nextEnd, !!n);
    const k = (this.nextBox.clientWidth || 320) / deck.size.w;
    const keep = new Set([n?.id, this.cur]);
    let v = n ? this.previews.get(n.id) : undefined;
    if (n && !v) { v = new SlideView(() => this.doc.deck, n.id, 'thumb'); v.setScale(k); v.update(); this.previews.set(n.id, v); }
    if (v) {
      v.setScale(k);
      if (this.nextSlot.firstElementChild !== v.el) this.nextSlot.replaceChildren(v.el);
      v.fitAll();
    } else if (this.nextSlot.firstElementChild) this.nextSlot.replaceChildren();
    for (const [id, p] of this.previews) if (!keep.has(id)) { p.el.remove(); this.previews.delete(id); }
  }

  private syncTools(): void {
    const on = (act: string, v: boolean): void => { for (const b of Array.from(this.root.querySelectorAll(`[data-act="${act}"]`))) setClass(b, 'is-active', v); };
    on('pen', this.mode === 'pen' || this.mode === 'eraser');
    on('laser', this.mode === 'laser');
    on('black', this.blank === 'black');
    on('white', this.blank === 'white');
    on('eraser', this.mode === 'eraser');
    on('grid', !this.gridEl.hidden);
    on('captions', this.ccOn);
    for (const b of Array.from(this.pens.querySelectorAll<HTMLElement>('[data-act="color"]'))) setClass(b, 'is-chosen', this.mode === 'pen' && b.dataset.color === this.pen);
    on('zoom', this.zoomPick || !!this.zoomed);
    setHidden(q(this.more, '[data-act="presenter-on"]'), this.presenting || this.audienceMode);
    setHidden(q(this.more, '[data-act="presenter-off"]'), !this.presenting);
  }

  private syncTimerButton(): void {
    const b = q(this.root, '[data-act="timer-pause"]');
    setHtml(b, this.timerPausedAt ? icon('play', 14) : svg(PAUSE_ICON, 14), this.timerPausedAt ? 'play' : 'pause');
    b.title = this.timerPausedAt ? 'Resume timer' : 'Pause timer';
    setClass(q(this.root, '.fd-show-timer'), 'is-paused', !!this.timerPausedAt);
  }

  private onTick(): void {
    if (this.closed) return;
    if (this.presenting || this.full === 'shell') void this.watchDisplays();
    if (!this.presenting) return;
    setText(q(this.root, '.fd-show-timer'), fmt((this.timerPausedAt || performance.now()) - this.t0 - this.timerPaused));
    setText(q(this.root, '.fd-show-clock'), new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    setText(q(this.root, '.fd-show-status'), this.statusText());
    setHidden(q(this.displayPop, '[data-act="use-display"]'), !this.arrived);
  }

  private toggleRehearse(): void {
    if (this.rehearsal) { this.rehearsal = null; this.flash('Rehearsal stopped'); this.armAuto(); return; }
    this.rehearsal = new Map();
    this.rehearseAt = performance.now();
    this.asked = false;
    this.t0 = this.rehearseAt;
    this.timerPaused = 0;
    this.timerPausedAt = 0;
    this.syncTimerButton();
    this.clearAuto();
    this.flash('Rehearsing. Time on each slide is recorded until the show ends.', 3000);
  }

  private rehearseMark(): void {
    const now = performance.now();
    if (this.rehearsal && this.cur) this.rehearsal.set(this.cur, (this.rehearsal.get(this.cur) ?? 0) + (now - this.rehearseAt) / 1000);
    this.rehearseAt = now;
  }

  private keepTimings(): void {
    const rec = this.rehearsal;
    if (rec?.size) {
      const ops: Op[] = [];
      for (const [id, secs] of rec) {
        const s = this.doc.slide(id);
        if (s) ops.push({ op: 'set', path: [...slidePath(id), 'transition'], value: { ...(s.transition ?? { type: 'none' }), advanceAfter: Math.round(secs * 10) / 10 } });
      }
      if (ops.length) this.doc.apply(ops, 'Rehearsed timings');
      toast(`Kept timings for ${ops.length} slide${ops.length === 1 ? '' : 's'}.`);
    }
    this.rehearsal = null;
    void this.close();
  }

  private wireCaptions(): void {
    const ok = captionsSupported();
    for (const b of Array.from(this.root.querySelectorAll<HTMLButtonElement>('[data-act="captions"]'))) {
      setDisabled(b, !ok);
      if (!ok) setTitle(b, 'Captions need Chrome or Edge');
    }
    const box = q(this.root, '.fd-show-ccset');
    setHidden(box, !ok);
    const fields = captionFields('fd-show-ccrow');
    box.appendChild(fields);
    this.ccSync = bindCaptionFields(fields, (p) => this.applyPrefs(p, true));
    this.syncCaptionUi();
    if (!this.audienceMode) void Captions.load().then((p) => { if (!this.closed) this.applyPrefs(p, false); });
    if (ok && !this.audienceMode && this.ccPrefs.always) window.setTimeout(() => { if (!this.closed && !this.ccOn) this.toggleCaptions(); }, 800);
  }

  private applyPrefs(p: CaptionPrefs, local: boolean): void {
    this.ccPrefs = p;
    if (local) Captions.save(p);
    if (this.ccOn) this.cc?.update(p);
    this.syncCaptionUi();
    if (local) this.postCaption();
  }

  private toggleCaptions(): void {
    this.closePops();
    if (this.audienceMode) { this.post({ type: 'cc-toggle' }); return; }
    if (!captionsSupported()) { this.flash('Captions need Chrome or Edge', 3000); return; }
    if (this.ccOn) {
      this.cc?.stop();
      this.showCaption(false, []);
    } else {
      this.cc ??= new Captions((lines) => { this.showCaption(true, lines); this.postCaption(); }, (reason) => {
        this.showCaption(false, []);
        this.flash(reason, 5000);
        this.postCaption();
        this.syncTools();
      }, (text, ms) => this.flash(text, ms));
      this.showCaption(true, []);
      this.cc.start(this.ccPrefs);
      this.flash('Captions on. Your speech appears on the slide.', 2500);
    }
    this.postCaption();
    this.syncTools();
  }

  private showCaption(on: boolean, lines: CapLine[]): void {
    this.ccOn = on;
    this.ccLines = on ? lines : [];
    this.syncCaptionUi();
  }

  private postCaption(): void {
    this.post({ type: 'cc', on: this.ccOn, lines: this.ccLines, prefs: this.ccPrefs });
  }

  private syncCaptionUi(): void {
    if (this.ccView.set(this.ccOn, this.ccPrefs)) this.layout(true);
    this.ccView.render(this.ccLines);
    this.ccSync?.(this.ccPrefs);
    setText(this.more.querySelector('[data-act="captions"] .fd-menu-label'), this.ccOn ? 'Turn off captions' : 'Turn on captions');
  }

  private async exit(): Promise<void> {
    if (this.closed) return;
    if (this.rehearsal && !this.asked) {
      this.rehearseMark();
      this.asked = true;
      const n = this.rehearsal.size;
      if (n) {
        let total = 0;
        for (const v of this.rehearsal.values()) total += v;
        setText(q(this.rehearseEl, '.fd-show-rehearse-text'), `Rehearsed ${n} slide${n === 1 ? '' : 's'} in ${fmt(total * 1000)}. Keep these timings to advance automatically?`);
        const coachEl = q(this.rehearseEl, '.fd-show-coach-text');
        if (this.coach) coachEl.replaceChildren(...coachSummary(this.coach.report()).map((line) => { const s = el('<span></span>'); s.textContent = line; return s; }));
        setHidden(coachEl, !this.coach);
        if (this.coachCc && this.ccOn) this.toggleCaptions();
        setHidden(this.rehearseEl, false);
        if (!this.atEnd) { this.atEnd = true; setHidden(this.endEl, false); this.syncUi(); }
        return;
      }
    }
    await this.close();
  }

  private async close(): Promise<void> {
    if (this.closed) return;
    this.post({ type: 'end' });
    this.closed = true;
    for (const off of this.offs.splice(0)) off();
    void this.screenLock?.release().catch(() => undefined);
    this.screenLock = null;
    this.holdScreen(false);
    (navigator as Navigator & { keyboard?: { unlock?: () => void } }).keyboard?.unlock?.();
    window.clearInterval(this.tick);
    for (const t of [this.autoTimer, this.idleTimer, this.chipTimer]) window.clearTimeout(t);
    this.aa.dispose();
    cancelAnimationFrame(this.inkPost);
    cancelAnimationFrame(this.laserPost);
    for (const a of this.running) a.cancel();
    for (const h of this.holds) h.anim.cancel();
    for (const v of this.views.values()) for (const m of Array.from(v.el.querySelectorAll('video'))) m.pause();
    for (const a of this.audio.values()) { a.pause(); a.removeAttribute('src'); a.load(); }
    void this.camStream?.then((s) => s?.getTracks().forEach((t) => t.stop()));
    this.grid?.dispose();
    this.cc?.stop();
    this.chan?.close();
    if (!this.audienceMode && this.opts.live.onQuestion) this.opts.live.onQuestion = null;
    this.rec?.leave();
    const restore = this.opts.screen ? Promise.resolve() : this.fullscreen(false);
    this.root.remove();
    document.body.classList.remove('fd-showing');
    if (active === this) active = null;
    if (this.prevFocus instanceof HTMLElement && this.prevFocus.isConnected) this.prevFocus.focus({ preventScroll: true });
    if (this.cur) this.opts.onEnd?.(this.cur);
    if (this.rec) void this.rec.save();
    await restore;
    if (this.audienceMode && !this.opts.remote) {
      if (TAURI) await import('@tauri-apps/api/window').then((m) => m.getCurrentWindow().close()).catch(() => window.close());
      else window.close();
    }
  }
}

let joining: { show: Show; m: Record<string, unknown> } | null = null;

export function followShow(o: Omit<ShowOptions, 'start' | 'presenter'>, m: Record<string, unknown>): void {
  if (active) {
    if (joining?.show === active && m.type === 'goto') joining.m = m;
    else active.feed(m);
    return;
  }
  if (m.type !== 'goto') return;
  const start = Math.max(0, o.doc.deck.slides.findIndex((s) => s.id === m.slide));
  const show = new Show({ ...o, start, presenter: false, remote: true }, true);
  active = show;
  const wait = { show, m };
  joining = wait;
  void show.start().finally(() => {
    if (joining === wait) joining = null;
    show.feed(wait.m);
  });
}

export function startShow(o: ShowOptions): void {
  if (active) { active.focus(); return; }
  const show = new Show(o, false);
  active = show;
  void show.start();
}

export async function bootScreen(deck: string): Promise<void> {
  document.title = 'formdeck screen';
  const wait = el('<button class="fd-screen-wait" type="button"><strong>Ready for the slide show</strong><span>Click to fill this screen.</span></button>');
  wait.addEventListener('click', () => { void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined); });
  document.body.appendChild(wait);
  const live = new LiveClient('audience');
  let first: Record<string, unknown> | null = null;
  live.onShow = (_deck, m) => { if (m.type === 'goto') first = m; else if (m.type === 'end') first = null; };
  live.onNotice = (t, kind) => toast(t, kind);
  live.onDeleted = () => toast('This deck was deleted.', 'error');
  live.connect();
  const doc = await live.open(deck);
  live.onShow = (_deck, m) => followShow({ doc, live, screen: true }, m);
  if (first) followShow({ doc, live, screen: true }, first);
}

export async function bootAudience(): Promise<void> {
  const p = new URLSearchParams(location.search);
  const deckId = p.get('deck') ?? '';
  const start = Math.max(0, Number(p.get('slide') ?? '0') || 0);
  const from = p.get('from') === 'current' ? 'current' as const : p.get('from') === 'start' ? 'start' as const : undefined;
  const custom = p.get('custom') || undefined;
  document.title = 'formdeck audience';
  const live = new LiveClient('audience');
  const ready = new Promise<void>((ok) => { live.onStatus = (on) => { if (on) { live.onStatus = null; ok(); } }; });
  live.onNotice = (t, kind) => toast(t, kind);
  live.connect();
  try {
    await ready;
    const doc = await live.open(deckId);
    const show = new Show({ doc, start, presenter: false, live, from, custom }, true);
    active = show;
    await show.start();
  } catch (e) {
    toast(`The audience window could not open the deck: ${e instanceof Error ? e.message : String(e)}`, 'error');
  }
}
