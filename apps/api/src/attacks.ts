// Attack lifecycle: plan → create (+push) → open → resolve (fell/resisted) → reveal + quiz.
import { randomUUID } from 'node:crypto';
import { db } from './db/index.js';
import { getLegit, getScheme, listLegit, listSchemes, type SchemeCard } from './content.js';
import { config } from './config.js';
import { legitShare, pickKind, type History, type Kind, type Outcome } from './outcomes.js';
import { recordActivity, XP } from './activity.js';
import { notify } from './push.js';
import { makeSlots, type Slots } from './scenes.js';
import { fill, PUSH, userLang } from './i18n.js';
import { localScheme } from './localize.js';

export type AttackRow = {
  id: string;
  user_id: string;
  variant_id: string;
  scheme_id: string;
  origin: string;
  kind: Kind;
  assigned_by: string | null;
  sent_at: string;
  opened_at: string | null;
  outcome: 'pending' | Outcome | 'expired';
  outcome_reason: string | null;
  outcome_at: string | null;
  turns: number;
  quiz_score: number | null;
  xp_awarded: number;
  slots_json: string | null;
};

export function getAttack(id: string, userId: string): AttackRow | null {
  return (db.prepare('SELECT * FROM attack_event WHERE id=? AND user_id=?').get(id, userId) as AttackRow | undefined) ?? null;
}

export const slotsOf = (a: AttackRow): Slots => (a.slots_json ? JSON.parse(a.slots_json) : makeSlots(a.id));

// ---------- planner: Half-Life Regression over tactics ----------

const AUDIENCE: Record<string, string> = { senior: 'elderly', adult: 'adult', young: 'student' };

/** p(recall) = 2^(-Δt / h). Unseen tactics have p = 0 and therefore come first. */
function recall(userId: string, tactic: string, now = Date.now()): number {
  const row = db.prepare('SELECT half_life_h, last_seen_at FROM skill WHERE user_id=? AND tactic=?').get(userId, tactic) as
    | { half_life_h: number; last_seen_at: string | null }
    | undefined;
  if (!row?.last_seen_at) return 0;
  const dtH = (now - Date.parse(row.last_seen_at)) / 3_600_000;
  return Math.pow(2, -dtH / row.half_life_h);
}

export function planScheme(userId: string): SchemeCard | null {
  const age = db.prepare('SELECT age_group FROM profile WHERE user_id=?').pluck().get(userId) as string | null;
  const recent = new Set(
    db.prepare("SELECT scheme_id FROM attack_event WHERE user_id=? AND sent_at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-3 days')").pluck().all(userId) as string[],
  );
  const variantsIn = (lang: string) => new Set(db.prepare("SELECT DISTINCT scheme_id FROM attack_variant WHERE status='approved' AND lang=?").pluck().all(lang) as string[]);
  // Schemes with a bait in the user's language come first; Russian-only ones are the fallback.
  const own = variantsIn(userLang(userId));
  const hasVariant = own.size ? own : variantsIn('ru');
  const pool = listSchemes().filter((s) => hasVariant.has(s.id) && (!age || (s.audience as string[]).includes(AUDIENCE[age] ?? 'adult')));
  const fresh = pool.filter((s) => !recent.has(s.id));
  const candidates = fresh.length ? fresh : pool;
  if (!candidates.length) return null;
  // Lowest mean recall wins; small jitter keeps it from being predictable.
  const scored = candidates.map((s) => ({ s, score: s.tactics.reduce((a, t) => a + recall(userId, t), 0) / s.tactics.length + Math.random() * 0.15 }));
  scored.sort((a, b) => a.score - b.score);
  return scored[0]!.s;
}

// ---------- planner: scam or genuine (P1) ----------

const AGE_AUDIENCE = (userId: string) => {
  const age = db.prepare('SELECT age_group FROM profile WHERE user_id=?').pluck().get(userId) as string | null;
  return age ? (AUDIENCE[age] ?? 'adult') : null;
};

/** Over the last 20 decided messages: how often this person fell, and how often they flagged a real one. */
export function historyOf(userId: string): History {
  const rows = db
    .prepare(
      `SELECT outcome, COUNT(*) n FROM (SELECT outcome FROM attack_event WHERE user_id=? AND outcome IN ('fell','resisted','trusted','false_alarm')
       ORDER BY outcome_at DESC LIMIT 20) GROUP BY outcome`,
    )
    .all(userId) as { outcome: keyof History; n: number }[];
  const h: History = { fell: 0, resisted: 0, trusted: 0, false_alarm: 0 };
  for (const r of rows) h[r.outcome] = r.n;
  return h;
}

export function planKind(userId: string): Kind {
  const recent = db.prepare('SELECT kind FROM attack_event WHERE user_id=? ORDER BY sent_at DESC LIMIT 3').pluck().all(userId) as Kind[];
  return pickKind(recent, legitShare(config.LEGIT_SHARE, historyOf(userId)));
}

/** A genuine message this person has seen least, in their language if there is one. */
export function planLegit(userId: string): string | null {
  const audience = AGE_AUDIENCE(userId);
  const lang = userLang(userId);
  const withBait = (l: string) => new Set(db.prepare("SELECT DISTINCT scheme_id FROM attack_variant WHERE status='approved' AND lang=?").pluck().all(l) as string[]);
  const own = withBait(lang);
  const ru = withBait('ru');
  const pool = listLegit().filter((c) => (own.has(c.id) || ru.has(c.id)) && (!audience || (c.audience as string[]).includes(audience)));
  if (!pool.length) return null;
  const shown = db.prepare('SELECT COUNT(*) FROM attack_event WHERE user_id=? AND scheme_id=?').pluck();
  const scored = pool.map((c) => ({ id: c.id, score: (shown.get(userId, c.id) as number) + (own.has(c.id) ? 0 : 0.5) + Math.random() * 0.4 }));
  scored.sort((a, b) => a.score - b.score);
  return scored[0]!.id;
}

function updateSkills(userId: string, s: SchemeCard, right: boolean) {
  const now = new Date().toISOString();
  for (const t of s.tactics) {
    db.prepare('INSERT OR IGNORE INTO skill (user_id, tactic) VALUES (?, ?)').run(userId, t);
    db.prepare(
      right
        ? 'UPDATE skill SET half_life_h=MIN(half_life_h*2, 720), n_right=n_right+1, last_seen_at=? WHERE user_id=? AND tactic=?'
        : 'UPDATE skill SET half_life_h=MAX(half_life_h/2, 12), n_wrong=n_wrong+1, last_seen_at=? WHERE user_id=? AND tactic=?',
    ).run(now, userId, t);
  }
}

// ---------- create ----------

/**
 * One training message: a scam, or a genuine message that looks just the same (P1). `schemeId` may name either
 * kind (demo console, family templates); without it the planner picks the kind, then the card.
 */
export async function createAttack(
  userId: string,
  opts: { origin: 'scheduler' | 'demo' | 'family'; assignedBy?: string; schemeId?: string; kind?: Kind; push?: boolean },
): Promise<{ attack: AttackRow; pushed: number } | null> {
  let kind: Kind;
  let cardId: string | null;
  if (opts.schemeId) {
    kind = getLegit(opts.schemeId) ? 'legit' : 'scam';
    cardId = kind === 'legit' || getScheme(opts.schemeId) ? opts.schemeId : null;
  } else {
    kind = opts.kind ?? planKind(userId);
    cardId = kind === 'legit' ? planLegit(userId) : (planScheme(userId)?.id ?? null);
    // No genuine card fits this person yet: a scam rather than nothing.
    if (!cardId && kind === 'legit' && !opts.kind) {
      kind = 'scam';
      cardId = planScheme(userId)?.id ?? null;
    }
  }
  if (!cardId) return null;
  // Prefer a bait this user has not seen yet; human or approved LLM variants only (C15).
  const variant = db
    .prepare(
      `SELECT v.id, v.title, v.body FROM attack_variant v
       WHERE v.scheme_id=? AND v.status='approved' AND v.kind='bait' AND v.lang IN (?, 'ru')
       ORDER BY v.lang = ? DESC, (SELECT COUNT(*) FROM attack_event e WHERE e.variant_id=v.id AND e.user_id=?), random() LIMIT 1`,
    )
    .get(cardId, userLang(userId), userLang(userId), userId) as { id: string; title: string; body: string } | undefined;
  if (!variant) return null;
  const id = randomUUID();
  db.prepare(
    `INSERT INTO attack_event (id, user_id, variant_id, scheme_id, kind, origin, assigned_by, slots_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, variant.id, cardId, kind, opts.origin, opts.assignedBy ?? null, JSON.stringify(makeSlots(id)));
  let pushed = 0;
  if (opts.push !== false) {
    pushed = await notify(userId, { title: variant.title, body: variant.body, url: `/a/${id}`, tag: `a-${id}` });
    if (pushed) db.prepare('UPDATE attack_event SET pushed=1 WHERE id=?').run(id);
  }
  return { attack: db.prepare('SELECT * FROM attack_event WHERE id=?').get(id) as AttackRow, pushed };
}

// ---------- resolve ----------

/** XP never punishes (C12): a mistake still earns a little, for sitting through the review. */
export function xpFor(outcome: Outcome, reason: string): number {
  if (outcome === 'resisted') return XP.resisted;
  if (outcome === 'trusted') return reason === 'verified' ? XP.verified : XP.trusted;
  return outcome === 'false_alarm' ? XP.false_alarm : XP.fell;
}

export async function resolveAttack(a: AttackRow, outcome: Outcome, reason: string) {
  // Genuine cards are not schemes: no tactic skill to update and no guardian to alarm.
  const s = a.kind === 'scam' ? getScheme(a.scheme_id) : null;
  const xp = xpFor(outcome, reason);
  const res = db
    .prepare(
      `UPDATE attack_event SET outcome=?, outcome_reason=?, outcome_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'), xp_awarded=?,
         opened_at=COALESCE(opened_at, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
       WHERE id=? AND outcome IN ('pending','expired')`,
    )
    .run(outcome, reason, xp, a.id);
  if (!res.changes) return false;
  db.prepare('DELETE FROM attack_chat WHERE event_id=?').run(a.id); // X4
  recordActivity(a.user_id, outcome, xp, a.id);
  if (s) updateSkills(a.user_id, s, outcome === 'resisted');
  // Only real compliance worries the family; "I thought it was a normal message" is a lesson, not news.
  if (s && outcome === 'fell' && reason !== 'believed') await notifyGuardians(a.user_id, s);
  return true;
}

/** Module 6: tell family guardians when a member fell, so they can talk. */
async function notifyGuardians(memberId: string, s: SchemeCard | null) {
  const name = db.prepare('SELECT name FROM user WHERE id=?').pluck().get(memberId) as string | undefined;
  const guardians = db.prepare("SELECT guardian_id FROM family_link WHERE member_id=? AND status='active'").pluck().all(memberId) as string[];
  for (const g of guardians) {
    const lang = userLang(g);
    await notify(g, {
      title: fill(PUSH.familyTitle[lang], { name: name?.split(' ')[0] || PUSH.relative[lang] }),
      body: s ? fill(PUSH.familyBody[lang], { scheme: localScheme(s, lang).title }) : PUSH.familyBodyNoScheme[lang],
      url: '/family',
      tag: `fam-${memberId}`,
    });
  }
}

/** P6: unopened attacks become "expired" after 12 h; the user is asked whether they recognised it. */
export function expireOld() {
  const expired = db
    .prepare("UPDATE attack_event SET outcome='expired', outcome_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE outcome='pending' AND opened_at IS NULL AND sent_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-12 hours')")
    .run().changes;
  // P8: the inbox must not pile up. After 3 days a missed message, or one opened and left undecided,
  // quietly leaves the inbox; nothing is scored.
  db.prepare(
    `UPDATE attack_event SET outcome='expired', outcome_reason='not_seen', outcome_at=COALESCE(outcome_at, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
     WHERE (outcome='pending' OR (outcome='expired' AND outcome_reason IS NULL)) AND sent_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-3 days')`,
  ).run();
  return expired;
}
