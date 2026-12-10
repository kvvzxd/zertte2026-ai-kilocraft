import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { z } from 'zod';
import { config, trustedOrigins } from './config.js';
import { fcmEnabled } from './fcm.js';
import { db, migrate } from './db/index.js';
import { auth, migrateAuth } from './auth.js';
import { listSchemes, syncLegit, syncSchemes } from './content.js';
import { clientIp, requireUser } from './http.js';
import { llmHealth } from './llm.js';
import { meRoutes } from './routes/me.js';
import { adminRoutes } from './routes/admin.js';
import { seedHumanBaits } from './gen/generate.js';
import { attackRoutes } from './routes/attacks.js';
import { lessonRoutes } from './routes/lessons.js';
import { pushRoutes } from './routes/push.js';
import { checkRoutes } from './routes/check.js';
import { familyRoutes } from './routes/family.js';

const VERSION = process.env.APP_VERSION ?? 'dev';

await migrateAuth();
migrate();
const content = syncSchemes();
const legit = syncLegit();
console.log(
  `[content] schemes loaded=${content.loaded} updated=${content.updated}, genuine loaded=${legit.loaded} updated=${legit.updated}, human baits +${seedHumanBaits()}`,
);
for (const e of [...content.errors, ...legit.errors]) console.warn(`[content] ${e}`);

const app = Fastify({
  logger: {
    level: config.isProd ? 'info' : 'debug',
    // X4: never log bodies, cookies or auth headers.
    redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
  },
  bodyLimit: 256 * 1024,
  trustProxy: false, // I5: client IP comes from X-Real-IP set by Caddy, see clientIp()
});

// X1: per IP, and a whole venue shares one IP behind its Wi-Fi NAT. Cheap SQLite routes can take it;
// the LLM routes have their own per-user limits and the GPU queue (llmGate.ts).
await app.register(rateLimit, {
  global: true,
  max: 600,
  timeWindow: '1 minute',
  keyGenerator: clientIp,
});

// X7: state-changing requests must come from our own origin (Better Auth checks its own routes).
app.addHook('onRequest', async (req, reply) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return;
  if (req.url.startsWith('/api/auth/')) return;
  const origin = req.headers.origin;
  if (!origin || !trustedOrigins.includes(origin)) {
    reply.code(403).send({ error: 'bad_origin' });
  }
});

app.setErrorHandler((err, req, reply) => {
  if (err instanceof z.ZodError) return reply.code(400).send({ error: 'validation', issues: err.issues.map((i) => ({ path: i.path, message: i.message })) });
  const e = err as { statusCode?: number; message?: string };
  const status = e.statusCode ?? 500;
  if (status >= 500) req.log.error(err);
  return reply.code(status).send({ error: status >= 500 ? 'internal' : (e.message ?? 'error') });
});

// Better Auth: translate Fastify request → Fetch Request.
app.route({
  method: ['GET', 'POST'],
  url: '/api/auth/*',
  config: { rateLimit: false }, // Better Auth has its own limiter with per-route rules
  async handler(req, reply) {
    const url = new URL(req.url, config.PUBLIC_URL);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) v.forEach((x) => headers.append(k, x));
      else headers.append(k, String(v));
    }
    // I5: always hand Better Auth a resolved client IP (Caddy sets it in prod; dev has no proxy).
    headers.set('x-real-ip', clientIp(req));
    const res = await auth.handler(
      new Request(url, {
        method: req.method,
        headers,
        body: req.method === 'POST' && req.body !== undefined ? JSON.stringify(req.body) : undefined,
      }),
    );
    reply.status(res.status);
    const cookies = res.headers.getSetCookie();
    res.headers.forEach((value, key) => {
      if (key !== 'set-cookie') reply.header(key, value);
    });
    if (cookies.length) reply.header('set-cookie', cookies);
    return reply.send(res.body ? Buffer.from(await res.arrayBuffer()) : null);
  },
});

app.get('/api/health', async () => {
  const llm = await llmHealth();
  const dbOk = db.prepare('SELECT 1').pluck().get() === 1;
  return { ok: dbOk, version: VERSION, db: dbOk, llm };
});

app.get('/api/config', async () => ({
  version: VERSION,
  googleEnabled: config.googleEnabled,
  vapidPublicKey: config.pushEnabled ? config.VAPID_PUBLIC_KEY : null,
  fcmEnabled,
}));

app.get('/api/schemes', async (req, reply) => {
  const user = await requireUser(req, reply);
  if (!user) return;
  return listSchemes().map((s) => ({ id: s.id, category: s.category, title: s.title, summary: s.summary, tactics: s.tactics, severity: s.severity }));
});

await app.register(meRoutes);
await app.register(adminRoutes);
await app.register(attackRoutes);
await app.register(lessonRoutes);
await app.register(pushRoutes);
await app.register(checkRoutes);
await app.register(familyRoutes);

const shutdown = async () => {
  await app.close();
  db.close();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

await app.listen({ host: config.HOST, port: config.PORT });
