import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/index.js';
import { requireUser } from '../http.js';
import { getScheme } from '../content.js';
import { getAttack, resolveAttack, slotsOf, type AttackRow } from '../attacks.js';
import { recordActivity, XP } from '../activity.js';
import { gradeQuiz, highlights, lessonView, publicQuiz, quizFor, reasonText, sceneFor } from '../scenes.js';
import { localScheme } from '../localize.js';
import { isLang, reqLang, type Lang } from '../i18n.js';
import { detectSecret, judgeUserMessage, scammerReply } from '../scammer.js';
import { prefetch, synth, ttsEnabled, voiceFor } from '../tts.js';

const FELL = ['share_code', 'transfer_money', 'share_card', 'install_app', 'click_link', 'share_personal_data', 'tapped_form', 'shared_secret'] as const;
const RESISTED = ['hang_up', 'call_back', 'blocked', 'closed'] as const;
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

function variantOf(a: AttackRow) {
  return db.prepare('SELECT title, body FROM attack_variant WHERE id=?').get(a.variant_id) as { title: string; body: string };
}

export async function attackRoutes(app: FastifyInstance) {
  // Home "inbox": unopened attacks look like ordinary new messages; expired ones ask for confirmation (P6).
  app.get('/api/attacks/inbox', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    relocalizeUnanswered(user.id, reqLang(req, user.id));
    const rows = db
      .prepare(
        `SELECT e.id, e.outcome, e.outcome_reason, e.sent_at, e.scheme_id, v.title, v.body FROM attack_event e JOIN attack_variant v ON v.id=e.variant_id
         WHERE e.user_id=? AND (e.outcome='pending' OR (e.outcome='expired' AND e.outcome_reason IS NULL)) ORDER BY e.sent_at DESC LIMIT 5`,
      )
      .all(user.id) as { id: string; outcome: string; sent_at: string; title: string; body: string }[];
    return rows.map((r) => ({ id: r.id, state: r.outcome === 'pending' ? 'new' : 'confirm', title: r.title, body: r.body, sent_at: r.sent_at }));
  });

  app.get('/api/attacks/:id/scene', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const a = getAttack(id, user.id);
    if (!a) return reply.code(404).send({ error: 'not_found' });
    if (a.outcome !== 'pending') return { status: 'resolved' };
    const s = getScheme(a.scheme_id);
    if (!s) return reply.code(410).send({ error: 'scheme_gone' });
    const scene = sceneFor(localScheme(s, sceneLangOf(a)), slotsOf(a));
    if (!a.opened_at) {
      db.prepare("UPDATE attack_event SET opened_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(a.id);
      if (scene.type === 'chat' || scene.type === 'sms') {
        const ins = db.prepare("INSERT INTO attack_chat (event_id, role, content, source) VALUES (?, 'scammer', ?, 'script')");
        for (const l of scene.lines) ins.run(a.id, l);
      }
    }
    // Start voicing the call while the phone is still "ringing" (~7 s per line on first synthesis).
    if (scene.type === 'call') prefetch(scene.lines, voiceFor(s.id), sceneLangOf(a));
    return { status: 'pending', scene, chat: scene.type === 'chat' || scene.type === 'sms' ? chatHistory(a.id) : [], preview: variantOf(a), voice: scene.type === 'call' && ttsEnabled() };
  });

  // Audio for one line of the user's OWN call scene — not a general TTS proxy (X1).
  app.get('/api/attacks/:id/voice/:n', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id, n } = z.object({ id: z.string(), n: z.coerce.number().int().min(0).max(10) }).parse(req.params);
    const a = getAttack(id, user.id);
    if (!a || !ttsEnabled()) return reply.code(404).send({ error: 'not_found' });
    const s = getScheme(a.scheme_id);
    const lang = sceneLangOf(a);
    const line = s && s.scene.type === 'call' ? sceneFor(localScheme(s, lang), slotsOf(a)).lines[n] : undefined;
    if (!line) return reply.code(404).send({ error: 'not_found' });
    try {
      const mp3 = await synth(line, voiceFor(s!.id), n === 0, lang);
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
    const { action } = z.object({ action: z.enum([...FELL, ...RESISTED]) }).parse(req.body);
    const a = getAttack(id, user.id);
    if (!a) return reply.code(404).send({ error: 'not_found' });
    const outcome = (FELL as readonly string[]).includes(action) ? 'fell' : 'resisted';
    await resolveAttack(a, outcome, action);
    return { outcome };
  });

  // Ambush chat turn. The client already blocks secrets (S1); the server checks again and never stores them.
  app.post('/api/attacks/:id/reply', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const { text } = z.object({ text: z.string().trim().min(1).max(400) }).parse(req.body);
    const a = getAttack(id, user.id);
    if (!a) return reply.code(404).send({ error: 'not_found' });
    if (a.outcome !== 'pending') return { outcome: a.outcome };
    const s = getScheme(a.scheme_id)!;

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
    const r = await scammerReply(localScheme(s, sceneLangOf(a)), { sender: scene.sender, amount: slotsOf(a).amount, history, refusals });
    db.prepare("INSERT INTO attack_chat (event_id, role, content, source) VALUES (?, 'scammer', ?, ?)").run(a.id, r.text, r.source);
    return { outcome: null, reply: r.text };
  });

  app.post('/api/attacks/:id/confirm', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const { understood } = z.object({ understood: z.boolean() }).parse(req.body);
    const a = getAttack(id, user.id);
    if (!a || a.outcome !== 'expired' || a.outcome_reason) return reply.code(409).send({ error: 'invalid_state' });
    if (understood) await resolveAttack(a, 'resisted', 'confirmed');
    else {
      db.prepare("UPDATE attack_event SET outcome_reason='not_seen' WHERE id=?").run(a.id);
      recordActivity(user.id, 'confirm', XP.fell, a.id);
    }
    return { ok: true };
  });

  app.get('/api/attacks/:id/result', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const a = getAttack(id, user.id);
    if (!a) return reply.code(404).send({ error: 'not_found' });
    if (a.outcome === 'pending') return reply.code(409).send({ error: 'not_resolved' });
    const s = getScheme(a.scheme_id)!;
    const lang = reqLang(req, user.id);
    const scene = sceneFor(localScheme(s, sceneLangOf(a)), slotsOf(a));
    const preview = variantOf(a);
    return {
      outcome: a.outcome,
      reason: a.outcome_reason,
      reason_text: reasonText(a.outcome_reason, lang),
      xp: a.xp_awarded,
      origin: a.origin,
      message: { sender: scene.sender, push: preview, lines: scene.lines },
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
    const s = a && a.outcome !== 'pending' ? getScheme(a.scheme_id) : null;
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
    if (!a || a.outcome === 'pending') return reply.code(409).send({ error: 'invalid_state' });
    const s = getScheme(a.scheme_id)!;
    const graded = gradeQuiz(quizFor(localScheme(s, reqLang(req, user.id)), a.id), answers);
    if (a.quiz_score === null) {
      db.prepare('UPDATE attack_event SET quiz_score=? WHERE id=?').run(graded.score, a.id);
      recordActivity(user.id, 'quiz', graded.score * XP.quiz_correct, a.id);
    }
    return graded;
  });
}
