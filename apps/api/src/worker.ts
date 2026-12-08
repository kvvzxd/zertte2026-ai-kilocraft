// Background worker: job queue (batch generation now; scheduler + push delivery on day 2).
// Migrations are owned by the api service; compose starts the worker after api is healthy.
import { config } from './config.js';
import './db/index.js';
import { llmHealth, warmUp } from './llm.js';
import { claim, fail, finish, generationPaused, requeueStale } from './jobs.js';
import { generateForScheme, schemeIds, type GenResult } from './gen/generate.js';
import { buildIndex } from './rag.js';
import { embed } from './gen/embed.js';
import { warmAllVoices } from './tts.js';
import { listSchemes } from './content.js';
import { AMOUNTS, sceneFor } from './scenes.js';
import { hasTranslation, localScheme } from './localize.js';
import { LANGS } from './i18n.js';
import { schedulerTick } from './scheduler.js';

let llmUp = false;
let busy = false;

async function checkLlm() {
  const h = await llmHealth();
  if (h.ok && !llmUp) {
    try {
      console.log(`[worker] ${config.LLM_MODEL} warm in ${await warmUp()} ms (Ollama ${h.version})`);
      await embed('прогрев'); // L4: the embedder cold-starts too (~20 s) — load it now, not on the first check
    } catch (e) {
      console.warn(`[worker] warm-up failed: ${(e as Error).message}`);
    }
  } else if (!h.ok && llmUp) {
    console.warn(`[worker] LLM down (${h.error}) — live features fall back to scripts (S7)`);
  }
  llmUp = h.ok;
}

async function runGenerate(payload: { scheme_ids?: string[]; kind: 'bait' | 'full'; per_scheme: number }) {
  const ids = payload.scheme_ids?.length ? payload.scheme_ids : schemeIds();
  const results: GenResult[] = [];
  for (const id of ids) {
    if (generationPaused()) {
      console.log('[worker] generation paused mid-job; stopping early');
      break;
    }
    const r = await generateForScheme(id, { kind: payload.kind, count: payload.per_scheme });
    console.log(`[gen] ${id}: +${r.created}, rejected ${r.rejected.length}`);
    results.push(r);
  }
  return {
    created: results.reduce((a, r) => a + r.created, 0),
    rejected: results.reduce((a, r) => a + r.rejected.length, 0),
    per_scheme: results,
  };
}

let indexed = false;

async function ensureIndex(force = false) {
  const r = await buildIndex(force);
  indexed = true;
  if (r.rebuilt) console.log(`[rag] indexed ${r.docs} docs in ${r.ms} ms`);
  return r;
}

async function loop() {
  if (busy || !llmUp) return;
  busy = true;
  try {
    if (!indexed) await ensureIndex().catch((e) => console.warn(`[rag] index failed: ${(e as Error).message}`));
  } finally {
    busy = false;
  }
  if (generationPaused()) return;
  const job = claim();
  if (!job) return;
  busy = true;
  try {
    const payload = JSON.parse(job.payload_json);
    if (job.kind === 'generate') finish(job.id, await runGenerate(payload));
    else if (job.kind === 'index') finish(job.id, await ensureIndex(Boolean(payload.force)));
    else fail(job.id, `unknown job kind ${job.kind}`);
  } catch (e) {
    console.error(`[worker] job ${job.id} failed`, e);
    fail(job.id, (e as Error).message);
  } finally {
    busy = false;
  }
}

/** V3: pre-synthesise all call voices once so the first answered call starts speaking immediately. */
async function warmVoices() {
  const lines = listSchemes()
    .filter((s) => s.scene.type === 'call')
    // Russian always; Kazakh/English only for schemes that have a translation (otherwise the scene stays Russian).
    .flatMap((s) => LANGS.filter((l) => l === 'ru' || hasTranslation(s.id, l)).map((lang) => localScheme(s, lang)))
    .flatMap((l) => AMOUNTS.flatMap((amount) => sceneFor(l, { amount }).lines.map((text, i) => ({ schemeId: l.id, text, first: i === 0, lang: l.lang }))));
  const r = await warmAllVoices(lines);
  if (r.made || r.failed) console.log(`[tts] voices warmed: +${r.made}, cached ${r.cached}, failed ${r.failed}`);
}
void warmVoices().catch((e) => console.warn(`[tts] warm-up failed: ${(e as Error).message}`));

const stale = requeueStale();
if (stale) console.log(`[worker] requeued ${stale} stale job(s)`);
await checkLlm();
const t1 = setInterval(() => void checkLlm(), 60_000);
const t2 = setInterval(() => void loop(), 2_000);
const t3 = setInterval(() => void schedulerTick().catch((e) => console.error('[sched]', e)), 60_000);

const stop = () => {
  clearInterval(t1);
  clearInterval(t2);
  clearInterval(t3);
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
console.log('[worker] started');
