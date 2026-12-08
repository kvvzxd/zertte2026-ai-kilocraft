// Rules-only checker quality split by message language (no DB, no LLM).
// Usage: npx tsx src/tools/rules-by-lang.ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { config } from '../config.js';
import { fillCheckSlots } from '../rag.js';
import { check } from '../checker.js';

type Item = { id: string; label: 'scam' | 'legit'; text: string };
const langOf = (t: string) => (/[әғқңөұүһі]/i.test(t) ? 'kk' : /[а-яё]/i.test(t) ? 'ru' : 'en');

const items = (parse(readFileSync(join(config.CONTENT_DIR, 'testset.yaml'), 'utf8')) as { items: Item[] }).items.map((i) => ({ ...i, text: fillCheckSlots(i.text) }));
const stats: Record<string, { tp: number; fp: number; tn: number; fn: number; misses: string[]; alarms: string[] }> = {};
for (const it of items) {
  const l = langOf(it.text);
  const s = (stats[l] ??= { tp: 0, fp: 0, tn: 0, fn: 0, misses: [], alarms: [] });
  const r = await check(it.text, 'rules', l as 'ru');
  const pred = r.risk !== 'low';
  if (it.label === 'scam') pred ? s.tp++ : (s.fn++, s.misses.push(`${it.id}: ${it.text.slice(0, 90)}`));
  else pred ? (s.fp++, s.alarms.push(`${it.id} [${r.signals.join('; ')}]: ${it.text.slice(0, 90)}`)) : s.tn++;
}
for (const [l, s] of Object.entries(stats)) {
  const recall = s.tp / Math.max(1, s.tp + s.fn);
  const far = s.fp / Math.max(1, s.fp + s.tn);
  console.log(`\n== ${l}: scam ${s.tp + s.fn}, legit ${s.fp + s.tn} | recall ${recall.toFixed(2)} | false alarms ${far.toFixed(2)} (${s.fp})`);
  if (process.env.VERBOSE) {
    s.misses.slice(0, 25).forEach((m) => console.log('  MISS ', m));
    s.alarms.slice(0, 25).forEach((m) => console.log('  ALARM', m));
  }
}

// The three UI examples (Check page) in each language must not come out "low".
const dict = (lang: string) => readFileSync(join(import.meta.dirname, `../../../web/src/i18n/${lang}.ts`), 'utf8');
console.log('\n== UI examples');
for (const lang of ['ru', 'kk', 'en'] as const) {
  const texts = [...dict(lang).matchAll(/\{ label: '[^']+', text: '([^']+)' \}/g)].map((m) => m[1]!);
  for (const t of texts) {
    const r = await check(t, 'rules', lang);
    console.log(`  ${lang} ${r.risk.padEnd(6)} [${r.signals.join('; ')}] ${t.slice(0, 50)}`);
  }
}
