import { useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X, Swords, Flame, RotateCcw, Pause, Play, Sparkles, RefreshCw } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useMe } from '../lib/queries';
import { Button, Card, Notice, Spinner } from '../components/ui';

type AdminUser = { id: string; name: string; email: string; role: string; attacks_enabled: number | null; age_group: string | null; devices: number; streak: number | null };
type SchemeRow = { id: string; kind: 'scam' | 'legit'; title: string; scene: string; approved: number };
type Variant = { id: string; scheme_id: string; kind: string; title: string; body: string; source: string; checks: { id: string; ok: boolean; detail?: string }[] | null };
type EvalRow = { precision: number; recall: number; f1: number; false_alarm_rate: number; scheme_accuracy: number | null; p50_ms: number; p95_ms: number };
type Stats = {
  users: number;
  variants: { source: string; status: string; n: number }[];
  attacks: { kind: 'scam' | 'legit'; outcome: string; n: number }[];
  discrimination: { scams: number; genuine: number; hit_rate: number | null; false_alarm_rate: number | null };
  checks: { n: number; avg_ms: number | null; llm: number | null };
  rag: { kind: string; n: number }[];
  evaluation: { meta: { date?: string; items: number; model: string }; results: Record<string, EvalRow> } | null;
  generation_paused: boolean;
};

const errText = (e: unknown) => (e instanceof ApiError ? ((e.body as { error?: string })?.error ?? `HTTP ${e.status}`) : 'ошибка');

function DemoConsole() {
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ['admin-users'], queryFn: () => api<AdminUser[]>('/api/admin/users') });
  const schemes = useQuery({ queryKey: ['admin-schemes'], queryFn: () => api<SchemeRow[]>('/api/admin/schemes') });
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: () => api<Stats>('/api/admin/stats') });
  const [userId, setUserId] = useState('');
  const [schemeId, setSchemeId] = useState('');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  useEffect(() => {
    if (!userId && users.data?.length) setUserId(users.data.find((u) => u.attacks_enabled)?.id ?? users.data[0]!.id);
  }, [users.data, userId]);

  const attack = useMutation({
    mutationFn: () => api<{ attack_id: string; scheme_id: string; pushed: number }>('/api/admin/attack', { body: { user_id: userId, scheme_id: schemeId || undefined } }),
    onSuccess: (r) => setMsg({ tone: 'ok', text: `Атака «${r.scheme_id}» отправлена. Пуш: ${r.pushed ? 'доставлен на ' + r.pushed + ' устр.' : 'нет подписки — атака ждёт на главной'}.` }),
    onError: (e) => setMsg({ tone: 'danger', text: `Не получилось: ${errText(e)}` }),
  });
  const reset = useMutation({ mutationFn: () => api('/api/admin/reset', { body: { user_id: userId } }), onSuccess: () => setMsg({ tone: 'ok', text: 'Прогресс сброшен.' }) });
  const warm = useMutation({ mutationFn: () => api<{ ms: number }>('/api/admin/warmup', { body: {} }), onSuccess: (r) => setMsg({ tone: 'ok', text: `Модели прогреты за ${(r.ms / 1000).toFixed(1)} с.` }) });
  const pause = useMutation({
    mutationFn: (paused: boolean) => api('/api/admin/generation', { body: { paused } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-stats'] }),
  });
  const generate = useMutation({ mutationFn: () => api<{ job_id: number }>('/api/admin/generate', { body: { kind: 'bait', per_scheme: 3 } }), onSuccess: (r) => setMsg({ tone: 'ok', text: `Генерация поставлена в очередь (задача #${r.job_id}).` }) });

  if (users.isLoading || schemes.isLoading) return <Spinner />;
  const u = users.data?.find((x) => x.id === userId);

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <label className="block font-bold">
          Кого атакуем
          <select value={userId} onChange={(e) => setUserId(e.target.value)} className="mt-1 w-full rounded-xl border-2 border-line bg-white p-3">
            {users.data?.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} · {x.email} {x.attacks_enabled ? '' : '(не дал согласия)'} · устройств: {x.devices}
              </option>
            ))}
          </select>
        </label>
        <label className="block font-bold">
          Схема
          <select value={schemeId} onChange={(e) => setSchemeId(e.target.value)} className="mt-1 w-full rounded-xl border-2 border-line bg-white p-3">
            <option value="">Пусть выберет планировщик (обман или настоящее, HLR)</option>
            <optgroup label="Обман">
              {schemes.data
                ?.filter((s) => s.kind !== 'legit')
                .map((s) => (
                  <option key={s.id} value={s.id} disabled={!s.approved}>
                    {s.title} — {s.scene} · вариантов {s.approved}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Настоящее сообщение (P1)">
              {schemes.data
                ?.filter((s) => s.kind === 'legit')
                .map((s) => (
                  <option key={s.id} value={s.id} disabled={!s.approved}>
                    ✓ {s.title} — {s.scene} · вариантов {s.approved}
                  </option>
                ))}
            </optgroup>
          </select>
        </label>
        <Button block variant="danger" disabled={!u?.attacks_enabled || attack.isPending} onClick={() => attack.mutate()}>
          <Swords /> Атаковать сейчас
        </Button>
        {u && !u.attacks_enabled && <Notice tone="danger">Пользователь не дал согласия на атаки (E4) — включите их в его профиле.</Notice>}
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      </Card>

      <div className="grid gap-3 min-[440px]:grid-cols-2">
        <Button variant="ghost" disabled={warm.isPending} onClick={() => warm.mutate()}>
          <Flame size={20} /> {warm.isPending ? 'Грею…' : 'Прогреть модели'}
        </Button>
        <Button variant="ghost" onClick={() => confirm('Сбросить весь прогресс выбранного пользователя?') && reset.mutate()}>
          <RotateCcw size={20} /> Сбросить прогресс
        </Button>
        <Button variant="ghost" onClick={() => pause.mutate(!stats.data?.generation_paused)}>
          {stats.data?.generation_paused ? <Play size={20} /> : <Pause size={20} />} {stats.data?.generation_paused ? 'Возобновить генерацию' : 'Пауза генерации'}
        </Button>
        <Button variant="ghost" onClick={() => generate.mutate()}>
          <Sparkles size={20} /> Догенерировать
        </Button>
      </div>
      <VoiceCast />
    </div>
  );
}

type VoiceRow = { scheme_id: string; title: string; sender: string; voice: { name: string; why: string } | null; enabled: boolean };

/** Listen to every caller before the demo (ElevenLabs, first line, without the phone filter). */
function VoiceCast() {
  const { data } = useQuery({ queryKey: ['admin-voices'], queryFn: () => api<VoiceRow[]>('/api/admin/voices') });
  if (!data?.length) return null;
  if (!data[0]!.enabled) return <Notice tone="info">Голос ElevenLabs выключен (нет ELEVENLABS_API_KEY) — звонки озвучивает браузер.</Notice>;
  return (
    <Card className="space-y-3">
      <div className="font-black">Голоса звонков</div>
      <p className="text-sm font-semibold text-muted">Первая реплика каждой сцены-звонка. Первое прослушивание синтезируется ~5–7 с, дальше из кэша.</p>
      {data.map((v) => (
        <div key={v.scheme_id} className="rounded-xl2 border-2 border-line p-3">
          <div className="font-extrabold">{v.sender}</div>
          <div className="text-sm font-semibold text-muted">
            {v.voice ? `${v.voice.name} — ${v.voice.why}` : 'голос по умолчанию'}
          </div>
          <audio className="mt-2 w-full" controls preload="none" src={`/api/admin/voices/${v.scheme_id}`} />
        </div>
      ))}
    </Card>
  );
}

function Moderation() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['drafts'], queryFn: () => api<Variant[]>('/api/admin/variants?status=draft') });
  const review = useMutation({
    mutationFn: (v: { id: string; action: 'approve' | 'reject' }) => api(`/api/admin/variants/${v.id}/review`, { body: { action: v.action } }),
    onSuccess: (_, v) => qc.setQueryData<Variant[]>(['drafts'], (old) => old?.filter((x) => x.id !== v.id)),
  });
  const first = data?.[0];
  // C15: keyboard moderation — A approve, R reject.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!first || review.isPending) return;
      if (e.key === 'a' || e.key === 'ф') review.mutate({ id: first.id, action: 'approve' });
      if (e.key === 'r' || e.key === 'к') review.mutate({ id: first.id, action: 'reject' });
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [first, review]);

  if (isLoading) return <Spinner />;
  if (!data?.length) return <Notice tone="ok">Черновиков нет — всё проверено.</Notice>;
  return (
    <div className="space-y-3">
      <p className="font-semibold text-muted">
        Осталось {data.length}. Клавиши: <b>A</b> — одобрить, <b>R</b> — отклонить. Проверяйте грамматику, смысл и роль (кто кому пишет).
      </p>
      {data.slice(0, 20).map((v, i) => (
        <Card key={v.id} className={i === 0 ? 'border-brand' : ''}>
          <div className="text-xs font-bold uppercase text-muted">
            {v.scheme_id} · {v.kind} · {v.source}
          </div>
          <div className="mt-1 text-lg font-extrabold">{v.title}</div>
          <div className="font-semibold">{v.body}</div>
          {v.checks?.some((c) => c.id === 'C3.ambiguous_review') && <Notice tone="info">{v.checks.find((c) => c.id === 'C3.ambiguous_review')?.detail}</Notice>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="ok" className="min-h-11" onClick={() => review.mutate({ id: v.id, action: 'approve' })}>
              <Check /> Одобрить
            </Button>
            <Button variant="danger" className="min-h-11" onClick={() => review.mutate({ id: v.id, action: 'reject' })}>
              <X /> Отклонить
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}

function StatsView() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ['admin-stats'], queryFn: () => api<Stats>('/api/admin/stats') });
  if (isLoading || !data) return <Spinner />;
  const ev = data.evaluation;
  const n = (arr: { n: number }[], f: (x: never) => boolean) => arr.filter(f as never).reduce((a, x) => a + x.n, 0);
  const MODE: Record<string, string> = { rules: 'Только правила', 'rules+rag': 'Правила + RAG', full: 'Правила + RAG + LLM' };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <div className="text-3xl font-black">{data.users}</div>
          <div className="font-bold text-muted">пользователей</div>
        </Card>
        <Card>
          <div className="text-3xl font-black">{n(data.variants, (x: { status: string }) => x.status === 'approved')}</div>
          <div className="font-bold text-muted">одобренных атак</div>
        </Card>
        <Card>
          <div className="text-3xl font-black">{data.checks.n}</div>
          <div className="font-bold text-muted">проверок · ср. {data.checks.avg_ms ? (data.checks.avg_ms / 1000).toFixed(1) : '—'} с</div>
        </Card>
        <Card>
          <div className="text-3xl font-black">{data.rag.reduce((a, r) => a + r.n, 0)}</div>
          <div className="font-bold text-muted">документов в RAG</div>
        </Card>
      </div>
      <Card>
        <div className="font-black">Атаки и настоящие сообщения</div>
        <div className="mt-1 font-semibold">
          {data.attacks.length
            ? data.attacks
                .map(
                  (a) =>
                    `${a.kind === 'legit' ? 'настоящие' : 'обман'}, ${({ pending: 'ждут', fell: 'попались', resisted: 'отбили', trusted: 'узнали', false_alarm: 'ложная тревога', expired: 'не открыты' } as Record<string, string>)[a.outcome] ?? a.outcome}: ${a.n}`,
                )
                .join(' · ')
            : 'пока нет'}
        </div>
        {/* P1: telling the two apart is the skill; neither number means much alone. */}
        <div className="mt-1 text-sm font-semibold text-muted">
          Распознали обман: {data.discrimination.hit_rate === null ? '—' : `${Math.round(data.discrimination.hit_rate * 100)}% из ${data.discrimination.scams}`} · ложные тревоги на
          настоящих: {data.discrimination.false_alarm_rate === null ? '—' : `${Math.round(data.discrimination.false_alarm_rate * 100)}% из ${data.discrimination.genuine}`}
        </div>
        <div className="mt-2 text-sm font-semibold text-muted">
          Генерация: {data.variants.map((v) => `${v.source}/${v.status}: ${v.n}`).join(' · ')}
        </div>
      </Card>
      <Card>
        <div className="flex items-center justify-between">
          <div className="font-black">Качество проверки сообщений</div>
          <button onClick={() => refetch()} className="p-1 text-muted" aria-label="Обновить">
            <RefreshCw size={18} />
          </button>
        </div>
        {ev ? (
          <>
            <p className="mt-1 text-sm font-semibold text-muted">
              Тест-набор: {ev.meta.items} сообщений (реальные случаи из СМИ + обычные), {ev.meta.model}
            </p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-muted">
                    <th className="py-1">Режим</th>
                    <th>F1</th>
                    <th>Полнота</th>
                    <th>Точность</th>
                    <th>Ложн.</th>
                    <th>p50</th>
                  </tr>
                </thead>
                <tbody className="font-bold">
                  {Object.entries(ev.results).map(([mode, r]) => (
                    <tr key={mode} className="border-t border-line">
                      <td className="py-1.5">{MODE[mode] ?? mode}</td>
                      <td className="text-brand-dark">{r.f1}</td>
                      <td>{r.recall}</td>
                      <td>{r.precision}</td>
                      <td>{r.false_alarm_rate}</td>
                      <td>{(r.p50_ms / 1000).toFixed(1)}с</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="mt-1 font-semibold text-muted">Оценка ещё не запускалась: npm run eval -w apps/api</p>
        )}
      </Card>
    </div>
  );
}

export function Admin() {
  const { data: me } = useMe();
  const [tab, setTab] = useState<'demo' | 'mod' | 'stats'>('demo');
  if (me && me.user.role !== 'admin') return <Navigate to="/home" replace />;
  const TABS = [
    ['demo', 'Демо-пульт'],
    ['mod', 'Модерация'],
    ['stats', 'Статистика'],
  ] as const;
  return (
    <main className="safe-top px-5 pb-6">
      <h1 className="text-3xl font-black">Админка</h1>
      <div className="my-4 grid grid-cols-3 gap-1 rounded-xl2 bg-line p-1">
        {TABS.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`rounded-xl px-1 py-2 text-[min(0.9rem,15px)] leading-tight font-extrabold ${tab === id ? 'bg-white text-brand-dark shadow' : 'text-muted'}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'demo' && <DemoConsole />}
      {tab === 'mod' && <Moderation />}
      {tab === 'stats' && <StatsView />}
    </main>
  );
}
