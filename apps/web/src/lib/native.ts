// Bridge to the Android app (apps/android NativeBridge.java). The app injects window.SaqBolNative only
// into https://saqbol.kilocraft.org main frames; in a browser everything here is a no-op.

type Port = {
  postMessage(msg: string): void;
  addEventListener(type: 'message', cb: (e: { data: string }) => void): void;
};

declare global {
  interface Window {
    SaqBolNative?: Port;
  }
}

export type NativePush = { state: 'unsupported' | 'denied' | 'off' | 'on'; token?: string };

type Methods = {
  info: { args: void; result: { platform: 'android'; version: string; push: boolean; google: boolean } };
  pushState: { args: void; result: NativePush };
  pushEnable: { args: void; result: NativePush };
  pushDisable: { args: void; result: NativePush };
  openNotificationSettings: { args: void; result: null };
  googleSignIn: { args: void; result: { idToken: string } };
  share: { args: { title?: string; text?: string; url?: string }; result: boolean };
  clipboardRead: { args: void; result: string };
  clipboardWrite: { args: { text: string }; result: boolean };
};

const pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
let seq = 0;
let listening = false;

/**
 * The page runs inside the Android app. MainActivity appends "SaqBolApp/<version>" to the WebView user agent,
 * which (unlike window.SaqBolNative) is there synchronously on the very first render. Decides what "/" shows:
 * the app's welcome screen in the app, the public landing in a browser.
 */
export const IN_APP_SHELL = typeof navigator !== 'undefined' && /\bSaqBolApp\//.test(navigator.userAgent);

export function isNativeApp(): boolean {
  return typeof window !== 'undefined' && Boolean(window.SaqBolNative);
}

export function nativeCall<M extends keyof Methods>(method: M, ...args: Methods[M]['args'] extends void ? [] : [Methods[M]['args']]): Promise<Methods[M]['result']> {
  const port = window.SaqBolNative;
  if (!port) return Promise.reject(new Error('not_native'));
  if (!listening) {
    listening = true;
    port.addEventListener('message', (e) => {
      let msg: { id: string; ok: boolean; result?: unknown; error?: string };
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.ok) p.resolve(msg.result);
      else p.reject(new Error(msg.error ?? 'native_error'));
    });
  }
  const id = String(++seq);
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    port.postMessage(JSON.stringify({ id, method, args: args[0] ?? {} }));
  });
}

/** navigator.share is missing in Android WebView; the app opens the system share sheet instead. */
export async function shareText(data: { title?: string; text?: string; url?: string }): Promise<boolean> {
  if (isNativeApp()) return nativeCall('share', data).catch(() => false);
  if (navigator.share) return navigator.share(data).then(() => true, () => false);
  return false;
}

export async function readClipboard(): Promise<string> {
  if (isNativeApp()) return nativeCall('clipboardRead');
  return navigator.clipboard.readText();
}

export async function writeClipboard(text: string): Promise<void> {
  if (isNativeApp()) await nativeCall('clipboardWrite', { text });
  else await navigator.clipboard.writeText(text);
}
