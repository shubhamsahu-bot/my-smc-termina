import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import type { CurriculumSnapshot } from '../data/curriculumStore';
import { LECTURE_HINGLISH_GUIDES, MASTERY_ANGLE_HINGLISH } from '../data/hinglishRuleHelper';
import type {
  MappingSkillCategory,
  MappingWeaknessRecord,
  MasteryAngleId,
  MistakeLogRecord,
  SimulatedTrade,
  TopicEntry,
  UserProgressState,
} from '../types/trading';
import { WeakAreasPanel } from './WeakAreasPanel';

interface MistakeLoopHeatmapViewProps {
  curriculum: CurriculumSnapshot;
  progress: UserProgressState;
  mistakes: MistakeLogRecord[];
  trades: SimulatedTrade[];
  onDrillMistake: (record: MistakeLogRecord) => void;
  onDrillTopic: (topic: TopicEntry) => void;
  onStartWeakAreaDrill?: (category: MappingSkillCategory) => void;
  onJumpToMappingMistake?: (record: MappingWeaknessRecord) => void;
  onToggleMistakeResolved?: (id: string) => void;
  onDeleteMappingMistake?: (id: string) => void;
  onClearMappingMistakes?: () => void;
}

type QueueFilter = 'ALL_ACTIVE' | 'DUE_NOW' | '1' | '3' | '7' | '21' | 'RESOLVED';

export const MistakeLoopHeatmapView: React.FC<MistakeLoopHeatmapViewProps> = ({
  curriculum,
  progress,
  mistakes,
  trades,
  onDrillMistake,
  onDrillTopic,
  onStartWeakAreaDrill,
  onJumpToMappingMistake,
  onToggleMistakeResolved,
  onDeleteMappingMistake,
  onClearMappingMistakes,
}) => {
  const [sectionTab, setSectionTab] = useState<'MAPPING' | 'QUIZ'>('MAPPING');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('ALL_ACTIVE');
  const [expandedMistakeId, setExpandedMistakeId] = useState<string | null>(null);

  const nowIso = new Date().toISOString();
  const activeMistakes = useMemo(() => mistakes.filter((m) => !m.resolved), [mistakes]);
  const resolvedMistakes = useMemo(() => mistakes.filter((m) => m.resolved), [mistakes]);
  const dueNow = useMemo(
    () => activeMistakes.filter((m) => m.nextReviewIso <= nowIso || m.inSessionDueIn <= 0),
    [activeMistakes, nowIso]
  );

  const buckets = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 3: 0, 7: 0, 21: 0 };
    for (const m of activeMistakes) {
      const key = [1, 3, 7, 21].includes(m.intervalDays) ? m.intervalDays : 1;
      counts[key] += 1;
    }
    return [
      { days: 1, label: 'Day 1', desc: 'Turant Revision', count: counts[1] },
      { days: 3, label: 'Day 3', desc: 'Reinforce Memory', count: counts[3] },
      { days: 7, label: 'Day 7', desc: 'Weekly Retention', count: counts[7] },
      { days: 21, label: 'Day 21', desc: 'Permanent Lock', count: counts[21] },
    ];
  }, [activeMistakes]);

  const filteredQueue = useMemo(() => {
    if (queueFilter === 'RESOLVED') return resolvedMistakes;
    if (queueFilter === 'DUE_NOW') return dueNow;
    if (queueFilter === 'ALL_ACTIVE') return activeMistakes;
    const dayNum = Number(queueFilter);
    return activeMistakes.filter((m) => m.intervalDays === dayNum);
  }, [queueFilter, activeMistakes, resolvedMistakes, dueNow]);

  const lectureHeatmap = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const code = `L${String(i + 1).padStart(2, '0')}`;
      const guide = LECTURE_HINGLISH_GUIDES.find((g) => g.code === code);
      const topicsForLec = curriculum.topics.filter((t) => t.lectureIntroduced === code);
      let correct = 0;
      let wrong = 0;
      for (const t of topicsForLec) {
        const st = progress.topics[t.id];
        if (st) {
          correct += st.correctCount;
          wrong += st.wrongCount;
        }
      }
      const total = correct + wrong;
      const accuracy = total > 0 ? Math.round((correct / total) * 100) : null;
      const activeErrs = activeMistakes.filter((m) => m.lecture === code).length;
      return {
        code,
        shortTitle: guide?.titleHinglish.replace(/^Lecture \d+:\s*/i, '') ?? code,
        correct,
        wrong,
        total,
        accuracy,
        activeErrs,
        firstTopic: topicsForLec[0],
      };
    });
  }, [curriculum.topics, progress.topics, activeMistakes]);

  const angleHeatmap = useMemo(() => {
    const angles: MasteryAngleId[] = [1, 2, 3, 4, 5, 6, 7];
    return angles.map((angle) => {
      let correct = 0;
      let total = 0;
      for (const st of Object.values(progress.topics)) {
        const a = st.angleStats?.[angle];
        if (a) {
          correct += a.correct;
          total += a.total;
        }
      }
      const wrong = total - correct;
      const accuracy = total > 0 ? Math.round((correct / total) * 100) : null;
      return {
        angle,
        label: MASTERY_ANGLE_HINGLISH[angle],
        correct,
        wrong,
        total,
        accuracy,
      };
    });
  }, [progress.topics]);

  const weakestLecture = useMemo(() => {
    const attempted = lectureHeatmap.filter((l) => l.accuracy !== null);
    if (attempted.length === 0) return null;
    return attempted.reduce((min, cur) => ((cur.accuracy ?? 100) < (min.accuracy ?? 100) ? cur : min));
  }, [lectureHeatmap]);

  const weakestAngle = useMemo(() => {
    const attempted = angleHeatmap.filter((a) => a.accuracy !== null);
    if (attempted.length === 0) return null;
    return attempted.reduce((min, cur) => ((cur.accuracy ?? 100) < (min.accuracy ?? 100) ? cur : min));
  }, [angleHeatmap]);

  const closedTrades = trades.filter((t) => t.status === 'CLOSED');
  const totalNetR = closedTrades.reduce((acc, t) => acc + t.realizedR, 0);
  const winCount = closedTrades.filter((t) => t.realizedR > 0).length;
  const winRate = closedTrades.length > 0 ? Math.round((winCount / closedTrades.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Spaced Repetition Mistake-Loop (1-3-7-21) & Weakness Heatmap
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Har galat setup 3–5 sawalon baad auto re-test hota hai aur 1-3-7-21 din ke revision cycle me save hota hai · Master mark hone ke liye 2 lagatar clean pass zaroori hain.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
          Active: {activeMistakes.length} · Due: {dueNow.length} · Resolved: {resolvedMistakes.length} · Net:{' '}
          <span className={totalNetR >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
            {totalNetR >= 0 ? '+' : ''}
            {totalNetR.toFixed(2)}R
          </span>
        </div>
      </div>

      {/* Section Switcher: Mapping Weak Areas vs Quiz 1-3-7-21 */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2 text-xs">
        <button
          type="button"
          onClick={() => setSectionTab('MAPPING')}
          className={`rounded-md px-3.5 py-2 font-semibold transition-colors whitespace-nowrap ${
            sectionTab === 'MAPPING'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Mapping Weak Areas ({(progress.mappingMistakes ?? []).filter((m) => !m.resolved).length})
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('QUIZ')}
          className={`rounded-md px-3.5 py-2 font-semibold transition-colors whitespace-nowrap ${
            sectionTab === 'QUIZ'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Quiz Mistakes &amp; Journal ({activeMistakes.length})
        </button>
      </div>

      {sectionTab === 'MAPPING' ? (
        <WeakAreasPanel
          mappingStats={progress.mappingStats}
          mappingMistakes={progress.mappingMistakes}
          onStartWeakAreaDrill={(cat) => onStartWeakAreaDrill?.(cat)}
          onJumpToMappingMistake={(rec) => onJumpToMappingMistake?.(rec)}
          onToggleMistakeResolved={onToggleMistakeResolved}
          onDeleteMappingMistake={onDeleteMappingMistake}
          onClearAllMistakes={onClearMappingMistakes}
        />
      ) : (
        <div className="space-y-6">
      {(weakestLecture || weakestAngle) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {weakestLecture && (
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3.5 flex items-center justify-between gap-3">
              <div className="text-xs space-y-1">
                <div className="font-semibold text-rose-800">
                  Sabse Kamzor Lecture: {weakestLecture.code} ({weakestLecture.accuracy}% accuracy)
                </div>
                <div className="text-slate-900 font-medium">{weakestLecture.shortTitle}</div>
                <div className="text-slate-600">
                  Is lecture me {weakestLecture.wrong} galtiyan hui hain — turant practice karke muscle memory strong karo.
                </div>
              </div>
              {weakestLecture.firstTopic && (
                <button
                  type="button"
                  onClick={() => onDrillTopic(weakestLecture.firstTopic!)}
                  className="rounded-md bg-[#F23645] px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap shrink-0"
                >
                  Fix {weakestLecture.code}
                </button>
              )}
            </div>
          )}
          {weakestAngle && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-amber-900">
                Sabse Kamzor Mastery Angle: Angle {weakestAngle.angle} ({weakestAngle.accuracy}% accuracy)
              </div>
              <div className="text-slate-900 font-medium">{weakestAngle.label}</div>
              <div className="text-slate-600">
                Terminal ke Mode A me &ldquo;Angle {weakestAngle.angle}&rdquo; select karke is skill par focused drill karo.
              </div>
            </div>
          )}
        </div>
      )}

      {/* 1. 1-3-7-21 Spaced Repetition Cycle Buckets */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            1-3-7-21 Spaced Repetition Schedule (Click karke filter karo)
          </h2>
          <span className="text-xs text-slate-500">
            Sahi jawab par cycle aage badhta hai: 1d → 3d → 7d → 21d → Mastered
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <button
            type="button"
            onClick={() => setQueueFilter('DUE_NOW')}
            className={`rounded-lg border p-3 text-left transition-colors ${
              queueFilter === 'DUE_NOW'
                ? 'border-rose-400 bg-rose-50 text-rose-950'
                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
            }`}
          >
            <div className="text-xs font-semibold text-rose-700">Due Now</div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums">{dueNow.length}</div>
            <div className="text-[11px] text-slate-500">Abhi revise karo</div>
          </button>

          {buckets.map((b) => (
            <button
              key={b.days}
              type="button"
              onClick={() => setQueueFilter(String(b.days) as QueueFilter)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                queueFilter === String(b.days)
                  ? 'border-blue-400 bg-blue-50 text-blue-950'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-semibold text-blue-700">{b.label}</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums">{b.count}</div>
              <div className="text-[11px] text-slate-500">{b.desc}</div>
            </button>
          ))}

          <button
            type="button"
            onClick={() => setQueueFilter('RESOLVED')}
            className={`rounded-lg border p-3 text-left transition-colors ${
              queueFilter === 'RESOLVED'
                ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
            }`}
          >
            <div className="text-xs font-semibold text-emerald-700">Mastered</div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums">
              {resolvedMistakes.length}
            </div>
            <div className="text-[11px] text-slate-500">2/2 clean pass</div>
          </button>
        </div>
      </div>

      {/* 2. Dual Weakness Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Lecture Weakness Heatmap (L01 → L12 — Click karke practice shuru karo)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {lectureHeatmap.map((cell) => {
              const bgCls =
                cell.accuracy === null
                  ? 'border-slate-200 bg-white text-slate-600'
                  : cell.accuracy < 60
                    ? 'border-rose-300 bg-rose-50 text-rose-900'
                    : cell.accuracy < 85
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-900';
              return (
                <button
                  key={cell.code}
                  type="button"
                  onClick={() => cell.firstTopic && onDrillTopic(cell.firstTopic)}
                  className={`rounded-lg border p-3 text-left transition-colors hover:border-blue-500 ${bgCls}`}
                >
                  <div className="flex items-center justify-between font-mono text-xs font-semibold">
                    <span>{cell.code}</span>
                    <span className="tabular-nums">
                      {cell.accuracy === null ? 'Naya' : `${cell.accuracy}%`}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-slate-900 line-clamp-1">
                    {cell.shortTitle}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono tabular-nums opacity-80">
                    <span>
                      {cell.wrong} galat / {cell.total}
                    </span>
                    {cell.activeErrs > 0 && (
                      <span className="text-rose-700 font-semibold">{cell.activeErrs} due</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-4 space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-900">
            7 Mastery Angles Heatmap
          </h2>
          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5 shadow-xs">
            {angleHeatmap.map((a) => {
              const pct = a.accuracy ?? 0;
              const barColor =
                a.accuracy === null
                  ? 'bg-slate-300'
                  : a.accuracy < 60
                    ? 'bg-[#F23645]'
                    : a.accuracy < 85
                      ? 'bg-amber-500'
                      : 'bg-[#089981]';
              return (
                <div key={a.angle} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-700 truncate">
                      <strong className="font-mono text-slate-900">A{a.angle}</strong> · {a.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-700 shrink-0">
                      {a.accuracy === null ? '—' : `${a.accuracy}% (${a.correct}/${a.total})`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded bg-slate-100">
                    <div
                      className={`h-full transition-all ${barColor}`}
                      style={{ width: `${a.accuracy === null ? 0 : Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Active & Filtered Mistake-Loop Queue */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Mistake-Loop Revision Queue ({filteredQueue.length})
          </h2>
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setQueueFilter('ALL_ACTIVE')}
              className={`rounded px-2.5 py-1 transition-colors ${
                queueFilter === 'ALL_ACTIVE'
                  ? 'bg-blue-600 text-white font-medium'
                  : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              Sab Active ({activeMistakes.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('DUE_NOW')}
              className={`rounded px-2.5 py-1 transition-colors ${
                queueFilter === 'DUE_NOW'
                  ? 'bg-[#F23645] text-white font-medium'
                  : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              Due Now ({dueNow.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('RESOLVED')}
              className={`rounded px-2.5 py-1 transition-colors ${
                queueFilter === 'RESOLVED'
                  ? 'bg-[#089981] text-white font-medium'
                  : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              Mastered ({resolvedMistakes.length})
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200 shadow-xs">
          {filteredQueue.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              {queueFilter === 'RESOLVED'
                ? 'Abhi koi resolved mistake nahi hai. Active mistake ko 2 baar lagatar sahi solve karo to wo yahan Mastered list me aa jayegi.'
                : 'Is filter me koi pending galti nahi hai! Jab bhi koi chart sawal galat hoga, uski exact candle timestamp aur 1-3-7-21 schedule yahan save ho jayega.'}
            </div>
          ) : (
            filteredQueue.map((m) => {
              const isExpanded = expandedMistakeId === m.recordId;
              return (
                <div key={m.recordId} className="p-4 space-y-2.5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span className="font-semibold text-rose-700">{m.lecture}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-800">{m.timeframe}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-600">Angle {m.angle}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-600 font-sans">
                          {m.ruleIds
                            .map(
                              (id) =>
                                curriculum.rulesCategoryA.find((r) => r.id === id)?.section ?? id
                            )
                            .slice(0, 2)
                            .join(' · ')}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        {m.resolved ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mastered (2/2 Clean Pass)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                            <CalendarClock className="h-3.5 w-3.5" />
                            1-3-7-21 Stage: {m.intervalDays}d · Clean: {m.consecutiveCorrectOnReview}/2 ·{' '}
                            {m.inSessionDueIn <= 0
                              ? 'Agle sawal me auto aayega'
                              : `${m.inSessionDueIn} sawal baad re-test`}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-900 leading-relaxed">{m.prompt}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                        <span className="text-slate-600">
                          Galat chuna tha: <span className="text-rose-700 font-medium">{m.selectedOption}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedMistakeId(isExpanded ? null : m.recordId)
                          }
                          className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800 font-medium"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="h-3 w-3" />
                              Karan Chhupao
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3 w-3" />
                              Karan: Aisa Kyun Hua?
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDrillMistake(m)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-[#F23645] hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {m.resolved ? 'Dobara Practice' : 'Turant Re-Test Karo'}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
                      <div className="text-emerald-800 font-semibold">
                        Sahi Institutional Jawab: {m.correctOption}
                      </div>
                      <div className="text-slate-700 whitespace-pre-line leading-relaxed">
                        {m.karanExplanation}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 4. Prop-Firm $100K Trading Journal */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Prop-Firm $100K Trading Journal ({trades.length} Trades · Win Rate {winRate}%)
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            Greed Penalties: {progress.discipline.greedPenaltiesCount}
          </span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-2.5 px-3 font-semibold">Side & TF</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Entry / SL</th>
                <th className="py-2.5 px-3 font-semibold text-right">Lot</th>
                <th className="py-2.5 px-3 font-semibold text-right">Result (R)</th>
                <th className="py-2.5 px-3 font-semibold text-right">P&L ($)</th>
                <th className="py-2.5 px-3 font-semibold">Discipline / OHLC Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {trades.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center font-sans text-slate-500">
                    Abhi koi simulated trade record nahi hai. Terminal me 6-Point Lock tick karke apna pehla XAUUSD trade execute karo.
                  </td>
                </tr>
              ) : (
                trades.map((tr) => (
                  <tr key={tr.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={
                          tr.direction === 'LONG'
                            ? 'text-emerald-700 font-semibold'
                            : 'text-rose-600 font-semibold'
                        }
                      >
                        {tr.direction === 'LONG' ? 'BUY' : 'SELL'}
                      </span>{' '}
                      <span className="text-slate-600">{tr.timeframe}</span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-800">{tr.status}</td>
                    <td className="py-2.5 px-3 text-right text-slate-800 whitespace-nowrap">
                      {tr.entryPrice.toFixed(2)} / {tr.stopLoss.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-800">{tr.lotSize.toFixed(2)}</td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold ${
                        tr.realizedR > 0
                          ? 'text-emerald-700'
                          : tr.realizedR < 0
                            ? 'text-rose-600'
                            : 'text-slate-600'
                      }`}
                    >
                      {tr.realizedR >= 0 ? '+' : ''}
                      {tr.realizedR.toFixed(2)}R
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold ${
                        tr.realizedPnlDollars >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {tr.realizedPnlDollars >= 0 ? '+' : ''}${tr.realizedPnlDollars.toFixed(0)}
                    </td>
                    <td className="py-2.5 px-3 font-sans text-[11px] text-slate-600">
                      <div className="flex flex-wrap items-center gap-2">
                        {tr.ambiguousCandleFlag && (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                            <AlertTriangle className="h-3 w-3" />
                            Ambiguous OHLC Candle (SL & TP dono touch)
                          </span>
                        )}
                        {tr.greedPenaltyApplied && (
                          <span className="text-rose-600 font-semibold">
                            Greed Penalty (+3R Lock tod diya)
                          </span>
                        )}
                        {!tr.ambiguousCandleFlag && !tr.greedPenaltyApplied && (
                          <span>{tr.exitReason ?? 'Clean Institutional Trade'}</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
        </div>
      )}
    </div>
  );
};
