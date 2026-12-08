import data from '../data/archive.json';
import { rand } from './anim';

export type Span = { start: number; end: number };
export type Msg = {
  id: string;
  label: 'scam' | 'legit';
  scheme: string | null;
  text: string;
  spans: Span[];
  source: string | null;
  wrong: Record<string, boolean>;
};
export type Scheme = { id: string; title: string; sources: { title: string; host: string; date: string }[] };

const all = data.messages as Msg[];

// Deterministic shuffle so schemes and red phrases spread across the wall instead of clumping.
const order = all.map((m, i) => ({ m, k: rand(i * 31 + 7) })).sort((a, b) => a.k - b.k).map((x) => x.m);

export const MSGS: Msg[] = order;
export const SCHEMES = data.schemes as Scheme[];
export const MODES = data.modes as Record<string, { f1: number; precision: number; recall: number; false_alarm_rate: number }>;

// Wall geometry: fixed cells so the camera can address any message.
export const COLS = 14;
export const CELL_W = 620;
export const CELL_H = 250;
export const ROWS = Math.ceil(MSGS.length / COLS);
export const WALL_W = COLS * CELL_W;
export const WALL_H = ROWS * CELL_H;

export function cell(i: number) {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  return { x: col * CELL_W, y: row * CELL_H, cx: col * CELL_W + CELL_W / 2, cy: row * CELL_H + CELL_H / 2 };
}

export const indexOf = (id: string) => MSGS.findIndex((m) => m.id === id);

/** First message on the wall whose text contains `needle`. */
export function find(needle: string) {
  const i = MSGS.findIndex((m) => m.text.includes(needle));
  if (i < 0) throw new Error(`No message contains "${needle}"`);
  return i;
}
