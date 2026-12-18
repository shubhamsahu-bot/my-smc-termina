import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Mic,
  SkipForward,
  Target,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import type {
  DrawingToolType,
  MappingDirection,
  MappingSkillCategory,
  Timeframe,
} from '../types/trading';
import type { SmcAnalysisResult } from '../engine/smcDetector';
import type { HtfBiasSnapshot, UserBiasCall } from './HabitCoachPanel';
import {
  SPEAKER_EVENT_CATEGORIES,
  type SpeakerPromptEvent,
} from '../engine/speakerEventDetector';
import { MAPPING_SKILL_META } from '../engine/drawingValidator';
import { toIstTimeStr } from '../utils/istTime';

export interface SpeakerEventLogEntry {
  id: string;
  candleTime: number;
  category: MappingSkillCategory;
  status: 'PASS' | 'REVEALED' | 'SKIPPED';
  attemptsUsed: number;
  label: string;
}

export interface MappingAttemptState {
  key: string;
  count: number;
  max: number;
  revealed: boolean;
}

interface SpeakerPracticePanelProps {
  smc: SmcAnalysisResult;
  htfBias: HtfBiasSnapshot;
  currentTimeframe: Timeframe;
  activeEvent: SpeakerPromptEvent | null;
  queuedCount: number;
  attemptState: MappingAttemptState | null;
  lastHintHinglish: string | null;
  enabledCategories: Set<MappingSkillCategory>;
  focusCategory: MappingSkillCategory | null;
  eventLog: SpeakerEventLogEntry[];
  onToggleCategory: (cat: MappingSkillCategory) => void;
  onClearFocusCategory: () => void;
  onArmEventTool: (tool: DrawingToolType, dir?: MappingDirection) => void;
  onRevealEarly: () => void;
  onSkipOrContinue: () => void;
  onBiasChecked?: (matched: boolean, userBias: UserBiasCall, expectedBias: UserBiasCall) => void;
  onClearLog: () => void;
}

export const SpeakerPracticePanel: React.FC<SpeakerPracticePanelProps> = ({
  smc,
  htfBias,
  currentTimeframe,
  activeEvent,
  queuedCount,
  attemptState,
  lastHintHinglish,
  enabledCategories,
  focusCategory,
  eventLog,
  onToggleCategory,
  onClearFocusCategory,
  onArmEventTool,
  onRevealEarly,
  onSkipOrContinue,
  onBiasChecked,
  onClearLog,
}) => {
  const [userBias, setUserBias] = useState<UserBiasCall | null>(null);
  const [biasCollapsed, setBiasCollapsed] = useState<boolean>(false);
  const [showFilters, setShowFilters] = useState<boolean>(false);

  const expectedBias: UserBiasCall = useMemo(() => {
    const pick =
      htfBias.d1HasData && htfBias.d1Bias !== 'NEUTRAL'
        ? htfBias.d1Bias
        : htfBias.h4HasData && htfBias.h4Bias !== 'NEUTRAL'
          ? htfBias.h4Bias
          : htfBias.h1HasData && htfBias.h1Bias !== 'NEUTRAL'
            ? htfBias.h1Bias
            : smc.bias;
    if (pick === 'BULLISH' || pick === 'BEARISH') return pick;
    return 'NEUTRAL';
  }, [htfBias, smc.bias]);

  const biasMatched = userBias !== null && userBias === expectedBias;

  const handlePickBias = (call: UserBiasCall) => {
    const alreadySame = userBias === call;
    setUserBias(call);
    if (!alreadySame) {
      onBiasChecked?.(call === expectedBias, call, expectedBias);
    }
  };

  const attemptsUsed = attemptState && activeEvent && attemptState.key === activeEvent.id ? attemptState.count : 0;
  const maxAttempts = attemptState?.max ?? 5;
  const isRevealed = Boolean(attemptState && activeEvent && attemptState.key === activeEvent.id && attemptState.revealed);
  const remaining = Math.max(0, maxAttempts - attemptsUsed);

  const passedCount = eventLog.filter((e) => e.status === 'PASS').length;
  const missedCount = eventLog.filter((e) => e.status === 'REVEALED').length;

  return (
    <div className="space-y-3">
      {/* Main Speaker Instructor Card */}
      <div
        className={`rounded-lg border overflow-hidden shadow-xs transition-colors ${
          activeEvent
            ? isRevealed
              ? 'border-amber-300 bg-white'
              : 'border-blue-400 bg-white'
            : 'border-slate-200 bg-white'
        }`}
      >
        {/* Header Bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs ${
            activeEvent
              ? isRevealed
                ? 'border-amber-200 bg-amber-50/90'
                : 'border-blue-200 bg-blue-50/90'
              : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Mic
              className={`h-4 w-4 shrink-0 ${
                activeEvent ? (isRevealed ? 'text-amber-700' : 'text-blue-700') : 'text-emerald-600'
              }`}
            />
            <span className="font-bold text-slate-900 whitespace-nowrap">
              Speaker Guided Practice
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-600 whitespace-nowrap">
              {passedCount} Sahi · {missedCount} Miss
            </span>
            {queuedCount > 1 && (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="font-semibold text-blue-800 whitespace-nowrap">
                  +{queuedCount - 1} more is candle par
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {focusCategory && (
              <button
                type="button"
                onClick={onClearFocusCategory}
                className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 whitespace-nowrap"
              >
                <Target className="h-3 w-3" />
                Focus: {MAPPING_SKILL_META[focusCategory].shortLabel} (Show All)
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <span>Events ({enabledCategories.size}/{SPEAKER_EVENT_CATEGORIES.length})</span>
              {showFilters ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
        </div>

        {/* Collapsible Event-Type Filter Strip */}
        {showFilters && (
          <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <span>Chart play hote waqt Speaker kin-kin events par ruk kar puchhe?</span>
              {focusCategory && (
                <button
                  type="button"
                  onClick={onClearFocusCategory}
                  className="font-semibold text-blue-700 hover:text-blue-900"
                >
                  Sab Events ON Karo
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {SPEAKER_EVENT_CATEGORIES.map((cat) => {
                const on = enabledCategories.has(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onToggleCategory(cat)}
                    className={`rounded border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      on
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {MAPPING_SKILL_META[cat].shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Pause Challenge vs Running State */}
        <div className="p-4 space-y-3">
          {activeEvent ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="text-[11px] font-semibold text-blue-700">
                    {activeEvent.ruleName}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {activeEvent.headline}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {activeEvent.questionHinglish}
                  </p>
                </div>

                {/* 5-Attempt Meter */}
                <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-right shrink-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Attempts
                  </div>
                  <div className="mt-1 flex items-center justify-end gap-1" aria-label={`Attempt ${attemptsUsed} of ${maxAttempts}`}>
                    {Array.from({ length: maxAttempts }, (_, i) => {
                      const used = i < attemptsUsed;
                      return (
                        <span
                          key={i}
                          className={`h-2.5 w-2.5 rounded-full border ${
                            used
                              ? 'border-rose-600 bg-[#F23645]'
                              : 'border-slate-300 bg-white'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-[11px] font-semibold text-slate-700">
                    {isRevealed
                      ? `${attemptsUsed}/${maxAttempts} · Revealed`
                      : `${remaining} mauke bache`}
                  </div>
                </div>
              </div>

              {/* Attempts 1–4 Non-Spoiler Rule Hint */}
              {!isRevealed && attemptsUsed > 0 && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-950 space-y-1">
                  <div className="font-semibold text-rose-800">
                    WRONG — Attempt {attemptsUsed}/{maxAttempts} ({remaining} {remaining === 1 ? 'mauka bacha' : 'mauke bache'})
                  </div>
                  <p className="leading-relaxed text-slate-800">
                    <strong className="text-slate-900">Hint:</strong>{' '}
                    {lastHintHinglish ?? activeEvent.ruleHintHinglish}
                  </p>
                </div>
              )}

              {/* 5/5 Miss or Early Reveal Answer Banner */}
              {isRevealed && (
                <div className="rounded-md border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950 space-y-1">
                  <div className="font-semibold text-emerald-800">
                    Sahi Jagah Chart Par Green Me Dikha Di Gayi Hai · Weak Area Me Note Hua
                  </div>
                  <p className="leading-relaxed font-medium text-slate-900">
                    {activeEvent.revealDetailHinglish}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  {!isRevealed && (
                    <>
                      <button
                        type="button"
                        onClick={() => onArmEventTool(activeEvent.tool, activeEvent.direction ?? 'AUTO')}
                        className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                      >
                        Tool Chuno ({MAPPING_SKILL_META[activeEvent.category].shortLabel})
                      </button>
                      <button
                        type="button"
                        onClick={onRevealEarly}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
                      >
                        Abhi Sahi Jagah Dikhao
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onSkipOrContinue}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isRevealed
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  {isRevealed ? 'Samajh Gaya · Aage Badho' : 'Skip / Aage Badho'}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                <strong className="text-slate-900">Play [P]</strong> ya{' '}
                <strong className="text-slate-900">Next [→]</strong> dabao — jaise hi chart par koi naya{' '}
                <strong className="text-slate-900">
                  {focusCategory
                    ? MAPPING_SKILL_META[focusCategory].label
                    : 'IDM, Sweep, BOS, CHoCH (Body Close), Bull/Bear OB ya FVG'}
                </strong>{' '}
                banega, replay apne aap ruk kar aapse mark karwayega. Har sawal me{' '}
                <strong className="text-slate-900">5 mauke</strong> milenge; 5 baar galat hone par sahi jagah green me dikh kar{' '}
                <strong className="text-slate-900">Weak Area</strong> me note ho jayegi.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Step 1: Compact Collapsible Daily Bias Check (Lecture 11) */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs text-xs">
        <button
          type="button"
          onClick={() => setBiasCollapsed((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-4 py-2 bg-slate-50 hover:bg-slate-100/80 transition-colors text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-slate-900">
              Step 1 · Daily / HTF Bias (Lecture 11)
            </span>
            {userBias !== null && (
              <span
                className={`font-semibold ${biasMatched ? 'text-emerald-700' : 'text-rose-700'}`}
              >
                · {userBias} {biasMatched ? '✓' : '✕'}
              </span>
            )}
          </div>
          {biasCollapsed ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          )}
        </button>

        {!biasCollapsed && (
          <div className="px-4 py-3 space-y-2.5 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handlePickBias('BULLISH')}
                className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  userBias === 'BULLISH'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50'
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                BULLISH (BUY)
              </button>
              <button
                type="button"
                onClick={() => handlePickBias('BEARISH')}
                className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  userBias === 'BEARISH'
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-rose-300 bg-white text-rose-800 hover:bg-rose-50'
                }`}
              >
                <TrendingDown className="h-3.5 w-3.5" />
                BEARISH (SELL)
              </button>
              <button
                type="button"
                onClick={() => handlePickBias('NEUTRAL')}
                className={`rounded-md border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  userBias === 'NEUTRAL'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                NEUTRAL / WAIT
              </button>
              <span className="ml-auto font-mono tabular-nums text-[11px] text-slate-500">
                D1: {htfBias.d1HasData ? 'Ready' : '—'} · H4: {htfBias.h4HasData ? 'Ready' : '—'} · {currentTimeframe}
              </span>
            </div>
            {userBias !== null && (
              <div
                className={`rounded border px-3 py-1.5 text-[11px] leading-relaxed ${
                  biasMatched
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {biasMatched
                  ? `Sahi Daily Bias (${expectedBias})! ${expectedBias === 'BULLISH' ? 'Sirf Discount me BUY aur Bullish PoI dekho.' : expectedBias === 'BEARISH' ? 'Sirf Premium me SELL aur Bearish PoI dekho.' : 'Clear Body Close CHoCH ka wait karo.'}`
                  : `Bias ${expectedBias} hai (D1: ${htfBias.d1HasData ? htfBias.d1Bias : '—'}, H4: ${htfBias.h4HasData ? htfBias.h4Bias : '—'}, H1: ${htfBias.h1HasData ? htfBias.h1Bias : '—'}, ${currentTimeframe}: ${smc.bias}).`}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Today's Mapped Events Log */}
      {eventLog.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs text-xs">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2">
            <span className="font-semibold text-slate-900">
              Aaj Ke Mapped Events ({eventLog.length})
            </span>
            <button
              type="button"
              onClick={onClearLog}
              className="text-[11px] text-slate-500 hover:text-rose-600"
            >
              Clear
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-100">
            {eventLog.map((item) => (
              <div
                key={`${item.id}_${item.candleTime}`}
                className="flex items-center justify-between gap-2 px-4 py-1.5 text-[11px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {item.status === 'PASS' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : item.status === 'REVEALED' ? (
                    <XCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                  ) : (
                    <SkipForward className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  )}
                  <span className="font-semibold text-slate-900 whitespace-nowrap">
                    {MAPPING_SKILL_META[item.category].shortLabel}
                  </span>
                  <span className="text-slate-600 truncate">{item.label}</span>
                </div>
                <span className="font-mono tabular-nums text-[10px] text-slate-500 whitespace-nowrap shrink-0">
                  {toIstTimeStr(item.candleTime)} IST ·{' '}
                  {item.status === 'PASS'
                    ? `${item.attemptsUsed}/5`
                    : item.status === 'REVEALED'
                      ? '5/5 Missed'
                      : 'Skipped'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
