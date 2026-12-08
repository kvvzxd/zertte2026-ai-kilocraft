import React from 'react';
import { APP, F } from '../theme';
import { prog } from '../lib/anim';

// Phone mock-ups of SaqBol drawn in the app's own tokens (apps/web/src/styles.css): sky, gold, Nunito.
export const SW = 390;
export const SH = 844;

export const PhoneFrame: React.FC<{ children: React.ReactNode; scale?: number; style?: React.CSSProperties; dark?: boolean }> = ({
  children,
  scale = 1,
  style,
  dark,
}) => (
  <div
    style={{
      width: SW + 28,
      height: SH + 28,
      borderRadius: 62,
      background: '#07080B',
      padding: 14,
      boxSizing: 'border-box',
      boxShadow: '0 40px 120px rgba(0,0,0,0.6), inset 0 0 0 2px #2A2F38',
      transform: `scale(${scale})`,
      transformOrigin: 'top left',
      ...style,
    }}
  >
    <div style={{ position: 'relative', width: SW, height: SH, borderRadius: 48, overflow: 'hidden', background: dark ? '#0f172a' : APP.canvas, fontFamily: F.app }}>
      {children}
      <div style={{ position: 'absolute', top: 10, left: SW / 2 - 60, width: 120, height: 32, borderRadius: 16, background: '#07080B' }} />
    </div>
  </div>
);

export const StatusBar: React.FC<{ dark?: boolean }> = ({ dark }) => {
  const col = dark ? '#E2E8F0' : APP.ink;
  return (
    <div style={{ height: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 30px 0', fontFamily: F.app, fontWeight: 800, fontSize: 17, color: col }}>
      <span>14:20</span>
      <span style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
        {[6, 9, 12, 15].map((h) => (
          <span key={h} style={{ width: 4, height: h, background: col, borderRadius: 1 }} />
        ))}
        <span style={{ width: 26, height: 13, border: `2px solid ${col}`, borderRadius: 4, marginLeft: 6, position: 'relative' }}>
          <span style={{ position: 'absolute', left: 2, top: 2, bottom: 2, width: 16, background: col, borderRadius: 1 }} />
        </span>
      </span>
    </div>
  );
};

/** Chunky "3D" button like the app's .btn utility. */
export const AppButton: React.FC<{ children: React.ReactNode; color?: string; dark?: string; pressed?: boolean; style?: React.CSSProperties; textColor?: string }> = ({
  children,
  color = APP.brand,
  dark = APP.brandDark,
  pressed,
  style,
  textColor = '#fff',
}) => (
  <div
    style={{
      minHeight: 56,
      borderRadius: 20,
      background: color,
      borderBottom: `${pressed ? 2 : 5}px solid ${dark}`,
      transform: pressed ? 'translateY(3px)' : undefined,
      color: textColor,
      fontWeight: 900,
      fontSize: 19,
      letterSpacing: '0.02em',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '0 18px',
      textAlign: 'center',
      ...style,
    }}
  >
    {children}
  </div>
);

export const Flame: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size}>
    <path d="M12 2 C14 7 19 9 19 15 A7 7 0 0 1 5 15 C5 11 8 9 9 6 C10 9 11 10 12 10 C12 7 11 5 12 2 Z" fill={APP.flame} />
    <path d="M12 12 C13 14 15 15 15 17 A3 3 0 0 1 9 17 C9 15 11 14 12 12 Z" fill={APP.gold} />
  </svg>
);

/** Finger tap: a ring that expands where the user touches. */
export const Tap: React.FC<{ f: number; at: number; x: number; y: number }> = ({ f, at, x, y }) => {
  if (f < at - 8 || f > at + 18) return null;
  const pre = prog(f, at - 8, 8);
  const t = prog(f, at, 18);
  return (
    <div style={{ position: 'absolute', left: x - 30, top: y - 30, width: 60, height: 60, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', inset: 8, borderRadius: 30, background: 'rgba(15,23,42,0.28)', opacity: pre * (1 - t), transform: `scale(${0.8 + pre * 0.2})` }} />
      <div style={{ position: 'absolute', inset: 0, borderRadius: 30, border: '3px solid rgba(15,23,42,0.45)', opacity: 1 - t, transform: `scale(${0.6 + t * 1.1})` }} />
    </div>
  );
};

export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ background: APP.card, borderRadius: 22, border: `2px solid ${APP.line}`, padding: 16, ...style }}>{children}</div>
);

export const Chip: React.FC<{ children: React.ReactNode; tone?: 'ok' | 'danger' | 'brand' | 'muted' }> = ({ children, tone = 'brand' }) => {
  const map = {
    ok: ['#dcfce7', APP.okDark],
    danger: ['#fee2e2', APP.dangerDark],
    brand: [APP.brandSoft, APP.brandDark],
    muted: ['#f1f5f9', APP.muted],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <span style={{ display: 'inline-block', background: bg, color: fg, borderRadius: 999, padding: '5px 12px', fontWeight: 800, fontSize: 14, marginRight: 6, marginTop: 6 }}>
      {children}
    </span>
  );
};

export const TypingDots: React.FC<{ f: number }> = ({ f }) => (
  <span style={{ display: 'inline-flex', gap: 5 }}>
    {[0, 1, 2].map((k) => (
      <span key={k} style={{ width: 8, height: 8, borderRadius: 4, background: APP.muted, opacity: 0.35 + 0.65 * Math.max(0, Math.sin((f - k * 5) / 5)) }} />
    ))}
  </span>
);


// The app's own mascot (apps/web/src/components/Mascot.tsx), static, for fallback mock-ups only.
export const Leopard: React.FC<{ size?: number; mood?: 'happy' | 'alert' | 'proud' }> = ({ size = 160, mood = 'happy' }) => {
  const INK = '#334155';
  const FUR = '#F8FAFC';
  const PINK = '#F9A8B8';
  return (
    <svg viewBox="0 0 200 200" width={size} height={size}>
      <path d="M48 160 Q100 186 152 160 L156 176 Q100 200 44 176 Z" fill="#FBBF24" stroke={INK} strokeWidth="4" />
      <g stroke={INK} strokeWidth="4">
        <circle cx="46" cy="58" r="22" fill={FUR} />
        <circle cx="154" cy="58" r="22" fill={FUR} />
      </g>
      <ellipse cx="100" cy="108" rx="74" ry="64" fill={FUR} stroke={INK} strokeWidth="4" />
      {mood === 'alert' ? (
        <g>
          <ellipse cx="72" cy="102" rx="14" ry="16" fill="#fff" stroke={INK} strokeWidth="4" />
          <ellipse cx="128" cy="102" rx="14" ry="16" fill="#fff" stroke={INK} strokeWidth="4" />
          <circle cx="75" cy="104" r="8" fill={INK} />
          <circle cx="125" cy="104" r="8" fill={INK} />
        </g>
      ) : (
        <path d="M60 104 q12 -14 24 0 M116 104 q12 -14 24 0" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      )}
      <ellipse cx="100" cy="132" rx="30" ry="20" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d="M90 120 q10 -6 20 0 q-2 8 -10 10 q-8 -2 -10 -10 Z" fill={PINK} stroke={INK} strokeWidth="3.5" />
    </svg>
  );
};

export const Shield: React.FC<{ size?: number; color?: string }> = ({ size = 24, color = APP.ok }) => (
  <svg viewBox="0 0 200 240" width={size} height={(size * 240) / 200}>
    <path d="M100 8 L188 40 V112 C188 172 148 212 100 232 C52 212 12 172 12 112 V40 Z" fill={color} />
    <path d="M62 120 L90 148 L142 92" fill="none" stroke="#fff" strokeWidth="16" />
  </svg>
);
