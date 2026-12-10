import { z } from 'zod';

const csv = z
  .string()
  .default('')
  .transform((s) =>
    s
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean),
  );

const Env = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  /** 127.0.0.1 for local dev (do not expose to the LAN); 0.0.0.0 inside Docker. */
  HOST: z.string().default('127.0.0.1'),
  PUBLIC_URL: z.url().default('http://localhost:5173'),
  DATABASE_PATH: z.string().default('./data/saqbol.db'),
  CONTENT_DIR: z.string().default('../../content'),

  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET: run `npm run gen:secrets`'),
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  ADMIN_EMAILS: csv,
  /** Extra origins allowed for cookies, e.g. http://localhost:8080 for local checks of the prod stack. */
  EXTRA_ORIGINS: csv,

  VAPID_PUBLIC_KEY: z.string().default(''),
  VAPID_PRIVATE_KEY: z.string().default(''),
  VAPID_SUBJECT: z.string().default('mailto:admin@kilocraft.org'),

  OLLAMA_URL: z.url().default('http://localhost:11434'),
  LLM_MODEL: z.string().default('qwen3.5:9b'),
  EMBED_MODEL: z.string().default('qwen3-embedding:0.6b'),
  LLM_KEEP_ALIVE: z.string().default('30m'),
  /** X1: LLM calls running at once from this process (Ollama on one GPU) and strangers allowed to wait. */
  LLM_MAX_ACTIVE: z.coerce.number().int().min(1).default(1),
  LLM_MAX_QUEUED: z.coerce.number().int().min(0).default(2),

  /** P1: share of training messages that are genuine (not a scam) before per-user adaptation. */
  LEGIT_SHARE: z.coerce.number().min(0).max(0.9).default(0.4),

  // Voices for call scenes (ElevenLabs). Empty key → browser speech synthesis fallback.
  ELEVENLABS_API_KEY: z.string().default(''),
  TTS_MODEL: z.string().default('eleven_v4'),

  /** N3: Firebase service-account key for FCM (APK push), JSON or base64 of it. Empty → APK push off. */
  FIREBASE_SERVICE_ACCOUNT: z.string().default(''),
});

const parsed = Env.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment:\n' + z.prettifyError(parsed.error));
  process.exit(1);
}

export const config = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  googleEnabled: Boolean(parsed.data.GOOGLE_CLIENT_ID && parsed.data.GOOGLE_CLIENT_SECRET),
  pushEnabled: Boolean(parsed.data.VAPID_PUBLIC_KEY && parsed.data.VAPID_PRIVATE_KEY),
};

/** Origins allowed to call the API with cookies (PITFALLS X7). */
export const trustedOrigins = [
  new URL(config.PUBLIC_URL).origin,
  ...config.EXTRA_ORIGINS,
  ...(config.isProd ? [] : ['http://localhost:5173', 'http://localhost:8080']),
];
