// Builds src/data/archive.json from the project's real material:
// content/testset.yaml (161 messages, scam items retell published cases), content/schemes/*.yaml
// (scheme titles and press sources), content/eval-results.json (which items each mode got wrong).
// Red phrases are found by the app's own deterministic rules (apps/api/src/gen/validate.ts).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { ruleFlags } from '../../apps/api/src/gen/validate';

const root = join(import.meta.dirname, '..', '..');
const SLOTS: Record<string, string> = {
  amount: '48 000 ₸',
  code: '4821',
  date: '18.11',
  time: '14:20',
  order_id: 'KZ-20419',
  link: 'pay-kz.top/a',
  phone: '+7 701 000 00 00',
};
const fill = (t: string) => t.replace(/\{(\w+)\}/g, (_, k) => SLOTS[k] ?? '');

const ts = parse(readFileSync(join(root, 'content/testset.yaml'), 'utf8'));
const evalRes = JSON.parse(readFileSync(join(root, 'content/eval-results.json'), 'utf8'));
const wrong: Record<string, string[]> = {};
for (const [mode, r] of Object.entries<any>(evalRes.results)) wrong[mode] = r.errors.map((e: any) => e.id);

const messages = ts.items.map((it: any) => {
  const text = fill(it.text);
  const spans = ruleFlags(text)
    .map((f) => ({ start: text.indexOf(f.quote), end: text.indexOf(f.quote) + f.quote.length }))
    .filter((s) => s.start >= 0)
    .sort((a, b) => a.start - b.start);
  const host = it.source_url ? new URL(it.source_url).hostname.replace(/^www\./, '') : null;
  return {
    id: it.id,
    label: it.label,
    scheme: it.scheme_id ?? null,
    text,
    spans,
    source: host,
    wrong: Object.fromEntries(Object.keys(wrong).map((m) => [m, wrong[m].includes(it.id)])),
  };
});

const schemes = readdirSync(join(root, 'content/schemes'))
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => {
    const s = parse(readFileSync(join(root, 'content/schemes', f), 'utf8'));
    return {
      id: s.id,
      title: s.title.ru,
      sources: (s.sources ?? []).map((x: any) => ({ title: x.title, host: new URL(x.url).hostname.replace(/^www\./, ''), date: x.date })),
    };
  });

const out = {
  built: new Date().toISOString().slice(0, 10),
  modes: Object.fromEntries(Object.entries<any>(evalRes.results).map(([m, r]) => [m, { f1: r.f1, precision: r.precision, recall: r.recall, false_alarm_rate: r.false_alarm_rate }])),
  messages,
  schemes,
};
writeFileSync(join(import.meta.dirname, '..', 'src/data/archive.json'), JSON.stringify(out, null, 1));
console.log(`messages ${messages.length} (scam ${messages.filter((m: any) => m.label === 'scam').length}), with red spans ${messages.filter((m: any) => m.spans.length).length}, schemes ${schemes.length}, sources ${schemes.reduce((a: number, s: any) => a + s.sources.length, 0)}`);
console.log(Object.entries(out.modes).map(([m, v]: any) => `${m}: f1 ${v.f1}`).join(' | '));
