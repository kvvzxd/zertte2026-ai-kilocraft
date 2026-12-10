import type { FastifyInstance } from 'fastify';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { audit, db } from '../db/index.js';
import { requireUser } from '../http.js';
import { config } from '../config.js';
import { createAttack } from '../attacks.js';
import { listLegit, listSchemes } from '../content.js';
import { localLegit, localScheme } from '../localize.js';
import { reqLang, type Lang } from '../i18n.js';

const code = () => randomBytes(6).toString('base64url').replace(/[-_]/g, 'x').slice(0, 8).toUpperCase();

function memberCard(userId: string, lang: Lang) {
  const u = db.prepare('SELECT id, name FROM user WHERE id=?').get(userId) as { id: string; name: string };
  const streak = db.prepare('SELECT current FROM streak WHERE user_id=?').pluck().get(userId) as number | undefined;
  const xp = db.prepare('SELECT COALESCE(SUM(amount),0) FROM xp_event WHERE user_id=?').pluck().get(userId) as number;
  const outcomes = db
    .prepare(
      `SELECT e.outcome, e.outcome_at, e.scheme_id FROM attack_event e WHERE e.user_id=? AND e.outcome IN ('fell','resisted','trusted','false_alarm') ORDER BY e.outcome_at DESC LIMIT 5`,
    )
    .all(userId) as { outcome: string; outcome_at: string; scheme_id: string }[];
  const shield = db.prepare("SELECT COUNT(*) FROM attack_event WHERE user_id=? AND outcome='resisted'").pluck().get(userId) as number;
  const titles = new Map([
    ...listSchemes().map((s) => [s.id, localScheme(s, lang).title] as const),
    ...listLegit().map((c) => [c.id, localLegit(c, lang).title] as const),
  ]);
  const p = db.prepare('SELECT attacks_enabled FROM profile WHERE user_id=?').pluck().get(userId) as number | undefined;
  const lessons = db.prepare('SELECT COUNT(*) FROM lesson_progress WHERE user_id=?').pluck().get(userId) as number;
  return {
    id: u.id,
    name: u.name,
    streak: streak ?? 0,
    xp,
    lessons,
    attacks_enabled: Boolean(p),
    shield,
    recent: outcomes.map((o) => ({ outcome: o.outcome, at: o.outcome_at, scheme: titles.get(o.scheme_id) ?? '' })),
  };
}

export async function familyRoutes(app: FastifyInstance) {
  app.get('/api/family', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const lang = reqLang(req, user.id);
    const links = db.prepare("SELECT id, member_id FROM family_link WHERE guardian_id=? AND status='active'").all(user.id) as { id: string; member_id: string }[];
    const invites = db.prepare("SELECT invite_code, created_at FROM family_link WHERE guardian_id=? AND status='pending' ORDER BY created_at DESC").all(user.id) as {
      invite_code: string;
      created_at: string;
    }[];
    const guardians = db
      .prepare("SELECT l.id, u.name FROM family_link l JOIN user u ON u.id=l.guardian_id WHERE l.member_id=? AND l.status='active'")
      .all(user.id) as { id: string; name: string }[];
    return {
      members: links.map((l) => ({ link_id: l.id, ...memberCard(l.member_id, lang) })),
      invites: invites.map((i) => ({ code: i.invite_code, url: `${config.PUBLIC_URL}/join/${i.invite_code}`, created_at: i.created_at })),
      guardians,
      templates: listSchemes().map((s) => ({ id: s.id, title: localScheme(s, lang).title })),
    };
  });

  app.post('/api/family/invite', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const pending = db.prepare("SELECT COUNT(*) FROM family_link WHERE guardian_id=? AND status='pending'").pluck().get(user.id) as number;
    if (pending >= 5) return reply.code(429).send({ error: 'too_many_invites' });
    const c = code();
    db.prepare('INSERT INTO family_link (id, guardian_id, invite_code) VALUES (?, ?, ?)').run(randomUUID(), user.id, c);
    audit(user.id, 'family.invite');
    return { code: c, url: `${config.PUBLIC_URL}/join/${c}` };
  });

  app.get('/api/family/invite/:code', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { code: c } = z.object({ code: z.string().max(16) }).parse(req.params);
    const row = db.prepare("SELECT u.name FROM family_link l JOIN user u ON u.id=l.guardian_id WHERE l.invite_code=? AND l.status='pending'").get(c.toUpperCase()) as
      | { name: string }
      | undefined;
    if (!row) return reply.code(404).send({ error: 'not_found' });
    return { guardian: row.name };
  });

  app.post('/api/family/join', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { code: c } = z.object({ code: z.string().max(16) }).parse(req.body);
    const link = db.prepare("SELECT id, guardian_id FROM family_link WHERE invite_code=? AND status='pending'").get(c.toUpperCase()) as
      | { id: string; guardian_id: string }
      | undefined;
    if (!link) return reply.code(404).send({ error: 'not_found' });
    if (link.guardian_id === user.id) return reply.code(400).send({ error: 'own_invite' });
    db.prepare("UPDATE family_link SET member_id=?, status='active', accepted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(user.id, link.id);
    audit(user.id, 'family.join', { link: link.id });
    return { ok: true };
  });

  // P12: templates only (approved baits of a scheme), member consented, once a day per member.
  app.post('/api/family/:linkId/attack', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { linkId } = z.object({ linkId: z.string() }).parse(req.params);
    const { scheme_id } = z.object({ scheme_id: z.string() }).parse(req.body);
    const link = db.prepare("SELECT member_id FROM family_link WHERE id=? AND guardian_id=? AND status='active'").get(linkId, user.id) as { member_id: string } | undefined;
    if (!link) return reply.code(404).send({ error: 'not_found' });
    const p = db.prepare('SELECT attacks_enabled, attacks_paused_until FROM profile WHERE user_id=?').get(link.member_id) as { attacks_enabled: number; attacks_paused_until: string | null };
    if (!p?.attacks_enabled || (p.attacks_paused_until && new Date(p.attacks_paused_until) > new Date())) return reply.code(409).send({ error: 'member_not_accepting' });
    const recent = db
      .prepare("SELECT COUNT(*) FROM attack_event WHERE user_id=? AND origin='family' AND sent_at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day')")
      .pluck()
      .get(link.member_id) as number;
    if (recent >= 1) return reply.code(429).send({ error: 'daily_limit' });
    const r = await createAttack(link.member_id, { origin: 'family', assignedBy: user.id, schemeId: scheme_id });
    if (!r) return reply.code(409).send({ error: 'no_variant' });
    audit(user.id, 'family.attack', { member: link.member_id, scheme_id });
    return { ok: true, pushed: r.pushed };
  });

  app.delete('/api/family/:linkId', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { linkId } = z.object({ linkId: z.string() }).parse(req.params);
    const res = db.prepare("UPDATE family_link SET status='revoked' WHERE id=? AND (guardian_id=? OR member_id=?)").run(linkId, user.id, user.id);
    if (!res.changes) return reply.code(404).send({ error: 'not_found' });
    audit(user.id, 'family.revoke', { link: linkId });
    return { ok: true };
  });

  app.delete('/api/family/invite/:code', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { code: c } = z.object({ code: z.string().max(16) }).parse(req.params);
    db.prepare("DELETE FROM family_link WHERE invite_code=? AND guardian_id=? AND status='pending'").run(c, user.id);
    return { ok: true };
  });
}
