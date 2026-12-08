import React from 'react';
import { C, F } from '../theme';
import { CELL_H, CELL_W, MSGS, Msg, cell } from '../lib/archive';

export type Look = {
  /** 0..1 how far the red marking of manipulative phrases has been drawn */
  mark?: number;
  /** text colour override */
  color?: string;
  opacity?: number;
  /** red frame around the cell (an error of the checker) */
  frame?: number;
  /** show the source host under the message */
  source?: boolean;
  /** 0..1 the red phrases are struck through and lose their colour (neutralised) */
  strike?: number;
};

/** Message text with the app-rule phrases marked in red. */
export const MsgText: React.FC<{ m: Msg; mark?: number; color?: string; strike?: number; style?: React.CSSProperties }> = ({ m, mark = 0, color = C.ink, strike = 0, style }) => {
  const parts: React.ReactNode[] = [];
  let at = 0;
  m.spans.forEach((s, k) => {
    if (s.start < at) return;
    parts.push(m.text.slice(at, s.start));
    const t = Math.max(0, Math.min(1, mark * m.spans.length - k));
    parts.push(
      <span
        key={k}
        style={{
          color: strike > 0 ? C.weak : t > 0 ? C.red : color,
          textDecoration: strike > 0 ? 'line-through' : undefined,
          textDecorationColor: C.ink,
          textDecorationThickness: '0.08em',
          backgroundImage: `linear-gradient(${C.red}, ${C.red})`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: '0 96%',
          backgroundSize: `${t * 100}% 0.09em`,
          boxDecorationBreak: 'clone',
          WebkitBoxDecorationBreak: 'clone',
        }}
      >
        {m.text.slice(s.start, s.end)}
      </span>,
    );
    at = s.end;
  });
  parts.push(m.text.slice(at));
  return <span style={{ color, ...style }}>{parts}</span>;
};

/** The archive: every test-set message in a fixed cell. `look` styles each one per frame. */
export const Wall: React.FC<{ look?: (m: Msg, i: number) => Look; fontSize?: number; dark?: boolean }> = ({ look, fontSize = 23, dark }) => (
  <div style={{ position: 'absolute', left: 0, top: 0 }}>
    {MSGS.map((m, i) => {
      const { x, y } = cell(i);
      const l = look?.(m, i) ?? {};
      const base = dark ? C.nightInk : C.ink;
      return (
        <div
          key={m.id}
          style={{
            position: 'absolute',
            left: x + 28,
            top: y + 22,
            width: CELL_W - 56,
            height: CELL_H - 44,
            fontFamily: F.doc,
            fontSize,
            lineHeight: 1.36,
            opacity: l.opacity ?? 1,
            outline: l.frame ? `${3 * l.frame}px solid ${C.red}` : undefined,
            outlineOffset: 12,
          }}
        >
          «<MsgText m={m} mark={l.mark} color={l.color ?? base} strike={l.strike} />»
          {l.source && m.source && (
            <div style={{ fontSize: fontSize * 0.7, color: C.weak, marginTop: 8, fontStyle: 'italic' }}>{m.source}</div>
          )}
        </div>
      );
    })}
  </div>
);
