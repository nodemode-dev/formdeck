import type { Deck, SlideElement } from '../engine/model';
import { api } from '../io/api';
import { rasterSlide, toBlob } from '../render/raster';
import type { ElementsClip } from './clipboard';

export const PICTURE_SCALE = 2;
const CASCADE = 24;

type Meta = Awaited<ReturnType<typeof api.upload>>[number];

export function renderSlides(deck: Deck, ids: string[]): Array<Promise<Blob>> {
  return ids.map((id) => rasterSlide(deck, id, PICTURE_SCALE).then((r) => toBlob(r.canvas, 'image/png')));
}

export async function writeSystemPng(png: Promise<Blob>): Promise<boolean> {
  const clip = navigator.clipboard;
  if (!clip?.write || typeof ClipboardItem === 'undefined') return false;
  try {
    await clip.write([new ClipboardItem({ 'image/png': png })]);
    return true;
  } catch {
    try {
      await clip.write([new ClipboardItem({ 'image/png': await png })]);
      return true;
    } catch { return false; }
  }
}

export function pictureFrames(size: { w: number; h: number }, n: number): Array<{ x: number; y: number; w: number; h: number }> {
  const W = size.w, H = size.h, run = CASCADE * Math.max(0, n - 1);
  const k = Math.min(1, (W - run) / W, (H - run) / H);
  const w = W * k, h = H * k;
  const x0 = (W - w - run) / 2, y0 = (H - h - run) / 2;
  const r = (v: number): number => Math.round(v * 100) / 100;
  return Array.from({ length: n }, (_, i) => ({ x: r(x0 + i * CASCADE), y: r(y0 + i * CASCADE), w: r(w), h: r(h) }));
}

export function pictureClip(deck: Deck, nums: number[], metas: Meta[], px: { w: number; h: number } | null): ElementsClip {
  const frames = pictureFrames(deck.size, metas.length);
  const media: ElementsClip['carry']['media'] = {};
  const items = metas.map((m, i) => {
    media[m.id] = { name: m.name, mime: m.mime, w: m.w, h: m.h, bytes: m.bytes };
    return { id: `pic${i + 1}`, type: 'image', name: `Slide ${nums[i]} picture`, src: m.id, ...frames[i], fit: 'stretch', alt: `Picture of slide ${nums[i]} of ${deck.title || 'Untitled deck'}` } as SlideElement;
  });
  return { kind: 'elements', deck: deck.id, items, carry: { media, components: {}, namedStyles: {}, namedColors: {} }, size: { w: deck.size.w, h: deck.size.h }, picture: px ?? { w: metas[0]?.w ?? 0, h: metas[0]?.h ?? 0 } };
}

export async function systemPicture(): Promise<File | null> {
  const clip = navigator.clipboard;
  if (!clip?.read) return null;
  try {
    for (const item of await clip.read()) {
      const type = item.types.find((t) => t === 'image/png') ?? item.types.find((t) => t.startsWith('image/') && t !== 'image/svg+xml');
      if (!type) continue;
      const blob = await item.getType(type);
      const ext = type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
      return new File([blob], `Pasted picture.${ext}`, { type });
    }
  } catch { return null; }
  return null;
}

export async function pixelSize(blob: Blob): Promise<{ w: number; h: number } | null> {
  try {
    const bm = await createImageBitmap(blob);
    const out = { w: bm.width, h: bm.height };
    bm.close();
    return out;
  } catch { return null; }
}
