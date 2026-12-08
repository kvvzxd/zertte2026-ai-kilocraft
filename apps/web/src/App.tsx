import { useEffect, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, ScrollRestoration, useLocation } from 'react-router';
import { useMe } from './lib/queries';
import { rememberNext } from './lib/next';
import { Spinner } from './components/ui';
import { AppShell } from './components/AppShell';
import { UpdatePrompt } from './components/UpdatePrompt';
import { Welcome } from './pages/Welcome';
import { AuthPage } from './pages/Auth';
import { Onboarding } from './pages/Onboarding';
import { Home } from './pages/Home';
import { Lessons } from './pages/Lessons';
import { Lesson } from './pages/Lesson';
import { Profile } from './pages/Profile';
import { AttackScene } from './pages/AttackScene';
import { AttackResult } from './pages/AttackResult';
import { Check } from './pages/Check';
import { Family, Join } from './pages/Family';
import { Admin } from './pages/Admin';
import { Privacy, Terms } from './pages/Legal';
import { useQueryClient } from '@tanstack/react-query';
import { useI18n } from './i18n';
import { api } from './lib/api';
import { IN_APP_SHELL } from './lib/native';
import { Landing } from './pages/landing/Landing';

/** Applies the large-text preference globally (seniors) and keeps the UI language in sync with the profile. */
function Root() {
  const { data: me } = useMe();
  const { lang, setLang } = useI18n();
  const qc = useQueryClient();
  useEffect(() => {
    document.documentElement.classList.toggle('large-text', Boolean(me?.profile.large_text));
  }, [me?.profile.large_text]);
  useEffect(() => {
    if (!me) return;
    if (!me.profile.onboarded_at && me.profile.lang !== lang) {
      // A guest picked a language before signing up: keep it and save it to the new profile.
      void api('/api/profile', { method: 'PATCH', body: { lang } }).then(() => qc.invalidateQueries({ queryKey: ['me'] }));
    } else if (me.profile.onboarded_at && me.profile.lang !== lang) {
      setLang(me.profile.lang);
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.profile.lang, me?.profile.onboarded_at]);
  return (
    <>
      <UpdatePrompt />
      <ScrollRestoration />
      <Outlet />
    </>
  );
}

function Gate({ need, children }: { need: 'guest' | 'user' | 'onboarded'; children: ReactNode }) {
  const { data: me, isLoading, isError } = useMe();
  const { d } = useI18n();
  const loc = useLocation();
  if (isLoading) return <Spinner />;
  if (isError) return <div className="mx-auto max-w-md p-6 text-center font-bold text-danger-dark">{d.common.offline}</div>;
  if (need === 'guest') return me ? <Navigate to={me.profile.onboarded_at ? '/home' : '/onboarding'} replace /> : <>{children}</>;
  if (!me) {
    rememberNext(loc.pathname + loc.search);
    return <Navigate to="/" replace />;
  }
  if (need === 'onboarded' && !me.profile.onboarded_at) {
    rememberNext(loc.pathname + loc.search);
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
}

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      // "/" is the public landing in a browser (QR in the video); inside the Android app it is the welcome screen.
      // Signed-out visitors of any app page land here too (Gate), so in a browser the app is reached via the APK.
      { path: '/', element: IN_APP_SHELL ? <Gate need="guest"><Welcome /></Gate> : <Landing /> },
      { path: '/login', element: <Gate need="guest"><AuthPage mode="login" /></Gate> },
      { path: '/register', element: <Gate need="guest"><AuthPage mode="register" /></Gate> },
      { path: '/onboarding', element: <Gate need="user"><Onboarding /></Gate> },
      { path: '/privacy', element: <Privacy /> },
      { path: '/terms', element: <Terms /> },
      { path: '/join/:code', element: <Gate need="onboarded"><Join /></Gate> },
      // Attack scenes are full-screen: they must look like another app, not like SaqBol.
      { path: '/a/:id', element: <Gate need="onboarded"><AttackScene /></Gate> },
      { path: '/a/:id/result', element: <Gate need="onboarded"><AttackResult /></Gate> },
      { path: '/lessons/:id', element: <Gate need="onboarded"><Lesson /></Gate> },
      {
        element: <Gate need="onboarded"><AppShell /></Gate>,
        children: [
          { path: '/home', element: <Home /> },
          { path: '/lessons', element: <Lessons /> },
          { path: '/check', element: <Check /> },
          { path: '/family', element: <Family /> },
          { path: '/profile', element: <Profile /> },
          { path: '/admin', element: <Admin /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
