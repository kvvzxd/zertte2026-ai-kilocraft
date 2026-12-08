import { useI18n } from '../i18n';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

type Variant = 'primary' | 'gold' | 'ghost' | 'soft' | 'danger' | 'ok';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-white border-brand-dark hover:brightness-105',
  gold: 'bg-gold text-ink border-gold-dark hover:brightness-105',
  ghost: 'bg-white text-brand-dark border-line hover:bg-sky-50 border-2 border-b-4',
  soft: 'bg-brand-soft text-brand-dark border-sky-200 hover:brightness-[0.98]',
  danger: 'bg-danger text-white border-danger-dark hover:brightness-105',
  ok: 'bg-ok text-white border-ok-dark hover:brightness-105',
};

export function Button({
  variant = 'primary',
  size = 'md',
  block,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'md' | 'sm'; block?: boolean }) {
  return (
    <button className={`btn ${size === 'sm' ? 'btn-sm' : ''} ${VARIANTS[variant]} ${block ? 'w-full' : ''} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function Field({ label, hint, error, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-bold text-ink">{label}</span>
      <input
        className={`w-full rounded-xl2 border-2 bg-white px-4 py-3 text-lg outline-none transition focus:border-brand ${error ? 'border-danger' : 'border-line'}`}
        {...rest}
      />
      {error ? <span className="mt-1 block text-danger-dark font-semibold">{error}</span> : hint ? <span className="mt-1 block text-muted">{hint}</span> : null}
    </label>
  );
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`card p-5 ${className}`}>{children}</div>;
}

export function Spinner({ label }: { label?: string }) {
  const { d } = useI18n();
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-16 text-muted">
      <div className="size-10 animate-spin rounded-full border-4 border-brand-soft border-t-brand" />
      <span className="font-semibold">{label ?? d.common.loading}</span>
    </div>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'danger' | 'ok'; children: ReactNode }) {
  const cls = tone === 'danger' ? 'bg-red-50 border-red-200 text-danger-dark' : tone === 'ok' ? 'bg-green-50 border-green-200 text-ok-dark' : 'bg-brand-soft border-sky-200 text-brand-dark';
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`rounded-xl2 border-2 px-4 py-3 font-semibold ${cls}`}>
      {children}
    </div>
  );
}

/** Page title row shared by the tab screens: coloured icon tile, title, one-line lead. */
export function PageHeader({ icon: Icon, title, lead, tone = 'bg-brand' }: { icon: LucideIcon; title: string; lead?: string; tone?: string }) {
  return (
    <header className="flex items-start gap-3">
      <div className={`grid size-12 shrink-0 place-items-center rounded-2xl text-white shadow-[inset_0_-4px_0_rgb(0_0_0/0.15)] ${tone}`}>
        <Icon size={26} strokeWidth={2.4} />
      </div>
      <div className="min-w-0 flex-1">
        <h1 className="text-[1.45rem] leading-tight font-black">{title}</h1>
        {lead && <p className="mt-0.5 leading-snug font-semibold text-muted">{lead}</p>}
      </div>
    </header>
  );
}

/** Two-option switch (tabs inside a page). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; icon?: LucideIcon }[]; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl2 bg-line/70 p-1">
      {options.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[0.9rem] px-2 text-center text-[min(0.9rem,16px)] leading-tight font-extrabold text-balance transition ${value === id ? 'bg-white text-brand-dark shadow-sm' : 'text-muted'}`}
        >
          {/* Icons only where there is room: on a 360–400 px phone the label needs the whole tab. */}
          {Icon && <Icon size={18} strokeWidth={2.6} className="hidden shrink-0 min-[430px]:block" />}
          {label}
        </button>
      ))}
    </div>
  );
}
