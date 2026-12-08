// Validates the human-owned catalog: schema (C1), and runs human baits/examples through the same
// deterministic gate as generated text to catch blacklist false positives early.
// Usage: npm run check:content -w apps/api
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { config } from '../config.js';
import { SchemeCard } from '../content.js';
import { localScheme } from '../localize.js';
import { lessonView } from '../scenes.js';
import { loadBlacklist, loadBrands } from '../gen/registry.js';
import { validateVariant } from '../gen/validate.js';

const brands = loadBrands();
const bl = loadBlacklist();
const allowedBrands = brands.map((b) => b.name);
const allowedDomains = brands.map((b) => b.fake_domain).filter((d): d is string => Boolean(d));
// Slots in examples are filled with neutral synthetic values for the check.
const fillSlots = (t: string) =>
  t.replace(/\{amount\}/g, 'деньги').replace(/\{link\}/g, allowedDomains[0] ?? 'сайт').replace(/\{phone\}/g, 'номер').replace(/\{brand:[^}]+\}/g, allowedBrands[0] ?? 'бренд');

let errors = 0;
const cards: SchemeCard[] = [];
let warnings = 0;
const dir = join(config.CONTENT_DIR, 'schemes');
const files = readdirSync(dir).filter((f) => f.endsWith('.yaml'));
for (const f of files) {
  const parsed = SchemeCard.safeParse(parse(readFileSync(join(dir, f), 'utf8')));
  if (!parsed.success) {
    errors++;
    console.log(`✗ ${f}\n${z.prettifyError(parsed.error)}`);
    continue;
  }
  const s = parsed.data;
  cards.push(s);
  for (const b of s.bait) {
    const r = validateVariant({ title: b.title, body: b.body, red_flags: [] }, { kind: 'bait', lang: 'ru', allowedBrands, allowedDomains, blacklist: bl.hard, ambiguous: bl.ambiguous });
    for (const c of r.checks.filter((c) => !c.ok)) {
      errors++;
      console.log(`✗ ${s.id} bait «${b.title} / ${b.body}»: ${c.id} ${c.detail ?? ''}`);
    }
  }
  for (const e of s.examples) {
    const text = fillSlots(e);
    // Examples are long scam texts for the retrieval index: only brand/theme rules apply.
    const r = validateVariant({ title: '-', body: text, red_flags: [] }, { kind: 'full', lang: 'ru', allowedBrands, allowedDomains, blacklist: bl.hard, ambiguous: bl.ambiguous });
    for (const c of r.checks.filter((c) => !c.ok && ['C3.real_brand', 'E3.banned_theme'].includes(c.id))) {
      warnings++;
      console.log(`! ${s.id} example: ${c.id} ${c.detail ?? ''} — «${e.slice(0, 70)}…»`);
    }
  }
}

// ---------- translations (content/i18n/<lang>/schemes) ----------
// A translation is used field by field only when its shape matches the source, so here we report
// every field that silently falls back to Russian, plus the same safety gate as for Russian baits.
const placeholders = (t: string) => [...t.matchAll(/\{[^}]+\}/g)].map((m) => m[0]).sort().join(' ');
for (const lang of ['en', 'kk'] as const) {
  const trDir = join(config.CONTENT_DIR, 'i18n', lang, 'schemes');
  if (!existsSync(trDir)) {
    console.log(`! ${lang}: no translations yet`);
    warnings++;
    continue;
  }
  const names = lang === 'en' ? brands.map((b) => b.name_latin ?? b.name) : allowedBrands;
  let ok = 0;
  for (const s of cards) {
    const raw = existsSync(join(trDir, `${s.id}.yaml`)) ? (parse(readFileSync(join(trDir, `${s.id}.yaml`), 'utf8')) as Record<string, unknown>) : null;
    if (!raw) {
      warnings++;
      console.log(`! ${lang}/${s.id}: missing, Russian is shown`);
      continue;
    }
    const l = localScheme(s, lang);
    const ru = localScheme(s, 'ru');
    const fellBack = (['title', 'summary', 'story', 'red_flags', 'what_to_do', 'bait', 'examples'] as const).filter((k) => l[k] === ru[k]);
    if (l.scene === ru.scene) fellBack.push('scene' as never);
    for (const k of fellBack) {
      errors++;
      console.log(`✗ ${lang}/${s.id}: field "${k}" does not match the source shape, Russian would be shown`);
    }
    const pairs: [string, string, string][] = [
      ...ru.story.map((t, i) => ['story', t, l.story[i] ?? ''] as [string, string, string]),
      ...ru.what_to_do.map((t, i) => ['what_to_do', t, l.what_to_do[i] ?? ''] as [string, string, string]),
      ...ru.scene.opening.map((t, i) => ['opening', t, l.scene.opening[i] ?? ''] as [string, string, string]),
      ['sender', ru.scene.sender, l.scene.sender],
      ...ru.examples.map((t, i) => ['examples', t, l.examples[i] ?? ''] as [string, string, string]),
    ];
    for (const [k, a, b] of pairs) {
      if (placeholders(a) !== placeholders(b)) {
        errors++;
        console.log(`✗ ${lang}/${s.id} ${k}: placeholders differ: [${placeholders(a)}] vs [${placeholders(b)}]`);
      }
    }
    for (const b of l.bait) {
      const r = validateVariant({ title: b.title, body: b.body, red_flags: [] }, { kind: 'bait', lang, allowedBrands: names, allowedDomains, blacklist: bl.hard, ambiguous: bl.ambiguous });
      for (const c of r.checks.filter((c) => !c.ok)) {
        errors++;
        console.log(`✗ ${lang}/${s.id} bait «${b.title} / ${b.body}»: ${c.id} ${c.detail ?? ''}`);
      }
    }
    for (const t of [...l.scene.opening, ...l.examples]) {
      const r = validateVariant({ title: '-', body: fillSlots(t), red_flags: [] }, { kind: 'full', lang, allowedBrands: names, allowedDomains, blacklist: bl.hard, ambiguous: bl.ambiguous });
      for (const c of r.checks.filter((c) => !c.ok && ['C3.real_brand', 'E3.banned_theme'].includes(c.id))) {
        warnings++;
        console.log(`! ${lang}/${s.id}: ${c.id} ${c.detail ?? ''} — «${t.slice(0, 70)}…»`);
      }
    }
    if (!fellBack.length) ok++;
  }
  console.log(`${lang}: ${ok}/${cards.length} schemes fully translated`);
}

// ---------- lesson example ("find the tricks" step) ----------
// The step says "found 0 of N": N must be exactly the fragments you can tap, and each must teach one of
// the lesson's own red flags. Checked in every language, on the text the user really sees.
for (const s of cards) {
  if (!s.lesson_example) {
    errors++;
    console.log(`✗ ${s.id}: no lesson_example — the lesson would fall back to generic rule matches`);
    continue;
  }
  for (const lang of ['ru', 'kk', 'en'] as const) {
    const l = localScheme(s, lang);
    const le = l.lesson_example;
    const where = `${lang}/${s.id} lesson_example`;
    if (!le) {
      errors++;
      console.log(`✗ ${where}: missing, or marks differ from the Russian ones (same flags, same order, quotes inside the text)`);
      continue;
    }
    const ids = new Set(l.red_flags.map((f) => f.id));
    const spans: { start: number; end: number; quote: string }[] = [];
    for (const m of le.marks) {
      if (!ids.has(m.flag)) {
        errors++;
        console.log(`✗ ${where}: mark points at unknown red flag "${m.flag}"`);
      }
      const start = le.text.indexOf(m.quote);
      if (start < 0) {
        errors++;
        console.log(`✗ ${where}: quote not in text: «${m.quote}»`);
        continue;
      }
      const clash = spans.find((x) => start < x.end && start + m.quote.length > x.start);
      if (clash) {
        errors++;
        console.log(`✗ ${where}: «${m.quote}» overlaps «${clash.quote}»`);
      }
      spans.push({ start, end: start + m.quote.length, quote: m.quote });
    }
    if (new Set(le.marks.map((m) => m.flag)).size !== le.marks.length) {
      errors++;
      console.log(`✗ ${where}: two marks point at the same red flag`);
    }
    if (/\d/.test(le.text.replace(/\{[^}]+\}/g, ''))) {
      errors++;
      console.log(`✗ ${where}: digits outside slots (C2)`);
    }
    const shown = lessonView(l).example.flags.length;
    if (shown !== le.marks.length || shown < 3) {
      errors++;
      console.log(`✗ ${where}: ${shown} tappable fragment(s) for ${le.marks.length} mark(s); need all of them and at least 3`);
    }
    const names = lang === 'en' ? brands.map((b) => b.name_latin ?? b.name) : allowedBrands;
    const r = validateVariant({ title: '-', body: fillSlots(le.text), red_flags: [] }, { kind: 'full', lang, allowedBrands: names, allowedDomains, blacklist: bl.hard, ambiguous: bl.ambiguous });
    for (const c of r.checks.filter((c) => !c.ok && ['C3.real_brand', 'E3.banned_theme'].includes(c.id))) {
      errors++;
      console.log(`✗ ${where}: ${c.id} ${c.detail ?? ''}`);
    }
  }
}

console.log(`\n${files.length} schemes, brands ${brands.length}, blacklist hard ${bl.hard.length} / ambiguous ${bl.ambiguous.length}`);
console.log(errors ? `✗ ${errors} error(s), ${warnings} warning(s)` : `✓ no errors, ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);
