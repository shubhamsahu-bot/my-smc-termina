import React, { useState } from 'react';
import { Award, Layers, Play } from 'lucide-react';
import {
  GRAND_SYNTHESIS_TOPIC,
  LECTURE_METADATA,
  type CurriculumSnapshot,
} from '../data/curriculumStore';
import { LECTURE_HINGLISH_GUIDES } from '../data/hinglishRuleHelper';
import type { TopicEntry, UserProgressState } from '../types/trading';

interface CurriculumMapViewProps {
  curriculum: CurriculumSnapshot;
  progress: UserProgressState;
  activeTopicId: string;
  onStartTopicDrill: (topic: TopicEntry) => void;
}

export const CurriculumMapView: React.FC<CurriculumMapViewProps> = ({
  curriculum,
  progress,
  activeTopicId,
  onStartTopicDrill,
}) => {
  const [selectedLecture, setSelectedLecture] = useState<string>('ALL');

  const filteredTopics =
    selectedLecture === 'ALL'
      ? curriculum.topics
      : curriculum.topics.filter((t) => t.lectureIntroduced === selectedLecture);

  const selectedGuide =
    selectedLecture !== 'ALL'
      ? LECTURE_HINGLISH_GUIDES.find((g) => g.code === selectedLecture) ?? null
      : null;

  const masteredCount = curriculum.topics.filter((t) => progress.topics[t.id]?.mastered).length;
  const totalCuratedQuestions = curriculum.curatedQuestions.length;
  const masteredCuratedSet = new Set(progress.masteredCuratedIds ?? []);
  const grandState = progress.topics[GRAND_SYNTHESIS_TOPIC.id];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            12-Lecture SMC Study &amp; Practice Curriculum (L01 → L12)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Har lecture me sirf usi ke zaroori rules aur exact sawal — bina kisi faltu 1,000-question repeat ke. Jab chaho dobara practice kar sakte ho ·{' '}
            <span className="font-mono tabular-nums text-slate-900 font-medium">
              {curriculum.topics.length} Topics · {totalCuratedQuestions} Core Questions
            </span>
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-700">
          <span>
            Mastered: {masteredCount}/{curriculum.topics.length}
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span>Category A Rules: {curriculum.rulesCategoryA.length}</span>
        </div>
      </div>

      {/* Final "Sab Kuch Ek Saath" Grand Synthesis Banner */}
      <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
            <Award className="h-4 w-4 shrink-0" />
            <span>Final Stage · Poore 12 Lectures Ek Saath</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Sab Kuch Ek Saath — Grand Synthesis Engine
          </h2>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            Real XAUUSD candles par 7-step institutional order me practice karo: (1) Killzone → (2) HTF Bias & Fibo 50% Equilibrium → (3) Liquidity & PDH/PDL Sweep → (4) IDM, BOS & CHoCH → (5) Untapped OB/FVG PoI → (6) L12 Delta / Tool 01 Confluence → (7) Entry, SL, TP1–TP3 aur Trade Management.
          </p>
          <div className="text-xs font-mono tabular-nums text-slate-600 pt-1">
            Mastered: {masteredCuratedSet.size} / {totalCuratedQuestions} Core Questions · Clean Streak:{' '}
            {grandState?.consecutiveCleanPasses ?? 0}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onStartTopicDrill(GRAND_SYNTHESIS_TOPIC)}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Play className="h-4 w-4" />
          Grand Synthesis Start
        </button>
      </div>

      {/* Lecture Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedLecture('ALL')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            selectedLecture === 'ALL'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
          }`}
        >
          Saare Lectures ({curriculum.topics.length})
        </button>
        {LECTURE_METADATA.map((lec) => (
          <button
            key={lec.code}
            type="button"
            onClick={() => setSelectedLecture(lec.code)}
            className={`rounded-md px-2.5 py-1.5 text-xs font-mono font-medium transition-colors whitespace-nowrap ${
              selectedLecture === lec.code
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
            }`}
          >
            {lec.code}
          </button>
        ))}
        {curriculum.customModules.map((mod) => (
          <button
            key={mod.lectureCode}
            type="button"
            onClick={() => setSelectedLecture(mod.lectureCode)}
            className={`rounded-md px-2.5 py-1.5 text-xs font-mono font-medium transition-colors whitespace-nowrap ${
              selectedLecture === mod.lectureCode
                ? 'bg-emerald-600 text-white'
                : 'bg-white border border-emerald-300 text-emerald-700 hover:border-emerald-400'
            }`}
          >
            {mod.lectureCode} (Imported)
          </button>
        ))}
      </div>

      {/* Selected Lecture Saral Hinglish Briefing Card */}
      {selectedGuide && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1.5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900">{selectedGuide.titleHinglish}</span>
            <span className="font-mono text-blue-700 font-medium">{selectedGuide.stepInRoutine}</span>
          </div>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            Core Rule: {selectedGuide.coreMantra}
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            {selectedGuide.keyRuleSummaryHinglish}
          </p>
        </div>
      )}

      {/* Dense Institutional Topic Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th className="py-2.5 px-3 font-semibold">Lecture</th>
              <th className="py-2.5 px-3 font-semibold">Topic aur Cumulative Stack</th>
              <th className="py-2.5 px-3 font-semibold">Timeframes</th>
              <th className="py-2.5 px-3 font-semibold text-right">Questions Done</th>
              <th className="py-2.5 px-3 font-semibold text-right">Accuracy</th>
              <th className="py-2.5 px-3 font-semibold text-right">Mastery</th>
              <th className="py-2.5 px-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filteredTopics.map((topic) => {
              const st = progress.topics[topic.id];
              const topicQs = curriculum.curatedQuestions.filter((q) => q.topicId === topic.id);
              const topicTotal = topicQs.length > 0 ? topicQs.length : curriculum.curatedQuestions.filter((q) => q.lecture === topic.lectureIntroduced).length;
              const done =
                topicQs.length > 0
                  ? topicQs.filter((q) => masteredCuratedSet.has(q.id)).length
                  : Math.min(topicTotal, st?.completedLevels ?? 0);
              const attempts = (st?.correctCount ?? 0) + (st?.wrongCount ?? 0);
              const acc = attempts > 0 ? Math.round(((st?.correctCount ?? 0) / attempts) * 100) : null;
              const isSelected = topic.id === activeTopicId;

              return (
                <tr
                  key={topic.id}
                  className={`transition-colors hover:bg-slate-50 ${
                    isSelected ? 'bg-blue-50/60' : ''
                  }`}
                >
                  <td className="py-3 px-3 font-mono font-semibold text-blue-700 whitespace-nowrap">
                    {topic.lectureIntroduced}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-slate-900">{topic.name}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span>{topic.ruleIds.length} Category A Rules</span>
                      <span aria-hidden="true">·</span>
                      <span>{topicTotal} Core Questions</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                    {topic.primaryTimeframes.join(', ')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                    {done} / {topicTotal}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {acc === null ? (
                      <span className="text-slate-400">—</span>
                    ) : (
                      <span className={acc >= 80 ? 'text-emerald-700 font-semibold' : acc >= 60 ? 'text-amber-700 font-semibold' : 'text-rose-600 font-semibold'}>
                        {acc}%
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {st?.mastered ? (
                      <span className="font-semibold text-emerald-700">Mastered</span>
                    ) : (
                      <span className="font-mono tabular-nums text-slate-500">
                        {st?.consecutiveCleanPasses ?? 0}/2 Clean
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onStartTopicDrill(topic)}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-blue-600 hover:bg-blue-600 hover:text-white transition-colors"
                    >
                      <Layers className="h-3 w-3" />
                      Practice
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
