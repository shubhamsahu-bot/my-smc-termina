import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  HardDrive,
  LayoutGrid,
  Link2,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  Settings2,
  Smartphone,
  Sparkles,
  Square,
  Columns2,
  Unplug,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type { Candle, Timeframe, TimeframeStats } from '../types/trading';
import { ALL_TIMEFRAMES } from '../types/trading';
import {
  ALL_LIVE_TIMEFRAMES,
  DEFAULT_LIVE_FEED_CONFIG,
  FREE_APPS_SCRIPT_TEMPLATE,
  LIVE_TF_LABELS,
  buildLiveTimeframesFromRaw,
  buildMobileMonitorShareUrl,
  clearLiveFeedConfig,
  createEmptyLiveCandles,
  extractGoogleSheetId,
  fetchLiveCandlesOnce,
  loadLiveFeedConfig,
  saveLiveFeedConfig,
  validateLiveFeedConfig,
  type LiveFeedConfig,
  type LiveRefreshIntervalSec,
  type LiveTimeframe,
} from '../services/liveSheetService';
import {
  LIVE_TF_PROFILES,
  computeLiveMultiTfSnapshot,
  requestAiSecondOpinion,
  type AiSecondOpinion,
  type PoiSheetRow,
} from '../engine/liveMultiTfEngine';
import {
  TradingChartCanvas,
  type ChartOverlayFilter,
  type ChartSignalLine,
} from './TradingChartCanvas';
import { StorageCleanupPanel } from './StorageCleanupPanel';
import { CSV_TIMEZONE_PRESETS, stripMarkdownBold, toIstShortLabel, toIstTimeStr } from '../utils/istTime';

interface LiveMonitorViewProps {
  offlineCandlesByTf: Record<Timeframe, Candle[]>;
  tfStats: TimeframeStats[];
  onAfterOfflineStorageClear: (cleared: {
    candles: boolean;
    trades: boolean;
    mistakes: boolean;
    progress: boolean;
  }) => Promise<void>;
  onOpenOfflinePractice: () => void;
  initialUrlConfig?: LiveFeedConfig | null;
  initialMobileHint?: boolean;
  onNotify?: (msg: string) => void;
}

type DesktopLayout = 'GRID_4' | 'GRID_2' | 'SINGLE_1';
type MobileTab = 'CHART' | 'POI' | 'RULES' | 'STORAGE';
type PoiTierFilter = 'ALL' | 'HTF' | 'LTF';
type PoiCategoryFilter = 'ALL' | 'OB' | 'FVG' | 'ADVANCED' | 'KEY_LEVEL';

const NOOP_DRAW = () => {
  // Live monitor charts are view-only
};
const EMPTY_DRAWINGS: never[] = [];
const EMPTY_TRADES: never[] = [];

const DEFAULT_4_SLOTS: LiveTimeframe[] = ['D1', 'H1', 'M15', 'M5'];
const DEFAULT_2_SLOTS: LiveTimeframe[] = ['H1', 'M5'];

function fmtPrice(v: number | null): string {
  if (v === null || !Number.isFinite(v) || v <= 0) return '—';
  return v.toFixed(2);
}

function fmtSignedPts(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) < 0.005) return 'AT PRICE';
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}`;
}

function biasTextClass(bias: string): string {
  if (bias === 'BULLISH') return 'text-emerald-700';
  if (bias === 'BEARISH') return 'text-rose-700';
  if (bias === 'MIXED') return 'text-amber-700';
  return 'text-slate-500';
}

function shortBias(bias: string): string {
  if (bias === 'BULLISH') return 'BULL';
  if (bias === 'BEARISH') return 'BEAR';
  if (bias === 'NEUTRAL') return 'NEUT';
  return '—';
}

export const LiveMonitorView: React.FC<LiveMonitorViewProps> = ({
  offlineCandlesByTf,
  tfStats,
  onAfterOfflineStorageClear,
  onOpenOfflinePractice,
  initialUrlConfig = null,
  initialMobileHint = false,
  onNotify,
}) => {
  // Auto-detect narrow mobile viewport into Mobile Lite (1 chart, smaller RAM cap, no persistence)
  const [isMobileLite, setIsMobileLite] = useState<boolean>(() => {
    if (initialMobileHint) return true;
    if (typeof window !== 'undefined') return window.innerWidth < 768;
    return false;
  });

  // Load saved non-secret feed config (URL deep link takes priority)
  const [config, setConfig] = useState<LiveFeedConfig>(() => {
    if (initialUrlConfig) return initialUrlConfig;
    return loadLiveFeedConfig() ?? { ...DEFAULT_LIVE_FEED_CONFIG };
  });

  const [isConnected, setIsConnected] = useState<boolean>(() => Boolean(initialUrlConfig));
  const [previewMode, setPreviewMode] = useState<boolean>(false);
  const [showSetup, setShowSetup] = useState<boolean>(() => {
    if (initialUrlConfig) return false;
    const saved = loadLiveFeedConfig();
    return !(saved && validateLiveFeedConfig(saved) === null);
  });
  const [showAppsScript, setShowAppsScript] = useState<boolean>(false);
  const [copiedScript, setCopiedScript] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [showStoragePanel, setShowStoragePanel] = useState<boolean>(false);

  // Online / Offline guard — live candles live STRICTLY in RAM and are wiped when offline
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [liveCandlesByTf, setLiveCandlesByTf] = useState<Record<LiveTimeframe, Candle[]>>(
    createEmptyLiveCandles
  );
  const [derivedFromByTf, setDerivedFromByTf] = useState<Partial<Record<LiveTimeframe, LiveTimeframe>>>({});
  const [totalBarsInRam, setTotalBarsInRam] = useState<number>(0);
  const [lastSyncedIso, setLastSyncedIso] = useState<string | null>(null);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncWarnings, setSyncWarnings] = useState<string[]>([]);

  // Desktop 4-chart / 2-chart / 1-chart layout state
  const [desktopLayout, setDesktopLayout] = useState<DesktopLayout>('GRID_4');
  const [grid4Slots, setGrid4Slots] = useState<LiveTimeframe[]>(DEFAULT_4_SLOTS);
  const [grid2Slots, setGrid2Slots] = useState<LiveTimeframe[]>(DEFAULT_2_SLOTS);
  const [focusedTf, setFocusedTf] = useState<LiveTimeframe>('M5');
  const [roleCleanByTf, setRoleCleanByTf] = useState<Record<LiveTimeframe, boolean>>({
    W1: true,
    D1: true,
    H4: true,
    H1: true,
    M15: true,
    M5: true,
    M1: true,
  });

  // Mobile Monitor single-chart & tab state
  const [mobileTf, setMobileTf] = useState<LiveTimeframe>('M5');
  const [mobileTab, setMobileTab] = useState<MobileTab>('CHART');

  // POI Sheet filters
  const [poiTier, setPoiTier] = useState<PoiTierFilter>('ALL');
  const [poiCategory, setPoiCategory] = useState<PoiCategoryFilter>('ALL');
  const [showL11Details, setShowL11Details] = useState<boolean>(false);

  // Free Gemini AI Second-Opinion Monitor (server-side; strictly no API key input UI)
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [autoAiOnSignal, setAutoAiOnSignal] = useState<boolean>(false);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiResult, setAiResult] = useState<AiSecondOpinion | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const lastAiFingerprintRef = useRef<string>('');
  const abortRef = useRef<AbortController | null>(null);

  const hasOfflineCsv = useMemo(
    () => ALL_TIMEFRAMES.some((tf) => (offlineCandlesByTf[tf]?.length ?? 0) > 0),
    [offlineCandlesByTf]
  );

  const clearLiveRam = useCallback(() => {
    setLiveCandlesByTf(createEmptyLiveCandles());
    setDerivedFromByTf({});
    setTotalBarsInRam(0);
    setLastSyncedIso(null);
    setSyncWarnings([]);
    setPreviewMode(false);
    setAiResult(null);
    setAiError(null);
  }, []);

  // Listen to browser online/offline transitions: wipe live internet candles from RAM immediately when offline
  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true);
      if (!previewMode) {
        clearLiveRam();
        setSyncError('Internet band ho gaya — Live data memory se hata diya gaya hai.');
      }
    };
    const handleOnline = () => {
      setIsOffline(false);
      setSyncError(null);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [clearLiveRam, previewMode]);

  // Check whether server-side Gemini key is configured (never fetches/exposes any key)
  useEffect(() => {
    let active = true;
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => {
        const ct = (r.headers.get('content-type') ?? '').toLowerCase();
        return r.ok && ct.includes('application/json') ? r.json() : null;
      })
      .then((data: { aiConfigured?: boolean } | null) => {
        if (active && data && typeof data.aiConfigured === 'boolean') {
          setAiConfigured(data.aiConfigured);
        }
      })
      .catch(() => {
        // Static-only fallback; ignore
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync once from Google Sheet / Apps Script into RAM only
  const syncNow = useCallback(
    async (cfgToUse: LiveFeedConfig, silent = false) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIsOffline(true);
        clearLiveRam();
        setSyncError('Internet band hai — Live Monitor sirf online chalta hai.');
        return;
      }
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setSyncing(true);
      setPreviewMode(false);
      if (!silent) setSyncError(null);

      try {
        const res = await fetchLiveCandlesOnce(cfgToUse, isMobileLite, controller.signal);
        setLiveCandlesByTf(res.byTf);
        setDerivedFromByTf(res.derivedFrom);
        setTotalBarsInRam(res.totalBarsInRam);
        setLastSyncedIso(res.fetchedAtIso);
        setSyncWarnings(res.warnings);
        setSyncError(null);
        setIsConnected(true);
        if (!silent && onNotify) {
          onNotify(`Live synced (${res.totalBarsInRam.toLocaleString()} bars in RAM — zero disk save).`);
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Live feed load nahi ho paya.';
        if (msg === 'OFFLINE') {
          setIsOffline(true);
          clearLiveRam();
          setSyncError('Internet band hai — Live data memory se clear kar diya gaya.');
        } else {
          setSyncError(msg);
          if (isMobileLite) {
            clearLiveRam();
          }
        }
      } finally {
        setSyncing(false);
      }
    },
    [clearLiveRam, isMobileLite, onNotify]
  );

  // Auto-connect if opened with a shareable `?live=...` link
  const initialSyncedRef = useRef(false);
  useEffect(() => {
    if (initialSyncedRef.current) return;
    if (initialUrlConfig && !isOffline) {
      initialSyncedRef.current = true;
      void syncNow(initialUrlConfig, true);
    }
  }, [initialUrlConfig, isOffline, syncNow]);

  // Auto-refresh timer while connected and online
  useEffect(() => {
    if (!isConnected || previewMode || isOffline || config.refreshSec <= 0) return;
    const id = window.setInterval(() => {
      void syncNow(config, true);
    }, config.refreshSec * 1000);
    return () => window.clearInterval(id);
  }, [isConnected, previewMode, isOffline, config, syncNow]);

  // Cleanup any in-flight request on unmount
  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateLiveFeedConfig(config);
    if (err) {
      setSyncError(err);
      return;
    }
    // Save only tiny non-secret connection URL/settings on PC; never save candles
    if (!isMobileLite) {
      saveLiveFeedConfig(config);
    }
    setShowSetup(false);
    await syncNow(config, false);
  };

  const handleDisconnect = () => {
    if (abortRef.current) abortRef.current.abort();
    setIsConnected(false);
    clearLiveRam();
    clearLiveFeedConfig();
    setSyncError(null);
    setShowSetup(true);
    if (onNotify) onNotify('Live feed disconnect aur RAM cache clear ho gaya.');
  };

  const handleLoadLocalCsvPreview = () => {
    if (!hasOfflineCsv) {
      setSyncError('Pehle CSV Hub ya Terminal me apna MT5 CSV upload karo.');
      return;
    }
    const built = buildLiveTimeframesFromRaw(offlineCandlesByTf, isMobileLite);
    setLiveCandlesByTf(built.byTf);
    setDerivedFromByTf(built.derivedFrom);
    setTotalBarsInRam(built.totalBarsInRam);
    setLastSyncedIso(new Date().toISOString());
    setSyncWarnings([]);
    setSyncError(null);
    setPreviewMode(true);
    setIsConnected(false);
    setShowSetup(false);
    if (onNotify) onNotify('Local CSV preview 4-chart layout me load ho gaya (internet se connected nahi).');
  };

  const handleCopyMobileLink = async () => {
    const err = validateLiveFeedConfig(config);
    if (err) {
      setSyncError('Mobile link banane se pehle valid Google Sheet ID ya Apps Script URL dalo.');
      setShowSetup(true);
      return;
    }
    try {
      const shareUrl = buildMobileMonitorShareUrl(config);
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
      if (onNotify) onNotify('Mobile Monitor Link copy ho gaya! Phone browser me paste karo.');
    } catch {
      setSyncError('Clipboard copy fail hua — browser permission allow karo.');
    }
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(FREE_APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2200);
    } catch {
      setSyncError('Code copy fail hua.');
    }
  };

  // Compute Lecture 11 multi-timeframe snapshot across all 7 timeframes in memory
  const snapshot = useMemo(() => computeLiveMultiTfSnapshot(liveCandlesByTf), [liveCandlesByTf]);
  const sp = snapshot.signalPlan;

  const runAiCheck = useCallback(async () => {
    if (!snapshot.hasAnyData) return;
    if (isOffline) {
      setAiError('Internet band hai — AI check ke liye online hona zaroori hai.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await requestAiSecondOpinion(snapshot, config.symbol);
      setAiResult(result);
      lastAiFingerprintRef.current = snapshot.signalPlan.fingerprint;
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI Monitor error.');
    } finally {
      setAiLoading(false);
    }
  }, [config.symbol, isOffline, snapshot]);

  // Optional auto-AI ONLY when toggle is ON and a NEW BUY/SELL setup appears (deduped by fingerprint)
  useEffect(() => {
    if (!autoAiOnSignal || isOffline || !snapshot.hasAnyData) return;
    if (sp.signal !== 'BUY' && sp.signal !== 'SELL') return;
    if (lastAiFingerprintRef.current === sp.fingerprint) return;
    lastAiFingerprintRef.current = sp.fingerprint;
    void runAiCheck();
  }, [autoAiOnSignal, isOffline, runAiCheck, snapshot.hasAnyData, sp.fingerprint, sp.signal]);

  // Signal lines rendered on M5 & M1 (and M15 when expanded) when active BUY/SELL or planned levels exist
  const activeSignalLines = useMemo<ChartSignalLine[]>(() => {
    if (sp.entryPrice === null || sp.slPrice === null || sp.tp1 === null || sp.tp2 === null || sp.tp3 === null) {
      return [];
    }
    const isActive = sp.signal === 'BUY' || sp.signal === 'SELL';
    const prefix = isActive ? sp.signal : 'WATCH';
    const isBuy = sp.signal === 'BUY' || (sp.signal === 'WAIT' && sp.tp1 > sp.entryPrice);
    const entryColor = isBuy ? '#089981' : '#F23645';
    return [
      {
        price: sp.entryPrice,
        label: `${prefix} ${sp.entryPrice.toFixed(2)}`,
        color: entryColor,
        width: isActive ? 2 : 1,
        dashed: !isActive,
      },
      {
        price: sp.slPrice,
        label: `SL ${sp.slPrice.toFixed(2)}`,
        color: '#DC2626',
        dashed: true,
        width: 1,
      },
      {
        price: sp.tp1,
        label: `TP1 ${sp.tp1.toFixed(2)}`,
        color: '#16A34A',
        dotted: true,
        width: 1,
      },
      {
        price: sp.tp2,
        label: `TP2 ${sp.tp2.toFixed(2)}`,
        color: '#059669',
        dotted: true,
        width: 1,
      },
      {
        price: sp.tp3,
        label: `TP3 ${sp.tp3.toFixed(2)}`,
        color: '#047857',
        dotted: true,
        width: isActive ? 2 : 1,
      },
    ];
  }, [sp]);

  const overlayFiltersMemo = useMemo(() => {
    const compact = {} as Record<LiveTimeframe, ChartOverlayFilter>;
    const expanded = {} as Record<LiveTimeframe, ChartOverlayFilter>;
    const fullClean: ChartOverlayFilter = { autoPositionBox: false };
    const fullWithLines: ChartOverlayFilter = { autoPositionBox: false, signalLines: activeSignalLines };
    const hasActiveSig = sp.signal === 'BUY' || sp.signal === 'SELL';

    for (const tf of ALL_LIVE_TIMEFRAMES) {
      const clean = roleCleanByTf[tf];
      const base = LIVE_TF_PROFILES[tf].overlayFilter;
      const showCompactLines = hasActiveSig && (tf === 'M5' || tf === 'M1');
      const showExpandedLines = tf === 'M5' || tf === 'M1' || tf === 'M15';

      compact[tf] = clean
        ? showCompactLines
          ? { ...base, signalLines: activeSignalLines }
          : base
        : showCompactLines
          ? fullWithLines
          : fullClean;

      expanded[tf] = clean
        ? showExpandedLines
          ? { ...base, signalLines: activeSignalLines }
          : base
        : showExpandedLines
          ? fullWithLines
          : fullClean;
    }
    return { compact, expanded };
  }, [activeSignalLines, roleCleanByTf, sp.signal]);

  const buildFilterForTf = useCallback(
    (tf: LiveTimeframe, isExpanded: boolean): ChartOverlayFilter =>
      isExpanded ? overlayFiltersMemo.expanded[tf] : overlayFiltersMemo.compact[tf],
    [overlayFiltersMemo]
  );

  const jumpToTf = useCallback(
    (tf: LiveTimeframe) => {
      if (isMobileLite) {
        setMobileTf(tf);
        setMobileTab('CHART');
      } else {
        setFocusedTf(tf);
        setDesktopLayout('SINGLE_1');
      }
    },
    [isMobileLite]
  );

  const filteredPoiRows = useMemo(() => {
    return snapshot.poiSheet.filter((r) => {
      if (poiTier !== 'ALL' && r.tier !== poiTier) return false;
      if (poiCategory !== 'ALL' && r.category !== poiCategory) return false;
      return true;
    });
  }, [poiCategory, poiTier, snapshot.poiSheet]);

  const checklistPassCount = sp.checklist.filter((c) => c.ok).length;

  const syncedTimeLabel = useMemo(() => {
    if (!lastSyncedIso) return null;
    const sec = Math.floor(Date.parse(lastSyncedIso) / 1000);
    return Number.isFinite(sec) ? `${toIstTimeStr(sec, true)} IST` : null;
  }, [lastSyncedIso]);

  const renderChartCard = (
    tf: LiveTimeframe,
    height: number,
    slotIndex?: number,
    isExpanded = false
  ) => {
    const profile = LIVE_TF_PROFILES[tf];
    const bars = liveCandlesByTf[tf] ?? [];
    const smc = snapshot.smcByTf[tf];
    const derived = derivedFromByTf[tf];
    const clean = roleCleanByTf[tf];
    const overlayFilter = buildFilterForTf(tf, isExpanded);
    const hasEnough = bars.length >= 3;

    return (
      <div
        key={slotIndex !== undefined ? `slot_${slotIndex}_${tf}` : `focus_${tf}`}
        className="flex flex-col rounded-lg border border-slate-200 bg-white overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-2.5 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            {slotIndex !== undefined && !isMobileLite ? (
              <select
                value={tf}
                onChange={(e) => {
                  const next = e.target.value as LiveTimeframe;
                  if (desktopLayout === 'GRID_2') {
                    setGrid2Slots((prev) => prev.map((item, idx) => (idx === slotIndex ? next : item)));
                  } else {
                    setGrid4Slots((prev) => prev.map((item, idx) => (idx === slotIndex ? next : item)));
                  }
                }}
                aria-label={`Chart slot ${slotIndex + 1} timeframe`}
                className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {ALL_LIVE_TIMEFRAMES.map((opt) => (
                  <option key={opt} value={opt}>
                    {LIVE_TF_LABELS[opt]}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-mono text-xs font-bold text-slate-900">{profile.label}</span>
            )}
            <span className="text-[11px] font-semibold text-slate-700 truncate">{profile.roleTitle}</span>
            {derived && (
              <span className="hidden sm:inline font-mono text-[10px] text-slate-400 whitespace-nowrap">
                from {LIVE_TF_LABELS[derived]}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasEnough && (
              <span className={`font-mono text-[10px] font-bold uppercase whitespace-nowrap ${biasTextClass(smc.bias)}`}>
                {smc.bias}
                <span className="hidden md:inline font-normal text-slate-400">
                  {' '}· {smc.priceZone === 'EQUILIBRIUM' ? 'EQ' : smc.priceZone.slice(0, 4)}
                </span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setRoleCleanByTf((prev) => ({ ...prev, [tf]: !prev[tf] }))}
              className={`rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                clean
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
              }`}
              title="Role Clean sirf is TF ki zaroori cheezein dikhata hai; Full sab overlays dikhata hai"
            >
              {clean ? 'Role Clean' : 'All Layers'}
            </button>
            {!isMobileLite && (
              <button
                type="button"
                onClick={() => {
                  if (desktopLayout === 'SINGLE_1' && focusedTf === tf) {
                    setDesktopLayout('GRID_4');
                  } else {
                    setFocusedTf(tf);
                    setDesktopLayout('SINGLE_1');
                  }
                }}
                className="rounded border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                title={isExpanded ? '4-Chart Grid par wapas jao' : `${profile.label} bada karo`}
              >
                {isExpanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-white px-2.5 py-1 text-[10px] text-slate-500">
          <span className="truncate">{profile.speakerChecksHinglish}</span>
          <span className="font-mono tabular-nums text-slate-400 shrink-0">{bars.length} bars</span>
        </div>

        <div className="relative">
          <TradingChartCanvas
            candles={bars}
            smc={smc}
            showSmcOverlay={true}
            maxLectureLevel={12}
            overlayFilter={overlayFilter}
            activeTool="NONE"
            drawings={EMPTY_DRAWINGS}
            onAddDrawing={NOOP_DRAW}
            activeTrades={EMPTY_TRADES}
            mistakeHighlightTime={null}
            height={height}
            emptyStateNode={
              <div className="text-center max-w-xs space-y-1.5">
                <div className="text-xs font-semibold text-slate-800">
                  {profile.label} me abhi data nahi hai
                </div>
                <p className="text-[11px] text-slate-500">
                  Lower timeframe (jaise M1/M5) connect karne par {profile.label} auto-resample ho jata hai — ya Multi-Tab me {profile.label} sheet jodo.
                </p>
              </div>
            }
          />
        </div>
      </div>
    );
  };

  const renderPoiSheet = () => (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
        <div>
          <h2 className="text-xs font-semibold text-slate-900">
            HTF &amp; LTF POI / Key Levels Sheet ({filteredPoiRows.length})
          </h2>
          <p className="text-[10px] text-slate-500">
            Live price ke sabse paas se sorted · Kisi bhi row par click karke us timeframe ka chart kholo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-[11px]">
            {(
              [
                ['ALL', 'All'],
                ['HTF', 'HTF (1W–1H)'],
                ['LTF', 'LTF (15M–1M)'],
              ] as Array<[PoiTierFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPoiTier(id)}
                className={`rounded px-2 py-0.5 font-medium whitespace-nowrap ${
                  poiTier === id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-[11px]">
            {(
              [
                ['ALL', 'All'],
                ['OB', 'OB'],
                ['FVG', 'FVG'],
                ['ADVANCED', 'Breaker/BPR'],
                ['KEY_LEVEL', 'Key Levels'],
              ] as Array<[PoiCategoryFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPoiCategory(id)}
                className={`rounded px-2 py-0.5 font-medium whitespace-nowrap ${
                  poiCategory === id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filteredPoiRows.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-slate-500">
          {snapshot.hasAnyData
            ? 'Is filter me abhi koi untouched POI ya key level nahi mila.'
            : 'Live data connect hone ke baad saare HTF/LTF OB, FVG, Breaker aur key levels yahan dikhenge.'}
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[380px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-white border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 px-3 font-semibold">TF</th>
                <th className="py-2 px-3 font-semibold">Level / Zone</th>
                <th className="py-2 px-3 font-semibold">Dir</th>
                <th className="py-2 px-3 font-semibold hidden md:table-cell">Role</th>
                <th className="py-2 px-3 font-semibold text-right">Price / Range</th>
                <th className="py-2 px-3 font-semibold text-right hidden sm:table-cell">50% MT</th>
                <th className="py-2 px-3 font-semibold hidden sm:table-cell">Status</th>
                <th className="py-2 px-3 font-semibold text-right">Dist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {filteredPoiRows.map((row: PoiSheetRow) => (
                <tr
                  key={row.id}
                  onClick={() => jumpToTf(row.tf)}
                  className="cursor-pointer hover:bg-slate-50 transition-colors"
                >
                  <td className="py-2 px-3 font-bold text-slate-900 whitespace-nowrap">
                    {row.tfLabel}
                    <span className="ml-1 font-sans text-[9px] font-normal text-slate-400">
                      {row.tier}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-sans font-medium text-slate-800 whitespace-nowrap">
                    {row.kindLabel}
                  </td>
                  <td
                    className={`py-2 px-3 text-[10px] font-bold whitespace-nowrap ${
                      row.direction === 'BULL'
                        ? 'text-emerald-700'
                        : row.direction === 'BEAR'
                          ? 'text-rose-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {row.direction}
                  </td>
                  <td className="py-2 px-3 font-sans text-[11px] text-slate-500 hidden md:table-cell whitespace-nowrap">
                    {row.role}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-900 whitespace-nowrap">
                    {row.top !== null
                      ? `${row.priceOrBottom.toFixed(2)} – ${row.top.toFixed(2)}`
                      : row.priceOrBottom.toFixed(2)}
                  </td>
                  <td className="py-2 px-3 text-right text-slate-600 hidden sm:table-cell whitespace-nowrap">
                    {row.mt50 !== null ? row.mt50.toFixed(2) : '—'}
                  </td>
                  <td className="py-2 px-3 font-sans text-[10px] font-semibold hidden sm:table-cell whitespace-nowrap">
                    <span
                      className={
                        row.status === 'UNTAPPED'
                          ? 'text-emerald-700'
                          : row.status === 'TAPPED'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                      }
                    >
                      {row.status}
                    </span>
                  </td>
                  <td
                    className={`py-2 px-3 text-right font-semibold whitespace-nowrap ${
                      Math.abs(row.distancePts) < 0.005
                        ? 'text-blue-700'
                        : row.distancePts > 0
                          ? 'text-slate-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {fmtSignedPts(row.distancePts)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderChecklist = () => (
    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-900">
          Lecture 11 Top-Down Rules ({checklistPassCount}/{sp.checklist.length} OK)
        </h3>
        <span className="text-[10px] text-slate-500">
          Entry TF: <strong className="font-mono text-slate-800">{LIVE_TF_LABELS[sp.entryTf]}</strong> · Body-Close CHoCH/BOS
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {sp.checklist.map((item) => (
          <div
            key={item.id}
            className="flex items-start gap-2 border-t border-slate-100 pt-1.5 text-[11px]"
          >
            {item.ok ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <div className="font-semibold text-slate-800">{item.label}</div>
              <div className="text-slate-500 truncate">{item.detail}</div>
            </div>
          </div>
        ))}
      </div>

      {sp.reasonsHinglish.length > 0 && (
        <div className="border-t border-slate-100 pt-2 space-y-1 text-[11px] text-emerald-800">
          {sp.reasonsHinglish.map((r, i) => (
            <div key={i} className="flex items-start gap-1.5">
              <Check className="h-3 w-3 shrink-0 mt-0.5" />
              <span>{stripMarkdownBold(r)}</span>
            </div>
          ))}
        </div>
      )}

      {sp.trapsHinglish.length > 0 && (
        <div className="border-t border-slate-100 pt-2 space-y-1 text-[11px] text-amber-800">
          {sp.trapsHinglish.map((t, i) => (
            <div key={i} className="flex items-start gap-1.5">
              <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5 text-amber-600" />
              <span>{stripMarkdownBold(t)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const verdictColor =
    sp.signal === 'BUY'
      ? 'text-emerald-700'
      : sp.signal === 'SELL'
        ? 'text-rose-700'
        : 'text-amber-700';

  const latestBarTs = snapshot.lastBarTimeByTf[sp.entryTf];

  return (
    <div className="space-y-3">
      {/* Compact Top Live Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-baseline gap-2">
            <h1 className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
              {config.symbol} Live
            </h1>
            <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
              {sp.currentPrice > 0 ? sp.currentPrice.toFixed(2) : '—'}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 whitespace-nowrap">
            {previewMode
              ? 'Local CSV Preview'
              : isOffline
                ? 'Offline (RAM Clear)'
                : isConnected && syncedTimeLabel
                  ? `Synced ${syncedTimeLabel}`
                  : 'Not connected'}
            {latestBarTs ? ` · Bar ${toIstShortLabel(latestBarTs)}` : ''}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Refresh Interval */}
          <select
            value={config.refreshSec}
            onChange={(e) => {
              const nextSec = Number(e.target.value) as LiveRefreshIntervalSec;
              const next = { ...config, refreshSec: nextSec };
              setConfig(next);
              if (!isMobileLite && validateLiveFeedConfig(next) === null) saveLiveFeedConfig(next);
            }}
            aria-label="Auto refresh interval"
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value={0}>Manual</option>
            <option value={15}>Every 15s</option>
            <option value={30}>Every 30s</option>
            <option value={60}>Every 1m</option>
            <option value={180}>Every 3m</option>
            <option value={300}>Every 5m</option>
          </select>

          <button
            type="button"
            disabled={syncing || isOffline || validateLiveFeedConfig(config) !== null}
            onClick={() => void syncNow(config, false)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync'}
          </button>

          {/* PC Desk vs Mobile Lite */}
          <div className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5 text-[11px] shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileLite(false)}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium whitespace-nowrap ${
                !isMobileLite ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="PC / Laptop: 4 charts ek saath"
            >
              <Monitor className="h-3 w-3" />
              <span className="hidden sm:inline">PC Desk</span>
            </button>
            <button
              type="button"
              onClick={() => setIsMobileLite(true)}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium whitespace-nowrap ${
                isMobileLite ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Mobile Lite: 1 chart at a time, sirf RAM me"
            >
              <Smartphone className="h-3 w-3" />
              <span className="hidden sm:inline">Mobile Lite</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleCopyMobileLink()}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
            title="Non-secret feed link copy karo aur phone browser me kholo"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Link2 className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{copiedLink ? 'Link Copied' : 'Mobile Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowStoragePanel((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
              showStoragePanel
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
            title="Offline storage dekho ya delete karo"
          >
            <HardDrive className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Storage</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSetup((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
              showSetup
                ? 'bg-blue-700 text-white'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>Feed URL</span>
          </button>
        </div>
      </div>

      {/* Inline Storage & Delete Drawer */}
      {showStoragePanel && (
        <StorageCleanupPanel
          tfStats={tfStats}
          onAfterClear={onAfterOfflineStorageClear}
          onClearLiveRam={clearLiveRam}
          liveRamBarCount={totalBarsInRam}
          onClose={() => setShowStoragePanel(false)}
          compact
        />
      )}

      {/* Collapsible Free Google Sheet / Apps Script Connection Drawer */}
      {showSetup && (
        <form
          onSubmit={(e) => void handleConnect(e)}
          className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div>
              <h2 className="text-xs font-semibold text-slate-900">
                100% Free Live Feed Connection (Google Sheet / Apps Script)
              </h2>
              <p className="text-[11px] text-slate-500">
                Jahan aapka MT5 data bhejta hai, uska Sheet ID ya Apps Script Web App URL paste karo. Live data mobile me save nahi hota (sirf RAM me).
              </p>
            </div>
            <div className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, sourceType: 'GOOGLE_SHEET' }))}
                className={`rounded px-2.5 py-1 font-medium whitespace-nowrap ${
                  config.sourceType === 'GOOGLE_SHEET'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                Google Sheet ID / URL
              </button>
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, sourceType: 'APPS_SCRIPT' }))}
                className={`rounded px-2.5 py-1 font-medium whitespace-nowrap ${
                  config.sourceType === 'APPS_SCRIPT'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                Apps Script Web App URL
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            {config.sourceType === 'GOOGLE_SHEET' ? (
              <div className="md:col-span-6">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Google Sheet URL ya Spreadsheet ID
                </label>
                <input
                  type="text"
                  value={config.sheetIdOrUrl}
                  onChange={(e) => setConfig((c) => ({ ...c, sheetIdOrUrl: e.target.value }))}
                  placeholder="https://docs.google.com/spreadsheets/d/1AbC.../edit ya sirf ID"
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                {config.sheetIdOrUrl && extractGoogleSheetId(config.sheetIdOrUrl) && (
                  <div className="mt-1 text-[10px] text-emerald-700 font-mono">
                    ID detected: {extractGoogleSheetId(config.sheetIdOrUrl)}
                  </div>
                )}
              </div>
            ) : (
              <div className="md:col-span-6">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Apps Script Web App URL
                </label>
                <input
                  type="url"
                  value={config.appsScriptUrl}
                  onChange={(e) => setConfig((c) => ({ ...c, appsScriptUrl: e.target.value }))}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
            )}

            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Symbol</label>
              <input
                type="text"
                value={config.symbol}
                onChange={(e) => setConfig((c) => ({ ...c, symbol: e.target.value.toUpperCase() }))}
                placeholder="XAUUSD"
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Sheet Timezone (Auto → IST +5:30)
              </label>
              <select
                value={config.tzOffsetMinutes}
                onChange={(e) => setConfig((c) => ({ ...c, tzOffsetMinutes: Number(e.target.value) }))}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {CSV_TIMEZONE_PRESETS.map((p) => (
                  <option key={p.offsetMinutes} value={p.offsetMinutes}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Single-Tab vs Multi-Tab */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, tabMode: 'SINGLE' }))}
                className={`rounded px-2 py-0.5 font-medium ${
                  config.tabMode === 'SINGLE' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                Single Tab (Auto Higher TFs)
              </button>
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, tabMode: 'MULTI' }))}
                className={`rounded px-2 py-0.5 font-medium ${
                  config.tabMode === 'MULTI' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                Multi-Tab (1W–1M)
              </button>
            </div>

            {config.tabMode === 'SINGLE' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={config.singleTabName}
                  onChange={(e) => setConfig((c) => ({ ...c, singleTabName: e.target.value }))}
                  placeholder={config.sourceType === 'APPS_SCRIPT' ? 'Tab name (optional)' : 'Tab name e.g. M5 or Sheet1'}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono text-slate-900 focus:border-blue-600 focus:outline-none w-44"
                />
                <select
                  value={config.singleTabTf}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, singleTabTf: e.target.value as 'AUTO' | Timeframe }))
                  }
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="AUTO">TF: Auto-detect</option>
                  {ALL_TIMEFRAMES.map((tf) => (
                    <option key={tf} value={tf}>
                      Base TF: {tf}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-slate-500">
                  M1/M5 dene par upar ke saare TFs (15M → 1W) auto-ban jayenge.
                </span>
              </div>
            )}
          </div>

          {config.tabMode === 'MULTI' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {ALL_LIVE_TIMEFRAMES.map((tf) => (
                <div key={tf}>
                  <label className="block font-mono text-[10px] font-semibold text-slate-600 mb-0.5">
                    {LIVE_TF_LABELS[tf]} Tab
                  </label>
                  <input
                    type="text"
                    value={config.multiTabNames[tf] ?? ''}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        multiTabNames: { ...c.multiTabNames, [tf]: e.target.value },
                      }))
                    }
                    placeholder="skip"
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono text-slate-900 placeholder:text-slate-300 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={syncing || isOffline}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Connect &amp; Load Live
              </button>
              <button
                type="button"
                onClick={handleLoadLocalCsvPreview}
                disabled={!hasOfflineCsv}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 whitespace-nowrap"
                title="Abhi tak upload kiye gaye CSV se 4-chart layout test karo"
              >
                Test with Local CSV
              </button>
              {(isConnected || previewMode) && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 whitespace-nowrap"
                >
                  <Unplug className="h-3.5 w-3.5" />
                  Disconnect
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAppsScript((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              {showAppsScript ? 'Hide' : 'Copy Free Apps Script Code'}
              {showAppsScript ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>

          <div className="text-[11px] text-slate-500">
            Google Sheet use karne ke liye Share → <strong className="text-slate-700">Anyone with the link (Viewer)</strong> set karo. Columns: <span className="font-mono text-slate-700">Date, Time, Open, High, Low, Close</span> (ya combined <span className="font-mono text-slate-700">Timestamp</span>).
          </div>

          {showAppsScript && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700">
                <span>
                  1. Sheet me <strong>Extensions → Apps Script</strong> kholo · 2. Paste &amp; Save · 3. <strong>Deploy → Web app → Who has access: Anyone</strong> · 4. URL upar paste karo.
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyAppsScript()}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100"
                >
                  {copiedScript ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
                  {copiedScript ? 'Copied' : 'Copy Code'}
                </button>
              </div>
              <pre className="max-h-56 overflow-auto rounded border border-slate-200 bg-white p-2.5 font-mono text-[10px] leading-relaxed text-slate-800">
                {FREE_APPS_SCRIPT_TEMPLATE}
              </pre>
            </div>
          )}
        </form>
      )}

      {/* Offline Guard Empty State */}
      {isOffline && !previewMode && (
        <div className="rounded-lg border border-slate-200 bg-white px-5 py-10 text-center space-y-3">
          <WifiOff className="h-7 w-7 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900">Internet Band Hai — Live Monitor Offline</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Mobile storage bachane ke liye live candles phone me save nahi kiye jaate. Internet wapas aate hi Live Sync apne aap chalega. Tab tak bina internet Offline Practice kar sakte ho.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenOfflinePractice}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Offline Practice Kholo
          </button>
        </div>
      )}

      {/* Sync Error / Warnings */}
      {syncError && (!isOffline || previewMode) && (
        <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{syncError}</span>
        </div>
      )}
      {syncWarnings.length > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
          {syncWarnings.join(' · ')}
        </div>
      )}

      {(!isOffline || previewMode) && (
        <>
          {/* Lecture 11 Multi-Timeframe Verdict + Speaker Entry/SL/TP1/TP2/TP3 Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 rounded-lg border border-slate-200 bg-white p-3">
            {/* Left: Verdict + 7-TF Bias Row */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-2.5 lg:border-r lg:border-slate-200 lg:pr-3">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <span className={`text-xl font-extrabold tracking-tight ${verdictColor}`}>
                    {sp.signal}
                  </span>
                  {sp.setupTier !== 'WAIT' && (
                    <span className="font-mono text-xs font-bold text-slate-700">
                      Tier {sp.setupTier}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500">
                    {LIVE_TF_LABELS[sp.entryTf]} · HTF{' '}
                    <strong className={biasTextClass(sp.htfBiasSummary.alignedDirection)}>
                      {sp.htfBiasSummary.alignedDirection}
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowL11Details((v) => !v)}
                  className="text-[11px] font-medium text-blue-700 hover:underline whitespace-nowrap"
                >
                  {checklistPassCount}/{sp.checklist.length} Rules {showL11Details ? '▴' : '▾'}
                </button>
              </div>

              {/* Clickable 7-TF Bias Strip */}
              <div className="grid grid-cols-7 gap-1 border-t border-slate-100 pt-2 text-center">
                {(
                  [
                    ['W1', sp.htfBiasSummary.w1],
                    ['D1', sp.htfBiasSummary.d1],
                    ['H4', sp.htfBiasSummary.h4],
                    ['H1', sp.htfBiasSummary.h1],
                    ['M15', sp.htfBiasSummary.m15],
                    ['M5', sp.htfBiasSummary.m5],
                    ['M1', sp.htfBiasSummary.m1],
                  ] as Array<[LiveTimeframe, string]>
                ).map(([tf, b]) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => jumpToTf(tf)}
                    className="rounded border border-slate-200 bg-slate-50/70 py-1 hover:border-blue-400 hover:bg-white transition-colors"
                    title={`${LIVE_TF_LABELS[tf]} chart kholo`}
                  >
                    <div className="font-mono text-[10px] font-bold text-slate-800">
                      {LIVE_TF_LABELS[tf]}
                    </div>
                    <div className={`font-mono text-[10px] font-bold ${biasTextClass(b)}`}>
                      {shortBias(b)}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Speaker Targets (Entry, SL, TP1, TP2, TP3) */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-slate-800">
                  {sp.signal === 'BUY' || sp.signal === 'SELL'
                    ? `Active Speaker ${sp.signal} Levels`
                    : 'WAIT — Planned Watch Levels (Entry mat lo)'}
                </span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {sp.riskPts !== null ? `Risk ${sp.riskPts.toFixed(2)} pts · Max ${sp.rrTp3 ?? 3}R` : 'No active levels'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 border-t border-slate-100 pt-2 font-mono tabular-nums">
                <div>
                  <div className="font-sans text-[10px] uppercase tracking-wide text-slate-500">
                    {sp.signal === 'WAIT' ? 'Watch Entry' : 'Entry'}
                  </div>
                  <div className="text-sm font-bold text-slate-900">{fmtPrice(sp.entryPrice)}</div>
                  <div className="font-sans text-[10px] text-slate-400 truncate">
                    {LIVE_TF_LABELS[sp.entryTf]} close/PoI
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[10px] uppercase tracking-wide text-rose-600">Stop Loss</div>
                  <div className="text-sm font-bold text-rose-700">{fmtPrice(sp.slPrice)}</div>
                  <div className="font-sans text-[10px] text-slate-400 truncate">{sp.slReason}</div>
                </div>
                <div>
                  <div className="font-sans text-[10px] uppercase tracking-wide text-emerald-700">
                    TP1 {sp.rrTp1 ? `(${sp.rrTp1}R)` : ''}
                  </div>
                  <div className="text-sm font-bold text-emerald-700">{fmtPrice(sp.tp1)}</div>
                  <div className="font-sans text-[10px] text-slate-400 truncate">{sp.tp1Reason}</div>
                </div>
                <div>
                  <div className="font-sans text-[10px] uppercase tracking-wide text-emerald-700">
                    TP2 {sp.rrTp2 ? `(${sp.rrTp2}R)` : ''}
                  </div>
                  <div className="text-sm font-bold text-emerald-700">{fmtPrice(sp.tp2)}</div>
                  <div className="font-sans text-[10px] text-slate-400 truncate">{sp.tp2Reason}</div>
                </div>
                <div>
                  <div className="font-sans text-[10px] uppercase tracking-wide text-emerald-800">
                    TP3 {sp.rrTp3 ? `(${sp.rrTp3}R)` : ''}
                  </div>
                  <div className="text-sm font-bold text-emerald-800">{fmtPrice(sp.tp3)}</div>
                  <div className="font-sans text-[10px] text-slate-400 truncate">{sp.tp3Reason}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Expandable Lecture 11 Rules Checklist */}
          {showL11Details && renderChecklist()}

          {/* Free Gemini AI Second-Opinion Monitor Strip (Server-Side) */}
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span className="text-xs font-semibold text-slate-900">
                  AI Second-Opinion Monitor
                </span>
                <span className="text-[11px] text-slate-500 hidden sm:inline">
                  {aiConfigured === false
                    ? 'AI server abhi inactive hai (rule engine live chal raha hai)'
                    : 'Free-tier Gemini Flash rule check (sirf button ya naye BUY/SELL par)'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAutoAiOnSignal((v) => !v)}
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                    autoAiOnSignal
                      ? 'border-blue-300 bg-blue-50 text-blue-700'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Auto AI on BUY/SELL: {autoAiOnSignal ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  disabled={aiLoading || !snapshot.hasAnyData || isOffline}
                  onClick={() => void runAiCheck()}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap"
                >
                  <Sparkles className="h-3 w-3" />
                  {aiLoading ? 'Checking...' : 'AI Check'}
                </button>
              </div>
            </div>

            {aiError && (
              <div className="text-[11px] text-rose-700 border-t border-slate-100 pt-1.5">{aiError}</div>
            )}

            {aiResult && !aiError && (
              <div className="border-t border-slate-100 pt-2 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-mono text-[11px] font-bold uppercase ${
                      aiResult.verdict === 'STRONG'
                        ? 'text-emerald-700'
                        : aiResult.verdict === 'TRAP'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                    }`}
                  >
                    AI Verdict: {aiResult.verdict}
                  </span>
                  <span className="text-slate-800">{stripMarkdownBold(aiResult.summaryHinglish)}</span>
                </div>
                {aiResult.riskChecks.length > 0 && (
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-600">
                    {aiResult.riskChecks.map((rc, i) => (
                      <span key={i}>• {stripMarkdownBold(rc)}</span>
                    ))}
                  </div>
                )}
                <div className="text-[11px] font-medium text-slate-700">
                  Note: {stripMarkdownBold(aiResult.actionNoteHinglish)}
                </div>
              </div>
            )}
          </div>

          {/* DESKTOP / LAPTOP WORKSPACE (4-Chart Default + All 7 TFs Switcher) */}
          {!isMobileLite ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setDesktopLayout('GRID_4')}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium whitespace-nowrap ${
                      desktopLayout === 'GRID_4' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />4 Charts
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesktopLayout('GRID_2')}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium whitespace-nowrap ${
                      desktopLayout === 'GRID_2' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Columns2 className="h-3.5 w-3.5" />2 Charts
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesktopLayout('SINGLE_1')}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium whitespace-nowrap ${
                      desktopLayout === 'SINGLE_1' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Square className="h-3.5 w-3.5" />1 Chart
                  </button>
                </div>

                {/* Quick 7-TF Focus Buttons */}
                <div className="flex items-center gap-1 overflow-x-auto">
                  <span className="text-[11px] text-slate-500 mr-1 whitespace-nowrap">Focus TF:</span>
                  {ALL_LIVE_TIMEFRAMES.map((tf) => {
                    const active = desktopLayout === 'SINGLE_1' && focusedTf === tf;
                    return (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => {
                          setFocusedTf(tf);
                          setDesktopLayout('SINGLE_1');
                        }}
                        className={`rounded border px-2 py-1 font-mono text-[11px] font-semibold whitespace-nowrap ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {LIVE_TF_LABELS[tf]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {desktopLayout === 'GRID_4' && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                  {grid4Slots.map((tf, idx) => renderChartCard(tf, 290, idx, false))}
                </div>
              )}

              {desktopLayout === 'GRID_2' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {grid2Slots.map((tf, idx) => renderChartCard(tf, 400, idx, false))}
                </div>
              )}

              {desktopLayout === 'SINGLE_1' && (
                <div>{renderChartCard(focusedTf, 480, undefined, true)}</div>
              )}

              {/* Full HTF & LTF POI Sheet */}
              {renderPoiSheet()}
            </div>
          ) : (
            /* MOBILE LITE MONITOR WORKSPACE (Only 1 chart mounted at a time!) */
            <div className="space-y-3">
              <div className="grid grid-cols-4 rounded-lg border border-slate-200 bg-white p-1 text-xs">
                {(
                  [
                    ['CHART', 'Chart'],
                    ['POI', `POI (${snapshot.poiSheet.length})`],
                    ['RULES', `Rules ${checklistPassCount}/7`],
                    ['STORAGE', 'Storage'],
                  ] as Array<[MobileTab, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMobileTab(id)}
                    className={`rounded-md py-2 text-[11px] font-semibold whitespace-nowrap ${
                      mobileTab === id ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {mobileTab === 'CHART' && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                    {ALL_LIVE_TIMEFRAMES.map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => setMobileTf(tf)}
                        className={`min-h-[38px] min-w-[46px] flex-1 rounded-md border font-mono text-xs font-bold whitespace-nowrap ${
                          mobileTf === tf
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {LIVE_TF_LABELS[tf]}
                      </button>
                    ))}
                  </div>
                  {renderChartCard(mobileTf, 310, undefined, true)}
                </div>
              )}

              {mobileTab === 'POI' && renderPoiSheet()}
              {mobileTab === 'RULES' && renderChecklist()}
              {mobileTab === 'STORAGE' && (
                <StorageCleanupPanel
                  tfStats={tfStats}
                  onAfterClear={onAfterOfflineStorageClear}
                  onClearLiveRam={clearLiveRam}
                  liveRamBarCount={totalBarsInRam}
                  compact
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
