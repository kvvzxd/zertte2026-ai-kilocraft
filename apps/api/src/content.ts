// Loads the human-owned scheme catalog (content/schemes/*.yaml) into SQLite. Rule C1:
// the LLM never invents schemes; it only varies the surface of these cards.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { config } from './config.js';
import { db } from './db/index.js';

const L10n = z.object({ ru: z.string().min(1), kk: z.string().nullable().optional() });
const L10nList = z.object({ ru: z.array(z.string().min(1)).min(1), kk: z.array(z.string()).nullable().optional() });

export const Tactic = z.enum(['urgency', 'authority', 'fear', 'greed', 'sympathy', 'curiosity', 'secrecy', 'trust']);
export const Goal = z.enum(['share_code', 'click_link', 'transfer_money', 'share_personal_data', 'install_app', 'share_card']);

export const SchemeCard = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  version: z.number().int().positive(),
  category: z.string().min(1),
  title: L10n,
  summary: L10n,
  tactics: z.array(Tactic).min(1),
  channels: z.array(z.enum(['sms', 'messenger', 'call', 'push', 'web', 'email'])).min(1),
  audience: z.array(z.enum(['elderly', 'adult', 'student'])).min(1),
  severity: z.number().int().min(1).max(3),
  story: L10nList,
  red_flags: z
    .array(z.object({ id: z.string(), ru: z.string().min(1), why_ru: z.string().min(1), kk: z.string().nullable().optional(), why_kk: z.string().nullable().optional() }))
    .min(2),
  what_to_do: L10nList,
  facts: z.array(z.string()).default([]),
  // C11 + P0: bait must be short and must not ask for codes/cards/links.
  bait: z.array(z.object({ title: z.string().min(1).max(40), body: z.string().min(1).max(80) })).min(1),
  scene: z.object({
    type: z.enum(['chat', 'sms', 'page', 'call']),
    sender: z.string().min(1),
    opening: z.array(z.string().min(1)).min(1),
    goal: Goal,
  }),
  examples: z.array(z.string().min(1)).min(3),
  // The "find the tricks" message of the lesson, written by hand: every mark is an exact fragment of
  // the text and points at one of this card's red_flags (its `why` is the explanation shown on tap).
  // check:content requires it and checks the quotes; without it the lesson falls back to rule matches.
  lesson_example: z
    .object({
      text: z.string().min(1).max(320),
      marks: z.array(z.object({ flag: z.string(), quote: z.string().min(2) })).min(3).max(6),
    })
    .optional(),
  sources: z.array(z.object({ title: z.string(), url: z.url(), date: z.string().optional() })).min(1),
});
export type SchemeCard = z.infer<typeof SchemeCard>;

export function syncSchemes(): { loaded: number; updated: number; errors: string[] } {
  const dir = join(config.CONTENT_DIR, 'schemes');
  const errors: string[] = [];
  let loaded = 0;
  let updated = 0;
  if (!existsSync(dir)) return { loaded, updated, errors: [`content dir not found: ${dir}`] };

  const upsert = db.prepare(`
    INSERT INTO scheme (id, version, category, data_json, content_hash)
    VALUES (@id, @version, @category, @data_json, @content_hash)
    ON CONFLICT(id) DO UPDATE SET version=excluded.version, category=excluded.category,
      data_json=excluded.data_json, content_hash=excluded.content_hash,
      synced_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE scheme.content_hash <> excluded.content_hash`);

  for (const file of readdirSync(dir).filter((f) => f.endsWith('.yaml')).sort()) {
    try {
      const raw = readFileSync(join(dir, file), 'utf8');
      const card = SchemeCard.parse(parse(raw));
      if (`${card.id}.yaml` !== file) throw new Error(`id "${card.id}" does not match file name`);
      const hash = createHash('sha256').update(raw).digest('hex');
      const res = upsert.run({ id: card.id, version: card.version, category: card.category, data_json: JSON.stringify(card), content_hash: hash });
      loaded++;
      if (res.changes) updated++;
    } catch (e) {
      errors.push(`${file}: ${e instanceof z.ZodError ? z.prettifyError(e) : (e as Error).message}`);
    }
  }
  return { loaded, updated, errors };
}

export function getScheme(id: string): SchemeCard | null {
  const row = db.prepare("SELECT data_json FROM scheme WHERE id = ? AND kind = 'scam'").pluck().get(id) as string | undefined;
  return row ? (JSON.parse(row) as SchemeCard) : null;
}

export function listSchemes(): SchemeCard[] {
  return (db.prepare("SELECT data_json FROM scheme WHERE kind = 'scam' ORDER BY id").pluck().all() as string[]).map((r) => JSON.parse(r));
}

// ---------- genuine messages (P1) ----------
// Written by people, like the schemes (C1). They arrive the same way as training attacks — same push style,
// same scenes, often the same fictional sender — so the user learns to judge the request, not the sender.

export const LegitCard = z
  .object({
    id: z.string().regex(/^legit(-[a-z0-9]+)+$/),
    version: z.number().int().positive(),
    /** The scheme that abuses the same sender: its lesson is the contrast on the review screen. */
    twin: z.string(),
    category: z.string().min(1),
    audience: z.array(z.enum(['elderly', 'adult', 'student'])).min(1),
    title: z.object({ ru: z.string().min(1) }),
    bait: z.array(z.object({ title: z.string().min(1).max(40), body: z.string().min(1).max(80) })).min(1),
    scene: z.object({
      type: z.enum(['chat', 'sms', 'call']),
      sender: z.string().min(1),
      opening: z.array(z.string().min(1)).min(1).max(4),
      /** call: the ordinary answer offered next to "hang up" and "call back". */
      ok: z.string().min(1).optional(),
      /** chat / sms: what the sender answers to an ordinary reply, and to "is this really you?". */
      reply: z.string().min(1).optional(),
      reply_doubt: z.string().min(1).optional(),
    }),
    /** Fragments of the opening that show why the message is safe, tapped on the review screen. */
    marks: z.array(z.object({ quote: z.string().min(2), why: z.string().min(1) })).min(2).max(4),
    /** One or two sentences: what makes the real one real and what the scam twin would do instead. */
    lesson: z.string().min(1),
  })
  .refine((c) => (c.scene.type === 'call' ? Boolean(c.scene.ok) : Boolean(c.scene.reply && c.scene.reply_doubt)), {
    message: 'call needs scene.ok; chat and sms need scene.reply and scene.reply_doubt',
  });
export type LegitCard = z.infer<typeof LegitCard>;

export function syncLegit(): { loaded: number; updated: number; errors: string[] } {
  const dir = join(config.CONTENT_DIR, 'legit');
  const errors: string[] = [];
  let loaded = 0;
  let updated = 0;
  if (!existsSync(dir)) return { loaded, updated, errors };
  const upsert = db.prepare(`
    INSERT INTO scheme (id, version, category, data_json, content_hash, kind)
    VALUES (@id, @version, @category, @data_json, @content_hash, 'legit')
    ON CONFLICT(id) DO UPDATE SET version=excluded.version, category=excluded.category,
      data_json=excluded.data_json, content_hash=excluded.content_hash, kind='legit',
      synced_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE scheme.content_hash <> excluded.content_hash`);
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.yaml')).sort()) {
    try {
      const raw = readFileSync(join(dir, file), 'utf8');
      const card = LegitCard.parse(parse(raw));
      if (`${card.id}.yaml` !== file) throw new Error(`id "${card.id}" does not match file name`);
      const hash = createHash('sha256').update(raw).digest('hex');
      const res = upsert.run({ id: card.id, version: card.version, category: card.category, data_json: JSON.stringify(card), content_hash: hash });
      loaded++;
      if (res.changes) updated++;
    } catch (e) {
      errors.push(`${file}: ${e instanceof z.ZodError ? z.prettifyError(e) : (e as Error).message}`);
    }
  }
  return { loaded, updated, errors };
}

export function getLegit(id: string): LegitCard | null {
  const row = db.prepare("SELECT data_json FROM scheme WHERE id = ? AND kind = 'legit'").pluck().get(id) as string | undefined;
  return row ? (JSON.parse(row) as LegitCard) : null;
}

export function listLegit(): LegitCard[] {
  return (db.prepare("SELECT data_json FROM scheme WHERE kind = 'legit' ORDER BY id").pluck().all() as string[]).map((r) => JSON.parse(r));
}
