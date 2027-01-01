import { Dialog } from './dialogs';
import { el, q, setHidden, setText } from './dom';
import { toast } from './toast';
import type { Commands } from './commands';
import { guest } from '../io/guest';

interface ScreenState { on: boolean; open: boolean; addresses: string[]; far: string | null; joined: number }

const LOOK_MS = 1500;

async function call(method: string, deck: string): Promise<ScreenState> {
  const post = method === 'POST';
  const r = await fetch(post ? '/api/share/screen' : `/api/share/screen?deck=${encodeURIComponent(deck)}`, { method, cache: 'no-store', headers: post ? { 'Content-Type': 'application/json' } : undefined, body: post ? JSON.stringify({ deck }) : undefined });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { detail?: string }).detail || `The engine answered ${r.status}.`);
  return (await r.json()) as ScreenState;
}

class ScreenDialog extends Dialog {
  private deck = '';
  private timer = 0;
  private readonly how: HTMLElement;
  private readonly address: HTMLElement;
  private readonly far: HTMLElement;
  private readonly state: HTMLElement;
  private readonly off: HTMLButtonElement;
  private readonly get: HTMLButtonElement;

  constructor() {
    super('Show on Another Computer', 520);
    const box = el(`<div class="fd-dlg-stack fd-screen">
<p class="fd-note">For a projector, TV or room computer with its own web browser. It shows only the slides, full screen, and your notes stay here.</p>
<div class="fd-screen-box"><span class="fd-note" data-f="how"></span><code class="fd-screen-address" data-f="address" translate="no"></code><code class="fd-share-url" data-f="far" translate="no"></code></div>
<p class="fd-note" data-f="state" role="status"></p>
<p class="fd-note">Both computers must be on the same network. The address works for 10 minutes, and your system may ask once to allow FormDeck on the network.</p>
</div>`);
    this.body.appendChild(box);
    this.how = q(box, '[data-f="how"]');
    this.address = q(box, '[data-f="address"]');
    this.far = q(box, '[data-f="far"]');
    this.state = q(box, '[data-f="state"]');
    this.off = this.button('Disconnect', 'ghost', () => void this.run('DELETE'));
    this.get = this.button('Get Address', '', () => void this.run('POST'));
    this.button('Done', 'primary', () => this.close());
    this.onClose = () => window.clearInterval(this.timer);
  }

  async show(deck: string): Promise<void> {
    this.deck = deck;
    await this.run('GET');
    this.open(this.get);
    window.clearInterval(this.timer);
    this.timer = window.setInterval(() => void this.run('GET', true), LOOK_MS);
  }

  private async run(method: string, quiet = false): Promise<void> {
    try { this.paint(await call(method, this.deck)); } catch (e) { if (!quiet) toast((e as Error).message, 'error'); }
  }

  private paint(s: ScreenState): void {
    const reach = s.addresses.length > 0 || !!s.far;
    setText(this.how, !s.open ? '' : reach ? 'On that computer, open a web browser and type this address:' : 'This computer is not on a network that another computer can reach.');
    setText(this.address, s.addresses[0] ?? '');
    setText(this.far, s.open && s.far ? s.far : '');
    setText(this.state, s.joined ? 'Connected. Start Presenter View when you are ready.' : s.open && reach ? 'Waiting for the other computer...' : '');
    setHidden(this.off, !s.on);
  }
}

let dialog: ScreenDialog | null = null;

export function screenDialog(deck: string): void {
  dialog ??= new ScreenDialog();
  void dialog.show(deck);
}

export function registerScreenCommand(cmds: Commands, deckId: () => string | null): void {
  cmds.add({ id: 'show-screen', label: 'Show on Another Computer...', icon: 'presenter', enabled: () => !guest() && !!deckId(), run: () => { const id = deckId(); if (id) screenDialog(id); } });
}
