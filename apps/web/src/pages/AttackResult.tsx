import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { Bell, Check, Lightbulb } from 'lucide-react';
import { api } from '../lib/api';
import { ShieldIcon, StarIcon } from '../components/icons';
import { Burst, Checklist, CountUp, FactNote, FlagCards, HopMascot, PhoneMessage, Pop, QuizStep, Stagger, StepFlow, StepTitle, pop, tappableFlags, type FlowStep } from '../components/flow';
import { PageError, Spinner } from '../components/ui';
import type { LessonData } from './Lesson';
import { useI18n } from '../i18n';

type Flag = { quote: string; why: string };
type Channel = 'sms' | 'chat' | 'call' | 'page';
type Message = { sender: string; push: { title: string; body: string }; lines: string[]; channel: Channel };
type Common = { reason: string; reason_text: string; xp: number; message: Message };

type ScamResult = Common & {
  kind: 'scam';
  outcome: 'fell' | 'resisted' | 'expired';
  highlights: Flag[];
  lesson: LessonData;
  quiz: { questions: { q: string; options: string[] }[] };
  quiz_score: number | null;
};

/** P1: a genuine message. The review shows why it was safe and what the scam from the same sender would ask. */
type LegitResult = Common & {
  kind: 'legit';
  outcome: 'trusted' | 'false_alarm' | 'fell' | 'expired';
  legit: {
    title: string;
    lesson: string;
    marks: Flag[];
    twin: { id: string; title: string; sender: string; channel: Channel; example: { text: string; flags: Flag[] } } | null;
  };
};

type Result = ScamResult | LegitResult;

/** The verdict lands like a rubber stamp: big, tilted, slams down, a ring of dust. */
function Stamp({ text, color }: { text: string; color: string }) {
  return (
    <div className="relative grid place-items-center">
      <motion.div
        initial={{ scale: 2.8, rotate: -18, opacity: 0 }}
        animate={{ scale: 1, rotate: -6, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 17, delay: 0.25 }}
        className={`rounded-2xl border-[5px] px-5 py-1.5 leading-tight font-black tracking-tight whitespace-nowrap ${color}`}
        // One line, as big as fits: "ПОПАЛСЯ!" stays 2.6rem, "АЛДАНДЫҢЫЗ!" shrinks (≈0.72em per black capital).
        style={{ fontSize: `min(2.6rem, calc((min(100vw, 28rem) - 6.5rem) / ${(text.length * 0.72).toFixed(2)}))` }}
      >
        {text}
      </motion.div>
      <motion.span
        className={`absolute size-24 rounded-full border-4 ${color}`}
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: [0.4, 2.4], opacity: [0, 0.5, 0] }}
        transition={{ duration: 0.6, delay: 0.42, ease: 'easeOut' }}
        aria-hidden
      />
    </div>
  );
}

/** The notification as it arrived, above the message itself. */
function PushPreview({ push }: { push: Message['push'] }) {
  return (
    <motion.div variants={pop} className="mt-4 flex gap-3 rounded-2xl bg-white p-3 shadow-[0_4px_0_#dbeafe]">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-dark">
        <Bell size={18} />
      </span>
      <div className="min-w-0">
        <div className="truncate font-extrabold">{push.title}</div>
        <div className="font-semibold leading-snug text-muted">{push.body}</div>
      </div>
    </motion.div>
  );
}

export function AttackResult() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { d, lang } = useI18n();
  const { data: r, isLoading, isError } = useQuery({ queryKey: ['result', id, lang], queryFn: () => api<Result>(`/api/attacks/${id}/result`) });
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState(0);
  const [checked, setChecked] = useState(false);
  const answers = useRef<number[]>([]);
  const [quizXp, setQuizXp] = useState(0);

  const steps = useMemo<FlowStep[]>(() => {
    if (!r) return [];
    const fell = r.outcome === 'fell';
    const missed = r.outcome === 'expired';
    const falseAlarm = r.outcome === 'false_alarm';
    const good = r.outcome === 'resisted' || r.outcome === 'trusted';
    const next = () => setIndex((i) => i + 1);

    const stamp = fell
      ? { text: d.result.fell, color: 'border-danger text-danger', bg: 'bg-red-50' }
      : missed
        ? { text: d.result.missed, color: 'border-brand text-brand', bg: 'bg-sky-50' }
        : falseAlarm
          ? { text: d.result.falseAlarm, color: 'border-brand text-brand', bg: 'bg-sky-50' }
          : { text: r.outcome === 'trusted' ? d.result.trusted : d.result.resisted, color: 'border-ok text-ok', bg: 'bg-green-50' };
    const note = r.kind === 'legit' ? d.result.noteLegit : fell ? d.result.noteFell : d.result.note;

    const reveal: FlowStep = {
      id: 'reveal',
      hideBack: true,
      nextLabel: d.result.review,
      body: (
        <div className={`-mx-5 -mt-3 flex min-h-full flex-col items-center px-5 pt-8 text-center ${stamp.bg}`}>
          <div className="relative grid place-items-center">
            {good && <Burst />}
            <motion.div animate={fell ? { x: [0, -8, 8, -5, 5, 0] } : {}} transition={{ delay: 0.5, duration: 0.5 }}>
              <HopMascot mood={fell ? 'shocked' : good ? 'proud' : 'alert'} size={150} />
            </motion.div>
          </div>
          <div className="mt-4">
            <Stamp text={stamp.text} color={stamp.color} />
          </div>
          <Stagger className="mt-5">
            <motion.p variants={pop} className="text-xl font-extrabold leading-snug">
              {r.reason_text}
            </motion.p>
            <motion.p variants={pop} className="mt-2 font-semibold text-muted">
              {note}
            </motion.p>
            {r.xp > 0 && (
              <motion.div variants={pop} className="mx-auto mt-5 flex w-fit items-center gap-3 rounded-full border-2 border-b-[5px] border-line bg-white px-4 py-2">
                <StarIcon size={30} />
                <span className="text-xl font-black text-gold-dark">
                  +<CountUp to={r.xp} />
                </span>
                {r.outcome === 'resisted' && (
                  <>
                    <span className="h-6 w-0.5 bg-line" />
                    <ShieldIcon size={30} />
                    <span className="text-xl font-black text-ok-dark">+1</span>
                  </>
                )}
              </motion.div>
            )}
          </Stagger>
        </div>
      ),
    };

    const finish = (lessonId: string | null): FlowStep => ({
      id: 'finish',
      hideBack: true,
      ownFooter: true,
      body: (
        <div className="flex min-h-full flex-col items-center pb-44 text-center">
          <div className="mt-10">
            <HopMascot mood={fell ? 'happy' : 'proud'} size={140} />
          </div>
          <h1 className="mt-4 text-3xl font-black">{d.result.doneTitle}</h1>
          <Pop className="card mt-6 flex items-center gap-3 px-5 py-3">
            <StarIcon size={34} />
            <span className="text-2xl font-black text-gold-dark">
              +<CountUp to={r.xp + quizXp} /> {d.lesson.xp}
            </span>
          </Pop>
          <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md space-y-2 border-t-2 border-line bg-white px-4 pt-3">
            <button onClick={() => nav('/home', { replace: true })} className="btn w-full border-ok-dark bg-ok text-white">
              {d.result.home}
            </button>
            {lessonId && (
              <button onClick={() => nav(`/lessons/${lessonId}`)} className="btn w-full border-2 border-b-[5px] border-line bg-white text-brand-dark">
                {d.result.lesson}
              </button>
            )}
          </div>
        </div>
      ),
    });

    if (r.kind === 'legit') {
      const L = r.legit;
      return [
        reveal,
        {
          id: 'message',
          canNext: found >= tappableFlags(r.message.lines, L.marks).length,
          hint: d.result.safeHint,
          body: (
            <Stagger>
              <StepTitle kicker={L.title} title={d.result.safeTitle} color="text-ok-dark" />
              <PushPreview push={r.message.push} />
              <div className="mt-3">
                <PhoneMessage sender={r.message.sender} channel={r.message.channel} lines={r.message.lines} flags={L.marks} onFound={setFound} tone="safe" />
              </div>
            </Stagger>
          ),
        },
        {
          id: 'checks',
          body: (
            <Stagger>
              <StepTitle title={d.result.checksTitle} color="text-brand-dark" />
              <ul className="mt-4 space-y-2">
                {d.result.checks.map((q) => (
                  <motion.li key={q} variants={pop} className="flex items-center gap-3 rounded-xl2 border-2 border-line bg-white px-4 py-3">
                    <span className="min-w-0 flex-1 font-bold leading-snug">{q}</span>
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-sm font-black text-ok-dark">
                      <Check size={16} strokeWidth={3} /> {d.result.no}
                    </span>
                  </motion.li>
                ))}
              </ul>
              <motion.p variants={pop} className="mt-4 font-semibold leading-snug text-muted">
                {d.result.checksNote}
              </motion.p>
            </Stagger>
          ),
        },
        ...(L.twin
          ? [
              {
                id: 'twin',
                body: (
                  <Stagger>
                    <StepTitle kicker={L.twin.title} title={d.result.twinTitle} color="text-danger-dark" />
                    <div className="mt-4">
                      <PhoneMessage sender={L.twin.sender} channel={L.twin.channel} lines={[L.twin.example.text]} flags={L.twin.example.flags} />
                    </div>
                    <motion.div variants={pop} className="mt-4 flex gap-3 rounded-xl3 border-2 border-b-[5px] border-amber-200 bg-amber-50 p-4">
                      <Lightbulb className="shrink-0 text-gold-dark" />
                      <p className="font-bold leading-snug">{L.lesson}</p>
                    </motion.div>
                  </Stagger>
                ),
              } satisfies FlowStep,
            ]
          : []),
        finish(L.twin?.id ?? null),
      ];
    }

    const quizOpen = r.quiz_score === null;
    return [
      reveal,
      {
        id: 'message',
        canNext: found >= tappableFlags(r.message.lines, r.highlights).length,
        hint: d.lesson.exampleHint,
        body: (
          <Stagger>
            <StepTitle title={d.result.messageTitle} color="text-danger-dark" />
            <PushPreview push={r.message.push} />
            <div className="mt-3">
              <PhoneMessage sender={r.message.sender} channel={r.lesson.channel} lines={r.message.lines} flags={r.highlights} onFound={setFound} />
            </div>
          </Stagger>
        ),
      },
      {
        id: 'flags',
        body: (
          <div>
            <Stagger>
              <StepTitle kicker={r.lesson.title} title={d.result.flagsTitle} color="text-danger-dark" />
            </Stagger>
            <FlagCards flags={r.lesson.red_flags.slice(0, 3)} />
          </div>
        ),
      },
      {
        id: 'todo',
        canNext: checked,
        hint: d.lesson.todoHint,
        nextLabel: quizOpen ? d.result.toTasks : d.result.finish,
        body: (
          <Stagger>
            <StepTitle title={d.result.todoTitle} color="text-ok-dark" />
            <Checklist items={r.lesson.what_to_do.slice(0, 4)} onAllDone={setChecked} />
            <FactNote facts={r.lesson.facts} />
          </Stagger>
        ),
      },
      ...(quizOpen
        ? r.quiz.questions.map<FlowStep>((q, qi) => ({
            id: `quiz-${qi}`,
            ownFooter: true,
            body: (
              <QuizStep
                number={qi + 1}
                total={r.quiz.questions.length}
                q={q.q}
                options={q.options}
                check={async (answer) => {
                  answers.current[qi] = answer;
                  return api<{ ok: boolean; correct: number }>(`/api/attacks/${id}/check`, { body: { q: qi, answer } });
                }}
                onNext={async () => {
                  if (qi === r.quiz.questions.length - 1) {
                    const g = await api<{ score: number }>(`/api/attacks/${id}/quiz`, { body: { answers: answers.current } });
                    setQuizXp(g.score * 5);
                    void qc.invalidateQueries({ queryKey: ['me'] });
                  }
                  next();
                }}
                nextLabel={qi === r.quiz.questions.length - 1 ? d.result.finish : d.lesson.nextTask}
              />
            ),
          }))
        : []),
      finish(r.lesson.id),
    ];
  }, [r, found, checked, quizXp, id, nav, qc, d]);

  if (isError) return <PageError action={{ label: d.result.home, onClick: () => nav('/home', { replace: true }) }} />;
  if (isLoading || !r) return <Spinner />;
  return <StepFlow steps={steps} index={Math.min(index, steps.length - 1)} onIndex={setIndex} onClose={() => nav('/home', { replace: true })} />;
}
