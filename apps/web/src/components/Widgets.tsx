import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';
import { FlameIcon, ShieldIcon, StarIcon } from './icons';
import { useI18n } from '../i18n';

/** In-app widgets (W5: a PWA has no home-screen widgets), sized to sit inside the Home hero.
 *  The number flips like a counter when it changes. */
function Stat({ icon, value, label, sub }: { icon: ReactNode; value: number; label: string; sub?: string }) {
  return (
    <motion.div whileTap={{ scale: 0.95 }} className="min-w-0 rounded-2xl bg-white/15 px-[9px] pt-2 pb-1.5 ring-1 ring-white/25">
      <div className="flex items-center gap-1.5">
        <div className="grid size-[28px] shrink-0 place-items-center rounded-full bg-white">{icon}</div>
        <div className="relative h-6 min-w-0 flex-1 overflow-hidden">
          <AnimatePresence initial={false}>
            <motion.div
              key={value}
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 26 }}
              className="absolute inset-0 text-[min(1.3rem,24px)] leading-6 font-black"
            >
              {value}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="mt-1 truncate text-[min(0.68rem,10.5px)] leading-tight font-extrabold text-white/90 uppercase" title={sub}>
        {label}
      </div>
    </motion.div>
  );
}

export function StreakWidget({ days }: { days: number }) {
  const { d } = useI18n();
  return <Stat icon={<FlameIcon size={20} lit={days > 0} />} value={days} label={d.widgets.streak} sub={d.widgets.streakDays} />;
}

export function ShieldWidget({ count }: { count: number }) {
  const { d } = useI18n();
  return <Stat icon={<ShieldIcon size={20} />} value={count} label={d.widgets.shield} sub={d.widgets.shieldSub} />;
}

export function XpWidget({ xp }: { xp: number }) {
  const { d } = useI18n();
  return <Stat icon={<StarIcon size={20} />} value={xp} label={d.widgets.xp} />;
}
