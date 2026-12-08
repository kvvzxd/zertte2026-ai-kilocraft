import { api } from './api';
import { isNativeApp, nativeCall, type NativePush } from './native';

export type PushState = 'unsupported' | 'denied' | 'off' | 'on';

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  try {
    return (await navigator.serviceWorker.getRegistration()) ?? null;
  } catch {
    return null;
  }
}

// N6: in the Android app notifications go through FCM. The token can rotate, so it is re-sent to the
// server once per page load (the endpoint upserts).
let fcmSynced = false;
async function syncFcm(p: NativePush): Promise<PushState> {
  if (p.state === 'on' && p.token && !fcmSynced) {
    await api('/api/push/subscribe-fcm', { body: { token: p.token } });
    fcmSynced = true;
  }
  return p.state;
}

export async function pushState(): Promise<PushState> {
  if (isNativeApp()) return syncFcm(await nativeCall('pushState')).catch(() => 'unsupported' as const);
  const reg = await registration();
  if (!reg || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return (await reg.pushManager.getSubscription()) ? 'on' : 'off';
}

/** P5: called only from a button press, after an explanation screen. */
export async function enablePush(vapidKey: string | null | undefined): Promise<PushState> {
  if (isNativeApp()) {
    fcmSynced = false;
    return syncFcm(await nativeCall('pushEnable'));
  }
  const reg = await registration();
  if (!reg || !vapidKey) return 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapidKey) }));
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  await api('/api/push/subscribe', { body: { endpoint: json.endpoint, keys: json.keys } });
  return 'on';
}

export async function disablePush(): Promise<PushState> {
  if (isNativeApp()) {
    const { token } = await nativeCall('pushState');
    if (token) await api('/api/push/unsubscribe', { body: { endpoint: token } }).catch(() => undefined);
    return (await nativeCall('pushDisable')).state;
  }
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api('/api/push/unsubscribe', { body: { endpoint: sub.endpoint } }).catch(() => undefined);
    await sub.unsubscribe();
  }
  return 'off';
}

/** Can the "Enable" button work here? Web Push needs the VAPID key; the app needs nothing from config. */
export function canEnablePush(vapidKey: string | null | undefined): boolean {
  return isNativeApp() || Boolean(vapidKey);
}

/** In the app, "denied" is fixed in Android settings; this opens SaqBol's notification settings. */
export function openNotificationSettings(): void {
  if (isNativeApp()) void nativeCall('openNotificationSettings');
}
