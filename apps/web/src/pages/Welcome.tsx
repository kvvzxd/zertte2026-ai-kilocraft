import { Link } from 'react-router';
import { motion } from 'motion/react';
import { Mascot } from '../components/Mascot';
import { LangSwitch } from '../components/LangSwitch';
import { pop, stagger } from '../components/flow';
import { useI18n } from '../i18n';

export function Welcome() {
  const { d } = useI18n();
  return (
    <motion.main variants={stagger} initial="hidden" animate="show" className="safe-top safe-bottom mx-auto flex min-h-dvh max-w-md flex-col px-6">
      <motion.div variants={pop} className="flex justify-end pt-1">
        <LangSwitch />
      </motion.div>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <motion.div initial={{ scale: 0.4, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}>
          <Mascot mood="happy" size={190} />
        </motion.div>
        <motion.h1 variants={pop} className="mt-3 text-4xl font-black tracking-tight text-brand-dark">
          SaqBol
        </motion.h1>
        <motion.p variants={pop} className="mt-1 text-lg font-extrabold text-gold-dark">
          {d.welcome.tagline}
        </motion.p>
        <motion.p variants={pop} className="mt-4 text-lg leading-relaxed font-semibold text-muted">
          {d.welcome.body}
        </motion.p>
      </div>
      <motion.div variants={pop} className="space-y-3 pb-4">
        <Link to="/register" className="btn w-full border-brand-dark bg-brand text-white">
          {d.welcome.start}
        </Link>
        <Link to="/login" className="btn w-full border-2 border-b-[5px] border-line bg-white text-brand-dark">
          {d.welcome.login}
        </Link>
      </motion.div>
    </motion.main>
  );
}
