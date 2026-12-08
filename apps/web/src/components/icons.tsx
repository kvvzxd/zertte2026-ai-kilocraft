import { useI18n } from '../i18n';
import { motion } from 'motion/react';
import {
  Landmark,
  Siren,
  Building2,
  HeartHandshake,
  KeyRound,
  ShoppingBag,
  Package,
  Gift,
  TrendingUp,
  BriefcaseBusiness,
  Wrench,
  HandCoins,
  Pill,
  Smartphone,
  ShieldAlert,
  Timer,
  BadgeCheck,
  Megaphone,
  Coins,
  HeartCrack,
  Eye,
  Lock,
  Handshake,
  MessageCircleHeart,
  type LucideIcon,
} from 'lucide-react';

/** Category → icon + palette. Tiles have a darker bottom edge, like the app's 3D buttons. */
export const CATEGORY: Record<string, { icon: LucideIcon; label: string; fg: string; bg: string; edge: string }> = {
  bank: { icon: Landmark, label: 'Банк', fg: '#1d4ed8', bg: '#dbeafe', edge: '#93c5fd' },
  police: { icon: Siren, label: 'Полиция', fg: '#4338ca', bg: '#e0e7ff', edge: '#a5b4fc' },
  government: { icon: Building2, label: 'Госуслуги', fg: '#0f766e', bg: '#ccfbf1', edge: '#5eead4' },
  family: { icon: HeartHandshake, label: 'Родные', fg: '#be123c', bg: '#ffe4e6', edge: '#fda4af' },
  'account-takeover': { icon: KeyRound, label: 'Аккаунт', fg: '#6d28d9', bg: '#ede9fe', edge: '#c4b5fd' },
  marketplace: { icon: ShoppingBag, label: 'Покупки', fg: '#b45309', bg: '#fef3c7', edge: '#fcd34d' },
  delivery: { icon: Package, label: 'Доставка', fg: '#c2410c', bg: '#ffedd5', edge: '#fdba74' },
  prize: { icon: Gift, label: 'Выигрыш', fg: '#be185d', bg: '#fce7f3', edge: '#f9a8d4' },
  investment: { icon: TrendingUp, label: 'Вложения', fg: '#047857', bg: '#d1fae5', edge: '#6ee7b7' },
  job: { icon: BriefcaseBusiness, label: 'Работа', fg: '#0e7490', bg: '#cffafe', edge: '#67e8f9' },
  utilities: { icon: Wrench, label: 'Коммуналка', fg: '#334155', bg: '#e2e8f0', edge: '#94a3b8' },
  charity: { icon: HandCoins, label: 'Сборы', fg: '#b91c1c', bg: '#fee2e2', edge: '#fca5a5' },
  medical: { icon: Pill, label: 'Здоровье', fg: '#15803d', bg: '#dcfce7', edge: '#86efac' },
  'remote-access': { icon: Smartphone, label: 'Приложения', fg: '#7e22ce', bg: '#f3e8ff', edge: '#d8b4fe' },
  dating: { icon: MessageCircleHeart, label: 'Знакомства', fg: '#9d174d', bg: '#fce7f3', edge: '#f9a8d4' },
};
const FALLBACK = { icon: ShieldAlert, label: 'Схема', fg: '#0369a1', bg: '#e0f2fe', edge: '#7dd3fc' };

export function categoryOf(c: string) {
  return CATEGORY[c] ?? FALLBACK;
}

export function CategoryTile({ category, size = 56, className = '' }: { category: string; size?: number; className?: string }) {
  const c = categoryOf(category);
  const Icon = c.icon;
  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-[30%] ${className}`}
      style={{ width: size, height: size, background: c.bg, color: c.fg, boxShadow: `inset 0 -${Math.max(3, size / 14)}px 0 ${c.edge}` }}
      aria-hidden
    >
      <Icon size={size * 0.5} strokeWidth={2.4} />
    </span>
  );
}

export const TACTIC: Record<string, { icon: LucideIcon; label: string }> = {
  urgency: { icon: Timer, label: 'Торопят' },
  authority: { icon: BadgeCheck, label: 'Притворяются начальством' },
  fear: { icon: Megaphone, label: 'Пугают' },
  greed: { icon: Coins, label: 'Обещают деньги' },
  sympathy: { icon: HeartCrack, label: 'Давят на жалость' },
  curiosity: { icon: Eye, label: 'Разжигают любопытство' },
  secrecy: { icon: Lock, label: 'Просят молчать' },
  trust: { icon: Handshake, label: 'Втираются в доверие' },
};

export function TacticChip({ tactic, tone = 'light' }: { tactic: string; tone?: 'light' | 'white' }) {
  const { d } = useI18n();
  const t = TACTIC[tactic];
  if (!t) return null;
  const Icon = t.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-extrabold text-brand-dark ${tone === 'white' ? 'bg-white' : 'bg-brand-soft'}`}>
      <Icon size={16} strokeWidth={2.6} />
      {d.tactics[tactic as keyof typeof d.tactics] ?? t.label}
    </span>
  );
}

// ---------- stat icons (own SVGs, animated in character) ----------

/** Flame flickers from its base, like a real flame — not a generic pulse. */
export function FlameIcon({ size = 36, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      style={{ transformOrigin: '50% 95%' }}
      animate={lit ? { scaleY: [1, 1.08, 0.96, 1.05, 1], scaleX: [1, 0.96, 1.03, 0.98, 1], rotate: [0, -2, 1.5, -1, 0] } : undefined}
      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
      aria-hidden
    >
      <defs>
        <linearGradient id="fl-o" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={lit ? '#ea580c' : '#94a3b8'} />
          <stop offset="1" stopColor={lit ? '#fb923c' : '#cbd5e1'} />
        </linearGradient>
      </defs>
      <path d="M16 2c1.5 5 7 8 7 15a7 7 0 0 1-14 0c0-3 1.3-5.2 3-7 .3 2.4 1.4 3.6 2.6 4C13 10 14 6 16 2Z" fill="url(#fl-o)" stroke={lit ? '#9a3412' : '#64748b'} strokeWidth="1.6" strokeLinejoin="round" />
      {lit && <path d="M16 15c1 2 3.3 3.2 3.3 6a3.3 3.3 0 0 1-6.6 0c0-1.6.8-2.6 1.7-3.4.2 1 .6 1.5 1.1 1.7-.3-1.6 0-3 .5-4.3Z" fill="#fde047" />}
    </motion.svg>
  );
}

/** Shield with a light sweep across it every few seconds. */
export function ShieldIcon({ size = 36 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
      <defs>
        <clipPath id="sh-clip">
          <path d="M16 2.5 27 6.5v8.2c0 7-4.6 12-11 14.8C9.6 26.7 5 21.7 5 14.7V6.5Z" />
        </clipPath>
      </defs>
      <path d="M16 2.5 27 6.5v8.2c0 7-4.6 12-11 14.8C9.6 26.7 5 21.7 5 14.7V6.5Z" fill="#22c55e" stroke="#15803d" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="m11 16 3.5 3.5L21.5 12" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <g clipPath="url(#sh-clip)">
        <motion.rect x="-12" y="-4" width="7" height="40" fill="#fff" opacity="0.45" transform="rotate(20)" animate={{ x: [-12, 40] }} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 3.2, ease: 'easeInOut' }} />
      </g>
    </svg>
  );
}

/** Star that twinkles: a quick turn and a glint. */
export function StarIcon({ size = 36 }: { size?: number }) {
  return (
    <motion.svg viewBox="0 0 32 32" width={size} height={size} animate={{ rotate: [0, 14, 0], scale: [1, 1.12, 1] }} transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 2.6 }} aria-hidden>
      <path d="m16 3 3.9 8 8.6 1.2-6.3 6 1.6 8.6L16 22.6 8.2 26.8l1.6-8.6-6.3-6L12.1 11Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="m12.6 12.6 2-4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
    </motion.svg>
  );
}
