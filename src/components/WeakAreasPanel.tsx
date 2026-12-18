import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Crosshair,
  MapPin,
  Target,
  Trash2,
} from 'lucide-react';
import type {
  MappingSkillCategory,
  MappingSkillStat,
  MappingWeaknessRecord,
} from '../types/trading';
import { MAPPING_SKILL_META } from '../engine/drawingValidator';
import { toIstShortLabel } from '../utils/istTime';

const ORDERED_CATEGORIES: MappingSkillCategory[] = [
  'IDM',
  'SWEEP',
  'BOS',
  'CHOCH',
  'OB_BULL',
  'OB_BEAR',
  'FVG_BULL',
  'FVG_BEAR',
  'FIBO_50',
  'POSITION_BOX',
  'BIAS',
];

const DRILLABLE_IN_SPEAKER = new Set<MappingSkillCategory>([
  'IDM',
  'SWEEP',
  'BOS',
  'CHOCH',
  'OB_BULL',
  'OB_BEAR',
  'FVG_BULL',
  'FVG_BEAR',
  'FIBO_50',
]);

interface WeakAreasPanelProps {
  mappingStats?: Partial<Record<MappingSkillCategory, MappingSkillStat>>;
  mappingMistakes?: MappingWeaknessRecord[];
  compact?: boolean;
  onStartWeakAreaDrill: (category: MappingSkillCategory) => void;
  onJumpToMappingMistake: (record: MappingWeaknessRecord) => void;
  onToggleMistakeResolved?: (id: string) => void;
  onDeleteMappingMistake?: (id: string) => void;
  onClearAllMistakes?: () => void;
}

export const WeakAreasPanel: React.FC<WeakAreasPanelProps> = ({
  mappingStats = {},
  mappingMistakes = [],
  compact = false,
  onStartWeakAreaDrill,
  onJumpToMappingMistake,
  onToggleMistakeResolved,
  onDeleteMappingMistake,
  onClearAllMistakes,
}) => {
  const rankedSkills = useMemo(() => {
    return ORDERED_CATEGORIES.map((cat) => {
      const st = mappingStats[cat] ?? {
        correct: 0,
        wrongAttempts: 0,
        failedAfter5: 0,
        lastUpdatedIso: null,
      };
      const total = st.correct + st.wrongAttempts;
      const accuracy = total > 0 ? Math.round((st.correct / total) * 100) : null;
      return {
        category: cat,
        meta: MAPPING_SKILL_META[cat],
        ...st,
        total,
        accuracy,
      };
    }).sort((a, b) => {
      // Unattempted go to the bottom
      if (a.total === 0 && b.total > 0) return 1;
      if (b.total === 0 && a.total > 0) return -1;
      if (a.total === 0 && b.total === 0) return 0;
      // More 5-strike failures first, then lower accuracy, then more wrong attempts
      if (b.failedAfter5 !== a.failedAfter5) return b.failedAfter5 - a.failedAfter5;
      const accA = a.accuracy ?? 100;
      const accB = b.accuracy ?? 100;
      if (accA !== accB) return accA - accB;
      return b.wrongAttempts - a.wrongAttempts;
    });
  }, [mappingStats]);

  const attemptedSkills = rankedSkills.filter((s) => s.total > 0);
  const weakest = attemptedSkills[0] ?? null;
  const unresolvedCount = mappingMistakes.filter((m) => !m.resolved).length;
  const visibleMistakes = compact ? mappingMistakes.slice(0, 12) : mappingMistakes;

  const totalCorrect = rankedSkills.reduce((acc, s) => acc + s.correct, 0);
  const totalWrong = rankedSkills.reduce((acc, s) => acc + s.wrongAttempts, 0);
  const totalFailed5 = rankedSkills.reduce((acc, s) => acc + s.failedAfter5, 0);

  return (
    <div className="space-y-3">
      {/* Top Weakest Callout */}
      {weakest && (weakest.failedAfter5 > 0 || (weakest.accuracy !== null && weakest.accuracy < 80)) && (
        <div className="rounded-lg border border-rose-200 bg-rose-50/80 p-3 text-xs space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="font-semibold text-rose-900">
                Sabse Kamzor Skill: {weakest.meta.label}
              </div>
              <div className="text-[11px] text-slate-700 font-mono tabular-nums">
                Accuracy {weakest.accuracy}% · Sahi {weakest.correct} · Galat {weakest.wrongAttempts}
                {weakest.failedAfter5 > 0 ? ` · 5/5 Miss: ${weakest.failedAfter5}` : ''}
              </div>
            </div>
            {DRILLABLE_IN_SPEAKER.has(weakest.category) && (
              <button
                type="button"
                onClick={() => onStartWeakAreaDrill(weakest.category)}
                className="inline-flex items-center gap-1 rounded-md bg-[#F23645] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 whitespace-nowrap shrink-0"
              >
                <Target className="h-3 w-3" />
                Focus Practice
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Focus Practice dabane par Speaker Mode sirf{' '}
            <strong className="text-slate-900">{weakest.meta.label}</strong> banne par ruk kar aapse puchhega.
          </p>
        </div>
      )}

      {/* Skill Leaderboard */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
            <Crosshair className="h-3.5 w-3.5 text-blue-600 shrink-0" />
            <span>Meri Kamzoriyan (Weakest First)</span>
          </div>
          <span className="font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap">
            {totalCorrect}✓ · {totalWrong}✕ · {totalFailed5} (5/5)
          </span>
        </div>

        <div className={compact ? 'max-h-[260px] overflow-y-auto divide-y divide-slate-100' : 'divide-y divide-slate-100'}>
          {rankedSkills.map((sk) => {
            const pct = sk.accuracy ?? 0;
            const barColor =
              sk.accuracy === null
                ? 'bg-slate-200'
                : sk.accuracy < 55
                  ? 'bg-[#F23645]'
                  : sk.accuracy < 80
                    ? 'bg-amber-500'
                    : 'bg-[#089981]';
            const canDrill = DRILLABLE_IN_SPEAKER.has(sk.category);

            return (
              <div key={sk.category} className="px-3.5 py-2.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-900 truncate">{sk.meta.label}</div>
                    <div className="font-mono tabular-nums text-[10px] text-slate-500">
                      {sk.total === 0
                        ? 'Abhi try nahi kiya'
                        : `Sahi ${sk.correct} · Galat ${sk.wrongAttempts}${sk.failedAfter5 > 0 ? ` · 5/5 Miss ${sk.failedAfter5}` : ''}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono tabular-nums text-xs font-semibold ${
                        sk.accuracy === null
                          ? 'text-slate-400'
                          : sk.accuracy < 55
                            ? 'text-rose-700'
                            : sk.accuracy < 80
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                      }`}
                    >
                      {sk.accuracy === null ? '—' : `${sk.accuracy}%`}
                    </span>
                    {canDrill && (
                      <button
                        type="button"
                        onClick={() => onStartWeakAreaDrill(sk.category)}
                        className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-800 hover:bg-blue-600 hover:text-white transition-colors whitespace-nowrap"
                      >
                        Practice
                      </button>
                    )}
                  </div>
                </div>
                <div className="h-1 w-full overflow-hidden rounded bg-slate-100">
                  <div
                    className={`h-full transition-all ${barColor}`}
                    style={{ width: `${sk.accuracy === null ? 0 : Math.max(4, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Logged 5-Strike Mistakes */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-slate-900">
            Note Hui Galtiyan ({unresolvedCount} active / {mappingMistakes.length} total)
          </span>
          {mappingMistakes.length > 0 && onClearAllMistakes && (
            <button
              type="button"
              onClick={onClearAllMistakes}
              className="text-[11px] font-medium text-rose-600 hover:text-rose-700 whitespace-nowrap"
            >
              Clear Log
            </button>
          )}
        </div>

        {visibleMistakes.length === 0 ? (
          <div className="p-4 text-center text-[11px] text-slate-500 leading-relaxed">
            Jab bhi aap kisi chart mapping me 5 baar galat karoge (ya &ldquo;Sahi Jagah Dikhao&rdquo; se reveal karoge), uski exact IST candle, rule name aur sahi price yahan save ho jayegi.
          </div>
        ) : (
          <div className={compact ? 'max-h-[260px] overflow-y-auto divide-y divide-slate-100' : 'divide-y divide-slate-100'}>
            {visibleMistakes.map((rec) => {
              const meta = MAPPING_SKILL_META[rec.category];
              const hasBox = rec.expectedTop !== undefined && rec.expectedBottom !== undefined;
              return (
                <div
                  key={rec.id}
                  className={`px-3.5 py-2.5 text-xs space-y-1.5 ${
                    rec.resolved ? 'bg-slate-50/70 opacity-75' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-semibold ${
                            rec.resolved ? 'text-emerald-700 line-through' : 'text-rose-800'
                          }`}
                        >
                          {meta.label}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono text-[10px] text-slate-600">
                          {rec.timeframe} · {rec.mode === 'SPEAKER' ? 'Speaker' : 'Self'} · {rec.attemptsUsed}/5
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-[10px] text-slate-500">
                        {toIstShortLabel(rec.candleTime)}
                      </div>
                      <div className="text-[11px] text-slate-700 leading-snug">
                        <span className="font-medium text-slate-900">Sahi:</span>{' '}
                        <span className="font-mono tabular-nums">
                          {hasBox
                            ? `${rec.expectedBottom!.toFixed(2)}–${rec.expectedTop!.toFixed(2)}`
                            : rec.expectedPrice.toFixed(2)}
                        </span>{' '}
                        ({rec.expectedLabel})
                      </div>
                      <div className="text-[10px] text-slate-500 leading-snug">
                        Rule: {rec.ruleName}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onJumpToMappingMistake(rec)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-800 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-800 whitespace-nowrap"
                      >
                        <MapPin className="h-3 w-3" />
                        Candle Par Jao
                      </button>
                      <div className="flex items-center gap-1">
                        {onToggleMistakeResolved && (
                          <button
                            type="button"
                            onClick={() => onToggleMistakeResolved(rec.id)}
                            className={`rounded p-1 transition-colors ${
                              rec.resolved
                                ? 'text-emerald-600 hover:bg-emerald-50'
                                : 'text-slate-400 hover:bg-emerald-50 hover:text-emerald-700'
                            }`}
                            title={rec.resolved ? 'Dobara active karo' : 'Samajh gaya (Resolved)'}
                            aria-label="Toggle resolved"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {onDeleteMappingMistake && (
                          <button
                            type="button"
                            onClick={() => onDeleteMappingMistake(rec.id)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Log se hatao"
                            aria-label="Delete mistake"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
