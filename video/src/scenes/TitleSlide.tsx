import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../theme';

// Opening slide, on screen before the talk starts: the name, the mascot, "powered by Kilocraft".
// Same paper and type as the video (QrSlide, S6) so the cut into the video is seamless.
//   npx remotion still TitleSlide out/saqbol-title.png

// Сақ exactly as in the app (apps/web/src/components/Mascot.tsx, mood "happy"), but static:
// the simplified Leopard in app/ui.tsx is too bare at this size.
const INK = '#334155';
const FUR = '#F8FAFC';
const FUR_SHADE = '#E2E8F0';
const SPOT = '#64748B';
const PINK = '#F9A8B8';

export const Sak: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 200 200" width={size} height={size} style={{ display: 'block' }}>
    <path d="M48 160 Q100 186 152 160 L156 176 Q100 200 44 176 Z" fill="#FBBF24" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    <path d="M128 172 l10 22 l14 -6 l-8 -20 Z" fill="#F59E0B" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    <g stroke={INK} strokeWidth="4">
      <circle cx="46" cy="58" r="22" fill={FUR} />
      <circle cx="154" cy="58" r="22" fill={FUR} />
      <circle cx="46" cy="58" r="11" fill={PINK} strokeWidth="0" />
      <circle cx="154" cy="58" r="11" fill={PINK} strokeWidth="0" />
    </g>
    <ellipse cx="100" cy="108" rx="74" ry="64" fill={FUR} stroke={INK} strokeWidth="4" />
    <ellipse cx="100" cy="140" rx="50" ry="22" fill={FUR_SHADE} opacity="0.6" />
    <g fill="none" stroke={SPOT} strokeWidth="4" strokeLinecap="round">
      <path d="M92 58 q8 -6 16 0" />
      <path d="M84 70 q4 -4 8 0" />
      <path d="M108 70 q4 -4 8 0" />
      <path d="M38 104 q6 -8 12 0" />
      <path d="M150 104 q6 -8 12 0" />
      <path d="M44 128 q5 -5 10 0" />
      <path d="M146 128 q5 -5 10 0" />
    </g>
    <g fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round">
      <path d="M60 104 q12 -14 24 0" />
      <path d="M116 104 q12 -14 24 0" />
    </g>
    <circle cx="56" cy="124" r="8" fill={PINK} opacity="0.55" />
    <circle cx="144" cy="124" r="8" fill={PINK} opacity="0.55" />
    <ellipse cx="100" cy="132" rx="30" ry="20" fill="#fff" stroke={INK} strokeWidth="4" />
    <path d="M90 120 q10 -6 20 0 q-2 8 -10 10 q-8 -2 -10 -10 Z" fill={PINK} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M86 138 q7 10 14 2 q7 8 14 -2" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
  </svg>
);

export const TitleSlide: React.FC = () => (
  <AbsoluteFill style={{ background: C.paper, alignItems: 'center' }}>
    <div
      style={{
        marginTop: 120,
        fontFamily: F.voice,
        fontWeight: 900,
        fontSize: 260,
        letterSpacing: -10,
        lineHeight: 0.9,
        color: C.ink,
      }}
    >
      SaqBol
    </div>

    <div style={{ marginTop: 56, position: 'relative' }}>
      {/* soft ground shadow so the mascot stands on the paper instead of floating */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: -6,
          width: 300,
          height: 34,
          marginLeft: -150,
          borderRadius: '50%',
          background: C.faint,
          opacity: 0.55,
        }}
      />
      <Sak size={440} />
    </div>

    <div
      style={{
        position: 'absolute',
        bottom: 64,
        fontFamily: F.voice,
        fontSize: 34,
        letterSpacing: 2,
        color: '#55554F',
      }}
    >
      <span style={{ fontWeight: 300 }}>powered by </span>
      <span style={{ fontWeight: 800, color: C.ink }}>Kilocraft</span>
    </div>
  </AbsoluteFill>
);
