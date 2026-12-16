export interface AndroidBridge {
  saveData(token: string, name: string, mime: string, base64: string): void;
  termux(token: string): void;
  allowTermux(token: string): void;
  startAgent(token: string, id: string): void;
}

type Holder = { FormdeckAndroid?: AndroidBridge; __formdeckAndroidDone?: (token: string, said: string) => void; __FORM_PLATFORM__?: { os?: string; form?: string } };

const holder = window as unknown as Holder;
const waiting = new Map<string, (said: string) => void>();
let serial = 0;

export const onAndroid = (): boolean => document.documentElement.dataset.platform === 'android';

export function bridge(): AndroidBridge | null {
  return onAndroid() ? holder.FormdeckAndroid ?? null : null;
}

holder.__formdeckAndroidDone = (token: string, said: string): void => {
  const fn = waiting.get(token);
  waiting.delete(token);
  fn?.(said);
};

export function ask(start: (token: string) => void): Promise<string> {
  serial += 1;
  const token = `fd-${serial}-${Date.now()}`;
  return new Promise((done) => {
    waiting.set(token, done);
    start(token);
  });
}

export function watchPlatform(): void {
  window.addEventListener('form-platform', () => {
    const form = holder.__FORM_PLATFORM__?.form;
    const next = form === 'desktop' || form === 'tablet' ? form : 'phone';
    if (document.documentElement.dataset.form !== next) document.documentElement.dataset.form = next;
  });
}

export function saveBase64OnDevice(name: string, mime: string, base64: string): Promise<string> {
  const b = bridge();
  if (!b) return Promise.resolve('');
  return ask((t) => b.saveData(t, name, mime, base64));
}

export async function saveOnDevice(blob: Blob, name: string): Promise<string> {
  const b = bridge();
  if (!b) return '';
  const data = await new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result).replace(/^data:[^,]*,/, ''));
    reader.onerror = () => fail(reader.error ?? new Error('read'));
    reader.readAsDataURL(blob);
  });
  return ask((t) => b.saveData(t, name, blob.type || 'application/octet-stream', data));
}
