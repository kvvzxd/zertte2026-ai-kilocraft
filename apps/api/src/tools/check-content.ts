// Validates the human-owned catalog: schema (C1), and runs human baits/examples through the same
// deterministic gate as generated text to catch blacklist false positives early.
// Usage: npm run check:content -w apps/api
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { config } from '../config.js';
import { LegitCard, SchemeCard } from '../content.js';
import { localLegit, localScheme, type LocalLegit } from '../localize.js';
import { lessonView } from '../scenes.js';
import { loadBlacklist, loadBrands } from '../gen/registry.js';
import { requestFlags, validateVariant } from '../gen/validate.js';

const brands = loadBrands();
const bl = loadBlacklist();
const allowedBrands = brands.map((b) => b.name);
const allowedDomains = brands.map((b) => b.fake_domain).filter((d): d is string => Boolean(d));
// Slots in examples are filled with neutral synthetic values for the check.
const fillSlots = (t: string) =>
  t.replace(/\{amount\}/g, 'деньги').replace(/\{link\}/g, allowedDomains[0] ?? 'сайт').replace(/\{phone\}/g, 'номер').replace(/\{brand:[^}]+\}/g, allowedBrands[0] ?? 'бренд');

const placeholders = (t: string) => [...t.matchAll(/\{[^}]+\}/g)].map((m) => m[0]).sort().join(' ');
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

// ---------- genuine messages (content/legit, P1) ----------
// Same gate as the schemes, plus one rule of their own: the text the user sees must not trip any
// "request" red flag (code, money, link, secrecy, rush…). A genuine message that looks like a scam to our
// own rules would teach the opposite of the lesson.
const legitDir = join(config.CONTENT_DIR, 'legit');
const legitFiles = existsSync(legitDir) ? readdirSync(legitDir).filter((f) => f.endsWith('.yaml')) : [];
const schemeIds = new Set(cards.map((s) => s.id));
const legitCards: LegitCard[] = [];
for (const f of legitFiles) {
  const parsed = LegitCard.safeParse(parse(readFileSync(join(legitDir, f), 'utf8')));
  if (!parsed.success) {
    errors++;
    console.log(`✗ legit/${f}\n${z.prettifyError(parsed.error)}`);
    continue;
  }
  const c = parsed.data;
  if (`${c.id}.yaml` !== f) {
    errors++;
    console.log(`✗ legit/${f}: id "${c.id}" does not match the file name`);
  }
  if (!schemeIds.has(c.twin)) {
    errors++;
    console.log(`✗ ${c.id}: twin "${c.twin}" is not a scheme`);
  }
  legitCards.push(c);
}

function checkLegit(l: LocalLegit, lang: 'ru' | 'kk' | 'en') {
  const where = `${lang}/${l.id}`;
  const names = lang === 'en' ? brands.map((b) => b.name_latin ?? b.name) : allowedBrands;
  const ctx = (kind: 'bait' | 'full') => ({ kind, lang, allowedBrands: names, allowedDomains, blacklist: bl.hard, ambiguous: bl.ambiguous });
  for (const b of l.bait) {
    for (const c of validateVariant({ title: b.title, body: b.body, red_flags: [] }, ctx('bait')).checks.filter((c) => !c.ok)) {
      errors++;
      console.log(`✗ ${where} bait «${b.title} / ${b.body}»: ${c.id} ${c.detail ?? ''}`);
    }
  }
  const said = [l.scene.sender, ...l.scene.opening, l.scene.ok, l.scene.reply, l.scene.reply_doubt].filter((t): t is string => Boolean(t));
  const amount = { ru: 'деньги', kk: 'ақша', en: 'money' }[lang];
  for (const t of said) {
    const text = fillSlots(t.replace(/\{amount\}/g, amount));
    // Names and two-word answers ("Рахмет, барамын") can be Kazakh without a Kazakh-only letter: script is checked on sentences.
    const ids = ['C3.real_brand', 'E3.banned_theme', 'C2.digits', 'C2.urls', ...(t !== l.scene.sender && t !== l.scene.ok ? ['C17.script'] : [])];
    for (const c of validateVariant({ title: '-', body: text, red_flags: [] }, ctx('full')).checks.filter((c) => !c.ok && ids.includes(c.id))) {
      errors++;
      console.log(`✗ ${where}: ${c.id} ${c.detail ?? ''} — «${t.slice(0, 70)}»`);
    }
    for (const hit of requestFlags(text)) {
      errors++;
      console.log(`✗ ${where}: a scam rule fires on a genuine message, ${hit} — «${t.slice(0, 70)}»`);
    }
  }
  const lines = l.scene.opening.join('\n');
  const spans: { start: number; end: number; quote: string }[] = [];
  for (const m of l.marks) {
    const start = lines.indexOf(m.quote);
    if (start < 0) {
      errors++;
      console.log(`✗ ${where} marks: quote not in the opening: «${m.quote}»`);
      continue;
    }
    const clash = spans.find((x) => start < x.end && start + m.quote.length > x.start);
    if (clash) {
      errors++;
      console.log(`✗ ${where} marks: «${m.quote}» overlaps «${clash.quote}»`);
    }
    spans.push({ start, end: start + m.quote.length, quote: m.quote });
  }
}

for (const c of legitCards) {
  const ru = localLegit(c, 'ru');
  checkLegit(ru, 'ru');
  for (const lang of ['kk', 'en'] as const) {
    if (!existsSync(join(config.CONTENT_DIR, 'i18n', lang, 'legit', `${c.id}.yaml`))) {
      warnings++;
      console.log(`! ${lang}/${c.id}: no translation, Russian is shown`);
      continue;
    }
    const l = localLegit(c, lang);
    const fellBack = [
      l.lang !== lang && 'scene',
      l.title === ru.title && 'title',
      l.bait === ru.bait && 'bait',
      l.marks === ru.marks && 'marks',
      l.lesson === ru.lesson && 'lesson',
    ].filter(Boolean);
    for (const k of fellBack) {
      errors++;
      console.log(`✗ ${lang}/${c.id}: field "${k}" does not match the source shape, Russian would be shown`);
    }
    ru.scene.opening.forEach((t, i) => {
      if (placeholders(t) !== placeholders(l.scene.opening[i] ?? '')) {
        errors++;
        console.log(`✗ ${lang}/${c.id} opening: placeholders differ: [${placeholders(t)}] vs [${placeholders(l.scene.opening[i] ?? '')}]`);
      }
    });
    if (l.lang === lang) checkLegit(l, lang);
  }
}
console.log(`genuine messages: ${legitCards.length} (${['call', 'sms', 'chat'].map((t) => `${t} ${legitCards.filter((c) => c.scene.type === t).length}`).join(', ')})`);

console.log(`\n${files.length} schemes, brands ${brands.length}, blacklist hard ${bl.hard.length} / ambiguous ${bl.ambiguous.length}`);
console.log(errors ? `✗ ${errors} error(s), ${warnings} warning(s)` : `✓ no errors, ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);
