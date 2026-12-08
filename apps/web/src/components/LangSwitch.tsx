import { motion } from 'motion/react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useMe } from '../lib/queries';
import { LANGS, useI18n, type Lang } from '../i18n';

const SHORT: Record<Lang, string> = { kk: 'Қаз', ru: 'Рус', en: 'Eng' };

/** Segmented language switch. Signed-in users also save it to their profile (server texts follow it). */
export function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang, d } = useI18n();
  const { data: me } = useMe();
  const qc = useQueryClient();

  async function pick(l: Lang) {
    if (l === lang) return;
    setLang(l);
    if (me) await api('/api/profile', { method: 'PATCH', body: { lang: l } }).catch(() => undefined);
    void qc.invalidateQueries(); // lessons, results and verdicts come from the server in the chosen language
  }

  return (
    <div role="radiogroup" aria-label={d.lang.label} className={`relative inline-grid grid-cols-3 rounded-full bg-line p-1 ${className}`}>
      {LANGS.map((l) => (
        <button key={l} role="radio" aria-checked={l === lang} aria-label={d.lang[l]} onClick={() => void pick(l)} className={`relative z-10 rounded-full px-3 py-1.5 text-sm font-black ${l === lang ? 'text-brand-dark' : 'text-muted'}`}>
          {l === lang && <motion.span layoutId="lang-pill" className="absolute inset-0 -z-10 rounded-full bg-white shadow" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />}
          {SHORT[l]}
        </button>
      ))}
    </div>
  );
}
