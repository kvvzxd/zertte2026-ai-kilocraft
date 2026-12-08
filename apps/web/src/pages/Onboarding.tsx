import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ShieldCheck, PauseCircle, Ban, Glasses, BriefcaseBusiness, GraduationCap, Check } from 'lucide-react';
import { api } from '../lib/api';
import { takeNext } from '../lib/next';
import { useProfileMutation } from '../lib/queries';
import { Button, Notice } from '../components/ui';
import { HopMascot, deal, pop, stagger } from '../components/flow';
import { useI18n } from '../i18n';

type Age = 'senior' | 'adult' | 'young';

const AGES: { id: Age; icon: typeof Glasses; fg: string; bg: string; edge: string }[] = [
  { id: 'senior', icon: Glasses, fg: '#be123c', bg: '#ffe4e6', edge: '#fda4af' },
  { id: 'adult', icon: BriefcaseBusiness, fg: '#1d4ed8', bg: '#dbeafe', edge: '#93c5fd' },
  { id: 'young', icon: GraduationCap, fg: '#047857', bg: '#d1fae5', edge: '#6ee7b7' },
];

export function Onboarding() {
  const nav = useNavigate();
  const { d, lang, fmt } = useI18n();
  const [step, setStep] = useState<0 | 1>(0);
  const [age, setAge] = useState<Age | null>(null);
  const save = useProfileMutation((v: { attacks: boolean; age_group: Age; lang: string }) => api('/api/onboarding', { body: v }));
  const largeText = useProfileMutation((v: { large_text: boolean }) => api('/api/profile', { method: 'PATCH', body: v }));

  async function finish(attacks: boolean) {
    if (!age) return;
    await save.mutateAsync({ attacks, age_group: age, lang });
    if (age === 'senior') await largeText.mutateAsync({ large_text: true });
    nav(takeNext('/home'), { replace: true });
  }

  const points = [
    { icon: ShieldCheck, cls: 'text-ok', text: d.onboarding.safe },
    { icon: PauseCircle, cls: 'text-brand', text: d.onboarding.pause },
    { icon: Ban, cls: 'text-danger', text: d.onboarding.gentle },
  ];

  return (
    <main className="safe-top safe-bottom mx-auto flex min-h-dvh max-w-md flex-col px-6">
      <div className="flex gap-2 pt-2" role="progressbar" aria-valuetext={fmt(d.onboarding.step, { n: step + 1 })}>
        {[0, 1].map((i) => (
          <span key={i} className="h-3 flex-1 overflow-hidden rounded-full bg-line">
            <motion.span className="block h-full rounded-full bg-brand" initial={false} animate={{ width: i <= step ? '100%' : '0%' }} transition={{ type: 'spring', stiffness: 220, damping: 26 }} />
          </span>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 0 ? (
          <motion.section key="age" variants={stagger} initial="hidden" animate="show" exit={{ x: -80, rotate: -4, opacity: 0, transition: { duration: 0.18 } }} className="flex flex-1 flex-col">
            <motion.div variants={pop} className="mt-6 flex items-end gap-3">
              <HopMascot mood="happy" size={80} />
              <div>
                <h1 className="text-2xl leading-tight font-black">{d.onboarding.ageTitle}</h1>
                <p className="mt-1 font-semibold text-muted">{d.onboarding.ageNote}</p>
              </div>
            </motion.div>
            <motion.div variants={stagger} className="mt-6 space-y-3">
              {AGES.map((a, i) => (
                <motion.button
                  key={a.id}
                  custom={i}
                  variants={deal}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setAge(a.id)}
                  aria-pressed={age === a.id}
                  className={`flex w-full items-center gap-4 rounded-xl3 border-2 border-b-[5px] p-4 text-left transition-colors ${age === a.id ? 'border-brand bg-brand-soft' : 'border-line bg-white'}`}
                >
                  <span className="grid size-14 shrink-0 place-items-center rounded-[30%]" style={{ background: a.bg, color: a.fg, boxShadow: `inset 0 -4px 0 ${a.edge}` }} aria-hidden>
                    <a.icon size={28} strokeWidth={2.4} />
                  </span>
                  <span className="flex-1 text-lg font-extrabold">{d.onboarding[a.id]}</span>
                  {age === a.id && (
                    <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }} className="grid size-8 place-items-center rounded-full bg-brand text-white">
                      <Check size={18} strokeWidth={3.5} />
                    </motion.span>
                  )}
                </motion.button>
              ))}
            </motion.div>
            <Button className="mt-auto mb-4" block disabled={!age} onClick={() => setStep(1)}>
              {d.common.next}
            </Button>
          </motion.section>
        ) : (
          <motion.section key="consent" variants={stagger} initial="hidden" animate="show" className="flex flex-1 flex-col">
            <motion.div variants={pop} className="mt-6 flex flex-col items-center text-center">
              <HopMascot mood="alert" size={120} />
              <h1 className="mt-2 text-2xl leading-tight font-black">{d.onboarding.consentTitle}</h1>
              <p className="mt-3 text-lg font-semibold text-muted">{d.onboarding.consentBody}</p>
            </motion.div>
            <motion.ul variants={stagger} className="mt-5 space-y-3 font-semibold">
              {points.map((p, i) => (
                <motion.li key={i} custom={i} variants={deal} className="flex gap-3 rounded-xl2 bg-white p-3">
                  <p.icon className={`shrink-0 ${p.cls}`} />
                  {p.text}
                </motion.li>
              ))}
            </motion.ul>
            {save.isError && (
              <div className="mt-4">
                <Notice tone="danger">{d.common.saveFailed}</Notice>
              </div>
            )}
            <div className="mt-auto space-y-3 pt-6 pb-4">
              <Button variant="gold" block disabled={save.isPending} onClick={() => finish(true)}>
                {d.onboarding.enable}
              </Button>
              <Button variant="ghost" block disabled={save.isPending} onClick={() => finish(false)}>
                {d.onboarding.lessonsOnly}
              </Button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  );
}
