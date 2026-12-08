import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/index.js';
import { requireUser } from '../http.js';
import { getScheme, listSchemes } from '../content.js';
import { recordActivity, XP } from '../activity.js';
import { gradeQuiz, lessonView, publicQuiz, quizFor } from '../scenes.js';
import { localScheme } from '../localize.js';
import { reqLang } from '../i18n.js';

export async function lessonRoutes(app: FastifyInstance) {
  app.get('/api/lessons', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const lang = reqLang(req, user.id);
    const done = new Map(
      (db.prepare('SELECT scheme_id, best_score FROM lesson_progress WHERE user_id=?').all(user.id) as { scheme_id: string; best_score: number }[]).map((r) => [r.scheme_id, r.best_score]),
    );
    return listSchemes()
      .sort((a, b) => b.severity - a.severity)
      .map((s) => {
        const l = localScheme(s, lang);
        return { id: s.id, category: s.category, title: l.title, summary: l.summary, tactics: s.tactics, severity: s.severity, done: done.has(s.id), best_score: done.get(s.id) ?? null };
      });
  });

  app.get('/api/lessons/:id', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const s = getScheme(id);
    if (!s) return reply.code(404).send({ error: 'not_found' });
    const l = localScheme(s, reqLang(req, user.id));
    const done = db.prepare('SELECT best_score FROM lesson_progress WHERE user_id=? AND scheme_id=?').pluck().get(user.id, id) as number | undefined;
    return { ...lessonView(l), quiz: publicQuiz(quizFor(l, `${user.id}:${s.id}`)), done: done !== undefined };
  });

  // One question at a time → instant feedback in the step flow. Grading stays on the server.
  app.post('/api/lessons/:id/check', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const { q, answer } = z.object({ q: z.number().int().min(0).max(5), answer: z.number().int().min(0).max(5) }).parse(req.body);
    const s = getScheme(id);
    const question = s ? quizFor(localScheme(s, reqLang(req, user.id)), `${user.id}:${s.id}`).questions[q] : undefined;
    if (!question) return reply.code(404).send({ error: 'not_found' });
    return { ok: question.correct === answer, correct: question.correct };
  });

  app.post('/api/lessons/:id/complete', async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const { answers } = z.object({ answers: z.array(z.number().int().min(0).max(5)).max(5) }).parse(req.body);
    const s = getScheme(id);
    if (!s) return reply.code(404).send({ error: 'not_found' });
    const graded = gradeQuiz(quizFor(localScheme(s, reqLang(req, user.id)), `${user.id}:${s.id}`), answers);
    const first = !db.prepare('SELECT 1 FROM lesson_progress WHERE user_id=? AND scheme_id=?').get(user.id, id);
    db.prepare(
      `INSERT INTO lesson_progress (user_id, scheme_id, completed_at, best_score) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'), ?)
       ON CONFLICT(user_id, scheme_id) DO UPDATE SET best_score=MAX(best_score, excluded.best_score)`,
    ).run(user.id, id, graded.score);
    // Full XP only the first time; repeats still keep the streak alive.
    const xp = first ? XP.lesson + graded.score * XP.quiz_correct : 0;
    recordActivity(user.id, 'lesson', xp, id);
    return { ...graded, xp, first };
  });
}
