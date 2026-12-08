// Thin Ollama client. Rules: L3 think:false always, L6 explicit num_ctx, C9 JSON schema output.
import { config } from './config.js';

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
}): Promise<T> {
  const r = await fetch(`${config.OLLAMA_URL}/api/chat`, {
    method: 'POST',
    signal: AbortSignal.timeout(opts.timeoutMs ?? 60_000),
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
