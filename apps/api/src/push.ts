// Notification delivery over both channels (N6): Web Push for browsers, FCM for the Android app.
import * as webpush from 'web-push';
import { config } from './config.js';
import { db } from './db/index.js';
import { FcmError, fcmEnabled, sendFcm } from './fcm.js';

if (config.pushEnabled) webpush.setVapidDetails(config.VAPID_SUBJECT, config.VAPID_PUBLIC_KEY, config.VAPID_PRIVATE_KEY);

export type Notice = { title: string; body: string; url: string; tag?: string };

type DeviceRow = { id: string; kind: string; endpoint: string; keys_json: string | null };

/** 'ok' delivered, 'dead' the subscription/token is gone for good, 'fail' try again next time. */
async function deliver(d: DeviceRow, n: Notice): Promise<'ok' | 'dead' | 'fail' | 'skip'> {
  try {
    if (d.kind === 'webpush') {
      if (!config.pushEnabled || !d.keys_json) return 'skip';
      await webpush.sendNotification({ endpoint: d.endpoint, keys: JSON.parse(d.keys_json) }, JSON.stringify(n), {
        TTL: 6 * 3600,
        urgency: 'high', // P4
      });
      return 'ok';
    }
    if (d.kind === 'fcm') {
      if (!fcmEnabled) return 'skip';
      await sendFcm(d.endpoint, { title: n.title, body: n.body, url: n.url, ...(n.tag ? { tag: n.tag } : {}) });
      return 'ok';
    }
    return 'skip';
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    console.warn(`[push] ${d.kind} ${d.id} failed: ${e instanceof FcmError ? e.message : (status ?? (e as Error).message)}`);
    if (status === 404 || status === 410 || (e instanceof FcmError && e.dead)) return 'dead';
    return 'fail';
  }
}

/** Sends to every device of the user. Returns how many accepted it. Dead subscriptions are removed (P7). */
export async function notify(userId: string, n: Notice): Promise<number> {
  if (!config.pushEnabled && !fcmEnabled) return 0;
  // X6: only internal paths go into notifications.
  const url = n.url.startsWith('/') && !n.url.startsWith('//') ? n.url : '/home';
  const devices = db.prepare('SELECT id, kind, endpoint, keys_json FROM device WHERE user_id=?').all(userId) as DeviceRow[];
  let ok = 0;
  for (const d of devices) {
    const r = await deliver(d, { ...n, url });
    if (r === 'ok') {
      db.prepare("UPDATE device SET last_ok_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'), fail_count=0 WHERE id=?").run(d.id);
      ok++;
    } else if (r === 'dead') db.prepare('DELETE FROM device WHERE id=?').run(d.id);
    else if (r === 'fail') db.prepare('UPDATE device SET fail_count=fail_count+1 WHERE id=?').run(d.id);
  }
  return ok;
}

export function hasDevices(userId: string): boolean {
  return Boolean(db.prepare('SELECT 1 FROM device WHERE user_id=? LIMIT 1').get(userId));
}
