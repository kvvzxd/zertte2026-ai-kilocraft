// Hybrid retrieval for the checker: vectors (qwen3-embedding) + FTS5 trigram, fused with RRF.
// Index = scheme examples (scam) + legit_examples (legit). Never the test set (C24).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { config } from './config.js';
import { db } from './db/index.js';
import { listSchemes } from './content.js';
import { loadBrands } from './gen/registry.js';
import { embed, cosine, toBlob, fromBlob } from './gen/embed.js';
import { getFlag, setFlag } from './jobs.js';

export const QUERY_INSTRUCT = 'Определи, на какую схему мошенничества или на какое обычное сообщение похож этот текст';

/** Synthetic values for slots so indexed texts look like real messages. */
export function fillCheckSlots(t: string): string {
  const brands = new Map(loadBrands().map((b) => [b.id, b.name]));
  return t
    .replace(/\{amount\}/g, '45 000 ₸')
    .replace(/\{code\}/g, '4821')
    .replace(/\{date\}/g, '20.11')
    .replace(/\{time\}/g, '14:30')
    .replace(/\{order_id\}/g, 'KZ-48213')
    .replace(/\{link\}/g, 'site.kz/a7k2')
    .replace(/\{phone\}/g, '+7 700 000 00 00')
    .replace(/\{brand:([a-z0-9-]+)\}/g, (_, id: string) => brands.get(id) ?? '')
    .replace(/\{[^}]*\}/g, '');
}

type Doc = { id: string; kind: 'scam' | 'legit'; scheme_id: string | null; text: string };

function corpus(): Doc[] {
  const docs: Doc[] = [];
  for (const s of listSchemes()) s.examples.forEach((e, i) => docs.push({ id: `${s.id}#${i}`, kind: 'scam', scheme_id: s.id, text: fillCheckSlots(e) }));
  const p = join(config.CONTENT_DIR, 'legit_examples.yaml');
  if (existsSync(p)) {
    const raw = parse(readFileSync(p, 'utf8')) as { examples?: { id: string; text: string }[] };
    for (const e of raw.examples ?? []) docs.push({ id: e.id, kind: 'legit', scheme_id: null, text: fillCheckSlots(e.text) });
  }
  return docs;
}

/** (Re)builds the index when the corpus or the embedding model changed. */
export async function buildIndex(force = false): Promise<{ docs: number; rebuilt: boolean; ms: number }> {
  const t0 = Date.now();
  const docs = corpus();
  const hash = createHash('sha256').update(config.EMBED_MODEL + JSON.stringify(docs)).digest('hex');
  if (!force && getFlag('rag_hash') === hash) return { docs: docs.length, rebuilt: false, ms: 0 };
  const rows: { d: Doc; vec: Float32Array }[] = [];
  for (const d of docs) rows.push({ d, vec: await embed(d.text) });
  db.transaction(() => {
    db.exec('DELETE FROM rag_doc; DELETE FROM rag_fts;');
    const ins = db.prepare('INSERT INTO rag_doc (id, kind, scheme_id, text, model, vec) VALUES (?, ?, ?, ?, ?, ?)');
    const fts = db.prepare('INSERT INTO rag_fts (text, doc_id) VALUES (?, ?)');
    for (const { d, vec } of rows) {
      ins.run(d.id, d.kind, d.scheme_id, d.text, config.EMBED_MODEL, toBlob(vec));
      fts.run(d.text, d.id);
    }
  })();
  setFlag('rag_hash', hash);
  return { docs: docs.length, rebuilt: true, ms: Date.now() - t0 };
}

export type Hit = { id: string; kind: 'scam' | 'legit'; scheme_id: string | null; text: string; sim: number; score: number };

let memo: { hash: string | null; docs: (Doc & { vec: Float32Array })[] } = { hash: null, docs: [] };

function loadDocs() {
  const h = getFlag('rag_hash');
  if (memo.hash !== h) {
    const rows = db.prepare('SELECT id, kind, scheme_id, text, vec FROM rag_doc WHERE model=?').all(config.EMBED_MODEL) as (Doc & { vec: Buffer })[];
    memo = { hash: h, docs: rows.map((r) => ({ ...r, vec: fromBlob(r.vec) })) };
  }
  return memo.docs;
}

function ftsQuery(text: string): string | null {
  const words = [...new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [])].slice(0, 24);
  return words.length ? words.map((w) => `"${w.replace(/"/g, '')}"`).join(' OR ') : null;
}

export async function search(text: string, k = 8): Promise<Hit[]> {
  const docs = loadDocs();
  if (!docs.length) return [];
  const q = await embed(text, { instruct: QUERY_INSTRUCT });
  const vec = docs.map((d) => ({ d, sim: cosine(q, d.vec) })).sort((a, b) => b.sim - a.sim).slice(0, 20);
  const fq = ftsQuery(text);
  const fts = fq ? (db.prepare('SELECT doc_id FROM rag_fts WHERE rag_fts MATCH ? ORDER BY rank LIMIT 20').pluck().all(fq) as string[]) : [];
  // Reciprocal Rank Fusion (k = 60).
  const score = new Map<string, number>();
  vec.forEach((v, i) => score.set(v.d.id, (score.get(v.d.id) ?? 0) + 1 / (60 + i)));
  fts.forEach((id, i) => score.set(id, (score.get(id) ?? 0) + 1 / (60 + i)));
  const simOf = new Map(vec.map((v) => [v.d.id, v.sim]));
  const byId = new Map(docs.map((d) => [d.id, d]));
  return [...score.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([id, sc]) => {
      const d = byId.get(id)!;
      return { id, kind: d.kind, scheme_id: d.scheme_id, text: d.text, sim: simOf.get(id) ?? cosine(q, d.vec), score: sc };
    });
}
