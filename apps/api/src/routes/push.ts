import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { audit, db } from '../db/index.js';
import { requireUser } from '../http.js';
import { notify } from '../push.js';
import { PUSH, reqLang } from '../i18n.js';

const Sub = z.object({
  endpoint: z.url().startsWith('https://'),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }),
});

export async function pushRoutes(app: FastifyInstance) {
  app.post('/api/push/subscribe', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const sub = Sub.parse(req.body);
    db.prepare(
      `INSERT INTO device (id, user_id, kind, endpoint, keys_json, label) VALUES (?, ?, 'webpush', ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id, keys_json=excluded.keys_json, fail_count=0`,
    ).run(randomUUID(), user.id, sub.endpoint, JSON.stringify(sub.keys), String(req.headers['user-agent'] ?? '').slice(0, 120));
    audit(user.id, 'push.subscribe');
    return { ok: true };
  });

  // N6: the Android app registers its FCM token. Re-sent on every app start (token rotation), so upsert.
  app.post('/api/push/subscribe-fcm', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { token } = z.object({ token: z.string().min(20).max(4096).regex(/^[\w:.-]+$/) }).parse(req.body);
    db.prepare(
      `INSERT INTO device (id, user_id, kind, endpoint, label) VALUES (?, ?, 'fcm', ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id, fail_count=0`,
    ).run(randomUUID(), user.id, token, String(req.headers['user-agent'] ?? '').slice(0, 120));
    audit(user.id, 'push.subscribe');
    return { ok: true };
  });

  app.post('/api/push/unsubscribe', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { endpoint } = z.object({ endpoint: z.string() }).parse(req.body);
    db.prepare('DELETE FROM device WHERE user_id=? AND endpoint=?').run(user.id, endpoint);
    return { ok: true };
  });

  app.get('/api/push/status', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    return { devices: db.prepare('SELECT COUNT(*) FROM device WHERE user_id=?').pluck().get(user.id) };
  });

  // A real (non-attack) notification — part of the mix that keeps "SaqBol = attack" from being learned (P1).
  app.post('/api/push/test', { config: { rateLimit: { max: 3, timeWindow: '1 minute' } } }, async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const sent = await notify(user.id, { title: 'SaqBol', body: PUSH.test[reqLang(req, user.id)], url: '/home', tag: 'test' });
    return { sent };
  });
}
