// Same-origin JSON client. Cookies carry the session (httpOnly), so no tokens in JS.
import { getLang } from '../i18n';
import { typoDeep } from './typo';
export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`HTTP ${status}`);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
    credentials: 'same-origin',
    // X-Lang: the server answers in the UI language (lessons, verdicts, scenes).
    headers: init.body === undefined ? { 'X-Lang': getLang() } : { 'Content-Type': 'application/json', 'X-Lang': getLang() },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, data);
  // Lessons, scenes and verdicts get the same line-break typography as the UI strings. Not the admin
  // area: moderators edit those texts and must save exactly what the author wrote.
  return (path.startsWith('/api/admin') ? data : typoDeep(data)) as T;
}

export type Me = {
  user: { id: string; name: string; email: string; image: string | null; role: 'user' | 'admin' };
  profile: {
    lang: 'ru' | 'kk' | 'en';
    age_group: 'senior' | 'adult' | 'young' | null;
    attacks_enabled: boolean;
    attacks_paused_until: string | null;
    onboarded_at: string | null;
    large_text: boolean;
    quiet_start: number;
    quiet_end: number;
    max_attacks_per_day: number;
  };
  streak: { current: number; longest: number; last_day: string | null; freezes: number };
  xp: number;
  shield: number;
};

export type PublicConfig = { version: string; googleEnabled: boolean; vapidPublicKey: string | null };

export type SchemeSummary = {
  id: string;
  category: string;
  title: { ru: string; kk?: string | null };
  summary: { ru: string; kk?: string | null };
  tactics: string[];
  severity: number;
};
