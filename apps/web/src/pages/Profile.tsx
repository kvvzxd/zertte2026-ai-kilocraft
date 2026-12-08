import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut, Trash2, Type, Swords, PauseCircle, Moon, Wrench } from 'lucide-react';
import { PushCard } from '../components/PushCard';
import { LangSwitch } from '../components/LangSwitch';
import { useI18n } from '../i18n';
import { api } from '../lib/api';
import { authClient } from '../lib/auth';
import { useMe, useProfileMutation, useConfig } from '../lib/queries';
import { Button, Card, Notice } from '../components/ui';

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[36px] w-[62px] shrink-0 rounded-full border-2 transition ${checked ? 'border-brand-dark bg-brand' : 'border-line bg-line'}`}
    >
      <span className={`absolute top-[2px] size-[28px] rounded-full bg-white shadow transition-all ${checked ? 'left-[28px]' : 'left-[2px]'}`} />
    </button>
  );
}

export function Profile() {
  const { d, fmt, date } = useI18n();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const { data: cfg } = useConfig();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const patch = useProfileMutation((v: Record<string, unknown>) => api('/api/profile', { method: 'PATCH', body: v }));
  const consent = useProfileMutation((v: { attacks: boolean }) => api('/api/onboarding', { body: v }));
  const pause = useProfileMutation((v: { hours: number }) => api('/api/attacks/pause', { body: v }));
  if (!me) return null;

  const paused = me.profile.attacks_paused_until && new Date(me.profile.attacks_paused_until) > new Date();

  async function signOut() {
    await authClient.signOut();
    qc.clear();
    nav('/', { replace: true });
  }

  async function deleteAccount() {
    setDeleteError(null);
    const res = await authClient.deleteUser();
    if (res.error) {
      setDeleteError(d.profile.deleteReauth);
      return;
    }
    qc.clear();
    nav('/', { replace: true });
  }

  return (
    <main className="safe-top px-5">
      <h1 className="text-3xl font-black">{d.profile.title}</h1>
      <Card className="mt-4">
        <div className="text-xl font-extrabold">{me.user.name}</div>
        <div className="font-semibold text-muted">{me.user.email}</div>
      </Card>

      <h2 className="mt-6 mb-2 text-lg font-black">{d.profile.attacks}</h2>
      <Card className="space-y-5">
        <div className="flex items-center gap-3">
          <Swords className="shrink-0 text-brand" />
          <div className="min-w-0 flex-1 leading-snug font-bold text-balance">{d.profile.sendAttacks}</div>
          <Toggle label={d.profile.sendAttacks} checked={me.profile.attacks_enabled} onChange={(v) => consent.mutate({ attacks: v })} />
        </div>
        {me.profile.attacks_enabled && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <PauseCircle className="shrink-0 text-gold-dark" />
            <div className="min-w-[9rem] flex-1 leading-snug font-bold text-balance">{paused ? fmt(d.profile.pausedUntil, { time: date(new Date(me.profile.attacks_paused_until!), { time: true }) }) : d.profile.pauseDay}</div>
            <Button variant={paused ? 'primary' : 'ghost'} className="min-h-11 px-4" onClick={() => pause.mutate({ hours: paused ? 0 : 24 })}>
              {paused ? d.profile.resume : d.profile.pause}
            </Button>
          </div>
        )}
        <div className="flex items-center gap-3 text-muted">
          <Moon className="shrink-0" />
          <div className="min-w-0 flex-1 leading-snug font-semibold">
            {fmt(d.profile.quiet, { from: me.profile.quiet_start, to: me.profile.quiet_end })}
          </div>
        </div>
      </Card>

      <h2 className="mt-6 mb-2 text-lg font-black">{d.profile.notifications}</h2>
      <PushCard />

      <h2 className="mt-6 mb-2 text-lg font-black">{d.lang.label}</h2>
      <LangSwitch />

      <h2 className="mt-6 mb-2 text-lg font-black">{d.profile.comfort}</h2>
      <Card>
        <div className="flex items-center gap-3">
          <Type className="shrink-0 text-brand" />
          <div className="min-w-0 flex-1 leading-snug font-bold text-balance">{d.profile.largeText}</div>
          <Toggle label={d.profile.largeText} checked={me.profile.large_text} onChange={(v) => patch.mutate({ large_text: v })} />
        </div>
      </Card>

      <div className="mt-8 space-y-3">
        {me.user.role === 'admin' && (
          <Link to="/admin" className="btn w-full border-gold-dark bg-gold text-ink">
            <Wrench /> {d.profile.admin}
          </Link>
        )}
        <Button variant="ghost" block onClick={signOut}>
          <LogOut /> {d.profile.signOut}
        </Button>
        {!confirmDelete ? (
          <button className="w-full py-3 font-extrabold text-danger-dark" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="mr-1 inline" size={20} /> {d.profile.delete}
          </button>
        ) : (
          <Card className="border-red-200">
            <p className="font-bold">{d.profile.deleteConfirm}</p>
            {deleteError && (
              <div className="mt-3">
                <Notice tone="danger">{deleteError}</Notice>
              </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                {d.common.cancel}
              </Button>
              <Button variant="danger" onClick={deleteAccount}>
                {d.profile.deleteAction}
              </Button>
            </div>
          </Card>
        )}
      </div>
      <p className="mt-8 text-center text-sm font-semibold text-muted">
        SaqBol · {fmt(d.profile.version, { v: cfg?.version ?? '—' })} · <Link to="/privacy" className="underline">{d.profile.privacy}</Link> · <Link to="/terms" className="underline">{d.profile.terms}</Link>
      </p>
    </main>
  );
}
