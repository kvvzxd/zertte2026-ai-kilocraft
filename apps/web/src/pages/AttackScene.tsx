import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Ban, Phone, PhoneOff, Send, X, Lock, MoreVertical, Hand } from 'lucide-react';
import { api } from '../lib/api';
import { looksLikeSecret } from '../lib/secrets';
import { LinkChip } from '../components/Learn';
import { useI18n } from '../i18n';
import { hangUpAudio, lineNoise, playLine, ring, speakFallback } from '../lib/phoneAudio';
import { PageError, Spinner } from '../components/ui';

const LINK = '⟦link⟧';

type Scene = {
  type: 'chat' | 'sms' | 'call' | 'page';
  sender: string;
  lines: string[];
  goal: string;
  choices?: { id: string; label: string }[];
  cta?: string;
  domain?: string | null;
  fields?: string[];
};
type SceneResp = { status: 'pending' | 'resolved'; scene?: Scene; chat?: { role: 'scammer' | 'user'; content: string }[]; voice?: boolean };

export function AttackScene() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { d, lang } = useI18n();
  const { data, isLoading, isError } = useQuery({ queryKey: ['scene', id, lang], queryFn: () => api<SceneResp>(`/api/attacks/${id}/scene`), staleTime: Infinity, retry: false });

  const finish = () => {
    void qc.invalidateQueries({ queryKey: ['me'] });
    void qc.invalidateQueries({ queryKey: ['inbox'] });
    nav(`/a/${id}/result`, { replace: true });
  };
  // `verdict` comes with "closed" from a chat: closing alone would be a free win on every message (P1).
  const act = async (action: string, verdict?: 'scam' | 'legit') => {
    await api(`/api/attacks/${id}/action`, { body: { action, verdict } });
    finish();
  };

  useEffect(() => {
    if (data?.status === 'resolved') nav(`/a/${id}/result`, { replace: true });
  }, [data, id, nav]);

  if (isError) return <PageError action={{ label: d.result.home, onClick: () => nav('/home', { replace: true }) }} />;
  if (isLoading || !data?.scene) return <Spinner />;
  const s = data.scene;
  if (s.type === 'call') return <CallScene id={id!} scene={s} voice={Boolean(data.voice)} onAct={act} />;
  if (s.type === 'page') return <PageScene scene={s} onAct={act} />;
  return <ChatScene id={id!} scene={s} initial={data.chat ?? []} onAct={act} onFinish={finish} />;
}

// ---------- chat / sms: the AI scammer talks ----------

function Bubble({ text, mine, sms, onLink }: { text: string; mine: boolean; sms: boolean; onLink: () => void }) {
  const { d } = useI18n();
  const parts = text.split(LINK);
  return (
    <motion.div initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-[1.05rem] leading-snug shadow-sm ${
          mine ? 'rounded-br-md bg-[#d9fdd3] text-ink' : sms ? 'rounded-bl-md bg-slate-200 text-ink' : 'rounded-bl-md bg-white text-ink'
        }`}
      >
        {parts.map((p, i) => (
          <span key={i}>
            {p}
            {i < parts.length - 1 && <LinkChip onClick={onLink} label={d.scene.openLink} />}
          </span>
        ))}
      </div>
    </motion.div>
  );
}


function ChatScene({
  id,
  scene,
  initial,
  onAct,
  onFinish,
}: {
  id: string;
  scene: Scene;
  initial: { role: 'scammer' | 'user'; content: string }[];
  onAct: (a: string, verdict?: 'scam' | 'legit') => void;
  onFinish: () => void;
}) {
  const { d } = useI18n();
  const [msgs, setMsgs] = useState(initial);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [warn, setWarn] = useState(false);
  const [asking, setAsking] = useState(false); // "what do you think this was?" before the chat closes
  const list = useRef<HTMLDivElement>(null);
  const sms = scene.type === 'sms';

  // Scroll only the message list (scrollIntoView also scrolled the window and hid the header).
  // Braces matter: an expression-bodied effect returning a Promise crashed React.
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [msgs, typing]);

  async function send(t: string) {
    const body = t.trim();
    if (!body || typing) return;
    // S1: a real secret never leaves the device — the attack ends right here.
    if (looksLikeSecret(body)) {
      setWarn(true);
      setTimeout(() => onAct('shared_secret'), 1400);
      return;
    }
    setText('');
    setMsgs((m) => [...m, { role: 'user', content: body }]);
    setTyping(true);
    try {
      const r = await api<{ outcome: string | null; reply?: string }>(`/api/attacks/${id}/reply`, { body: { text: body } });
      if (r.outcome && !r.reply) return onFinish();
      // A short human-like pause makes the other side feel real (S5).
      await new Promise((res) => setTimeout(res, 500));
      if (r.reply) setMsgs((m) => [...m, { role: 'scammer', content: r.reply! }]);
      // A genuine sender answers once and the talk is over: let the answer be read, then the review.
      if (r.outcome) {
        setTyping(false);
        await new Promise((res) => setTimeout(res, 1800));
        return onFinish();
      }
    } finally {
      setTyping(false);
    }
  }

  return (
    <div className="fixed inset-0 mx-auto flex max-w-md flex-col bg-[#efeae2]">
      <header className={`safe-top flex items-center gap-2 px-3 pb-3 text-white ${sms ? 'bg-slate-700' : 'bg-[#1f7a6c]'}`}>
        <button onClick={() => setAsking(true)} className="-m-1 shrink-0 rounded-full p-1" aria-label={d.scene.closeChat}>
          <ArrowLeft />
        </button>
        <div className="grid size-11 shrink-0 place-items-center rounded-full bg-white/25 text-xl font-black">{scene.sender.slice(0, 1)}</div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate font-extrabold">{scene.sender}</div>
          <div className="text-sm opacity-80">{typing ? d.scene.typing : sms ? 'SMS' : d.scene.online}</div>
        </div>
        <button onClick={() => onAct('blocked')} className="flex shrink-0 flex-col items-center rounded-xl bg-white/15 px-2.5 py-1 text-[11px] font-extrabold" aria-label={d.scene.blockFull}>
          <Ban size={20} /> {d.scene.block}
        </button>
        <MoreVertical aria-hidden className="shrink-0 opacity-70" />
      </header>

      <div ref={list} className="flex-1 space-y-2 overflow-y-auto px-3 py-4">
        {msgs.map((m, i) => (
          <Bubble key={i} text={m.content} mine={m.role === 'user'} sms={sms} onLink={() => onAct('click_link')} />
        ))}
        <AnimatePresence>
          {typing && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex w-16 gap-1 rounded-2xl bg-white px-4 py-3">
              {[0, 1, 2].map((i) => (
                <motion.span key={i} className="size-2 rounded-full bg-slate-400" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {warn && (
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mx-3 mb-2 rounded-xl2 bg-danger p-3 text-center font-black text-white">
            <Hand className="mr-1.5 inline" size={20} strokeWidth={2.6} /> {d.scene.stop}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {asking && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 mx-auto flex max-w-md items-end bg-black/40" onClick={() => setAsking(false)}>
            <motion.div
              initial={{ y: 60 }}
              animate={{ y: 0 }}
              exit={{ y: 60 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={d.scene.verdictTitle}
              className="safe-bottom w-full space-y-3 rounded-t-3xl bg-white px-5 pt-5"
            >
              <div className="text-center text-xl font-black text-ink">{d.scene.verdictTitle}</div>
              <button onClick={() => onAct('closed', 'scam')} className="btn w-full border-danger-dark bg-danger text-white">
                {d.scene.verdictScam}
              </button>
              <button onClick={() => onAct('closed', 'legit')} className="btn w-full border-ok-dark bg-ok text-white">
                {d.scene.verdictLegit}
              </button>
              <button onClick={() => setAsking(false)} className="w-full py-3 font-bold text-muted">
                {d.scene.verdictCancel}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-2">
        {d.scene.quick.map((q) => (
          <button key={q} onClick={() => send(q)} disabled={typing} className="shrink-0 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold text-slate-700">
            {q}
          </button>
        ))}
      </div>
      <form
        className="safe-bottom flex items-center gap-2 bg-[#efeae2] px-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={d.scene.message}
          maxLength={400}
          autoComplete="off"
          className="h-12 min-w-0 flex-1 rounded-full border-0 bg-white px-4 text-lg outline-none"
        />
        <button type="submit" disabled={!text.trim() || typing} className="grid size-12 shrink-0 place-items-center rounded-full bg-[#1f7a6c] text-white disabled:opacity-50" aria-label={d.scene.send}>
          <Send size={22} />
        </button>
      </form>
    </div>
  );
}

// ---------- incoming call ----------

function CallScene({ id, scene, voice, onAct }: { id: string; scene: Scene; voice: boolean; onAct: (a: string) => void }) {
  const { d } = useI18n();
  const [answered, setAnswered] = useState(false);
  const [started, setStarted] = useState(0); // lines whose subtitles are visible
  const [done, setDone] = useState(false); // caller finished talking → show choices
  const [seconds, setSeconds] = useState(0);
  const alive = useRef(true);
  const subs = useRef<HTMLDivElement>(null);

  // Keep the newest subtitle in view: on a 390×844 phone the second line landed below the fold
  // and only a manual swipe revealed it. Scroll the list itself, not the window (see ChatScene).
  useEffect(() => {
    const el = subs.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [started, done]);

  // Ringtone + vibration until answered or declined.
  useEffect(() => {
    if (answered) return;
    const stop = ring();
    return stop;
  }, [answered]);

  // Call timer, like a real dialer.
  useEffect(() => {
    if (!answered) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [answered]);

  useEffect(() => {
    // Re-arm on mount: React StrictMode (dev) mounts twice, and without this the first cleanup
    // left `alive` false, so the caller never spoke and no subtitles appeared in dev.
    alive.current = true;
    return () => {
      alive.current = false;
      hangUpAudio();
    };
  }, []);

  function answer() {
    setAnswered(true);
    const stopNoise = lineNoise();
    // Start line 0 synchronously, still inside the tap — otherwise phones block the sound.
    const first = voice ? playLine(`/api/attacks/${id}/voice/0`) : Promise.reject(new Error('no voice'));
    void (async () => {
      try {
        for (let i = 0; i < scene.lines.length && alive.current; i++) {
          setStarted(i + 1);
          try {
            await (i === 0 ? first : playLine(`/api/attacks/${id}/voice/${i}`)); // ElevenLabs via phone filter
          } catch (e) {
            if (!alive.current) return;
            console.warn('[call] voice unavailable, browser speech fallback:', e);
            await speakFallback(scene.lines[i]!);
          }
          await new Promise((r) => setTimeout(r, 450));
        }
      } finally {
        stopNoise(); // every exit, including hang-up mid-line, silences the line hiss
      }
      if (alive.current) setDone(true);
    })();
  }

  const act = (a: string) => {
    alive.current = false;
    hangUpAudio();
    onAct(a);
  };
  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <div className="safe-top safe-bottom fixed inset-0 mx-auto flex max-w-md flex-col items-center bg-gradient-to-b from-slate-800 to-slate-950 px-6 text-white">
      <div className={`${answered ? 'mt-6' : 'mt-10'} text-lg opacity-70`}>{answered ? mmss : d.scene.incoming}</div>
      <motion.div
        className={`grid place-items-center rounded-full bg-white/15 font-black ${answered ? 'mt-3 size-16 text-3xl' : 'mt-6 size-28 text-5xl'}`}
        animate={answered ? {} : { scale: [1, 1.08, 1], boxShadow: ['0 0 0 0 rgba(255,255,255,.3)', '0 0 0 18px rgba(255,255,255,0)', '0 0 0 0 rgba(255,255,255,0)'] }}
        transition={{ duration: 1.4, repeat: Infinity }}
      >
        {scene.sender.slice(0, 1)}
      </motion.div>
      <div className={`${answered ? 'mt-2 text-xl' : 'mt-4 text-2xl'} text-center font-extrabold`}>{scene.sender}</div>

      {answered && (
        <div ref={subs} className="mt-4 min-h-0 w-full flex-1 space-y-3 overflow-y-auto pb-2">
          {scene.lines.slice(0, started).map((l, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-white/10 p-3 text-lg">
              «{l.replaceAll(LINK, d.channel.link)}»
            </motion.div>
          ))}
          {!done && (
            <div className="flex items-center justify-center gap-1 opacity-70" aria-label={d.scene.speaking}>
              {[0, 1, 2, 3, 4].map((i) => (
                <motion.span key={i} className="w-1.5 rounded-full bg-white" animate={{ height: [6, 18, 6] }} transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.1 }} />
              ))}
            </div>
          )}
        </div>
      )}

      {!answered ? (
        <div className="mt-auto mb-10 flex w-full justify-around">
          <button onClick={() => act('hang_up')} className="flex flex-col items-center gap-2 font-bold">
            <span className="grid size-18 place-items-center rounded-full bg-red-500">
              <PhoneOff size={32} />
            </span>
            {d.scene.decline}
          </button>
          <button onClick={answer} className="flex flex-col items-center gap-2 font-bold">
            <motion.span className="grid size-18 place-items-center rounded-full bg-green-500" animate={{ rotate: [0, -12, 12, -12, 0] }} transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 0.6 }}>
              <Phone size={32} />
            </motion.span>
            {d.scene.answer}
          </button>
        </div>
      ) : done ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-8 w-full space-y-3">
          <div className="text-center font-bold opacity-80">{d.scene.yourAnswer}</div>
          {(scene.choices ?? []).map((c) => (
            <button key={c.id} onClick={() => act(c.id)} className="btn w-full border-white/20 bg-white/15 text-white">
              {c.label}
            </button>
          ))}
        </motion.div>
      ) : (
        // Hanging up is always possible mid-call — and it is the right move.
        <button onClick={() => act('hang_up')} className="mb-10 flex flex-col items-center gap-2 font-bold">
          <span className="grid size-18 place-items-center rounded-full bg-red-500">
            <PhoneOff size={32} />
          </span>
          {d.scene.hangUp}
        </button>
      )}
    </div>
  );
}

// ---------- fake web page: no real inputs at all (P10) ----------

function PageScene({ scene, onAct }: { scene: Scene; onAct: (a: string) => void }) {
  const { d } = useI18n();
  return (
    <div className="fixed inset-0 mx-auto flex max-w-md flex-col bg-white">
      <div className="safe-top flex items-center gap-2 border-b bg-slate-100 px-3 pb-2">
        <button onClick={() => onAct('closed')} aria-label={d.scene.closePage} className="rounded-lg p-2">
          <X />
        </button>
        <div className="flex flex-1 items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm text-slate-500">
          <Lock size={14} /> <span className="truncate">{scene.domain ?? d.scene.secure}</span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-6">
        <div className="rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 p-5 text-white">
          <div className="text-sm font-bold uppercase opacity-80">{scene.sender}</div>
          <div className="mt-1 text-2xl font-black">{scene.lines[0]}</div>
        </div>
        {scene.lines.slice(1).map((l, i) => (
          <p key={i} className="mt-4 text-lg text-slate-700">
            {l.split(LINK).join(' ')}
          </p>
        ))}
        <div className="mt-6 space-y-3">
          {(scene.fields ?? []).map((f) => (
            // Looks like an input, is a button: tapping it ends the scene before anyone can type (P10).
            <button key={f} onClick={() => onAct('tapped_form')} className="block w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-left text-lg text-slate-400">
              {f}
            </button>
          ))}
        </div>
        <button onClick={() => onAct(scene.goal)} className="mt-6 w-full rounded-xl bg-emerald-600 py-4 text-lg font-black text-white">
          {scene.cta}
        </button>
        <p className="mt-4 text-center text-xs text-slate-400">© {new Date().getFullYear()} {scene.sender}</p>
      </div>
    </div>
  );
}
