import { Easing, interpolate } from 'remotion';

/** Long, calm deceleration. The house curve for anything that enters. */
export const OUT = Easing.bezier(0.16, 1, 0.3, 1);
/** Symmetric move for camera pushes and transitions. */
export const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
/** Fast start for things that leave. */
export const IN = Easing.bezier(0.7, 0, 0.84, 0);

/** 0→1 progress of a segment starting at `start` lasting `dur` frames. */
export function prog(frame: number, start: number, dur: number, ease: (t: number) => number = OUT) {
  return interpolate(frame, [start, start + dur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: ease,
  });
}

/** Fade in at `start`, fade out ending at `end`. */
export function fade(frame: number, start: number, end: number, fadeIn = 12, fadeOut = 12) {
  const a = prog(frame, start, fadeIn);
  const b = 1 - prog(frame, end - fadeOut, fadeOut, IN);
  return Math.min(a, b);
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Deterministic pseudo-random in [0,1) for a given integer seed. */
export function rand(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Format a number the Russian way: 28 900, 12,2 */
export function ru(n: number, decimals = 0) {
  const s = n.toFixed(decimals).replace('.', ',');
  const [int, frac] = s.split(',');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return frac ? `${grouped},${frac}` : grouped;
}
