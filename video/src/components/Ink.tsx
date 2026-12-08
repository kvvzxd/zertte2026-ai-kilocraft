import React, { useId } from 'react';
import { useCurrentFrame } from 'remotion';
import { C } from '../theme';

// Pen drawing in the manner of a courtroom sketch: contour lines that "boil" (the displacement seed
// changes every 3 frames, like drawings animated on threes), plus hatching for shadow.

export const Ink: React.FC<{
  viewBox: string;
  width: number;
  children: React.ReactNode;
  boil?: number;
  style?: React.CSSProperties;
}> = ({ viewBox, width, children, boil = 3, style }) => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 3) % 9;
  const id = useId().replace(/:/g, '');
  const [, , vw, vh] = viewBox.split(' ').map(Number);
  return (
    <svg viewBox={viewBox} width={width} height={(width * vh) / vw} style={{ overflow: 'visible', ...style }}>
      <defs>
        <filter id={`boil-${id}-${seed}`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed={seed} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={boil} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g filter={`url(#boil-${id}-${seed})`}>{children}</g>
    </svg>
  );
};

/** A pen stroke that can be drawn on progressively (t 0..1). A second, thinner pass slightly off
 *  the first gives the doubled line of a quick sketch. */
export const Pen: React.FC<{ d: string; t?: number; w?: number; color?: string; opacity?: number; double?: boolean }> = ({
  d,
  t = 1,
  w = 3,
  color = C.ink,
  opacity = 1,
  double = true,
}) => {
  if (t <= 0) return null;
  const common = { d, fill: 'none', stroke: color, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - t };
  return (
    <g opacity={opacity}>
      <path {...common} strokeWidth={w} />
      {double && w >= 2 && <path {...common} strokeWidth={w * 0.4} transform="translate(1.6 -1.2)" opacity={0.55} />}
    </g>
  );
};

/** Parallel hatching inside a clip shape. */
export const Hatch: React.FC<{
  clip: string;
  box: [number, number, number, number];
  gap?: number;
  angle?: number;
  w?: number;
  color?: string;
  t?: number;
  opacity?: number;
}> = ({ clip, box, gap = 9, angle = -35, w = 1.6, color = C.ink, t = 1, opacity = 0.9 }) => {
  const id = useId().replace(/:/g, '');
  const [x, y, bw, bh] = box;
  const cx = x + bw / 2;
  const cy = y + bh / 2;
  const r = Math.hypot(bw, bh) / 2;
  const n = Math.floor((2 * r) / gap);
  const shown = Math.floor(n * t);
  return (
    <g>
      <defs>
        <clipPath id={`h-${id}`}>
          <path d={clip} />
        </clipPath>
      </defs>
      {/* clip in untransformed space; rotate only the lines */}
      <g clipPath={`url(#h-${id})`} opacity={opacity}>
        <g transform={`rotate(${angle} ${cx} ${cy})`}>
          {Array.from({ length: shown }).map((_, k) => {
            const yy = cy - r + k * gap;
            // slightly uneven strokes, like a pen
            const j = ((k * 37) % 11) - 5;
            return <line key={k} x1={cx - r + j * 3} y1={yy} x2={cx + r - j * 2} y2={yy + j * 0.3} stroke={color} strokeWidth={w} strokeLinecap="round" />;
          })}
        </g>
      </g>
    </g>
  );
};
