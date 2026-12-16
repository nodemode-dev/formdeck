import type { InferenceSession } from 'onnxruntime-web/webgpu';
import { mediaUrl } from '../render/slide';
import { BgrError, type CutMedia } from '../ui/bgr-model';

const SIDE = 320;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

let session: Promise<InferenceSession> | null = null;

function aborted(signal: AbortSignal): void {
  if (signal.aborted) throw new DOMException('cancelled', 'AbortError');
}

async function load(): Promise<InferenceSession> {
  const [ort, wasm] = await Promise.all([import('onnxruntime-web/webgpu'), import('onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url')]);
  ort.env.wasm.wasmPaths = { wasm: wasm.default };
  ort.env.wasm.numThreads = 1;
  const res = await fetch('/api/background/model/file');
  if (res.status === 409) throw new BgrError('missing', 'The background model is not installed yet.');
  if (!res.ok) throw new BgrError('failed', `Remove Background failed (${res.status}).`);
  const model = new Uint8Array(await res.arrayBuffer());
  const gpu = (navigator as Navigator & { gpu?: unknown }).gpu ? ['webgpu', 'wasm'] : ['wasm'];
  try {
    return await ort.InferenceSession.create(model, { executionProviders: gpu });
  } catch {
    return ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  }
}

async function picture(media: string, signal: AbortSignal): Promise<ImageBitmap> {
  const res = await fetch(mediaUrl(media), { signal });
  if (!res.ok) throw new BgrError('failed', 'The picture\'s file is missing from the library, so its background cannot be removed.');
  return createImageBitmap(await res.blob());
}

async function matte(bitmap: ImageBitmap, s: InferenceSession): Promise<string> {
  const ort = await import('onnxruntime-web/webgpu');
  const canvas = new OffscreenCanvas(SIDE, SIDE);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, SIDE, SIDE);
  const rgba = ctx.getImageData(0, 0, SIDE, SIDE).data;
  let top = 1e-6;
  for (let i = 0; i < rgba.length; i += 4) top = Math.max(top, rgba[i]!, rgba[i + 1]!, rgba[i + 2]!);
  const plane = SIDE * SIDE;
  const x = new Float32Array(3 * plane);
  for (let p = 0; p < plane; p++) for (let c = 0; c < 3; c++) x[c * plane + p] = (rgba[p * 4 + c]! / top - MEAN[c]!) / STD[c]!;
  const out = await s.run({ [s.inputNames[0]!]: new ort.Tensor('float32', x, [1, 3, SIDE, SIDE]) });
  const pred = out[s.outputNames[0]!]!.data as Float32Array;
  let lo = Infinity, hi = -Infinity;
  for (let p = 0; p < plane; p++) { lo = Math.min(lo, pred[p]!); hi = Math.max(hi, pred[p]!); }
  const span = Math.max(hi - lo, 1e-6);
  const mask = ctx.createImageData(SIDE, SIDE);
  for (let p = 0; p < plane; p++) {
    const v = Math.round(Math.min(1, Math.max(0, (pred[p]! - lo) / span)) * 255);
    mask.data[p * 4] = v; mask.data[p * 4 + 1] = v; mask.data[p * 4 + 2] = v; mask.data[p * 4 + 3] = 255;
  }
  ctx.putImageData(mask, 0, 0);
  const png = await canvas.convertToBlob({ type: 'image/png' });
  const bytes = new Uint8Array(await png.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function cutInWindow(media: string, signal: AbortSignal): Promise<{ media: CutMedia; coverage?: number }> {
  session ??= load().catch((e: unknown) => { session = null; throw e; });
  const s = await session;
  aborted(signal);
  const mask = await matte(await picture(media, signal), s);
  aborted(signal);
  const res = await fetch('/api/background/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ media, mask }), signal });
  const body = await res.json().catch(() => ({})) as { detail?: unknown; media?: CutMedia; coverage?: number };
  if (!res.ok || !body.media) throw new BgrError('failed', typeof body.detail === 'string' && body.detail ? body.detail : `Remove Background failed (${res.status}).`);
  return { media: body.media, coverage: body.coverage };
}
