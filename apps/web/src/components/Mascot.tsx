import { useI18n } from '../i18n';
import { motion } from 'motion/react';

export type Mood = 'happy' | 'alert' | 'shocked' | 'proud' | 'sad';

const INK = '#334155';
const FUR = '#F8FAFC';
const FUR_SHADE = '#E2E8F0';
const SPOT = '#64748B';
const PINK = '#F9A8B8';

/** Сақ — original snow-leopard-cub mascot. Pure SVG so it is crisp, tiny and themeable. */
export function Mascot({ mood = 'happy', size = 160, idle = true, className }: { mood?: Mood; size?: number; idle?: boolean; className?: string }) {
  const { d } = useI18n();
  return (
    <motion.svg
      role="img"
      aria-label={d.common.mascot}
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      animate={idle ? (mood === 'shocked' ? { x: [0, -3, 3, -2, 2, 0] } : { y: [0, -4, 0] }) : undefined}
      transition={idle ? (mood === 'shocked' ? { duration: 0.5, repeat: 1 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }) : undefined}
    >
      {/* scarf (brand gold) */}
      <path d="M48 160 Q100 186 152 160 L156 176 Q100 200 44 176 Z" fill="#FBBF24" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M128 172 l10 22 l14 -6 l-8 -20 Z" fill="#F59E0B" stroke={INK} strokeWidth="4" strokeLinejoin="round" />

      {/* ears */}
      <g stroke={INK} strokeWidth="4">
        <circle cx="46" cy="58" r="22" fill={FUR} />
        <circle cx="154" cy="58" r="22" fill={FUR} />
        <circle cx="46" cy="58" r="11" fill={PINK} strokeWidth="0" />
        <circle cx="154" cy="58" r="11" fill={PINK} strokeWidth="0" />
      </g>

      {/* head */}
      <ellipse cx="100" cy="108" rx="74" ry="64" fill={FUR} stroke={INK} strokeWidth="4" />
      <ellipse cx="100" cy="140" rx="50" ry="22" fill={FUR_SHADE} opacity="0.6" />

      {/* rosettes */}
      <g fill="none" stroke={SPOT} strokeWidth="4" strokeLinecap="round">
        <path d="M92 58 q8 -6 16 0" />
        <path d="M84 70 q4 -4 8 0" />
        <path d="M108 70 q4 -4 8 0" />
        <path d="M38 104 q6 -8 12 0" />
        <path d="M150 104 q6 -8 12 0" />
        <path d="M44 128 q5 -5 10 0" />
        <path d="M146 128 q5 -5 10 0" />
      </g>

      {/* brows */}
      {mood === 'alert' && (
        <g stroke={INK} strokeWidth="5" strokeLinecap="round">
          <path d="M58 80 L84 88" />
          <path d="M142 80 L116 88" />
        </g>
      )}
      {mood === 'sad' && (
        <g stroke={INK} strokeWidth="5" strokeLinecap="round">
          <path d="M58 88 L82 80" />
          <path d="M142 88 L118 80" />
        </g>
      )}

      {/* eyes */}
      {mood === 'happy' || mood === 'proud' ? (
        <g fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round">
          {mood === 'happy' ? (
            <>
              <path d="M60 104 q12 -14 24 0" />
              <path d="M116 104 q12 -14 24 0" />
            </>
          ) : (
            <>
              <path d="M60 100 h24" />
              <path d="M116 100 h24" />
              <path d="M62 101 q10 8 20 0" strokeWidth="5" />
              <path d="M118 101 q10 8 20 0" strokeWidth="5" />
            </>
          )}
        </g>
      ) : (
        <g>
          <ellipse cx="72" cy="102" rx={mood === 'shocked' ? 17 : 14} ry={mood === 'shocked' ? 19 : 16} fill="#fff" stroke={INK} strokeWidth="4" />
          <ellipse cx="128" cy="102" rx={mood === 'shocked' ? 17 : 14} ry={mood === 'shocked' ? 19 : 16} fill="#fff" stroke={INK} strokeWidth="4" />
          <circle cx={mood === 'alert' ? 75 : 72} cy="104" r={mood === 'shocked' ? 5 : 8} fill={INK} />
          <circle cx={mood === 'alert' ? 125 : 128} cy="104" r={mood === 'shocked' ? 5 : 8} fill={INK} />
          <circle cx="76" cy="99" r="3" fill="#fff" />
          <circle cx="132" cy="99" r="3" fill="#fff" />
        </g>
      )}

      {/* cheeks */}
      <circle cx="56" cy="124" r="8" fill={PINK} opacity="0.55" />
      <circle cx="144" cy="124" r="8" fill={PINK} opacity="0.55" />

      {/* muzzle + nose */}
      <ellipse cx="100" cy="132" rx="30" ry="20" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d="M90 120 q10 -6 20 0 q-2 8 -10 10 q-8 -2 -10 -10 Z" fill={PINK} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />

      {/* mouth */}
      {mood === 'happy' && <path d="M86 138 q7 10 14 2 q7 8 14 -2" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />}
      {mood === 'proud' && <path d="M88 140 q12 10 26 -2" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />}
      {mood === 'alert' && <path d="M90 142 h20" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />}
      {mood === 'sad' && <path d="M88 146 q12 -10 24 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />}
      {mood === 'shocked' && <ellipse cx="100" cy="143" rx="8" ry="10" fill="#7F1D1D" stroke={INK} strokeWidth="3.5" />}

      {/* sweat drop when shocked */}
      {mood === 'shocked' && <path d="M160 70 q8 12 0 18 q-8 -6 0 -18 Z" fill="#7DD3FC" stroke={INK} strokeWidth="3" />}

      {/* proud: shield badge */}
      {mood === 'proud' && (
        <g transform="translate(150 140)">
          <path d="M0 -18 L18 -12 V4 Q18 18 0 26 Q-18 18 -18 4 V-12 Z" fill="#22C55E" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M-7 3 l5 6 l10 -12" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </motion.svg>
  );
}
