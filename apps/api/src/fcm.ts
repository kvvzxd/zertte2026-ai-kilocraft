// FCM HTTP v1 for the Android app (PITFALLS N3/N6) without firebase-admin:
// service-account JWT → OAuth access token (cached ~1 h) → messages:send.
import { createSign } from 'node:crypto';
import { config } from './config.js';

type ServiceAccount = { project_id: string; client_email: string; private_key: string };

function load(raw: string): ServiceAccount | null {
  if (!raw.trim()) return null;
  try {
    const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const sa = JSON.parse(text) as Partial<ServiceAccount>;
    if (sa.project_id && sa.client_email && sa.private_key) return sa as ServiceAccount;
  } catch {
    /* reported below */
  }
  console.error('[fcm] FIREBASE_SERVICE_ACCOUNT is not a valid service-account key; APK push is off');
  return null;
}

const sa = load(config.FIREBASE_SERVICE_ACCOUNT);
export const fcmEnabled = sa !== null;

let cached: { token: string; expiresAt: number } | null = null;

async function accessToken(account: ServiceAccount): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(account.private_key).toString('base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`fcm oauth ${res.status}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

export class FcmError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`fcm ${status} ${code}`);
  }
  /** The token will never work again: the app was uninstalled, data cleared, or it belongs to another project. */
  get dead(): boolean {
    return this.status === 404 || ['UNREGISTERED', 'INVALID_ARGUMENT', 'SENDER_ID_MISMATCH'].includes(this.code);
  }
}

/** Data-only, high priority (P4): the app builds the notification itself (PushService.java). */
export async function sendFcm(token: string, data: Record<string, string>): Promise<void> {
  if (!sa) throw new Error('fcm disabled');
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: 'POST',
    headers: { authorization: `Bearer ${await accessToken(sa)}`, 'content-type': 'application/json' },
    body: JSON.stringify({ message: { token, data, android: { priority: 'HIGH', ttl: `${6 * 3600}s` } } }),
    signal: AbortSignal.timeout(10_000),
  });
  if (res.ok) return;
  const body = (await res.json().catch(() => ({}))) as { error?: { status?: string; details?: { errorCode?: string }[] } };
  const code = body.error?.details?.find((d) => d.errorCode)?.errorCode ?? body.error?.status ?? '';
  if (res.status === 401) cached = null;
  throw new FcmError(res.status, code);
}
