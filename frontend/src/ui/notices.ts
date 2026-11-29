import { el, q, setHidden, setText } from './dom';

async function noticesText(): Promise<string> {
  const res = await fetch('/api/notices');
  if (!res.ok) throw new Error(res.statusText);
  return res.text();
}

export function thirdPartyNotices(): HTMLElement {
  const section = el<HTMLDetailsElement>(`<details class="fd-dlg-notices">
<summary class="fd-dlg-notices-summary">Third-party notices</summary>
<p class="fd-dlg-text fd-dlg-notices-failed" hidden>The notices could not be loaded. THIRD-PARTY-NOTICES.txt beside the app holds the same text.</p>
<pre class="fd-dlg-notices-text" tabindex="0" translate="no"></pre>
</details>`);
  const text = q<HTMLElement>(section, '.fd-dlg-notices-text');
  const failed = q<HTMLElement>(section, '.fd-dlg-notices-failed');
  let asked = false;
  section.addEventListener('toggle', () => {
    if (!section.open || asked) return;
    asked = true;
    noticesText()
      .then((body) => { setHidden(failed, true); setText(text, body); })
      .catch(() => { asked = false; setHidden(failed, false); });
  });
  return section;
}
