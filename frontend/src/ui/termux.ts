import { t } from '../i18n';
import { ask, bridge } from '../io/android';
import { el, q, setHidden, setText } from './dom';

export const TERMUX = { id: 'termux', label: 'Termux' } as const;

interface State { installed: boolean; permitted: boolean; answered: boolean; agents: Array<{ id: string; program: string; label: string }>; steps: string[]; note: string }
interface Tested { ok: boolean; message: string }

const LEAD = 'Claude Code, Codex, OpenCode and Grok Build run on this device inside Termux. Each one Termux has gets a Start button here and opens in a Termux session.';
const PROVIDERS = 'Language model providers, Ollama by its address included, are chosen in the Chat tab\'s settings and work without Termux.';
const CHECKING = 'Asking Termux which agents it has.';
const NONE = 'Termux answered, and none of Claude Code, Codex, OpenCode or Grok Build is installed in it. Install one inside Termux, then Check Again.';
const NO_TERMUX = 'Termux is not installed. Install it from F-Droid or its GitHub releases, then Check Again.';
const NO_BRIDGE = 'This window is not inside formdeck for Android.';

async function ollama(): Promise<Tested> {
  try {
    const r = await fetch('/api/chat/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'provider', id: 'ollama' }) });
    return r.ok ? await r.json() as Tested : { ok: false, message: '' };
  } catch { return { ok: false, message: '' }; }
}

export function mountTermux(host: HTMLElement): void {
  host.append(el(`<div class="fd-termux">
<p class="fd-note"></p>
<p class="fd-termux-said" role="status">&nbsp;</p>
<ol class="fd-termux-steps" hidden></ol>
<div class="fd-termux-acts"><button class="fd-btn fd-btn-sm" type="button" data-act="allow" hidden></button><button class="fd-btn fd-btn-sm" type="button" data-act="again"></button></div>
<ul class="fd-termux-agents"></ul>
<p class="fd-note fd-termux-providers"></p>
<p class="fd-note fd-termux-ollama">&nbsp;</p>
</div>`));
  setText(q(host, '.fd-termux > .fd-note'), t(LEAD));
  setText(q(host, '.fd-termux-providers'), t(PROVIDERS));
  const said = q(host, '.fd-termux-said');
  const steps = q<HTMLOListElement>(host, '.fd-termux-steps');
  const allow = q<HTMLButtonElement>(host, '[data-act="allow"]');
  const again = q<HTMLButtonElement>(host, '[data-act="again"]');
  const list = q<HTMLUListElement>(host, '.fd-termux-agents');
  const lama = q(host, '.fd-termux-ollama');
  setText(allow, t('Allow Running Commands in Termux'));
  setText(again, t('Check Again'));
  const b = bridge();
  const rows = new Map<string, HTMLLIElement>();

  const askOllama = (): void => { void ollama().then((r) => setText(lama, r.ok ? t('Ollama answers at its address. Choose Ollama in the Chat tab\'s settings to use its models.') : t('No Ollama server answers at its address. Run one in Termux or on a computer on your network, and set its address in the Chat tab\'s settings.'))); };

  const row = (a: State['agents'][number]): HTMLLIElement => {
    const li = document.createElement('li');
    const go = Object.assign(document.createElement('button'), { type: 'button', className: 'fd-btn fd-btn-sm', textContent: t(`Start ${a.label} in Termux`) });
    go.addEventListener('click', () => {
      if (b) void ask((tk) => b.startAgent(tk, a.id)).then((r) => setText(said, r === 'started' ? t(`${a.label} opened in Termux.`) : t(`Termux did not start ${a.label}.`)));
    });
    li.append(go);
    return li;
  };

  const paint = (st: State | null): void => {
    if (!st) { setText(said, b ? t(CHECKING) : t(NO_BRIDGE)); return; }
    setText(said, !st.installed ? t(NO_TERMUX) : st.note ? t(st.note) : st.answered && !st.agents.length ? t(NONE) : ' ');
    setHidden(steps, !st.installed || !st.steps.length);
    const lines = st.steps.join('\n');
    if (steps.dataset.lines !== lines) {
      steps.dataset.lines = lines;
      steps.replaceChildren(...st.steps.map((line) => Object.assign(document.createElement('li'), { textContent: t(line) })));
    }
    setHidden(allow, !st.installed || st.permitted);
    const want = new Set(st.agents.map((a) => a.id));
    for (const [id, li] of rows) if (!want.has(id)) { li.remove(); rows.delete(id); }
    for (const a of st.agents) {
      if (rows.has(a.id)) continue;
      const li = row(a);
      rows.set(a.id, li);
      list.append(li);
    }
  };

  const read = (text: string): void => {
    try { paint(JSON.parse(text) as State); } catch { paint({ installed: true, permitted: true, answered: false, agents: [], steps: [], note: t('Termux did not answer.') }); }
  };
  const probe = (): void => {
    paint(null);
    if (b) void ask((tk) => b.termux(tk)).then(read);
  };
  allow.addEventListener('click', () => { if (b) void ask((tk) => b.allowTermux(tk)).then(read); });
  again.addEventListener('click', () => { probe(); askOllama(); });
  probe();
  askOllama();
}
