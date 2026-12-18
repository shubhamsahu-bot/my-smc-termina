import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  Candle,
  ChartDrawing,
  DrawingToolType,
  MappingSkillCategory,
  MappingWeaknessRecord,
  RuleEntry,
  SimulatedTrade,
  SituationalQuestion,
  Timeframe,
  UserProgressState,
} from '../types/trading';
import type { CurriculumSnapshot } from '../data/curriculumStore';
import {
  LECTURE_HINGLISH_GUIDES,
  buildHinglishRuleExplainer,
} from '../data/hinglishRuleHelper';
import type { SmcAnalysisResult } from '../engine/smcDetector';
import {
  auditUserDrawings,
  type DrawingValidationResult,
  type MappingAuditSummary,
} from '../engine/drawingValidator';
import type { PostMortemChartOverlay } from './TradingChartCanvas';
import { TradeSimulatorDock } from './TradeSimulatorDock';
import type { HtfBiasSnapshot } from './HabitCoachPanel';
import type { MappingAttemptState } from './SpeakerPracticePanel';
import { WeakAreasPanel } from './WeakAreasPanel';
import { stripMarkdownBold, toIstShortLabel } from '../utils/istTime';

export type SidebarTab = 'RULES' | 'WEAK' | 'TRADE' | 'LEVELS';

interface TerminalSidebarProps {
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  mode: 'MODE_A_MASTERY' | 'MODE_LIVE_PRACTICE' | 'MODE_SIGNAL_PRACTICE' | 'MODE_B_REPLAY';
  studyLectureCode: string;
  curriculum: CurriculumSnapshot;
  activeQuestion: SituationalQuestion | null;
  progress: UserProgressState;
  drawingCoachFeedback: DrawingValidationResult | null;
  attemptState?: MappingAttemptState | null;
  onDismissFeedback: () => void;
  onShowSuggestedSpot: () => void;
  onSelectSuggestedTool: (tool: DrawingToolType) => void;
  onStartWeakAreaDrill?: (category: MappingSkillCategory) => void;
  onJumpToMappingMistake?: (record: MappingWeaknessRecord) => void;
  onToggleMistakeResolved?: (id: string) => void;
  onDeleteMappingMistake?: (id: string) => void;
  onClearMappingMistakes?: () => void;
  drawings: ChartDrawing[];
  onRemoveDrawing: (id: string) => void;
  onClearDrawings: () => void;
  smc: SmcAnalysisResult;
  currentBar: Candle | null;
  timeframe: Timeframe;
  htfBias: HtfBiasSnapshot;
  hideSignalSpoiler: boolean;
  // Trade Dock props
  activeTrades: SimulatedTrade[];
  visibleCandles: Candle[];
  l12ToolActive: boolean;
  activeLectureOrder: number;
  postMortemSeed: {
    direction: 'LONG' | 'SHORT';
    entryPrice: number;
    slPrice?: number;
    tpPrice?: number;
    seq: number;
  } | null;
  onAuditOverlayChange: (overlay: PostMortemChartOverlay | null) => void;
  onExecuteTrade: (tr: SimulatedTrade) => void;
  onPartialClose: (tradeId: string, fractionToClose: number, label: string) => void;
  onMoveSlBreakeven: (tradeId: string) => void;
  onToggleTrailingSl: (tradeId: string) => void;
  onCloseTradeMarket: (tradeId: string) => void;
  onCancelPendingOrder: (tradeId: string) => void;
  onResetTradingDay: () => void;
  onUpdateDemoBalance: (newCapital: number) => void;
  onStepTradeCandle: () => void;
  canStepTradeCandle: boolean;
}

const TOOL_DISPLAY_NAME: Record<DrawingToolType, string> = {
  NONE: 'Cursor',
  HLINE: 'H-Line',
  IDM_MARK: 'IDM',
  BOS_MARK: 'BOS',
  CHOCH_MARK: 'CHoCH',
  SWEEP_MARK: 'Sweep',
  OB_BOX: 'OB Box',
  FVG_BOX: 'FVG Box',
  FIBO_50: 'Fibo 50%',
  LONG_POS: 'Long Box',
  SHORT_POS: 'Short Box',
};

function fmtNum(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v) || v === 0) return '—';
  return v.toFixed(digits);
}

export const TerminalSidebar: React.FC<TerminalSidebarProps> = ({
  activeTab,
  onChangeTab,
  mode,
  studyLectureCode,
  curriculum,
  activeQuestion,
  progress,
  drawingCoachFeedback,
  attemptState = null,
  onDismissFeedback,
  onShowSuggestedSpot,
  onSelectSuggestedTool,
  onStartWeakAreaDrill,
  onJumpToMappingMistake,
  onToggleMistakeResolved,
  onDeleteMappingMistake,
  onClearMappingMistakes,
  drawings,
  onRemoveDrawing,
  onClearDrawings,
  smc,
  currentBar,
  timeframe,
  htfBias,
  hideSignalSpoiler,
  activeTrades,
  visibleCandles,
  l12ToolActive,
  activeLectureOrder,
  postMortemSeed,
  onAuditOverlayChange,
  onExecuteTrade,
  onPartialClose,
  onMoveSlBreakeven,
  onToggleTrailingSl,
  onCloseTradeMarket,
  onCancelPendingOrder,
  onResetTradingDay,
  onUpdateDemoBalance,
  onStepTradeCandle,
  canStepTradeCandle,
}) => {
  const [ruleSearch, setRuleSearch] = useState('');
  const [refLectureCode, setRefLectureCode] = useState<string>('L11');
  const [auditSummary, setAuditSummary] = useState<MappingAuditSummary | null>(null);

  const effectiveRuleLecture = mode === 'MODE_A_MASTERY' ? studyLectureCode : refLectureCode;

  const lectureGuide = useMemo(() => {
    if (effectiveRuleLecture === 'GRAND') return null;
    return LECTURE_HINGLISH_GUIDES.find((g) => g.code === effectiveRuleLecture) ?? null;
  }, [effectiveRuleLecture]);

  const activeQuestionRuleIds = useMemo(
    () => new Set(activeQuestion?.ruleIds ?? []),
    [activeQuestion]
  );

  const masteredRuleSet = useMemo(
    () => new Set(progress.masteredRuleIds ?? []),
    [progress.masteredRuleIds]
  );

  const lectureRules = useMemo<RuleEntry[]>(() => {
    const base =
      effectiveRuleLecture === 'GRAND'
        ? curriculum.rulesCategoryA
        : curriculum.rulesCategoryA.filter((r) => r.lecture === effectiveRuleLecture);

    const q = ruleSearch.trim().toLowerCase();
    const filtered = q
      ? base.filter(
          (r) =>
            r.section.toLowerCase().includes(q) ||
            r.summary.toLowerCase().includes(q) ||
            r.lecture.toLowerCase().includes(q)
        )
      : base;

    if (activeQuestionRuleIds.size === 0) return filtered;
    const pinned: RuleEntry[] = [];
    const rest: RuleEntry[] = [];
    for (const r of filtered) {
      if (activeQuestionRuleIds.has(r.id)) pinned.push(r);
      else rest.push(r);
    }
    return [...pinned, ...rest];
  }, [curriculum.rulesCategoryA, effectiveRuleLecture, ruleSearch, activeQuestionRuleIds]);

  const openTradesCount = activeTrades.filter((t) => t.status !== 'CLOSED').length;
  const userMarks = drawings.filter((d) => !d.isSuggestedGhost && d.tool !== 'NONE');
  const unresolvedWeakCount = (progress.mappingMistakes ?? []).filter((m) => !m.resolved).length;

  const biasTone = (b: string) =>
    b === 'BULLISH'
      ? 'text-emerald-700 font-semibold'
      : b === 'BEARISH'
        ? 'text-rose-600 font-semibold'
        : 'text-slate-600';

  const hasSuggestedBox =
    drawingCoachFeedback &&
    drawingCoachFeedback.suggestedTop !== null &&
    drawingCoachFeedback.suggestedTop !== undefined &&
    drawingCoachFeedback.suggestedBottom !== null &&
    drawingCoachFeedback.suggestedBottom !== undefined;

  const isWrongSuppressed = Boolean(
    drawingCoachFeedback &&
      !drawingCoachFeedback.accepted &&
      attemptState &&
      !attemptState.revealed &&
      attemptState.count > 0 &&
      attemptState.count < attemptState.max
  );
  const attemptsLeft = attemptState ? Math.max(0, attemptState.max - attemptState.count) : 0;

  return (
    <aside className="xl:col-span-4 xl:sticky xl:top-14 space-y-3">
      {/* Pinned Drawing Validator Feedback Card */}
      {drawingCoachFeedback && (
        <div
          className={`rounded-lg border p-3.5 text-xs shadow-xs space-y-2.5 ${
            drawingCoachFeedback.accepted
              ? 'border-emerald-300 bg-emerald-50/90 text-emerald-950'
              : 'border-rose-300 bg-rose-50/90 text-rose-950'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold min-w-0">
              {drawingCoachFeedback.accepted ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span className="text-emerald-900">Sahi Mapping</span>
                </>
              ) : isWrongSuppressed && attemptState ? (
                <>
                  <XCircle className="h-4 w-4 text-rose-700 shrink-0" />
                  <span className="text-rose-900">
                    WRONG · Attempt {attemptState.count}/{attemptState.max} ({attemptsLeft} bache)
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-700 shrink-0" />
                  <span className="text-rose-900">
                    {attemptState && attemptState.count >= attemptState.max
                      ? `5/5 Miss · Sahi Jagah Revealed`
                      : 'Galat Jagah ya Tool'}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onDismissFeedback}
              className="rounded p-0.5 text-slate-500 hover:bg-white/70 hover:text-slate-900 shrink-0"
              aria-label="Feedback band karo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {drawingCoachFeedback.ruleName && (
            <div className="text-[11px] font-medium text-slate-700 leading-snug">
              Rule: <span className="text-slate-900 font-semibold">{drawingCoachFeedback.ruleName}</span>
            </div>
          )}

          {isWrongSuppressed && attemptState && (
            <div className="flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: attemptState.max }, (_, i) => (
                <span
                  key={i}
                  className={`h-2 w-2 rounded-full border ${
                    i < attemptState.count
                      ? 'border-rose-600 bg-[#F23645]'
                      : 'border-rose-300 bg-white'
                  }`}
                />
              ))}
            </div>
          )}

          <p className="leading-relaxed">
            {stripMarkdownBold(
              isWrongSuppressed && drawingCoachFeedback.hintHinglish
                ? drawingCoachFeedback.hintHinglish
                : drawingCoachFeedback.messageHinglish
            )}
          </p>

          {!drawingCoachFeedback.accepted &&
            !isWrongSuppressed &&
            (drawingCoachFeedback.suggestedPrice !== null || hasSuggestedBox) && (
              <div className="rounded border border-emerald-200 bg-white/90 px-2.5 py-1.5 font-mono tabular-nums text-[11px] text-slate-800 space-y-0.5">
                <div>
                  <span className="font-sans font-semibold text-emerald-800 mr-1">
                    Sahi Jagah:
                  </span>
                  {hasSuggestedBox
                    ? `${drawingCoachFeedback.suggestedBottom!.toFixed(2)} – ${drawingCoachFeedback.suggestedTop!.toFixed(2)}`
                    : drawingCoachFeedback.suggestedPrice!.toFixed(2)}
                  {drawingCoachFeedback.suggestedLabel
                    ? ` (${drawingCoachFeedback.suggestedLabel})`
                    : ''}
                </div>
                {attemptState && (attemptState.revealed || attemptState.count >= attemptState.max) && (
                  <div className="font-sans text-[10px] text-slate-600">
                    Weak Area log me note ho gaya — Weak tab me jaakar sirf iski practice kar sakte ho.
                  </div>
                )}
              </div>
            )}

          {!drawingCoachFeedback.accepted && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {(drawingCoachFeedback.suggestedPrice !== null || hasSuggestedBox) && (
                <button
                  type="button"
                  onClick={onShowSuggestedSpot}
                  className={`rounded-md px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    isWrongSuppressed
                      ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {isWrongSuppressed ? 'Sahi Jagah Dikhao (Skip)' : 'Chart Par Highlight Karo'}
                </button>
              )}
              {drawingCoachFeedback.actualCorrectTool && (
                <button
                  type="button"
                  onClick={() => onSelectSuggestedTool(drawingCoachFeedback.actualCorrectTool!)}
                  className="rounded-md border border-blue-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-blue-800 hover:bg-blue-50 transition-colors whitespace-nowrap"
                >
                  {TOOL_DISPLAY_NAME[drawingCoachFeedback.actualCorrectTool]} Chuno
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Clean 4-Tab Sidebar Switcher */}
      <div className="rounded-lg border border-slate-200 bg-white p-1 grid grid-cols-4 gap-1 text-[11px] shadow-xs">
        <button
          type="button"
          onClick={() => onChangeTab('RULES')}
          className={`rounded-md px-1.5 py-1.5 font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'RULES'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Rules
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('WEAK')}
          className={`rounded-md px-1.5 py-1.5 font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'WEAK'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Weak{unresolvedWeakCount > 0 ? ` (${unresolvedWeakCount})` : ''}
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('TRADE')}
          className={`rounded-md px-1.5 py-1.5 font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'TRADE'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Trade{openTradesCount > 0 ? ` (${openTradesCount})` : ''}
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('LEVELS')}
          className={`rounded-md px-1.5 py-1.5 font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'LEVELS'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          Levels{userMarks.length > 0 ? ` (${userMarks.length})` : ''}
        </button>
      </div>

      {/* TAB 1: RULES & GUIDE */}
      {activeTab === 'RULES' && (
        <div className="space-y-3">
          {/* 3 Structure Confirmation Rules (Always crisp & clear in sidebar, never cluttering chart) */}
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs shadow-xs space-y-2">
            <div className="font-semibold text-slate-900">
              Structure Confirmation — 3 Pakke Rules
            </div>
            <div className="space-y-1.5 text-[11px] leading-relaxed text-slate-700">
              <div className="flex items-start gap-2">
                <span className="font-mono font-semibold text-amber-700 shrink-0 w-14">HH / LL</span>
                <span>
                  Tab confirm hota hai jab price <strong className="text-slate-900">IDM</strong> (nearest left valid pullback) le leta hai.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-mono font-semibold text-blue-700 shrink-0 w-14">HL / LH</span>
                <span>
                  Tab confirm hota hai jab price <strong className="text-slate-900">BOS (Body Close)</strong> karta hai.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-mono font-semibold text-violet-700 shrink-0 w-14">CHoCH</span>
                <span>
                  Jab <strong className="text-slate-900">HL</strong> (uptrend) ya{' '}
                  <strong className="text-slate-900">LH</strong> (downtrend){' '}
                  <strong className="text-slate-900">Body Close</strong> se tuta (sirf wick bahar jana Sweep hai, CHoCH nahi).
                </span>
              </div>
            </div>
          </div>

          {/* Live Market Snapshot inside sidebar during Practice/Replay (never cluttering chart top/bottom) */}
          {mode !== 'MODE_A_MASTERY' && !hideSignalSpoiler && currentBar && (
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">Abhi Kya Chal Raha Hai</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500">
                  {toIstShortLabel(currentBar.time)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono tabular-nums">
                <div className="text-slate-600">
                  Chart Bias: <span className={biasTone(smc.bias)}>{smc.bias}</span>
                </div>
                <div className="text-slate-600">
                  Health: <span className="text-slate-900 font-medium">{smc.biasHealth}</span>
                </div>
                <div className="text-slate-600">
                  D1: <span className={biasTone(htfBias.d1Bias)}>{htfBias.d1HasData ? htfBias.d1Bias : 'No CSV'}</span>
                </div>
                <div className="text-slate-600">
                  H4: <span className={biasTone(htfBias.h4Bias)}>{htfBias.h4HasData ? htfBias.h4Bias : 'No CSV'}</span>
                </div>
              </div>
              <div className="border-t border-slate-100 pt-2 text-[11px] text-slate-700 leading-relaxed space-y-1">
                <div>
                  <strong className="text-slate-900">Next Step:</strong>{' '}
                  {stripMarkdownBold(smc.speakerActionPlan.nextActionHinglish)}
                </div>
                {smc.priorDaySignal !== 'NEUTRAL' && (
                  <div className="text-slate-600">
                    <strong className="text-slate-800">Prior Day:</strong>{' '}
                    {stripMarkdownBold(smc.priorDaySignalHinglish)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Full Lecture Study Notes & Complete Category A Rules (Full Rule Names!) */}
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 min-w-0">
                  <BookOpen className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  <span className="truncate">
                    {mode === 'MODE_A_MASTERY'
                      ? effectiveRuleLecture === 'GRAND'
                        ? 'Sabhi 12 Lectures Ke Rules'
                        : `${effectiveRuleLecture} Study Notes & Rules`
                      : 'Rule Reference Guide'}
                  </span>
                </div>
                {mode !== 'MODE_A_MASTERY' && (
                  <select
                    value={refLectureCode}
                    onChange={(e) => setRefLectureCode(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    {LECTURE_HINGLISH_GUIDES.map((g) => (
                      <option key={g.code} value={g.code}>
                        {g.code}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {lectureGuide && (
                <div className="space-y-1 text-[11px] leading-relaxed">
                  <div className="font-semibold text-slate-900">{lectureGuide.titleHinglish}</div>
                  <p className="text-slate-600">{lectureGuide.coreMantra}</p>
                </div>
              )}

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={ruleSearch}
                  onChange={(e) => setRuleSearch(e.target.value)}
                  placeholder="Rule name search karo..."
                  className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100">
              {lectureRules.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 text-center">
                  Is search ke liye koi rule nahi mila.
                </div>
              ) : (
                lectureRules.map((rule) => {
                  const isActiveQRule = activeQuestionRuleIds.has(rule.id);
                  const isMastered = masteredRuleSet.has(rule.id);
                  const hinglish = stripMarkdownBold(buildHinglishRuleExplainer(rule));
                  return (
                    <div
                      key={rule.id}
                      className={`px-3.5 py-2.5 text-xs space-y-1 ${
                        isActiveQRule ? 'bg-blue-50/70' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-slate-900 leading-snug">
                          {rule.section}
                        </div>
                        {isMastered && (
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5"
                            aria-label="Yaad hua"
                          />
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-700">{hinglish}</p>
                      <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                        <span>{rule.lecture}</span>
                        {isActiveQRule && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans font-semibold text-blue-700">
                              Active Sawal Ka Rule
                            </span>
                          </>
                        )}
                        {rule.audioTimestamp && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Audio {rule.audioTimestamp}</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1B: WEAK AREAS */}
      {activeTab === 'WEAK' && (
        <WeakAreasPanel
          mappingStats={progress.mappingStats}
          mappingMistakes={progress.mappingMistakes}
          compact
          onStartWeakAreaDrill={(cat) => onStartWeakAreaDrill?.(cat)}
          onJumpToMappingMistake={(rec) => onJumpToMappingMistake?.(rec)}
          onToggleMistakeResolved={onToggleMistakeResolved}
          onDeleteMappingMistake={onDeleteMappingMistake}
          onClearAllMistakes={onClearMappingMistakes}
        />
      )}

      {/* TAB 2: TRADE DOCK */}
      {activeTab === 'TRADE' && (
        <TradeSimulatorDock
          currentPrice={currentBar?.close ?? 0}
          currentTime={currentBar?.time ?? 0}
          timeframe={timeframe}
          accountBalance={progress.accountBalance}
          propFirmAccountSize={progress.propFirmAccountSize}
          l12ToolActive={l12ToolActive}
          activeLectureOrder={activeLectureOrder}
          modeLabel={
            mode === 'MODE_LIVE_PRACTICE'
              ? 'GUIDED PRACTICE'
              : mode === 'MODE_SIGNAL_PRACTICE'
                ? 'SIGNAL DRILL'
                : mode === 'MODE_B_REPLAY'
                  ? 'BACKTEST'
                  : studyLectureCode
          }
          discipline={progress.discipline}
          activeTrades={activeTrades}
          candles={visibleCandles}
          smc={smc}
          htfBias={htfBias}
          postMortemSeed={postMortemSeed}
          onAuditOverlayChange={onAuditOverlayChange}
          onExecuteTrade={onExecuteTrade}
          onPartialClose={onPartialClose}
          onMoveSlBreakeven={onMoveSlBreakeven}
          onToggleTrailingSl={onToggleTrailingSl}
          onCloseTradeMarket={onCloseTradeMarket}
          onCancelPendingOrder={onCancelPendingOrder}
          onResetTradingDay={onResetTradingDay}
          onUpdateDemoBalance={onUpdateDemoBalance}
          onStepTradeCandle={onStepTradeCandle}
          canStepTradeCandle={canStepTradeCandle}
        />
      )}

      {/* TAB 3: LEVELS & MY MARKS (IST) */}
      {activeTab === 'LEVELS' && (
        <div className="space-y-3">
          {/* Zero-Lookahead Key Levels */}
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">Key Levels & IST Time</span>
              <span className="font-mono text-[11px] text-slate-500">{timeframe}</span>
            </div>

            <div className="rounded border border-slate-100 bg-slate-50 px-2.5 py-2 space-y-1 text-[11px] font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">IST Time</span>
                <span className="text-slate-900 font-semibold">
                  {currentBar ? toIstShortLabel(currentBar.time) : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">NY Killzone</span>
                <span className={smc.inKillzone ? 'text-emerald-700 font-semibold' : 'text-slate-700'}>
                  {smc.session.replace(/_/g, ' ')} ({smc.nyTimeLabel})
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 font-mono tabular-nums text-[11px] text-slate-700">
              <div>
                D1: <span className={biasTone(htfBias.d1Bias)}>{htfBias.d1HasData ? htfBias.d1Bias : '—'}</span>
              </div>
              <div>
                H4: <span className={biasTone(htfBias.h4Bias)}>{htfBias.h4HasData ? htfBias.h4Bias : '—'}</span>
              </div>
              <div>
                H1: <span className={biasTone(htfBias.h1Bias)}>{htfBias.h1HasData ? htfBias.h1Bias : '—'}</span>
              </div>
              <div>
                M15: <span className={biasTone(htfBias.m15Bias)}>{htfBias.m15Bias}</span>
              </div>
              <div>Eq 50%: {fmtNum(smc.equilibrium50)}</div>
              <div>Zone: {smc.priceZone}</div>
              <div>Day Open: {fmtNum(smc.dayOpenPrice)}</div>
              <div>IDM: {fmtNum(smc.nearestIdmPrice)}</div>
              <div>PDH: {fmtNum(smc.pdh)}</div>
              <div>PDL: {fmtNum(smc.pdl)}</div>
              <div>Asia H: {fmtNum(smc.asiaHigh)}</div>
              <div>Asia L: {fmtNum(smc.asiaLow)}</div>
              <div>OTE 0.618: {fmtNum(smc.ote62)}</div>
              <div>OTE 0.705: {fmtNum(smc.ote705)}</div>
              <div>OTE 0.79: {fmtNum(smc.ote79)}</div>
              <div>
                ITH/L: {fmtNum(smc.ithPrice, 1)} / {fmtNum(smc.itlPrice, 1)}
              </div>
            </div>
          </div>

          {/* User Drawings & Audit */}
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                Mere Chart Marks ({userMarks.length})
              </span>
              {drawings.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClearDrawings();
                    setAuditSummary(null);
                  }}
                  className="text-[11px] font-medium text-rose-600 hover:text-rose-700 whitespace-nowrap"
                >
                  Sab Hatao
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (!currentBar) return;
                setAuditSummary(auditUserDrawings(drawings, smc, currentBar.close));
              }}
              disabled={!currentBar || userMarks.length === 0}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              Meri Mapping Check Karo
            </button>

            {auditSummary && (
              <div
                className={`rounded border px-2.5 py-2 text-[11px] leading-relaxed ${
                  auditSummary.invalid === 0 && auditSummary.total > 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                {auditSummary.summaryHinglish}
              </div>
            )}

            {drawings.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                Abhi chart par koi drawing nahi hai. Chart ke upar se H-Line, IDM, BOS, CHoCH, OB Box ya FVG Box chuno.
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                {drawings.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`font-semibold truncate ${
                            d.isSuggestedGhost
                              ? 'text-emerald-700'
                              : d.isValid === false
                                ? 'text-rose-700'
                                : 'text-slate-900'
                          }`}
                        >
                          {d.label}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-[10px] text-slate-500">
                        {TOOL_DISPLAY_NAME[d.tool]}
                        {' · '}
                        {(d.tool === 'OB_BOX' || d.tool === 'FVG_BOX') && d.price2 !== undefined
                          ? `${Math.min(d.price, d.price2).toFixed(2)} – ${Math.max(d.price, d.price2).toFixed(2)}`
                          : d.price.toFixed(2)}
                        {d.isSuggestedGhost ? ' · Sahi Hint' : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveDrawing(d.id)}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                      aria-label="Mark hatao"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Compact Keyboard Shortcuts */}
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-[11px] text-slate-600 leading-relaxed shadow-xs">
            <div className="font-semibold text-slate-900 text-xs mb-1.5">Keyboard Shortcuts</div>
            <strong className="text-slate-900">← / →</strong> Prev / Next Candle ·{' '}
            <strong className="text-slate-900">Space</strong> Next (+1) ·{' '}
            <strong className="text-slate-900">P</strong> Play/Pause ·{' '}
            <strong className="text-slate-900">I</strong> IDM ·{' '}
            <strong className="text-slate-900">B</strong> BOS ·{' '}
            <strong className="text-slate-900">C</strong> CHoCH ·{' '}
            <strong className="text-slate-900">S</strong> Sweep ·{' '}
            <strong className="text-slate-900">O</strong> OB Box ·{' '}
            <strong className="text-slate-900">F</strong> FVG Box ·{' '}
            <strong className="text-slate-900">L</strong> Long ·{' '}
            <strong className="text-slate-900">K</strong> Short ·{' '}
            <strong className="text-slate-900">Esc</strong> Cancel Box
          </div>
        </div>
      )}
    </aside>
  );
};
