import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { H, W } from '../theme';
import { INOUT } from '../lib/anim';

/** A camera shot: at frame `at` the frame centre looks at wall point (x, y) with scale `s`. */
export type Shot = { at: number; x: number; y: number; s: number; ease?: (t: number) => number };

export function shotAt(shots: Shot[], frame: number) {
  if (frame <= shots[0].at) return shots[0];
  for (let k = 0; k < shots.length - 1; k++) {
    const a = shots[k];
    const b = shots[k + 1];
    if (frame <= b.at) {
      const t = interpolate(frame, [a.at, b.at], [0, 1], { easing: b.ease ?? INOUT });
      // Interpolate scale in log space so zooms feel even.
      const s = Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * t);
      return { at: frame, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s };
    }
  }
  return shots[shots.length - 1];
}

/** Moves its children (laid out in wall coordinates) under a fixed 1920×1080 frame. */
export const Camera: React.FC<{ shots: Shot[]; children: React.ReactNode }> = ({ shots, children }) => {
  const frame = useCurrentFrame();
  const { x, y, s } = shotAt(shots, frame);
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${W / 2 - x * s}px, ${H / 2 - y * s}px) scale(${s})` }}>
        {children}
      </div>
    </AbsoluteFill>
  );
};
