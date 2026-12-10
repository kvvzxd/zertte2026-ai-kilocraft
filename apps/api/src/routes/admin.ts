import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { audit, db, nowIso } from '../db/index.js';
import { requireAdmin } from '../http.js';
import { enqueue, generationPaused, setFlag } from '../jobs.js';
import { createAttack } from '../attacks.js';
import { warmUp } from '../llm.js';
import { VOICE_CAST, synth, ttsEnabled, voiceFor } from '../tts.js';
import { makeSlots, sceneFor } from '../scenes.js';
import { localScheme } from '../localize.js';
import { embed } from '../gen/embed.js';
import { listLegit, listSchemes } from '../content.js';
import { config } from '../config.js';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export async function adminRoutes(app: FastifyInstance) {
  app.get('/api/admin/variants', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const q = z
      .object({ status: z.enum(['draft', 'approved', 'rejected', 'retired']).default('draft'), scheme_id: z.string().optional() })
      .parse(req.query);
    const rows = db
      .prepare(
        `SELECT id, scheme_id, lang, kind, title, body, red_flags_json, source, model, status, reject_reason, checks_json, created_at
         FROM attack_variant WHERE status = @status AND (@scheme IS NULL OR scheme_id = @scheme) ORDER BY created_at DESC LIMIT 300`,
      )
      .all({ status: q.status, scheme: q.scheme_id ?? null }) as Record<string, string>[];
    return rows.map(({ red_flags_json, checks_json, ...r }) => ({ ...r, red_flags: JSON.parse(red_flags_json ?? '[]'), checks: checks_json ? JSON.parse(checks_json) : null }));
  });

  // C14: approved variants are immutable; review only changes status.
  app.post('/api/admin/variants/:id/review', async (req, reply) => {
    const admin = await requireAdmin(req, reply);
    if (!admin) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const body = z.object({ action: z.enum(['approve', 'reject', 'retire']), reason: z.string().max(200).optional() }).parse(req.body);
    const status = body.action === 'approve' ? 'approved' : body.action === 'reject' ? 'rejected' : 'retired';
    const allowedFrom = body.action === 'retire' ? "('approved')" : "('draft')";
    const res = db
      .prepare(`UPDATE attack_variant SET status=?, reject_reason=?, reviewed_by=?, reviewed_at=? WHERE id=? AND status IN ${allowedFrom}`)
      .run(status, body.reason ?? null, admin.id, nowIso(), id);
    if (!res.changes) return reply.code(409).send({ error: 'invalid_state' });
    audit(admin.id, `variant.${body.action}`, { id });
    return { ok: true };
  });

  app.post('/api/admin/generate', async (req, reply) => {
    const admin = await requireAdmin(req, reply);
    if (!admin) return;
    const body = z
      .object({ scheme_ids: z.array(z.string()).optional(), kind: z.enum(['bait', 'full']).default('bait'), per_scheme: z.number().int().min(1).max(10).default(4) })
      .parse(req.body ?? {});
    const jobId = enqueue('generate', body);
    audit(admin.id, 'generate.enqueue', { jobId, ...body });
    return { job_id: jobId };
  });

  app.get('/api/admin/jobs', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const rows = db.prepare('SELECT id, kind, status, attempts, payload_json, result_json, error, created_at, started_at, finished_at FROM job ORDER BY id DESC LIMIT 30').all() as Record<string, string>[];
    return {
      generation_paused: generationPaused(),
      jobs: rows.map(({ payload_json, result_json, ...r }) => ({ ...r, payload: JSON.parse(payload_json ?? '{}'), result: result_json ? JSON.parse(result_json) : null })),
    };
  });

  app.post('/api/admin/generation', async (req, reply) => {
    const admin = await requireAdmin(req, reply);
    if (!admin) return;
    const { paused } = z.object({ paused: z.boolean() }).parse(req.body);
    setFlag('generation_paused', paused ? '1' : '0');
    audit(admin.id, paused ? 'generation.pause' : 'generation.resume');
    return { generation_paused: paused };
  });

  app.get('/api/admin/stats', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const variants = db.prepare('SELECT source, status, COUNT(*) n FROM attack_variant GROUP BY source, status').all();
    const users = db.prepare('SELECT COUNT(*) FROM user').pluck().get();
    const attacks = db.prepare('SELECT kind, outcome, COUNT(*) n FROM attack_event GROUP BY kind, outcome').all();
    // P1: how well people tell the two kinds apart. Hit rate on scams, false alarms on genuine messages.
    const n = (kind: string, outcome: string) =>
      (attacks as { kind: string; outcome: string; n: number }[]).find((a) => a.kind === kind && a.outcome === outcome)?.n ?? 0;
    const scams = n('scam', 'fell') + n('scam', 'resisted');
    const genuine = n('legit', 'trusted') + n('legit', 'false_alarm');
    const discrimination = {
      scams,
      genuine,
      hit_rate: scams ? n('scam', 'resisted') / scams : null,
      false_alarm_rate: genuine ? n('legit', 'false_alarm') / genuine : null,
    };
    const checks = db.prepare('SELECT COUNT(*) n, CAST(AVG(latency_ms) AS INTEGER) avg_ms, SUM(llm_used) llm FROM check_log').get();
    const rag = db.prepare('SELECT kind, COUNT(*) n FROM rag_doc GROUP BY kind').all();
    const evalPath = join(config.CONTENT_DIR, 'eval-results.json');
    const evaluation = existsSync(evalPath) ? JSON.parse(readFileSync(evalPath, 'utf8')) : null;
    return { users, variants, attacks, discrimination, checks, rag, evaluation, generation_paused: generationPaused() };
  });

  // ---------- demo console (D1): the random scheduler will not fire on stage ----------

  app.get('/api/admin/users', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    return db
      .prepare(
        `SELECT u.id, u.name, u.email, u.role, p.attacks_enabled, p.age_group,
           (SELECT COUNT(*) FROM device d WHERE d.user_id=u.id) devices,
           (SELECT current FROM streak s WHERE s.user_id=u.id) streak
         FROM user u LEFT JOIN profile p ON p.user_id=u.id ORDER BY u.createdAt DESC LIMIT 100`,
      )
      .all();
  });

  app.post('/api/admin/attack', async (req, reply) => {
    const admin = await requireAdmin(req, reply);
    if (!admin) return;
    const body = z.object({ user_id: z.string(), scheme_id: z.string().optional(), push: z.boolean().default(true) }).parse(req.body);
    const consent = db.prepare('SELECT attacks_enabled FROM profile WHERE user_id=?').pluck().get(body.user_id) as number | undefined;
    if (!consent) return reply.code(409).send({ error: 'user_has_not_consented' }); // E4 holds even for the demo
    const r = await createAttack(body.user_id, { origin: 'demo', assignedBy: admin.id, schemeId: body.scheme_id, push: body.push });
    if (!r) return reply.code(409).send({ error: 'no_approved_variant' });
    audit(admin.id, 'demo.attack', { user: body.user_id, scheme: r.attack.scheme_id });
    return { attack_id: r.attack.id, scheme_id: r.attack.scheme_id, pushed: r.pushed };
  });

  app.post('/api/admin/reset', async (req, reply) => {
    const admin = await requireAdmin(req, reply);
    if (!admin) return;
    const { user_id } = z.object({ user_id: z.string() }).parse(req.body);
    db.transaction(() => {
      for (const t of ['attack_event', 'xp_event', 'lesson_progress', 'skill']) db.prepare(`DELETE FROM ${t} WHERE user_id=?`).run(user_id);
      db.prepare('UPDATE streak SET current=0, longest=0, last_day=NULL, freezes=1 WHERE user_id=?').run(user_id);
    })();
    audit(admin.id, 'demo.reset', { user: user_id });
    return { ok: true };
  });

  // Voice casting check: hear every caller before the demo (first line of each call scene).
  app.get('/api/admin/voices', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    return listSchemes()
      .filter((s) => s.scene.type === 'call')
      .map((s) => ({ scheme_id: s.id, title: s.title.ru, sender: s.scene.sender, voice: VOICE_CAST[s.id] ?? null, enabled: ttsEnabled() }));
  });

  app.get('/api/admin/voices/:schemeId', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const { schemeId } = z.object({ schemeId: z.string() }).parse(req.params);
    const s = listSchemes().find((x) => x.id === schemeId && x.scene.type === 'call');
    if (!s || !ttsEnabled()) return reply.code(404).send({ error: 'not_found' });
    const line = sceneFor(localScheme(s, 'ru'), makeSlots(`preview:${s.id}`)).lines[0]!;
    try {
      const mp3 = await synth(line, voiceFor(s.id), true);
      return reply.header('Content-Type', 'audio/mpeg').header('Cache-Control', 'private, max-age=3600').send(mp3);
    } catch (e) {
      return reply.code(502).send({ error: (e as Error).message.slice(0, 120) });
    }
  });

  // D3: warm both models ~10 minutes before going on stage.
  app.post('/api/admin/warmup', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const t0 = Date.now();
    await warmUp();
    await embed('прогрев');
    return { ms: Date.now() - t0 };
  });

  app.post('/api/admin/reindex', async (req, reply) => {
    const admin = await requireAdmin(req, reply);
    if (!admin) return;
    return { job_id: enqueue('index', { force: true }) };
  });

  app.get('/api/admin/schemes', async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return;
    const counts = new Map(
      (db.prepare("SELECT scheme_id, COUNT(*) n FROM attack_variant WHERE status='approved' GROUP BY scheme_id").all() as { scheme_id: string; n: number }[]).map((r) => [r.scheme_id, r.n]),
    );
    return [
      ...listSchemes().map((s) => ({ id: s.id, kind: 'scam', title: s.title.ru, scene: s.scene.type, approved: counts.get(s.id) ?? 0 })),
      ...listLegit().map((c) => ({ id: c.id, kind: 'legit', title: c.title.ru, scene: c.scene.type, approved: counts.get(c.id) ?? 0 })),
    ];
  });
}
