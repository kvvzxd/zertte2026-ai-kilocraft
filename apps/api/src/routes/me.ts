import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { audit, db, nowIso } from '../db/index.js';
import { requireUser } from '../http.js';

const ProfilePatch = z
  .object({
    lang: z.enum(['ru', 'kk', 'en']),
    age_group: z.enum(['senior', 'adult', 'young']),
    quiet_start: z.number().int().min(0).max(23),
    quiet_end: z.number().int().min(0).max(23),
    max_attacks_per_day: z.number().int().min(0).max(6),
    large_text: z.boolean(),
  })
  .partial()
  .strict();

export function profileOf(userId: string) {
  db.prepare('INSERT OR IGNORE INTO profile (user_id) VALUES (?)').run(userId);
  db.prepare('INSERT OR IGNORE INTO streak (user_id) VALUES (?)').run(userId);
  const profile = db.prepare('SELECT * FROM profile WHERE user_id = ?').get(userId) as Record<string, unknown>;
  const streak = db.prepare('SELECT current, longest, last_day, freezes FROM streak WHERE user_id = ?').get(userId);
  const xp = db.prepare('SELECT COALESCE(SUM(amount),0) FROM xp_event WHERE user_id = ?').pluck().get(userId) as number;
  const shield = db
    .prepare("SELECT COUNT(*) FROM attack_event WHERE user_id = ? AND outcome = 'resisted'")
    .pluck()
    .get(userId) as number;
  return {
    profile: {
      ...profile,
      attacks_enabled: Boolean(profile.attacks_enabled),
      large_text: Boolean(profile.large_text),
    },
    streak,
    xp,
    shield,
  };
}

export async function meRoutes(app: FastifyInstance) {
  app.get('/api/me', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    return {
      user: { id: user.id, name: user.name, email: user.email, image: user.image, role: (user as { role?: string }).role ?? 'user' },
      ...profileOf(user.id),
    };
  });

  app.patch('/api/profile', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const patch = ProfilePatch.parse(req.body);
    const entries = Object.entries(patch).map(([k, v]) => [k, typeof v === 'boolean' ? Number(v) : v] as const);
    if (entries.length) {
      // Column names come from the zod whitelist above, never from the client.
      db.prepare(`UPDATE profile SET ${entries.map(([k]) => `${k} = @${k}`).join(', ')} WHERE user_id = @user_id`).run({
        ...Object.fromEntries(entries),
        user_id: user.id,
      });
    }
    return profileOf(user.id);
  });

  // E4: training attacks require explicit consent; pausing is one tap.
  app.post('/api/onboarding', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const body = z
      .object({ attacks: z.boolean(), age_group: z.enum(['senior', 'adult', 'young']).optional(), lang: z.enum(['ru', 'kk', 'en']).optional() })
      .strict()
      .parse(req.body);
    db.prepare(
      `UPDATE profile SET attacks_enabled = @a, attacks_consent_at = CASE WHEN @a = 1 THEN @now ELSE attacks_consent_at END,
         onboarded_at = COALESCE(onboarded_at, @now), age_group = COALESCE(@age, age_group), lang = COALESCE(@lang, lang)
       WHERE user_id = @id`,
    ).run({ a: Number(body.attacks), now: nowIso(), age: body.age_group ?? null, lang: body.lang ?? null, id: user.id });
    audit(user.id, body.attacks ? 'attacks.consent' : 'attacks.declined');
    return profileOf(user.id);
  });

  app.post('/api/attacks/pause', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { hours } = z.object({ hours: z.number().int().min(0).max(24 * 30) }).parse(req.body);
    const until = hours ? new Date(Date.now() + hours * 3600_000).toISOString() : null;
    db.prepare('UPDATE profile SET attacks_paused_until = ? WHERE user_id = ?').run(until, user.id);
    audit(user.id, 'attacks.pause', { hours });
    return profileOf(user.id);
  });
}
