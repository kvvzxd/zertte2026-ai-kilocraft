import { Link } from 'react-router';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { useSchemes, type LessonSummary } from '../lib/queries';
import { CategoryTile, categoryOf } from '../components/icons';
import { deal, stagger } from '../components/flow';
import { PageError, Spinner } from '../components/ui';
import { useI18n } from '../i18n';

export const LESSON_GROUPS: { id: 'money' | 'family' | 'state' | 'shop'; cats: string[] }[] = [
  { id: 'money', cats: ['bank', 'police', 'remote-access', 'investment'] },
  { id: 'family', cats: ['family', 'account-takeover', 'charity', 'dating'] },
  { id: 'state', cats: ['government', 'medical', 'utilities'] },
  { id: 'shop', cats: ['marketplace', 'delivery', 'prize', 'job'] },
];

/** Progress ring that winds up to the current value. */
function Ring({ value, total }: { value: number; total: number }) {
  const { d, fmt } = useI18n();
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-[76px] shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" stroke="#dbeafe" strokeWidth="7" />
        <motion.circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="#22c55e"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - value / Math.max(1, total)) }}
          transition={{ type: 'spring', stiffness: 60, damping: 16, delay: 0.2 }}
        />
      </svg>
      <div className="text-center leading-none">
        <div className="text-[20px] font-black">{value}</div>
        <div className="text-[11px] font-extrabold text-muted">{fmt(d.lessons.of, { n: total })}</div>
      </div>
    </div>
  );
}

function Tile({ l, i }: { l: LessonSummary; i: number }) {
  const { d } = useI18n();
  const c = categoryOf(l.category);
  return (
    <motion.div custom={i} variants={deal} whileHover={{ y: -3 }} whileTap={{ scale: 0.95, rotate: 0 }}>
      <Link
        to={`/lessons/${l.id}`}
        className={`relative flex h-full flex-col rounded-xl3 border-2 border-b-[6px] bg-white p-3 ${l.done ? 'border-green-200' : 'border-line'}`}
      >
        <div className="flex items-start justify-between">
          <CategoryTile category={l.category} size={46} />
          {l.done && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 15, delay: 0.3 + i * 0.05 }} className="grid size-7 place-items-center rounded-full bg-ok text-white">
              <Check size={17} strokeWidth={3.5} />
            </motion.span>
          )}
        </div>
        <div className="mt-2 truncate text-[11px] font-black uppercase tracking-wider" style={{ color: c.fg }}>
          {d.categories[l.category as keyof typeof d.categories] ?? d.categories.other}
        </div>
        {/* px font size: titles stay readable in 2 columns even in large-text mode; hyphenate, don't cut. */}
        <div lang="ru" className="mt-0.5 line-clamp-5 text-[15px] leading-[1.3] font-extrabold break-words hyphens-auto">
          {l.title}
        </div>
      </Link>
    </motion.div>
  );
}

export function Lessons() {
  const { d } = useI18n();
  const { data: lessons, isLoading, isError } = useSchemes();
  if (isError) return <PageError />;
  if (isLoading || !lessons) return <Spinner />;
  const done = lessons.filter((l) => l.done).length;
  const grouped: { id: string; items: LessonSummary[] }[] = LESSON_GROUPS.map((g) => ({ id: g.id, items: lessons.filter((l) => g.cats.includes(l.category)) })).filter((g) => g.items.length);
  const rest = lessons.filter((l) => !LESSON_GROUPS.some((g) => g.cats.includes(l.category)));
  if (rest.length) grouped.push({ id: 'other', items: rest });
  const titleOf = (id: string) => d.lessons.groups[id as keyof typeof d.lessons.groups] ?? d.lessons.groups.other;

  return (
    <main className="safe-top px-5 pb-4">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-black">{d.lessons.title}</h1>
        <Ring value={done} total={lessons.length} />
      </header>

      {grouped.map((g) => (
        <section key={g.id} className="mt-7">
          <h2 className="mb-3 text-lg font-black">{titleOf(g.id)}</h2>
          <motion.div variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.2 }} className="grid grid-cols-2 gap-2.5 [html.large-text_&]:grid-cols-1">
            {g.items.map((l, i) => (
              <Tile key={l.id} l={l} i={i} />
            ))}
          </motion.div>
        </section>
      ))}
    </main>
  );
}
