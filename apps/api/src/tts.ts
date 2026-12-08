// Realistic voices for call scenes via ElevenLabs. The API key never leaves the server.
// Every line is synthesised once and cached on the data volume (quota is ~30k chars/month).
// Only our own scripted scene lines are sent — never user data (privacy page says so).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { config } from './config.js';
import { SLOT, type Lang } from './i18n.js';

const DIR = join(dirname(config.DATABASE_PATH), 'tts');
mkdirSync(DIR, { recursive: true });

export const ttsEnabled = () => Boolean(config.ELEVENLABS_API_KEY);

/**
 * One caller = one voice, cast by role. All are native-Russian voices from the ElevenLabs shared
 * library (used by ID, not added to the account). Narrator voices sounded "like an audiobook" (17.11).
 */
export const VOICE_CAST: Record<string, { id: string; name: string; why: string }> = {
  'bank-security-call': { id: '1EVds7FNGSXoKeOiMXuf', name: 'Denis', why: 'уверенный, командный — «служба безопасности»' },
  'utility-meter': { id: '1eNbUPoawAd4HXDoj8vU', name: 'Vasili', why: 'обычный мужчина ~40 — «мастер»' },
  'pension-recalc': { id: 'Vt0E1AMTZdoht6B8DhXP', name: 'Serafima', why: 'ровный голос колл-центра — «фонд»' },
  'clinic-code': { id: 'sNQyZH8Wfcnv7zh3rHxR', name: 'Marusya', why: 'молодая, вежливая — «регистратура»' },
  'sim-expiry': { id: 'izZy1DKVkUJebQ8QmSqr', name: 'Vitaliy', why: 'бойкий продажник — «оператор связи»' },
  'fake-medicine': { id: 'DhwIuljOm695yhWY4OpF', name: 'Ivan', why: 'рекламная подача — «продавец чудо-средства»' },
};
const DEFAULT_VOICE = VOICE_CAST['bank-security-call']!.id;

export function voiceFor(schemeId: string): string {
  return VOICE_CAST[schemeId]?.id ?? DEFAULT_VOICE;
}

const CURRENCY: Record<Lang, string> = { ru: ' тенге', kk: ' теңге', en: ' tenge' };
const HELLO: Record<Lang, [RegExp, string]> = { ru: [/^алло/i, 'Алло... '], kk: [/^алло/i, 'Алло... '], en: [/^(hello|hi)\b/i, 'Hello?.. '] };

/** Make written script sound spoken: a phone "hello", currency spelled out, digits kept together. */
export function speakable(text: string, first = false, lang: Lang = 'ru'): string {
  let t = text
    .replace(/(\d)\s(?=\d{3}\b)/g, '$1')
    .replace(/\s*₸/g, CURRENCY[lang])
    .replace(/[«»"“”]/g, '')
    .replace(/⟦link⟧/g, SLOT.link[lang])
    .trim();
  const [already, hello] = HELLO[lang];
  if (first && !already.test(t)) t = hello + (lang === 'ru' ? t.replace(/^Здравствуйте/, 'здравствуйте') : t);
  return t;
}

/** Russian keeps its original cache key so the already-synthesised voices stay valid. */
const cacheKey = (voiceId: string, clean: string, lang: Lang) =>
  createHash('sha256').update(`${config.TTS_MODEL}|v2|${voiceId}|${clean}${lang === 'ru' ? '' : `|${lang}`}`).digest('hex');

async function requestTts(clean: string, voiceId: string, lang: Lang | null): Promise<Response> {
  return fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_64`, {
    method: 'POST',
    signal: AbortSignal.timeout(30_000),
    headers: { 'xi-api-key': config.ELEVENLABS_API_KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text: clean,
      model_id: config.TTS_MODEL,
      ...(lang ? { language_code: lang } : {}),
      // Lower stability + more style = live, slightly hurried phone delivery instead of narration.
      voice_settings: { stability: 0.3, similarity_boost: 0.75, style: 0.35, use_speaker_boost: true, speed: 1.06 },
    }),
  });
}

const inflight = new Map<string, Promise<Buffer>>();

export async function synth(text: string, voiceId: string, first = false, lang: Lang = 'ru'): Promise<Buffer> {
  const clean = speakable(text, first, lang);
  const key = cacheKey(voiceId, clean, lang);
  const file = join(DIR, `${key}.mp3`);
  if (existsSync(file)) return readFileSync(file);
  const running = inflight.get(key);
  if (running) return running;
  const p = (async () => {
    let r = await requestTts(clean, voiceId, lang);
    // If the model rejects the language code (e.g. Kazakh), let it detect the language itself.
    if (r.status === 400 && lang !== 'ru') r = await requestTts(clean, voiceId, null);
    if (!r.ok) throw new Error(`elevenlabs HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const buf = Buffer.from(await r.arrayBuffer());
    writeFileSync(file, buf);
    return buf;
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/**
 * Synthesise every call line for every amount variant ahead of time (first synthesis takes ~15 s —
 * too long if someone answers right away). Sequential, skips cached lines; ~4k characters total.
 */
export async function warmAllVoices(lines: { schemeId: string; text: string; first: boolean; lang: Lang }[]): Promise<{ made: number; cached: number; failed: number }> {
  const res = { made: 0, cached: 0, failed: 0 };
  if (!ttsEnabled()) return res;
  const seen = new Set<string>();
  for (const l of lines) {
    const voice = voiceFor(l.schemeId);
    const key = cacheKey(voice, speakable(l.text, l.first, l.lang), l.lang);
    if (seen.has(key)) continue;
    seen.add(key);
    if (existsSync(join(DIR, `${key}.mp3`))) {
      res.cached++;
      continue;
    }
    try {
      await synth(l.text, voice, l.first, l.lang);
      res.made++;
    } catch (e) {
      res.failed++;
      console.warn(`[tts] warm failed: ${(e as Error).message}`);
    }
  }
  return res;
}

/** Fire-and-forget: start synthesising a scene's lines while the phone is still ringing. */
export function prefetch(lines: string[], voiceId: string, lang: Lang = 'ru') {
  if (!ttsEnabled()) return;
  lines.forEach((l, i) => void synth(l, voiceId, i === 0, lang).catch((e) => console.warn(`[tts] ${(e as Error).message}`)));
}
