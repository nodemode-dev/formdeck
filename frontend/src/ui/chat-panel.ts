import { el, patchList, setClass, setHidden, setText } from './dom';
import { icon } from './icons';
import { toast } from './toast';
import { pickFrom } from '../editor/components';
import { guest } from '../io/guest';
import { signedUrl } from '../io/signed-url';

const STREAM_RETRY_MS = 2000;

type Role = 'user' | 'assistant' | 'tool' | 'note';
type Mode = 'connected' | 'claudecode' | 'provider';

interface Msg { id: string; role: Role; text: string; state?: string; ok?: boolean; result?: string; level?: string; by?: string; at: number }
interface Row { id: string; kind: 'preset' | 'custom'; name: string; base_url: string; model: string; key_ref: string }
interface Providers { active: string; list: Row[] }
interface Cfg {
  provider: Mode;
  claudecode: { model: string };
  providers: Providers;
  presets: string[];
  hasKey: Record<string, boolean>;
  keyEnds: Record<string, string>;
  keyProblem: string;
  keysWhere: string;
}
type KeyInfo = Pick<Cfg, 'hasKey' | 'keyEnds'> & Partial<Pick<Cfg, 'keyProblem'>>;
interface Status { busy: boolean; listening: number; lastPoll: number }

export interface ChatHooks { copyPrompt?: () => void; mcpCommand?: () => Promise<string>; openClaude?: (resume?: string) => void; fill?: (text: string) => boolean }

const MODES: { id: Mode; label: string }[] = [
  { id: 'connected', label: 'Connected agent (no key)' },
  { id: 'claudecode', label: 'Claude Code (your sign-in)' },
  { id: 'provider', label: 'Language model provider' },
];
const PROVIDER_NAME: Record<Mode, string> = { connected: 'Connected agent', claudecode: 'Claude Code', provider: 'Provider' };
const LOCAL_PRESETS = ['ollama', 'lmstudio'];
const ADD_OWN = '+own';
const activeRow = (c: Cfg): Row | undefined => c.providers.list.find((r) => r.id === c.providers.active);
const editableRow = (r: Row): boolean => r.kind === 'custom' || LOCAL_PRESETS.includes(r.id);

async function call<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(url, { method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) {
    let detail = '';
    try { detail = ((await r.json()) as { detail?: string }).detail ?? ''; } catch { detail = ''; }
    throw new Error(detail || `The engine answered ${r.status}.`);
  }
  return (await r.json()) as T;
}

function hostOf(url: string): string {
  try { return new URL(url).hostname; } catch { return url; }
}
function isLocalHost(h: string): boolean {
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}

export class ChatPanel {
  readonly root: HTMLElement;
  private readonly list: HTMLElement;
  private readonly empty: HTMLElement;
  private readonly stopBtn: HTMLButtonElement;
  private readonly settings: HTMLElement;
  private readonly provName: HTMLElement;
  private readonly where: HTMLElement;
  private readonly dot: HTMLElement;
  private cfg: Cfg | null = null;
  private msgs: Msg[] = [];
  private nodes = new Map<string, HTMLElement>();
  private cid = '';
  private source: EventSource | null = null;
  private retry = 0;
  private status: Status = { busy: false, listening: 0, lastPoll: 0 };
  private stick = true;
  private auto = false;
  private raf = 0;
  private timer = 0;
  private open = new Set<string>();
  private testing = false;

  constructor(host: HTMLElement, private readonly deckId: () => string | null, private readonly hooks: ChatHooks = {}) {
    this.root = el(`<div class="fd-chat">
<div class="fd-chat-head"><span class="fd-chat-dot" aria-hidden="true"></span><div class="fd-chat-prov"><span class="fd-chat-prov-name">Connected agent</span><span class="fd-chat-where"></span></div>
<button class="fd-icon-btn fd-chat-stop" type="button" data-a="stop" title="Stop" aria-label="Stop" hidden>${icon('stop', 14)}</button>
<button class="fd-icon-btn" type="button" data-a="clear" title="Clear conversation" aria-label="Clear conversation">${icon('delete', 14)}</button>
<button class="fd-icon-btn" type="button" data-a="settings" title="Chat settings" aria-label="Chat settings" aria-expanded="false">${icon('settings', 14)}</button></div>
<div class="fd-chat-main">
<div class="fd-chat-list" role="log" aria-live="polite" aria-label="Chat"></div>
<div class="fd-chat-empty"></div>
<div class="fd-chat-settings" hidden></div></div></div>`);
    this.list = this.root.querySelector('.fd-chat-list') as HTMLElement;
    this.empty = this.root.querySelector('.fd-chat-empty') as HTMLElement;
    this.stopBtn = this.root.querySelector('[data-a="stop"]') as HTMLButtonElement;
    this.settings = this.root.querySelector('.fd-chat-settings') as HTMLElement;
    this.provName = this.root.querySelector('.fd-chat-prov-name') as HTMLElement;
    this.where = this.root.querySelector('.fd-chat-where') as HTMLElement;
    this.dot = this.root.querySelector('.fd-chat-dot') as HTMLElement;
    this.buildSettings();
    this.buildEmpty();
    this.wire();
    host.appendChild(this.root);
    void this.loadConfig();
    this.timer = window.setInterval(() => this.tick(), 1500);
    this.tick();
  }

  sync(): void { this.tick(); }

  rest(): void { this.close(); }

  isBusy(): boolean { return this.status.busy; }

  async ask(text: string): Promise<boolean> {
    const said = text.trim();
    if (!this.cid) this.tick();
    if (!said || this.status.busy || !this.cid) return false;
    this.stick = true;
    try { await call(`/api/chat/${encodeURIComponent(this.cid)}/send`, 'POST', { text: said }); return true; } catch (err) {
      toast((err as Error).message, 'error');
      return false;
    }
  }

  dispose(): void {
    window.clearInterval(this.timer);
    this.close();
    cancelAnimationFrame(this.raf);
    this.root.remove();
  }

  private wire(): void {
    this.root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const a = t.closest<HTMLElement>('[data-a]')?.dataset.a;
      if (a === 'stop') void this.stop();
      else if (a === 'clear') void this.clear();
      else if (a === 'settings') this.toggleSettings();
      else if (a === 'copy-prompt') this.hooks.copyPrompt?.();
      else if (a === 'copy-cmd') void this.copyCommand();
      else if (a === 'claude-terminal') void this.toTerminal();
      else if (a === 'claude-adopt') void this.adopt();
      else if (a === 'save-key') void this.saveKey();
      else if (a === 'remove-key') void this.removeKey();
      else if (a === 'remove-provider') void this.removeProvider();
      else if (a === 'test') void this.test();
      else if (a === 'tool') this.toggleTool(t.closest<HTMLElement>('.fd-chat-tool'));
      else if (a === 'hint') { const hint = t.closest<HTMLElement>('[data-a]')?.dataset.t ?? ''; if (!this.hooks.fill?.(hint)) void this.ask(hint); }
    });
    this.list.addEventListener('scroll', () => {
      if (this.auto) { this.auto = false; return; }
      this.stick = this.list.scrollHeight - this.list.scrollTop - this.list.clientHeight < 48;
    }, { passive: true });
    this.settings.addEventListener('change', (e) => this.onField(e.target as HTMLElement));
  }

  private tick(): void {
    const visible = this.root.offsetParent !== null;
    const want = visible ? this.deckId() ?? 'general' : '';
    if (!want) { this.close(); return; }
    if (want !== this.cid || !this.source) this.connect(want);
    if (this.cfg?.provider === 'connected') this.paintHead();
  }

  private close(): void {
    window.clearTimeout(this.retry);
    this.source?.close();
    this.source = null;
  }

  private connect(cid: string): void {
    this.close();
    if (cid !== this.cid) {
      this.cid = cid;
      this.msgs = [];
      this.reconcile();
    }
    const src = new EventSource(signedUrl(`/api/chat/${encodeURIComponent(cid)}/events`));
    this.source = src;
    src.onmessage = (e) => { try { this.onEvent(JSON.parse(e.data) as Record<string, unknown>); } catch { return; } };
    src.onerror = () => {
      if (this.source !== src) return;
      src.close();
      this.source = null;
      window.clearTimeout(this.retry);
      this.retry = window.setTimeout(() => { if (!this.source && this.cid === cid) this.connect(cid); }, STREAM_RETRY_MS);
    };
  }

  private onEvent(ev: Record<string, unknown>): void {
    const t = ev.t as string;
    if (t === 'state') {
      this.msgs = (ev.messages as Msg[]) ?? [];
      this.setStatus(ev as unknown as Status);
      if (this.cfg && typeof ev.mode === 'string' && this.cfg.provider !== ev.mode) { this.cfg.provider = ev.mode as Mode; this.paintSettings(); }
      this.reconcile();
    } else if (t === 'msg') {
      const m = ev.m as Msg;
      if (!this.msgs.some((x) => x.id === m.id)) { this.msgs.push(m); this.reconcile(); }
    } else if (t === 'patch') {
      const m = this.msgs.find((x) => x.id === ev.id);
      if (!m) return;
      Object.assign(m, ev.f as object);
      const node = this.nodes.get(m.id);
      if (node) this.paint(node, m);
      this.afterChange();
    } else if (t === 'delta') {
      const m = this.msgs.find((x) => x.id === ev.id);
      if (!m) return;
      m.text += ev.text as string;
      const node = this.nodes.get(m.id);
      const body = node?.querySelector('.fd-chat-text');
      const tn = body?.firstChild as Text | null | undefined;
      if (tn) tn.appendData(ev.text as string);
      else if (body) body.textContent = m.text;
      this.afterChange();
    } else if (t === 'clear') {
      this.msgs = [];
      this.reconcile();
    } else if (t === 'status') {
      this.setStatus(ev as unknown as Status);
    }
  }

  private setStatus(s: Status): void {
    this.status = { busy: !!s.busy, listening: s.listening ?? 0, lastPoll: s.lastPoll ?? 0 };
    this.syncControls();
    this.paintHead();
    this.paintEmpty();
  }

  private reconcile(): void {
    patchList(this.list, this.msgs, {
      key: (m) => m.id,
      create: (m) => { const n = this.build(m); this.nodes.set(m.id, n); this.paint(n, m); return n; },
      update: (n, m) => this.paint(n, m),
    });
    for (const k of Array.from(this.nodes.keys())) if (!this.msgs.some((m) => m.id === k)) this.nodes.delete(k);
    this.paintEmpty();
    this.afterChange();
  }

  private afterChange(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      if (!this.stick) return;
      const end = this.list.scrollHeight - this.list.clientHeight;
      if (Math.abs(this.list.scrollTop - end) > 1) { this.auto = true; this.list.scrollTop = end; }
    });
  }

  private build(m: Msg): HTMLElement {
    if (m.role === 'user') return el(`<div class="fd-chat-msg is-user"><div class="fd-chat-bubble"></div><div class="fd-chat-meta"></div></div>`);
    if (m.role === 'assistant') return el(`<div class="fd-chat-msg is-assistant"><div class="fd-chat-who"></div><div class="fd-chat-text"></div></div>`);
    if (m.role === 'tool') return el(`<div class="fd-chat-tool"><button class="fd-chat-tool-row" type="button" data-a="tool" aria-expanded="false"><span class="fd-chat-tool-ico">${icon('agent', 12)}</span><span class="fd-chat-tool-text"></span><span class="fd-chat-tool-state"></span></button><pre class="fd-chat-tool-detail" hidden></pre></div>`);
    return el(`<div class="fd-chat-note"></div>`);
  }

  private paint(n: HTMLElement, m: Msg): void {
    if (m.role === 'user') {
      setText(n.querySelector('.fd-chat-bubble'), m.text);
      const meta = m.state === 'queued' ? 'Waiting for your agent to pick this up' : m.state === 'seen' ? 'Your agent has read this' : '';
      setText(n.querySelector('.fd-chat-meta'), meta);
    } else if (m.role === 'assistant') {
      setText(n.querySelector('.fd-chat-who'), m.by ?? '');
      setText(n.querySelector('.fd-chat-text'), m.text);
      setClass(n, 'is-streaming', m.state === 'streaming');
      setClass(n, 'has-who', !!m.by);
    } else if (m.role === 'tool') {
      setText(n.querySelector('.fd-chat-tool-text'), m.text);
      const st = m.state === 'running' ? 'running' : m.ok === false ? 'failed' : 'done';
      const s = n.querySelector('.fd-chat-tool-state') as HTMLElement;
      if (s.dataset.s !== st) {
        s.dataset.s = st;
        s.innerHTML = st === 'running' ? icon('loading', 12) : st === 'failed' ? icon('error', 12) : icon('check', 12);
      }
      setClass(n, 'is-failed', st === 'failed');
      const d = n.querySelector('.fd-chat-tool-detail') as HTMLElement;
      setText(d, m.result ?? '');
      d.hidden = !this.open.has(m.id) || !m.result;
    } else {
      setText(n, m.text);
      setClass(n, 'is-error', m.level === 'error');
    }
    n.dataset.id = m.id;
  }

  private toggleTool(n: HTMLElement | null): void {
    if (!n?.dataset.id) return;
    const id = n.dataset.id;
    if (this.open.has(id)) this.open.delete(id); else this.open.add(id);
    const d = n.querySelector('.fd-chat-tool-detail') as HTMLElement;
    const m = this.msgs.find((x) => x.id === id);
    d.hidden = !this.open.has(id) || !m?.result;
    n.querySelector('.fd-chat-tool-row')?.setAttribute('aria-expanded', String(this.open.has(id)));
  }

  private syncControls(): void {
    setHidden(this.stopBtn, !this.status.busy);
  }

  private async stop(): Promise<void> {
    try { await call(`/api/chat/${encodeURIComponent(this.cid)}/stop`, 'POST', {}); } catch (err) { toast((err as Error).message, 'error'); }
  }

  private async clear(): Promise<void> {
    if (!this.msgs.length || !this.cid) return;
    try { await call(`/api/chat/${encodeURIComponent(this.cid)}`, 'DELETE'); } catch (err) { toast((err as Error).message, 'error'); }
  }

  private paintHead(): void {
    const c = this.cfg;
    if (!c) return;
    const mode = c.provider;
    const row = activeRow(c);
    const model = mode === 'connected' ? '' : mode === 'claudecode' ? c.claudecode.model : row?.model ?? '';
    setText(this.provName, (mode === 'provider' && row ? row.name : PROVIDER_NAME[mode]) + (model ? ` · ${model}` : ''));
    let where = 'Handled by your own agent session';
    let dot = 'is-off';
    if (mode === 'connected') {
      const ago = this.status.lastPoll ? Math.max(0, Math.round(Date.now() / 1000 - this.status.lastPoll)) : -1;
      if (this.status.listening > 0) { where += ' · listening'; dot = 'is-on'; }
      else if (ago >= 0 && ago < 300) { where += ` · last seen ${ago < 60 ? `${ago}s` : `${Math.round(ago / 60)} min`} ago`; dot = 'is-idle'; }
      else where += ' · no agent seen yet';
    } else if (mode === 'claudecode') {
      where = 'Your Claude Code sign-in, run on this computer';
      dot = 'is-on';
    } else {
      const h = hostOf(row?.base_url ?? '');
      where = isLocalHost(h) ? 'Stays on this computer' : `Sends your messages to ${h}`;
      dot = row && (editableRow(row) || c.hasKey[row.id]) ? 'is-on' : 'is-off';
    }
    setText(this.where, where);
    this.dot.className = `fd-chat-dot ${dot}`;
  }

  private buildEmpty(): void {
    this.empty.innerHTML = `<div class="fd-chat-empty-in"><div class="fd-chat-empty-title">${icon('agent', 16)}<span>Chat with an assistant about this deck</span></div>
<p class="fd-chat-empty-lead"></p>
<ol class="fd-chat-steps"><li>Connect your agent once: paste the prompt below into Claude Code, Codex, Cursor, Antigravity or Grok Build, or add formdeck as an MCP server.</li><li>Ask it to check the formdeck chat. It reads your messages and answers here, and its edits are undoable.</li></ol>
<div class="fd-chat-empty-acts"><button class="fd-btn fd-btn-sm" type="button" data-a="copy-prompt">${icon('agent', 14)}Copy a prompt for your agent</button><button class="fd-btn fd-btn-sm" type="button" data-a="copy-cmd">${icon('link', 14)}Copy MCP command</button></div>
<div class="fd-chat-hints"><button class="fd-chat-hint" type="button" data-a="hint" data-t="Tighten the wording on this slide.">Tighten the wording on this slide</button><button class="fd-chat-hint" type="button" data-a="hint" data-t="Suggest a stronger title for every slide.">Suggest stronger titles</button></div></div>`;
  }

  private paintEmpty(): void {
    const show = this.msgs.length === 0;
    setHidden(this.empty, !show);
    if (!show || !this.cfg) return;
    const connected = this.cfg.provider === 'connected';
    const steps = this.empty.querySelector('.fd-chat-steps') as HTMLElement;
    const acts = this.empty.querySelector('.fd-chat-empty-acts') as HTMLElement;
    setHidden(steps, !connected);
    setHidden(acts, !connected);
    setHidden(this.empty.querySelector('.fd-chat-hints') as HTMLElement, connected);
    setText(this.empty.querySelector('.fd-chat-empty-lead'), connected
      ? 'No key needed. Your own Claude Code, Codex, Cursor, Antigravity or Grok Build session answers here over MCP; formdeck sends nothing anywhere.'
      : `Using ${this.cfg.provider === 'provider' ? activeRow(this.cfg)?.name ?? PROVIDER_NAME.provider : PROVIDER_NAME[this.cfg.provider]}. Ask for edits in plain words; each edit is an undoable agent turn and follows the Allow switch above.`);
  }

  private async toTerminal(): Promise<void> {
    let session = '';
    try { session = (await call<{ claudeSession?: string }>(`/api/chat/${encodeURIComponent(this.cid)}`)).claudeSession ?? ''; } catch { session = ''; }
    this.hooks.openClaude?.(session || undefined);
  }

  private async adopt(): Promise<void> {
    try {
      const r = await call<{ sessions: Array<{ id: string; title: string; modified: number; messages: number }> }>('/api/chat/claude/sessions');
      if (!r.sessions.length) { toast('No Claude Code conversation in formdeck yet. Open one in the terminal dock (Shift+Ctrl or Cmd+`) first.', 'error'); return; }
      const when = (s: number): string => new Date(s * 1000).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      const got = await pickFrom('Continue a Claude Code Conversation', r.sessions.map((s) => ({ id: s.id, label: s.title || 'Untitled', note: `${when(s.modified)} · ${s.messages}` })), 'No Claude Code conversation in formdeck yet.');
      if (!got) return;
      await call(`/api/chat/${encodeURIComponent(this.cid)}/adopt`, 'POST', { session: got });
      if (this.cfg && this.cfg.provider !== 'claudecode') toast('Switch Assistant to Claude Code (your sign-in) to continue it here.');
    } catch (e) { toast(e instanceof Error ? e.message : String(e), 'error'); }
  }

  private async copyCommand(): Promise<void> {
    try {
      const cmd = this.hooks.mcpCommand ? await this.hooks.mcpCommand() : await this.defaultCommand();
      await navigator.clipboard.writeText(cmd);
      toast('Copied the MCP command.');
    } catch { toast('Could not copy.', 'error'); }
  }

  private async defaultCommand(): Promise<string> {
    const caps = await call<{ port?: number }>('/api/capabilities');
    return `claude mcp add --transport http formdeck http://127.0.0.1:${caps.port ?? 8197}/mcp`;
  }

  private buildSettings(): void {
    const providerBlock = `<div class="fd-chat-sec" data-p="provider" hidden>
<label class="fd-chat-lab">Provider</label><select class="fd-input" data-g="active" aria-label="Provider"></select>
<div class="fd-chat-own" hidden><label class="fd-chat-lab">Name</label><input class="fd-input" data-g="name" spellcheck="false" autocomplete="off"></div>
<label class="fd-chat-lab">Address</label><input class="fd-input" data-g="base_url" spellcheck="false" autocomplete="off">
<label class="fd-chat-lab">Model</label><input class="fd-input" data-g="model" list="fd-chat-models" spellcheck="false" autocomplete="off"><datalist id="fd-chat-models"></datalist>
<label class="fd-chat-lab">API key</label><div class="fd-chat-keyrow"><input class="fd-input" type="password" data-key="provider" autocomplete="new-password" spellcheck="false" placeholder="Paste a key"><button class="fd-btn fd-btn-sm" type="button" data-a="save-key">Save</button><button class="fd-btn fd-btn-sm" type="button" data-a="remove-key">Remove</button></div>
<div class="fd-note fd-chat-keynote"></div><div class="fd-note fd-chat-keywhere"></div>
<div class="fd-chat-own fd-chat-empty-acts" hidden><button class="fd-btn fd-btn-sm" type="button" data-a="remove-provider">Remove this provider</button></div>
<div class="fd-note">Models without tool support can chat but cannot edit the deck.</div></div>`;
    this.settings.innerHTML = `<div class="fd-chat-set-in"><label class="fd-chat-lab">Assistant</label><select class="fd-input" data-f="provider" aria-label="Assistant">${MODES.map((m) => `<option value="${m.id}">${m.label}</option>`).join('')}</select>
<div class="fd-chat-sec" data-p="connected"><div class="fd-note">Your Claude Code, Codex, Cursor, Antigravity or Grok Build session connects over MCP and answers in this panel. No key, nothing sent by formdeck.</div>
<div class="fd-chat-empty-acts"><button class="fd-btn fd-btn-sm" type="button" data-a="copy-prompt">${icon('agent', 14)}Copy a prompt</button><button class="fd-btn fd-btn-sm" type="button" data-a="copy-cmd">${icon('link', 14)}Copy MCP command</button></div></div>
<div class="fd-chat-sec" data-p="claudecode" hidden><div class="fd-note">formdeck runs your own Claude Code (claude -p) with formdeck's tools only. It uses your Claude sign-in; no key is stored here. Run claude once in a terminal to sign in.</div>
<label class="fd-chat-lab">Model</label><select class="fd-input" data-f="claudecode.model" aria-label="Claude Code model"><option value="">Claude Code default</option><option value="sonnet">Sonnet</option><option value="opus">Opus</option><option value="haiku">Haiku</option></select>
<div class="fd-chat-empty-acts"><button class="fd-btn fd-btn-sm" type="button" data-a="claude-terminal">${icon('terminal', 14)}Continue in the terminal</button><button class="fd-btn fd-btn-sm" type="button" data-a="claude-adopt" title="Bring a conversation you had in a Claude Code tab into this chat">From Claude Code...</button></div></div>
${providerBlock}
<div class="fd-chat-testrow"><button class="fd-btn fd-btn-sm" type="button" data-a="test">Test connection</button><span class="fd-note fd-chat-testmsg" role="status"></span></div></div>`;
  }

  private toggleSettings(): void {
    const open = this.settings.hidden;
    setHidden(this.settings, !open);
    this.root.querySelector('[data-a="settings"]')?.setAttribute('aria-expanded', String(open));
    if (!open) return;
    this.paintSettings();
    void this.lookForKeys();
  }

  private async lookForKeys(): Promise<void> {
    if (guest()) return;
    try {
      this.takeKeys(await call<Cfg>('/api/chat/config?look=1'));
      this.paintEmpty();
    } catch { return; }
  }

  private takeKeys(got: KeyInfo): void {
    if (!this.cfg) return;
    this.cfg.hasKey = got.hasKey;
    this.cfg.keyEnds = got.keyEnds;
    if (got.keyProblem !== undefined) this.cfg.keyProblem = got.keyProblem;
    this.paintSettings();
  }

  private async loadConfig(): Promise<void> {
    if (guest()) return;
    try {
      this.cfg = await call<Cfg>('/api/chat/config');
      this.paintHead();
      this.paintSettings();
      this.paintEmpty();
    } catch { return; }
  }

  private field(path: string): HTMLInputElement | HTMLSelectElement | null {
    return this.settings.querySelector(`[data-f="${path}"]`);
  }

  private paintSettings(): void {
    const c = this.cfg;
    if (!c) return;
    const set = (path: string, v: string): void => { const f = this.field(path); if (f && f.value !== v && document.activeElement !== f) f.value = v; };
    set('provider', c.provider);
    set('claudecode.model', c.claudecode?.model ?? '');
    this.settings.querySelectorAll<HTMLElement>('.fd-chat-sec').forEach((s) => setHidden(s, s.dataset.p !== c.provider));
    setHidden(this.settings.querySelector('.fd-chat-testrow') as HTMLElement, c.provider === 'connected');
    this.paintProvider();
    this.paintHead();
  }

  private grab(name: string): HTMLInputElement {
    return this.settings.querySelector(`[data-g="${name}"]`) as HTMLInputElement;
  }

  private paintProvider(): void {
    const c = this.cfg;
    if (!c) return;
    const row = activeRow(c);
    const sel = this.settings.querySelector('[data-g="active"]') as HTMLSelectElement;
    const order = [...c.presets.map((id) => c.providers.list.find((r) => r.id === id)), ...c.providers.list.filter((r) => r.kind === 'custom')].filter((r): r is Row => !!r);
    const want: Array<[string, string]> = [...order.map((r): [string, string] => [r.id, r.name || r.id]), [ADD_OWN, 'Add your own...']];
    const have = Array.from(sel.options);
    if (have.length !== want.length) sel.replaceChildren(...want.map(([v, label]) => new Option(label, v)));
    else want.forEach(([v, label], i) => { const o = have[i]!; if (o.value !== v) o.value = v; if (o.text !== label) o.text = label; });
    if (sel.value !== c.providers.active) sel.value = c.providers.active;
    if (!row) return;
    const put = (name: string, v: string): void => { const f = this.grab(name); if (f.value !== v && document.activeElement !== f) f.value = v; };
    put('name', row.name);
    put('base_url', row.base_url);
    put('model', row.model);
    const own = row.kind === 'custom';
    this.settings.querySelectorAll<HTMLElement>('.fd-chat-own').forEach((n) => setHidden(n, !own));
    const base = this.grab('base_url');
    if (base.readOnly === editableRow(row)) base.readOnly = !editableRow(row);
    const has = c.hasKey[row.id] === true, end = c.keyEnds[row.id];
    setText(this.settings.querySelector('.fd-chat-keynote'), c.keyProblem || (has && end ? `A key ending in ${end} is saved. It is never shown again or sent anywhere except this provider.` : has ? 'A key is saved. It is never shown again or sent anywhere except this provider.' : editableRow(row) ? 'Optional for providers on your own computer or network.' : 'This provider needs a key.'));
    setText(this.settings.querySelector('.fd-chat-keywhere'), c.keysWhere);
    const rm = this.settings.querySelector<HTMLButtonElement>('[data-a="remove-key"]');
    if (rm && rm.disabled === has) rm.disabled = !has;
  }

  private async saveProviders(next: Providers): Promise<void> {
    if (!this.cfg) return;
    try {
      const got = await call<Cfg>('/api/chat/providers', 'PUT', next);
      this.cfg.providers = got.providers;
      this.takeKeys(got);
      this.paintEmpty();
    } catch (err) { toast((err as Error).message, 'error'); this.paintSettings(); }
  }

  private onProviderField(name: string, v: string): void {
    const c = this.cfg;
    if (!c) return;
    if (name === 'active') {
      if (v !== ADD_OWN) { void this.saveProviders({ ...c.providers, active: v }).then(() => this.test(true)); return; }
      let n = 1;
      while (c.providers.list.some((r) => r.id === `custom-${n}`)) n += 1;
      const id = `custom-${n}`;
      const row: Row = { id, kind: 'custom', name: 'My provider', base_url: '', model: '', key_ref: `provider:${id}` };
      void this.saveProviders({ active: id, list: [...c.providers.list, row] });
      return;
    }
    const list = c.providers.list.map((r) => (r.id === c.providers.active ? { ...r, [name]: v } : r));
    void this.saveProviders({ ...c.providers, list }).then(() => { if (name === 'base_url') void this.test(true); });
  }

  private async removeProvider(): Promise<void> {
    const c = this.cfg;
    const row = c && activeRow(c);
    if (!c || !row || row.kind !== 'custom') return;
    await this.saveProviders({ active: c.presets[0] ?? '', list: c.providers.list.filter((r) => r.id !== row.id) });
  }

  private onField(t: HTMLElement): void {
    const c = this.cfg;
    const g = (t as HTMLInputElement).dataset.g;
    if (c && g) { this.onProviderField(g, (t as HTMLInputElement).value.trim()); return; }
    const f = (t as HTMLInputElement).dataset.f;
    if (!c || !f) return;
    const v = (t as HTMLInputElement).value.trim();
    if (f === 'provider') c.provider = v as Mode;
    else if (f === 'claudecode.model') c.claudecode = { model: v };
    this.paintSettings();
    this.paintEmpty();
    void this.persist().then(() => { if (f === 'provider') void this.test(true); });
  }

  private async persist(): Promise<void> {
    const c = this.cfg;
    if (!c) return;
    const chat = { provider: c.provider, claudecode: c.claudecode };
    try { await call('/api/settings', 'POST', { chat }); } catch (err) { toast((err as Error).message, 'error'); }
  }

  private async test(quiet = false): Promise<void> {
    const c = this.cfg;
    const msg = this.settings.querySelector('.fd-chat-testmsg') as HTMLElement;
    if (!c || c.provider === 'connected' || this.testing) { if (c?.provider === 'connected') setText(msg, ''); return; }
    this.testing = true;
    if (!quiet) setText(msg, 'Testing...');
    try {
      await this.persist();
      const r = await call<{ ok: boolean; message: string; models: string[] }>('/api/chat/test', 'POST', { provider: c.provider, id: c.providers.active });
      setText(msg, r.ok ? r.message : `Failed. ${r.message}`);
      msg.classList.toggle('is-bad', !r.ok);
      if (r.ok && c.provider === 'provider') this.fillModels(r.models);
    } catch (err) {
      setText(msg, (err as Error).message);
      msg.classList.add('is-bad');
    } finally {
      this.testing = false;
    }
  }

  private fillModels(models: string[]): void {
    const dl = this.settings.querySelector('#fd-chat-models');
    if (!dl) return;
    const have = Array.from(dl.children) as HTMLOptionElement[];
    if (have.length === models.length && have.every((o, i) => o.value === models[i])) return;
    dl.replaceChildren(...models.map((m) => new Option(m, m)));
  }

  private async saveKey(): Promise<void> {
    const input = this.settings.querySelector<HTMLInputElement>('[data-key="provider"]');
    const key = input?.value.trim() ?? '';
    const id = this.cfg?.providers.active;
    if (!input || !key || !this.cfg || !id) return;
    try {
      const got = await call<KeyInfo>('/api/chat/key', 'PUT', { provider: id, key });
      input.value = '';
      this.takeKeys(got);
      toast('Key saved.');
      void this.test(true);
    } catch (err) { toast((err as Error).message, 'error'); }
  }

  private async removeKey(): Promise<void> {
    const id = this.cfg?.providers.active;
    if (!this.cfg || !id) return;
    try {
      this.takeKeys(await call<KeyInfo>('/api/chat/key', 'PUT', { provider: id, key: '' }));
    } catch (err) { toast((err as Error).message, 'error'); }
  }
}
