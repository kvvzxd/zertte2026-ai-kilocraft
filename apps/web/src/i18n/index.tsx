import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ru, type Dict } from './ru';
import { en } from './en';
import { kk } from './kk';
import { typoDeep } from '../lib/typo';

export type Lang = 'ru' | 'kk' | 'en';
export const LANGS: Lang[] = ['kk', 'ru', 'en'];
// No-break spaces after short words, once at load (lib/typo.ts).
const DICTS: Record<Lang, Dict> = { ru: typoDeep(ru), en: typoDeep(en), kk: typoDeep(kk) };
const KEY = 'saqbol.lang';

/** Guests: saved choice → browser language → Russian. Signed-in users: profile.lang wins (LangSync). */
function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'ru' || saved === 'kk' || saved === 'en') return saved;
  } catch {
    /* storage blocked */
  }
  const nav = (navigator.language || 'ru').slice(0, 2);
  return nav === 'kk' ? 'kk' : nav === 'en' ? 'en' : 'ru';
}

let currentLang: Lang = initialLang();
/** For non-React code (fetch wrapper sends it to the server as X-Lang). */
export const getLang = () => currentLang;

type Ctx = { lang: Lang; setLang: (l: Lang) => void; d: Dict };
const LangContext = createContext<Ctx | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(currentLang);
  const setLang = useCallback((l: Lang) => {
    currentLang = l;
    try {
      localStorage.setItem(KEY, l);
    } catch {
      /* not critical */
    }
    setLangState(l);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const value = useMemo(() => ({ lang, setLang, d: DICTS[lang] }), [lang, setLang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

/** Fills {name} placeholders. */
export function fmt(s: string, vars?: Record<string, string | number>): string {
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : s;
}

// Many browsers (Chromium included) ship no Kazakh date data: Intl with 'kk-KZ' prints "M11 17, Tue".
// Kazakh dates are therefore built by hand.
const KK_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
const KK_DAYS = ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'];
const TZ = 'Asia/Almaty';

/** "17 ноября, 14:30" / "вт, 17 ноября" in the UI language, Almaty time. */
export function formatDate(date: Date, lang: Lang, { weekday = false, time = false }: { weekday?: boolean; time?: boolean } = {}): string {
  if (lang !== 'kk') {
    return date.toLocaleString(lang === 'en' ? 'en-GB' : 'ru-RU', {
      timeZone: TZ,
      day: 'numeric',
      month: 'long',
      ...(weekday ? { weekday: 'short' } : {}),
      ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
    });
  }
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday!);
  let s = `${Number(parts.day)} ${KK_MONTHS[Number(parts.month) - 1]}`;
  if (weekday) s += `, ${KK_DAYS[dow]}`;
  if (time) s += `, ${parts.hour}:${parts.minute}`;
  return s;
}

export function useI18n() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useI18n outside LangProvider');
  const { lang, setLang, d } = ctx;
  const locale = lang === 'kk' ? 'kk-KZ' : lang === 'en' ? 'en-GB' : 'ru-RU';
  const date = (x: Date, opts?: { weekday?: boolean; time?: boolean }) => formatDate(x, lang, opts);
  return { lang, setLang, d, fmt, locale, date };
}
