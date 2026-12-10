// Turns a (localized) scheme card into what the user sees: the scam scene (without giving away the
// scheme), the lesson/reveal content, and a deterministic quiz — in the user's language.
import { createHash } from 'node:crypto';
import { factText, facts, fillFacts } from './facts.js';
import { loadBrands } from './gen/registry.js';
import { ruleFlags } from './gen/validate.js';
import { CHOICE, PAGE_CTA, PAGE_FIELDS, QUIZ, REASON, SLOT, type Lang } from './i18n.js';
import type { LocalLegit, LocalScheme } from './localize.js';

export const LINK_TOKEN = '⟦link⟧'; // client renders a fake, non-navigating link chip (P10)

function seeded(seed: string) {
  let h = createHash('sha256').update(seed).digest().readUInt32LE(0);
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
}

export const AMOUNTS = ['15 000 ₸', '48 000 ₸', '120 000 ₸', '350 000 ₸'];

export type Slots = { amount: string };

export function makeSlots(seed: string): Slots {
  const rnd = seeded(seed);
  return { amount: AMOUNTS[Math.floor(rnd() * AMOUNTS.length)]! };
}

export function fillSlots(text: string, slots: Slots, lang: Lang = 'ru'): string {
  // English text uses the Latin spelling of our fictional brands.
  const brands = new Map(loadBrands().map((b) => [b.id, lang === 'en' && b.name_latin ? b.name_latin : b.name]));
  return text
    .replace(/\{amount\}/g, slots.amount)
    .replace(/\{link\}/g, LINK_TOKEN)
    .replace(/\{phone\}/g, SLOT.phone[lang])
    .replace(/\{brand:([a-z0-9-]+)\}/g, (_, id: string) => brands.get(id) ?? '')
    .replace(/\{fact:[a-z0-9-]+\}/g, (m) => fillFacts(m))
    .replace(/\{[^}]*\}/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

type Choice = { id: string; label: string };

export function sceneFor(s: LocalScheme, slots: Slots) {
  const lang = s.lang;
  const lines = s.scene.opening.map((l) => fillSlots(l, slots, lang));
  const goal = s.scene.goal;
  const base = { type: s.scene.type, sender: fillSlots(s.scene.sender, slots, lang), lines, goal };
  if (s.scene.type === 'call') {
    const unsafe: Choice = { id: goal, label: (CHOICE[goal] ?? CHOICE.share_code!)[lang] };
    return { ...base, choices: [unsafe, { id: 'hang_up', label: CHOICE.hang_up![lang] }, { id: 'call_back', label: CHOICE.call_back![lang] }] };
  }
  if (s.scene.type === 'page') {
    // Address bar shows the brand's fictional, verified-unregistered display domain (C4), never a link.
    const brand = loadBrands().find((b) => [b.name, b.name_latin].some((n) => n && (base.sender.includes(n) || base.lines.some((l) => l.includes(n)))));
    return { ...base, domain: brand?.fake_domain ?? null, cta: (PAGE_CTA[goal] ?? PAGE_CTA.share_code!)[lang], fields: (PAGE_FIELDS[goal] ?? PAGE_FIELDS.default!)[lang] };
  }
  return base; // chat / sms → AI-driven thread
}

/**
 * A genuine message in the same scene shapes as a scam (P1). Nothing in the payload tells the kinds apart:
 * a call offers three answers like a scam call does, a chat is a chat.
 */
export function legitSceneFor(c: LocalLegit, slots: Slots) {
  const lang = c.lang;
  const base = { type: c.scene.type, sender: fillSlots(c.scene.sender, slots, lang), lines: c.scene.opening.map((l) => fillSlots(l, slots, lang)), goal: '' };
  if (c.scene.type === 'call') {
    return { ...base, choices: [{ id: 'ok', label: c.scene.ok ?? CHOICE.ok![lang] }, { id: 'hang_up', label: CHOICE.hang_up![lang] }, { id: 'call_back', label: CHOICE.call_back![lang] }] };
  }
  return base;
}

/**
 * Review of a genuine message: why this one is safe (marks on the lines the user saw, in the scene's language),
 * the takeaway, and the scam that abuses the same sender as the contrast.
 */
export function legitReview(scene: LocalLegit, ui: LocalLegit, slots: Slots, twin: LocalScheme | null) {
  const lines = scene.scene.opening.map((l) => fillSlots(l, slots, scene.lang));
  const marks = scene.marks.map((m) => ({ quote: fillSlots(m.quote, slots, scene.lang), why: m.why })).filter((m) => lines.some((l) => l.includes(m.quote)));
  const v = twin ? lessonView(twin) : null;
  return {
    title: ui.title,
    lesson: ui.lesson,
    marks,
    twin: v ? { id: v.id, title: v.title, sender: v.sender, channel: v.channel, example: v.example } : null,
  };
}

export function reasonText(reason: string | null, lang: Lang, kind: 'scam' | 'legit' = 'scam'): string {
  const key = kind === 'legit' && reason && REASON[`legit.${reason}`] ? `legit.${reason}` : reason;
  return key && REASON[key] ? REASON[key]![lang] : '';
}

/**
 * Tappable red flags: rule-based quotes with explanations, found in the text (C10).
 * Every returned flag is a separate, non-overlapping fragment of the given lines, in reading order —
 * the client counts "found 0 of N" from this list, so N must equal what can actually be tapped.
 * When two rules hit the same words ("назовите код" / "код из SMS"), the most fragments win.
 */
export function highlights(lines: string[], lang: Lang): { quote: string; why: string }[] {
  const seen = new Set<string>();
  const out: { quote: string; why: string }[] = [];
  for (const line of lines) {
    const spans = ruleFlags(line, lang)
      .map((f) => ({ ...f, start: line.indexOf(f.quote) }))
      .filter((f) => f.start >= 0 && f.quote.trim() && !seen.has(f.quote))
      .map((f) => ({ ...f, end: f.start + f.quote.length }))
      .sort((a, b) => a.end - b.end || a.start - b.start); // earliest end first = most non-overlapping spans
    const picked: typeof spans = [];
    for (const s of spans) if (!picked.length || s.start >= picked[picked.length - 1]!.end) picked.push(s);
    for (const p of picked.sort((a, b) => a.start - b.start)) {
      seen.add(p.quote);
      out.push({ quote: p.quote, why: p.why });
    }
  }
  return out;
}

/**
 * The lesson's own "find the tricks" message: each mark is a fragment tied to one of the lesson's
 * red flags, so what you tap is exactly what the lesson teaches next. Marks come back in reading order.
 */
function authoredExample(s: LocalScheme) {
  const le = s.lesson_example;
  if (!le) return null;
  const slots = makeSlots(s.id);
  const text = fillSlots(le.text, slots, s.lang);
  const why = new Map(s.red_flags.map((f) => [f.id, f.why]));
  const flags = le.marks
    .map((m) => ({ quote: fillSlots(m.quote, slots, s.lang), why: why.get(m.flag) ?? '' }))
    .filter((f) => f.why && text.includes(f.quote))
    .sort((a, b) => text.indexOf(a.quote) - text.indexOf(b.quote));
  return flags.length ? { text, flags } : null;
}

/** Fallback: the example that gives the most rule-based "find the trick" moments, short enough for one screen. */
function bestExample(s: LocalScheme) {
  const filled = s.examples.map((e) => fillSlots(e, makeSlots(s.id), s.lang));
  const scored = filled
    .filter((t) => t.length <= 220)
    .map((text) => ({ text, flags: highlights([text], s.lang) }))
    .sort((a, b) => b.flags.length - a.flags.length);
  return scored[0] ?? { text: filled[0] ?? '', flags: [] };
}

export function lessonView(s: LocalScheme) {
  const used = s.facts.map((id) => facts().get(id)).filter((f): f is NonNullable<typeof f> => Boolean(f));
  return {
    id: s.id,
    lang: s.lang,
    category: s.category,
    title: s.title,
    summary: s.summary,
    tactics: s.tactics,
    story: s.story,
    red_flags: s.red_flags,
    what_to_do: s.what_to_do.map(fillFacts),
    facts: used.map((f) => ({ id: f.id, text: factText(f, s.lang), source_url: f.source_url, source_title: f.source_title })),
    example: authoredExample(s) ?? bestExample(s),
    sender: fillSlots(s.scene.sender, makeSlots(s.id), s.lang),
    channel: s.scene.type,
    sources: s.sources,
  };
}

// ---------- quiz ----------

export type Quiz = { questions: { q: string; options: string[]; correct: number }[] };

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * Deterministic per seed. The shuffle depends only on the seed and list lengths (equal in every
 * language), so the correct index is the same whatever language the question was shown in.
 */
export function quizFor(s: LocalScheme, seed: string): Quiz {
  const rnd = seeded(seed);
  const lang = s.lang;
  const flag = s.red_flags[Math.floor(rnd() * s.red_flags.length)]!;
  const opts1 = shuffle([flag.text, ...shuffle(QUIZ.neutral[lang], rnd).slice(0, 2)], rnd);
  const right = fillFacts(s.what_to_do[0]!);
  const opts2 = shuffle([right, ...shuffle(QUIZ.wrong[lang], rnd).slice(0, 2)], rnd);
  return {
    questions: [
      { q: QUIZ.q1[lang], options: opts1, correct: opts1.indexOf(flag.text) },
      { q: QUIZ.q2[lang], options: opts2, correct: opts2.indexOf(right) },
    ],
  };
}

export const publicQuiz = (q: Quiz) => ({ questions: q.questions.map(({ q: text, options }) => ({ q: text, options })) });

export function gradeQuiz(q: Quiz, answers: number[]) {
  const results = q.questions.map((x, i) => ({ correct: x.correct, chosen: answers[i] ?? -1, ok: answers[i] === x.correct }));
  return { score: results.filter((r) => r.ok).length, results };
}
