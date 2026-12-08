// Offline evaluation of the checker on the held-out test set (PITFALLS §9, C24).
// Ablation: rules → rules+retrieval → full (with LLM). Writes content/eval-results.json and docs/EVAL.md.
// Usage (host, needs native Ollama): npm run eval -w apps/api
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { config } from '../config.js';
import { migrate } from '../db/index.js';
import { syncSchemes } from '../content.js';
import { buildIndex, fillCheckSlots } from '../rag.js';
import { check, type CheckMode } from '../checker.js';

type Item = { id: string; label: 'scam' | 'legit'; scheme_id?: string; text: string };

migrate();
syncSchemes();
const idx = await buildIndex();
console.log(`index: ${idx.docs} docs${idx.rebuilt ? ` (built in ${idx.ms} ms)` : ''}`);

const items = (parse(readFileSync(join(config.CONTENT_DIR, 'testset.yaml'), 'utf8')) as { items: Item[] }).items.map((i) => ({ ...i, text: fillCheckSlots(i.text) }));
const limit = Number(process.env.EVAL_LIMIT ?? 0);
const set = limit ? items.filter((_, i) => i % Math.ceil(items.length / limit) === 0) : items;
console.log(`test items: ${set.length} (scam ${set.filter((i) => i.label === 'scam').length}, legit ${set.filter((i) => i.label === 'legit').length})`);

const modes: CheckMode[] = ['rules', 'rules+rag', 'full'];
const out: Record<string, unknown> = {};

for (const mode of modes) {
  let tp = 0, fp = 0, tn = 0, fn = 0, schemeHit = 0, schemeTotal = 0;
  const lat: number[] = [];
  const errors: { id: string; label: string; risk: string; text: string }[] = [];
  for (const it of set) {
    const t0 = Date.now();
    const r = await check(it.text, mode);
    lat.push(Date.now() - t0);
    const predScam = r.risk !== 'low';
    if (it.label === 'scam') {
      predScam ? tp++ : fn++;
      if (predScam && it.scheme_id) {
        schemeTotal++;
        if (r.scheme?.id === it.scheme_id) schemeHit++;
      }
    } else predScam ? fp++ : tn++;
    if (predScam !== (it.label === 'scam')) errors.push({ id: it.id, label: it.label, risk: r.risk, text: it.text.slice(0, 120) });
  }
  lat.sort((a, b) => a - b);
  const precision = tp / Math.max(1, tp + fp);
  const recall = tp / Math.max(1, tp + fn);
  const f1 = (2 * precision * recall) / Math.max(1e-9, precision + recall);
  const res = {
    tp, fp, tn, fn,
    precision: +precision.toFixed(3),
    recall: +recall.toFixed(3),
    f1: +f1.toFixed(3),
    false_alarm_rate: +(fp / Math.max(1, fp + tn)).toFixed(3),
    scheme_accuracy: schemeTotal ? +(schemeHit / schemeTotal).toFixed(3) : null,
    p50_ms: lat[Math.floor(lat.length / 2)],
    p95_ms: lat[Math.floor(lat.length * 0.95)],
    errors: errors.slice(0, 15),
  };
  out[mode] = res;
  console.log(`${mode.padEnd(10)} P=${res.precision} R=${res.recall} F1=${res.f1} FA=${res.false_alarm_rate} scheme=${res.scheme_accuracy} p50=${res.p50_ms}ms p95=${res.p95_ms}ms`);
}

const meta = { date: new Date().toISOString(), model: config.LLM_MODEL, embed_model: config.EMBED_MODEL, items: set.length, gpu: 'RTX 3060 12 GB' };
writeFileSync(join(config.CONTENT_DIR, 'eval-results.json'), JSON.stringify({ meta, results: out }, null, 2));

const rows = modes
  .map((m) => {
    const r = out[m] as { precision: number; recall: number; f1: number; false_alarm_rate: number; scheme_accuracy: number | null; p50_ms: number; p95_ms: number };
    return `| ${m} | ${r.precision} | ${r.recall} | **${r.f1}** | ${r.false_alarm_rate} | ${r.scheme_accuracy ?? '—'} | ${r.p50_ms} / ${r.p95_ms} |`;
  })
  .join('\n');
writeFileSync(
  join(config.CONTENT_DIR, '..', 'docs', 'EVAL.md'),
  `# Оценка проверки сообщений\n\nДата: ${meta.date.slice(0, 10)} · модель ${meta.model} · эмбеддинги ${meta.embed_model} · ${meta.gpu}\n\n` +
    `Тест-набор: \`content/testset.yaml\`, ${set.length} сообщений (мошеннические — пересказ реальных случаев из СМИ и предупреждений полиции со ссылками; ` +
    `обычные — написаны отдельно). В поисковый индекс тест-набор **не входит** (PITFALLS C24).\n\n` +
    `«Мошенничество» = риск medium или high.\n\n| Режим | Precision | Recall | F1 | Ложные тревоги | Схема угадана | p50 / p95, мс |\n|---|---|---|---|---|---|---|\n${rows}\n\n` +
    `Ошибки по каждому режиму — в \`content/eval-results.json\`.\n`,
);
console.log('written content/eval-results.json and docs/EVAL.md');
process.exit(0);
