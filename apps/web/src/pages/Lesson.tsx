import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { api } from '../lib/api';
import { useMe, useSchemes } from '../lib/queries';
import { CategoryTile, FlameIcon, StarIcon, TacticChip } from '../components/icons';
import { Burst, Checklist, CountUp, FactNote, FlagCards, HopMascot, PhoneMessage, Pop, QuizStep, Stagger, StepFlow, StepTitle, pop, tappableFlags, type FlowStep } from '../components/flow';
import { PageError, Spinner } from '../components/ui';
import { useI18n } from '../i18n';

export type LessonData = {
  id: string;
  category: string;
  title: string;
  summary: string;
  tactics: string[];
  story: string[];
  red_flags: { id: string; text: string; why: string }[];
  what_to_do: string[];
  facts: { id: string; text: string; source_url: string; source_title: string }[];
  example: { text: string; flags: { quote: string; why: string }[] };
  sender: string;
  channel: 'sms' | 'chat' | 'call' | 'page';
};
type LessonResp = LessonData & { quiz: { questions: { q: string; options: string[] }[] }; done: boolean };

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/** Story as a comic strip: numbered beats joined by a line that draws itself downwards. */
function StoryBeats({ beats, offset }: { beats: string[]; offset: number }) {
  return (
    <div className="relative mt-6">
      <motion.span className="absolute top-4 bottom-4 left-[1.15rem] w-1 origin-top rounded-full bg-line" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.6, delay: 0.2, ease: 'easeOut' }} aria-hidden />
      <ol className="space-y-4">
        {beats.map((b, i) => (
          <motion.li key={i} variants={pop} className="relative flex gap-4">
            <span className="z-10 grid size-10 shrink-0 place-items-center rounded-full border-[3px] border-white bg-brand text-lg font-black text-white shadow-[0_3px_0_#0369a1]">{offset + i + 1}</span>
            <p className="pt-1.5 text-[1.08rem] leading-snug font-semibold">{b}</p>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

export function Lesson() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { d, lang } = useI18n();
  const { data: l, isLoading, isError } = useQuery({ queryKey: ['lesson', id, lang], queryFn: () => api<LessonResp>(`/api/lessons/${id}`) });
  const { data: lessons } = useSchemes();
  const { data: me } = useMe();
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState(0);
  const [checked, setChecked] = useState(false);
  const answers = useRef<number[]>([]);
  const [result, setResult] = useState<{ score: number; xp: number; first: boolean } | null>(null);

  useEffect(() => {
    setIndex(0);
    setFound(0);
    setChecked(false);
    setResult(null);
    answers.current = [];
  }, [id]);

  const steps = useMemo<FlowStep[]>(() => {
    if (!l) return [];
    const storyChunks = chunk(l.story, 3);
    const flagChunks = chunk(l.red_flags, 3);
    const next = () => setIndex((i) => i + 1);
    const part = (i: number, n: number) => (n > 1 ? ` · ${i + 1}/${n}` : '');

    return [
      {
        id: 'intro',
        hideBack: true,
        nextLabel: d.lesson.start,
        body: (
          <Stagger className="flex min-h-full flex-col">
            <motion.div variants={pop} className="relative mt-1 flex items-end justify-between">
              <motion.div initial={{ rotate: -14, scale: 0.4 }} animate={{ rotate: -6, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 13 }}>
                <CategoryTile category={l.category} size={84} />
              </motion.div>
              <HopMascot mood="alert" size={92} />
            </motion.div>
            <motion.h1 variants={pop} className="mt-5 text-[1.5rem] leading-[1.15] font-black">
              {l.title}
            </motion.h1>
            <motion.p variants={pop} className="mt-2 leading-snug font-semibold text-muted">
              {l.summary}
            </motion.p>
            <motion.div variants={pop} className="mt-4">
              <div className="mb-2 text-sm font-extrabold text-muted">{d.lesson.tactics}</div>
              <div className="flex flex-wrap gap-2">
                {l.tactics.map((t) => (
                  <TacticChip key={t} tactic={t} />
                ))}
              </div>
            </motion.div>
          </Stagger>
        ),
      },
      ...storyChunks.map<FlowStep>((beats, ci) => ({
        id: `story-${ci}`,
        body: (
          <Stagger>
            <StepTitle title={d.lesson.story + part(ci, storyChunks.length)} color="text-ink" />
            <StoryBeats beats={beats} offset={ci * 3} />
          </Stagger>
        ),
      })),
      {
        id: 'example',
        canNext: found >= tappableFlags([l.example.text], l.example.flags).length,
        hint: d.lesson.exampleHint,
        body: (
          <Stagger>
            <StepTitle title={d.lesson.exampleTitle} color="text-danger-dark" />
            <div className="mt-4">
              <PhoneMessage sender={l.sender} channel={l.channel} lines={[l.example.text]} flags={l.example.flags} onFound={setFound} />
            </div>
          </Stagger>
        ),
      },
      ...flagChunks.map<FlowStep>((flags, ci) => ({
        id: `flags-${ci}`,
        body: (
          <div>
            <Stagger>
              <StepTitle title={d.lesson.flags + part(ci, flagChunks.length)} color="text-danger-dark" />
            </Stagger>
            <FlagCards flags={flags} />
          </div>
        ),
      })),
      {
        id: 'todo',
        canNext: checked,
        hint: d.lesson.todoHint,
        body: (
          <Stagger>
            <StepTitle title={d.lesson.todo} color="text-ok-dark" />
            <Checklist items={l.what_to_do} onAllDone={setChecked} />
            <FactNote facts={l.facts} />
          </Stagger>
        ),
      },
      ...l.quiz.questions.map<FlowStep>((q, qi) => ({
        id: `quiz-${qi}`,
        ownFooter: true,
        body: (
          <QuizStep
            number={qi + 1}
            total={l.quiz.questions.length}
            q={q.q}
            options={q.options}
            check={async (answer) => {
              answers.current[qi] = answer;
              return api<{ ok: boolean; correct: number }>(`/api/lessons/${l.id}/check`, { body: { q: qi, answer } });
            }}
            onNext={next}
            nextLabel={qi === l.quiz.questions.length - 1 ? d.lesson.finishLesson : d.lesson.nextTask}
          />
        ),
      })),
      {
        id: 'finish',
        hideBack: true,
        ownFooter: true,
        body: <Finish lesson={l} total={l.quiz.questions.length} result={result} streak={me?.streak.current ?? 0} nextId={lessons?.find((x) => !x.done && x.id !== l.id)?.id ?? null} onGo={(to) => nav(to)} />,
      },
    ];
  }, [l, found, checked, result, me?.streak.current, lessons, nav, d]);

  const finishIndex = steps.length - 1;
  useEffect(() => {
    if (!l || index !== finishIndex || result) return;
    void api<{ score: number; xp: number; first: boolean }>(`/api/lessons/${l.id}/complete`, { body: { answers: answers.current } }).then((r) => {
      setResult(r);
      void qc.invalidateQueries({ queryKey: ['me'] });
      void qc.invalidateQueries({ queryKey: ['schemes'] });
    });
  }, [index, finishIndex, l, result, qc]);

  if (isError) return <PageError />;
  if (isLoading || !l) return <Spinner />;
  return <StepFlow steps={steps} index={Math.min(index, steps.length - 1)} onIndex={setIndex} onClose={() => nav('/lessons')} />;
}

function Finish({ lesson, total, result, streak, nextId, onGo }: { lesson: LessonData; total: number; result: { score: number; xp: number; first: boolean } | null; streak: number; nextId: string | null; onGo: (to: string) => void }) {
  const { d, fmt } = useI18n();
  return (
    <div className="flex min-h-full flex-col items-center pb-44 text-center">
      <div className="relative mt-2 grid place-items-center">
        <Burst />
        <motion.div initial={{ scale: 0.3, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }}>
          <HopMascot mood="proud" size={112} />
        </motion.div>
      </div>
      <motion.h1 initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="mt-2 text-3xl font-black">
        {d.lesson.done}
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }} className="mt-1 font-semibold text-muted">
        {lesson.title}
      </motion.p>
      <div className="mt-4 grid w-full grid-cols-2 gap-3">
        <Pop className="card flex flex-col items-center p-4">
          <StarIcon size={40} />
          <div className="mt-1 text-3xl font-black text-gold-dark">+{result ? <CountUp to={result.xp} /> : '…'}</div>
          <div className="text-sm font-extrabold text-muted uppercase">{d.lesson.xp}</div>
        </Pop>
        <Pop className="card flex flex-col items-center p-4">
          <FlameIcon size={40} />
          <div className="mt-1 text-3xl font-black text-flame">
            <CountUp to={Math.max(streak, 1)} />
          </div>
          <div className="text-sm font-extrabold text-muted uppercase">{d.lesson.days}</div>
        </Pop>
      </div>
      {result && (
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="mt-4 font-bold text-muted">
          {result.first ? fmt(d.lesson.score, { n: result.score, total }) : d.lesson.repeat}
        </motion.p>
      )}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md space-y-2 border-t-2 border-line bg-white px-4 pt-3">
        {nextId && (
          <button onClick={() => onGo(`/lessons/${nextId}`)} className="btn w-full border-ok-dark bg-ok text-white">
            {d.lesson.nextLesson}
          </button>
        )}
        <button onClick={() => onGo('/lessons')} className="btn w-full border-2 border-b-[5px] border-line bg-white text-brand-dark">
          {d.lesson.allLessons}
        </button>
      </div>
    </div>
  );
}
