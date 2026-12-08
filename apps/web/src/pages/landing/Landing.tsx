// Public landing at "/" in a browser (the QR in the video points here). The app itself opens only inside
// the Android shell, where "/" is the welcome screen (App.tsx, IN_APP_SHELL).
// Two separate compositions: a single column for phones, a two-column page from 1024 px.
// Reviewed with nomoreslop: no eyebrow over the title, no section reveals, no anchor nav on a two-screen page,
// one download action on screen at a time, attack conditions grouped next to the attack demo.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import QRCode from 'qrcode';
import { BookOpen, Check, ChevronDown, Download, ExternalLink, Globe, SearchCheck, Users, type LucideIcon } from 'lucide-react';
import { Mascot } from '../../components/Mascot';
import { HopMascot, PhoneMessage } from '../../components/flow';
import { LANGS, fmt, useI18n, type Lang } from '../../i18n';
import { HeroScene } from './HeroScene';
import { STAT_SOURCE_URL, landingDict, type LandingDict } from './strings';

const APK_URL = '/download/SaqBol.apk';
type Apk = { version: string | null; bytes: number; minAndroid: string };

// ---------- environment ----------

const DESKTOP = '(min-width: 1024px)';
function useDesktop(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(DESKTOP);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => matchMedia(DESKTOP).matches,
  );
}

const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Version and size come from apk.json written by scripts/publish-apk.mjs; without it the button still works. */
function useApk(): Apk | null {
  const [apk, setApk] = useState<Apk | null>(null);
  useEffect(() => {
    fetch('/download/apk.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? (r.json() as Promise<Apk>) : null))
      .then(setApk)
      .catch(() => undefined);
  }, []);
  return apk;
}

/** True while the element is off screen (scrolled past, or below the fold on a short phone). */
function useOffscreen(ref: RefObject<HTMLElement | null>, enabled = true): boolean {
  const [off, setOff] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const io = new IntersectionObserver(([e]) => setOff(!e!.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [ref, enabled]);
  return off;
}

function apkMeta(t: LandingDict, apk: Apk | null, lang: Lang, short = false): string | null {
  if (!apk?.version) return null;
  const size = new Intl.NumberFormat(lang === 'en' ? 'en' : 'ru', { maximumFractionDigits: 1 }).format(apk.bytes / 1048576);
  return fmt(short ? t.metaShort : t.meta, { min: apk.minAndroid, size, v: apk.version });
}

// ---------- shared pieces ----------

function Logo({ size = 34 }: { size?: number }) {
  return (
    <a href="/" className="flex items-center gap-1.5" aria-label="SaqBol">
      <Mascot size={size} idle={false} />
      <span className="text-[1.05rem] font-black tracking-tight text-brand-dark">SaqBol</span>
    </a>
  );
}

const NATIVE: Record<Lang, string> = { kk: 'Қазақша', ru: 'Русский', en: 'English' };
const SHORT: Record<Lang, string> = { kk: 'Қаз', ru: 'Рус', en: 'Eng' };

/** Compact language menu: one small trigger, three rows in a popover. */
function LangMenu({ label }: { label: string }) {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-1 rounded-full px-2.5 text-[0.8rem] font-extrabold text-brand-dark transition hover:bg-line/70"
      >
        <Globe size={15} strokeWidth={2.6} />
        {SHORT[lang]}
        <ChevronDown size={14} strokeWidth={3} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ type: 'spring', stiffness: 520, damping: 32 }}
            className="absolute top-full right-0 z-50 mt-1 w-36 origin-top-right rounded-2xl border-2 border-line bg-white p-1 shadow-[0_12px_28px_-14px_rgb(3_105_161/0.4)]"
          >
            {LANGS.map((l) => (
              <li key={l}>
                <button
                  role="menuitemradio"
                  aria-checked={l === lang}
                  onClick={() => {
                    setLang(l);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-[0.8rem] font-bold transition hover:bg-sky-50 ${l === lang ? 'text-brand-dark' : 'text-ink'}`}
                >
                  {NATIVE[l]}
                  {l === lang && <Check size={15} strokeWidth={3} />}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

function DownloadButton({ t, small, className = '' }: { t: LandingDict; small?: boolean; className?: string }) {
  return (
    <a href={APK_URL} download="SaqBol.apk" className={`btn border-brand-dark bg-brand whitespace-nowrap text-white hover:brightness-105 ${small ? 'btn-sm' : 'px-6'} ${className}`}>
      <Download size={small ? 16 : 20} strokeWidth={2.8} />
      {small ? t.downloadShort : t.download}
    </a>
  );
}

function InstallSteps({ t }: { t: LandingDict }) {
  return (
    <details className="group text-[0.8rem]">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-bold text-brand-dark select-none [&::-webkit-details-marker]:hidden">
        {t.install.title}
        <ChevronDown size={14} strokeWidth={3} className="transition-transform group-open:rotate-180" />
      </summary>
      <ol className="mt-2 space-y-1.5">
        {t.install.steps.map((s, k) => (
          <li key={k} className="flex gap-2 leading-snug font-semibold text-muted">
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-soft text-[0.7rem] font-black text-brand-dark">{k + 1}</span>
            {s}
          </li>
        ))}
      </ol>
    </details>
  );
}

function Qr({ url, alt }: { url: string; alt: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    void QRCode.toDataURL(url, { margin: 0, width: 220, color: { dark: '#0f172a', light: '#ffffff' } }).then(setSrc);
  }, [url]);
  return <span className="grid size-[5.6rem] shrink-0 place-items-center rounded-xl border-2 border-b-4 border-line bg-white p-1.5">{src && <img src={src} alt={alt} className="size-full" />}</span>;
}

function H2({ children }: { children: ReactNode }) {
  return <h2 className="text-[1.3rem] leading-tight font-black">{children}</h2>;
}

function TryDemo({ t }: { t: LandingDict }) {
  const [found, setFound] = useState(0);
  const all = found >= t.try.flags.length;
  return (
    <>
      <H2>{t.try.title}</H2>
      <p className="mt-1 text-[0.9rem] font-semibold text-muted">{t.try.lead}</p>
      <div className="mt-4">
        <PhoneMessage sender={t.try.sender} channel="sms" lines={[t.try.line]} flags={t.try.flags} onFound={setFound} />
      </div>
      <AnimatePresence>
        {all && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex items-center gap-3 rounded-2xl bg-green-50 p-2.5 pr-4">
            <HopMascot mood="proud" size={52} />
            <p className="text-[0.85rem] leading-snug font-bold text-ok-dark">{t.try.done}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** The conditions a worried relative asks about first; they belong next to the attack demo. */
function Attacks({ t }: { t: LandingDict }) {
  return (
    <>
      <H2>{t.attacks.title}</H2>
      <ul className="mt-3 space-y-2.5">
        {t.attacks.items.map((s, k) => (
          <li key={k} className="flex gap-2.5 text-[0.92rem] leading-snug font-semibold">
            <span className="mt-[0.55em] size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
            {s}
          </li>
        ))}
      </ul>
    </>
  );
}

const INSIDE: { icon: LucideIcon; fg: string; bg: string; edge: string }[] = [
  { icon: BookOpen, fg: '#0369a1', bg: '#e0f2fe', edge: '#7dd3fc' },
  { icon: SearchCheck, fg: '#15803d', bg: '#dcfce7', edge: '#86efac' },
  { icon: Users, fg: '#be123c', bg: '#ffe4e6', edge: '#fda4af' },
];

function InsideItem({ k, item }: { k: number; item: { t: string; d: string } }) {
  const c = INSIDE[k]!;
  const Icon = c.icon;
  return (
    <li className="flex gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-[30%]" style={{ background: c.bg, color: c.fg, boxShadow: `inset 0 -3px 0 ${c.edge}` }} aria-hidden>
        <Icon size={18} strokeWidth={2.5} />
      </span>
      <div>
        <div className="text-[0.92rem] leading-snug font-extrabold">{item.t}</div>
        <div className="mt-0.5 text-[0.8rem] leading-snug font-semibold text-muted">{item.d}</div>
      </div>
    </li>
  );
}

function Stat({ t }: { t: LandingDict }) {
  return (
    <div className="rounded-2xl bg-orange-50 p-3.5">
      <div className="text-[1.35rem] leading-none font-black text-flame">{t.stat.value}</div>
      <p className="mt-1.5 text-[0.8rem] leading-snug font-bold text-ink">{t.stat.text}</p>
      <a href={STAT_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[0.7rem] font-semibold text-muted underline underline-offset-2">
        <ExternalLink size={11} /> {t.stat.source}
      </a>
    </div>
  );
}

function Footer({ t, className = '' }: { t: LandingDict; className?: string }) {
  return (
    <footer className={`flex flex-wrap items-center gap-x-5 gap-y-2 border-t-2 border-line pt-5 text-[0.78rem] font-semibold text-muted ${className}`}>
      <span>
        <span className="font-extrabold text-ink">SaqBol</span> · {t.outro}
      </span>
      <span className="flex gap-4 sm:ml-auto">
        <Link to="/privacy" className="hover:text-brand-dark">{t.footer.privacy}</Link>
        <Link to="/terms" className="hover:text-brand-dark">{t.footer.terms}</Link>
        <span>AI FEST 2026</span>
      </span>
    </footer>
  );
}

// ---------- phone layout ----------

function Mobile({ t, apk, lang }: { t: LandingDict; apk: Apk | null; lang: Lang }) {
  const meta = apkMeta(t, apk, lang);
  const heroBtn = useRef<HTMLDivElement>(null);
  const showBar = useOffscreen(heroBtn, !IS_IOS);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-13 max-w-xl items-center justify-between px-4">
          <Logo size={30} />
          <LangMenu label={t.lang} />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pb-24">
        <section className="pt-5">
          <HeroScene t={t} size="sm" />
          <h1 className="mt-4 text-[1.6rem] leading-[1.12] font-black tracking-tight">{t.hero.title}</h1>
          <p className="mt-2 text-[0.92rem] leading-relaxed font-semibold text-muted">{t.hero.lead}</p>
          <div className="mt-5">
            {IS_IOS ? (
              <p className="rounded-2xl bg-brand-soft p-3 text-[0.85rem] leading-snug font-bold text-brand-dark">{t.iosNote}</p>
            ) : (
              <>
                <div ref={heroBtn}>
                  <DownloadButton t={t} className="w-full" />
                </div>
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  {meta && <span className="text-[0.75rem] font-semibold text-muted">{meta}</span>}
                  <InstallSteps t={t} />
                </div>
              </>
            )}
          </div>
        </section>

        <section className="mt-12">
          <TryDemo t={t} />
        </section>

        <section className="mt-10">
          <Attacks t={t} />
        </section>

        <section className="mt-10">
          <H2>{t.inside.title}</H2>
          <ul className="mt-4 space-y-4">
            {t.inside.items.map((it, k) => (
              <InsideItem key={k} k={k} item={it} />
            ))}
          </ul>
          <div className="mt-6">
            <Stat t={t} />
          </div>
        </section>

        <Footer t={t} className="mt-12" />
      </main>

      <AnimatePresence>
        {showBar && (
          <motion.div
            initial={{ y: '110%' }}
            animate={{ y: 0 }}
            exit={{ y: '110%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-white/95 px-4 pt-2.5 backdrop-blur-md"
          >
            <div className="mx-auto flex max-w-xl items-center gap-2.5">
              <Mascot size={34} idle={false} />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-[0.85rem] font-black">SaqBol</div>
                {apk && <div className="truncate text-[0.68rem] font-semibold text-muted">{apkMeta(t, apk, lang, true)}</div>}
              </div>
              <DownloadButton t={t} small />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ---------- desktop layout ----------

function Desktop({ t, apk, lang }: { t: LandingDict; apk: Apk | null; lang: Lang }) {
  const meta = apkMeta(t, apk, lang);
  const heroBtn = useRef<HTMLDivElement>(null);
  const headerBtn = useOffscreen(heroBtn);
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-6xl items-center gap-2 px-8">
          <Logo />
          <div className="ml-auto">
            <LangMenu label={t.lang} />
          </div>
          {/* The header offers the download only once the hero button has scrolled away: one download on screen. */}
          <AnimatePresence initial={false}>
            {headerBtn && (
              <motion.div initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.18 }}>
                <DownloadButton t={t} small />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-center gap-10 px-8 pt-14 pb-16 xl:gap-14">
          <div>
            <h1 className="max-w-[35rem] text-[2.45rem] leading-[1.08] font-black tracking-tight">{t.hero.title}</h1>
            <p className="mt-4 max-w-[32rem] text-[1rem] leading-relaxed font-semibold text-muted">{t.hero.lead}</p>

            <div className="mt-8 flex flex-wrap items-start gap-x-5 gap-y-4">
              <div className="flex flex-col gap-2">
                <div ref={heroBtn} className="flex">
                  <DownloadButton t={t} />
                </div>
                {meta && <span className="text-[0.72rem] font-semibold text-muted">{meta}</span>}
                <InstallSteps t={t} />
              </div>
              <div className="hidden h-[5.6rem] w-0.5 shrink-0 rounded-full bg-line xl:block" />
              <div className="flex items-center gap-3">
                <Qr url={`${location.origin}${APK_URL}`} alt={t.download} />
                <p className="w-[8.5rem] text-[0.75rem] leading-snug font-bold text-muted">{t.qr}</p>
              </div>
            </div>
          </div>

          <div className="flex justify-center">
            <HeroScene t={t} size="lg" />
          </div>
        </section>

        <div className="border-y-2 border-line bg-white">
          <section className="mx-auto grid max-w-6xl grid-cols-[minmax(0,25rem)_minmax(0,1fr)] gap-16 px-8 py-14">
            <div>
              <TryDemo t={t} />
            </div>
            <div className="max-w-[30rem] pt-1">
              <Attacks t={t} />
            </div>
          </section>
        </div>

        <section className="mx-auto max-w-6xl px-8 py-14">
          <H2>{t.inside.title}</H2>
          <ul className="mt-6 grid grid-cols-4 items-start gap-x-10">
            {t.inside.items.map((it, k) => (
              <InsideItem key={k} k={k} item={it} />
            ))}
            <li>
              <Stat t={t} />
            </li>
          </ul>
        </section>

        <div className="mx-auto max-w-6xl px-8 pb-10">
          <Footer t={t} />
        </div>
      </main>
    </>
  );
}

export function Landing() {
  const { lang } = useI18n();
  const t = landingDict(lang);
  const apk = useApk();
  const desktop = useDesktop();
  useEffect(() => {
    document.title = t.title;
    return () => {
      document.title = 'SaqBol';
    };
  }, [t.title]);
  return <MotionConfig reducedMotion="user">{desktop ? <Desktop t={t} apk={apk} lang={lang} /> : <Mobile t={t} apk={apk} lang={lang} />}</MotionConfig>;
}
