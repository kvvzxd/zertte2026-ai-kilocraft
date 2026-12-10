// Thin Ollama client. Rules: L3 think:false always, L6 explicit num_ctx, C9 JSON schema output.
import { config } from './config.js';
import { createGate } from './llmGate.js';

export { LlmBusyError } from './llmGate.js';

/** X1: see llmGate.ts. Strangers wait at most this long before their fallback answers... */
const STRANGER_MAX_WAIT_MS = 10_000;
/** ...and hold the GPU at most this long (check p95 is 12 s), so a demo call never sits behind a stuck one. */
const STRANGER_MAX_RUN_MS = 15_000;
const gate = createGate({ maxActive: config.LLM_MAX_ACTIVE, maxQueued: config.LLM_MAX_QUEUED });
export const llmLoad = gate.stats;

export async function llmHealth(timeoutMs = 1500): Promise<{ ok: boolean; version?: string; error?: string }> {
  try {
    const r = await fetch(`${config.OLLAMA_URL}/api/version`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) return { ok: false, error: `HTTP ${r.status}` };
    const j = (await r.json()) as { version: string };
    return { ok: true, version: j.version };
  } catch (e) {
    return { ok: false, error: (e as Error).name === 'TimeoutError' ? 'timeout' : 'unreachable' };
  }
}

type Msg = { role: 'system' | 'user' | 'assistant'; content: string };

export async function chatJson<T>(opts: {
  messages: Msg[];
  schema: object;
  temperature?: number;
  numCtx?: number;
  timeoutMs?: number;
  /** Admin, demo account, demo attack: goes ahead of the queue and is never refused (X1). */
  priority?: boolean;
}): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 60_000;
  const t0 = Date.now();
  // Throws LlmBusyError when the queue is full; callers already fall back on any error.
  const release = await gate.acquire(Boolean(opts.priority), opts.priority ? timeoutMs : Math.min(timeoutMs, STRANGER_MAX_WAIT_MS));
  try {
    // The time spent in the queue counts against the caller's budget.
    let left = Math.max(timeoutMs - (Date.now() - t0), 1_000);
    if (!opts.priority) left = Math.min(left, STRANGER_MAX_RUN_MS);
    const r = await fetch(`${config.OLLAMA_URL}/api/chat`, {
      method: 'POST',
      signal: AbortSignal.timeout(left),
      body: JSON.stringify({
        model: config.LLM_MODEL,
        stream: false,
        think: false,
        keep_alive: config.LLM_KEEP_ALIVE,
        format: opts.schema,
        messages: opts.messages,
        options: { temperature: opts.temperature ?? 0.7, num_ctx: opts.numCtx ?? 4096 },
      }),
    });
    if (!r.ok) throw new Error(`ollama HTTP ${r.status}`);
    const j = (await r.json()) as { message?: { content?: string }; error?: string };
    if (j.error) throw new Error(`ollama: ${j.error}`);
    const content = (j.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    return JSON.parse(content) as T;
  } finally {
    release();
  }
}

/** L4: load the model into VRAM ahead of time (empty prompt loads without generating). */
export async function warmUp(model = config.LLM_MODEL): Promise<number> {
  const t0 = Date.now();
  const r = await fetch(`${config.OLLAMA_URL}/api/generate`, {
    method: 'POST',
    signal: AbortSignal.timeout(120_000),
    body: JSON.stringify({ model, keep_alive: config.LLM_KEEP_ALIVE }),
  });
  if (!r.ok) throw new Error(`warm-up HTTP ${r.status}`);
  await r.text();
  return Date.now() - t0;
}
