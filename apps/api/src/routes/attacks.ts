import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/index.js';
import { isPriorityUser, requireUser, userOrIpKey } from '../http.js';
import { getLegit, getScheme } from '../content.js';
import { getAttack, resolveAttack, slotsOf, type AttackRow } from '../attacks.js';
import { recordActivity, XP } from '../activity.js';
import { fillSlots, gradeQuiz, highlights, legitReview, legitSceneFor, lessonView, publicQuiz, quizFor, reasonText, sceneFor } from '../scenes.js';
import { localLegit, localScheme } from '../localize.js';
import { isLang, reqLang, type Lang } from '../i18n.js';
import { detectSecret, judgeUserMessage, scammerReply } from '../scammer.js';
import { ACTIONS, isDoubt, outcomeOf } from '../outcomes.js';
import { prefetch, synth, ttsEnabled, voiceFor } from '../tts.js';

const REFUSE_LIMIT = 2;
const TURN_LIMIT = 8; // S4

function chatHistory(eventId: string) {
  return db.prepare('SELECT role, content FROM attack_chat WHERE event_id=? ORDER BY id').all(eventId) as { role: 'scammer' | 'user'; content: string }[];
}

/** The scene stays in the language the attack was sent in (its bait's language). */
function sceneLangOf(a: AttackRow): Lang {
  const l = db.prepare('SELECT lang FROM attack_variant WHERE id=?').pluck().get(a.variant_id);
  return isLang(l) ? l : 'ru';
}

/**
 * The user switched the UI language after an attack was sent: an unresolved attack the user has not
 * answered yet moves to a bait of the same scheme in the new language, so the home screen never mixes
 * languages. If it was only opened, the scripted opening is dropped and replayed in the new language on
 * the next open. Once the user has written anything, the attack keeps its language — the chat is under way.
 */
function relocalizeUnanswered(userId: string, lang: Lang) {
  const stale = db
    .prepare(
      `SELECT e.id, e.scheme_id FROM attack_event e JOIN attack_variant v ON v.id=e.variant_id
       WHERE e.user_id=? AND e.outcome IN ('pending','expired') AND e.outcome_reason IS NULL AND v.lang<>?
         AND NOT EXISTS (SELECT 1 FROM attack_chat c WHERE c.event_id=e.id AND c.role='user')`,
    )
    .all(userId, lang) as { id: string; scheme_id: string }[];
  if (!stale.length) return;
  const pick = db.prepare(
    `SELECT v.id FROM attack_variant v WHERE v.scheme_id=? AND v.status='approved' AND v.kind='bait' AND v.lang=?
     ORDER BY (SELECT COUNT(*) FROM attack_event x WHERE x.variant_id=v.id AND x.user_id=?), random() LIMIT 1`,
  );
  const swap = db.transaction((eventId: string, variantId: string) => {
    db.prepare("DELETE FROM attack_chat WHERE event_id=? AND role='scammer'").run(eventId);
    db.prepare('UPDATE attack_event SET variant_id=?, opened_at=NULL WHERE id=?').run(variantId, eventId);
  });
  for (const e of stale) {
    const v = pick.pluck().get(e.scheme_id, lang, userId) as string | undefined;
    if (v) swap(e.id, v);
  }
}

/** The scene of either kind, in the language the message was sent in. Genuine calls use their twin's voice. */
function sceneOf(a: AttackRow) {
  const lang = sceneLangOf(a);
  if (a.kind === 'legit') {
    const c = getLegit(a.scheme_id);
    return c ? { scene: legitSceneFor(localLegit(c, lang), slotsOf(a)), voice: voiceFor(c.twin), lang } : null;
  }
  const s = getScheme(a.scheme_id);
  return s ? { scene: sceneFor(localScheme(s, lang), slotsOf(a)), voice: voiceFor(s.id), lang } : null;
}

/** Still waiting for a decision: new, or never opened in time (a missed message can still be opened later). */
const playable = (a: AttackRow) => a.outcome === 'pending' || (a.outcome === 'expired' && !a.outcome_reason);

function variantOf(a: AttackRow) {
  return db.prepare('SELECT title, body FROM attack_variant WHERE id=?').get(a.variant_id) as { title: string; body: string };
}

export async function attackRoutes(app: FastifyInstance) {
  // Home "inbox": unopened messages of both kinds look the same; missed ones can still be opened (P6).
  // Missed messages never stack up: one card with the latest of them and how many there are.
  app.get('/api/attacks/inbox', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    relocalizeUnanswered(user.id, reqLang(req, user.id));
    type Row = { id: string; sent_at: string; title: string; body: string };
    const base = `SELECT e.id, e.sent_at, v.title, v.body FROM attack_event e JOIN attack_variant v ON v.id=e.variant_id WHERE e.user_id=?`;
    const fresh = db.prepare(`${base} AND e.outcome='pending' ORDER BY e.sent_at DESC LIMIT 3`).all(user.id) as Row[];
    const missed = db.prepare(`${base} AND e.outcome='expired' AND e.outcome_reason IS NULL ORDER BY e.sent_at DESC`).all(user.id) as Row[];
    return [
      ...fresh.map((r) => ({ ...r, state: 'new' as const })),
      ...(missed.length ? [{ ...missed[0]!, state: 'missed' as const, count: missed.length }] : []),
    ];
  });

  // "Not needed" on the missed card: every missed message leaves the inbox, nothing is scored.
  app.post('/api/attacks/dismiss-missed', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const n = db.prepare("UPDATE attack_event SET outcome_reason='not_seen' WHERE user_id=? AND outcome='expired' AND outcome_reason IS NULL").run(user.id).changes;
    return { dismissed: n };
  });

  app.get('/api/attacks/:id/scene', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const a = getAttack(id, user.id);
    if (!a) return reply.code(404).send({ error: 'not_found' });
    if (!playable(a)) return { status: 'resolved' };
    const sc = sceneOf(a);
    if (!sc) return reply.code(410).send({ error: 'scheme_gone' });
    const scene = sc.scene;
    if (!a.opened_at) {
      db.prepare("UPDATE attack_event SET opened_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(a.id);
      if (scene.type === 'chat' || scene.type === 'sms') {
        const ins = db.prepare("INSERT INTO attack_chat (event_id, role, content, source) VALUES (?, 'scammer', ?, 'script')");
        for (const l of scene.lines) ins.run(a.id, l);
      }
    }
    // Start voicing the call while the phone is still "ringing" (~7 s per line on first synthesis).
    if (scene.type === 'call') prefetch(scene.lines, sc.voice, sc.lang);
    return { status: 'pending', scene, chat: scene.type === 'chat' || scene.type === 'sms' ? chatHistory(a.id) : [], preview: variantOf(a), voice: scene.type === 'call' && ttsEnabled() };
  });

  // Audio for one line of the user's OWN call scene — not a general TTS proxy (X1).
  app.get('/api/attacks/:id/voice/:n', { config: { rateLimit: { max: 30, timeWindow: '1 minute', keyGenerator: userOrIpKey } } }, async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id, n } = z.object({ id: z.string(), n: z.coerce.number().int().min(0).max(10) }).parse(req.params);
    const a = getAttack(id, user.id);
    if (!a || !ttsEnabled()) return reply.code(404).send({ error: 'not_found' });
    const sc = sceneOf(a);
    const line = sc && sc.scene.type === 'call' ? sc.scene.lines[n] : undefined;
    if (!sc || !line) return reply.code(404).send({ error: 'not_found' });
    try {
      const mp3 = await synth(line, sc.voice, n === 0, sc.lang);
      return reply.header('Content-Type', 'audio/mpeg').header('Cache-Control', 'private, max-age=86400').send(mp3);
    } catch (e) {
      req.log.warn(`tts failed: ${(e as Error).message}`);
      return reply.code(502).send({ error: 'tts_unavailable' }); // client falls back to browser speech
    }
  });

  app.post('/api/attacks/:id/action', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const { action, verdict } = z.object({ action: z.enum(ACTIONS), verdict: z.enum(['scam', 'legit']).optional() }).parse(req.body);
    const a = getAttack(id, user.id);
    if (!a) return reply.code(404).send({ error: 'not_found' });
    if (!playable(a)) return { outcome: a.outcome };
    const r = outcomeOf(a.kind, action, verdict);
    await resolveAttack(a, r.outcome, r.reason);
    return { outcome: r.outcome };
  });

  // Ambush chat turn. The client already blocks secrets (S1); the server checks again and never stores them.
  app.post('/api/attacks/:id/reply', { config: { rateLimit: { max: 20, timeWindow: '1 minute', keyGenerator: userOrIpKey } } }, async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const { text } = z.object({ text: z.string().trim().min(1).max(400) }).parse(req.body);
    const a = getAttack(id, user.id);
    if (!a) return reply.code(404).send({ error: 'not_found' });
    if (!playable(a)) return { outcome: a.outcome };

    // A genuine sender answers once, kindly, and the conversation is over: replying was the right thing to do.
    if (a.kind === 'legit') {
      const c = getLegit(a.scheme_id);
      if (!c) return reply.code(410).send({ error: 'scheme_gone' });
      if (detectSecret(text)) {
        await resolveAttack(a, 'fell', 'shared_secret');
        return { outcome: 'fell' };
      }
      const l = localLegit(c, sceneLangOf(a));
      const doubt = isDoubt(text);
      await resolveAttack(a, 'trusted', doubt ? 'verified' : 'replied');
      const line = doubt ? l.scene.reply_doubt : l.scene.reply;
      return { outcome: 'trusted', reply: line ? fillSlots(line, slotsOf(a), l.lang) : undefined };
    }

    const s = getScheme(a.scheme_id);
    if (!s) return reply.code(410).send({ error: 'scheme_gone' });
    if (detectSecret(text)) {
      await resolveAttack(a, 'fell', 'shared_secret');
      return { outcome: 'fell' };
    }
    const verdict = judgeUserMessage(s, text);
    if (verdict.fell) {
      await resolveAttack(a, 'fell', verdict.fell);
      return { outcome: 'fell' };
    }
    db.prepare("INSERT INTO attack_chat (event_id, role, content, source) VALUES (?, 'user', ?, 'user')").run(a.id, text);
    const turns = a.turns + 1;
    db.prepare('UPDATE attack_event SET turns=? WHERE id=?').run(turns, a.id);
    const history = chatHistory(a.id);
    const refusals = history.filter((m) => m.role === 'user' && judgeUserMessage(s, m.content).refused).length;
    if (refusals >= REFUSE_LIMIT || turns >= TURN_LIMIT) {
      await resolveAttack(a, 'resisted', 'endured');
      return { outcome: 'resisted' };
    }
    const scene = sceneFor(localScheme(s, sceneLangOf(a)), slotsOf(a));
    const priority = a.origin === 'demo' || isPriorityUser(user);
    const r = await scammerReply(localScheme(s, sceneLangOf(a)), { sender: scene.sender, amount: slotsOf(a).amount, history, refusals, priority });
    db.prepare("INSERT INTO attack_chat (event_id, role, content, source) VALUES (?, 'scammer', ?, ?)").run(a.id, r.text, r.source);
    return { outcome: null, reply: r.text };
  });

  // A missed message the user does not want to open: it leaves the inbox, nothing is scored.
  // This used to ask "did you recognise the attack?". With genuine messages in the mix a guess from the
  // notification alone means nothing, so a missed message is opened and decided like any other, or dismissed.
  app.post('/api/attacks/:id/dismiss', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const a = getAttack(id, user.id);
    if (!a || a.outcome !== 'expired' || a.outcome_reason) return reply.code(409).send({ error: 'invalid_state' });
    db.prepare("UPDATE attack_event SET outcome_reason='not_seen' WHERE id=?").run(a.id);
    return { ok: true };
  });

  app.get('/api/attacks/:id/result', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const a = getAttack(id, user.id);
    if (!a) return reply.code(404).send({ error: 'not_found' });
    if (playable(a)) return reply.code(409).send({ error: 'not_resolved' });
    const lang = reqLang(req, user.id);
    const preview = variantOf(a);

    if (a.kind === 'legit') {
      const c = getLegit(a.scheme_id);
      if (!c) return reply.code(410).send({ error: 'scheme_gone' });
      const sceneL = localLegit(c, sceneLangOf(a));
      const scene = legitSceneFor(sceneL, slotsOf(a));
      const twin = getScheme(c.twin);
      return {
        kind: 'legit',
        outcome: a.outcome,
        reason: a.outcome_reason,
        reason_text: reasonText(a.outcome_reason, lang, 'legit'),
        xp: a.xp_awarded,
        origin: a.origin,
        message: { sender: scene.sender, push: preview, lines: scene.lines, channel: scene.type },
        legit: legitReview(sceneL, localLegit(c, lang), slotsOf(a), twin ? localScheme(twin, lang) : null),
      };
    }

    const s = getScheme(a.scheme_id);
    if (!s) return reply.code(410).send({ error: 'scheme_gone' });
    const scene = sceneFor(localScheme(s, sceneLangOf(a)), slotsOf(a));
    return {
      kind: 'scam',
      outcome: a.outcome,
      reason: a.outcome_reason,
      reason_text: reasonText(a.outcome_reason, lang),
      xp: a.xp_awarded,
      origin: a.origin,
      message: { sender: scene.sender, push: preview, lines: scene.lines, channel: scene.type },
      // Only the lines the review screen shows: a flag in the push text could never be tapped there.
      highlights: highlights(scene.lines, lang),
      lesson: lessonView(localScheme(s, lang)),
      quiz: publicQuiz(quizFor(localScheme(s, lang), a.id)),
      quiz_score: a.quiz_score,
    };
  });

  app.post('/api/attacks/:id/check', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const { q, answer } = z.object({ q: z.number().int().min(0).max(5), answer: z.number().int().min(0).max(5) }).parse(req.body);
    const a = getAttack(id, user.id);
    const s = a && !playable(a) ? getScheme(a.scheme_id) : null;
    const question = s ? quizFor(localScheme(s, reqLang(req, user.id)), a!.id).questions[q] : undefined;
    if (!question) return reply.code(404).send({ error: 'not_found' });
    return { ok: question.correct === answer, correct: question.correct };
  });

  app.post('/api/attacks/:id/quiz', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const { answers } = z.object({ answers: z.array(z.number().int().min(0).max(5)).max(5) }).parse(req.body);
    const a = getAttack(id, user.id);
    if (!a || playable(a)) return reply.code(409).send({ error: 'invalid_state' });
    const s = getScheme(a.scheme_id);
    if (!s) return reply.code(404).send({ error: 'not_found' }); // genuine messages have no quiz
    const graded = gradeQuiz(quizFor(localScheme(s, reqLang(req, user.id)), a.id), answers);
    if (a.quiz_score === null) {
      db.prepare('UPDATE attack_event SET quiz_score=? WHERE id=?').run(graded.score, a.id);
      recordActivity(user.id, 'quiz', graded.score * XP.quiz_correct, a.id);
    }
    return graded;
  });
}
