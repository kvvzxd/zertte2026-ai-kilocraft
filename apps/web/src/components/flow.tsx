import { useI18n } from '../i18n';
// Step-by-step learning flow: one idea per screen, "Далее"/"Назад", tasks one at a time.
// Motion language: physical and cartoony — cards are dealt and flipped, answers get stamped,
// mistakes shake, numbers count up. No generic fade-ins.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type Variants } from 'motion/react';
import { X, ChevronLeft, AlertTriangle, Check, Phone, MessageCircle, Globe, Search, ExternalLink, Link2 } from 'lucide-react';
import { Mascot, type Mood } from './Mascot';

// ---------- motion primitives ----------

const SPRING = { type: 'spring', stiffness: 380, damping: 24 } as const;

export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.12 } },
};

/** Pop up with a little overshoot, like a sticker being pressed on. */
export const pop: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.85 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 420, damping: 18 } },
};

/** Cards are dealt onto the table: from below, tilted, then they settle. */
export const deal: Variants = {
  hidden: { opacity: 0, y: 60, rotate: -7, scale: 0.9 },
  show: (i: number = 0) => ({ opacity: 1, y: 0, rotate: i % 2 ? 0.6 : -0.6, scale: 1, transition: { type: 'spring', stiffness: 260, damping: 19 } }),
};

export function Stagger({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className={className}>
      {children}
    </motion.div>
  );
}

export function Pop({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={pop} className={className}>
      {children}
    </motion.div>
  );
}

/** Kicker + title for a step. */
export function StepTitle({ kicker, title, color = 'text-brand-dark' }: { kicker?: string; title: ReactNode; color?: string }) {
  return (
    <motion.div variants={pop}>
      {kicker && <div className={`text-sm font-black uppercase tracking-[0.14em] ${color}`}>{kicker}</div>}
      <h1 className={`mt-1 text-[1.65rem] font-black leading-[1.15] ${kicker ? "text-ink" : color}`}>{title}</h1>
    </motion.div>
  );
}

/** Mascot that hops (squash & stretch) each time its mood changes. */
export function HopMascot({ mood, size = 96 }: { mood: Mood; size?: number }) {
  return (
    <motion.div
      key={mood}
      initial={{ scaleY: 0.78, scaleX: 1.12, y: 10 }}
      animate={{ scaleY: [0.78, 1.1, 1], scaleX: [1.12, 0.94, 1], y: [10, -8, 0] }}
      transition={{ duration: 0.55, times: [0, 0.5, 1], ease: 'easeOut' }}
      style={{ transformOrigin: '50% 100%' }}
      className="inline-block"
    >
      <Mascot mood={mood} size={size} idle={false} />
    </motion.div>
  );
}

/** Centered page heading for tool tabs (Check, Family): the mascot on top, title and one line of lead below. */
export function PageHero({ title, lead, mood = 'happy' }: { title: string; lead?: string; mood?: Mood }) {
  return (
    <motion.header variants={pop} className="flex flex-col items-center pt-1 text-center">
      <div className="relative">
        <span className="absolute inset-x-2 bottom-1 h-4 rounded-full bg-brand/15 blur-md" aria-hidden />
        <HopMascot mood={mood} size={104} />
      </div>
      <h1 className="mt-1 text-[1.55rem] leading-tight font-black">{title}</h1>
      {lead && <p className="mt-1 max-w-[20rem] leading-snug font-semibold text-muted">{lead}</p>}
    </motion.header>
  );
}

// ---------- the flow shell ----------

export type FlowStep = {
  id: string;
  body: ReactNode;
  nextLabel?: string;
  canNext?: boolean;
  /** Shown instead of the Next label while canNext is false (e.g. "Отметьте все шаги"). */
  hint?: string;
  hideBack?: boolean;
  /** The step renders its own bottom panel (quiz). */
  ownFooter?: boolean;
};

const card: Variants = {
  enter: (dir: number) => ({ x: dir > 0 ? 90 : -90, rotate: dir > 0 ? 4 : -4, opacity: 0, scale: 0.95 }),
  center: { x: 0, rotate: 0, opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 300, damping: 27 } },
  exit: (dir: number) => ({ x: dir > 0 ? -110 : 110, rotate: dir > 0 ? -5 : 5, opacity: 0, scale: 0.94, transition: { duration: 0.2, ease: 'easeIn' } }),
};

export function StepFlow({ steps, index, onIndex, onClose }: { steps: FlowStep[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const { d } = useI18n();
  const [dir, setDir] = useState(1);
  const step = steps[index]!;
  const canNext = step.canNext !== false;
  const go = (d: number) => {
    const n = index + d;
    if (n < 0 || n >= steps.length) return;
    setDir(d);
    onIndex(n);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' && canNext && !step.ownFooter) go(1);
      if (e.key === 'ArrowLeft' && !step.hideBack) go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="fixed inset-0 z-30 mx-auto flex max-w-md flex-col bg-canvas">
      <header className="safe-top flex items-center gap-3 px-4 pb-2">
        <button onClick={onClose} aria-label={d.common.close} className="grid size-10 place-items-center rounded-full text-muted transition hover:bg-line">
          <X size={26} strokeWidth={2.8} />
        </button>
        <div className="flex flex-1 gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}>
          {steps.map((s, i) => (
            <div key={s.id} className="h-3 flex-1 overflow-hidden rounded-full bg-line">
              <motion.div
                className="h-full rounded-full bg-ok"
                initial={false}
                animate={{ width: i <= index ? '100%' : '0%' }}
                transition={{ type: 'spring', stiffness: 220, damping: 26, delay: i === index ? 0.1 : 0 }}
              />
            </div>
          ))}
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden">
        <AnimatePresence custom={dir} mode="popLayout" initial={false}>
          <motion.section
            key={step.id}
            custom={dir}
            variants={card}
            initial="enter"
            animate="center"
            exit="exit"
            className="absolute inset-0 overflow-y-auto px-5 pt-3 pb-6"
          >
            {step.body}
          </motion.section>
        </AnimatePresence>
      </main>

      {!step.ownFooter && (
        <footer className="safe-bottom flex gap-3 border-t-2 border-line bg-white px-4 pt-3">
          {!step.hideBack && index > 0 && (
            <button onClick={() => go(-1)} aria-label={d.common.back} className="btn shrink-0 border-2 border-b-[5px] border-line bg-white px-4 text-muted">
              <ChevronLeft size={26} strokeWidth={3} />
            </button>
          )}
          <button disabled={!canNext} onClick={() => go(1)} className="btn flex-1 border-ok-dark bg-ok text-white disabled:border-line disabled:bg-line disabled:text-muted">
            {canNext ? (step.nextLabel ?? d.common.next) : (step.hint ?? d.common.next)}
          </button>
        </footer>
      )}
    </div>
  );
}

// ---------- "find the trick" phone message ----------

type Flag = { quote: string; why: string };

const CHANNEL = {
  sms: { icon: MessageCircle, head: 'bg-slate-700' },
  chat: { icon: MessageCircle, head: 'bg-[#1f7a6c]' },
  call: { icon: Phone, head: 'bg-slate-800' },
  page: { icon: Globe, head: 'bg-emerald-700' },
} as const;

type Part = string | { q: string };

const TONE = {
  danger: {
    bg: '#fecaca',
    bg0: 'rgba(254,202,202,0)',
    dot: '#ef4444',
    found: 'font-bold text-danger-dark underline decoration-danger decoration-2 underline-offset-4',
    card: 'border-red-200 bg-red-50',
    quote: 'text-danger-dark',
  },
  safe: {
    bg: '#bbf7d0',
    bg0: 'rgba(187,247,208,0)',
    dot: '#22c55e',
    found: 'font-bold text-ok-dark underline decoration-ok decoration-2 underline-offset-4',
    card: 'border-green-200 bg-green-50',
    quote: 'text-ok-dark',
  },
} as const;

/**
 * Places each flag on its first occurrence that does not overlap an already placed one, line by line,
 * in the order given (the server sends them in reading order). Works on the raw lines, before the link
 * token is turned into a word, so a flag that quotes a link still matches. Returns the split lines and
 * the flags that really became tappable — "found N of M" and "Next" are counted from that list only.
 */
export function layoutFlags(lines: string[], flags: Flag[]): { parts: Part[][]; placed: Flag[] } {
  const spans: { start: number; end: number; q: string }[][] = lines.map(() => []);
  const placed: Flag[] = [];
  for (const f of flags) {
    if (!f.quote || placed.some((p) => p.quote === f.quote)) continue;
    let done = false;
    for (let li = 0; li < lines.length && !done; li++) {
      const line = lines[li]!;
      for (let at = line.indexOf(f.quote); at >= 0 && !done; at = line.indexOf(f.quote, at + 1)) {
        const end = at + f.quote.length;
        if (spans[li]!.some((s) => at < s.end && end > s.start)) continue;
        spans[li]!.push({ start: at, end, q: f.quote });
        placed.push(f);
        done = true;
      }
    }
  }
  const parts = lines.map((line, li) => {
    const out: Part[] = [];
    let pos = 0;
    for (const s of spans[li]!.sort((a, b) => a.start - b.start)) {
      if (s.start > pos) out.push(line.slice(pos, s.start));
      out.push({ q: s.q });
      pos = s.end;
    }
    if (pos < line.length) out.push(line.slice(pos));
    return out;
  });
  return { parts, placed };
}

/** The flags a PhoneMessage will actually show as tappable — use its length for "Next". */
export const tappableFlags = (lines: string[], flags: Flag[]) => layoutFlags(lines, flags).placed;

/**
 * `hints={false}` hides the dotted underline until the player asks for a hint (landing: the task must
 * not come pre-solved). Lessons keep the hints on: they are for seniors on their first try.
 */
export function PhoneMessage({
  sender,
  channel,
  lines,
  flags,
  onFound,
  hints = true,
  tone = 'danger',
}: {
  sender: string;
  channel: keyof typeof CHANNEL;
  lines: string[];
  flags: Flag[];
  onFound?: (n: number) => void;
  hints?: boolean;
  /** `safe`: the marks show why a genuine message is fine (P1), in green instead of red. */
  tone?: 'danger' | 'safe';
}) {
  const T = TONE[tone];
  const { d, fmt } = useI18n();
  const [found, setFound] = useState<string[]>([]);
  const [active, setActive] = useState<Flag | null>(null);
  const [typing, setTyping] = useState(true);
  const [showHints, setShowHints] = useState(hints);
  const ch = CHANNEL[channel] ?? CHANNEL.sms;
  const Icon = ch.icon;
  const layout = useMemo(() => layoutFlags(lines, flags), [lines, flags]);
  const shown = layout.placed;
  // The link token looks like a link, not like the word "link" left over from a template.
  const withLinks = (s: string): ReactNode[] =>
    s.split('⟦link⟧').flatMap((chunk, i) => [
      ...(i > 0
        ? [
            <span key={`l${i}`} className="font-semibold whitespace-nowrap text-sky-700 underline decoration-sky-400 underline-offset-2">
              <Link2 size={13} className="mr-0.5 inline align-[-2px]" aria-hidden />
              {d.channel.link}
            </span>,
          ]
        : []),
      chunk,
    ]);

  useEffect(() => {
    const t = setTimeout(() => setTyping(false), 750);
    return () => clearTimeout(t);
  }, []);

  function tap(q: string) {
    const f = flags.find((x) => x.quote === q)!;
    setActive(f);
    if (!found.includes(q)) {
      const next = [...found, q];
      setFound(next);
      onFound?.(next.length);
    }
  }

  return (
    <div>
      <motion.div variants={pop} className="mx-auto w-full overflow-hidden rounded-[1.6rem] border-[6px] border-ink bg-[#efeae2] shadow-[0_8px_0_#cbd5e1]">
        <div className={`flex items-center gap-2 px-3 py-2 text-white ${ch.head}`}>
          <span className="grid size-8 place-items-center rounded-full bg-white/20">
            <Icon size={16} />
          </span>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-extrabold">{sender}</div>
            <div className="text-xs opacity-80">{d.channel[channel] ?? d.channel.sms}</div>
          </div>
        </div>
        <div className="min-h-28 space-y-2 p-3">
          {typing ? (
            <div className="flex w-16 gap-1 rounded-2xl rounded-bl-md bg-white px-4 py-3">
              {[0, 1, 2].map((i) => (
                <motion.span key={i} className="size-2 rounded-full bg-slate-400" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.12 }} />
              ))}
            </div>
          ) : (
            layout.parts.map((line, li) => (
              <motion.p
                key={li}
                initial={{ scale: 0.6, opacity: 0, originX: 0, originY: 1 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ ...SPRING, delay: li * 0.25 }}
                className="max-w-[94%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-[15px] leading-[1.5]"
              >
                {line.map((part, i) =>
                  typeof part === 'string' ? (
                    <span key={i}>{withLinks(part)}</span>
                  ) : (
                    // A real inline span, not a <button>: a button is always an atomic inline box, so it left a gap
                    // before the following "." and let the line break between it and the ":" after it.
                    <motion.span
                      key={i}
                      role="button"
                      tabIndex={0}
                      onClick={() => tap(part.q)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          tap(part.q);
                        }
                      }}
                      animate={found.includes(part.q) ? { backgroundColor: T.bg } : { backgroundColor: T.bg0 }}
                      className={`-mx-0.5 cursor-pointer rounded px-0.5 box-decoration-clone ${
                        found.includes(part.q)
                          ? T.found
                          : showHints
                            ? 'font-bold underline decoration-slate-400 decoration-dotted decoration-2 underline-offset-4'
                            : ''
                      }`}
                    >
                      {withLinks(part.q)}
                    </motion.span>
                  ),
                )}
              </motion.p>
            ))
          )}
        </div>
      </motion.div>

      {shown.length > 0 && (
        <motion.div variants={pop} className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 font-extrabold text-muted">
          <Search size={18} strokeWidth={2.8} className="shrink-0" />
          {/* The count stays on one line; on a narrow screen the dots move under it instead. */}
          <span className="whitespace-nowrap">
            {fmt(tone === 'safe' ? d.result.safeFound : d.lesson.found, { n: found.length, total: shown.length })}
          </span>
          {!showHints && found.length < shown.length && (
            <button onClick={() => setShowHints(true)} className="cursor-pointer text-[0.85rem] text-brand underline underline-offset-2">
              {d.lesson.hint}
            </button>
          )}
          <span className="ml-auto flex gap-1">
            {shown.map((f) => (
              <motion.span key={f.quote} className="size-3 rounded-full" animate={{ backgroundColor: found.includes(f.quote) ? T.dot : '#dbeafe', scale: found.includes(f.quote) ? [1, 1.6, 1] : 1 }} />
            ))}
          </span>
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        {active && (
          <motion.div
            key={active.quote}
            initial={{ y: 24, opacity: 0, rotate: -2 }}
            animate={{ y: 0, opacity: 1, rotate: 0, transition: SPRING }}
            exit={{ y: -10, opacity: 0, transition: { duration: 0.12 } }}
            className={`sticky bottom-0 z-10 mt-3 rounded-xl3 border-2 border-b-[5px] p-4 shadow-[0_-8px_24px_rgba(244,250,255,0.9)] ${T.card}`}
          >
            <div className={`font-black ${T.quote}`}>«{active.quote.replaceAll('⟦link⟧', d.channel.link)}»</div>
            <div className="mt-1 font-semibold text-ink">{active.why}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------- red flag cards ----------

export function FlagCards({ flags }: { flags: { text: string; why: string }[] }) {
  return (
    <motion.ul variants={stagger} initial="hidden" animate="show" className="mt-5 space-y-3">
      {flags.map((f, i) => (
        <motion.li key={f.text} custom={i} variants={deal} className="flex gap-3 rounded-xl3 border-2 border-b-[5px] border-red-200 bg-white p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-[30%] bg-red-100 text-danger" style={{ boxShadow: 'inset 0 -3px 0 #fca5a5' }}>
            <AlertTriangle size={22} strokeWidth={2.6} />
          </span>
          <div>
            <div className="text-[1.05rem] font-extrabold leading-snug">{f.text}</div>
            <div className="mt-1 font-semibold leading-snug text-muted">{f.why}</div>
          </div>
        </motion.li>
      ))}
    </motion.ul>
  );
}

// ---------- tap-to-confirm checklist ----------

export function Checklist({ items, onAllDone }: { items: string[]; onAllDone?: (done: boolean) => void }) {
  const [done, setDone] = useState<boolean[]>(() => items.map(() => false));
  function toggle(i: number) {
    const next = done.map((d, j) => (j === i ? !d : d));
    setDone(next);
    onAllDone?.(next.every(Boolean));
  }
  return (
    <motion.ol variants={stagger} initial="hidden" animate="show" className="mt-5 space-y-2.5">
      {items.map((t, i) => (
        <motion.li key={i} variants={pop}>
          <motion.button
            onClick={() => toggle(i)}
            whileTap={{ scaleY: 0.93, scaleX: 1.02 }}
            initial={false}
            style={{ backgroundColor: "#ffffff", borderColor: "#dbeafe" }}
            animate={{ backgroundColor: done[i] ? '#f0fdf4' : '#ffffff', borderColor: done[i] ? '#86efac' : '#dbeafe' }}
            className="flex w-full items-start gap-3 rounded-xl3 border-2 border-b-[5px] p-3.5 text-left"
          >
            <span className={`relative mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border-[3px] ${done[i] ? 'border-ok bg-ok' : 'border-line bg-white'}`}>
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
                <motion.path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ pathLength: done[i] ? 1 : 0 }} transition={{ duration: 0.28 }} />
              </svg>
            </span>
            <span className={`font-bold leading-snug ${done[i] ? 'text-ok-dark' : 'text-ink'}`}>{t}</span>
          </motion.button>
        </motion.li>
      ))}
    </motion.ol>
  );
}

export function FactNote({ facts }: { facts: { id: string; text: string; source_url: string; source_title: string }[] }) {
  if (!facts.length) return null;
  const f = facts[0]!;
  return (
    <motion.div variants={pop} className="mt-4 rounded-xl3 bg-brand-soft p-3.5">
      <div className="font-bold text-brand-dark">{f.text}</div>
      <a href={f.source_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-muted underline">
        <ExternalLink size={13} /> {f.source_title}
      </a>
    </motion.div>
  );
}

// ---------- one quiz question with instant feedback ----------

const LETTERS: Record<string, string[]> = { ru: ['А', 'Б', 'В', 'Г'], kk: ['А', 'Ә', 'Б', 'В'], en: ['A', 'B', 'C', 'D'] };

export function QuizStep({
  number,
  total,
  q,
  options,
  check,
  onNext,
  nextLabel,
}: {
  number: number;
  total: number;
  q: string;
  options: string[];
  check: (answer: number) => Promise<{ ok: boolean; correct: number }>;
  onNext: (ok: boolean) => void;
  nextLabel?: string;
}) {
  const { d, fmt, lang } = useI18n();
  const [sel, setSel] = useState<number | null>(null);
  const [res, setRes] = useState<{ ok: boolean; correct: number } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (sel === null) return;
    setBusy(true);
    try {
      setRes(await check(sel));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col pb-48">
      <Stagger>
        <StepTitle kicker={fmt(d.lesson.task, { n: number, total })} title={q} />
        <div className="mt-5 space-y-3">
          {options.map((o, i) => {
            const isCorrect = res && i === res.correct;
            const isWrong = res && i === sel && !res.ok;
            return (
              <motion.button
                key={i}
                variants={pop}
                disabled={Boolean(res)}
                onClick={() => setSel(i)}
                animate={isWrong ? { x: [0, -12, 12, -8, 8, 0], transition: { duration: 0.45 } } : isCorrect ? { scale: [1, 1.04, 1] } : {}}
                className={`flex w-full items-center gap-3 rounded-xl3 border-2 border-b-[5px] p-3.5 text-left font-bold transition-colors ${
                  isCorrect ? 'border-ok bg-green-50' : isWrong ? 'border-danger bg-red-50' : sel === i ? 'border-brand bg-brand-soft' : 'border-line bg-white'
                }`}
              >
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl border-2 font-black ${sel === i || isCorrect ? 'border-current' : 'border-line text-muted'}`}>
                  {isCorrect ? (
                    <motion.span initial={{ scale: 2, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
                      <Check size={20} strokeWidth={3.5} className="text-ok" />
                    </motion.span>
                  ) : (
                    LETTERS[lang]![i]
                  )}
                </span>
                <span className="flex-1 leading-snug">{o}</span>
              </motion.button>
            );
          })}
        </div>
      </Stagger>

      <div className="mt-auto" />
      {/* Bottom panel: "Проверить" → slides into a verdict sheet with "Далее". */}
      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md">
        <AnimatePresence mode="wait">
          {!res ? (
            <motion.div key="check" exit={{ opacity: 0 }} className="safe-bottom border-t-2 border-line bg-white px-4 pt-3">
              <button disabled={sel === null || busy} onClick={submit} className="btn w-full border-ok-dark bg-ok text-white disabled:border-line disabled:bg-line disabled:text-muted">
                {busy ? d.common.checking : d.common.check}
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="verdict"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className={`safe-bottom rounded-t-[1.75rem] px-5 pt-5 ${res.ok ? 'bg-green-100' : 'bg-red-100'}`}
            >
              <div className="flex items-center gap-3">
                <HopMascot mood={res.ok ? 'proud' : 'sad'} size={64} />
                <div>
                  <div className={`text-2xl font-black ${res.ok ? 'text-ok-dark' : 'text-danger-dark'}`}>{res.ok ? d.lesson.right : d.lesson.wrong}</div>
                  {!res.ok && <div className="font-bold text-danger-dark">{fmt(d.lesson.correctIs, { answer: options[res.correct] ?? '' })}</div>}
                </div>
              </div>
              <button onClick={() => onNext(res.ok)} className={`btn mt-4 w-full text-white ${res.ok ? 'border-ok-dark bg-ok' : 'border-danger-dark bg-danger'}`}>
                {nextLabel ?? d.common.next}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ---------- finish ----------

export function CountUp({ to, className = '' }: { to: number; className?: string }) {
  const v = useMotionValue(0);
  const rounded = useTransform(v, (x) => Math.round(x));
  const [text, setText] = useState('0');
  useEffect(() => rounded.on('change', (x) => setText(String(x))), [rounded]);
  useEffect(() => {
    const c = animate(v, to, { duration: 1.1, ease: [0.2, 0.8, 0.2, 1], delay: 0.35 });
    return () => c.stop();
  }, [to, v]);
  return <span className={className}>{text}</span>;
}

/** Brand-coloured shapes bursting out from behind the mascot. */
export function Burst() {
  const colors = ['#fbbf24', '#22c55e', '#0ea5e9', '#f97316', '#ec4899'];
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        const r = 120 + (i % 3) * 22;
        return (
          <motion.span
            key={i}
            className={i % 3 === 0 ? 'absolute size-3 rotate-45' : 'absolute size-2.5 rounded-full'}
            style={{ background: colors[i % colors.length] }}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
            animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: [0, 1.3, 0.8], opacity: [1, 1, 0] }}
            transition={{ duration: 0.9, delay: 0.15, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}
