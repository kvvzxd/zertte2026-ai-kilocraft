import { useRef } from 'react';
import { NavLink, useLocation, useOutlet } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Home, BookOpen, ScanSearch, Users, UserRound } from 'lucide-react';
import { useInbox } from '../lib/queries';
import { useI18n } from '../i18n';

const TABS: { to: string; key: 'home' | 'lessons' | 'check' | 'family' | 'profile'; icon: typeof Home }[] = [
  { to: '/home', key: 'home', icon: Home },
  { to: '/lessons', key: 'lessons', icon: BookOpen },
  { to: '/check', key: 'check', icon: ScanSearch },
  { to: '/family', key: 'family', icon: Users },
  { to: '/profile', key: 'profile', icon: UserRound },
];
const tabIndex = (p: string) => Math.max(0, TABS.findIndex((t) => p.startsWith(t.to)));

export function AppShell() {
  const { d } = useI18n();
  const { data: inbox } = useInbox();
  const unread = (inbox ?? []).length;
  const loc = useLocation();
  const outlet = useOutlet();
  // Pages slide in from the side of the tab you tapped.
  const prev = useRef(tabIndex(loc.pathname));
  const cur = tabIndex(loc.pathname);
  const dir = cur === prev.current ? 0 : cur > prev.current ? 1 : -1;
  prev.current = cur;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <div className="flex-1 overflow-x-hidden pb-28">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={loc.pathname}
            custom={dir}
            initial={{ x: dir * 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1, transition: { type: 'spring', stiffness: 380, damping: 32 } }}
            exit={{ x: dir * -30, opacity: 0, transition: { duration: 0.12 } }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </div>
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t-2 border-line bg-white/95 backdrop-blur">
        {/* Fixed 5 equal columns: must fit 360 px phones even in large-text mode. */}
        <ul className="mx-auto grid max-w-md grid-cols-5 gap-0.5 px-1 pt-2">
          {TABS.map(({ to, key, icon: Icon }) => (
            <li key={to} className="min-w-0">
              <NavLink to={to} className={({ isActive }) => `relative flex w-full flex-col items-center gap-0.5 rounded-xl2 py-1.5 font-extrabold ${isActive ? 'text-brand-dark' : 'text-muted'}`}>
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-xl2 bg-brand-soft" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />}
                    <motion.span className="relative" animate={isActive ? { y: [0, -5, 0], scale: [1, 1.15, 1] } : { y: 0, scale: 1 }} transition={{ duration: 0.35 }}>
                      <Icon size={26} strokeWidth={2.5} />
                    </motion.span>
                    <span className="relative w-full truncate text-center text-[11px] leading-tight">{d.nav[key]}</span>
                    {to === '/home' && unread > 0 && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 600, damping: 14 }}
                        className="absolute top-0.5 right-3 grid size-5 place-items-center rounded-full bg-danger text-[0.7rem] font-black text-white"
                      >
                        {unread}
                      </motion.span>
                    )}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
