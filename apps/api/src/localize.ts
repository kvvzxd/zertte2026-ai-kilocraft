// Scheme cards in the user's language. Russian lives in content/schemes (source of truth, C1);
// translations in content/i18n/<lang>/schemes/<id>.yaml. A translation is used field by field and only
// when its shape matches the source (same ids/counts), so a partial or broken file never breaks a lesson.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { config } from './config.js';
import type { LegitCard, SchemeCard } from './content.js';
import type { Lang } from './i18n.js';

type Tr = {
  title?: string;
  summary?: string;
  story?: string[];
  red_flags?: { id: string; text: string; why: string }[];
  what_to_do?: string[];
  bait?: { title: string; body: string }[];
  scene?: { sender?: string; opening?: string[] };
  examples?: string[];
  lesson_example?: { text?: string; marks?: { flag?: string; quote?: string }[] };
};

export type LocalScheme = {
  id: string;
  lang: Lang;
  category: string;
  tactics: string[];
  audience: string[];
  severity: number;
  facts: string[];
  sources: SchemeCard['sources'];
  title: string;
  summary: string;
  story: string[];
  red_flags: { id: string; text: string; why: string }[];
  what_to_do: string[];
  bait: { title: string; body: string }[];
  scene: { type: SchemeCard['scene']['type']; goal: SchemeCard['scene']['goal']; sender: string; opening: string[] };
  examples: string[];
  /** Hand-written lesson message with marked fragments; null → rule-based highlights on an example. */
  lesson_example: { text: string; marks: { flag: string; quote: string }[] } | null;
};

const cache = new Map<string, { mtime: number; data: Tr | null }>();

function readTrFile(lang: Lang, dir: 'schemes' | 'legit', id: string): unknown {
  const p = join(config.CONTENT_DIR, 'i18n', lang, dir, `${id}.yaml`);
  if (!existsSync(p)) return null;
  const mtime = statSync(p).mtimeMs;
  const hit = cache.get(p);
  if (hit && hit.mtime === mtime) return hit.data;
  let data: Tr | null = null;
  try {
    data = parse(readFileSync(p, 'utf8')) as Tr;
  } catch (e) {
    console.warn(`[i18n] cannot parse ${p}: ${(e as Error).message}`);
  }
  cache.set(p, { mtime, data });
  return data;
}

const readTr = (lang: Lang, id: string) => readTrFile(lang, 'schemes', id) as Tr | null;

const strs = (a: unknown, n: number): string[] | null => (Array.isArray(a) && a.length === n && a.every((x) => typeof x === 'string' && x.trim()) ? (a as string[]) : null);
const str = (s: unknown): string | null => (typeof s === 'string' && s.trim() ? s : null);

export function localScheme(s: SchemeCard, lang: Lang): LocalScheme {
  const base: LocalScheme = {
    id: s.id,
    lang: 'ru',
    category: s.category,
    tactics: s.tactics,
    audience: s.audience,
    severity: s.severity,
    facts: s.facts,
    sources: s.sources,
    title: s.title.ru,
    summary: s.summary.ru,
    story: s.story.ru,
    red_flags: s.red_flags.map((f) => ({ id: f.id, text: f.ru, why: f.why_ru })),
    what_to_do: s.what_to_do.ru,
    bait: s.bait,
    scene: { type: s.scene.type, goal: s.scene.goal, sender: s.scene.sender, opening: s.scene.opening },
    examples: s.examples,
    lesson_example: s.lesson_example ?? null,
  };
  if (lang === 'ru') return base;
  const t = readTr(lang, s.id);
  if (!t) return base;

  const flagsOk =
    Array.isArray(t.red_flags) &&
    t.red_flags.length === s.red_flags.length &&
    t.red_flags.every((f, i) => f?.id === s.red_flags[i]!.id && str(f.text) && str(f.why));
  const baitOk = Array.isArray(t.bait) && t.bait.length === s.bait.length && t.bait.every((b) => str(b?.title) && str(b?.body));
  const opening = strs(t.scene?.opening, s.scene.opening.length);
  // Same marks, same order, every quote really in the text — otherwise no authored example in this language
  // (never the Russian one inside a Kazakh lesson).
  const le = t.lesson_example;
  const src = s.lesson_example;
  const exampleOk =
    !!src && !!le && str(le.text) !== null && Array.isArray(le.marks) && le.marks.length === src.marks.length &&
    le.marks.every((m, i) => m?.flag === src.marks[i]!.flag && str(m.quote) !== null && le.text!.includes(m.quote!));

  return {
    ...base,
    lang,
    title: str(t.title) ?? base.title,
    summary: str(t.summary) ?? base.summary,
    story: strs(t.story, s.story.ru.length) ?? base.story,
    red_flags: flagsOk ? t.red_flags! : base.red_flags,
    what_to_do: strs(t.what_to_do, s.what_to_do.ru.length) ?? base.what_to_do,
    bait: baitOk ? t.bait! : base.bait,
    // Sender and opening switch together, so a scene never mixes languages.
    scene: opening && str(t.scene?.sender) ? { ...base.scene, sender: t.scene!.sender!, opening } : base.scene,
    examples: strs(t.examples, s.examples.length) ?? base.examples,
    lesson_example: exampleOk ? { text: le!.text!, marks: le!.marks!.map((m) => ({ flag: m.flag!, quote: m.quote! })) } : null,
  };
}

/** Which languages have a usable translation for this scheme (for the admin view and attack planning). */
export function hasTranslation(id: string, lang: Lang): boolean {
  return lang === 'ru' || readTr(lang, id) !== null;
}

// ---------- genuine messages: content/i18n/<lang>/legit/<id>.yaml, same field-by-field rule ----------

type LegitTr = {
  title?: string;
  bait?: { title: string; body: string }[];
  scene?: { sender?: string; opening?: string[]; ok?: string; reply?: string; reply_doubt?: string };
  marks?: { quote?: string; why?: string }[];
  lesson?: string;
};

export type LocalLegit = {
  id: string;
  lang: Lang;
  twin: string;
  category: string;
  audience: string[];
  title: string;
  bait: { title: string; body: string }[];
  scene: { type: LegitCard['scene']['type']; sender: string; opening: string[]; ok: string | null; reply: string | null; reply_doubt: string | null };
  marks: { quote: string; why: string }[];
  lesson: string;
};

export function localLegit(c: LegitCard, lang: Lang): LocalLegit {
  const base: LocalLegit = {
    id: c.id,
    lang: 'ru',
    twin: c.twin,
    category: c.category,
    audience: c.audience,
    title: c.title.ru,
    bait: c.bait,
    scene: { type: c.scene.type, sender: c.scene.sender, opening: c.scene.opening, ok: c.scene.ok ?? null, reply: c.scene.reply ?? null, reply_doubt: c.scene.reply_doubt ?? null },
    marks: c.marks,
    lesson: c.lesson,
  };
  if (lang === 'ru') return base;
  const t = readTrFile(lang, 'legit', c.id) as LegitTr | null;
  if (!t) return base;
  const baitOk = Array.isArray(t.bait) && t.bait.length === c.bait.length && t.bait.every((b) => str(b?.title) && str(b?.body));
  const opening = strs(t.scene?.opening, c.scene.opening.length);
  const extra = (k: 'ok' | 'reply' | 'reply_doubt') => (c.scene[k] ? str(t.scene?.[k]) : null);
  // The whole scene switches together, so a conversation never mixes languages.
  const sceneOk = opening && str(t.scene?.sender) && (['ok', 'reply', 'reply_doubt'] as const).every((k) => !c.scene[k] || extra(k));
  const scene = sceneOk
    ? { ...base.scene, sender: t.scene!.sender!, opening: opening!, ok: extra('ok'), reply: extra('reply'), reply_doubt: extra('reply_doubt') }
    : base.scene;
  // Marks must quote the scene actually shown, so they follow the scene's language.
  const lines = scene.opening.join('\n');
  const marksOk =
    sceneOk &&
    Array.isArray(t.marks) &&
    t.marks.length === c.marks.length &&
    t.marks.every((m) => str(m?.quote) && str(m?.why) && lines.includes(m.quote!));
  return {
    ...base,
    lang: sceneOk ? lang : 'ru',
    title: str(t.title) ?? base.title,
    bait: baitOk ? t.bait! : base.bait,
    scene,
    marks: marksOk ? t.marks!.map((m) => ({ quote: m.quote!, why: m.why! })) : base.marks,
    lesson: sceneOk ? (str(t.lesson) ?? base.lesson) : base.lesson,
  };
}
