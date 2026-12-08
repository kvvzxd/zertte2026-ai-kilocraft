import { config } from '../config.js';

/** C20: qwen3-embedding expects an instruction on QUERIES only; documents are embedded raw. */
export async function embed(text: string, query?: { instruct: string }): Promise<Float32Array> {
  const input = query ? `Instruct: ${query.instruct}\nQuery: ${text}` : text;
  const r = await fetch(`${config.OLLAMA_URL}/api/embed`, {
    method: 'POST',
    signal: AbortSignal.timeout(30_000),
    // L1: default ctx 8192 made the embedder take 2.4 GB and pushed the LLM out of VRAM (20–30 s reloads).
    // Our texts are short — 1024 tokens is plenty and keeps both models resident.
    body: JSON.stringify({ model: config.EMBED_MODEL, input, keep_alive: config.LLM_KEEP_ALIVE, truncate: true, options: { num_ctx: 1024 } }),
  });
  if (!r.ok) throw new Error(`embed HTTP ${r.status}`);
  const j = (await r.json()) as { embeddings?: number[][]; error?: string };
  if (!j.embeddings?.[0]) throw new Error(`embed: ${j.error ?? 'empty'}`);
  const v = Float32Array.from(j.embeddings[0]);
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] = v[i]! / n;
  return v;
}

export function cosine(a: Float32Array, b: Float32Array): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += a[i]! * b[i]!;
  return d; // both normalised
}

export const toBlob = (v: Float32Array) => Buffer.from(v.buffer, v.byteOffset, v.byteLength);
export const fromBlob = (b: Buffer) => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
