import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FastForward,
  FileSpreadsheet,
  ListChecks,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';

import {
  ALL_TIMEFRAMES,
  type Candle,
  type ChartDrawing,
  type CustomLectureModule,
  type DrawingToolType,
  type MappingDirection,
  type MappingSkillCategory,
  type MappingSkillStat,
  type MappingWeaknessRecord,
  type MistakeLogRecord,
  type SimulatedTrade,
  type SituationalOption,
  type SituationalQuestion,
  type Timeframe,
  type TimeframeStats,
  type TopicEntry,
  type UserProgressState,
} from './types/trading';
import {
  GRAND_SYNTHESIS_TOPIC,
  buildCurriculumSnapshot,
  getLectureNumericOrder,
} from './data/curriculumStore';
import { LECTURE_HINGLISH_GUIDES } from './data/hinglishRuleHelper';
import {
  clearAllSampleCandles,
  clearSampleCandlesForTimeframe,
  clearSignalHistory,
  createDefaultProgress,
  deleteJournalEntry,
  deleteSignalHistoryRecord,
  getAllTimeframeStats,
  getCandlesForTimeframe,
  importJournalEntries,
  loadCustomLectures,
  loadJournalEntries,
  loadMistakes,
  loadSignalHistory,
  loadTrades,
  loadUserProgress,
  replaceAllMistakes,
  replaceAllTrades,
  saveCustomLecture,
  saveJournalEntry,
  saveMistake,
  saveTrade,
  saveUserProgress,
  upsertCandlesIncremental,
  upsertSignalHistoryRecord,
  type JournalEntryRecord,
  type SignalHistoryRecord,
  type SignalOutcomeStatus,
} from './services/idbStorage';
import { parseMt5CsvText } from './services/mt5CsvParser';
import {
  buildEffectiveTimeframes,
  computeSmartDefaultRange,
} from './services/candleResampler';
import { generateSampleXauusdDataset } from './services/seedXauusdData';
import {
  createProgressBackupPayload,
  downloadProgressBackupJson,
  validateProgressBackupJson,
} from './services/backupService';
import { analyzeSmcSlice, classifyUtcSession } from './engine/smcDetector';
import {
  MAPPING_SKILL_META,
  auditUserDrawings,
  buildRecommendedPositionLevels,
  validateUserChartDrawing,
  type DrawingValidationResult,
  type ExpectedMappingTarget,
} from './engine/drawingValidator';
import {
  DEFAULT_SPEAKER_CATEGORIES,
  SPEAKER_EVENT_CATEGORIES,
  detectNewSpeakerEvents,
  seedInitialSeenEventIds,
  type SpeakerPromptEvent,
} from './engine/speakerEventDetector';
import {
  buildCuratedDeckQuestion,
  buildLectureQuestionDeck,
  detectReplayPauseEvent,
  generateSituationalQuestion,
} from './engine/scenarioGenerator';
import { evaluateTradesOnBar } from './engine/tradeEvaluator';
import {
  CSV_TIMEZONE_PRESETS,
  istDateTimeToUtcSec,
  stripMarkdownBold,
  toIstCompactDate,
  toIstDateStr,
  toIstShortLabel,
  toIstTimeStr,
} from './utils/istTime';

import {
  TradingChartCanvas,
  type PostMortemChartOverlay,
} from './components/TradingChartCanvas';
import { L12PrimeToolPanel } from './components/L12PrimeToolPanel';
import { QuestionDrillPanel } from './components/QuestionDrillPanel';
import { HabitCoachPanel, type HtfBiasSnapshot } from './components/HabitCoachPanel';
import {
  SpeakerPracticePanel,
  type MappingAttemptState,
  type SpeakerEventLogEntry,
} from './components/SpeakerPracticePanel';
import {
  SignalPracticePanel,
  evaluateSpeakerSignalTruth,
  type SignalCall,
  type SignalOutcomeSummary,
} from './components/SignalPracticePanel';
import { TerminalSidebar, type SidebarTab } from './components/TerminalSidebar';
import { CurriculumMapView } from './components/CurriculumMapView';
import { ConceptVaultView } from './components/ConceptVaultView';
import { MistakeLoopHeatmapView } from './components/MistakeLoopHeatmapView';
import { DataSyncHubView } from './components/DataSyncHubView';
import { LiveMonitorView } from './components/LiveMonitorView';
import { TradingJournalView } from './components/TradingJournalView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import {
  decodeShareableLiveConfigFromUrl,
  fetchLiveCandlesOnce,
  filterCurrentIstDateCandles,
  loadLiveFeedConfig,
  mergeLiveCandlesWithOffline,
  normalizeLiveSymbol,
  validateLiveFeedConfig,
  type LiveFeedConfig,
  type LiveTimeframe,
} from './services/liveSheetService';

type NavView = 'TERMINAL' | 'LIVE' | 'JOURNAL' | 'CURRICULUM' | 'VAULT' | 'MISTAKES' | 'DATA_SYNC';
type TrainingMode =
  | 'MODE_A_MASTERY'
  | 'MODE_LIVE_PRACTICE'
  | 'MODE_B_REPLAY'
  | 'MODE_SIGNAL_PRACTICE';
type ReplaySpeed = 0.5 | 1 | 2 | 4;

const EMPTY_CANDLES: Record<Timeframe, Candle[]> = {
  D1: [],
  H4: [],
  H1: [],
  M15: [],
  M5: [],
  M1: [],
};

const TF_PICK_PRIORITY: Timeframe[] = ['M15', 'M5', 'H1', 'M1', 'H4', 'D1'];
const MAX_MAPPING_ATTEMPTS = 5;
const MAX_MAPPING_MISTAKES = 200;
const DIRECTIONAL_TOOLS = new Set<DrawingToolType>([
  'OB_BOX',
  'FVG_BOX',
  'BOS_MARK',
  'CHOCH_MARK',
]);

const DRAWING_TOOLS: Array<{
  id: DrawingToolType;
  label: string;
  keyHint?: string;
  minLecture: number;
}> = [
  { id: 'NONE', label: 'Cursor', minLecture: 1 },
  { id: 'HLINE', label: 'H-Line', minLecture: 1 },
  { id: 'IDM_MARK', label: 'IDM', keyHint: 'I', minLecture: 3 },
  { id: 'BOS_MARK', label: 'BOS', keyHint: 'B', minLecture: 3 },
  { id: 'CHOCH_MARK', label: 'CHoCH', keyHint: 'C', minLecture: 3 },
  { id: 'SWEEP_MARK', label: 'Sweep', keyHint: 'S', minLecture: 3 },
  { id: 'OB_BOX', label: 'OB Box', keyHint: 'O', minLecture: 4 },
  { id: 'FVG_BOX', label: 'FVG Box', keyHint: 'F', minLecture: 4 },
  { id: 'FIBO_50', label: 'Fibo 50%', minLecture: 7 },
  { id: 'LONG_POS', label: 'Long Box', keyHint: 'L', minLecture: 12 },
  { id: 'SHORT_POS', label: 'Short Box', keyHint: 'K', minLecture: 12 },
];

function findLastIndexAtOrBefore(bars: Candle[], maxTime: number): number {
  let lo = 0;
  let hi = bars.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (bars[mid].time <= maxTime) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

function findFirstIndexAtOrAfter(bars: Candle[], minTime: number): number {
  let lo = 0;
  let hi = bars.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (bars[mid].time >= minTime) {
      ans = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return ans;
}

function sliceUpToTime(bars: Candle[], maxTime: number, maxLen: number): Candle[] {
  if (bars.length === 0) return [];
  const lastIdx = findLastIndexAtOrBefore(bars, maxTime);
  if (lastIdx < 0) return [];
  return bars.slice(Math.max(0, lastIdx - maxLen + 1), lastIdx + 1);
}

function findIstRangeIndices(
  bars: Candle[],
  fromDate: string,
  fromTime: string,
  toDate: string,
  toTime: string
): { start: number; end: number; empty: boolean } {
  if (bars.length === 0 || !fromDate || !toDate) {
    return { start: 0, end: 0, empty: true };
  }
  const fromSec = istDateTimeToUtcSec(fromDate, fromTime || '00:00');
  const toSecBase = istDateTimeToUtcSec(toDate, toTime || '23:59');
  if (fromSec === null || toSecBase === null) {
    return { start: 0, end: 0, empty: true };
  }
  const hasExplicitSec = (toTime || '').trim().split(':').length >= 3;
  const toSec = hasExplicitSec ? toSecBase : toSecBase + 59;

  const start = findFirstIndexAtOrAfter(bars, fromSec);
  const end = findLastIndexAtOrBefore(bars, toSec);
  if (start < 0 || end < 0 || end < start) {
    return { start: 0, end: 0, empty: true };
  }
  return { start, end, empty: false };
}

function computeDefaultRangeForTf(
  tf: Timeframe,
  bars: Candle[]
): {
  fromDate: string;
  fromTime: string;
  toDate: string;
  toTime: string;
  start: number;
  end: number;
} | null {
  if (bars.length === 0) return null;
  const smart = computeSmartDefaultRange(tf, bars);
  const idx = findIstRangeIndices(
    bars,
    smart.fromDate,
    smart.fromTime,
    smart.toDate,
    smart.toTime
  );
  if (!idx.empty) {
    return {
      fromDate: smart.fromDate,
      fromTime: smart.fromTime,
      toDate: smart.toDate,
      toTime: smart.toTime,
      start: idx.start,
      end: idx.end,
    };
  }
  const lastBar = bars[bars.length - 1];
  return {
    fromDate: toIstDateStr(bars[0].time),
    fromTime: toIstTimeStr(bars[0].time),
    toDate: toIstDateStr(lastBar.time),
    toTime: toIstTimeStr(lastBar.time),
    start: 0,
    end: bars.length - 1,
  };
}

export default function App() {
  const [initialLiveLink] = useState(() => decodeShareableLiveConfigFromUrl());
  const [nav, setNav] = useState<NavView>(() => (initialLiveLink ? 'LIVE' : 'TERMINAL'));
  const [mode, setMode] = useState<TrainingMode>('MODE_A_MASTERY');
  const [timeframe, setTimeframe] = useState<Timeframe>('M15');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('RULES');
  const [initializing, setInitializing] = useState(true);

  // Core Persistent State
  const [candlesByTf, setCandlesByTf] = useState<Record<Timeframe, Candle[]>>(EMPTY_CANDLES);
  const [tfStats, setTfStats] = useState<TimeframeStats[]>([]);
  const [derivedFromByTf, setDerivedFromByTf] = useState<Partial<Record<Timeframe, Timeframe>>>({});
  const [fitAllSeq, setFitAllSeq] = useState<number>(0);
  const [progress, setProgress] = useState<UserProgressState>(createDefaultProgress());
  const [mistakes, setMistakes] = useState<MistakeLogRecord[]>([]);
  const [trades, setTrades] = useState<SimulatedTrade[]>([]);
  const [customLectures, setCustomLectures] = useState<CustomLectureModule[]>([]);
  const [signalHistory, setSignalHistory] = useState<SignalHistoryRecord[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntryRecord[]>([]);
  const [journalSignalDraft, setJournalSignalDraft] = useState<SignalHistoryRecord | null>(null);

  // Active Google Sheet Live Feed overlay for Replay Mode (strictly RAM-only; never written to IndexedDB)
  const [activeLiveFeedConfig, setActiveLiveFeedConfig] = useState<LiveFeedConfig | null>(() => {
    const candidate = initialLiveLink?.config ?? loadLiveFeedConfig();
    return candidate && validateLiveFeedConfig(candidate) === null ? candidate : null;
  });
  const [activeLiveFeedConnected, setActiveLiveFeedConnected] = useState<boolean>(false);
  const [liveReplayCandlesByTf, setLiveReplayCandlesByTf] =
    useState<Partial<Record<LiveTimeframe, Candle[]>> | null>(null);
  const [replayLiveAutoSync, setReplayLiveAutoSync] = useState<boolean>(false);
  const [replayLiveSyncing, setReplayLiveSyncing] = useState<boolean>(false);
  const [replayLiveSyncedLabel, setReplayLiveSyncedLabel] = useState<string | null>(null);
  const replayAutoPulledRef = useRef<boolean>(false);

  const curriculum = useMemo(
    () => buildCurriculumSnapshot(customLectures),
    [customLectures]
  );

  // Finite Lecture-Exact Study & Quiz State (NO 1,000-question loop)
  const [studyLectureCode, setStudyLectureCode] = useState<string>('L01');
  const [studyTopicId, setStudyTopicId] = useState<string | null>(null);
  const [studyDeckIndex, setStudyDeckIndex] = useState<number>(0);
  const [studyDeckCompleted, setStudyDeckCompleted] = useState<boolean>(false);
  const [showStudyChart, setShowStudyChart] = useState<boolean>(false);
  const [retestQuestion, setRetestQuestion] = useState<SituationalQuestion | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [toolsUsedThisScenario, setToolsUsedThisScenario] = useState<DrawingToolType[]>([]);
  const [pinpointFeedback, setPinpointFeedback] = useState<{
    matched: boolean;
    messageHinglish: string;
  } | null>(null);
  const [mistakeHighlightTime, setMistakeHighlightTime] = useState<number | null>(null);

  // Quick Inline CSV Upload State (CSV-First Workflow)
  const [showInlineCsvBar, setShowInlineCsvBar] = useState<boolean>(false);
  const [quickCsvTf, setQuickCsvTf] = useState<'AUTO' | Timeframe>('AUTO');
  const [quickCsvOffset, setQuickCsvOffset] = useState<number>(0);
  const [csvBusy, setCsvBusy] = useState<boolean>(false);
  const quickCsvInputRef = useRef<HTMLInputElement | null>(null);

  // IST Date + Time Range & True Candle-by-Candle Replay State
  const [replayFromDate, setReplayFromDate] = useState<string>('');
  const [replayFromTime, setReplayFromTime] = useState<string>('00:00');
  const [replayToDate, setReplayToDate] = useState<string>('');
  const [replayToTime, setReplayToTime] = useState<string>('23:59');
  const [replayRangeStart, setReplayRangeStart] = useState<number>(0);
  const [replayRangeEnd, setReplayRangeEnd] = useState<number>(0);
  const [replayIndex, setReplayIndex] = useState<number>(0);
  const [rangeEmpty, setRangeEmpty] = useState<boolean>(false);
  const [showPriorContext, setShowPriorContext] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [replaySpeed, setReplaySpeed] = useState<ReplaySpeed>(1);
  const [fastForwardOffSession, setFastForwardOffSession] = useState<boolean>(false);
  const [autoPauseQuiz, setAutoPauseQuiz] = useState<boolean>(false);
  const [replayPauseQuestion, setReplayPauseQuestion] = useState<SituationalQuestion | null>(null);
  const [replayPauseReason, setReplayPauseReason] = useState<string | null>(null);
  const [showSmcOverlay, setShowSmcOverlay] = useState<boolean>(false);
  const [showL12Overlay, setShowL12Overlay] = useState<boolean>(false);

  // Interactive Chart Drawing & Validation State
  const [activeTool, setActiveTool] = useState<DrawingToolType>('NONE');
  const [mappingDirection, setMappingDirection] = useState<MappingDirection>('AUTO');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [drawingCoachFeedback, setDrawingCoachFeedback] =
    useState<DrawingValidationResult | null>(null);
  const [mappingAttemptState, setMappingAttemptState] = useState<MappingAttemptState | null>(null);

  // Speaker Guided Practice & Self Practice State
  const [speakerQueue, setSpeakerQueue] = useState<SpeakerPromptEvent[]>([]);
  const [speakerEventLog, setSpeakerEventLog] = useState<SpeakerEventLogEntry[]>([]);
  const [enabledSpeakerCategories, setEnabledSpeakerCategories] = useState<
    Set<MappingSkillCategory>
  >(() => new Set(DEFAULT_SPEAKER_CATEGORIES));
  const [speakerFocusCategory, setSpeakerFocusCategory] = useState<MappingSkillCategory | null>(
    null
  );
  const seenSpeakerEventIdsRef = useRef<Set<string>>(new Set());
  const prevSpeakerSmcRef = useRef<ReturnType<typeof analyzeSmcSlice> | null>(null);
  const [showSelfChecklist, setShowSelfChecklist] = useState<boolean>(false);
  const [selfAuditMsg, setSelfAuditMsg] = useState<string | null>(null);
  const [postMortemOverlay, setPostMortemOverlay] = useState<PostMortemChartOverlay | null>(null);
  const [postMortemSeed, setPostMortemSeed] = useState<{
    direction: 'LONG' | 'SHORT';
    entryPrice: number;
    slPrice?: number;
    tpPrice?: number;
    seq: number;
  } | null>(null);

  // Signal Practice State
  const [signalPendingCall, setSignalPendingCall] = useState<SignalCall | null>(null);
  const [signalOutcome, setSignalOutcome] = useState<SignalOutcomeSummary | null>(null);
  const [signalOverlayOn, setSignalOverlayOn] = useState<boolean>(false);
  const [targetRr] = useState<number>(3);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(stripMarkdownBold(msg));
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3400);
  }, []);

  // Load all 6 timeframes from IndexedDB & auto-derive missing higher TFs from finest real CSV
  const refreshCandlesFromIdb = useCallback(async () => {
    const rawStats = await getAllTimeframeStats();
    const rawLoaded: Record<Timeframe, Candle[]> = {
      D1: [],
      H4: [],
      H1: [],
      M15: [],
      M5: [],
      M1: [],
    };
    for (const tf of ALL_TIMEFRAMES) {
      rawLoaded[tf] = await getCandlesForTimeframe(tf);
    }
    const {
      effectiveByTf,
      effectiveStats,
      derivedFromByTf: nextDerived,
    } = buildEffectiveTimeframes(rawLoaded, rawStats);
    setCandlesByTf(effectiveByTf);
    setTfStats(effectiveStats);
    setDerivedFromByTf(nextDerived);
    return { loaded: effectiveByTf, stats: effectiveStats, derivedFrom: nextDerived };
  }, []);

  const initDefaultRangeForTf = useCallback((tf: Timeframe, bars: Candle[]) => {
    const def = computeDefaultRangeForTf(tf, bars);
    if (!def) {
      setReplayFromDate('');
      setReplayFromTime('00:00');
      setReplayToDate('');
      setReplayToTime('23:59');
      setReplayRangeStart(0);
      setReplayRangeEnd(0);
      setReplayIndex(0);
      setRangeEmpty(false);
      return null;
    }
    setReplayFromDate(def.fromDate);
    setReplayFromTime(def.fromTime);
    setReplayToDate(def.toDate);
    setReplayToTime(def.toTime);
    setReplayRangeStart(def.start);
    setReplayRangeEnd(def.end);
    setReplayIndex(def.start); // ALWAYS start at Candle 1!
    setRangeEmpty(false);
    return def;
  }, []);

  const handleAfterOfflineStorageClear = useCallback(
    async (cleared: { candles: boolean; trades: boolean; mistakes: boolean; progress: boolean }) => {
      if (cleared.candles) {
        const { loaded } = await refreshCandlesFromIdb();
        setIsPlaying(false);
        setDrawings([]);
        setDrawingCoachFeedback(null);
        setSpeakerQueue([]);
        setSpeakerEventLog([]);
        seenSpeakerEventIdsRef.current.clear();
        prevSpeakerSmcRef.current = null;
        initDefaultRangeForTf(timeframe, loaded[timeframe]);
      }
      if (cleared.trades) {
        setTrades(await loadTrades());
      }
      if (cleared.mistakes) {
        setMistakes(await loadMistakes());
      }
      if (cleared.progress) {
        setProgress(await loadUserProgress());
      }
      showToast('Offline storage update ho gaya.');
    },
    [initDefaultRangeForTf, refreshCandlesFromIdb, showToast, timeframe]
  );

  // Initial App Hydration (CSV-first, no auto-seeding)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [
          { loaded, stats, derivedFrom },
          savedProg,
          savedMistakes,
          savedTrades,
          savedCustom,
          savedSignals,
          savedJournal,
        ] = await Promise.all([
          refreshCandlesFromIdb(),
          loadUserProgress(),
          loadMistakes(),
          loadTrades(),
          loadCustomLectures(),
          loadSignalHistory(),
          loadJournalEntries(),
        ]);
        if (!active) return;

        setProgress(savedProg);
        setMistakes(savedMistakes);
        setTrades(savedTrades);
        setCustomLectures(savedCustom);
        setSignalHistory(savedSignals);
        setJournalEntries(savedJournal);

        // Prefer a directly uploaded real CSV timeframe before auto-derived higher TFs
        const directMt5Tf = TF_PICK_PRIORITY.find(
          (tf) => stats.find((s) => s.timeframe === tf)?.source === 'mt5' && !derivedFrom[tf]
        );
        const anyMt5Tf = TF_PICK_PRIORITY.find(
          (tf) => stats.find((s) => s.timeframe === tf)?.source === 'mt5'
        );
        const sampleTf = TF_PICK_PRIORITY.find(
          (tf) => stats.find((s) => s.timeframe === tf)?.source === 'sample'
        );
        const initialTf: Timeframe = directMt5Tf ?? anyMt5Tf ?? sampleTf ?? 'M15';
        setTimeframe(initialTf);
        if (loaded[initialTf].length > 0) {
          initDefaultRangeForTf(initialTf, loaded[initialTf]);
        }
      } catch {
        // Ignore blocked/restricted IndexedDB environments so the terminal still boots cleanly
      } finally {
        if (active) setInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshCandlesFromIdb, initDefaultRangeForTf]);

  const mergedCandlesByTf = useMemo(
    () => mergeLiveCandlesWithOffline(candlesByTf, liveReplayCandlesByTf),
    [candlesByTf, liveReplayCandlesByTf]
  );

  const currentTfCandles = mergedCandlesByTf[timeframe];

  // Signal History & Trading Journal persistence handlers (IndexedDB)
  const handleUpsertSignalHistory = useCallback(async (rec: SignalHistoryRecord) => {
    await upsertSignalHistoryRecord(rec);
    setSignalHistory((prev) => {
      const idx = prev.findIndex((r) => r.id === rec.id || r.fingerprint === rec.fingerprint);
      const next = idx >= 0 ? prev.map((r, i) => (i === idx ? rec : r)) : [rec, ...prev];
      return next.sort((a, b) => b.triggeredAtIso.localeCompare(a.triggeredAtIso));
    });
  }, []);

  const signalHistoryRef = useRef<SignalHistoryRecord[]>(signalHistory);
  useEffect(() => {
    signalHistoryRef.current = signalHistory;
  }, [signalHistory]);

  const handleUpdateSignalStatus = useCallback(async (id: string, status: SignalOutcomeStatus) => {
    const existing = signalHistoryRef.current.find((r) => r.id === id);
    if (!existing) return;
    const updatedRec: SignalHistoryRecord = {
      ...existing,
      status,
      statusManual: true,
      updatedAtIso: new Date().toISOString(),
    };
    setSignalHistory((prev) => prev.map((r) => (r.id === id ? updatedRec : r)));
    await upsertSignalHistoryRecord(updatedRec);
  }, []);

  const handleDeleteSignalHistory = useCallback(async (id: string) => {
    await deleteSignalHistoryRecord(id);
    setSignalHistory((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleClearSignalHistory = useCallback(async () => {
    await clearSignalHistory();
    setSignalHistory([]);
    showToast('Signal history clear ho gayi.');
  }, [showToast]);

  const handleSaveJournalEntry = useCallback(async (entry: JournalEntryRecord) => {
    await saveJournalEntry(entry);
    setJournalEntries((prev) => {
      const idx = prev.findIndex((e) => e.id === entry.id);
      const next = idx >= 0 ? prev.map((e, i) => (i === idx ? entry : e)) : [entry, ...prev];
      return next.sort((a, b) => {
        const d = b.dateIst.localeCompare(a.dateIst);
        return d !== 0 ? d : b.updatedAtIso.localeCompare(a.updatedAtIso);
      });
    });
  }, []);

  const handleImportJournalEntries = useCallback(async (entries: JournalEntryRecord[]) => {
    const count = await importJournalEntries(entries);
    setJournalEntries(await loadJournalEntries());
    return count;
  }, []);

  const handleDeleteJournalEntry = useCallback(async (id: string) => {
    await deleteJournalEntry(id);
    setJournalEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const handleOpenSignalInJournal = useCallback((rec: SignalHistoryRecord) => {
    setJournalSignalDraft(rec);
    setNav('JOURNAL');
  }, []);

  const handleActiveLiveFeedChange = useCallback((cfg: LiveFeedConfig | null, connected: boolean) => {
    setActiveLiveFeedConfig(cfg && validateLiveFeedConfig(cfg) === null ? cfg : null);
    setActiveLiveFeedConnected(connected);
  }, []);

  const hasAnySampleData = useMemo(
    () => tfStats.some((s) => s.source === 'sample' && s.count > 0),
    [tfStats]
  );

  // Quick CSV Upload (from Terminal inline bar or empty chart card)
  const handleQuickCsvUpload = useCallback(
    async (file: File) => {
      setCsvBusy(true);
      try {
        const text = await file.text();
        const explicit = quickCsvTf === 'AUTO' ? undefined : quickCsvTf;
        const parsed = parseMt5CsvText(text, file.name, explicit, quickCsvOffset);
        if (parsed.candles.length === 0) {
          showToast(
            'CSV me koi valid OHLC candle row nahi mili. Format (DATE, TIME, OPEN, HIGH, LOW, CLOSE) check karo.'
          );
          return;
        }
        await clearSampleCandlesForTimeframe(parsed.timeframe);
        const upsertRes = await upsertCandlesIncremental(parsed.timeframe, parsed.candles, 'mt5');
        const { loaded, derivedFrom } = await refreshCandlesFromIdb();
        const tfBars = loaded[parsed.timeframe];
        setTimeframe(parsed.timeframe);
        setIsPlaying(false);
        setDrawings([]);
        setDrawingCoachFeedback(null);
        setMappingAttemptState(null);
        setSpeakerQueue([]);
        setSpeakerEventLog([]);
        seenSpeakerEventIdsRef.current.clear();
        prevSpeakerSmcRef.current = null;
        setSelfAuditMsg(null);
        setReplayPauseQuestion(null);
        setReplayPauseReason(null);
        setShowInlineCsvBar(false);
        const def = initDefaultRangeForTf(parsed.timeframe, tfBars);
        const totalInRange = def ? def.end - def.start + 1 : 0;
        const derivedTfs = ALL_TIMEFRAMES.filter((tf) => derivedFrom[tf] === parsed.timeframe);
        const derivedNote =
          derivedTfs.length > 0 ? ` · Auto-derived: ${derivedTfs.join(', ')}` : '';
        showToast(
          `${parsed.timeframe} CSV loaded (${upsertRes.insertedOrUpdated.toLocaleString()} saved, ${parsed.skippedRows} skipped, total ${upsertRes.totalForTimeframe.toLocaleString()} bars · IST${derivedNote}). ${def ? `${def.fromDate} (${totalInRange} candles) · Candle 1 se shuru!` : ''}`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        showToast(`CSV read fail hua: ${msg}`);
      } finally {
        setCsvBusy(false);
        if (quickCsvInputRef.current) {
          quickCsvInputRef.current.value = '';
        }
      }
    },
    [quickCsvTf, quickCsvOffset, refreshCandlesFromIdb, initDefaultRangeForTf, showToast]
  );

  // Opt-in Demo Sample Data Loader (never runs automatically!)
  const handleLoadSampleData = useCallback(async () => {
    setCsvBusy(true);
    try {
      const sample = generateSampleXauusdDataset();
      const existingStats = await getAllTimeframeStats();
      for (const tf of ALL_TIMEFRAMES) {
        const st = existingStats.find((s) => s.timeframe === tf);
        if (!st || st.source !== 'mt5') {
          await clearSampleCandlesForTimeframe(tf);
          await upsertCandlesIncremental(tf, sample[tf], 'sample');
        }
      }
      const { loaded } = await refreshCandlesFromIdb();
      const targetTf: Timeframe = loaded[timeframe].length > 0 ? timeframe : 'M15';
      setTimeframe(targetTf);
      setIsPlaying(false);
      setDrawings([]);
      setDrawingCoachFeedback(null);
      setMappingAttemptState(null);
      setSpeakerQueue([]);
      setSpeakerEventLog([]);
      seenSpeakerEventIdsRef.current.clear();
      prevSpeakerSmcRef.current = null;
      setSelfAuditMsg(null);
      initDefaultRangeForTf(targetTf, loaded[targetTf]);
      showToast('Demo Sample XAUUSD data load ho gaya — Candle 1 se shuru! Jab chahe apna CSV upload kar sakte ho.');
    } finally {
      setCsvBusy(false);
    }
  }, [refreshCandlesFromIdb, timeframe, initDefaultRangeForTf, showToast]);

  const handleClearSampleData = useCallback(async () => {
    setCsvBusy(true);
    try {
      const cleared = await clearAllSampleCandles();
      const { loaded } = await refreshCandlesFromIdb();
      setIsPlaying(false);
      setDrawings([]);
      setDrawingCoachFeedback(null);
      setMappingAttemptState(null);
      setSpeakerQueue([]);
      setSpeakerEventLog([]);
      seenSpeakerEventIdsRef.current.clear();
      prevSpeakerSmcRef.current = null;
      setSelfAuditMsg(null);
      if (loaded[timeframe].length === 0) {
        initDefaultRangeForTf(timeframe, []);
      }
      showToast(
        cleared > 0
          ? `${cleared} timeframe ka Demo Sample data hata diya gaya. Ab apna CSV upload karo.`
          : 'Koi sample data nahi mila.'
      );
    } finally {
      setCsvBusy(false);
    }
  }, [refreshCandlesFromIdb, timeframe, initDefaultRangeForTf, showToast]);

  // Lecture List (L01..L12 + custom lectures)
  const lectureList = useMemo(() => {
    const base = LECTURE_HINGLISH_GUIDES.map((g) => ({
      code: g.code,
      title: g.titleHinglish,
    }));
    const existing = new Set(base.map((b) => b.code));
    for (const cm of customLectures) {
      if (!existing.has(cm.lectureCode)) {
        base.push({ code: cm.lectureCode, title: `${cm.lectureCode}: ${cm.title}` });
      }
    }
    return base;
  }, [customLectures]);

  const masteredCuratedSet = useMemo(
    () => new Set(progress.masteredCuratedIds ?? []),
    [progress.masteredCuratedIds]
  );

  // Finite Curated Deck for Study & Quiz (exact count per lecture — zero 1,000 padding)
  const studyDeck = useMemo(
    () => buildLectureQuestionDeck(studyLectureCode, studyTopicId, curriculum),
    [studyLectureCode, studyTopicId, curriculum]
  );

  const studyDeckMasteredCount = useMemo(
    () => studyDeck.filter((cq) => masteredCuratedSet.has(cq.id)).length,
    [studyDeck, masteredCuratedSet]
  );

  const activeLectureOrder = useMemo(() => {
    if (mode !== 'MODE_A_MASTERY') return 12;
    if (studyLectureCode === 'GRAND') return 12;
    return getLectureNumericOrder(studyLectureCode);
  }, [mode, studyLectureCode]);

  const l12ToolUnlocked =
    mode === 'MODE_B_REPLAY' ||
    mode === 'MODE_LIVE_PRACTICE' ||
    mode === 'MODE_SIGNAL_PRACTICE' ||
    studyLectureCode === 'GRAND' ||
    activeLectureOrder >= 12;

  useEffect(() => {
    if (!l12ToolUnlocked) setShowL12Overlay(false);
  }, [l12ToolUnlocked]);

  // Build active Study question (works even with 0 candles!)
  const studyQuestion = useMemo<SituationalQuestion | null>(() => {
    if (mode !== 'MODE_A_MASTERY') return null;
    if (retestQuestion) return retestQuestion;
    if (studyDeckCompleted || studyDeck.length === 0) return null;
    const curated = studyDeck[Math.min(studyDeckIndex, studyDeck.length - 1)];
    if (!curated) return null;
    const canAttachChart = showStudyChart && activeLectureOrder >= 3 && currentTfCandles.length >= 30;
    return buildCuratedDeckQuestion({
      curated,
      indexInDeck: studyDeckIndex + 1,
      totalInDeck: studyDeck.length,
      curriculum,
      timeframe,
      candles: canAttachChart ? currentTfCandles : [],
    });
  }, [
    mode,
    retestQuestion,
    studyDeckCompleted,
    studyDeck,
    studyDeckIndex,
    showStudyChart,
    activeLectureOrder,
    currentTfCandles,
    curriculum,
    timeframe,
  ]);

  const activeQuestion =
    mode === 'MODE_A_MASTERY'
      ? studyQuestion
      : mode === 'MODE_B_REPLAY'
        ? replayPauseQuestion
        : null;

  const activeTopicForMap = useMemo<TopicEntry>(() => {
    if (studyLectureCode === 'GRAND') return GRAND_SYNTHESIS_TOPIC;
    if (studyTopicId) {
      return curriculum.topicById.get(studyTopicId) ?? GRAND_SYNTHESIS_TOPIC;
    }
    return (
      curriculum.topics.find((t) => t.lectureIntroduced === studyLectureCode) ??
      curriculum.topics[0] ??
      GRAND_SYNTHESIS_TOPIC
    );
  }, [studyLectureCode, studyTopicId, curriculum]);

  const topicsInStudyLecture = useMemo(() => {
    if (studyLectureCode === 'GRAND') return [];
    return curriculum.topics.filter((t) => t.lectureIntroduced === studyLectureCode);
  }, [curriculum.topics, studyLectureCode]);

  const selectStudyLecture = useCallback(
    (lecCode: string, topicId: string | null = null) => {
      setStudyLectureCode(lecCode);
      setStudyTopicId(topicId);
      setStudyDeckIndex(0);
      setStudyDeckCompleted(false);
      setRetestQuestion(null);
      setSelectedOptionId(null);
      setPinpointFeedback(null);
      setToolsUsedThisScenario([]);
      setDrawings([]);
      setDrawingCoachFeedback(null);
      setMistakeHighlightTime(null);
      setShowSmcOverlay(false);
      const ord = lecCode === 'GRAND' ? 12 : getLectureNumericOrder(lecCode);
      // L01 & L02 are pure theory — hide chart by default so there are no premature chart tasks
      setShowStudyChart(ord >= 3 && currentTfCandles.length >= 30);
    },
    [currentTfCandles.length]
  );

  const nextLectureInfo = useMemo(() => {
    if (studyTopicId) {
      return {
        label: `Poora ${studyLectureCode} Deck`,
        action: () => {
          setStudyTopicId(null);
          setStudyDeckIndex(0);
          setStudyDeckCompleted(false);
          setRetestQuestion(null);
          setSelectedOptionId(null);
          setPinpointFeedback(null);
        },
      };
    }
    if (studyLectureCode === 'GRAND') return null;
    const idx = lectureList.findIndex((l) => l.code === studyLectureCode);
    if (idx < 0) return null;
    if (idx + 1 < lectureList.length) {
      const next = lectureList[idx + 1];
      return {
        label: next.code,
        action: () => selectStudyLecture(next.code),
      };
    }
    return {
      label: 'Ultimate (All Lectures)',
      action: () => selectStudyLecture('GRAND'),
    };
  }, [studyTopicId, studyLectureCode, lectureList, selectStudyLecture]);

  // Strict Zero-Lookahead Visible Slice (NO Math.max(30, ...) clamp — Candle 1 is literally 1 candle!)
  const visibleCandles = useMemo(() => {
    if (mode === 'MODE_A_MASTERY') {
      if (!showStudyChart || activeLectureOrder < 3 || currentTfCandles.length === 0) return [];
      if (studyQuestion && !studyQuestion.isTheoryOnly && studyQuestion.candleTimestamp > 0) {
        const end = Math.min(currentTfCandles.length, studyQuestion.candleIndex + 1);
        return currentTfCandles.slice(Math.max(0, end - 220), end);
      }
      return currentTfCandles.slice(Math.max(0, currentTfCandles.length - 180));
    }
    if (currentTfCandles.length === 0 || rangeEmpty) return [];
    const safeStart = Math.max(0, Math.min(replayRangeStart, currentTfCandles.length - 1));
    const safeEnd = Math.max(safeStart, Math.min(replayRangeEnd, currentTfCandles.length - 1));
    const safeIdx = Math.max(safeStart, Math.min(replayIndex, safeEnd));
    const sliceStart = showPriorContext ? Math.max(0, safeStart - 150) : safeStart;
    return currentTfCandles.slice(sliceStart, safeIdx + 1);
  }, [
    mode,
    showStudyChart,
    activeLectureOrder,
    currentTfCandles,
    studyQuestion,
    rangeEmpty,
    replayRangeStart,
    replayRangeEnd,
    replayIndex,
    showPriorContext,
  ]);

  const currentBar = visibleCandles[visibleCandles.length - 1] ?? null;
  const smcAnalysis = useMemo(() => analyzeSmcSlice(visibleCandles), [visibleCandles]);

  // Zero-Lookahead HTF Bias Snapshot across D1 / H4 / H1 / M15 (strictly <= currentBar.time)
  const htfFractalSummary = useMemo<HtfBiasSnapshot>(() => {
    if (!currentBar) {
      return {
        d1Bias: 'NEUTRAL',
        h4Bias: 'NEUTRAL',
        h1Bias: 'NEUTRAL',
        m15Bias: 'NEUTRAL',
        d1HasData: mergedCandlesByTf.D1.length >= 8,
        h4HasData: mergedCandlesByTf.H4.length >= 8,
        h1HasData: mergedCandlesByTf.H1.length >= 8,
      };
    }
    const t = currentBar.time;
    const d1Slice = sliceUpToTime(mergedCandlesByTf.D1, t, 60);
    const h4Slice = sliceUpToTime(mergedCandlesByTf.H4, t, 80);
    const h1Slice = sliceUpToTime(mergedCandlesByTf.H1, t, 80);
    const m15Slice = sliceUpToTime(mergedCandlesByTf.M15, t, 120);
    return {
      d1Bias: d1Slice.length >= 8 ? analyzeSmcSlice(d1Slice).bias : 'NEUTRAL',
      h4Bias: h4Slice.length >= 8 ? analyzeSmcSlice(h4Slice).bias : 'NEUTRAL',
      h1Bias: h1Slice.length >= 8 ? analyzeSmcSlice(h1Slice).bias : 'NEUTRAL',
      m15Bias: m15Slice.length >= 8 ? analyzeSmcSlice(m15Slice).bias : 'NEUTRAL',
      d1HasData: d1Slice.length >= 8,
      h4HasData: h4Slice.length >= 8,
      h1HasData: h1Slice.length >= 8,
    };
  }, [mergedCandlesByTf.D1, mergedCandlesByTf.H4, mergedCandlesByTf.H1, mergedCandlesByTf.M15, currentBar]);

  const activeSpeakerEvent =
    mode === 'MODE_LIVE_PRACTICE' ? (speakerQueue[0] ?? null) : null;

  const clearSpeakerState = useCallback(() => {
    setSpeakerQueue([]);
    setMappingAttemptState(null);
    setDrawingCoachFeedback(null);
    setSelfAuditMsg(null);
    prevSpeakerSmcRef.current = null;
  }, []);

  const armSpeakerEvent = useCallback((evt: SpeakerPromptEvent) => {
    setActiveTool(evt.tool);
    setMappingDirection(evt.direction ?? 'AUTO');
  }, []);

  const advanceSpeakerQueue = useCallback(
    (status: 'PASS' | 'REVEALED' | 'SKIPPED', attemptsUsed: number) => {
      if (speakerQueue.length === 0) return;
      const [done, ...rest] = speakerQueue;
      const entry: SpeakerEventLogEntry = {
        id: `${done.id}_${Date.now()}`,
        candleTime: done.candleTime,
        category: done.category,
        status,
        attemptsUsed,
        label: done.targetLabel,
      };
      setSpeakerQueue(rest);
      setSpeakerEventLog((log) => [entry, ...log].slice(0, 60));
      setMappingAttemptState(null);
      setDrawings((ds) => ds.filter((d) => !d.isSuggestedGhost && d.isValid !== false));
      if (rest.length > 0) {
        armSpeakerEvent(rest[0]);
      } else {
        setActiveTool('NONE');
      }
    },
    [speakerQueue, armSpeakerEvent]
  );

  // Persistent Mapping Skill Stats & 5-Strike Weak-Area Recorder (IndexedDB via UserProgressState)
  const recordMappingOutcome = useCallback(
    (
      category: MappingSkillCategory,
      outcome: 'CORRECT' | 'WRONG_ATTEMPT' | 'FAIL_5' | 'EARLY_REVEAL',
      mistakePayload?: Omit<MappingWeaknessRecord, 'id' | 'timestampIso' | 'resolved'>
    ) => {
      const nowIso = new Date().toISOString();
      setProgress((prev) => {
        const existingStats = prev.mappingStats ?? {};
        const cur: MappingSkillStat = existingStats[category] ?? {
          correct: 0,
          wrongAttempts: 0,
          failedAfter5: 0,
          lastUpdatedIso: null,
        };
        const nextStat: MappingSkillStat = {
          correct: cur.correct + (outcome === 'CORRECT' ? 1 : 0),
          wrongAttempts:
            cur.wrongAttempts +
            (outcome === 'WRONG_ATTEMPT' || outcome === 'FAIL_5' ? 1 : 0),
          failedAfter5:
            cur.failedAfter5 +
            (outcome === 'FAIL_5' || outcome === 'EARLY_REVEAL' ? 1 : 0),
          lastUpdatedIso: nowIso,
        };

        let nextMistakes = prev.mappingMistakes ?? [];
        if ((outcome === 'FAIL_5' || outcome === 'EARLY_REVEAL') && mistakePayload) {
          const rec: MappingWeaknessRecord = {
            ...mistakePayload,
            id: `mm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            timestampIso: nowIso,
            resolved: false,
          };
          nextMistakes = [rec, ...nextMistakes].slice(0, MAX_MAPPING_MISTAKES);
        }

        const updated: UserProgressState = {
          ...prev,
          mappingStats: {
            ...existingStats,
            [category]: nextStat,
          },
          mappingMistakes: nextMistakes,
        };
        void saveUserProgress(updated);
        return updated;
      });
    },
    []
  );

  const handleToggleMistakeResolved = useCallback((id: string) => {
    setProgress((prev) => {
      const updated: UserProgressState = {
        ...prev,
        mappingMistakes: (prev.mappingMistakes ?? []).map((m) =>
          m.id === id ? { ...m, resolved: !m.resolved } : m
        ),
      };
      void saveUserProgress(updated);
      return updated;
    });
  }, []);

  const handleDeleteMappingMistake = useCallback((id: string) => {
    setProgress((prev) => {
      const updated: UserProgressState = {
        ...prev,
        mappingMistakes: (prev.mappingMistakes ?? []).filter((m) => m.id !== id),
      };
      void saveUserProgress(updated);
      return updated;
    });
  }, []);

  const handleClearMappingMistakes = useCallback(() => {
    setProgress((prev) => {
      const updated: UserProgressState = {
        ...prev,
        mappingMistakes: [],
      };
      void saveUserProgress(updated);
      return updated;
    });
    showToast('Saved mapping mistakes list saaf kar di gayi hai.');
  }, [showToast]);

  const handleToggleSpeakerCategory = useCallback((cat: MappingSkillCategory) => {
    setSpeakerFocusCategory(null);
    setEnabledSpeakerCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        if (next.size <= 1) return prev;
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  }, []);

  const handleClearSpeakerFocusCategory = useCallback(() => {
    setSpeakerFocusCategory(null);
    setEnabledSpeakerCategories(new Set(DEFAULT_SPEAKER_CATEGORIES));
    showToast('Sabhi Speaker event categories wapas ON ho gayi hain.');
  }, [showToast]);

  const handleStartWeakAreaDrill = useCallback(
    (category: MappingSkillCategory) => {
      setIsPlaying(false);
      clearSpeakerState();
      seenSpeakerEventIdsRef.current.clear();
      setSpeakerEventLog([]);
      setDrawings([]);
      setNav('TERMINAL');

      if (category === 'POSITION_BOX') {
        setMode('MODE_B_REPLAY');
        setActiveTool('LONG_POS');
        showToast('Self Practice khul gaya — Position Box (SL outside PoI & 1:3 RR) mark karo.');
        return;
      }

      setMode('MODE_LIVE_PRACTICE');
      if (SPEAKER_EVENT_CATEGORIES.includes(category)) {
        setEnabledSpeakerCategories(new Set([category]));
        setSpeakerFocusCategory(category);
      } else {
        setEnabledSpeakerCategories(new Set(DEFAULT_SPEAKER_CATEGORIES));
        setSpeakerFocusCategory(null);
      }

      if (currentTfCandles.length > 0 && !rangeEmpty) {
        setReplayIndex(replayRangeStart);
      }
      const meta = MAPPING_SKILL_META[category];
      showToast(
        category === 'BIAS'
          ? 'Speaker Practice khul gaya — upar Lecture 11 Daily Bias Check complete karo.'
          : `Focus Drill ON: ${meta.label}. Candle 1 se Play dabao — sirf isi topic par pause hoga.`
      );
    },
    [clearSpeakerState, currentTfCandles.length, rangeEmpty, replayRangeStart, showToast]
  );

  const handleJumpToMappingMistake = useCallback(
    (rec: MappingWeaknessRecord) => {
      const bars = candlesByTf[rec.timeframe];
      if (!bars || bars.length === 0) {
        showToast(`${rec.timeframe} ka CSV data abhi load nahi hai — Data Hub me upload karo.`);
        return;
      }
      const day = toIstDateStr(rec.candleTime);
      const dayRange = findIstRangeIndices(bars, day, '00:00', day, '23:59');
      const start = dayRange.empty ? 0 : dayRange.start;
      const end = dayRange.empty ? bars.length - 1 : dayRange.end;
      const foundIdx = findLastIndexAtOrBefore(bars, rec.candleTime);
      const clampedIdx = foundIdx < 0 ? start : Math.max(start, Math.min(end, foundIdx));

      setIsPlaying(false);
      clearSpeakerState();
      setMode('MODE_B_REPLAY');
      setTimeframe(rec.timeframe);
      setReplayFromDate(dayRange.empty ? toIstDateStr(bars[start].time) : day);
      setReplayFromTime(dayRange.empty ? toIstTimeStr(bars[start].time) : '00:00');
      setReplayToDate(dayRange.empty ? toIstDateStr(bars[end].time) : day);
      setReplayToTime(dayRange.empty ? toIstTimeStr(bars[end].time) : '23:59');
      setReplayRangeStart(start);
      setReplayRangeEnd(end);
      setReplayIndex(clampedIdx);
      setRangeEmpty(false);
      setDrawings([]);
      setMistakeHighlightTime(bars[clampedIdx].time);
      const meta = MAPPING_SKILL_META[rec.category];
      setActiveTool(rec.category === 'BIAS' ? 'NONE' : meta.tool);
      setMappingDirection(meta.direction ?? 'AUTO');
      setNav('TERMINAL');
      showToast(
        `${rec.timeframe} · ${toIstShortLabel(bars[clampedIdx].time)} IST par aa gaye — ${meta.shortLabel} dobara mark karo (5 mauke).`
      );
    },
    [candlesByTf, clearSpeakerState, showToast]
  );

  const togglePlayPause = useCallback(() => {
    if (mode === 'MODE_LIVE_PRACTICE' && !isPlaying && speakerQueue.length > 0) {
      showToast('Speaker ruka hua hai — pehle active challenge chart par mark karo ya Skip dabao.');
      return;
    }
    setIsPlaying((v) => !v);
  }, [mode, isPlaying, speakerQueue.length, showToast]);

  // Apply IST Date + Time Range
  const applyIstRange = useCallback(
    (
      fromDate: string,
      fromTime: string,
      toDate: string,
      toTime: string,
      startAt: 'FIRST' | 'LAST' = 'FIRST'
    ) => {
      setIsPlaying(false);
      setReplayFromDate(fromDate);
      setReplayFromTime(fromTime);
      setReplayToDate(toDate);
      setReplayToTime(toTime);
      setReplayPauseQuestion(null);
      setReplayPauseReason(null);
      setSelectedOptionId(null);
      setDrawings([]);
      clearSpeakerState();
      seenSpeakerEventIdsRef.current.clear();
      setSpeakerEventLog([]);
      setPostMortemOverlay(null);
      setMistakeHighlightTime(null);
      setSignalPendingCall(null);
      setSignalOutcome(null);
      setSignalOverlayOn(false);

      if (currentTfCandles.length === 0) {
        setRangeEmpty(false);
        return;
      }

      const res = findIstRangeIndices(currentTfCandles, fromDate, fromTime, toDate, toTime);
      if (res.empty) {
        setRangeEmpty(true);
        setReplayRangeStart(0);
        setReplayRangeEnd(0);
        setReplayIndex(0);
        showToast(
          `Is IST range (${fromDate} ${fromTime} – ${toDate} ${toTime}) me ${timeframe} ki koi candle nahi mili.`
        );
        return;
      }

      setRangeEmpty(false);
      setReplayRangeStart(res.start);
      setReplayRangeEnd(res.end);
      setReplayIndex(startAt === 'FIRST' ? res.start : res.end);
      if (startAt === 'LAST') {
        const sliceStart = showPriorContext ? Math.max(0, res.start - 150) : res.start;
        const seeded = analyzeSmcSlice(currentTfCandles.slice(sliceStart, res.end + 1));
        seedInitialSeenEventIds(seeded, seenSpeakerEventIdsRef.current);
        prevSpeakerSmcRef.current = seeded;
      }
      const total = res.end - res.start + 1;
      showToast(
        `${timeframe} loaded: ${toIstShortLabel(currentTfCandles[res.start].time)} – ${toIstTimeStr(currentTfCandles[res.end].time)} IST (${total} candles) · ${startAt === 'FIRST' ? 'Candle 1 se shuru' : 'Sab candles dikh rahi hain'}`
      );
    },
    [currentTfCandles, timeframe, showPriorContext, clearSpeakerState, showToast]
  );

  const resetToCandleOne = useCallback(() => {
    setIsPlaying(false);
    setReplayIndex(replayRangeStart);
    setDrawings([]);
    clearSpeakerState();
    seenSpeakerEventIdsRef.current.clear();
    setSpeakerEventLog([]);
    setReplayPauseQuestion(null);
    setReplayPauseReason(null);
    setSelectedOptionId(null);
    showToast('Chart clear hua — ab Candle 1 se step-by-step replay karo.');
  }, [replayRangeStart, clearSpeakerState, showToast]);

  const showAllRangeCandles = useCallback(() => {
    setIsPlaying(false);
    setReplayIndex(replayRangeEnd);
    setFitAllSeq((s) => s + 1);
    clearSpeakerState();
    if (currentTfCandles.length > 0 && replayRangeEnd >= replayRangeStart) {
      const sliceStart = showPriorContext ? Math.max(0, replayRangeStart - 150) : replayRangeStart;
      const seeded = analyzeSmcSlice(currentTfCandles.slice(sliceStart, replayRangeEnd + 1));
      seedInitialSeenEventIds(seeded, seenSpeakerEventIdsRef.current);
      prevSpeakerSmcRef.current = seeded;
    }
    showToast('Range ki saari candles dikh rahi hain. Clear karke dubara replay ke liye "Candle 1" dabao.');
  }, [currentTfCandles, replayRangeStart, replayRangeEnd, showPriorContext, clearSpeakerState, showToast]);

  const stepReplayBackward = useCallback(() => {
    if (currentTfCandles.length === 0 || rangeEmpty) return;
    setIsPlaying(false);
    clearSpeakerState();
    setReplayIndex((prev) => Math.max(replayRangeStart, prev - 1));
  }, [currentTfCandles.length, rangeEmpty, replayRangeStart, clearSpeakerState]);

  // Synced Multi-Timeframe Switch (preserves exact <= currentBar.time without forcing 25 bars!)
  const switchTimeframeSynced = useCallback(
    (nextTf: Timeframe) => {
      const anchorTime =
        currentBar?.time ?? istDateTimeToUtcSec(replayFromDate, replayFromTime) ?? null;
      setTimeframe(nextTf);
      setIsPlaying(false);
      setReplayPauseQuestion(null);
      setReplayPauseReason(null);
      clearSpeakerState();
      seenSpeakerEventIdsRef.current.clear();

      if (mode === 'MODE_A_MASTERY') {
        const nextBars = mergedCandlesByTf[nextTf];
        if (nextBars.length === 0) {
          setQuickCsvTf(nextTf);
        }
        return;
      }

      const nextBars = mergedCandlesByTf[nextTf];
      if (nextBars.length === 0) {
        setReplayRangeStart(0);
        setReplayRangeEnd(0);
        setReplayIndex(0);
        setRangeEmpty(false);
        setQuickCsvTf(nextTf);
        showToast(`${nextTf} me abhi CSV data nahi hai — neeche se upload karo.`);
        return;
      }

      const sameRange = findIstRangeIndices(
        nextBars,
        replayFromDate,
        replayFromTime,
        replayToDate,
        replayToTime
      );

      if (!sameRange.empty) {
        let syncIdx = sameRange.start;
        if (anchorTime !== null) {
          const found = findLastIndexAtOrBefore(nextBars, anchorTime);
          if (found >= sameRange.start) {
            syncIdx = Math.min(sameRange.end, found);
          }
        }
        setRangeEmpty(false);
        setReplayRangeStart(sameRange.start);
        setReplayRangeEnd(sameRange.end);
        setReplayIndex(syncIdx);
        if (mode === 'MODE_LIVE_PRACTICE' && syncIdx > sameRange.start) {
          const sliceStart = showPriorContext ? Math.max(0, sameRange.start - 150) : sameRange.start;
          const seeded = analyzeSmcSlice(nextBars.slice(sliceStart, syncIdx + 1));
          seedInitialSeenEventIds(seeded, seenSpeakerEventIdsRef.current);
          prevSpeakerSmcRef.current = seeded;
        }
        if (mode !== 'MODE_SIGNAL_PRACTICE') {
          setDrawings([]);
        }
        const pos = syncIdx - sameRange.start + 1;
        const tot = sameRange.end - sameRange.start + 1;
        const srcTag = derivedFromByTf[nextTf] ? ` · from ${derivedFromByTf[nextTf]}` : '';
        showToast(
          `${nextTf} synced${srcTag} · Candle ${pos}/${tot} (${toIstShortLabel(nextBars[syncIdx].time)})`
        );
      } else {
        const def = initDefaultRangeForTf(nextTf, nextBars);
        if (mode !== 'MODE_SIGNAL_PRACTICE') setDrawings([]);
        showToast(
          def
            ? `${nextTf} me purani range nahi thi — latest full date (${def.fromDate}) Candle 1 se load hui.`
            : `${nextTf} loaded.`
        );
      }
    },
    [
      currentBar,
      replayFromDate,
      replayFromTime,
      replayToDate,
      replayToTime,
      mode,
      mergedCandlesByTf,
      derivedFromByTf,
      showPriorContext,
      clearSpeakerState,
      initDefaultRangeForTf,
      showToast,
    ]
  );

  // Shared helper to settle simulated trades across a stepped bar range
  const settleTradesAcrossBars = useCallback(
    (bars: Candle[], fromIdx: number, toIdx: number) => {
      let workingTrades = trades;
      let deltaDollars = 0;
      let deltaR = 0;
      const allNewlyClosed: SimulatedTrade[] = [];
      const allAlerts: string[] = [];

      for (let k = fromIdx; k <= toIdx; k++) {
        const evalRes = evaluateTradesOnBar(workingTrades, bars[k]);
        workingTrades = evalRes.updatedTrades;
        deltaDollars += evalRes.totalDeltaDollars;
        deltaR += evalRes.totalDeltaR;
        allNewlyClosed.push(...evalRes.newlyClosed);
        allAlerts.push(...evalRes.milestoneAlerts);
      }

      if (allAlerts.length > 0) {
        showToast(allAlerts[allAlerts.length - 1]);
      }

      if (allNewlyClosed.length > 0 || workingTrades !== trades) {
        setTrades(workingTrades);
        void replaceAllTrades(workingTrades);
        if (allNewlyClosed.length > 0) {
          setProgress((prev) => {
            let consecLosses = prev.discipline.consecutiveLosses;
            let cooldownUntilMs = prev.discipline.cooldownUntilMs;
            for (const closed of allNewlyClosed) {
              if (closed.realizedR < 0) consecLosses += 1;
              else if (closed.realizedR > 0) consecLosses = 0;
            }
            if (consecLosses >= 2) {
              cooldownUntilMs = Date.now() + 60_000;
              consecLosses = 0;
              showToast('Lagataar 2 SL hit hue — 60s Revenge-Trading Shield active ho gaya hai.');
            }
            const newRealizedR = Number((prev.discipline.realizedR + deltaR).toFixed(2));
            const updated: UserProgressState = {
              ...prev,
              accountBalance: Number((prev.accountBalance + deltaDollars).toFixed(2)),
              discipline: {
                ...prev.discipline,
                realizedR: newRealizedR,
                consecutiveLosses: consecLosses,
                cooldownUntilMs,
                dailyTargetLocked: newRealizedR >= 3.0,
              },
            };
            void saveUserProgress(updated);
            return updated;
          });
        }
      }
    },
    [trades, showToast]
  );

  // Step Strictly +1 Candle Forward on manual Next; only allow optional dead-hour skip during auto-Play
  const prevSmcRef = useRef<ReturnType<typeof analyzeSmcSlice> | null>(null);

  const stepReplayForward = useCallback(
    (isAutoPlay = false) => {
      if (currentTfCandles.length === 0 || rangeEmpty) return;

      if (mode === 'MODE_LIVE_PRACTICE' && speakerQueue.length > 0) {
        if (mappingAttemptState?.revealed && mappingAttemptState.key === speakerQueue[0].id) {
          advanceSpeakerQueue('REVEALED', mappingAttemptState.count);
          setDrawingCoachFeedback(null);
          return;
        }
        setIsPlaying(false);
        showToast('Speaker ruka hua hai — pehle active challenge chart par mark karo ya Skip dabao.');
        return;
      }
      if (mode === 'MODE_SIGNAL_PRACTICE' && !signalOutcome?.locked) {
        setIsPlaying(false);
        showToast('Signal Practice Lock: Aage badhne se pehle BUY / SELL / WAIT signal LOCK karo.');
        return;
      }
      if (mode === 'MODE_B_REPLAY' && replayPauseQuestion && selectedOptionId === null) {
        setIsPlaying(false);
        showToast('Aage badhne se pehle pause hua sawal solve karo.');
        return;
      }

      if (replayIndex >= replayRangeEnd) {
        setIsPlaying(false);
        const total = replayRangeEnd - replayRangeStart + 1;
        showToast(`Range ki last candle (Candle ${total}/${total}) aa gayi! Dubara ke liye "Candle 1" dabao.`);
        return;
      }

      let nextIdx = replayIndex + 1;

      // Never skip bars on manual Next or in Speaker Practice; only allow in Self Practice auto-Play when enabled.
      if (isAutoPlay && fastForwardOffSession && mode === 'MODE_B_REPLAY') {
        let hops = 0;
        const hasOpenTrades = trades.some((t) => t.status !== 'CLOSED');
        while (nextIdx < replayRangeEnd && hops < 6 && !hasOpenTrades) {
          if (classifyUtcSession(currentTfCandles[nextIdx].time).inKillzone) break;
          nextIdx += 1;
          hops += 1;
        }
      }

      settleTradesAcrossBars(currentTfCandles, replayIndex + 1, nextIdx);

      const latestBar = currentTfCandles[nextIdx];
      for (const d of drawings) {
        if (
          (d.tool === 'LONG_POS' || d.tool === 'SHORT_POS') &&
          d.price2 !== undefined &&
          d.tpPrice !== undefined
        ) {
          const isLong = d.tool === 'LONG_POS';
          const hitTp = isLong ? latestBar.high >= d.tpPrice : latestBar.low <= d.tpPrice;
          const hitSl = isLong ? latestBar.low <= d.price2 : latestBar.high >= d.price2;
          if (hitTp && !hitSl) {
            showToast(`Position Box TP Hit (+${d.rrRatio ?? targetRr}R @ ${d.tpPrice.toFixed(2)})!`);
          } else if (hitSl && !hitTp) {
            showToast(`Position Box SL Hit (${d.price2.toFixed(2)}).`);
          }
        }
      }

      setReplayIndex(nextIdx);
      if (mode === 'MODE_B_REPLAY') {
        setMappingAttemptState(null);
        setSelfAuditMsg(null);
      }

      if (mode === 'MODE_LIVE_PRACTICE') {
        const sliceStart = showPriorContext ? Math.max(0, replayRangeStart - 150) : replayRangeStart;
        const slice = currentTfCandles.slice(sliceStart, nextIdx + 1);
        const currSmc = analyzeSmcSlice(slice);
        const newEvts = detectNewSpeakerEvents(
          prevSpeakerSmcRef.current,
          currSmc,
          latestBar,
          slice.length,
          seenSpeakerEventIdsRef.current,
          enabledSpeakerCategories
        );
        prevSpeakerSmcRef.current = currSmc;
        if (newEvts.length > 0) {
          setIsPlaying(false);
          setSpeakerQueue(newEvts);
          setMappingAttemptState(null);
          setDrawingCoachFeedback(null);
          setDrawings((prev) => prev.filter((d) => !d.isSuggestedGhost && d.isValid !== false));
          armSpeakerEvent(newEvts[0]);
          showToast(`Speaker Pause: ${newEvts[0].headline}`);
        }
      }

      if (mode === 'MODE_B_REPLAY' && autoPauseQuiz) {
        const sliceStart = showPriorContext ? Math.max(0, replayRangeStart - 150) : replayRangeStart;
        const slice = currentTfCandles.slice(sliceStart, nextIdx + 1);
        const currSmc = analyzeSmcSlice(slice);
        const evt = detectReplayPauseEvent(slice, prevSmcRef.current, currSmc);
        prevSmcRef.current = currSmc;
        if (evt.shouldPause) {
          setIsPlaying(false);
          setReplayPauseReason(evt.reason);
          const q = generateSituationalQuestion({
            topic: GRAND_SYNTHESIS_TOPIC,
            levelNumber: nextIdx - replayRangeStart + 1,
            candles: currentTfCandles,
            timeframe,
            curriculum,
            forcedCandleIndex: nextIdx,
            forcedAngle: evt.angle,
          });
          setReplayPauseQuestion(q);
          setSelectedOptionId(null);
          setPinpointFeedback(null);
          setMistakeHighlightTime(null);
        }
      }
    },
    [
      currentTfCandles,
      rangeEmpty,
      mode,
      speakerQueue,
      mappingAttemptState,
      advanceSpeakerQueue,
      enabledSpeakerCategories,
      armSpeakerEvent,
      signalOutcome,
      replayPauseQuestion,
      selectedOptionId,
      replayIndex,
      replayRangeEnd,
      replayRangeStart,
      fastForwardOffSession,
      trades,
      settleTradesAcrossBars,
      drawings,
      targetRr,
      autoPauseQuiz,
      showPriorContext,
      timeframe,
      curriculum,
      showToast,
    ]
  );

  // Auto-Play Timer (0.5x / 1x / 2x / 4x)
  useEffect(() => {
    if (!isPlaying || mode === 'MODE_A_MASTERY') return;
    const ms =
      replaySpeed === 4 ? 160 : replaySpeed === 2 ? 320 : replaySpeed === 0.5 ? 1100 : 650;
    const id = window.setInterval(() => {
      stepReplayForward(true);
    }, ms);
    return () => window.clearInterval(id);
  }, [isPlaying, mode, replaySpeed, stepReplayForward]);

  // Answer Selection (Study & Quiz OR optional Replay Auto-Pause)
  const handleSelectOption = useCallback(
    (opt: SituationalOption) => {
      if (!activeQuestion || selectedOptionId !== null) return;
      setIsPlaying(false);
      setSelectedOptionId(opt.id);
      if (mode === 'MODE_A_MASTERY' && showStudyChart) {
        setShowSmcOverlay(true);
      }

      const isCorrect = opt.isCorrect;
      if (!isCorrect && activeQuestion.candleTimestamp > 0) {
        setMistakeHighlightTime(activeQuestion.candleTimestamp);
      }

      const nextMistakes = mistakes.map((m) => {
        if (m.resolved) return m;
        if (activeQuestion.originalMistakeId === m.recordId) {
          if (isCorrect) {
            const cleanCount = m.consecutiveCorrectOnReview + 1;
            const intervals = [1, 3, 7, 21];
            const curIdx = intervals.indexOf(m.intervalDays);
            const nextDays = intervals[Math.min(intervals.length - 1, Math.max(0, curIdx) + 1)];
            return {
              ...m,
              consecutiveCorrectOnReview: cleanCount,
              intervalDays: nextDays,
              inSessionDueIn: cleanCount >= 2 ? 999 : 4,
              nextReviewIso: new Date(Date.now() + nextDays * 86400_000).toISOString(),
              resolved: cleanCount >= 2,
            };
          }
          return {
            ...m,
            consecutiveCorrectOnReview: 0,
            intervalDays: 1,
            inSessionDueIn: 3,
            nextReviewIso: new Date(Date.now() + 86400_000).toISOString(),
          };
        }
        return m;
      });

      if (!isCorrect && !activeQuestion.originalMistakeId) {
        const correctOpt = activeQuestion.options.find((o) => o.isCorrect);
        const rec: MistakeLogRecord = {
          recordId: `mst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestampIso: new Date().toISOString(),
          lecture: activeQuestion.lecture,
          topicId: activeQuestion.topicId,
          ruleIds: activeQuestion.ruleIds,
          angle: activeQuestion.angle,
          timeframe: activeQuestion.timeframe,
          candleTimestamp: activeQuestion.candleTimestamp,
          prompt: activeQuestion.prompt,
          selectedOption: opt.text,
          correctOption: correctOpt?.text ?? '',
          karanExplanation: activeQuestion.karanExplanation,
          inSessionDueIn: 3,
          intervalDays: 1,
          nextReviewIso: new Date(Date.now() + 86400_000).toISOString(),
          consecutiveCorrectOnReview: 0,
          resolved: false,
        };
        nextMistakes.unshift(rec);
        void saveMistake(rec);
      } else {
        void replaceAllMistakes(nextMistakes);
      }
      setMistakes(nextMistakes);

      setProgress((prev) => {
        const existingTopic = prev.topics[activeQuestion.topicId] ?? {
          topicId: activeQuestion.topicId,
          completedLevels: 0,
          correctCount: 0,
          wrongCount: 0,
          consecutiveCleanPasses: 0,
          mastered: false,
          lastPlayedIso: null,
          angleStats: {
            1: { correct: 0, total: 0 },
            2: { correct: 0, total: 0 },
            3: { correct: 0, total: 0 },
            4: { correct: 0, total: 0 },
            5: { correct: 0, total: 0 },
            6: { correct: 0, total: 0 },
            7: { correct: 0, total: 0 },
          },
        };
        const prevAngle = existingTopic.angleStats[activeQuestion.angle] ?? {
          correct: 0,
          total: 0,
        };
        const newClean = isCorrect ? existingTopic.consecutiveCleanPasses + 1 : 0;
        const newStreak = isCorrect ? prev.currentStreak + 1 : 0;
        const nextMasteredRules = isCorrect
          ? Array.from(new Set([...(prev.masteredRuleIds ?? []), ...activeQuestion.ruleIds]))
          : (prev.masteredRuleIds ?? []);
        const prevMasteredCurated = prev.masteredCuratedIds ?? [];
        const nextMasteredCurated =
          isCorrect &&
          activeQuestion.curatedQuestionId &&
          !prevMasteredCurated.includes(activeQuestion.curatedQuestionId)
            ? [...prevMasteredCurated, activeQuestion.curatedQuestionId]
            : prevMasteredCurated;

        const updated: UserProgressState = {
          ...prev,
          totalQuestionsAnswered: prev.totalQuestionsAnswered + 1,
          totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
          currentStreak: newStreak,
          bestStreak: Math.max(prev.bestStreak, newStreak),
          masteredRuleIds: nextMasteredRules,
          masteredCuratedIds: nextMasteredCurated,
          topics: {
            ...prev.topics,
            [activeQuestion.topicId]: {
              ...existingTopic,
              completedLevels: existingTopic.completedLevels + (isCorrect ? 1 : 0),
              correctCount: existingTopic.correctCount + (isCorrect ? 1 : 0),
              wrongCount: existingTopic.wrongCount + (isCorrect ? 0 : 1),
              consecutiveCleanPasses: newClean,
              mastered: existingTopic.mastered || newClean >= 2,
              lastPlayedIso: new Date().toISOString(),
              angleStats: {
                ...existingTopic.angleStats,
                [activeQuestion.angle]: {
                  correct: prevAngle.correct + (isCorrect ? 1 : 0),
                  total: prevAngle.total + 1,
                },
              },
            },
          },
        };
        void saveUserProgress(updated);
        return updated;
      });
    },
    [activeQuestion, selectedOptionId, mode, showStudyChart, mistakes]
  );

  const handleNextAfterAnswer = useCallback(() => {
    setSelectedOptionId(null);
    setPinpointFeedback(null);
    setToolsUsedThisScenario([]);
    setMistakeHighlightTime(null);
    setShowSmcOverlay(false);

    if (mode === 'MODE_B_REPLAY') {
      setReplayPauseQuestion(null);
      setReplayPauseReason(null);
      return;
    }

    if (retestQuestion) {
      setRetestQuestion(null);
      return;
    }

    if (studyDeckIndex + 1 < studyDeck.length) {
      setStudyDeckIndex((i) => i + 1);
    } else {
      setStudyDeckCompleted(true);
    }
  }, [mode, retestQuestion, studyDeckIndex, studyDeck.length]);

  const handleRestartDeck = useCallback(() => {
    setStudyDeckIndex(0);
    setStudyDeckCompleted(false);
    setRetestQuestion(null);
    setSelectedOptionId(null);
    setPinpointFeedback(null);
    setToolsUsedThisScenario([]);
    setMistakeHighlightTime(null);
    setShowSmcOverlay(false);
  }, []);

  const revealGhostFromValidation = useCallback(
    (v: DrawingValidationResult, announce = true): boolean => {
      const fixTool = v.actualCorrectTool ?? v.correctedTool;
      const hasBox =
        v.suggestedTop !== null &&
        v.suggestedTop !== undefined &&
        v.suggestedBottom !== null &&
        v.suggestedBottom !== undefined;

      if (hasBox) {
        const top = Number(v.suggestedTop!.toFixed(2));
        const bottom = Number(v.suggestedBottom!.toFixed(2));
        const boxTool: DrawingToolType =
          fixTool === 'FVG_BOX' || fixTool === 'OB_BOX' ? fixTool : 'OB_BOX';
        const ghost: ChartDrawing = {
          id: `ghost_${Date.now()}`,
          tool: boxTool,
          price: top,
          price2: bottom,
          time: v.suggestedTime ?? currentBar?.time,
          isSuggestedGhost: true,
          isValid: true,
          label: `Sahi Jagah · ${v.suggestedLabel ?? `${bottom}–${top}`}`,
          color: '#16A34A',
        };
        setDrawings((prev) => [...prev.filter((p) => !p.isSuggestedGhost), ghost]);
        if (announce) {
          showToast(
            `Sahi ${boxTool === 'OB_BOX' ? 'OB' : 'FVG'} box (${bottom}–${top}) chart par green me dikha diya gaya hai.`
          );
        }
        return true;
      }

      if (v.suggestedPrice !== null) {
        const sugP = Number(v.suggestedPrice.toFixed(2));
        const ghost: ChartDrawing = {
          id: `ghost_${Date.now()}`,
          tool: fixTool === 'NONE' ? 'HLINE' : fixTool,
          price: sugP,
          time: v.suggestedTime ?? currentBar?.time,
          isSuggestedGhost: true,
          isValid: true,
          label: `Sahi Jagah · ${v.suggestedLabel ?? sugP}`,
          color: '#16A34A',
        };
        setDrawings((prev) => [...prev.filter((p) => !p.isSuggestedGhost), ghost]);
        if (announce) {
          showToast(`Sahi jagah (${v.suggestedLabel ?? sugP}) chart par green me dikha di gayi hai.`);
        }
        return true;
      }
      return false;
    },
    [currentBar, showToast]
  );

  // Interactive Drawing Validation & 5-Attempt Coaching (supports 2-click OB/FVG rectangle boxes + Bull/Bear direction!)
  const handleAddDrawing = useCallback(
    (drw: ChartDrawing) => {
      if (drw.tool === 'NONE') return;
      const isZoneBox = drw.tool === 'OB_BOX' || drw.tool === 'FVG_BOX';
      const isPosBox = drw.tool === 'LONG_POS' || drw.tool === 'SHORT_POS';
      const maxGate = mode === 'MODE_A_MASTERY' ? activeLectureOrder : 13;
      const isPracticeMode = mode === 'MODE_LIVE_PRACTICE' || mode === 'MODE_B_REPLAY';
      const effectiveDir: MappingDirection = DIRECTIONAL_TOOLS.has(drw.tool)
        ? mappingDirection
        : 'AUTO';

      const expectedTarget: ExpectedMappingTarget | null = activeSpeakerEvent
        ? {
            tool: activeSpeakerEvent.tool,
            price: activeSpeakerEvent.price,
            top: activeSpeakerEvent.top,
            bottom: activeSpeakerEvent.bottom,
            time: activeSpeakerEvent.candleTime,
            direction: activeSpeakerEvent.direction,
            label: activeSpeakerEvent.targetLabel,
            category: activeSpeakerEvent.category,
            ruleName: activeSpeakerEvent.ruleName,
            hintHinglish: activeSpeakerEvent.ruleHintHinglish,
          }
        : null;

      const validation = validateUserChartDrawing(
        drw.tool,
        drw.price,
        smcAnalysis,
        currentBar?.close ?? drw.price,
        {
          maxLectureLevel: maxGate,
          clickedTime: drw.time,
          price2: isZoneBox ? drw.price2 : undefined,
          targetRr,
          expectedDirection: effectiveDir,
          expectedTarget,
        }
      );
      setDrawingCoachFeedback(validation);
      setSelfAuditMsg(null);

      if (isPosBox) {
        setPostMortemSeed({
          direction: drw.tool === 'LONG_POS' ? 'LONG' : 'SHORT',
          entryPrice: Number(drw.price.toFixed(2)),
          slPrice: validation.slPrice,
          tpPrice: validation.tpPrice,
          seq: Date.now(),
        });
      }

      const attemptKey = activeSpeakerEvent
        ? activeSpeakerEvent.id
        : `SELF:${timeframe}:${currentBar?.time ?? 0}:${drw.tool}:${effectiveDir}`;

      if (!validation.accepted) {
        const dirTag =
          effectiveDir === 'BULL' ? 'Bull ' : effectiveDir === 'BEAR' ? 'Bear ' : '';
        const dropPriorTransient = (prev: ChartDrawing[]) =>
          isPracticeMode ? prev.filter((p) => !(p.isValid === false && p.tool === drw.tool)) : prev;

        if (isPosBox && validation.slPrice !== undefined && validation.tpPrice !== undefined) {
          setDrawings((prev) => [
            ...prev.filter((p) => p.tool !== 'LONG_POS' && p.tool !== 'SHORT_POS'),
            {
              ...drw,
              price: validation.normalizedPrice,
              price2: validation.slPrice,
              tpPrice: validation.tpPrice,
              rrRatio: validation.rrRatio,
              isValid: false,
              label: validation.label,
              color: '#F23645',
            },
          ]);
        } else if (isZoneBox && drw.price2 !== undefined) {
          setDrawings((prev) => [
            ...dropPriorTransient(prev),
            {
              ...drw,
              direction: effectiveDir === 'AUTO' ? undefined : effectiveDir,
              isValid: false,
              label: `${dirTag}${drw.tool === 'OB_BOX' ? 'OB' : 'FVG'} (Galat)`,
              color: '#F23645',
            },
          ]);
        } else {
          setDrawings((prev) => [
            ...dropPriorTransient(prev),
            {
              ...drw,
              direction: effectiveDir === 'AUTO' ? undefined : effectiveDir,
              isValid: false,
              label: `${dirTag}${drw.tool.replace('_MARK', '').replace('_BOX', '')} (Galat)`,
              color: '#F23645',
            },
          ]);
        }

        if (isPracticeMode) {
          const prevCount = mappingAttemptState?.key === attemptKey ? mappingAttemptState.count : 0;
          const nextCount = Math.min(MAX_MAPPING_ATTEMPTS, prevCount + 1);
          const hitLimit = nextCount >= MAX_MAPPING_ATTEMPTS;
          const alreadyRevealed =
            mappingAttemptState?.key === attemptKey && mappingAttemptState.revealed;
          setMappingAttemptState({
            key: attemptKey,
            count: nextCount,
            max: MAX_MAPPING_ATTEMPTS,
            revealed: hitLimit || alreadyRevealed,
          });
          const cat = validation.skillCategory ?? activeSpeakerEvent?.category;
          if (hitLimit && !alreadyRevealed) {
            revealGhostFromValidation(validation, false);
            if (cat && currentBar) {
              recordMappingOutcome(cat, 'FAIL_5', {
                mode: mode === 'MODE_LIVE_PRACTICE' ? 'SPEAKER' : 'SELF',
                timeframe,
                candleTime: currentBar.time,
                category: cat,
                ruleName:
                  validation.ruleName ??
                  activeSpeakerEvent?.ruleName ??
                  MAPPING_SKILL_META[cat].ruleName,
                userLabel: validation.label || drw.tool,
                expectedLabel:
                  validation.suggestedLabel ?? activeSpeakerEvent?.targetLabel ?? 'Chart level',
                expectedPrice:
                  validation.suggestedPrice ?? activeSpeakerEvent?.price ?? currentBar.close,
                expectedTop: validation.suggestedTop ?? activeSpeakerEvent?.top ?? undefined,
                expectedBottom:
                  validation.suggestedBottom ?? activeSpeakerEvent?.bottom ?? undefined,
                attemptsUsed: MAX_MAPPING_ATTEMPTS,
                noteHinglish: activeSpeakerEvent?.revealDetailHinglish ?? validation.messageHinglish,
              });
            }
            showToast(
              '5/5 galat — Sahi jagah chart par green me dikha di gayi hai aur Weak Area me note ho gaya.'
            );
            if (!activeSpeakerEvent) {
              setActiveTool('NONE');
            }
          } else if (!alreadyRevealed) {
            if (cat) {
              recordMappingOutcome(cat, 'WRONG_ATTEMPT');
            }
            const left = MAX_MAPPING_ATTEMPTS - nextCount;
            showToast(`WRONG (${nextCount}/${MAX_MAPPING_ATTEMPTS}) — ${left} mauke bache. Hint dekho aur dobara try karo.`);
          }
          // Keep activeTool armed during attempts 1–4 for fast retry!
          return;
        }

        setActiveTool('NONE');
        return;
      }

      const verifiedDrawing: ChartDrawing = {
        ...drw,
        price: isZoneBox && drw.price2 !== undefined ? drw.price : validation.normalizedPrice,
        price2: isZoneBox ? drw.price2 : isPosBox ? validation.slPrice : undefined,
        tpPrice: isPosBox ? validation.tpPrice : undefined,
        rrRatio: isPosBox ? validation.rrRatio : undefined,
        direction:
          validation.detectedDirection ?? (effectiveDir === 'AUTO' ? undefined : effectiveDir),
        isValid: true,
        label: validation.label,
        color: validation.color,
      };

      setDrawings((prev) => [
        ...(isPosBox
          ? prev.filter((p) => p.tool !== 'LONG_POS' && p.tool !== 'SHORT_POS')
          : prev
        ).filter((p) => !p.isSuggestedGhost && p.isValid !== false),
        verifiedDrawing,
      ]);
      setToolsUsedThisScenario((prev) => (prev.includes(drw.tool) ? prev : [...prev, drw.tool]));

      if (isPracticeMode && drw.tool !== 'HLINE') {
        const attemptsUsed =
          (mappingAttemptState?.key === attemptKey ? mappingAttemptState.count : 0) + 1;
        const cat = validation.skillCategory ?? activeSpeakerEvent?.category;
        if (cat) {
          recordMappingOutcome(cat, 'CORRECT');
        }
        setMappingAttemptState(null);
        if (activeSpeakerEvent) {
          const moreOnCandle = speakerQueue.length > 1;
          advanceSpeakerQueue('PASS', attemptsUsed);
          showToast(
            moreOnCandle
              ? 'Sahi! Is hi candle par agla SMC event mark karo.'
              : 'Shabaash! Sahi mark kiya — ab Next [→] ya Play [P] dabao.'
          );
          return;
        }
      }

      if (activeQuestion?.pinpointTarget) {
        const tgt = activeQuestion.pinpointTarget;
        const diff = Math.abs(verifiedDrawing.price - tgt.targetPrice);
        if (diff <= tgt.tolerance) {
          setPinpointFeedback({
            matched: true,
            messageHinglish: `Shabaash! Sahi ${tgt.label} ke paas mark kiya. Ab sahi option chuno.`,
          });
        } else {
          setPinpointFeedback({
            matched: false,
            messageHinglish: `Target ${tgt.label} se ${diff.toFixed(2)} pts door hai — dobara check karo.`,
          });
        }
      }
      setActiveTool('NONE');
    },
    [
      mode,
      activeLectureOrder,
      mappingDirection,
      activeSpeakerEvent,
      smcAnalysis,
      currentBar,
      targetRr,
      timeframe,
      mappingAttemptState,
      revealGhostFromValidation,
      recordMappingOutcome,
      speakerQueue.length,
      advanceSpeakerQueue,
      activeQuestion,
      showToast,
    ]
  );

  const handleShowSuggestedSpot = useCallback(() => {
    const isPracticeMode = mode === 'MODE_LIVE_PRACTICE' || mode === 'MODE_B_REPLAY';
    let targetFeedback = drawingCoachFeedback;

    if (
      activeSpeakerEvent &&
      (!targetFeedback ||
        (targetFeedback.suggestedPrice === null &&
          (targetFeedback.suggestedTop === null || targetFeedback.suggestedTop === undefined)))
    ) {
      targetFeedback = {
        accepted: false,
        correctedTool: activeSpeakerEvent.tool,
        normalizedPrice: activeSpeakerEvent.price,
        label: activeSpeakerEvent.targetLabel,
        color: '#16A34A',
        ruleName: activeSpeakerEvent.ruleName,
        skillCategory: activeSpeakerEvent.category,
        detectedDirection: activeSpeakerEvent.direction,
        hintHinglish: activeSpeakerEvent.ruleHintHinglish,
        messageHinglish: activeSpeakerEvent.revealDetailHinglish,
        suggestedPrice: activeSpeakerEvent.price,
        suggestedTop: activeSpeakerEvent.top ?? null,
        suggestedBottom: activeSpeakerEvent.bottom ?? null,
        suggestedTime: activeSpeakerEvent.candleTime,
        suggestedLabel: activeSpeakerEvent.targetLabel,
      };
      setDrawingCoachFeedback(targetFeedback);
    }

    if (!targetFeedback) return;
    const shown = revealGhostFromValidation(targetFeedback, true);
    if (!shown) return;

    if (isPracticeMode && !(mappingAttemptState?.revealed)) {
      const attemptKey = activeSpeakerEvent
        ? activeSpeakerEvent.id
        : mappingAttemptState?.key ?? `SELF:${timeframe}:${currentBar?.time ?? 0}:${targetFeedback.correctedTool}`;
      const used = Math.max(1, mappingAttemptState?.key === attemptKey ? mappingAttemptState.count : 0);
      setMappingAttemptState({
        key: attemptKey,
        count: used,
        max: MAX_MAPPING_ATTEMPTS,
        revealed: true,
      });
      const cat = targetFeedback.skillCategory ?? activeSpeakerEvent?.category;
      if (cat && currentBar) {
        recordMappingOutcome(cat, 'EARLY_REVEAL', {
          mode: mode === 'MODE_LIVE_PRACTICE' ? 'SPEAKER' : 'SELF',
          timeframe,
          candleTime: currentBar.time,
          category: cat,
          ruleName: targetFeedback.ruleName ?? MAPPING_SKILL_META[cat].ruleName,
          userLabel: 'Early Reveal (Skip)',
          expectedLabel: targetFeedback.suggestedLabel ?? activeSpeakerEvent?.targetLabel ?? 'Chart level',
          expectedPrice: targetFeedback.suggestedPrice ?? activeSpeakerEvent?.price ?? currentBar.close,
          expectedTop: targetFeedback.suggestedTop ?? activeSpeakerEvent?.top ?? undefined,
          expectedBottom: targetFeedback.suggestedBottom ?? activeSpeakerEvent?.bottom ?? undefined,
          attemptsUsed: used,
          noteHinglish: targetFeedback.messageHinglish,
        });
      }
    }
  }, [
    mode,
    drawingCoachFeedback,
    activeSpeakerEvent,
    revealGhostFromValidation,
    mappingAttemptState,
    timeframe,
    currentBar,
    recordMappingOutcome,
  ]);

  // Keyboard Shortcuts (ArrowLeft, ArrowRight, Space, P, I/B/C/S/O/F/L/K, D)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (nav !== 'TERMINAL') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      const canUseChartShortcuts = mode !== 'MODE_A_MASTERY' || showStudyChart;

      if (canUseChartShortcuts) {
        if (key === 'i') {
          if (mode === 'MODE_A_MASTERY' && activeLectureOrder < 3) return;
          setActiveTool('IDM_MARK');
          return;
        }
        if (key === 'b') {
          if (mode === 'MODE_A_MASTERY' && activeLectureOrder < 3) return;
          setActiveTool('BOS_MARK');
          return;
        }
        if (key === 'c') {
          if (mode === 'MODE_A_MASTERY' && activeLectureOrder < 3) return;
          setActiveTool('CHOCH_MARK');
          return;
        }
        if (key === 's') {
          if (mode === 'MODE_A_MASTERY' && activeLectureOrder < 3) return;
          setActiveTool('SWEEP_MARK');
          return;
        }
        if (key === 'o') {
          if (mode === 'MODE_A_MASTERY' && activeLectureOrder < 4) return;
          setActiveTool('OB_BOX');
          return;
        }
        if (key === 'f') {
          if (mode === 'MODE_A_MASTERY' && activeLectureOrder < 4) return;
          setActiveTool('FVG_BOX');
          return;
        }
        if (key === 'l') {
          if (mode === 'MODE_A_MASTERY' && activeLectureOrder < 12) return;
          setActiveTool('LONG_POS');
          return;
        }
        if (key === 'k') {
          if (mode === 'MODE_A_MASTERY' && activeLectureOrder < 12) return;
          setActiveTool('SHORT_POS');
          return;
        }
        if (key === 'd' && l12ToolUnlocked) {
          setShowL12Overlay((v) => !v);
          return;
        }
        if (e.key === 'Escape') {
          setActiveTool('NONE');
          return;
        }
      }

      if (mode !== 'MODE_A_MASTERY') {
        if (e.key === 'ArrowRight' || e.code === 'Space') {
          e.preventDefault();
          stepReplayForward(false);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepReplayBackward();
        } else if (key === 'p') {
          e.preventDefault();
          togglePlayPause();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    nav,
    mode,
    showStudyChart,
    activeLectureOrder,
    l12ToolUnlocked,
    stepReplayForward,
    stepReplayBackward,
    togglePlayPause,
  ]);

  // Trade Simulator Handlers
  const handleExecuteTrade = (tr: SimulatedTrade) => {
    const next = [tr, ...trades];
    setTrades(next);
    void saveTrade(tr);
    if (tr.greedPenaltyApplied) {
      setProgress((prev) => {
        const updated: UserProgressState = {
          ...prev,
          discipline: {
            ...prev.discipline,
            greedPenaltiesCount: prev.discipline.greedPenaltiesCount + 1,
          },
        };
        void saveUserProgress(updated);
        return updated;
      });
      showToast('Overtrading penalty lag gayi (+3R daily target pehle hi pura ho chuka tha).');
    } else {
      showToast(
        `${tr.direction === 'LONG' ? 'BUY' : 'SELL'} ${tr.orderType} lag gaya @ ${tr.entryPrice.toFixed(2)} (${tr.lotSize} lot)`
      );
    }
  };

  const handlePartialClose = (tradeId: string, fractionToClose: number, label: string) => {
    if (!currentBar) return;
    let bookedMsg = '';
    const next = trades.map((tr) => {
      if (tr.id !== tradeId || tr.status !== 'OPEN' || tr.remainingFraction <= 0.1) return tr;
      const closePortion = Math.min(fractionToClose, Math.max(0, tr.remainingFraction - 0.1));
      if (closePortion <= 0) return tr;
      const riskDist = Math.max(0.01, Math.abs(tr.entryPrice - tr.initialStopLoss));
      const rNow =
        (tr.direction === 'LONG'
          ? currentBar.close - tr.entryPrice
          : tr.entryPrice - currentBar.close) / riskDist;
      const bookedR = Number((rNow * closePortion).toFixed(2));
      const bookedPnl = Number((bookedR * tr.riskDollars).toFixed(2));
      bookedMsg = `${label} book hua: ${bookedR >= 0 ? '+' : ''}${bookedR.toFixed(2)}R (${bookedPnl >= 0 ? '+' : ''}$${bookedPnl.toFixed(0)}).`;
      setProgress((prev) => {
        const newDayR = Number((prev.discipline.realizedR + bookedR).toFixed(2));
        const updated: UserProgressState = {
          ...prev,
          accountBalance: Number((prev.accountBalance + bookedPnl).toFixed(2)),
          discipline: {
            ...prev.discipline,
            realizedR: newDayR,
            dailyTargetLocked: newDayR >= 3.0,
          },
        };
        void saveUserProgress(updated);
        return updated;
      });
      return {
        ...tr,
        remainingFraction: Number((tr.remainingFraction - closePortion).toFixed(2)),
        realizedR: Number((tr.realizedR + bookedR).toFixed(2)),
        realizedPnlDollars: Number((tr.realizedPnlDollars + bookedPnl).toFixed(2)),
        tp1Hit: tr.tp1Hit || fractionToClose >= 0.5,
        tp2Hit: tr.tp2Hit || fractionToClose <= 0.25,
      };
    });
    setTrades(next);
    void replaceAllTrades(next);
    if (bookedMsg) showToast(bookedMsg);
  };

  const handleMoveSlBreakeven = (tradeId: string) => {
    const next = trades.map((tr) =>
      tr.id === tradeId ? { ...tr, stopLoss: tr.entryPrice, breakevenActive: true } : tr
    );
    setTrades(next);
    void replaceAllTrades(next);
    showToast('SL ab BE (Entry) par shift ho gaya — ab risk zero hai.');
  };

  const handleToggleTrailingSl = (tradeId: string) => {
    let nextState = false;
    const next = trades.map((tr) => {
      if (tr.id !== tradeId) return tr;
      nextState = !tr.trailingSlActive;
      return { ...tr, trailingSlActive: nextState };
    });
    setTrades(next);
    void replaceAllTrades(next);
    showToast(nextState ? 'Trailing SL ON ho gaya.' : 'Trailing SL OFF kar diya gaya.');
  };

  const handleCancelPendingOrder = (tradeId: string) => {
    const next = trades.filter((tr) => tr.id !== tradeId);
    setTrades(next);
    void replaceAllTrades(next);
    showToast('Pending Limit order cancel kar diya gaya.');
  };

  const handleCloseTradeMarket = (tradeId: string) => {
    if (!currentBar) return;
    let deltaPnl = 0;
    let deltaR = 0;
    const next = trades.map((tr) => {
      if (tr.id !== tradeId || tr.status === 'CLOSED') return tr;
      const riskDist = Math.max(0.01, Math.abs(tr.entryPrice - tr.initialStopLoss));
      const rNow =
        ((tr.direction === 'LONG'
          ? currentBar.close - tr.entryPrice
          : tr.entryPrice - currentBar.close) /
          riskDist) *
        tr.remainingFraction;
      const pnl = Number((rNow * tr.riskDollars).toFixed(2));
      deltaPnl += pnl;
      deltaR += rNow;
      return {
        ...tr,
        status: 'CLOSED' as const,
        closedAtIso: new Date().toISOString(),
        remainingFraction: 0,
        realizedR: Number((tr.realizedR + rNow).toFixed(2)),
        realizedPnlDollars: Number((tr.realizedPnlDollars + pnl).toFixed(2)),
        exitReason: 'Manual Market Close',
      };
    });
    setTrades(next);
    void replaceAllTrades(next);
    setProgress((prev) => {
      const consec = deltaR < 0 ? prev.discipline.consecutiveLosses + 1 : 0;
      const cooldownUntilMs = consec >= 2 ? Date.now() + 60_000 : prev.discipline.cooldownUntilMs;
      const newDayR = Number((prev.discipline.realizedR + deltaR).toFixed(2));
      const updated: UserProgressState = {
        ...prev,
        accountBalance: Number((prev.accountBalance + deltaPnl).toFixed(2)),
        discipline: {
          ...prev.discipline,
          realizedR: newDayR,
          consecutiveLosses: consec >= 2 ? 0 : consec,
          cooldownUntilMs,
          dailyTargetLocked: newDayR >= 3.0,
        },
      };
      void saveUserProgress(updated);
      return updated;
    });
    showToast(
      `Trade market par close hua: ${deltaR >= 0 ? '+' : ''}${deltaR.toFixed(2)}R (${deltaPnl >= 0 ? '+' : ''}$${deltaPnl.toFixed(0)}).`
    );
  };

  const handleResetTradingDay = () => {
    setProgress((prev) => {
      const updated: UserProgressState = {
        ...prev,
        discipline: {
          ...prev.discipline,
          sessionDate: toIstDateStr(Math.floor(Date.now() / 1000)),
          realizedR: 0,
          consecutiveLosses: 0,
          cooldownUntilMs: null,
          dailyTargetLocked: false,
        },
      };
      void saveUserProgress(updated);
      return updated;
    });
    showToast('Naya Trading Din shuru hua — Daily +3R Lock aur Loss Streak reset ho gaya.');
  };

  const handleUpdateDemoBalance = (newCapital: number) => {
    const clean = Math.min(1000000, Math.max(100, Math.round(newCapital)));
    setProgress((prev) => {
      const updated: UserProgressState = {
        ...prev,
        propFirmAccountSize: clean,
        accountBalance: clean,
        discipline: {
          ...prev.discipline,
          realizedR: 0,
          consecutiveLosses: 0,
          cooldownUntilMs: null,
          dailyTargetLocked: false,
        },
      };
      void saveUserProgress(updated);
      return updated;
    });
    showToast(`Demo Money $${clean.toLocaleString('en-US')} par set ho gaya.`);
  };

  // Signal Practice Handlers
  const handleAutoPlaceSignalBox = (dir: 'LONG' | 'SHORT') => {
    if (!currentBar) return;
    const tool: DrawingToolType = dir === 'LONG' ? 'LONG_POS' : 'SHORT_POS';
    const rec = buildRecommendedPositionLevels(dir, currentBar.close, smcAnalysis, targetRr);
    const validation = validateUserChartDrawing(
      tool,
      currentBar.close,
      smcAnalysis,
      currentBar.close,
      { maxLectureLevel: 13, clickedTime: currentBar.time, targetRr }
    );
    const slPrice = validation.slPrice ?? rec.slPrice;
    const tpPrice = validation.tpPrice ?? rec.tpPrice;
    const rrRatio = validation.rrRatio ?? rec.rrRatio;
    const newBox: ChartDrawing = {
      id: `sig_box_${Date.now()}`,
      tool,
      price: validation.normalizedPrice ?? Number(currentBar.close.toFixed(2)),
      price2: slPrice,
      tpPrice,
      rrRatio,
      isValid: validation.accepted,
      time: currentBar.time,
      label: validation.label || `${dir} Signal Box`,
      color: validation.accepted ? '#089981' : '#F23645',
    };
    setDrawings((prev) => [
      ...prev.filter((p) => p.tool !== 'LONG_POS' && p.tool !== 'SHORT_POS'),
      newBox,
    ]);
    setDrawingCoachFeedback(validation);
    setPostMortemSeed({
      direction: dir,
      entryPrice: newBox.price,
      slPrice,
      tpPrice,
      seq: Date.now(),
    });
  };

  const handleLockAndVerifySignal = () => {
    if (!signalPendingCall || signalOutcome?.locked) return;
    const placedBox = drawings.find((d) => d.tool === 'LONG_POS' || d.tool === 'SHORT_POS') ?? null;
    if ((signalPendingCall === 'BUY' || signalPendingCall === 'SELL') && !placedBox) {
      showToast('Pehle chart par BUY/SELL Position Box lagao.');
      return;
    }
    const truth = evaluateSpeakerSignalTruth(smcAnalysis, htfFractalSummary);
    const passed = signalPendingCall === truth.expectedSignal;

    let outcomeLabel = '';
    let outcomeDetailHinglish = '';
    if (signalPendingCall === 'WAIT') {
      outcomeLabel = passed ? 'TRAP AVOIDED' : 'MISSED VALID SETUP';
      outcomeDetailHinglish = passed
        ? 'Shabaash! Aapne trap ko pehchan kar capital bacha liya.'
        : `Yahan real ${truth.expectedSignal} setup ready tha — future candles play karke dekho.`;
    } else if (passed) {
      outcomeLabel = 'LOCKED · SIMULATE OUTCOME';
      outcomeDetailHinglish =
        'Signal verified! Ab "Play Next 15 Future Candles" dabao aur TP/SL outcome dekho.';
    } else {
      outcomeLabel = 'TRAP ENTRY WARNING';
      outcomeDetailHinglish = `Rulebook ke hisaab se yahan "${truth.expectedSignal}" banta tha — future candles play karke dekho.`;
    }

    setIsPlaying(false);
    setSignalOverlayOn(true);
    setSignalOutcome({
      locked: true,
      userCall: signalPendingCall,
      passed,
      lockedTruth: truth,
      futureBarsPlayed: 0,
      outcomeLabel,
      outcomeDetailHinglish,
      rResult: 0,
    });

    setProgress((prev) => {
      const prevStats = prev.signalStats ?? {
        totalSignals: 0,
        correctSignals: 0,
        trapsAvoided: 0,
        netSignalR: 0,
      };
      const updated: UserProgressState = {
        ...prev,
        signalStats: {
          totalSignals: prevStats.totalSignals + 1,
          correctSignals: prevStats.correctSignals + (passed ? 1 : 0),
          trapsAvoided:
            prevStats.trapsAvoided + (passed && truth.expectedSignal === 'WAIT' ? 1 : 0),
          netSignalR: prevStats.netSignalR,
        },
      };
      void saveUserProgress(updated);
      return updated;
    });
  };

  const handlePlaySignalOutcomeBars = () => {
    if (!signalOutcome?.locked || currentTfCandles.length === 0) return;
    const stepCount = Math.min(15, currentTfCandles.length - 1 - replayIndex);
    if (stepCount <= 0) {
      showToast('Is timeframe ka future data khatam ho gaya hai.');
      return;
    }
    const placedBox = drawings.find((d) => d.tool === 'LONG_POS' || d.tool === 'SHORT_POS') ?? null;
    const startK = replayIndex + 1;
    const endK = replayIndex + stepCount;

    let nextR = signalOutcome.rResult;
    let nextLabel = signalOutcome.outcomeLabel;
    let nextDetail = signalOutcome.outcomeDetailHinglish;

    if (
      placedBox &&
      placedBox.price2 !== undefined &&
      placedBox.tpPrice !== undefined &&
      nextR === 0
    ) {
      const isLong = placedBox.tool === 'LONG_POS';
      for (let k = startK; k <= endK; k++) {
        const b = currentTfCandles[k];
        const hitSl = isLong ? b.low <= placedBox.price2 : b.high >= placedBox.price2;
        const hitTp = isLong ? b.high >= placedBox.tpPrice : b.low <= placedBox.tpPrice;
        if (hitSl) {
          nextR = -1;
          nextLabel = 'SL HIT -1.0R';
          nextDetail = `Price ne SL (${placedBox.price2.toFixed(2)}) hit kiya.`;
          break;
        }
        if (hitTp) {
          nextR = placedBox.rrRatio ?? targetRr;
          nextLabel = `TP HIT +${nextR.toFixed(1)}R`;
          nextDetail = `Target TP (${placedBox.tpPrice.toFixed(2)}) hit hua (+${nextR.toFixed(1)}R).`;
          break;
        }
      }
      if (nextR !== 0) {
        setProgress((prev) => {
          const prevStats = prev.signalStats ?? {
            totalSignals: 0,
            correctSignals: 0,
            trapsAvoided: 0,
            netSignalR: 0,
          };
          const updated: UserProgressState = {
            ...prev,
            signalStats: {
              ...prevStats,
              netSignalR: Number((prevStats.netSignalR + nextR).toFixed(2)),
            },
          };
          void saveUserProgress(updated);
          return updated;
        });
      }
    } else if (signalOutcome.userCall === 'WAIT') {
      nextLabel = signalOutcome.passed ? 'TRAP AVOIDED · SAVED' : 'FUTURE BARS PLAYED';
    }

    setReplayIndex(endK);
    if (endK > replayRangeEnd) {
      setReplayRangeEnd(endK);
      setReplayToDate(toIstDateStr(currentTfCandles[endK].time));
      setReplayToTime(toIstTimeStr(currentTfCandles[endK].time));
    }
    setSignalOutcome({
      ...signalOutcome,
      futureBarsPlayed: signalOutcome.futureBarsPlayed + stepCount,
      outcomeLabel: nextLabel,
      outcomeDetailHinglish: nextDetail,
      rResult: nextR,
    });
  };

  const handleNextSignalSetup = (kind: 'ANY' | 'VALID' | 'TRAP') => {
    const bars = currentTfCandles.length >= 100 ? currentTfCandles : candlesByTf.M15;
    const activeTf: Timeframe = currentTfCandles.length >= 100 ? timeframe : 'M15';
    if (bars.length < 100) {
      showToast('Signal Drill ke liye kam se kam 100 candles ka CSV upload karo.');
      return;
    }
    if (activeTf !== timeframe) setTimeframe(activeTf);

    const minI = 60;
    const maxI = bars.length - 45;
    const candidates: number[] = [];
    for (let i = minI; i <= maxI; i += 6) {
      if (Math.abs(i - replayIndex) > 12) candidates.push(i);
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    let chosenIdx = candidates[0] ?? minI;
    for (let k = 0; k < Math.min(candidates.length, 40); k++) {
      const idx = candidates[k];
      const sl = bars.slice(Math.max(0, idx - 200), idx + 1);
      const smc = analyzeSmcSlice(sl);
      const barTime = bars[idx].time;
      const d1Sl = sliceUpToTime(candlesByTf.D1, barTime, 60);
      const h1Sl = sliceUpToTime(candlesByTf.H1, barTime, 80);
      const truth = evaluateSpeakerSignalTruth(smc, {
        d1Bias: d1Sl.length >= 8 ? analyzeSmcSlice(d1Sl).bias : 'NEUTRAL',
        h1Bias: h1Sl.length >= 8 ? analyzeSmcSlice(h1Sl).bias : 'NEUTRAL',
      });
      if (kind === 'VALID' && (truth.expectedSignal === 'BUY' || truth.expectedSignal === 'SELL')) {
        chosenIdx = idx;
        break;
      }
      if (
        kind === 'TRAP' &&
        truth.expectedSignal === 'WAIT' &&
        (smc.inKillzone || smc.slowInducementWarning || smc.primeTool.signal !== 'NEUTRAL')
      ) {
        chosenIdx = idx;
        break;
      }
      if (kind === 'ANY' && smc.inKillzone) {
        chosenIdx = idx;
        break;
      }
    }

    const rStart = Math.max(0, chosenIdx - 140);
    const rEnd = Math.min(bars.length - 1, chosenIdx + 90);
    setIsPlaying(false);
    setRangeEmpty(false);
    setReplayRangeStart(rStart);
    setReplayRangeEnd(rEnd);
    setReplayIndex(chosenIdx);
    setReplayFromDate(toIstDateStr(bars[rStart].time));
    setReplayFromTime(toIstTimeStr(bars[rStart].time));
    setReplayToDate(toIstDateStr(bars[rEnd].time));
    setReplayToTime(toIstTimeStr(bars[rEnd].time));
    setSignalPendingCall(null);
    setSignalOutcome(null);
    setSignalOverlayOn(false);
    setDrawings([]);
    setDrawingCoachFeedback(null);
    setPostMortemOverlay(null);
    setActiveTool('NONE');
    showToast(`Naya Blind Signal Setup load hua (${toIstShortLabel(bars[chosenIdx].time)}).`);
  };

  // Curriculum / Mistake Log Launchers
  const startTopicDrill = useCallback(
    (topic: TopicEntry) => {
      const isGrand = topic.id === GRAND_SYNTHESIS_TOPIC.id;
      const lecCode = isGrand ? 'GRAND' : topic.lectureIntroduced;
      selectStudyLecture(lecCode, isGrand ? null : topic.id);
      setMode('MODE_A_MASTERY');
      setSidebarTab('RULES');
      setNav('TERMINAL');
    },
    [selectStudyLecture]
  );

  const drillSpecificMistake = useCallback(
    (rec: MistakeLogRecord) => {
      const matchedCurated =
        curriculum.curatedQuestions.find((cq) => cq.prompt === rec.prompt) ??
        curriculum.curatedQuestions.find(
          (cq) => cq.topicId === rec.topicId && rec.ruleIds.some((r) => cq.ruleIds.includes(r))
        ) ??
        curriculum.curatedQuestions.find((cq) => cq.lecture === rec.lecture) ??
        null;

      setMode('MODE_A_MASTERY');
      setSidebarTab('RULES');
      setNav('TERMINAL');
      setStudyLectureCode(rec.lecture);
      setStudyTopicId(null);
      setStudyDeckCompleted(false);
      setSelectedOptionId(null);
      setPinpointFeedback(null);
      setMistakeHighlightTime(null);
      setShowSmcOverlay(false);

      if (matchedCurated) {
        const ord = getLectureNumericOrder(matchedCurated.lecture);
        const canChart = ord >= 3 && currentTfCandles.length >= 30;
        setShowStudyChart(canChart);
        setRetestQuestion(
          buildCuratedDeckQuestion({
            curated: matchedCurated,
            indexInDeck: 1,
            totalInDeck: 1,
            curriculum,
            timeframe,
            candles: canChart ? currentTfCandles : [],
            isRetest: true,
            originalMistakeId: rec.recordId,
          })
        );
        return;
      }

      const tfBars = candlesByTf[rec.timeframe]?.length
        ? candlesByTf[rec.timeframe]
        : currentTfCandles;
      if (tfBars.length >= 25) {
        const topic = curriculum.topicById.get(rec.topicId) ?? GRAND_SYNTHESIS_TOPIC;
        const idxMatch = tfBars.findIndex((c) => c.time >= rec.candleTimestamp);
        setRetestQuestion(
          generateSituationalQuestion({
            topic,
            levelNumber: 1,
            candles: tfBars,
            timeframe: rec.timeframe,
            curriculum,
            candlesByTf,
            lockTimeframe: true,
            forcedCandleIndex: idxMatch >= 25 ? idxMatch : undefined,
            forcedAngle: rec.angle,
            isRetest: true,
            originalMistakeId: rec.recordId,
          })
        );
        return;
      }

      showToast(`${rec.lecture} ke Study deck me is rule ko dobara practice karo.`);
    },
    [curriculum, currentTfCandles, timeframe, candlesByTf, showToast]
  );

  // Backup & Custom Lecture Handlers
  const handleExportBackup = () => {
    const payload = createProgressBackupPayload(progress, mistakes, trades, customLectures);
    downloadProgressBackupJson(payload);
    showToast('Progress Backup (.json) download ho gaya.');
  };

  const handleImportBackupFile = async (file: File): Promise<string> => {
    const text = await file.text();
    const parsed = validateProgressBackupJson(JSON.parse(text));
    setProgress(parsed.USER_PROGRESS);
    setMistakes(parsed.MISTAKE_DATABASE);
    setTrades(parsed.TRADING_JOURNAL);
    await saveUserProgress(parsed.USER_PROGRESS);
    await replaceAllMistakes(parsed.MISTAKE_DATABASE);
    await replaceAllTrades(parsed.TRADING_JOURNAL);
    if (Array.isArray(parsed.CUSTOM_LECTURES)) {
      for (const m of parsed.CUSTOM_LECTURES) {
        await saveCustomLecture(m);
      }
      setCustomLectures(parsed.CUSTOM_LECTURES);
    }
    return `Backup (${parsed.exportedAtIso.slice(0, 10)}) restore ho gaya — ${parsed.TRADING_JOURNAL.length} trades aur ${parsed.MISTAKE_DATABASE.length} mistake logs wapas aa gaye.`;
  };

  const handleImportCustomLecture = async (mod: CustomLectureModule) => {
    await saveCustomLecture(mod);
    const all = await loadCustomLectures();
    setCustomLectures(all);
  };

  const switchMode = (nextMode: TrainingMode) => {
    setMode(nextMode);
    setIsPlaying(false);
    setActiveTool('NONE');
    setMappingDirection('AUTO');
    setReplayPauseQuestion(null);
    setReplayPauseReason(null);
    setSelectedOptionId(null);
    setPinpointFeedback(null);
    setDrawings([]);
    clearSpeakerState();
    setPostMortemOverlay(null);
    setSignalPendingCall(null);
    setSignalOutcome(null);
    setSignalOverlayOn(false);
    if (nextMode === 'MODE_LIVE_PRACTICE') {
      seenSpeakerEventIdsRef.current.clear();
      setSpeakerEventLog([]);
      if (replayIndex > replayRangeStart) {
        seedInitialSeenEventIds(smcAnalysis, seenSpeakerEventIdsRef.current);
        prevSpeakerSmcRef.current = smcAnalysis;
      }
      setSidebarTab('RULES');
      setShowSmcOverlay(false);
    } else if (nextMode === 'MODE_A_MASTERY') {
      setSidebarTab('RULES');
      setShowSmcOverlay(false);
    }
  };

  const accuracyPct =
    progress.totalQuestionsAnswered > 0
      ? Math.round((progress.totalCorrect / progress.totalQuestionsAnswered) * 100)
      : 0;

  const rangeTotal = rangeEmpty || currentTfCandles.length === 0 ? 0 : Math.max(1, replayRangeEnd - replayRangeStart + 1);
  const candlePosInRange = rangeTotal === 0 ? 0 : Math.max(1, Math.min(rangeTotal, replayIndex - replayRangeStart + 1));

  const effectiveAutoDrawLevel =
    mode === 'MODE_A_MASTERY'
      ? showSmcOverlay || selectedOptionId !== null
        ? 6
        : 0
      : mode === 'MODE_SIGNAL_PRACTICE'
        ? signalOverlayOn || Boolean(signalOutcome?.locked)
          ? 6
          : 0
        : showSmcOverlay
          ? 6
          : 0;

  const isReplayMode = mode !== 'MODE_A_MASTERY';

  // Pull & merge current-date live candles from active Google Sheet directly into Replay Mode (RAM-only)
  const handleSyncLiveSheetIntoReplay = useCallback(
    async (cfgOverride?: LiveFeedConfig, selectTodayRange = false, silent = false) => {
      const cfg = cfgOverride ?? activeLiveFeedConfig;
      if (!cfg || validateLiveFeedConfig(cfg) !== null) {
        if (!silent) showToast('Pehle Live tab me apni Google Sheet connect karo.');
        return;
      }
      const symLabel = normalizeLiveSymbol(cfg.symbol) || 'Live';
      setReplayLiveSyncing(true);
      try {
        const res = await fetchLiveCandlesOnce(cfg, false);
        setLiveReplayCandlesByTf(res.byTf);
        const nowSec = Math.floor(Date.now() / 1000);
        setReplayLiveSyncedLabel(`${toIstTimeStr(nowSec, false)} IST`);

        const nextMerged = mergeLiveCandlesWithOffline(candlesByTf, res.byTf);
        const preferOrder: Timeframe[] = ['M5', 'M15', 'H1', 'M1', 'H4', 'D1'];
        const targetTf: Timeframe =
          nextMerged[timeframe].length > 0
            ? timeframe
            : preferOrder.find((tf) => nextMerged[tf].length > 0) ?? timeframe;
        const targetBars = nextMerged[targetTf];
        if (targetTf !== timeframe) {
          setTimeframe(targetTf);
        }

        if (targetBars.length === 0) {
          if (!silent) showToast(`Google Sheet me koi valid ${symLabel} candle nahi mili.`);
          return;
        }

        const todaySlice = filterCurrentIstDateCandles(targetBars, nowSec);
        if (selectTodayRange || rangeEmpty || currentTfCandles.length === 0) {
          const idx = findIstRangeIndices(targetBars, todaySlice.dateIst, '00:00', todaySlice.dateIst, '23:59');
          if (!idx.empty) {
            setIsPlaying(false);
            setReplayFromDate(todaySlice.dateIst);
            setReplayFromTime('00:00');
            setReplayToDate(todaySlice.dateIst);
            setReplayToTime('23:59');
            setReplayRangeStart(idx.start);
            setReplayRangeEnd(idx.end);
            setReplayIndex(idx.start);
            setRangeEmpty(false);
            setDrawings([]);
            clearSpeakerState();
            if (!silent) {
              showToast(
                `Live ${symLabel} ${targetTf} synced (${todaySlice.dateIst} · ${idx.end - idx.start + 1} candles) · Candle 1 se shuru!`
              );
            }
          }
        } else {
          // Extend active range up to latest live bar without rewinding user's current replay candle
          const anchorTime = currentTfCandles[replayIndex]?.time ?? null;
          const isViewingToday = replayToDate === todaySlice.dateIst;
          const nextToDate = isViewingToday ? todaySlice.dateIst : replayToDate || todaySlice.dateIst;
          const nextToTime = isViewingToday ? '23:59' : replayToTime || '23:59';
          const idx = findIstRangeIndices(
            targetBars,
            replayFromDate || todaySlice.dateIst,
            replayFromTime || '00:00',
            nextToDate,
            nextToTime
          );
          if (!idx.empty) {
            setReplayToDate(nextToDate);
            setReplayToTime(nextToTime);
            setReplayRangeStart(idx.start);
            setReplayRangeEnd(idx.end);
            if (anchorTime !== null) {
              const found = findLastIndexAtOrBefore(targetBars, anchorTime);
              if (found >= idx.start) {
                setReplayIndex(Math.min(idx.end, found));
              }
            }
          }
          if (!silent) {
            showToast(
              `Live ${symLabel} ${targetTf} updated (${todaySlice.dateIst} · latest bar included, RAM-only).`
            );
          }
        }
      } catch (err) {
        if (!silent) {
          showToast(err instanceof Error ? err.message : 'Live sheet replay sync fail hua.');
        }
      } finally {
        setReplayLiveSyncing(false);
      }
    },
    [
      activeLiveFeedConfig,
      candlesByTf,
      clearSpeakerState,
      currentTfCandles,
      rangeEmpty,
      replayFromDate,
      replayFromTime,
      replayIndex,
      replayToDate,
      replayToTime,
      showToast,
      timeframe,
    ]
  );

  const handleReplayTodayWithLive = useCallback(
    (cfg: LiveFeedConfig, byTf: Record<LiveTimeframe, Candle[]>) => {
      setActiveLiveFeedConfig(cfg);
      setLiveReplayCandlesByTf(byTf);
      const nowSec = Math.floor(Date.now() / 1000);
      setReplayLiveSyncedLabel(`${toIstTimeStr(nowSec, false)} IST`);

      const nextMerged = mergeLiveCandlesWithOffline(candlesByTf, byTf);
      const preferOrder: Timeframe[] = ['M5', 'M15', 'H1', 'M1', 'H4', 'D1'];
      const targetTf: Timeframe =
        (byTf[timeframe]?.length ?? 0) > 0
          ? timeframe
          : preferOrder.find((tf) => (byTf[tf]?.length ?? 0) > 0) ?? 'M5';
      const targetBars = nextMerged[targetTf];
      const todaySlice = filterCurrentIstDateCandles(targetBars, nowSec);
      const idx = findIstRangeIndices(targetBars, todaySlice.dateIst, '00:00', todaySlice.dateIst, '23:59');

      setTimeframe(targetTf);
      switchMode('MODE_B_REPLAY');
      setNav('TERMINAL');
      const symLabel = normalizeLiveSymbol(cfg.symbol) || 'Live';
      if (!idx.empty) {
        setReplayFromDate(todaySlice.dateIst);
        setReplayFromTime('00:00');
        setReplayToDate(todaySlice.dateIst);
        setReplayToTime('23:59');
        setReplayRangeStart(idx.start);
        setReplayRangeEnd(idx.end);
        setReplayIndex(idx.start);
        setRangeEmpty(false);
        showToast(
          `Live ${symLabel} ${targetTf} (${todaySlice.dateIst} · ${idx.end - idx.start + 1} candles) Replay Mode me Candle 1 se load hua!`
        );
      } else {
        showToast(`Live ${symLabel} ${targetTf} loaded in Replay Mode.`);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [candlesByTf, showToast, timeframe]
  );

  // Auto-pull current-date live candles once when entering Replay while the Google Sheet feed is active
  useEffect(() => {
    if (
      nav === 'TERMINAL' &&
      isReplayMode &&
      activeLiveFeedConnected &&
      activeLiveFeedConfig &&
      !liveReplayCandlesByTf &&
      !replayLiveSyncing &&
      !replayAutoPulledRef.current
    ) {
      replayAutoPulledRef.current = true;
      void handleSyncLiveSheetIntoReplay(activeLiveFeedConfig, currentTfCandles.length === 0, true);
    }
  }, [
    activeLiveFeedConfig,
    activeLiveFeedConnected,
    currentTfCandles.length,
    handleSyncLiveSheetIntoReplay,
    isReplayMode,
    liveReplayCandlesByTf,
    nav,
    replayLiveSyncing,
  ]);

  // Optional auto-sync timer inside Replay Mode
  useEffect(() => {
    if (
      nav !== 'TERMINAL' ||
      !isReplayMode ||
      !replayLiveAutoSync ||
      !activeLiveFeedConfig ||
      activeLiveFeedConfig.refreshSec <= 0
    ) {
      return;
    }
    const id = window.setInterval(() => {
      void handleSyncLiveSheetIntoReplay(activeLiveFeedConfig, false, true);
    }, activeLiveFeedConfig.refreshSec * 1000);
    return () => window.clearInterval(id);
  }, [activeLiveFeedConfig, handleSyncLiveSheetIntoReplay, isReplayMode, nav, replayLiveAutoSync]);

  const showChartInStudy = mode === 'MODE_A_MASTERY' && showStudyChart;
  const availableMinDate =
    currentTfCandles.length > 0 ? toIstDateStr(currentTfCandles[0].time) : '';
  const availableMaxDate =
    currentTfCandles.length > 0
      ? toIstDateStr(currentTfCandles[currentTfCandles.length - 1].time)
      : '';

  const tfSourceOf = (tf: Timeframe) =>
    tfStats.find((s) => s.timeframe === tf)?.source ?? 'empty';

  const studyModeLabel = retestQuestion
    ? `${retestQuestion.lecture} · Mistake Re-Test`
    : studyLectureCode === 'GRAND'
      ? 'Ultimate · Sabhi Lectures'
      : studyTopicId
        ? `${studyLectureCode} · ${curriculum.topicById.get(studyTopicId)?.name ?? ''}`
        : `${studyLectureCode} Study Deck`;

  // Empty Chart Card (CSV-First OR Empty IST Date/Time Range)
  const chartEmptyState =
    currentTfCandles.length > 0 && rangeEmpty ? (
      <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm space-y-3">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-amber-50 text-amber-700">
          <FileSpreadsheet className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-900">
            Is IST Date/Time Range me koi candle nahi hai
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {timeframe} me available data:{' '}
            <strong className="font-mono text-slate-900">
              {toIstCompactDate(currentTfCandles[0].time)}
            </strong>{' '}
            se{' '}
            <strong className="font-mono text-slate-900">
              {toIstCompactDate(currentTfCandles[currentTfCandles.length - 1].time)}
            </strong>{' '}
            (IST).
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              const def = initDefaultRangeForTf(timeframe, currentTfCandles);
              if (def) showToast(`${timeframe} ka latest din (${def.fromDate}) Candle 1 se load hua.`);
            }}
            className="rounded-md bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            Latest Available Din Load Karo
          </button>
          <button
            type="button"
            onClick={() =>
              applyIstRange(
                toIstDateStr(currentTfCandles[0].time),
                toIstTimeStr(currentTfCandles[0].time),
                toIstDateStr(currentTfCandles[currentTfCandles.length - 1].time),
                toIstTimeStr(currentTfCandles[currentTfCandles.length - 1].time),
                'FIRST'
              )
            }
            className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
          >
            Poora CSV Load Karo
          </button>
        </div>
      </div>
    ) : (
      <div className="max-w-lg rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm space-y-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-blue-600">
          <Upload className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-900">
            Apna {timeframe} CSV Chart Upload Karo
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Koi random chart force nahi hoga. Apna MT5 ya TradingView OHLC CSV upload karo — timing apne aap <strong className="text-slate-900">IST (UTC+5:30)</strong> me convert ho jayegi aur replay <strong className="text-slate-900">Candle 1</strong> se shuru hoga.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left text-xs">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600">Timeframe</span>
            <select
              value={quickCsvTf}
              onChange={(e) => setQuickCsvTf(e.target.value as 'AUTO' | Timeframe)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="AUTO">Auto Detect (Filename / Gap)</option>
              {ALL_TIMEFRAMES.map((tf) => (
                <option key={tf} value={tf}>
                  {tf}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600">CSV Source Timezone</span>
            <select
              value={quickCsvOffset}
              onChange={(e) => setQuickCsvOffset(Number(e.target.value))}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {CSV_TIMEZONE_PRESETS.map((p) => (
                <option key={p.offsetMinutes} value={p.offsetMinutes}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={csvBusy}
            onClick={() => quickCsvInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <Upload className="h-3.5 w-3.5" />
            {csvBusy ? 'Upload ho raha hai...' : 'Apna CSV Upload Karo'}
          </button>
          <button
            type="button"
            disabled={csvBusy}
            onClick={handleLoadSampleData}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            Demo Sample Load Karo
          </button>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Hidden Shared CSV File Input */}
      <input
        ref={quickCsvInputRef}
        type="file"
        accept=".csv,.txt,.tsv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleQuickCsvUpload(f);
        }}
      />

      {/* STRICT 3-ZONE TOP BAR */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-3 lg:gap-5 px-3 sm:px-5 h-12">
          <button
            type="button"
            onClick={() => setNav('TERMINAL')}
            className="text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            SMC Terminal
          </button>

          <nav className="flex items-center gap-3 sm:gap-5 overflow-x-auto text-xs sm:text-[13px] font-medium">
            {(
              [
                ['TERMINAL', 'Terminal'],
                ['LIVE', 'Live'],
                ['JOURNAL', 'Journal'],
                ['CURRICULUM', 'Curriculum'],
                ['VAULT', 'Vault'],
                ['MISTAKES', 'Mistakes'],
                ['DATA_SYNC', 'CSV Hub'],
              ] as Array<[NavView, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setNav(id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  nav === id
                    ? id === 'LIVE'
                      ? 'border-emerald-600 text-emerald-700 font-semibold'
                      : 'border-blue-600 text-slate-900 font-semibold'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => {
                setNav('TERMINAL');
                if (mode === 'MODE_A_MASTERY') {
                  switchMode('MODE_B_REPLAY');
                }
                setShowInlineCsvBar(true);
              }}
              className="ml-2 inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Upload CSV</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1480px] flex-1 px-3 sm:px-5 py-3">
        {initializing ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-500">
            Terminal aur 12-Lecture Rulebook load ho raha hai...
          </div>
        ) : nav === 'TERMINAL' ? (
          <div className="space-y-3">
            {/* Top Terminal Mode & Timeframe Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-xs">
              <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5">
                {(
                  [
                    ['MODE_A_MASTERY', 'Study & Quiz', 'bg-blue-600 text-white'],
                    ['MODE_LIVE_PRACTICE', 'Speaker Practice', 'bg-emerald-600 text-white'],
                    ['MODE_B_REPLAY', 'Self Practice', 'bg-slate-900 text-white'],
                    ['MODE_SIGNAL_PRACTICE', 'Signal Drill', 'bg-indigo-600 text-white'],
                  ] as const
                ).map(([id, label, activeCls]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => switchMode(id)}
                    className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      mode === id ? `${activeCls} shadow-xs` : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* 6 Timeframes with subtle loaded-source dot & auto-derived hint */}
              <div className="flex flex-wrap items-center gap-1">
                {ALL_TIMEFRAMES.map((tf) => {
                  const src = tfSourceOf(tf);
                  const derivedFrom = derivedFromByTf[tf];
                  const isActive = timeframe === tf;
                  return (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => switchTimeframeSynced(tf)}
                      className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                      title={
                        derivedFrom
                          ? `${tf}: Auto from ${derivedFrom} (100% OHLC — koi candle miss nahi)`
                          : src === 'mt5'
                            ? `${tf}: Aapka CSV loaded hai`
                            : src === 'sample'
                              ? `${tf}: Demo Sample data loaded hai`
                              : `${tf}: Khali (CSV upload karo)`
                      }
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          derivedFrom
                            ? isActive
                              ? 'bg-sky-300'
                              : 'bg-sky-500'
                            : src === 'mt5'
                              ? isActive
                                ? 'bg-emerald-400'
                                : 'bg-emerald-500'
                              : src === 'sample'
                                ? isActive
                                  ? 'bg-amber-300'
                                  : 'bg-amber-500'
                                : isActive
                                  ? 'bg-slate-500'
                                  : 'bg-slate-300'
                        }`}
                      />
                      {tf}
                    </button>
                  );
                })}
              </div>

              {/* Compact Unboxed Readout (IST) */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-600">
                {currentBar && (
                  <>
                    <span className="font-semibold text-slate-900">
                      {currentBar.close.toFixed(2)}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span>{toIstShortLabel(currentBar.time)}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                  </>
                )}
                <span>
                  Yaad: {masteredCuratedSet.size}/{curriculum.curatedQuestions.length}
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span>Acc {accuracyPct}%</span>
              </div>
            </div>

            {/* Subtle Sample-Data Notice (only if sample candles exist in IDB) */}
            {hasAnySampleData && isReplayMode && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2 text-xs text-amber-950">
                <span>
                  Abhi <strong className="font-semibold">Demo Sample</strong> chart loaded hai. Asli practice ke liye apna CSV upload karo.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowInlineCsvBar(true)}
                    className="rounded border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                  >
                    Apna CSV Upload Karo
                  </button>
                  <button
                    type="button"
                    disabled={csvBusy}
                    onClick={handleClearSampleData}
                    className="text-[11px] font-medium text-rose-700 hover:text-rose-800 whitespace-nowrap"
                  >
                    Sample Hatao
                  </button>
                </div>
              </div>
            )}

            {/* Inline Quick CSV Upload Drawer */}
            {showInlineCsvBar && (
              <div className="flex flex-wrap items-end justify-between gap-2.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-end gap-2.5">
                  <label className="space-y-1">
                    <span className="block text-[11px] font-medium text-slate-700">Timeframe</span>
                    <select
                      value={quickCsvTf}
                      onChange={(e) => setQuickCsvTf(e.target.value as 'AUTO' | Timeframe)}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      <option value="AUTO">Auto Detect</option>
                      {ALL_TIMEFRAMES.map((tf) => (
                        <option key={tf} value={tf}>
                          {tf}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="block text-[11px] font-medium text-slate-700">
                      CSV Source Timezone (→ IST +5:30)
                    </span>
                    <select
                      value={quickCsvOffset}
                      onChange={(e) => setQuickCsvOffset(Number(e.target.value))}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      {CSV_TIMEZONE_PRESETS.map((p) => (
                        <option key={p.offsetMinutes} value={p.offsetMinutes}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={csvBusy}
                    onClick={() => quickCsvInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {csvBusy ? 'Load ho raha hai...' : 'CSV File Chuno'}
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setNav('DATA_SYNC')}
                    className="text-[11px] font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
                  >
                    Poora CSV Hub Kholo
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInlineCsvBar(false)}
                    className="text-[11px] text-slate-600 hover:text-slate-900 whitespace-nowrap"
                  >
                    Band
                  </button>
                </div>
              </div>
            )}

            {/* Main 2-Column Clean Terminal Grid (Left 8: Workspace, Right 4: Rules / Trade / Levels Sidebar) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              <div className="xl:col-span-8 space-y-3">
                {/* STUDY & QUIZ: Finite Lecture Selector Strip (works with 0 candles!) */}
                {mode === 'MODE_A_MASTERY' && (
                  <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5 text-xs shadow-xs">
                    <div className="flex flex-wrap items-center gap-1">
                      {lectureList.map((lec) => {
                        const deck = curriculum.curatedQuestions.filter(
                          (q) => q.lecture === lec.code
                        );
                        const mastered = deck.filter((q) => masteredCuratedSet.has(q.id)).length;
                        const isActive = studyLectureCode === lec.code;
                        const allDone = deck.length > 0 && mastered === deck.length;
                        return (
                          <button
                            key={lec.code}
                            type="button"
                            onClick={() => selectStudyLecture(lec.code)}
                            title={lec.title}
                            className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                              isActive
                                ? 'bg-blue-600 text-white'
                                : allDone
                                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {lec.code} ({deck.length})
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => selectStudyLecture('GRAND')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          studyLectureCode === 'GRAND'
                            ? 'bg-emerald-600 text-white'
                            : 'border border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100'
                        }`}
                      >
                        Ultimate ({curriculum.curatedQuestions.length})
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        {topicsInStudyLecture.length > 0 && (
                          <select
                            value={studyTopicId ?? 'ALL'}
                            onChange={(e) => {
                              const val = e.target.value;
                              selectStudyLecture(studyLectureCode, val === 'ALL' ? null : val);
                            }}
                            className="max-w-[260px] sm:max-w-sm rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                          >
                            <option value="ALL">
                              Poora {studyLectureCode} ({curriculum.curatedQuestions.filter((q) => q.lecture === studyLectureCode).length} sawal)
                            </option>
                            {topicsInStudyLecture.map((t) => {
                              const cnt = curriculum.curatedQuestions.filter(
                                (q) => q.topicId === t.id
                              ).length;
                              return (
                                <option key={t.id} value={t.id}>
                                  {t.name} ({cnt})
                                </option>
                              );
                            })}
                          </select>
                        )}
                        <span className="font-mono tabular-nums text-[11px] text-slate-500">
                          {studyDeckMasteredCount}/{studyDeck.length} yaad hue
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleRestartDeck}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restart Deck
                        </button>
                        {activeLectureOrder >= 3 && (
                          <button
                            type="button"
                            onClick={() => setShowStudyChart((v) => !v)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            {showStudyChart ? (
                              <>
                                <EyeOff className="h-3 w-3" />
                                Chart Chhupao
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" />
                                Chart Dikhao
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* REPLAY / PRACTICE / SIGNAL: Compact IST Date-Time Range & True Candle-by-Candle Controls */}
                {isReplayMode && (
                  <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5 text-xs shadow-xs">
                    {/* Row 1: IST From/To Date & Time Picker */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                          From (IST):
                        </span>
                        <input
                          type="date"
                          value={replayFromDate}
                          min={availableMinDate}
                          max={availableMaxDate}
                          onChange={(e) => setReplayFromDate(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                        <input
                          type="time"
                          value={replayFromTime}
                          onChange={(e) => setReplayFromTime(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-1.5 py-1 font-mono text-[11px] text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                        <span className="text-[11px] font-semibold text-slate-600 ml-1 whitespace-nowrap">
                          To (IST):
                        </span>
                        <input
                          type="date"
                          value={replayToDate}
                          min={availableMinDate}
                          max={availableMaxDate}
                          onChange={(e) => setReplayToDate(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                        <input
                          type="time"
                          value={replayToTime}
                          onChange={(e) => setReplayToTime(e.target.value)}
                          className="rounded border border-slate-300 bg-white px-1.5 py-1 font-mono text-[11px] text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={currentTfCandles.length === 0 || !replayFromDate || !replayToDate}
                          onClick={() =>
                            applyIstRange(
                              replayFromDate,
                              replayFromTime,
                              replayToDate,
                              replayToTime,
                              'FIRST'
                            )
                          }
                          className="rounded-md bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                        >
                          Load (Candle 1)
                        </button>
                      </div>

                      {(currentTfCandles.length > 0 || activeLiveFeedConfig || liveReplayCandlesByTf) && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {activeLiveFeedConfig && (
                            <>
                              <button
                                type="button"
                                disabled={replayLiveSyncing}
                                onClick={() =>
                                  void handleSyncLiveSheetIntoReplay(
                                    activeLiveFeedConfig,
                                    currentTfCandles.length === 0,
                                    false
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 whitespace-nowrap"
                                title="Active Google Sheet se aaj ki live candles Replay me sync karo (sirf RAM me)"
                              >
                                <RefreshCw className={`h-3 w-3 ${replayLiveSyncing ? 'animate-spin' : ''}`} />
                                {replayLiveSyncing ? 'Syncing...' : 'Sync Live Sheet'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setReplayLiveAutoSync((v) => !v)}
                                className={`rounded border px-2 py-1 font-medium whitespace-nowrap ${
                                  replayLiveAutoSync
                                    ? 'border-emerald-400 bg-emerald-600 text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                                title="Replay Mode me live sheet ko automatically refresh rakho"
                              >
                                Auto: {replayLiveAutoSync ? 'ON' : 'OFF'}
                              </button>
                            </>
                          )}
                          {replayLiveSyncedLabel && (
                            <span className="font-mono text-[10px] text-emerald-700 whitespace-nowrap">
                              Live {replayLiveSyncedLabel}
                            </span>
                          )}
                          {currentTfCandles.length > 0 && replayFromDate && (
                            <button
                              type="button"
                              onClick={() =>
                                applyIstRange(replayFromDate, '00:00', replayFromDate, '23:59', 'FIRST')
                              }
                              className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              Full Day
                            </button>
                          )}
                          {currentTfCandles.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const def = initDefaultRangeForTf(timeframe, currentTfCandles);
                                if (def) showToast(`Latest din (${def.fromDate}) Candle 1 se load hua.`);
                              }}
                              className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              Latest Day
                            </button>
                          )}
                          {currentTfCandles.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                applyIstRange(
                                  toIstDateStr(currentTfCandles[0].time),
                                  toIstTimeStr(currentTfCandles[0].time),
                                  toIstDateStr(currentTfCandles[currentTfCandles.length - 1].time),
                                  toIstTimeStr(currentTfCandles[currentTfCandles.length - 1].time),
                                  'FIRST'
                                )
                              }
                              className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              All CSV
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Row 2: MyFXBook-Style Candle-by-Candle Transport */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={rangeTotal === 0}
                          onClick={resetToCandleOne}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                          title="Saari future candles hatao aur Candle 1 se shuru karo"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Candle 1
                        </button>
                        <button
                          type="button"
                          disabled={rangeTotal === 0}
                          onClick={showAllRangeCandles}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                          title="Range ki saari candles ek saath dekho (phir Candle 1 se dubara hide kar sakte ho)"
                        >
                          <Maximize2 className="h-3 w-3" />
                          Show All
                        </button>
                        <button
                          type="button"
                          disabled={rangeTotal === 0 || replayIndex <= replayRangeStart}
                          onClick={stepReplayBackward}
                          className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
                          title="Pichli candle (-1) [←]"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={rangeTotal === 0}
                          onClick={togglePlayPause}
                          className="inline-flex items-center gap-1 rounded bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap"
                          title="Auto Play / Pause [P]"
                        >
                          {isPlaying ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                          {isPlaying ? 'Pause' : 'Play'}
                        </button>
                        <button
                          type="button"
                          disabled={rangeTotal === 0 || replayIndex >= replayRangeEnd}
                          onClick={() => stepReplayForward(false)}
                          className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
                          title="Agli candle (+1 strictly) [→ / Space]"
                        >
                          Next
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>

                        {/* Speed Selector */}
                        <div className="flex items-center gap-0.5 rounded border border-slate-200 bg-slate-100 p-0.5 font-mono">
                          {([0.5, 1, 2, 4] as const).map((spd) => (
                            <button
                              key={spd}
                              type="button"
                              onClick={() => setReplaySpeed(spd)}
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                replaySpeed === spd
                                  ? 'bg-slate-900 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {spd}x
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        {rangeTotal > 0 && (
                          <span className="font-mono tabular-nums font-semibold text-slate-800 whitespace-nowrap">
                            Candle {candlePosInRange} / {rangeTotal}
                            {derivedFromByTf[timeframe] ? (
                              <span className="ml-1 font-normal text-sky-700">
                                · from {derivedFromByTf[timeframe]}
                              </span>
                            ) : null}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowPriorContext((v) => !v)}
                          className={`rounded border px-2 py-1 font-medium whitespace-nowrap ${
                            showPriorContext
                              ? 'border-blue-300 bg-blue-50 text-blue-800'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                          title="ON karne par Candle 1 se pehle ki 150 historical candles left side me dikhengi"
                        >
                          Prior Context: {showPriorContext ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (mode === 'MODE_SIGNAL_PRACTICE') {
                              setSignalOverlayOn((v) => !v);
                            } else {
                              setShowSmcOverlay((v) => !v);
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-medium whitespace-nowrap ${
                            effectiveAutoDrawLevel > 0
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {effectiveAutoDrawLevel > 0 ? (
                            <EyeOff className="h-3 w-3" />
                          ) : (
                            <Eye className="h-3 w-3" />
                          )}
                          SMC Overlay
                        </button>
                        {mode === 'MODE_B_REPLAY' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setAutoPauseQuiz((v) => !v)}
                              className={`rounded border px-2 py-1 font-medium whitespace-nowrap ${
                                autoPauseQuiz
                                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              Auto-Quiz: {autoPauseQuiz ? 'ON' : 'OFF'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setFastForwardOffSession((v) => !v)}
                              className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-medium whitespace-nowrap ${
                                fastForwardOffSession
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                              title="Sirf auto-Play me dead hours skip karega; manual Next hamesha +1 candle chalega"
                            >
                              <FastForward className="h-3 w-3" />
                              Skip Off-KZ
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowL12Overlay((v) => !v)}
                          className={`rounded border px-2 py-1 font-medium whitespace-nowrap ${
                            showL12Overlay
                              ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          Tool 01
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Compact Drawing Tool Bar (shown whenever chart is visible) */}
                {(isReplayMode || showChartInStudy) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-xs">
                    <div className="flex flex-wrap items-center gap-1">
                      {DRAWING_TOOLS.map((t) => {
                        const isLocked =
                          mode === 'MODE_A_MASTERY' && activeLectureOrder < t.minLecture;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              if (isLocked) {
                                showToast(
                                  `Ye tool Lecture ${String(t.minLecture).padStart(2, '0')} me khulega.`
                                );
                                return;
                              }
                              setActiveTool(t.id);
                            }}
                            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                              activeTool === t.id
                                ? 'bg-blue-600 text-white'
                                : isLocked
                                  ? 'text-slate-400 bg-slate-50 cursor-not-allowed'
                                  : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {t.label}
                            {t.keyHint && !isLocked ? ` [${t.keyHint}]` : ''}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {DIRECTIONAL_TOOLS.has(activeTool) && (
                        <div className="flex items-center gap-0.5 rounded border border-slate-200 bg-slate-100 p-0.5">
                          {(
                            [
                              ['AUTO', 'Auto', 'bg-slate-900 text-white'],
                              ['BULL', 'Bullish', 'bg-emerald-600 text-white'],
                              ['BEAR', 'Bearish', 'bg-rose-600 text-white'],
                            ] as const
                          ).map(([dirId, dirLabel, activeCls]) => (
                            <button
                              key={dirId}
                              type="button"
                              onClick={() => setMappingDirection(dirId)}
                              className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                                mappingDirection === dirId
                                  ? activeCls
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {dirLabel}
                            </button>
                          ))}
                        </div>
                      )}
                      {(activeTool === 'OB_BOX' || activeTool === 'FVG_BOX') && (
                        <span className="text-[11px] font-medium text-blue-700 whitespace-nowrap">
                          2-Click Box: corner 1 → corner 2
                        </span>
                      )}
                      {drawings.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setDrawings([]);
                            setDrawingCoachFeedback(null);
                            setMappingAttemptState(null);
                            setSelfAuditMsg(null);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-700 whitespace-nowrap"
                        >
                          <Trash2 className="h-3 w-3" />
                          Clear ({drawings.length})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Clean Candlestick Canvas (no top/bottom clutter strips!) */}
                {(isReplayMode || showChartInStudy) && (
                  <TradingChartCanvas
                    candles={visibleCandles}
                    smc={smcAnalysis}
                    showSmcOverlay={
                      mode === 'MODE_A_MASTERY'
                        ? showSmcOverlay || selectedOptionId !== null
                        : effectiveAutoDrawLevel > 0
                    }
                    autoDrawStepLevel={effectiveAutoDrawLevel}
                    maxLectureLevel={activeLectureOrder}
                    storyPoints={activeQuestion?.candleStory}
                    showStoryMarkers={Boolean(activeQuestion && selectedOptionId !== null)}
                    activeTool={activeTool}
                    drawings={drawings}
                    onAddDrawing={handleAddDrawing}
                    activeTrades={trades}
                    postMortemOverlay={postMortemOverlay}
                    mistakeHighlightTime={mistakeHighlightTime}
                    emptyStateNode={chartEmptyState}
                    fitAllSeq={fitAllSeq}
                    height={mode === 'MODE_A_MASTERY' ? 360 : 470}
                  />
                )}

                {/* Mode-Specific Primary Workspace Panel (NO bulky Live Story / Speaker Action Plan clutter!) */}
                {mode === 'MODE_A_MASTERY' && (
                  <QuestionDrillPanel
                    question={activeQuestion}
                    selectedOptionId={selectedOptionId}
                    activeToolUsed={toolsUsedThisScenario}
                    pinpointFeedback={pinpointFeedback}
                    onSelectOption={handleSelectOption}
                    onNextQuestion={handleNextAfterAnswer}
                    onRestartDeck={handleRestartDeck}
                    onNextLecture={nextLectureInfo?.action}
                    nextLectureLabel={nextLectureInfo?.label ?? null}
                    deckCompleted={studyDeckCompleted && !retestQuestion}
                    deckTotal={studyDeck.length}
                    deckMastered={studyDeckMasteredCount}
                    isLastInDeck={
                      !retestQuestion && studyDeckIndex + 1 >= studyDeck.length
                    }
                    modeLabel={studyModeLabel}
                    emptyHint="Is lecture/topic ke liye koi curated sawal nahi mila."
                  />
                )}

                {mode === 'MODE_LIVE_PRACTICE' && (
                  <SpeakerPracticePanel
                    smc={smcAnalysis}
                    htfBias={htfFractalSummary}
                    currentTimeframe={timeframe}
                    activeEvent={activeSpeakerEvent}
                    queuedCount={Math.max(0, speakerQueue.length - 1)}
                    attemptState={mappingAttemptState}
                    lastHintHinglish={
                      drawingCoachFeedback && !drawingCoachFeedback.accepted
                        ? (drawingCoachFeedback.hintHinglish ?? drawingCoachFeedback.messageHinglish)
                        : null
                    }
                    enabledCategories={enabledSpeakerCategories}
                    focusCategory={speakerFocusCategory}
                    eventLog={speakerEventLog}
                    onToggleCategory={handleToggleSpeakerCategory}
                    onClearFocusCategory={handleClearSpeakerFocusCategory}
                    onArmEventTool={(tool, dir) => {
                      setActiveTool(tool);
                      if (dir) setMappingDirection(dir);
                    }}
                    onRevealEarly={handleShowSuggestedSpot}
                    onSkipOrContinue={() => {
                      if (!activeSpeakerEvent) return;
                      const isRev =
                        mappingAttemptState?.key === activeSpeakerEvent.id &&
                        mappingAttemptState.revealed;
                      const used =
                        mappingAttemptState?.key === activeSpeakerEvent.id
                          ? mappingAttemptState.count
                          : 0;
                      advanceSpeakerQueue(isRev ? 'REVEALED' : 'SKIPPED', used);
                      setDrawingCoachFeedback(null);
                    }}
                    onBiasChecked={(matched, userBias, expectedBias) => {
                      if (matched) {
                        recordMappingOutcome('BIAS', 'CORRECT');
                        showToast(`Sahi Daily Bias (${userBias})! Ab Play/Next se candles chalao.`);
                      } else {
                        recordMappingOutcome('BIAS', 'WRONG_ATTEMPT');
                        showToast(
                          `Daily Bias check: Aapne ${userBias} chuna, chart structure ${expectedBias} hai.`
                        );
                      }
                    }}
                    onClearLog={() => setSpeakerEventLog([])}
                  />
                )}

                {mode === 'MODE_B_REPLAY' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 shadow-xs">
                      <div className="text-xs text-slate-700">
                        <span className="font-semibold text-slate-900">Self Practice:</span>{' '}
                        Khud mark karo (OB/FVG/BOS/CHoCH ke liye Bullish ya Bearish choose kar sakte ho) · har mark par{' '}
                        <span className="font-semibold text-slate-900">5 mauke</span> milenge.
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const audit = auditUserDrawings(
                              drawings,
                              smcAnalysis,
                              currentBar?.close ?? 0
                            );
                            setSelfAuditMsg(audit.summaryHinglish);
                            showToast(audit.summaryHinglish);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          Check Mapping
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowSelfChecklist((v) => !v)}
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                            showSelfChecklist
                              ? 'border-blue-300 bg-blue-50 text-blue-800'
                              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <ListChecks className="h-3 w-3" />
                          Lecture 11 Checklist
                        </button>
                        <button
                          type="button"
                          onClick={() => setSidebarTab('WEAK')}
                          className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          Weak Areas
                        </button>
                      </div>
                      {selfAuditMsg && (
                        <div className="w-full border-t border-slate-100 pt-1.5 text-[11px] font-medium text-slate-700">
                          {selfAuditMsg}
                        </div>
                      )}
                    </div>

                    {showSelfChecklist && (
                      <HabitCoachPanel
                        smc={smcAnalysis}
                        currentBarTime={currentBar?.time ?? null}
                        currentPrice={currentBar?.close ?? 0}
                        currentTimeframe={timeframe}
                        htfBias={htfFractalSummary}
                        drawings={drawings}
                        activeTool={activeTool}
                        onArmTool={setActiveTool}
                        onSwitchTimeframeSynced={switchTimeframeSynced}
                        onToggleSmcOverlay={() => setShowSmcOverlay((v) => !v)}
                        showSmcOverlay={showSmcOverlay}
                        onResetRoutine={() => {
                          setDrawings([]);
                          setDrawingCoachFeedback(null);
                          setMappingAttemptState(null);
                          showToast('Lecture 11 checklist reset ho gaya.');
                        }}
                      />
                    )}

                    {replayPauseQuestion && (
                      <QuestionDrillPanel
                        question={replayPauseQuestion}
                        selectedOptionId={selectedOptionId}
                        activeToolUsed={toolsUsedThisScenario}
                        pinpointFeedback={pinpointFeedback}
                        onSelectOption={handleSelectOption}
                        onNextQuestion={handleNextAfterAnswer}
                        modeLabel="Self Practice Check"
                        pauseReason={replayPauseReason}
                      />
                    )}
                  </div>
                )}

                {mode === 'MODE_SIGNAL_PRACTICE' && (
                  <SignalPracticePanel
                    smc={smcAnalysis}
                    currentBar={currentBar}
                    currentTimeframe={timeframe}
                    htfBias={htfFractalSummary}
                    signalStats={
                      progress.signalStats ?? {
                        totalSignals: 0,
                        correctSignals: 0,
                        trapsAvoided: 0,
                        netSignalR: 0,
                      }
                    }
                    pendingCall={signalPendingCall}
                    onSelectCall={(call) => {
                      if (signalOutcome?.locked) return;
                      setSignalPendingCall(call);
                      if (call === 'WAIT') {
                        setDrawings((prev) =>
                          prev.filter((d) => d.tool !== 'LONG_POS' && d.tool !== 'SHORT_POS')
                        );
                      }
                    }}
                    placedBox={
                      drawings.find((d) => d.tool === 'LONG_POS' || d.tool === 'SHORT_POS') ?? null
                    }
                    activeTool={activeTool}
                    onArmTool={setActiveTool}
                    onAutoPlaceBox={handleAutoPlaceSignalBox}
                    signalOutcome={signalOutcome}
                    onLockAndVerifySignal={handleLockAndVerifySignal}
                    onPlaySignalOutcomeBars={handlePlaySignalOutcomeBars}
                    onNextSignalSetup={handleNextSignalSetup}
                    onSwitchTimeframeSynced={switchTimeframeSynced}
                  />
                )}

                {/* Optional L12 Prime Tool 01 Sub-Chart */}
                {showL12Overlay && l12ToolUnlocked && visibleCandles.length > 0 && (
                  <L12PrimeToolPanel
                    analysis={smcAnalysis.primeTool}
                    locked={false}
                    timeframe={timeframe}
                  />
                )}
              </div>

              {/* Right 4 Columns: Sticky Tabbed Sidebar (Rules & Guide | Trade Dock | Levels & Marks) */}
              <TerminalSidebar
                activeTab={sidebarTab}
                onChangeTab={setSidebarTab}
                mode={mode}
                studyLectureCode={studyLectureCode}
                curriculum={curriculum}
                activeQuestion={activeQuestion}
                progress={progress}
                drawingCoachFeedback={drawingCoachFeedback}
                attemptState={mappingAttemptState}
                onDismissFeedback={() => setDrawingCoachFeedback(null)}
                onShowSuggestedSpot={handleShowSuggestedSpot}
                onSelectSuggestedTool={(tool) => {
                  setActiveTool(tool);
                  showToast('Sahi tool select ho gaya — ab chart par mark karo.');
                }}
                onStartWeakAreaDrill={handleStartWeakAreaDrill}
                onJumpToMappingMistake={handleJumpToMappingMistake}
                onToggleMistakeResolved={handleToggleMistakeResolved}
                onDeleteMappingMistake={handleDeleteMappingMistake}
                onClearMappingMistakes={handleClearMappingMistakes}
                drawings={drawings}
                onRemoveDrawing={(id) =>
                  setDrawings((prev) => prev.filter((d) => d.id !== id))
                }
                onClearDrawings={() => {
                  setDrawings([]);
                  setDrawingCoachFeedback(null);
                }}
                smc={smcAnalysis}
                currentBar={currentBar}
                timeframe={timeframe}
                htfBias={htfFractalSummary}
                hideSignalSpoiler={mode === 'MODE_SIGNAL_PRACTICE' && !signalOutcome?.locked}
                activeTrades={trades}
                visibleCandles={visibleCandles}
                l12ToolActive={l12ToolUnlocked && showL12Overlay}
                activeLectureOrder={activeLectureOrder}
                postMortemSeed={postMortemSeed}
                onAuditOverlayChange={setPostMortemOverlay}
                onExecuteTrade={handleExecuteTrade}
                onPartialClose={handlePartialClose}
                onMoveSlBreakeven={handleMoveSlBreakeven}
                onToggleTrailingSl={handleToggleTrailingSl}
                onCloseTradeMarket={handleCloseTradeMarket}
                onCancelPendingOrder={handleCancelPendingOrder}
                onResetTradingDay={handleResetTradingDay}
                onUpdateDemoBalance={handleUpdateDemoBalance}
                onStepTradeCandle={() => stepReplayForward(false)}
                canStepTradeCandle={
                  isReplayMode &&
                  rangeTotal > 0 &&
                  replayIndex < replayRangeEnd &&
                  (mode !== 'MODE_SIGNAL_PRACTICE' || Boolean(signalOutcome?.locked))
                }
              />
            </div>
          </div>
        ) : nav === 'LIVE' ? (
          <LiveMonitorView
            offlineCandlesByTf={candlesByTf}
            tfStats={tfStats}
            onAfterOfflineStorageClear={handleAfterOfflineStorageClear}
            onOpenOfflinePractice={() => setNav('TERMINAL')}
            initialUrlConfig={initialLiveLink?.config ?? null}
            initialMobileHint={initialLiveLink?.mobileHint ?? false}
            onNotify={showToast}
            signalHistory={signalHistory}
            onUpsertSignalHistory={handleUpsertSignalHistory}
            onUpdateSignalStatus={handleUpdateSignalStatus}
            onDeleteSignalHistory={handleDeleteSignalHistory}
            onClearSignalHistory={handleClearSignalHistory}
            onOpenSignalInJournal={handleOpenSignalInJournal}
            onReplayTodayWithLive={handleReplayTodayWithLive}
            onActiveLiveFeedChange={handleActiveLiveFeedChange}
          />
        ) : nav === 'JOURNAL' ? (
          <TradingJournalView
            entries={journalEntries}
            onSaveEntry={handleSaveJournalEntry}
            onImportEntries={handleImportJournalEntries}
            onDeleteEntry={handleDeleteJournalEntry}
            signalHistory={signalHistory}
            onUpdateSignalStatus={handleUpdateSignalStatus}
            onDeleteSignal={handleDeleteSignalHistory}
            onClearSignals={handleClearSignalHistory}
            initialSignalDraft={journalSignalDraft}
            onConsumeSignalDraft={() => setJournalSignalDraft(null)}
            onNotify={showToast}
            activeSymbol={normalizeLiveSymbol(activeLiveFeedConfig?.symbol) || 'XAUTUSD'}
          />
        ) : nav === 'CURRICULUM' ? (
          <CurriculumMapView
            curriculum={curriculum}
            progress={progress}
            activeTopicId={activeTopicForMap.id}
            onStartTopicDrill={startTopicDrill}
          />
        ) : nav === 'VAULT' ? (
          <ConceptVaultView curriculum={curriculum} />
        ) : nav === 'MISTAKES' ? (
          <MistakeLoopHeatmapView
            curriculum={curriculum}
            progress={progress}
            mistakes={mistakes}
            trades={trades}
            onDrillMistake={drillSpecificMistake}
            onDrillTopic={startTopicDrill}
            onStartWeakAreaDrill={handleStartWeakAreaDrill}
            onJumpToMappingMistake={handleJumpToMappingMistake}
            onToggleMistakeResolved={handleToggleMistakeResolved}
            onDeleteMappingMistake={handleDeleteMappingMistake}
            onClearMappingMistakes={handleClearMappingMistakes}
          />
        ) : (
          <DataSyncHubView
            tfStats={tfStats}
            derivedFromByTf={derivedFromByTf}
            onAfterOfflineStorageClear={handleAfterOfflineStorageClear}
            onCandlesUpdated={async () => {
              const { loaded, stats, derivedFrom } = await refreshCandlesFromIdb();
              const targetTf =
                loaded[timeframe].length > 0 && !derivedFrom[timeframe]
                  ? timeframe
                  : TF_PICK_PRIORITY.find(
                      (tf) =>
                        stats.find((s) => s.timeframe === tf)?.source === 'mt5' &&
                        !derivedFrom[tf]
                    ) ??
                    TF_PICK_PRIORITY.find(
                      (tf) => stats.find((s) => s.timeframe === tf)?.source === 'mt5'
                    ) ??
                    TF_PICK_PRIORITY.find((tf) => loaded[tf].length > 0) ??
                    timeframe;
              setTimeframe(targetTf);
              clearSpeakerState();
              seenSpeakerEventIdsRef.current.clear();
              setSpeakerEventLog([]);
              initDefaultRangeForTf(targetTf, loaded[targetTf]);
            }}
            onLoadSampleData={handleLoadSampleData}
            onExportBackup={handleExportBackup}
            onImportBackupFile={handleImportBackupFile}
            onImportCustomLecture={handleImportCustomLecture}
            customModules={customLectures}
          />
        )}
      </main>

      {toastMsg && (
        <div className="fixed bottom-4 right-4 z-50 max-w-md rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-900 shadow-lg">
          {toastMsg}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
