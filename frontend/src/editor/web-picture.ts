import { api } from '../io/api';

export type WebSource = { file: File } | { url: string; sure: boolean };
type Meta = Awaited<ReturnType<typeof api.upload>>[number];
interface Carrier { types: ReadonlyArray<string>; files?: FileList | null; getData(type: string): string }

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|bmp|svg|tiff?)$/i;
const RASTER = (t: string): boolean => t.startsWith('image/') && t !== 'image/svg+xml';

function usable(raw: string | null | undefined): string | null {
  const s = (raw ?? '').trim();
  if (/^data:image\//i.test(s)) return s;
  try { const u = new URL(s); return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null; } catch { return null; }
}

function largest(srcset: string): string | null {
  let best: string | null = null, size = -1;
  for (const part of srcset.split(/,\s+/)) {
    const [url, d] = part.trim().split(/\s+/);
    const ok = usable(url);
    if (!ok || ok.startsWith('data:')) continue;
    const n = d ? parseFloat(d) * (/x$/i.test(d) ? 1000 : 1) : 1;
    if (Number.isFinite(n) && n > size) { size = n; best = ok; }
  }
  return best;
}

export function imageFromHtml(html: string): string | null {
  if (!/<img[\s>]/i.test(html)) return null;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const img of Array.from(doc.querySelectorAll('img'))) {
    const set = img.getAttribute('srcset');
    const pick = (set && largest(set)) || usable(img.getAttribute('src'));
    if (pick) return pick;
  }
  return null;
}

export function imageUrlFromText(text: string): { url: string; sure: boolean } | null {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  const url = usable(t);
  if (!url) return null;
  if (url.startsWith('data:')) return { url, sure: true };
  return { url, sure: IMAGE_EXT.test(new URL(url).pathname) };
}

export function webSource(dt: Carrier): WebSource | null {
  const file = Array.from(dt.files ?? []).find((f) => f.type.startsWith('image/'));
  if (file) return { file };
  if (dt.types.includes('text/html')) {
    const url = imageFromHtml(dt.getData('text/html'));
    if (url) return { url, sure: true };
  }
  if (dt.types.includes('text/uri-list')) {
    const line = dt.getData('text/uri-list').split(/\r?\n/).find((l) => l.trim() && !l.startsWith('#'));
    const got = line ? imageUrlFromText(line) : null;
    if (got) return got;
  }
  return dt.types.includes('text/plain') ? imageUrlFromText(dt.getData('text/plain')) : null;
}

export async function clipboardSource(): Promise<WebSource | null> {
  const clip = navigator.clipboard;
  if (typeof clip?.read !== 'function') return null;
  let items: ClipboardItems;
  try { items = await clip.read(); } catch { return null; }
  try {
    for (const item of items) {
      const type = item.types.find((t) => t === 'image/png') ?? item.types.find(RASTER);
      if (!type) continue;
      const blob = await item.getType(type);
      const ext = type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
      return { file: new File([blob], `Pasted picture.${ext}`, { type }) };
    }
    for (const item of items) {
      if (item.types.includes('text/html')) {
        const url = imageFromHtml(await (await item.getType('text/html')).text());
        if (url) return { url, sure: true };
      }
    }
    for (const item of items) {
      if (item.types.includes('text/plain')) {
        const got = imageUrlFromText(await (await item.getType('text/plain')).text());
        if (got) return got;
      }
    }
  } catch { return null; }
  return null;
}

export class NotAPicture extends Error {}

export async function webMedia(url: string): Promise<Meta[]> {
  if (url.startsWith('data:')) {
    const blob = await (await fetch(url)).blob();
    if (!blob.type.startsWith('image/')) throw new NotAPicture('That is not a picture.');
    const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg').replace('svg+xml', 'svg') || 'png';
    return api.upload([new File([blob], `Pasted picture.${ext}`, { type: blob.type })]);
  }
  try { return await api.mediaFromUrl(url); } catch (e) {
    if ((e as { status?: number }).status === 415) throw new NotAPicture(e instanceof Error ? e.message : String(e));
    throw e;
  }
}

export function hostOf(url: string): string {
  if (url.startsWith('data:')) return 'the clipboard';
  try { return new URL(url).host; } catch { return 'the web'; }
}
