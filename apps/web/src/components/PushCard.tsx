import { useEffect, useState } from 'react';
import { BellRing, BellOff } from 'lucide-react';
import { useConfig } from '../lib/queries';
import { canEnablePush, disablePush, enablePush, openNotificationSettings, pushState, type PushState } from '../lib/push';
import { isNativeApp } from '../lib/native';
import { api } from '../lib/api';
import { Button, Card, Notice } from './ui';
import { useI18n } from '../i18n';

export function usePush() {
  const [state, setState] = useState<PushState | null>(null);
  useEffect(() => {
    void pushState().then(setState);
  }, []);
  return [state, setState] as const;
}

/** P5: the permission prompt appears only after a button press. */
export function PushCard({ compact }: { compact?: boolean }) {
  const { d } = useI18n();
  const { data: cfg } = useConfig();
  const [state, setState] = usePush();
  const [busy, setBusy] = useState(false);
  const [tested, setTested] = useState(false);
  if (!state || (compact && state === 'on')) return null;

  if (state === 'unsupported') return compact ? null : <Notice tone="info">{d.push.unsupported}</Notice>;
  if (state === 'denied' && isNativeApp())
    return (
      <Card className="border-danger">
        <div className="font-semibold">{d.push.deniedApp}</div>
        <Button block variant="ghost" className="mt-3" onClick={openNotificationSettings}>
          {d.push.openSettings}
        </Button>
      </Card>
    );
  if (state === 'denied') return <Notice tone="danger">{d.push.denied}</Notice>;

  return (
    <Card className={state === 'off' ? 'border-gold' : ''}>
      <div className="flex items-start gap-3">
        {state === 'on' ? <BellRing className="shrink-0 text-ok" /> : <BellOff className="shrink-0 text-gold-dark" />}
        <div className="flex-1">
          <div className="font-extrabold">{state === 'on' ? d.push.onTitle : d.push.offTitle}</div>
          {state === 'off' && <div className="font-semibold text-muted">{d.push.offBody}</div>}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {state === 'off' ? (
          <Button
            block
            variant="gold"
            disabled={busy || !canEnablePush(cfg?.vapidPublicKey)}
            onClick={async () => {
              setBusy(true);
              try {
                setState(await enablePush(cfg?.vapidPublicKey));
              } finally {
                setBusy(false);
              }
            }}
          >
            {d.push.enable}
          </Button>
        ) : (
          <>
            <Button
              variant="ghost"
              className="flex-1"
              onClick={async () => {
                await api('/api/push/test', { body: {} });
                setTested(true);
              }}
            >
              {tested ? d.push.testSent : d.push.test}
            </Button>
            <Button variant="ghost" className="flex-1" onClick={async () => setState(await disablePush())}>
              {d.push.disable}
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

/** One-line notification status for the Home "Protection" card. Hidden where push can't work at all. */
export function PushRow() {
  const { d } = useI18n();
  const { data: cfg } = useConfig();
  const [state, setState] = usePush();
  const [busy, setBusy] = useState(false);
  if (!state || state === 'unsupported') return null;
  const on = state === 'on';
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${on ? 'bg-green-100 text-ok-dark' : 'bg-amber-100 text-gold-dark'}`}>{on ? <BellRing size={22} /> : <BellOff size={22} />}</div>
      <div className="min-w-0 flex-1">
        <div className="leading-tight font-extrabold">{d.push.title}</div>
        <div className="text-sm leading-snug font-semibold text-muted">{on ? d.push.onSub : state === 'denied' ? (isNativeApp() ? d.push.deniedSubApp : d.push.deniedSub) : d.push.offBody}</div>
      </div>
      {state === 'off' && (
        <Button
          size="sm"
          variant="gold"
          disabled={busy || !canEnablePush(cfg?.vapidPublicKey)}
          onClick={async () => {
            setBusy(true);
            try {
              setState(await enablePush(cfg?.vapidPublicKey));
            } finally {
              setBusy(false);
            }
          }}
        >
          {d.push.enable}
        </Button>
      )}
      {state === 'denied' && isNativeApp() && (
        <Button size="sm" variant="ghost" onClick={openNotificationSettings}>
          {d.push.openSettings}
        </Button>
      )}
    </div>
  );
}
