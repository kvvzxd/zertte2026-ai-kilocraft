import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { readClipboard } from '../lib/native';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ClipboardPaste, ShieldAlert, ShieldCheck, ShieldQuestion, ChevronDown, BookOpen, Lock, Flag, ScanSearch, X, Link2, KeyRound, Timer, Share2, RotateCcw, Lightbulb, Info } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { Highlight } from '../components/Learn';
import { HopMascot, pop, stagger } from '../components/flow';
import { Button, Notice, Sheet } from '../components/ui';
import { useI18n } from '../i18n';

type Risk = 'low' | 'medium' | 'high';
type CheckResult = {
  risk: Risk;
  scheme: { id: string; title: string } | null;
  red_flags: { quote: string; why: string }[];
  signals: string[];
  advice: string;
  what_to_do: string[];
  latency_ms: number;
  layers: {
    rules: { risk: Risk; signals: number };
    retrieval: { risk: Risk; scam_share: number; top_similarity: number; top_scheme: string | null } | null;
    llm: { risk: Risk; scheme: string } | null;
  };
};

const MAX = 2000;
const RISK = {
  high: { card: 'bg-red-50 border-red-300', title: 'text-danger-dark', bar: 'bg-danger', icon: ShieldAlert, mood: 'shocked' as const, level: 3 },
  medium: { card: 'bg-amber-50 border-amber-300', title: 'text-gold-dark', bar: 'bg-gold', icon: ShieldQuestion, mood: 'alert' as const, level: 2 },
  low: { card: 'bg-green-50 border-green-300', title: 'text-ok-dark', bar: 'bg-ok', icon: ShieldCheck, mood: 'happy' as const, level: 1 },
};
const LOOK_ICONS = [Link2, KeyRound, Timer];

/** Shown while the three layers run, so a ~3 s wait reads as work, not a hang. */
function Scanning() {
  const { d } = useI18n();
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, d.check.steps.length - 1)), 900);
    return () => clearInterval(t);
  }, [d.check.steps.length]);
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card flex items-center justify-center gap-4 px-6 pt-4 pb-6">
      <motion.div animate={{ rotate: [0, -8, 8, 0] }} transition={{ duration: 0.8, repeat: Infinity }}>
        <HopMascot mood="alert" size={60} />
      </motion.div>
      <ul className="space-y-1.5">
        {d.check.steps.map((s, i) => (
          <li key={i} className={`flex items-center gap-2 text-sm font-bold transition ${i <= step ? 'text-ink' : 'text-muted/50'}`}>
            {i < step ? (
              <ShieldCheck size={18} className="shrink-0 text-ok" />
            ) : i === step ? (
              <span className="size-[18px] shrink-0 animate-spin rounded-full border-[3px] border-brand-soft border-t-brand" />
            ) : (
              <span className="size-[18px] shrink-0 rounded-full border-2 border-line" />
            )}
            {s}
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

export function Check() {
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const { d, fmt } = useI18n();
  const [text, setText] = useState('');
  const [result, setResult] = useState<CheckResult | null>(null);
  const [checked, setChecked] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [why, setWhy] = useState(false);
  const [look, setLook] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Web Share Target (W4): Android "Share → SaqBol" lands here with ?text=…
  useEffect(() => {
    const shared = [params.get('title'), params.get('text'), params.get('url')].filter(Boolean).join('\n');
    if (shared) setText(shared);
  }, [params]);

  useEffect(() => {
    if (result) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  }, [result]);

  async function paste() {
    try {
      setText((await readClipboard()).slice(0, MAX));
      setError(null);
    } catch {
      setError(d.check.pasteFailed);
    }
  }

  function reset() {
    setText('');
    setResult(null);
    setError(null);
    setWhy(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => inputRef.current?.focus(), 300);
  }

  async function run() {
    setBusy(true);
    setError(null);
    setResult(null);
    setWhy(false);
    try {
      const r = await api<CheckResult>('/api/check', { body: { text } });
      setResult(r);
      setChecked(text);
      void qc.invalidateQueries({ queryKey: ['me'] });
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? d.check.tooMany : d.check.failed);
    } finally {
      setBusy(false);
    }
  }

  const meta = result ? RISK[result.risk] : null;
  const r = (k: Risk) => d.check.risk[k];
  const idle = !result && !busy;

  return (
    <motion.main
      variants={stagger}
      initial="hidden"
      animate="show"
      // Idle: the input sits in the middle of the screen and a quiet footer at the bottom, no scrolling.
      // Once a check runs the page flows from the top, so the verdict below can scroll.
      className={`safe-top flex flex-col px-5 ${idle ? 'min-h-[calc(100dvh-7rem)] pb-3' : 'pb-6'}`}
    >
      <div className={`space-y-2.5 ${idle ? 'my-auto py-1' : ''}`}>
        {/* No lead line: the placeholder in the box already says what to do. */}
        <motion.header variants={pop} className={`flex items-center gap-3 ${idle ? 'justify-center' : ''}`}>
          <div className="shrink-0 rounded-full bg-white p-0.5 shadow-sm">
            <HopMascot mood={busy ? 'alert' : 'happy'} size={46} />
          </div>
          <h1 className="min-w-0 text-[1.4rem] leading-tight font-black">{d.check.title}</h1>
        </motion.header>

        {/* Composer: text area with its own toolbar, like a messenger input. */}
        <motion.div variants={pop} className="card overflow-hidden focus-within:border-brand">
          <textarea
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            maxLength={MAX}
            placeholder={d.check.placeholder}
            aria-label={d.check.title}
            className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[1.05rem] leading-snug outline-none placeholder:text-muted/70"
          />
          <div className="flex items-center gap-2 border-t-2 border-line bg-sky-50/60 px-2.5 py-2">
            <Button size="sm" variant="soft" onClick={paste}>
              <ClipboardPaste size={18} /> {d.check.paste}
            </Button>
            {text && (
              <button onClick={reset} className="flex min-h-10 items-center gap-1 rounded-xl px-2 text-sm font-extrabold text-muted hover:bg-white" aria-label={d.check.clear}>
                <X size={17} strokeWidth={2.8} />
              </button>
            )}
            {/* The counter only matters near the limit; an SMS never gets close, so it stays hidden. */}
            {text.length > MAX / 2 && (
              <span className={`ml-auto shrink-0 pr-1 text-xs font-bold tabular-nums ${text.length > MAX * 0.9 ? 'text-danger-dark' : 'text-muted'}`}>
                {text.length}/{MAX}
              </span>
            )}
          </div>
        </motion.div>

        {/* Full width: in large-text mode it would not fit beside "Paste". */}
        <motion.div variants={pop}>
          <Button block disabled={busy || text.trim().length < 5} onClick={run}>
            <ScanSearch size={22} /> {busy ? d.common.checking : d.common.check}
          </Button>
        </motion.div>

        {error && <Notice tone="danger">{error}</Notice>}

        {busy && <Scanning />}

        {/* Examples: one light row under the button, not a section of its own. */}
        {idle && (
          <motion.div variants={pop} className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2">
            <span className="mr-0.5 text-[0.9rem] font-bold text-muted">{d.check.examplesLead}</span>
            {d.check.examples.map((ex) => (
              <button
                key={ex.label}
                onClick={() => {
                  setText(ex.text);
                  setError(null);
                }}
                className="rounded-full bg-white px-3 py-1 text-[0.9rem] font-bold text-brand-dark ring-2 ring-line transition hover:ring-brand active:translate-y-px"
              >
                {ex.label}
              </button>
            ))}
          </motion.div>
        )}
      </div>

      {/* Quiet footer: one link. What is checked, sharing from SMS and the privacy note open in a sheet. */}
      {idle && (
        <motion.footer variants={pop} className="flex justify-center pt-2">
          <button onClick={() => setLook(true)} className="flex items-center gap-1.5 text-[0.88rem] font-extrabold text-brand-dark underline decoration-brand/40 decoration-2 underline-offset-4">
            <Info size={16} strokeWidth={2.8} className="shrink-0" /> {d.check.lookTitle}
          </button>
        </motion.footer>
      )}

      {/* What the checker looks at, the Android share tip and the full privacy note: one tap away. */}
      <Sheet open={look} onClose={() => setLook(false)} title={d.check.lookTitle}>
        <ul className="space-y-2.5">
          {d.check.look.map((t, i) => {
            const Icon = LOOK_ICONS[i] ?? Flag;
            return (
              <li key={i} className="flex items-center gap-3 font-semibold">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-red-50 text-danger">
                  <Icon size={19} strokeWidth={2.5} />
                </span>
                <span className="leading-snug">{t}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 flex items-start gap-2 rounded-xl2 bg-sky-50 p-3 text-sm leading-snug font-semibold text-brand-dark">
          <Share2 size={17} className="mt-0.5 shrink-0" /> {d.check.shareHint}
        </p>
        <p className="mt-2 flex items-start gap-2 rounded-xl2 bg-slate-50 p-3 text-sm leading-snug font-semibold text-muted">
          <Lock size={17} className="mt-0.5 shrink-0" /> {d.check.privacy}
        </p>
      </Sheet>

      <AnimatePresence>
        {result && meta && (
          <motion.section ref={resultRef} variants={stagger} initial="hidden" animate="show" className="scroll-mt-4 space-y-3">
            {/* Verdict with a 3-step risk meter. */}
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 20 }}
              className={`rounded-xl3 border-2 border-b-4 p-4 ${meta.card}`}
            >
              <div className="flex items-center gap-3">
                <div className="shrink-0 rounded-full bg-white p-0.5 shadow-sm">
                  <HopMascot mood={meta.mood} size={56} />
                </div>
                <div className="min-w-0 flex-1">
                  {/* Icon inline with the text, so a long word like «мошенничество» can use the full
                      width and wrap; in large-text mode it used to run past the card edge. */}
                  <div className={`text-xl leading-tight font-black [overflow-wrap:anywhere] hyphens-auto ${meta.title}`}>
                    <meta.icon className="mr-1.5 inline-block size-[1.1em] align-[-0.15em]" />
                    {d.check[result.risk]}
                  </div>
                  {result.scheme && <div className="mt-0.5 leading-snug font-bold text-ink/80">{fmt(d.check.scheme, { title: result.scheme.title })}</div>}
                </div>
              </div>
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-xs font-black tracking-wide text-muted uppercase">
                  <span>{d.check.riskLabel}</span>
                  <span className={meta.title}>{r(result.risk)}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {[1, 2, 3].map((n) => (
                    <motion.div
                      key={n}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ delay: 0.15 + n * 0.12 }}
                      className={`h-2.5 origin-left rounded-full ${n <= meta.level ? meta.bar : 'bg-white'}`}
                    />
                  ))}
                </div>
              </div>
            </motion.div>

            <motion.div variants={pop} className="card flex gap-3 p-4">
              <Lightbulb className="mt-0.5 shrink-0 text-gold-dark" />
              <p className="text-[1.02rem] leading-snug font-bold">{result.advice}</p>
            </motion.div>

            {result.red_flags.length > 0 && (
              <motion.div variants={pop} className="card p-4">
                <div className="mb-2 flex items-center gap-1.5 font-black">
                  <Flag size={18} className="text-danger" strokeWidth={2.8} /> {d.check.flagged}
                </div>
                <p className="rounded-xl2 bg-slate-100 p-3 text-[0.95rem] leading-relaxed font-semibold">
                  <Highlight text={checked} quotes={result.red_flags.map((f) => f.quote)} />
                </p>
                <ul className="mt-3 space-y-2">
                  {result.red_flags.map((f, i) => (
                    <li key={i} className="flex gap-2.5 text-[0.95rem] leading-snug font-semibold">
                      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-red-100 text-xs font-black text-danger-dark">{i + 1}</span>
                      <span>
                        <b>«{f.quote}»</b> — {f.why}
                      </span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}

            {result.what_to_do.length > 0 && (
              <motion.ol variants={stagger} className="space-y-2">
                {result.what_to_do.map((s, i) => (
                  <motion.li key={i} variants={pop} className="flex gap-3 rounded-xl2 border-2 border-b-4 border-green-200 bg-green-50 p-3 font-bold text-ok-dark">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ok text-sm text-white">{i + 1}</span>
                    <span className="pt-0.5 leading-snug">{s}</span>
                  </motion.li>
                ))}
              </motion.ol>
            )}

            <motion.div variants={pop} className={`grid gap-2 ${result.scheme ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {result.scheme && (
                <Link to={`/lessons/${result.scheme.id}`} className="btn btn-sm border-2 border-line bg-white text-brand-dark">
                  <BookOpen size={18} /> {d.check.lesson}
                </Link>
              )}
              <Button size="sm" variant="soft" onClick={reset}>
                <RotateCcw size={18} /> {d.check.again}
              </Button>
            </motion.div>

            <motion.div variants={pop} className="overflow-hidden rounded-xl2 border-2 border-line bg-white">
              <button onClick={() => setWhy((v) => !v)} className="flex w-full items-center justify-between px-4 py-3 text-[0.95rem] font-extrabold text-muted">
                {d.check.how} <ChevronDown className={`transition ${why ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence>
                {why && (
                  <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="space-y-2 overflow-hidden px-4 pb-4 text-sm font-semibold">
                    <li>
                      1. {fmt(d.check.rules, { n: result.layers.rules.signals, risk: r(result.layers.rules.risk) })}
                      {result.signals.length > 0 && <span className="text-muted"> ({result.signals.join('; ')})</span>}
                    </li>
                    {result.layers.retrieval && (
                      <li>
                        2.{' '}
                        {fmt(d.check.rag, {
                          share: Math.round(result.layers.retrieval.scam_share * 100),
                          sim: result.layers.retrieval.top_similarity,
                          risk: r(result.layers.retrieval.risk),
                        })}
                      </li>
                    )}
                    <li>3. {result.layers.llm ? fmt(d.check.llm, { risk: r(result.layers.llm.risk) }) : d.check.llmDown}</li>
                    <li className="text-muted">{fmt(d.check.floor, { s: (result.latency_ms / 1000).toFixed(1) })}</li>
                  </motion.ul>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>
    </motion.main>
  );
}
