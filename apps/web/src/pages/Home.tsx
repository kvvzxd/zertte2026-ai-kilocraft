import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { ChevronRight, Swords, PauseCircle, MessageCircle, CheckCircle2, ShieldQuestion, ScanSearch, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useInbox, useMe, useSchemes, type InboxItem } from '../lib/queries';
import { CategoryTile } from '../components/icons';
import { deal, pop, stagger, HopMascot } from '../components/flow';
import { ShieldWidget, StreakWidget, XpWidget } from '../components/Widgets';
import { PushRow } from '../components/PushCard';
import { Button, Card } from '../components/ui';
import { useI18n } from '../i18n';

function useAgo() {
  const { d, fmt } = useI18n();
  return (iso: string) => {
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (m < 1) return d.home.ago.now;
    if (m < 60) return fmt(d.home.ago.min, { n: m });
    const h = Math.round(m / 60);
    return h < 24 ? fmt(d.home.ago.hour, { n: h }) : fmt(d.home.ago.day, { n: Math.round(h / 24) });
  };
}

/** An unopened attack looks like any new message — no hint that it is a test. */
function NewMessage({ item }: { item: InboxItem }) {
  const ago = useAgo();
  return (
    <motion.div variants={deal} whileTap={{ scale: 0.97 }}>
      <Link to={`/a/${item.id}`} className="card flex items-center gap-3 p-3.5">
        <div className="relative grid size-12 shrink-0 place-items-center rounded-full bg-[#1f7a6c] text-white">
          <MessageCircle />
          <motion.span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full border-2 border-white bg-danger" animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 1.2, repeat: Infinity }} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 leading-tight font-extrabold">{item.title}</div>
          <div className="mt-0.5 line-clamp-2 text-[0.95rem] leading-snug font-semibold text-muted">{item.body}</div>
          <div className="mt-1 text-xs font-bold text-muted">{ago(item.sent_at)}</div>
        </div>
      </Link>
    </motion.div>
  );
}

/**
 * P6: an ignored message is not "resisted". It can still be opened and decided like a new one; guessing from
 * the notification alone would mean nothing now that genuine messages come too (P1).
 */
function MissedMessage({ item }: { item: InboxItem }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { d, fmt } = useI18n();
  async function dismiss() {
    await api('/api/attacks/dismiss-missed', { body: {} });
    void qc.invalidateQueries({ queryKey: ['inbox'] });
  }
  const many = (item.count ?? 1) > 1;
  return (
    <motion.div variants={deal}>
      <Card className="border-brand p-4">
        <div className="flex gap-3">
          <ShieldQuestion className="shrink-0 text-brand" />
          <div className="font-bold">{many ? fmt(d.home.missedMany, { n: item.count!, title: item.title }) : fmt(d.home.missed, { title: item.title })}</div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="sm" variant="ok" onClick={() => nav(`/a/${item.id}`)}>
            {d.home.open}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void dismiss()}>
            {many ? d.home.dismissAll : d.home.dismiss}
          </Button>
        </div>
      </Card>
    </motion.div>
  );
}

export function Home() {
  const { data: me } = useMe();
  const { data: lessons } = useSchemes();
  const { data: inbox } = useInbox();
  const { d, fmt, date } = useI18n();
  if (!me) return null;
  const pausedUntil = me.profile.attacks_paused_until && new Date(me.profile.attacks_paused_until) > new Date() ? new Date(me.profile.attacks_paused_until) : null;
  const attacksOn = me.profile.attacks_enabled && !pausedUntil;
  const next = (lessons ?? []).filter((l) => !l.done).slice(0, 5);
  const total = lessons?.length ?? 0;
  const doneCount = (lessons ?? []).filter((l) => l.done).length;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty' }).format(new Date());
  const practicedToday = me.streak.last_day === today;
  const line = me.streak.current === 0 ? d.home.streakZero : !practicedToday ? d.home.streakAtRisk : d.home.doneToday;
  const firstName = me.user.name.split(' ')[0] ?? '';
  const attackState = attacksOn
    ? { chip: d.home.stateOn, chipCls: 'bg-green-100 text-ok-dark', sub: d.home.attacksOnSub }
    : pausedUntil
      ? {
          chip: d.home.statePaused,
          chipCls: 'bg-amber-100 text-gold-dark',
          sub: fmt(d.home.attacksPausedUntil, { time: date(pausedUntil, { time: true }) }),
        }
      : { chip: d.home.stateOff, chipCls: 'bg-slate-100 text-muted', sub: d.home.attacksOffHint };

  return (
    <motion.main variants={stagger} initial="hidden" animate="show" className="safe-top space-y-4 px-5">
      {/* Page title like on the other tabs, with today's date on the right. */}
      <motion.div variants={pop} className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h1 className="text-3xl font-black whitespace-nowrap">{d.nav.home}</h1>
        <span className="text-sm font-extrabold whitespace-nowrap text-muted first-letter:uppercase">
          {date(new Date(), { weekday: true })}
        </span>
      </motion.div>

      {/* Hero: greeting from the mascot + progress counters in one compact block. */}
      <motion.header variants={pop} className="relative overflow-hidden rounded-xl3 bg-gradient-to-br from-sky-400 via-brand to-brand-dark p-4 text-white shadow-[0_14px_30px_-16px_rgb(3_105_161/0.7)]">
        <span className="pointer-events-none absolute -top-10 -right-8 size-36 rounded-full bg-white/10" aria-hidden />
        <span className="pointer-events-none absolute -bottom-14 left-1/3 size-32 rounded-full bg-white/10" aria-hidden />
        <div className="relative flex items-center gap-3">
          <div className="shrink-0 rounded-full bg-white/95 p-0.5 shadow-md">
            <HopMascot mood={practicedToday ? 'proud' : me.streak.current === 0 ? 'happy' : 'alert'} size={58} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 text-xl leading-tight font-black">{fmt(d.home.hello, { name: firstName })}</div>
            <div className="mt-0.5 text-[0.92rem] leading-snug font-semibold text-white/90">{line}</div>
          </div>
        </div>
        <div className="relative mt-3.5 grid grid-cols-3 gap-2" aria-label={d.home.progress}>
          <StreakWidget days={me.streak.current} />
          <ShieldWidget count={me.shield} />
          <XpWidget xp={me.xp} />
        </div>
      </motion.header>

      {inbox && inbox.length > 0 && (
        <motion.section variants={stagger} className="space-y-2" aria-label={d.home.inbox}>
          {inbox.map((i) => (i.state === 'new' ? <NewMessage key={i.id} item={i} /> : <MissedMessage key={i.id} item={i} />))}
        </motion.section>
      )}

      {/* Protection status: training attacks + notifications, one row each. */}
      <motion.section variants={pop} className="card divide-y-2 divide-line overflow-hidden" aria-label={d.home.protection}>
        <Link to="/profile" className="flex items-center gap-3 px-4 py-3 transition active:bg-sky-50">
          <div className="relative grid size-10 shrink-0 place-items-center">
            {attacksOn && <motion.span className="absolute inset-0 rounded-xl bg-brand" animate={{ scale: [1, 1.35], opacity: [0.35, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }} aria-hidden />}
            <div className={`relative grid size-10 place-items-center rounded-xl ${attacksOn ? 'bg-brand text-white' : 'bg-line text-muted'}`}>{attacksOn ? <Swords size={22} /> : <PauseCircle size={22} />}</div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="leading-tight font-extrabold">{d.home.attacks}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] leading-tight font-black uppercase ${attackState.chipCls}`}>{attackState.chip}</span>
            </div>
            <div className="text-sm leading-snug font-semibold text-muted">{attackState.sub}</div>
          </div>
          <ChevronRight size={20} className="shrink-0 text-muted" />
        </Link>
        {me.profile.attacks_enabled && <PushRow />}
      </motion.section>

      <motion.section variants={pop}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xl font-black">{d.home.lessons}</h2>
          <Link to="/lessons" className="flex items-center gap-0.5 text-[0.95rem] font-extrabold text-brand-dark">
            {doneCount}/{total} · {d.home.all} <ChevronRight size={18} strokeWidth={3} />
          </Link>
        </div>
        <div className="mb-3 h-2.5 overflow-hidden rounded-full bg-line">
          <motion.div className="h-full rounded-full bg-ok" initial={{ width: 0 }} animate={{ width: `${(doneCount / Math.max(1, total)) * 100}%` }} transition={{ type: 'spring', stiffness: 60, damping: 16, delay: 0.2 }} />
        </div>
        {/* Next lessons as a row of cards dealt from the right; swipe sideways. */}
        <motion.div variants={stagger} initial="hidden" animate="show" className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-2.5 overflow-x-auto px-5 pb-2">
          {next.map((s, i) => (
            <motion.div key={s.id} custom={i} variants={deal} whileTap={{ scale: 0.95 }} className="w-[60%] shrink-0 snap-start">
              <Link to={`/lessons/${s.id}`} className={`card flex h-full flex-col p-3 ${i === 0 ? 'border-brand' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <CategoryTile category={s.category} size={40} />
                  {i === 0 && <span className="min-w-0 truncate rounded-full bg-brand px-2 py-0.5 text-[10px] font-black text-white uppercase">{d.home.next}</span>}
                </div>
                <span className="mt-2 line-clamp-4 text-[0.88rem] leading-snug font-extrabold">{s.title}</span>
                <span className="mt-auto flex items-center gap-0.5 pt-2 text-sm font-black text-brand-dark">
                  {d.home.start} <ChevronRight size={16} strokeWidth={3} />
                </span>
              </Link>
            </motion.div>
          ))}
        </motion.div>
        {lessons && next.length === 0 && (
          <p className="flex items-center gap-2 font-bold text-ok-dark">
            <CheckCircle2 /> {d.home.allDone}
          </p>
        )}
      </motion.section>
      {/* Shortcuts to the two tools people forget about. */}
      <motion.section variants={pop} className="grid grid-cols-2 gap-3 pb-2">
        <Link to="/check" className="card flex flex-col items-start gap-2 p-3 active:translate-y-0.5">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700">
            <ScanSearch size={22} strokeWidth={2.4} />
          </div>
          <div className="w-full min-w-0">
            <div className="text-[0.92rem] leading-tight font-extrabold">{d.home.quickCheck}</div>
            <div className="mt-0.5 text-xs leading-snug font-bold text-muted">{d.home.quickCheckSub}</div>
          </div>
        </Link>
        <Link to="/family" className="card flex flex-col items-start gap-2 p-3 active:translate-y-0.5">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-100 text-rose-600">
            <Users size={22} strokeWidth={2.4} />
          </div>
          <div className="w-full min-w-0">
            <div className="text-[0.92rem] leading-tight font-extrabold">{d.home.quickFamily}</div>
            <div className="mt-0.5 text-xs leading-snug font-bold text-muted">{d.home.quickFamilySub}</div>
          </div>
        </Link>
      </motion.section>

    </motion.main>
  );
}
