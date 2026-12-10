import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import { Copy, Share2, UserPlus, Swords, Trash2, ShieldCheck, ShieldAlert, BookOpen, QrCode, KeyRound, Check, Eye, X } from 'lucide-react';
import { FlameIcon, ShieldIcon, StarIcon } from '../components/icons';
import { api, ApiError } from '../lib/api';
import { Button, Card, Notice, PageError, Segmented, Spinner } from '../components/ui';
import { HopMascot, PageHero, deal, pop, stagger } from '../components/flow';
import { useI18n } from '../i18n';
import { shareText, writeClipboard } from '../lib/native';

type Member = {
  link_id: string;
  id: string;
  name: string;
  streak: number;
  xp: number;
  lessons: number;
  shield: number;
  attacks_enabled: boolean;
  recent: { outcome: string; at: string; scheme: string }[];
};
type FamilyResp = {
  members: Member[];
  invites: { code: string; url: string; created_at: string }[];
  guardians: { id: string; name: string }[];
  templates: { id: string; title: string }[];
};

const AVATAR = ['from-sky-400 to-brand-dark', 'from-rose-400 to-rose-600', 'from-amber-400 to-orange-500', 'from-emerald-400 to-emerald-600', 'from-violet-400 to-violet-600'];
const avatarOf = (name: string) => AVATAR[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR.length];

function Avatar({ name, size = 'size-12' }: { name: string; size?: string }) {
  return <div className={`grid ${size} shrink-0 place-items-center rounded-full bg-gradient-to-br text-lg font-black text-white ${avatarOf(name)}`}>{name.slice(0, 1).toUpperCase()}</div>;
}

function Qr({ url, alt }: { url: string; alt: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    void QRCode.toDataURL(url, { margin: 1, width: 240, color: { dark: '#0f172a', light: '#ffffff' } }).then(setSrc);
  }, [url]);
  // The code "prints" from the top, like it comes out of a slot.
  return src ? <motion.img initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} transition={{ duration: 0.7, ease: 'easeOut' }} src={src} alt={alt} className="mx-auto size-44 rounded-xl" /> : null;
}

/** Removing a family link needs a second tap: seniors press things by accident. */
function RemoveButton({ onConfirm, busy }: { onConfirm: () => void; busy?: boolean }) {
  const { d } = useI18n();
  const [ask, setAsk] = useState(false);
  return ask ? (
    <div className="flex items-center gap-1">
      <span className="hidden text-xs font-bold text-muted min-[380px]:inline">{d.family.removeConfirm}</span>
      <button disabled={busy} onClick={onConfirm} className="grid size-9 place-items-center rounded-xl bg-danger text-white" aria-label={d.family.remove}>
        <Check size={18} strokeWidth={3} />
      </button>
      <button onClick={() => setAsk(false)} className="grid size-9 place-items-center rounded-xl bg-slate-100 text-muted" aria-label={d.common.cancel}>
        <X size={18} strokeWidth={3} />
      </button>
    </div>
  ) : (
    <button onClick={() => setAsk(true)} className="grid size-9 shrink-0 place-items-center rounded-xl text-muted hover:bg-red-50 hover:text-danger" aria-label={d.family.remove}>
      <Trash2 size={19} />
    </button>
  );
}

function MemberCard({ m, templates }: { m: Member; templates: FamilyResp['templates'] }) {
  const qc = useQueryClient();
  const { d, fmt } = useI18n();
  const [pick, setPick] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);
  const attack = useMutation({
    mutationFn: (scheme_id: string) => api<{ pushed: number }>(`/api/family/${m.link_id}/attack`, { body: { scheme_id } }),
    onSuccess: (r) => {
      setPick(false);
      setMsg({ tone: 'ok', text: r.pushed ? d.family.sent : d.family.sentNoPush });
    },
    onError: (e) => {
      const code = (e instanceof ApiError && (e.body as { error?: string })?.error) || 'generic';
      setMsg({ tone: 'danger', text: d.family.errors[code as keyof typeof d.family.errors] ?? d.family.errors.generic });
    },
  });
  const revoke = useMutation({ mutationFn: () => api(`/api/family/${m.link_id}`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['family'] }) });
  const stats = [
    { icon: <FlameIcon size={20} lit={m.streak > 0} />, n: m.streak, label: d.family.stats.streak },
    { icon: <ShieldIcon size={20} />, n: m.shield, label: d.family.stats.shield },
    { icon: <StarIcon size={20} />, n: m.xp, label: d.family.stats.xp },
    { icon: <BookOpen size={18} className="text-brand" strokeWidth={2.6} />, n: m.lessons, label: d.family.stats.lessons },
  ];

  return (
    <motion.div variants={deal} layout>
      <Card className="p-4">
        <div className="flex items-center gap-3">
          <Avatar name={m.name} />
          <div className="min-w-0 flex-1 truncate text-lg font-extrabold">{m.name}</div>
          <RemoveButton onConfirm={() => revoke.mutate()} busy={revoke.isPending} />
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {stats.map((s, i) => (
            <div key={i} className="soft flex flex-col items-center py-1.5">
              <div className="flex items-center gap-1 text-lg leading-none font-black">
                {s.icon} {s.n}
              </div>
              <div className="mt-0.5 text-[11px] font-bold text-muted">{s.label}</div>
            </div>
          ))}
        </div>
        {m.recent.length > 0 && (
          <ul className="mt-3 space-y-1">
            {m.recent.slice(0, 3).map((r, i) => (
              <li
                key={i}
                className={`flex items-center gap-2 text-sm font-semibold ${r.outcome === 'fell' ? 'text-danger-dark' : r.outcome === 'false_alarm' ? 'text-brand-dark' : 'text-ok-dark'}`}
              >
                {r.outcome === 'fell' || r.outcome === 'false_alarm' ? <ShieldAlert size={16} className="shrink-0" /> : <ShieldCheck size={16} className="shrink-0" />}
                <span className="truncate">
                  {fmt(({ fell: d.family.fell, resisted: d.family.resisted, trusted: d.family.trusted, false_alarm: d.family.falseAlarm } as Record<string, string>)[r.outcome] ?? d.family.resisted, { scheme: r.scheme })}
                </span>
              </li>
            ))}
          </ul>
        )}
        {msg && (
          <div className="mt-3">
            <Notice tone={msg.tone}>{msg.text}</Notice>
          </div>
        )}
        <AnimatePresence mode="wait" initial={false}>
          {!pick ? (
            <motion.div key="btn" exit={{ opacity: 0, height: 0 }}>
              <Button className="mt-3" size="sm" variant="gold" block disabled={!m.attacks_enabled} onClick={() => setPick(true)}>
                <Swords size={18} /> {m.attacks_enabled ? d.family.attack : d.family.attacksOff}
              </Button>
            </motion.div>
          ) : (
            <motion.div key="pick" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-3 space-y-2 overflow-hidden">
              <div className="font-extrabold">{d.family.pick}</div>
              <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    disabled={attack.isPending}
                    onClick={() => attack.mutate(t.id)}
                    className="w-full rounded-xl border-2 border-line bg-white px-3 py-2 text-left text-[0.95rem] leading-snug font-bold hover:border-brand hover:bg-sky-50"
                  >
                    {t.title}
                  </button>
                ))}
              </div>
              <p className="text-xs font-semibold text-muted">{d.family.templatesOnly}</p>
              <Button size="sm" variant="ghost" block onClick={() => setPick(false)}>
                {d.common.cancel}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.div>
  );
}

function HowItWorks() {
  const { d } = useI18n();
  return (
    <ol className="space-y-2.5">
      {d.family.how.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-black text-white">{i + 1}</span>
          <span className="pt-0.5 text-[0.95rem] leading-snug font-semibold">{s}</span>
        </li>
      ))}
    </ol>
  );
}

function InviteTab({ data }: { data: FamilyResp }) {
  const qc = useQueryClient();
  const { d } = useI18n();
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [qr, setQr] = useState(false);
  const invite = useMutation({ mutationFn: () => api<{ code: string; url: string }>('/api/family/invite', { body: {} }), onSuccess: () => qc.invalidateQueries({ queryKey: ['family'] }) });
  const cancel = useMutation({ mutationFn: (code: string) => api(`/api/family/invite/${code}`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['family'] }) });
  const inv = data.invites[0];

  async function copy(what: 'code' | 'link', value: string) {
    await writeClipboard(value).catch(() => undefined);
    setCopied(what);
    setTimeout(() => setCopied(null), 1800);
  }
  async function share(url: string) {
    if (!(await shareText({ title: 'SaqBol', text: d.family.shareText, url }))) await copy('link', url);
  }

  return (
    <div className="space-y-4">
      {data.members.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-black">
            {d.family.members} <span className="text-muted">· {data.members.length}</span>
          </h2>
          <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3">
            {data.members.map((m) => (
              <MemberCard key={m.id} m={m} templates={data.templates} />
            ))}
          </motion.div>
        </section>
      )}

      <Card className="p-4">
        {inv ? (
          <>
            <div className="text-center text-xs font-black tracking-wide text-muted uppercase">{d.family.codeLabel}</div>
            <button
              onClick={() => copy('code', inv.code)}
              className="mt-1.5 flex w-full items-center justify-center gap-2 rounded-xl2 border-2 border-dashed border-sky-300 bg-sky-50 px-3 py-3 active:translate-y-px"
              aria-label={d.family.copy}
            >
              <span className="font-mono text-[1.6rem] font-black tracking-[0.18em] text-brand-dark">{inv.code}</span>
              {copied === 'code' ? <Check size={20} className="text-ok" strokeWidth={3} /> : <Copy size={20} className="text-brand" />}
            </button>
            <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
              <Button size="sm" onClick={() => share(inv.url)}>
                {copied === 'link' ? <Check size={18} /> : <Share2 size={18} />} {copied === 'link' ? d.family.copied : d.family.share}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => copy('link', inv.url)} aria-label={d.family.copy}>
                <Copy size={18} /> {d.family.copy}
              </Button>
            </div>
            <button onClick={() => setQr((v) => !v)} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-[0.95rem] font-extrabold text-brand-dark hover:bg-sky-50">
              <QrCode size={18} /> {qr ? d.family.hideQr : d.family.showQr}
            </button>
            <AnimatePresence>
              {qr && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="pt-1 pb-2">
                    <Qr url={inv.url} alt={d.family.qrAlt} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="mt-2 border-t-2 border-line pt-3">
              <div className="mb-2 text-sm font-black text-muted">{d.family.howTitle}</div>
              <HowItWorks />
            </div>
            <button onClick={() => cancel.mutate(inv.code)} disabled={cancel.isPending} className="mt-3 w-full py-1.5 text-sm font-bold text-muted underline-offset-2 hover:underline">
              {d.family.cancelInvite}
            </button>
          </>
        ) : (
          <>
            {/* The mascot is already in the page heading — no second one here. */}
            <h2 className="text-lg leading-snug font-black">{d.family.howTitle}</h2>
            <div className="mt-3">
              <HowItWorks />
            </div>
            <Button className="mt-4" block onClick={() => invite.mutate()} disabled={invite.isPending}>
              <UserPlus size={20} /> {d.family.invite}
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}

function JoinTab({ data }: { data: FamilyResp }) {
  const qc = useQueryClient();
  const { d, fmt } = useI18n();
  const [code, setCode] = useState('');
  const [found, setFound] = useState<{ code: string; guardian: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<string | null>(null);
  const lookup = useMutation({
    mutationFn: (c: string) => api<{ guardian: string }>(`/api/family/invite/${encodeURIComponent(c)}`),
    onSuccess: (r, c) => setFound({ code: c, guardian: r.guardian }),
    onError: () => setError(d.family.joinMissing),
  });
  const join = useMutation({
    mutationFn: (c: string) => api('/api/family/join', { body: { code: c } }),
    onSuccess: () => {
      setJoined(found?.guardian ?? '');
      setFound(null);
      setCode('');
      void qc.invalidateQueries({ queryKey: ['family'] });
    },
    onError: (e) => setError(e instanceof ApiError && (e.body as { error?: string })?.error === 'own_invite' ? d.family.ownInvite : d.family.joinMissing),
  });
  const revoke = useMutation({ mutationFn: (id: string) => api(`/api/family/${id}`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['family'] }) });

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setJoined(null);
    // Accept a pasted link as well as the bare code.
    const c = (code.trim().match(/join\/([A-Za-z0-9]+)/)?.[1] ?? code.trim()).toUpperCase();
    if (c.length >= 4) lookup.mutate(c);
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex items-center gap-2 font-black">
          <KeyRound size={20} className="text-brand" /> {d.family.tabJoin}
        </div>
        <p className="mt-1 text-[0.95rem] leading-snug font-semibold text-muted">{d.family.joinLead}</p>

        <AnimatePresence mode="wait" initial={false}>
          {found ? (
            <motion.div key="found" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 rounded-xl2 border-2 border-sky-200 bg-sky-50 p-3.5">
              <div className="flex items-center gap-3">
                <Avatar name={found.guardian} />
                <div className="leading-snug font-extrabold">{fmt(d.family.joinTitle, { name: found.guardian })}</div>
              </div>
              <p className="mt-2 text-sm leading-snug font-semibold text-muted">{fmt(d.family.joinBody, { name: found.guardian })}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button size="sm" variant="ghost" onClick={() => setFound(null)}>
                  {d.common.cancel}
                </Button>
                <Button size="sm" onClick={() => join.mutate(found.code)} disabled={join.isPending}>
                  {d.family.join}
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.form key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onSubmit={submit} className="mt-3 flex gap-2">
              <input
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\s/g, ''));
                  setError(null);
                }}
                placeholder={d.family.codePlaceholder}
                aria-label={d.family.codeLabel}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className={`min-w-0 flex-1 rounded-xl2 border-2 bg-white px-3.5 py-2.5 font-mono text-lg font-black tracking-[0.12em] uppercase outline-none placeholder:font-sans placeholder:text-sm placeholder:font-semibold placeholder:tracking-normal placeholder:normal-case focus:border-brand ${error ? 'border-danger' : 'border-line'}`}
              />
              <Button size="sm" type="submit" className="!min-h-[3.1rem] px-5" disabled={code.trim().length < 4 || lookup.isPending}>
                {d.family.find}
              </Button>
            </motion.form>
          )}
        </AnimatePresence>
        {error && <div className="mt-2 text-sm font-bold text-danger-dark">{error}</div>}
        {joined !== null && (
          <div className="mt-3">
            <Notice tone="ok">{fmt(d.family.joined, { name: joined })}</Notice>
          </div>
        )}
      </Card>

      <section>
        <h2 className="mb-1 flex items-center gap-1.5 text-lg font-black">
          <Eye size={20} className="text-brand" /> {d.family.watchers}
        </h2>
        <p className="mb-2 text-sm font-semibold text-muted">{data.guardians.length ? d.family.watchersHint : d.family.watchersEmpty}</p>
        {data.guardians.length > 0 && (
          <div className="card divide-y-2 divide-line overflow-hidden">
            {data.guardians.map((g) => (
              <div key={g.id} className="flex items-center gap-3 px-4 py-2.5">
                <Avatar name={g.name} size="size-10" />
                <div className="min-w-0 flex-1 truncate font-extrabold">{g.name}</div>
                <RemoveButton onConfirm={() => revoke.mutate(g.id)} busy={revoke.isPending} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function Family() {
  const { d, lang } = useI18n();
  const { data, isLoading, isError } = useQuery({ queryKey: ['family', lang], queryFn: () => api<FamilyResp>('/api/family') });
  const [tab, setTab] = useState<'invite' | 'join' | null>(null);
  if (isError) return <PageError />;
  if (isLoading || !data) return <Spinner />;
  // Someone who only follows others' invites lands on the "I have a code" side.
  const current = tab ?? (data.members.length === 0 && data.guardians.length > 0 ? 'join' : 'invite');

  return (
    <motion.main variants={stagger} initial="hidden" animate="show" className="safe-top space-y-4 px-5 pb-6">
      <PageHero title={d.family.title} lead={d.family.lead} />
      <motion.div variants={pop}>
        <Segmented
          value={current}
          onChange={setTab}
          options={[
            { id: 'invite', label: d.family.tabInvite, icon: UserPlus },
            { id: 'join', label: d.family.tabJoin, icon: KeyRound },
          ]}
        />
      </motion.div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={current} initial={{ opacity: 0, x: current === 'join' ? 24 : -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {current === 'invite' ? <InviteTab data={data} /> : <JoinTab data={data} />}
        </motion.div>
      </AnimatePresence>
    </motion.main>
  );
}

export function Join() {
  const { code } = useParams<{ code: string }>();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { d, fmt } = useI18n();
  const { data, isLoading, isError } = useQuery({ queryKey: ['invite', code], queryFn: () => api<{ guardian: string }>(`/api/family/invite/${code}`), retry: false });
  const join = useMutation({
    mutationFn: () => api('/api/family/join', { body: { code } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['family'] });
      nav('/family', { replace: true });
    },
  });
  if (isLoading) return <Spinner />;
  return (
    <motion.main variants={stagger} initial="hidden" animate="show" className="safe-top mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 pb-10 text-center">
      <motion.div variants={pop}>
        <HopMascot mood={isError ? 'sad' : 'happy'} size={140} />
      </motion.div>
      {isError || !data ? (
        <>
          <motion.p variants={pop} className="mt-4 text-lg font-bold">
            {d.family.joinMissing}
          </motion.p>
          <motion.div variants={pop} className="mt-6 w-full">
            <Button variant="ghost" block onClick={() => nav('/family', { replace: true })}>
              {d.family.title}
            </Button>
          </motion.div>
        </>
      ) : (
        <>
          <motion.h1 variants={pop} className="mt-4 text-2xl font-black">
            {fmt(d.family.joinTitle, { name: data.guardian })}
          </motion.h1>
          <motion.p variants={pop} className="mt-2 font-semibold text-muted">
            {fmt(d.family.joinBody, { name: data.guardian })}
          </motion.p>
          <motion.div variants={pop} className="mt-6 w-full space-y-2">
            <Button block onClick={() => join.mutate()} disabled={join.isPending}>
              {d.family.join}
            </Button>
            <Button variant="ghost" block onClick={() => nav('/home', { replace: true })}>
              {d.common.cancel}
            </Button>
          </motion.div>
        </>
      )}
    </motion.main>
  );
}
