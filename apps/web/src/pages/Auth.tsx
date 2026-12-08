import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { Eye, EyeOff } from 'lucide-react';
import { authClient, authErrorText } from '../lib/auth';
import { takeNext } from '../lib/next';
import { isNativeApp, nativeCall } from '../lib/native';
import { useConfig } from '../lib/queries';
import { Button, Field, Notice } from '../components/ui';
import { HopMascot, pop, stagger } from '../components/flow';
import { LangSwitch } from '../components/LangSwitch';
import { useI18n } from '../i18n';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const nav = useNavigate();
  const qc = useQueryClient();
  const { d } = useI18n();
  const { data: cfg } = useConfig();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = isRegister
      ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
      : await authClient.signIn.email({ email: email.trim(), password });
    setBusy(false);
    if (res.error) {
      setError(authErrorText(d, res.error.code));
      return;
    }
    await qc.invalidateQueries({ queryKey: ['me'] });
    nav(isRegister ? '/onboarding' : takeNext('/home'), { replace: true });
  }

  async function google() {
    setError(null);
    if (isNativeApp()) {
      // N1: Google blocks OAuth inside WebView, so the app signs in natively and hands us an ID token.
      let idToken: string;
      try {
        ({ idToken } = await nativeCall('googleSignIn'));
      } catch (e) {
        if ((e as Error).message !== 'cancelled') setError(d.auth.errors.generic);
        return;
      }
      setBusy(true);
      const res = await authClient.signIn.social({ provider: 'google', idToken: { token: idToken } });
      setBusy(false);
      if (res?.error) {
        setError(authErrorText(d, res.error.code));
        return;
      }
      await qc.invalidateQueries({ queryKey: ['me'] });
      nav(takeNext('/home'), { replace: true }); // Gate sends new users on to /onboarding
      return;
    }
    const res = await authClient.signIn.social({ provider: 'google', callbackURL: '/home', newUserCallbackURL: '/onboarding' });
    if (res?.error) setError(authErrorText(d, res.error.code));
  }

  return (
    <motion.main variants={stagger} initial="hidden" animate="show" className="safe-top safe-bottom mx-auto flex min-h-dvh max-w-md flex-col px-6">
      <motion.div variants={pop} className="flex items-center justify-between pt-1">
        <HopMascot mood={error ? 'sad' : 'happy'} size={64} />
        <LangSwitch />
      </motion.div>
      <motion.h1 variants={pop} className="mt-3 text-3xl font-black text-ink">
        {isRegister ? d.auth.registerTitle : d.auth.loginTitle}
      </motion.h1>

      <motion.form variants={pop} onSubmit={submit} className="mt-5 space-y-4" noValidate>
        {isRegister && <Field label={d.auth.name} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />}
        <Field label={d.auth.email} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <div className="relative">
          <Field
            label={d.auth.password}
            type={showPw ? 'text' : 'password'}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            hint={isRegister ? d.auth.passwordHint : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
          <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute top-[2.6rem] right-3 rounded-lg p-1.5 text-muted hover:text-ink" aria-label={showPw ? d.auth.hidePassword : d.auth.showPassword}>
            {showPw ? <EyeOff size={24} /> : <Eye size={24} />}
          </button>
        </div>

        {error && (
          <motion.div initial={{ x: 0 }} animate={{ x: [0, -10, 10, -6, 6, 0] }} transition={{ duration: 0.4 }}>
            <Notice tone="danger">{error}</Notice>
          </motion.div>
        )}

        <Button type="submit" block disabled={busy || !email || password.length < 8 || (isRegister && !name.trim())}>
          {busy ? (isRegister ? d.auth.creating : d.auth.signingIn) : isRegister ? d.auth.register : d.auth.login}
        </Button>
      </motion.form>

      {cfg?.googleEnabled && (
        <motion.div variants={pop}>
          <div className="my-5 flex items-center gap-3 font-semibold text-muted">
            <span className="h-0.5 flex-1 bg-line" /> {d.common.or} <span className="h-0.5 flex-1 bg-line" />
          </div>
          <Button variant="ghost" block onClick={google}>
            <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden>
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            {d.auth.google}
          </Button>
        </motion.div>
      )}

      <motion.p variants={pop} className="mt-auto pt-8 pb-2 text-center font-semibold text-muted">
        {isRegister ? d.auth.haveAccount : d.auth.noAccount}{' '}
        <Link to={isRegister ? '/login' : '/register'} className="text-brand-dark underline">
          {isRegister ? d.auth.login : d.auth.register}
        </Link>
      </motion.p>
    </motion.main>
  );
}
