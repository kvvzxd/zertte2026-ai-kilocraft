import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/index.js';
import { isPriorityUser, requireUser, userOrIpKey } from '../http.js';
import { check } from '../checker.js';
import { reqLang } from '../i18n.js';
import { recordActivity, XP } from '../activity.js';

export async function checkRoutes(app: FastifyInstance) {
  // X1: LLM endpoint — strict per-user rate limit; the GPU itself is guarded by the queue in llmGate.ts.
  app.post('/api/check', { config: { rateLimit: { max: 10, timeWindow: '1 minute', keyGenerator: userOrIpKey } } }, async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { text } = z.object({ text: z.string().trim().min(5).max(2000) }).parse(req.body);
    const t0 = Date.now();
    const result = await check(text, 'full', reqLang(req, user.id), { priority: isPriorityUser(user) });
    const ms = Date.now() - t0;
    // X4: we log the verdict, never the message itself.
    db.prepare('INSERT INTO check_log (user_id, risk, scheme_id, llm_used, latency_ms) VALUES (?, ?, ?, ?, ?)').run(user.id, result.risk, result.scheme?.id ?? null, result.layers.llm ? 1 : 0, ms);
    recordActivity(user.id, 'check', XP.check);
    return { ...result, latency_ms: ms };
  });
}
