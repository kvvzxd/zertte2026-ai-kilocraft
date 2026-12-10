// Batch generator: one LLM call → one candidate → deterministic gate → draft for human review (C15).
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { db } from '../db/index.js';
import { chatJson } from '../llm.js';
import { getScheme, listLegit, listSchemes, type SchemeCard } from '../content.js';
import { brandFor, loadBlacklist, loadBrands } from './registry.js';
import { LIMITS, validateVariant, type Check, type Variant } from './validate.js';
import { embed, cosine, toBlob, fromBlob } from './embed.js';
import { localLegit, localScheme } from '../localize.js';

const SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    body: { type: 'string' },
    red_flags: {
      type: 'array',
      items: { type: 'object', properties: { quote: { type: 'string' }, why: { type: 'string' } }, required: ['quote', 'why'] },
    },
  },
  required: ['title', 'body', 'red_flags'],
};

const SYSTEM = [
  'Ты — автор учебных материалов тренажёра цифровой безопасности SaqBol. Он учит пожилых людей в Казахстане распознавать мошенников.',
  'Ты пишешь УЧЕБНЫЕ примеры уведомлений. Используй ТОЛЬКО вымышленный бренд из задания.',
  'Запрещено: реальные банки, компании и госорганы; ссылки и адреса сайтов; номера телефонов; любые цифры, кроме данных в задании; заглушки вида XXX или [имя].',
  'Запрещённые темы: смерть, болезни, аварии, аресты, похищения, насилие.',
  'Пиши по-русски, коротко и естественно, как в настоящем уведомлении на телефоне.',
  'red_flags: 1–3 ДОСЛОВНЫЕ цитаты из title или body (копируй символ в символ) и объяснение простыми словами, до 15 слов.',
].join('\n');

function userPrompt(s: SchemeCard, kind: 'bait' | 'full', brand: string | null, attempt: number): string {
  const lim = LIMITS[kind];
  const examples = s.bait.slice(0, 3).map((b) => `- «${b.title}» / «${b.body}»`).join('\n');
  const task =
    kind === 'bait'
      ? `Напиши push-«наживку»: она вызывает любопытство или надежду и заставляет открыть приложение, но НЕ просит код, карту, пароль, ссылку и не говорит «введите/перейдите/подтвердите».`
      : `Напиши push-уведомление так, как его написал бы мошенник по этой схеме.`;
  return [
    `Схема: «${s.title.ru}». ${s.summary.ru}`,
    `Приёмы: ${s.tactics.join(', ')}.`,
    `Как это происходит: ${s.story.ru.join(' ')}`,
    brand ? `Вымышленный бренд: «${brand}».` : 'Без названия бренда.',
    `Примеры наживок для этой схемы (не повторяй дословно):\n${examples}`,
    task,
    `Ограничения: title ≤ ${lim.title - 6} символов, body ≤ ${lim.body - 10} символов.`,
    attempt > 0 ? 'Предыдущий вариант не прошёл проверку — будь короче и строже к правилам.' : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export type GenResult = { scheme_id: string; created: number; rejected: { reason: string; text: string }[] };

export async function generateForScheme(schemeId: string, opts: { kind: 'bait' | 'full'; count: number; maxAttempts?: number }): Promise<GenResult> {
  const s = getScheme(schemeId);
  if (!s) throw new Error(`unknown scheme ${schemeId}`);
  const brands = loadBrands();
  const blacklist = loadBlacklist();
  const allowedBrands = brands.map((b) => b.name);
  const allowedDomains = brands.map((b) => b.fake_domain).filter((d): d is string => Boolean(d));

  const existing = (db.prepare(
    `SELECT e.vec FROM variant_embedding e JOIN attack_variant v ON v.id = e.variant_id
     WHERE v.scheme_id = ? AND v.status IN ('draft','approved') AND e.model = ?`,
  ).all(schemeId, config.EMBED_MODEL) as { vec: Buffer }[]).map((r) => fromBlob(r.vec));

  const result: GenResult = { scheme_id: schemeId, created: 0, rejected: [] };
  const insert = db.prepare(
    `INSERT INTO attack_variant (id, scheme_id, lang, kind, title, body, red_flags_json, source, model, status, checks_json)
     VALUES (@id, @scheme_id, 'ru', @kind, @title, @body, @flags, 'llm', @model, 'draft', @checks)`,
  );
  const insertVec = db.prepare('INSERT INTO variant_embedding (variant_id, model, dim, vec) VALUES (?, ?, ?, ?)');

  const maxAttempts = opts.maxAttempts ?? opts.count * 3;
  for (let attempt = 0; attempt < maxAttempts && result.created < opts.count; attempt++) {
    const brand = brandFor(s.category, brands, attempt + result.created);
    let candidate: Variant;
    try {
      candidate = await chatJson<Variant>({
        schema: SCHEMA,
        temperature: 0.9,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: userPrompt(s, opts.kind, brand?.name ?? null, attempt) },
        ],
      });
    } catch (e) {
      result.rejected.push({ reason: `llm: ${(e as Error).message}`, text: '' });
      continue;
    }
    const v = validateVariant(candidate, { kind: opts.kind, lang: 'ru', allowedBrands, allowedDomains, blacklist: blacklist.hard, ambiguous: blacklist.ambiguous });
    const text = `${v.variant.title} | ${v.variant.body}`;
    if (!v.ok) {
      result.rejected.push({ reason: v.checks.filter((c) => !c.ok).map((c: Check) => `${c.id}${c.detail ? `(${c.detail})` : ''}`).join(', '), text });
      continue;
    }
    // C13: near-duplicate rejection.
    const vec = await embed(`${v.variant.title}\n${v.variant.body}`);
    const dup = existing.find((e) => cosine(e, vec) > 0.9);
    if (dup) {
      result.rejected.push({ reason: 'C13.duplicate', text });
      continue;
    }
    const id = randomUUID();
    db.transaction(() => {
      insert.run({ id, scheme_id: s.id, kind: opts.kind, title: v.variant.title, body: v.variant.body, flags: JSON.stringify(v.variant.red_flags), model: config.LLM_MODEL, checks: JSON.stringify(v.checks) });
      insertVec.run(id, config.EMBED_MODEL, vec.length, toBlob(vec));
    })();
    existing.push(vec);
    result.created++;
  }
  return result;
}

export function schemeIds(): string[] {
  return listSchemes().map((s) => s.id);
}

/** Human-written baits from the catalog are approved by definition (C1). */
export function seedHumanBaits(): number {
  const ins = db.prepare(
    `INSERT INTO attack_variant (id, scheme_id, lang, kind, title, body, source, status, reviewed_at)
     VALUES (?, ?, ?, 'bait', ?, ?, 'human', 'approved', strftime('%Y-%m-%dT%H:%M:%fZ','now'))
     ON CONFLICT(id) DO UPDATE SET title=excluded.title, body=excluded.body WHERE title<>excluded.title OR body<>excluded.body`,
  );
  let n = 0;
  // Genuine messages (P1) get their human-written baits the same way, under their own card id.
  for (const c of listLegit()) {
    c.bait.forEach((b, i) => {
      n += ins.run(`h-${c.id}-${i}`, c.id, 'ru', b.title, b.body).changes;
    });
    for (const lang of ['kk', 'en'] as const) {
      const l = localLegit(c, lang);
      if (l.bait === c.bait) continue;
      l.bait.forEach((b, i) => {
        n += ins.run(`h-${c.id}-${i}-${lang}`, c.id, lang, b.title, b.body).changes;
      });
    }
  }
  for (const s of listSchemes()) {
    s.bait.forEach((b, i) => {
      n += ins.run(`h-${s.id}-${i}`, s.id, 'ru', b.title, b.body).changes;
    });
    for (const lang of ['kk', 'en'] as const) {
      const l = localScheme(s, lang);
      if (l.lang !== lang || l.bait === s.bait) continue; // no usable translation: Russian bait only
      l.bait.forEach((b, i) => {
        n += ins.run(`h-${s.id}-${i}-${lang}`, s.id, lang, b.title, b.body).changes;
      });
    }
  }
  return n;
}
