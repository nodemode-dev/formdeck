import { hideBrowserMenu } from './ui/browser-menu';
import { bootScale, syncScale } from './ui/ui-scale';
import { initLanguage } from './i18n';
import { watchPlatform } from './io/android';
import { detectGuest, guest, guestName, setGuestName, shareRefused } from './io/guest';
import { syncUiSettings } from './io/ui-settings';
import { loadWindowKey } from './io/window-key';
import { promptName } from './ui/dialogs';
import { toast } from './ui/toast';

const inDesktop = '__TAURI_INTERNALS__' in window;
if (inDesktop) hideBrowserMenu();
bootScale();
void syncScale().catch(() => 1);
watchPlatform();

const LEGACY_PREFIX = 'formsld.';
try {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(LEGACY_PREFIX)) continue;
    const next = `formdeck.${key.slice(LEGACY_PREFIX.length)}`;
    const value = localStorage.getItem(key);
    if (localStorage.getItem(next) === null && value !== null) localStorage.setItem(next, value);
    localStorage.removeItem(key);
  }
} catch { void 0; }

async function nameGuest(): Promise<void> {
  if (!guest() || guest()?.role === 'screen' || guestName()) return;
  const name = await promptName('Your name, as others will see it', '', 'Join');
  setGuestName(name?.trim() || 'Guest');
}

void loadWindowKey().catch(() => undefined).then(() => syncUiSettings()).catch(() => undefined).then(() => initLanguage()).catch(() => undefined).then(() => detectGuest((text) => toast(text)).catch(() => null)).then(() => nameGuest().catch(() => undefined)).then(() => {
  if (shareRefused()) {
    const note = document.createElement('p');
    note.className = 'fd-share-refused';
    note.textContent = 'This share link is not valid any more, or sharing was turned off. Ask the person who shared the deck for a new link.';
    document.body.appendChild(note);
    return;
  }
  if (!inDesktop && !guest()) hideBrowserMenu();
  const visitor = guest();
  if (visitor?.role === 'screen') { void import('./present/show').then((m) => m.bootScreen(visitor.deck)); return; }
  if (new URLSearchParams(location.search).get('audience') === '1') void import('./present/show').then((m) => m.bootAudience());
  else void import('./app').then((m) => m.startApp());
});
