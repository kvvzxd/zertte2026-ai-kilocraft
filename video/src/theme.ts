// v2 "Архив": black ink on neutral paper, one signal red. Red marks only what the app's own rules
// flag as manipulation, and threat figures. The product's sky blue exists only inside screen recordings.
export const C = {
  paper: '#F3F3F1',
  ink: '#0E0E0E',
  weak: '#9A9A96', // a weakened, already-analysed message
  faint: '#C9C9C4',
  red: '#E0261B',
  night: '#0B0B0B',
  nightInk: '#EDEDEA',
} as const;

export const F = {
  doc: '"PT Serif", Georgia, serif', // evidence: messages, headlines, sources
  voice: '"Geologica Variable", "Geologica", system-ui, sans-serif', // our statements and numbers
  app: '"Nunito", system-ui, sans-serif', // only inside app mock-ups
} as const;

// The app's own tokens (apps/web/src/styles.css), used only by the fallback phone mock-ups.
export const APP = {
  brand: '#0ea5e9',
  brandDark: '#0369a1',
  brandSoft: '#e0f2fe',
  gold: '#fbbf24',
  goldDark: '#b45309',
  flame: '#f97316',
  danger: '#ef4444',
  dangerDark: '#b91c1c',
  ok: '#22c55e',
  okDark: '#15803d',
  ink: '#0f172a',
  muted: '#64748b',
  canvas: '#f4faff',
  card: '#ffffff',
  line: '#dbeafe',
} as const;

export const FPS = 30;
export const W = 1920;
export const H = 1080;
export const sec = (s: number) => Math.round(s * FPS);
