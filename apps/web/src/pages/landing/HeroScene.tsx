import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, MessageCircle, MessageSquareText, PhoneIncoming } from 'lucide-react';
import { HopMascot } from '../../components/flow';
import type { Mood } from '../../components/Mascot';
import { fmt } from '../../i18n';
import type { LandingDict, SceneMsg } from './strings';

// The product in under three seconds: a scam message lands, Saq gets suspicious, the trick is marked, Saq is proud.
// It plays once and then holds still (nomoreslop MOT-04: no endless autoplay). The other examples play on demand:
// tap the card or a dot.
const BEAT_FLAG = 1300;
const BEAT_STAMP = 2500;

const APP = {
  sms: { icon: MessageSquareText, tile: 'bg-slate-700' },
  call: { icon: PhoneIncoming, tile: 'bg-emerald-600' },
  chat: { icon: MessageCircle, tile: 'bg-[#1f7a6c]' },
} as const;

function Marked({ msg, on }: { msg: SceneMsg; on: boolean }) {
  const text = msg.app === 'call' ? `«${msg.text}»` : msg.text;
  const k = text.indexOf(msg.flag);
  if (k < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, k)}
      <motion.mark
        initial={false}
        animate={on ? { backgroundColor: '#fecaca', color: '#b91c1c' } : { backgroundColor: 'rgba(254,202,202,0)', color: '#0f172a' }}
        transition={{ duration: 0.35 }}
        className="rounded px-0.5 font-bold [box-decoration-break:clone]"
      >
        {msg.flag}
      </motion.mark>
      {text.slice(k + msg.flag.length)}
    </>
  );
}

export function HeroScene({ t, size }: { t: LandingDict; size: 'sm' | 'lg' }) {
  const [i, setI] = useState(0);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState(0);
  const n = t.scene.length;

  useEffect(() => {
    setPhase(0);
    const timers = [setTimeout(() => setPhase(1), BEAT_FLAG), setTimeout(() => setPhase(2), BEAT_STAMP)];
    return () => timers.forEach(clearTimeout);
  }, [i, run]);

  const show = (k: number) => {
    setI(k);
    setRun((r) => r + 1);
  };

  const msg = t.scene[i % n]!;
  const app = APP[msg.app];
  const Icon = app.icon;
  const mood: Mood = phase === 0 ? 'happy' : phase === 1 ? 'alert' : 'proud';
  const lg = size === 'lg';

  return (
    <div className={`relative w-full ${lg ? 'h-[21rem] max-w-[29rem]' : 'h-[15.5rem] max-w-[24rem]'}`}>
      {/* Saq in front of the card's lower-left corner, on a soft disc, looking up at the message */}
      <div aria-hidden className={`pointer-events-none absolute bottom-0 left-0 z-10 grid place-items-center ${lg ? 'size-48' : 'size-32'}`}>
        <span className="absolute inset-x-[6%] top-[14%] bottom-0 rounded-full bg-brand-soft" />
        <div className="relative">
          <HopMascot mood={mood} size={lg ? 176 : 116} />
        </div>
      </div>

      <div className={`absolute top-0 right-0 ${lg ? 'w-[min(20.5rem,84%)]' : 'w-[80%] max-w-[18.5rem]'}`}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={`${i}-${run}`}
            onClick={() => show((i + 1) % n)}
            initial={{ y: -28, opacity: 0, scale: 0.92, rotate: 3 }}
            animate={{ y: 0, opacity: 1, scale: 1, rotate: -1.2, transition: { type: 'spring', stiffness: 320, damping: 20 } }}
            exit={{ x: -60, opacity: 0, rotate: -6, transition: { duration: 0.25, ease: 'easeIn' } }}
            className={`relative cursor-pointer rounded-2xl border-2 border-b-4 border-line bg-white shadow-[0_14px_30px_-18px_rgb(3_105_161/0.45)] ${lg ? 'p-4' : 'p-3'}`}
          >
            <div className="flex items-center gap-2">
              <span className={`grid shrink-0 place-items-center rounded-lg text-white ${app.tile} ${lg ? 'size-8' : 'size-7'}`}>
                <Icon size={lg ? 17 : 15} strokeWidth={2.4} />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <div className={`truncate font-extrabold ${lg ? 'text-[0.85rem]' : 'text-[0.78rem]'}`}>{msg.sender}</div>
                <div className="text-[0.7rem] font-semibold text-muted">
                  {t.apps[msg.app]} · {t.now}
                </div>
              </div>
            </div>
            <p className={`mt-2 leading-snug ${lg ? 'text-[0.92rem]' : 'text-[0.8rem]'}`}>
              <Marked msg={msg} on={phase >= 1} />
            </p>
            <motion.div
              initial={false}
              animate={phase >= 1 ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 6, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              className={`mt-2 inline-flex items-center gap-1.5 rounded-full bg-red-50 font-bold text-danger-dark ${lg ? 'px-2.5 py-1 text-[0.75rem]' : 'px-2 py-0.5 text-[0.68rem]'}`}
            >
              <AlertTriangle size={lg ? 14 : 12} strokeWidth={2.8} className="shrink-0" />
              {msg.why}
            </motion.div>

            <AnimatePresence>
              {phase >= 2 && (
                <motion.span
                  initial={{ scale: 2.4, opacity: 0, rotate: -26 }}
                  animate={{ scale: 1, opacity: 1, rotate: -11, transition: { type: 'spring', stiffness: 520, damping: 17 } }}
                  className={`absolute -top-3 -right-2 rounded-lg border-[3px] border-danger bg-white/95 font-black tracking-wide text-danger uppercase ${lg ? 'px-2.5 py-0.5 text-[0.85rem]' : 'px-2 text-[0.72rem]'}`}
                >
                  {t.stamp}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>

        <div className={`flex justify-end ${lg ? 'mt-1.5' : 'mt-1'}`}>
          {t.scene.map((_, k) => (
            <button key={k} onClick={() => show(k)} aria-label={fmt(t.example, { n: k + 1, total: n })} aria-current={k === i} className="grid h-7 place-items-center px-1">
              <motion.span className="block h-1.5 rounded-full" initial={false} animate={{ width: k === i ? 18 : 6, backgroundColor: k === i ? '#0ea5e9' : '#bae6fd' }} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
