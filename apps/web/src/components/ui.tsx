import { useI18n } from '../i18n';
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X, type LucideIcon } from 'lucide-react';
import { Mascot } from './Mascot';

/**
 * Bottom sheet for secondary content. Rendered into <body>: the page transition in AppShell moves its
 * content with a transform, and a fixed element inside a transformed one would ride along with it.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { d } = useI18n();
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: 60 }}
            animate={{ y: 0, transition: { type: 'spring', stiffness: 420, damping: 34 } }}
            exit={{ y: 60, transition: { duration: 0.15 } }}
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-[1.75rem] bg-white px-5 pt-3"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" aria-hidden />
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg leading-tight font-black">{title}</h2>
              <button onClick={onClose} aria-label={d.common.close} className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 text-muted">
                <X size={20} strokeWidth={2.6} />
              </button>
            </div>
            <div className="pb-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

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

/**
 * A whole page that is still loading: in the middle of the screen, not stuck to the top.
 * The height leaves room for the tab bar (pb-28 in AppShell), so inside the app it is centred
 * on what you can see; on full-screen pages it sits a little above the middle.
 */
const PAGE_MIDDLE = 'flex min-h-[calc(100dvh-7rem)] flex-col items-center justify-center px-6 text-center';

export function Spinner({ label }: { label?: string }) {
  const { d } = useI18n();
  return (
    <div role="status" className={`${PAGE_MIDDLE} gap-3 text-muted`}>
      <div className="size-10 animate-spin rounded-full border-4 border-brand-soft border-t-brand" />
      <span className="font-semibold">{label ?? d.common.loading}</span>
    </div>
  );
}

/** A page that could not load: same place as the spinner, says what happened and offers one way out. */
export function PageError({ text, action }: { text?: string; action?: { label: string; onClick: () => void } }) {
  const { d } = useI18n();
  return (
    <div role="alert" className={`${PAGE_MIDDLE} mx-auto max-w-md gap-4`}>
      <Mascot mood="sad" size={120} />
      <p className="text-lg leading-snug font-bold text-ink">{text ?? d.common.loadFailed}</p>
      <Button onClick={action?.onClick ?? (() => window.location.reload())}>{action?.label ?? d.common.retry}</Button>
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
