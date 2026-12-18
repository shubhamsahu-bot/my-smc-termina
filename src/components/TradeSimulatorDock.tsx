import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckSquare,
  Lock,
  ShieldAlert,
  SkipForward,
  Square,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  Candle,
  DailyDisciplineState,
  PreTradeChecklist,
  SimulatedTrade,
  Timeframe,
} from '../types/trading';
import type { SmcAnalysisResult } from '../engine/smcDetector';
import {
  auditRealTradePosition,
  type RealTradeAuditReport,
} from '../engine/tradePostMortemAuditor';
import type { PostMortemChartOverlay } from './TradingChartCanvas';

interface TradeSimulatorDockProps {
  currentPrice: number;
  currentTime: number;
  timeframe: Timeframe;
  accountBalance: number;
  propFirmAccountSize: number;
  l12ToolActive: boolean;
  activeLectureOrder?: number;
  modeLabel?: string;
  discipline: DailyDisciplineState;
  activeTrades: SimulatedTrade[];
  candles?: Candle[];
  smc?: SmcAnalysisResult;
  htfBias?: { d1Bias: string; h1Bias: string };
  postMortemSeed?: {
    direction: 'LONG' | 'SHORT';
    entryPrice: number;
    slPrice?: number;
    tpPrice?: number;
    seq: number;
  } | null;
  onAuditOverlayChange?: (overlay: PostMortemChartOverlay | null) => void;
  onExecuteTrade: (trade: SimulatedTrade) => void;
  onPartialClose: (tradeId: string, fractionToClose: number, label: string) => void;
  onMoveSlBreakeven: (tradeId: string) => void;
  onToggleTrailingSl: (tradeId: string) => void;
  onCloseTradeMarket: (tradeId: string) => void;
  onCancelPendingOrder: (tradeId: string) => void;
  onResetTradingDay?: () => void;
  onUpdateDemoBalance?: (newCapital: number) => void;
  onStepTradeCandle?: () => void;
  canStepTradeCandle?: boolean;
}

const DEFAULT_CHECKLIST: PreTradeChecklist = {
  validKillzone: false,
  htfBiasAndUntappedPoi: false,
  liquiditySweepConfirmed: false,
  bodyCloseChoch: false,
  l12DeltaConfluence: false,
  slOutsidePoiMin3R: false,
};

export const TradeSimulatorDock: React.FC<TradeSimulatorDockProps> = ({
  currentPrice,
  currentTime,
  timeframe,
  accountBalance,
  propFirmAccountSize,
  l12ToolActive,
  activeLectureOrder = 12,
  modeLabel = 'PRACTICE',
  discipline,
  activeTrades,
  candles = [],
  smc,
  htfBias,
  postMortemSeed = null,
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
  canStepTradeCandle = false,
}) => {
  const [dockTab, setDockTab] = useState<'EXECUTION' | 'SL_AUDIT'>('EXECUTION');
  const [auditDir, setAuditDir] = useState<'LONG' | 'SHORT'>('LONG');
  const [auditEntryInput, setAuditEntryInput] = useState<string>('');
  const [auditSlInput, setAuditSlInput] = useState<string>('');
  const [auditTpInput, setAuditTpInput] = useState<string>('');
  const [auditReport, setAuditReport] = useState<RealTradeAuditReport | null>(null);
  const [showIdealOnChart, setShowIdealOnChart] = useState<boolean>(true);

  const [direction, setDirection] = useState<'LONG' | 'SHORT'>('LONG');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [levelMode, setLevelMode] = useState<'AUTO_RR' | 'CUSTOM'>('AUTO_RR');
  const [riskPercent, setRiskPercent] = useState<number>(1.0);
  const [sizingMode, setSizingMode] = useState<'AUTO_PCT' | 'CUSTOM_LOT'>('AUTO_PCT');
  const [customLotInput, setCustomLotInput] = useState<string>('0.10');
  const [demoCapitalInput, setDemoCapitalInput] = useState<string>(String(propFirmAccountSize));
  const [showDemoEditor, setShowDemoEditor] = useState<boolean>(false);
  const [entryInput, setEntryInput] = useState<string>('');
  const [slDistance, setSlDistance] = useState<number>(4.0);

  const [customSl, setCustomSl] = useState<string>('');
  const [customTp1, setCustomTp1] = useState<string>('');
  const [customTp2, setCustomTp2] = useState<string>('');
  const [customTp3, setCustomTp3] = useState<string>('');

  const [checklist, setChecklist] = useState<PreTradeChecklist>(DEFAULT_CHECKLIST);
  const [strictHabitGuard, setStrictHabitGuard] = useState<boolean>(true);
  const [habitFeedback, setHabitFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());
  const [dismissedAmbiguousId, setDismissedAmbiguousId] = useState<string | null>(null);

  // Auto-populate SL Audit + Custom Execution inputs whenever user places a Position Box on chart
  useEffect(() => {
    if (!postMortemSeed) return;
    const ep = Number(postMortemSeed.entryPrice.toFixed(2));
    const d = postMortemSeed.direction;
    const sl =
      postMortemSeed.slPrice !== undefined
        ? Number(postMortemSeed.slPrice.toFixed(2))
        : d === 'LONG'
          ? Number((ep - 4).toFixed(2))
          : Number((ep + 4).toFixed(2));
    const tp =
      postMortemSeed.tpPrice !== undefined
        ? Number(postMortemSeed.tpPrice.toFixed(2))
        : d === 'LONG'
          ? Number((ep + 12).toFixed(2))
          : Number((ep - 12).toFixed(2));
    setDirection(d);
    setEntryInput(ep.toFixed(2));
    setCustomSl(sl.toFixed(2));
    const risk = Math.max(0.5, Math.abs(ep - sl));
    const tp1Val = d === 'LONG' ? ep + risk * 2 : ep - risk * 2;
    const tp2Val = tp;
    const tp3Val = d === 'LONG' ? ep + risk * 4.5 : ep - risk * 4.5;
    setCustomTp1(tp1Val.toFixed(2));
    setCustomTp2(tp2Val.toFixed(2));
    setCustomTp3(tp3Val.toFixed(2));
    setLevelMode('CUSTOM');

    setDockTab('SL_AUDIT');
    setAuditDir(d);
    setAuditEntryInput(ep.toFixed(2));
    setAuditSlInput(sl.toFixed(2));
    setAuditTpInput(tp.toFixed(2));
    if (smc) {
      const rep = auditRealTradePosition({
        direction: d,
        entryPrice: ep,
        stopLoss: sl,
        takeProfit: tp,
        smc,
        candles,
        htfBias,
      });
      setAuditReport(rep);
      setShowIdealOnChart(true);
      onAuditOverlayChange?.({
        userDirection: d,
        userEntry: ep,
        userSl: sl,
        userTp: tp,
        idealDirection: rep.idealSetup.direction,
        idealEntry: rep.idealSetup.entryPrice,
        idealSl: rep.idealSetup.stopLoss,
        idealTp: rep.idealSetup.takeProfit,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postMortemSeed?.seq]);

  useEffect(() => {
    if (!discipline.cooldownUntilMs || discipline.cooldownUntilMs <= Date.now()) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [discipline.cooldownUntilMs]);

  const cooldownRemainingSec = discipline.cooldownUntilMs
    ? Math.max(0, Math.ceil((discipline.cooldownUntilMs - nowMs) / 1000))
    : 0;
  const inCooldown = cooldownRemainingSec > 0;
  const cooldownPct = Math.min(100, Math.round((cooldownRemainingSec / 60) * 100));
  const dailyTargetHit = discipline.realizedR >= 3.0;

  const entryPrice =
    orderType === 'LIMIT' && parseFloat(entryInput) > 0
      ? Number(parseFloat(entryInput).toFixed(2))
      : Number(currentPrice.toFixed(2));

  const safeAutoSlDist = Math.max(0.5, slDistance);

  const autoSl =
    direction === 'LONG'
      ? Number((entryPrice - safeAutoSlDist).toFixed(2))
      : Number((entryPrice + safeAutoSlDist).toFixed(2));
  const autoTp1 =
    direction === 'LONG'
      ? Number((entryPrice + safeAutoSlDist * 2).toFixed(2))
      : Number((entryPrice - safeAutoSlDist * 2).toFixed(2));
  const autoTp2 =
    direction === 'LONG'
      ? Number((entryPrice + safeAutoSlDist * 3).toFixed(2))
      : Number((entryPrice - safeAutoSlDist * 3).toFixed(2));
  const autoTp3 =
    direction === 'LONG'
      ? Number((entryPrice + safeAutoSlDist * 5).toFixed(2))
      : Number((entryPrice - safeAutoSlDist * 5).toFixed(2));

  const parsedCustomSl = parseFloat(customSl);
  const parsedCustomTp1 = parseFloat(customTp1);
  const parsedCustomTp2 = parseFloat(customTp2);
  const parsedCustomTp3 = parseFloat(customTp3);

  const stopLoss =
    levelMode === 'CUSTOM' && Number.isFinite(parsedCustomSl) && parsedCustomSl > 0
      ? Number(parsedCustomSl.toFixed(2))
      : autoSl;
  const tp1 =
    levelMode === 'CUSTOM' && Number.isFinite(parsedCustomTp1) && parsedCustomTp1 > 0
      ? Number(parsedCustomTp1.toFixed(2))
      : autoTp1;
  const tp2 =
    levelMode === 'CUSTOM' && Number.isFinite(parsedCustomTp2) && parsedCustomTp2 > 0
      ? Number(parsedCustomTp2.toFixed(2))
      : autoTp2;
  const tp3 =
    levelMode === 'CUSTOM' && Number.isFinite(parsedCustomTp3) && parsedCustomTp3 > 0
      ? Number(parsedCustomTp3.toFixed(2))
      : autoTp3;

  const slValidForDir =
    entryPrice > 0 && (direction === 'LONG' ? stopLoss < entryPrice : stopLoss > entryPrice);
  const tpValidForDir =
    entryPrice > 0 &&
    (direction === 'LONG'
      ? tp1 > entryPrice && tp2 >= tp1 && tp3 >= tp2
      : tp1 < entryPrice && tp2 <= tp1 && tp3 <= tp2);

  const effectiveSlDist = slValidForDir
    ? Math.max(0.25, Number(Math.abs(entryPrice - stopLoss).toFixed(2)))
    : safeAutoSlDist;

  const tp1R = Math.max(0, Math.abs(tp1 - entryPrice) / effectiveSlDist);
  const tp2R = Math.max(0, Math.abs(tp2 - entryPrice) / effectiveSlDist);
  const tp3R = Math.max(0, Math.abs(tp3 - entryPrice) / effectiveSlDist);

  const autoRiskDollars = Number(((propFirmAccountSize * riskPercent) / 100).toFixed(2));
  const autoLotSize = Number(Math.max(0.01, autoRiskDollars / (effectiveSlDist * 100)).toFixed(2));
  const parsedManualLot = Math.min(100, Math.max(0.01, parseFloat(customLotInput) || autoLotSize));
  const lotSize = sizingMode === 'CUSTOM_LOT' ? Number(parsedManualLot.toFixed(2)) : autoLotSize;
  const riskDollars =
    sizingMode === 'CUSTOM_LOT'
      ? Number((lotSize * effectiveSlDist * 100).toFixed(2))
      : autoRiskDollars;
  const effectiveRiskPct =
    propFirmAccountSize > 0 ? Number(((riskDollars / propFirmAccountSize) * 100).toFixed(2)) : riskPercent;

  const totalDrawdownPct = Number(
    Math.max(0, ((propFirmAccountSize - accountBalance) / Math.max(1, propFirmAccountSize)) * 100).toFixed(2)
  );
  const netBalancePct = Number(
    (((accountBalance - propFirmAccountSize) / Math.max(1, propFirmAccountSize)) * 100).toFixed(2)
  );

  const geometryError: string | null = !slValidForDir
    ? direction === 'LONG'
      ? 'BUY trade me SL hamesha Entry se NEECHE hona chahiye.'
      : 'SELL trade me SL hamesha Entry se UPAR hona chahiye.'
    : !tpValidForDir
      ? direction === 'LONG'
        ? 'BUY trade me TP1 < TP2 < TP3 Entry ke UPAR hona chahiye.'
        : 'SELL trade me TP1 > TP2 > TP3 Entry ke NEECHE hona chahiye.'
      : null;

  const requiredKeys: Array<keyof PreTradeChecklist> = [
    'validKillzone',
    'htfBiasAndUntappedPoi',
    'liquiditySweepConfirmed',
    'bodyCloseChoch',
    ...(l12ToolActive ? (['l12DeltaConfluence'] as Array<keyof PreTradeChecklist>) : []),
    'slOutsidePoiMin3R',
  ];

  // Live Speaker Eye-Check Audit directly from the active chart candles (L01–L12 Transcript Spec)
  const sessionLabel = smc ? `${smc.session.replace(/_/g, ' ')} · ${smc.nyTimeLabel}` : 'SESSION';
  const dirZones = smc
    ? smc.untappedZones.filter((z) =>
        direction === 'LONG'
          ? z.kind.startsWith('BULL') || z.kind === 'BPR'
          : z.kind.startsWith('BEAR') || z.kind === 'BPR'
      )
    : [];
  const leadPoi = smc?.currentBarTappedZone ?? dirZones[0] ?? smc?.untappedZones[0] ?? null;

  const isProTrend =
    !htfBias || htfBias.d1Bias === 'NEUTRAL'
      ? true
      : (direction === 'LONG' && htfBias.d1Bias === 'BULLISH') ||
        (direction === 'SHORT' && htfBias.d1Bias === 'BEARISH');

  const fiboZoneAligned = smc
    ? direction === 'LONG'
      ? smc.priceZone !== 'PREMIUM' || smc.openPriceCompliantLong
      : smc.priceZone !== 'DISCOUNT' || smc.openPriceCompliantShort
    : true;

  const inOteSweetZone = smc
    ? direction === 'LONG'
      ? currentPrice <= smc.ote62 && currentPrice >= smc.ote79
      : currentPrice >= smc.ote62 && currentPrice <= smc.ote79
    : false;

  const hasBodyStructureBreak = smc
    ? Boolean(smc.lastEvent?.type.includes('CHOCH') || smc.lastEvent?.type.includes('BOS')) ||
      smc.structuralSegments.some((s) => s.type.includes('CHOCH') || s.type.includes('BOS')) ||
      smc.markers.some((m) => m.type.includes('CHOCH') || m.type.includes('BOS'))
    : true;

  const biasFlipForDirection = smc
    ? (direction === 'LONG' && smc.biasHealth === 'BIAS_FLIP_ITL_BROKEN') ||
      (direction === 'SHORT' && smc.biasHealth === 'BIAS_FLIP_ITH_BROKEN')
    : false;

  const liveTruth: Record<
    keyof PreTradeChecklist,
    { ok: boolean; eyeQuestion: string; liveNote: string }
  > = {
    validKillzone: {
      ok: smc ? smc.inKillzone : true,
      eyeQuestion: 'London (02–05 NY) ya NY/LC (07–12 NY) Killzone chalu hai?',
      liveNote: smc
        ? smc.inKillzone
          ? `Active: ${sessionLabel} — Smart Money Killzone khuli hai.`
          : `Abhi ${sessionLabel} — Killzone se bahar check band rahega (WAIT habit).`
        : 'Session check karo.',
    },
    htfBiasAndUntappedPoi: {
      ok: smc
        ? fiboZoneAligned &&
          (dirZones.length > 0 || smc.currentBarTappedZone !== null) &&
          !(smc.currentBarTappedZone?.mtBreached)
        : true,
      eyeQuestion:
        direction === 'LONG'
          ? 'Price Fibo Discount (<0.5 Eq / OTE 0.705), OLHC & Untapped Bull PoI (50% MT intact) me hai?'
          : 'Price Fibo Premium (>0.5 Eq / OTE 0.705), OHLC & Untapped Bear PoI (50% MT intact) me hai?',
      liveNote: smc
        ? !fiboZoneAligned
          ? `${direction === 'LONG' ? 'BUY ke liye Discount (<0.5 Eq)' : 'SELL ke liye Premium (>0.5 Eq)'} me aane do — abhi ${smc.priceZone} me ho!`
          : smc.currentBarTappedZone?.mtBreached
            ? `PoI 50% MT (${smc.currentBarTappedZone.mt50.toFixed(2)}) breach ho chuka — is zone par entry mat lo!`
            : leadPoi
              ? `Fibo ${smc.priceZone}${inOteSweetZone ? ' · OTE Sweet Zone' : ''} · ${leadPoi.kind.replace('_', ' ')} (${leadPoi.bottom.toFixed(2)}–${leadPoi.top.toFixed(2)}, 50% MT ${leadPoi.mt50.toFixed(2)})`
              : `Abhi ${direction === 'LONG' ? 'Bullish' : 'Bearish'} Untapped PoI nahi mila — naya PoI banne do.`
        : 'HTF Bias, Fibo 50% aur Untapped PoI verify karo.',
    },
    liquiditySweepConfirmed: {
      ok: smc
        ? smc.idmTakenForCurrentLeg ||
          smc.currentBarSweptLiquidity !== null ||
          smc.asiaHighSwept ||
          smc.asiaLowSwept ||
          smc.structuralSegments.some((s) => s.type.includes('SWEEP') || s.type === 'IDM') ||
          smc.markers.some((m) => m.type.includes('SWEEP') || m.type === 'IDM')
        : true,
      eyeQuestion: 'Nearest Left IDM, Asian H/L ya PDH/PDL liquidity sweep ho chuki hai?',
      liveNote: smc
        ? smc.idmTakenForCurrentLeg || smc.currentBarSweptLiquidity !== null || smc.asiaHighSwept || smc.asiaLowSwept
          ? `Liquidity ✓ (${smc.currentBarSweptLiquidity ?? (smc.asiaLowSwept ? 'Asia Low Swept' : smc.asiaHighSwept ? 'Asia High Swept' : 'IDM Taken')}).`
          : smc.structuralSegments.some((s) => s.type === 'IDM' || s.type.includes('SWEEP'))
            ? `Chart par IDM/Sweep line confirmed hai (${smc.nearestIdmPrice?.toFixed(2) ?? 'Swing'}).`
            : `Abhi IDM (${smc.nearestIdmPrice?.toFixed(2) ?? 'Pending'}) ya Asia/PDH-PDL sweep baaki hai!`
        : 'Liquidity sweep confirm karo.',
    },
    bodyCloseChoch: {
      ok: smc
        ? !smc.isCurrentInsideBar &&
          !smc.fakeTrapLegWarning &&
          !biasFlipForDirection &&
          hasBodyStructureBreak
        : true,
      eyeQuestion: 'Inside Bar/Fake Leg ke bina clear Body-Close BOS/CHoCH aur ITH/ITL safe hai?',
      liveNote: smc
        ? smc.isCurrentInsideBar
          ? 'Abhi Inside Bar chal rahi hai — Mother Candle break hone tak WAIT karo!'
          : smc.fakeTrapLegWarning
            ? smc.fakeTrapLegWarning
            : biasFlipForDirection
              ? smc.biasHealthHinglish
              : hasBodyStructureBreak
                ? `Body-Close ${smc.lastEvent?.label ?? 'BOS/CHoCH'} ✓ (${smc.chochBoundaryTag ?? 'Level'} ${smc.chochBoundaryPrice?.toFixed(2) ?? '—'}).`
                : 'Abhi valid Body-Close CHoCH/BOS confirm nahi hua — sirf wick dekh ke mat koodo!'
        : 'Body-Close confirmation dekho.',
    },
    l12DeltaConfluence: {
      ok: !l12ToolActive || !smc || !smc.primeTool.signal.includes('TRAP'),
      eyeQuestion: 'L12 Tool 01 Fort me Pattern 1–5 (5A/5B Trap) ke bina clear alignment hai?',
      liveNote: smc
        ? `Tool 01 Fort: ${smc.primeTool.signal.replace(/_/g, ' ')} (Control ${smc.primeTool.canonicalPressure.toFixed(1)}, Attack ${smc.primeTool.candleDirectionBalance})`
        : 'L12 Delta confluence check karo.',
    },
    slOutsidePoiMin3R: {
      ok: geometryError === null && tp3R >= 3.0,
      eyeQuestion: 'SL PoI ke bahar, TP3 >= 1:3 RR aur Pro vs Counter target set hai?',
      liveNote: `SL ${stopLoss.toFixed(2)} · TP3 RR 1:${tp3R.toFixed(1)} ${tp3R >= 3 ? '(>= 1:3 OK)' : '(1:3 se kam — RR badhao!)'}`,
    },
  };

  // Auto-uncheck stale manual ticks whenever candle/direction flips a live confirmation back to false
  const strictValidationSignature = `${currentTime}|${direction}|${l12ToolActive}|${liveTruth.validKillzone.ok}|${liveTruth.htfBiasAndUntappedPoi.ok}|${liveTruth.liquiditySweepConfirmed.ok}|${liveTruth.bodyCloseChoch.ok}|${liveTruth.l12DeltaConfluence.ok}|${liveTruth.slOutsidePoiMin3R.ok}`;

  useEffect(() => {
    if (!strictHabitGuard) return;
    setChecklist((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const k of requiredKeys) {
        if (prev[k] && !liveTruth[k].ok) {
          next[k] = false;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strictHabitGuard, strictValidationSignature]);

  const livePassedCount = requiredKeys.filter((k) => liveTruth[k].ok).length;
  const firstMissingKey = requiredKeys.find((k) => !liveTruth[k].ok) ?? null;
  const nextPromptKey = requiredKeys.find((k) => liveTruth[k].ok && !checklist[k]) ?? null;

  const checkedCount = requiredKeys.filter((k) => checklist[k]).length;
  const remainingChecks = requiredKeys.length - checkedCount;
  const checklistComplete = remainingChecks === 0;

  const canSubmit = checklistComplete && !inCooldown && entryPrice > 0 && geometryError === null;

  const switchDirection = (nextDir: 'LONG' | 'SHORT') => {
    setDirection(nextDir);
    if (levelMode === 'CUSTOM' && entryPrice > 0) {
      const d = safeAutoSlDist;
      setCustomSl((nextDir === 'LONG' ? entryPrice - d : entryPrice + d).toFixed(2));
      setCustomTp1((nextDir === 'LONG' ? entryPrice + d * 2 : entryPrice - d * 2).toFixed(2));
      setCustomTp2((nextDir === 'LONG' ? entryPrice + d * 3 : entryPrice - d * 3).toFixed(2));
      setCustomTp3((nextDir === 'LONG' ? entryPrice + d * 5 : entryPrice - d * 5).toFixed(2));
    }
  };

  const handleEnableCustomMode = () => {
    setLevelMode('CUSTOM');
    setCustomSl(autoSl.toFixed(2));
    setCustomTp1(autoTp1.toFixed(2));
    setCustomTp2(autoTp2.toFixed(2));
    setCustomTp3(autoTp3.toFixed(2));
  };

  const handleSubmitOrder = (execDir: 'LONG' | 'SHORT') => {
    if (!checklistComplete || inCooldown || entryPrice <= 0) return;

    const useCustom = levelMode === 'CUSTOM' && execDir === direction;
    const finalSl = useCustom
      ? stopLoss
      : execDir === 'LONG'
        ? Number((entryPrice - safeAutoSlDist).toFixed(2))
        : Number((entryPrice + safeAutoSlDist).toFixed(2));
    const finalTp1 = useCustom
      ? tp1
      : execDir === 'LONG'
        ? Number((entryPrice + safeAutoSlDist * 2).toFixed(2))
        : Number((entryPrice - safeAutoSlDist * 2).toFixed(2));
    const finalTp2 = useCustom
      ? tp2
      : execDir === 'LONG'
        ? Number((entryPrice + safeAutoSlDist * 3).toFixed(2))
        : Number((entryPrice - safeAutoSlDist * 3).toFixed(2));
    const finalTp3 = useCustom
      ? tp3
      : execDir === 'LONG'
        ? Number((entryPrice + safeAutoSlDist * 5).toFixed(2))
        : Number((entryPrice - safeAutoSlDist * 5).toFixed(2));

    const validOrderSl = execDir === 'LONG' ? finalSl < entryPrice : finalSl > entryPrice;
    if (!validOrderSl) return;

    const finalSlDist = Math.max(0.25, Math.abs(entryPrice - finalSl));
    const finalLot =
      sizingMode === 'CUSTOM_LOT'
        ? lotSize
        : Number(Math.max(0.01, riskDollars / (finalSlDist * 100)).toFixed(2));
    const finalRiskDollars =
      sizingMode === 'CUSTOM_LOT'
        ? Number((finalLot * finalSlDist * 100).toFixed(2))
        : riskDollars;
    const finalRiskPct =
      propFirmAccountSize > 0
        ? Number(((finalRiskDollars / propFirmAccountSize) * 100).toFixed(2))
        : riskPercent;
    const greedViolation = discipline.realizedR >= 3.0;

    const newTrade: SimulatedTrade = {
      id: `trd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      openedAtIso: new Date().toISOString(),
      candleTime: currentTime,
      timeframe,
      direction: execDir,
      orderType,
      status: orderType === 'MARKET' ? 'OPEN' : 'PENDING',
      entryPrice,
      stopLoss: finalSl,
      initialStopLoss: finalSl,
      tp1: finalTp1,
      tp2: finalTp2,
      tp3: finalTp3,
      accountBalanceAtEntry: accountBalance,
      riskPercent: finalRiskPct,
      riskDollars: finalRiskDollars,
      lotSize: finalLot,
      remainingFraction: 1.0,
      realizedR: 0,
      realizedPnlDollars: 0,
      tp1Hit: false,
      tp2Hit: false,
      tp3Hit: false,
      breakevenActive: false,
      trailingSlActive: false,
      ambiguousCandleFlag: false,
      greedPenaltyApplied: greedViolation,
      greedPenaltyReason: greedViolation
        ? 'Daily Target Lock (+3R) ke baad extra trade liya — Overtrading/Greed Penalty lagi.'
        : undefined,
      checklistSnapshot: { ...checklist },
    };

    setDirection(execDir);
    onExecuteTrade(newTrade);
    setChecklist(DEFAULT_CHECKLIST);
    setHabitFeedback(null);
  };

  const toggleCheck = (key: keyof PreTradeChecklist) => {
    const nextVal = !checklist[key];
    const check = liveTruth[key];
    if (nextVal && strictHabitGuard && !check.ok) {
      setHabitFeedback({
        ok: false,
        message: `Ruko! Bina aankhon se dekhe tick mat lagao — Live Chart Audit: ${check.liveNote}`,
      });
      return;
    }
    setChecklist((prev) => ({ ...prev, [key]: nextVal }));
    if (nextVal) {
      setHabitFeedback({
        ok: true,
        message: `Sahi Pakda! Live chart verify: ${check.liveNote}`,
      });
    } else {
      setHabitFeedback(null);
    }
  };

  const openOrPending = activeTrades.filter((t) => t.status !== 'CLOSED');
  const recentClosed = activeTrades.filter((t) => t.status === 'CLOSED').slice(0, 3);
  const latestAmbiguous = activeTrades.find(
    (t) => t.ambiguousCandleFlag && t.id !== dismissedAmbiguousId
  );

  return (
    <div className="rounded-lg border border-slate-200 bg-white flex flex-col shadow-xs">
      {/* Header & Prop-Firm $100K Summary */}
      <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Trade Execution Simulator
          </h3>
          <span
            className={`text-xs font-mono tabular-nums font-semibold ${
              discipline.realizedR > 0
                ? 'text-emerald-700'
                : discipline.realizedR < 0
                  ? 'text-rose-600'
                  : 'text-slate-600'
            }`}
          >
            Aaj: {discipline.realizedR >= 0 ? '+' : ''}
            {discipline.realizedR.toFixed(2)}R / +3.0R
          </span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
          <span className="text-slate-900 font-semibold">
            ${accountBalance.toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </span>
          <span className={netBalancePct >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
            ({netBalancePct >= 0 ? '+' : ''}
            {netBalancePct.toFixed(2)}%)
          </span>
          <span aria-hidden="true">·</span>
          <span>DD {totalDrawdownPct.toFixed(1)}%/10%</span>
          <span aria-hidden="true">·</span>
          <span className={discipline.consecutiveLosses >= 1 ? 'text-amber-700 font-semibold' : 'text-slate-500'}>
            Loss Streak {discipline.consecutiveLosses}/2
          </span>
        </div>

        {/* Clean 2-Tab Mode Switch: Demo Execution vs Real Trade SL Post-Mortem Audit */}
        <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setDockTab('EXECUTION')}
            className={`rounded py-1 font-semibold transition-colors ${
              dockTab === 'EXECUTION'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Demo Execution
          </button>
          <button
            type="button"
            onClick={() => {
              setDockTab('SL_AUDIT');
              if (!auditEntryInput && currentPrice > 0) {
                const ep = Number(currentPrice.toFixed(2));
                setAuditEntryInput(ep.toFixed(2));
                setAuditSlInput((auditDir === 'LONG' ? ep - 4 : ep + 4).toFixed(2));
                setAuditTpInput((auditDir === 'LONG' ? ep + 12 : ep - 12).toFixed(2));
              }
            }}
            className={`rounded py-1 font-semibold transition-colors ${
              dockTab === 'SL_AUDIT'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            SL Audit (Real Trade)
          </button>
        </div>
      </div>

      {/* Real-Market Trade & SL Post-Mortem Auditor Tab */}
      {dockTab === 'SL_AUDIT' && (
        <div className="p-3.5 space-y-3 border-b border-slate-200 text-xs">
          <div className="rounded-md border border-blue-200 bg-blue-50/70 p-2.5 text-[11px] text-slate-800 leading-relaxed">
            <strong className="text-blue-800">Real Market SL Post-Mortem:</strong> Jis din aur candle par aapne real trade liya tha (ya SL hit hua), us CSV date par jaakar apni <strong>Position (Entry / SL / TP)</strong> daalo ya chart par <strong>Long/Short Pos</strong> click karo — app turant batayega rule ke hisaab se kya galat tha aur kya hona chahiye tha.
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setAuditDir('LONG');
                  const ep = parseFloat(auditEntryInput) || currentPrice;
                  if (ep > 0) {
                    setAuditSlInput((ep - 4).toFixed(2));
                    setAuditTpInput((ep + 12).toFixed(2));
                  }
                }}
                className={`py-1 text-[11px] font-semibold rounded ${
                  auditDir === 'LONG' ? 'bg-[#089981] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                BUY Trade
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuditDir('SHORT');
                  const ep = parseFloat(auditEntryInput) || currentPrice;
                  if (ep > 0) {
                    setAuditSlInput((ep + 4).toFixed(2));
                    setAuditTpInput((ep - 12).toFixed(2));
                  }
                }}
                className={`py-1 text-[11px] font-semibold rounded ${
                  auditDir === 'SHORT' ? 'bg-[#F23645] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                SELL Trade
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                const ep = Number(currentPrice.toFixed(2));
                setAuditEntryInput(ep.toFixed(2));
                setAuditSlInput((auditDir === 'LONG' ? ep - 4 : ep + 4).toFixed(2));
                setAuditTpInput((auditDir === 'LONG' ? ep + 12 : ep - 12).toFixed(2));
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100"
            >
              Current Candle Fill
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">Entry</span>
              <input
                type="number"
                step={0.1}
                value={auditEntryInput}
                onChange={(e) => setAuditEntryInput(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-rose-700 font-medium">Aapka SL</span>
              <input
                type="number"
                step={0.1}
                value={auditSlInput}
                onChange={(e) => setAuditSlInput(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900 focus:border-rose-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-emerald-700 font-medium">Aapka TP</span>
              <input
                type="number"
                step={0.1}
                value={auditTpInput}
                onChange={(e) => setAuditTpInput(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!smc) return;
                const ep = parseFloat(auditEntryInput) || currentPrice;
                const sl = parseFloat(auditSlInput) || (auditDir === 'LONG' ? ep - 4 : ep + 4);
                const tp = parseFloat(auditTpInput) || (auditDir === 'LONG' ? ep + 12 : ep - 12);
                const rep = auditRealTradePosition({
                  direction: auditDir,
                  entryPrice: ep,
                  stopLoss: sl,
                  takeProfit: tp,
                  smc,
                  candles,
                  htfBias,
                });
                setAuditReport(rep);
                onAuditOverlayChange?.({
                  userDirection: auditDir,
                  userEntry: ep,
                  userSl: sl,
                  userTp: tp,
                  idealDirection: showIdealOnChart ? rep.idealSetup.direction : undefined,
                  idealEntry: showIdealOnChart ? rep.idealSetup.entryPrice : undefined,
                  idealSl: showIdealOnChart ? rep.idealSetup.stopLoss : undefined,
                  idealTp: showIdealOnChart ? rep.idealSetup.takeProfit : undefined,
                });
              }}
              className="flex-1 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Rulebook Audit Karo (SL Kyon Gaya?)
            </button>
            {auditReport && (
              <button
                type="button"
                onClick={() => {
                  setAuditReport(null);
                  onAuditOverlayChange?.(null);
                }}
                className="rounded border border-slate-300 bg-white px-2.5 py-2 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                Clear
              </button>
            )}
          </div>

          {auditReport && (
            <div className="space-y-2.5 pt-1">
              <div
                className={`rounded-md border p-2.5 space-y-1 ${
                  auditReport.verdict === 'RULE_ALIGNED'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                    : auditReport.verdict === 'RISKY_WARNING'
                      ? 'border-amber-300 bg-amber-50 text-amber-950'
                      : 'border-rose-300 bg-rose-50 text-rose-950'
                }`}
              >
                <div className="flex items-center justify-between font-bold text-xs">
                  <span>{auditReport.headlineHinglish}</span>
                </div>
                <p className="text-[11px] leading-relaxed">{auditReport.slRootCauseHinglish}</p>
              </div>

              {auditReport.violations.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-semibold text-rose-800 text-[11px]">
                    Kya Galat Tha vs Aisa Hona Chahiye Tha ({auditReport.violations.length}):
                  </div>
                  {auditReport.violations.map((v, i) => (
                    <div
                      key={`${v.ruleCode}_${i}`}
                      className="rounded border border-rose-200 bg-white p-2 space-y-1 text-[11px]"
                    >
                      <div className="font-semibold text-slate-900">
                        <span className="font-mono text-rose-700 mr-1">[{v.ruleCode}]</span>
                        {v.title}
                      </div>
                      <div className="text-rose-800">
                        <strong>Galat:</strong> {v.whatWentWrong}
                      </div>
                      <div className="text-emerald-800">
                        <strong>Sahi Rule:</strong> {v.whatShouldHaveBeen}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Ideal Corrected Speaker Position */}
              <div className="rounded-md border border-emerald-300 bg-emerald-50/70 p-2.5 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-emerald-900">
                    Speaker Corrected Setup ({auditReport.idealSetup.direction === 'LONG' ? 'BUY' : 'SELL'} · 1:{auditReport.idealSetup.rr} RR)
                  </strong>
                  <button
                    type="button"
                    onClick={() => {
                      const nextShow = !showIdealOnChart;
                      setShowIdealOnChart(nextShow);
                      const ep = parseFloat(auditEntryInput) || currentPrice;
                      const sl = parseFloat(auditSlInput) || ep - 4;
                      const tp = parseFloat(auditTpInput) || ep + 12;
                      onAuditOverlayChange?.({
                        userDirection: auditDir,
                        userEntry: ep,
                        userSl: sl,
                        userTp: tp,
                        idealDirection: nextShow ? auditReport.idealSetup.direction : undefined,
                        idealEntry: nextShow ? auditReport.idealSetup.entryPrice : undefined,
                        idealSl: nextShow ? auditReport.idealSetup.stopLoss : undefined,
                        idealTp: nextShow ? auditReport.idealSetup.takeProfit : undefined,
                      });
                    }}
                    className="rounded border border-emerald-400 bg-white px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    {showIdealOnChart ? 'Chart Compare: ON' : 'Chart Par Dikhao'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5 font-mono tabular-nums text-[10px] text-slate-800">
                  <div>Entry: <strong>{auditReport.idealSetup.entryPrice.toFixed(2)}</strong></div>
                  <div>SL: <strong className="text-rose-700">{auditReport.idealSetup.stopLoss.toFixed(2)}</strong></div>
                  <div>TP: <strong className="text-emerald-700">{auditReport.idealSetup.takeProfit.toFixed(2)}</strong></div>
                </div>
                <p className="text-slate-800 leading-snug">{auditReport.idealSetup.reasonHinglish}</p>
              </div>

              {auditReport.passedChecks.length > 0 && (
                <div className="rounded border border-slate-200 bg-slate-50 p-2 space-y-0.5 text-[10px] text-slate-700">
                  <div className="font-semibold text-slate-900">Jo Sahi Tha:</div>
                  {auditReport.passedChecks.map((p, idx) => (
                    <div key={idx}>• {p}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {dockTab === 'EXECUTION' && (
      <>

      {/* Ambiguous OHLC Candle Flag Alert (Saral Hinglish) */}
      {latestAmbiguous && (
        <div className="mx-3 mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>Ambiguous OHLC Candle Flag</span>
            </div>
            <button
              type="button"
              onClick={() => setDismissedAmbiguousId(latestAmbiguous.id)}
              className="text-amber-700 hover:text-amber-950"
              aria-label="Alert band karo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1.5 text-amber-900 leading-relaxed">
            Ek hi candle ke High-Low ne aapke <strong>SL</strong> aur{' '}
            <strong>TP</strong> dono ko touch kiya. Historical OHLC bar me exact tick order confirm nahi hota, isliye Prop-Firm safe rule se ise{' '}
            <strong className="text-rose-700">SL Hit</strong> count kiya gaya hai — exact confirmation ke liye chhote TF (<span className="font-mono">M5/M1</span>) par check karo.
          </p>
        </div>
      )}

      {/* 1-Loss Early Warning (Before 60s Shield triggers) */}
      {!inCooldown && discipline.consecutiveLosses === 1 && (
        <div className="mx-3 mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          <strong>Discipline Alert (1/2 SL):</strong> Ek SL lag chuka hai. Agla setup bina valid Sweep aur Body-Close CHoCH ke mat lo — ek aur loss par 60s Cool-Down Lock lag jayega.
        </div>
      )}

      {/* Revenge-Trading 60s Cooldown Shield */}
      {inCooldown && (
        <div className="mx-3 mt-3 rounded-md border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900 space-y-2">
          <div className="flex items-center justify-between gap-2 font-semibold text-rose-800">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Revenge-Trading Shield — {cooldownRemainingSec}s Lock
            </span>
            <span className="font-mono tabular-nums text-[11px]">2 SL Hit</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded bg-rose-200">
            <div
              className="h-full bg-rose-600 transition-all duration-500"
              style={{ width: `${cooldownPct}%` }}
            />
          </div>
          <p className="text-rose-800 leading-relaxed">
            Lagatar 2 SL hit hue hain, isliye 60 second tak BUY/SELL locked hai. Gussa ya FOMO me trade mat karo — pichhli 2 trades ka audit karo: kya valid Killzone, Sweep aur Body-Close CHoCH tha?
          </p>
        </div>
      )}

      {/* Daily Target +3R Greed Shield Banner */}
      {dailyTargetHit && (
        <div className="mx-3 mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
          <div className="flex items-center justify-between gap-2 font-semibold text-amber-900">
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              +3R Daily Target Greed Lock
            </span>
            <span className="font-mono tabular-nums text-[11px]">
              Penalties: {discipline.greedPenaltiesCount}
            </span>
          </div>
          <p className="text-amber-900 leading-relaxed">
            Badhai ho! Aaj ka +3R institutional target pura ho gaya hai. Ab screen band karne ka time hai — iske baad koi bhi extra trade loge to <strong className="text-rose-700">Greed / Overtrading Penalty</strong> lagegi, chahe trade profit me hi kyun na jaye!
          </p>
          {onResetTradingDay && (
            <button
              type="button"
              onClick={onResetTradingDay}
              className="rounded border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
            >
              Naya Trading Din Shuru Karo (Reset +3R Lock)
            </button>
          )}
        </div>
      )}

      {/* Demo Money & Lot Size Risk Calculator Card */}
      <div className="p-3.5 space-y-3 border-b border-slate-200">
        <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
              <Calculator className="h-3.5 w-3.5 text-blue-600" />
              Demo Money (${propFirmAccountSize.toLocaleString('en-US')})
            </span>
            <div className="flex items-center gap-1.5">
              {onUpdateDemoBalance && (
                <button
                  type="button"
                  onClick={() => {
                    setDemoCapitalInput(String(propFirmAccountSize));
                    setShowDemoEditor((v) => !v);
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  {showDemoEditor ? 'Band Karo' : 'Set Demo Money'}
                </button>
              )}
              <span className="font-mono tabular-nums text-[11px] font-semibold text-blue-700">
                Lot: {lotSize.toFixed(2)}
              </span>
            </div>
          </div>

          {showDemoEditor && onUpdateDemoBalance && (
            <div className="rounded border border-blue-200 bg-white p-2 space-y-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-1">
                {[500, 1000, 5000, 10000, 50000, 100000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setDemoCapitalInput(String(amt));
                      onUpdateDemoBalance(amt);
                      setShowDemoEditor(false);
                    }}
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${
                      propFirmAccountSize === amt
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    ${amt >= 1000 ? `${amt / 1000}K` : amt}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={100}
                  max={1000000}
                  step={100}
                  value={demoCapitalInput}
                  onChange={(e) => setDemoCapitalInput(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  placeholder="Apna Demo Capital ($) daalo"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = Math.min(1000000, Math.max(100, Math.round(parseFloat(demoCapitalInput) || 10000)));
                    onUpdateDemoBalance(val);
                    setShowDemoEditor(false);
                  }}
                  className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  Apply / Reset
                </button>
              </div>
            </div>
          )}

          {/* Auto Risk % vs Manual Lot Mode Toggle */}
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSizingMode('AUTO_PCT')}
                className={`rounded px-2 py-0.5 font-medium ${
                  sizingMode === 'AUTO_PCT'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                Auto Risk %
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomLotInput(autoLotSize.toFixed(2));
                  setSizingMode('CUSTOM_LOT');
                }}
                className={`rounded px-2 py-0.5 font-medium ${
                  sizingMode === 'CUSTOM_LOT'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                Manual Lot
              </button>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-rose-600">
              Risk: -${riskDollars.toFixed(0)} ({effectiveRiskPct.toFixed(2)}%)
            </span>
          </div>

          {sizingMode === 'AUTO_PCT' ? (
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                {[0.5, 1.0, 1.5, 2.0].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setRiskPercent(pct)}
                    className={`rounded px-2 py-0.5 font-mono text-[11px] transition-colors ${
                      riskPercent === pct
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <span className="text-[10px] font-mono text-slate-600">
                1% = ${((propFirmAccountSize * 1) / 100).toFixed(0)}
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[11px] text-slate-600 whitespace-nowrap">Lot Size (0.01–50):</span>
              <input
                type="number"
                min={0.01}
                max={50}
                step={0.01}
                value={customLotInput}
                onChange={(e) => setCustomLotInput(e.target.value)}
                className="w-28 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          <div className="text-[11px] text-slate-600 leading-snug">
            {sizingMode === 'AUTO_PCT' ? (
              <>
                Formula: <span className="font-mono text-slate-800">${riskDollars.toFixed(0)} ÷ ({effectiveSlDist.toFixed(2)} pts × $100)</span> ={' '}
                <strong className="font-mono text-slate-900">{lotSize.toFixed(2)} lot</strong>
              </>
            ) : (
              <>
                Manual: <strong className="font-mono text-slate-900">{lotSize.toFixed(2)} lot</strong> ×{' '}
                <span className="font-mono text-slate-800">{effectiveSlDist.toFixed(2)} pts SL</span> ={' '}
                <strong className="font-mono text-rose-700">-${riskDollars.toFixed(2)}</strong>
              </>
            )}
          </div>
        </div>

        {/* Direction Preview + Order Type */}
        <div className="grid grid-cols-2 gap-2">
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-md border border-slate-200">
            <button
              type="button"
              onClick={() => switchDirection('LONG')}
              className={`py-1 text-[11px] font-semibold rounded transition-colors ${
                direction === 'LONG'
                  ? 'bg-[#089981] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              BUY Plan
            </button>
            <button
              type="button"
              onClick={() => switchDirection('SHORT')}
              className={`py-1 text-[11px] font-semibold rounded transition-colors ${
                direction === 'SHORT'
                  ? 'bg-[#F23645] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              SELL Plan
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-md border border-slate-200">
            <button
              type="button"
              onClick={() => setOrderType('MARKET')}
              className={`py-1 text-[11px] font-medium rounded transition-colors ${
                orderType === 'MARKET'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Market
            </button>
            <button
              type="button"
              onClick={() => {
                setOrderType('LIMIT');
                if (!entryInput) setEntryInput(currentPrice.toFixed(2));
              }}
              className={`py-1 text-[11px] font-medium rounded transition-colors ${
                orderType === 'LIMIT'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Limit
            </button>
          </div>
        </div>

        {orderType === 'LIMIT' && (
          <label className="block space-y-1 text-xs">
            <span className="text-slate-600">Limit Entry Price (XAUUSD)</span>
            <input
              type="number"
              step={0.1}
              value={entryInput}
              onChange={(e) => setEntryInput(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </label>
        )}

        {/* Auto RR vs Custom Exact SL/TP1/TP2/TP3 Toggle */}
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-600">SL & TP1–TP3 Mode:</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setLevelMode('AUTO_RR')}
              className={`rounded px-2 py-0.5 font-medium ${
                levelMode === 'AUTO_RR'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Auto (2R/3R/5R)
            </button>
            <button
              type="button"
              onClick={handleEnableCustomMode}
              className={`rounded px-2 py-0.5 font-medium ${
                levelMode === 'CUSTOM'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Custom Prices
            </button>
          </div>
        </div>

        {levelMode === 'AUTO_RR' ? (
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-slate-600">Risk % (Custom)</span>
              <input
                type="number"
                min={0.25}
                max={2}
                step={0.25}
                value={riskPercent}
                onChange={(e) =>
                  setRiskPercent(Math.min(2, Math.max(0.25, parseFloat(e.target.value) || 1)))
                }
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600">SL Distance ($ pts)</span>
              <input
                type="number"
                min={0.5}
                max={50}
                step={0.5}
                value={slDistance}
                onChange={(e) => setSlDistance(Math.max(0.5, parseFloat(e.target.value) || 4))}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </label>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="space-y-1">
              <span className="text-rose-700 font-medium">SL Price</span>
              <input
                type="number"
                step={0.1}
                value={customSl}
                onChange={(e) => setCustomSl(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono tabular-nums text-slate-900 focus:border-rose-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-emerald-700 font-medium">TP1 Price</span>
              <input
                type="number"
                step={0.1}
                value={customTp1}
                onChange={(e) => setCustomTp1(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-emerald-700 font-medium">TP2 Price</span>
              <input
                type="number"
                step={0.1}
                value={customTp2}
                onChange={(e) => setCustomTp2(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-emerald-700 font-medium">TP3 Price</span>
              <input
                type="number"
                step={0.1}
                value={customTp3}
                onChange={(e) => setCustomTp3(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </label>
          </div>
        )}

        {/* Calculated Price Levels & Dollar Payout Preview */}
        <div className="grid grid-cols-4 gap-1.5 rounded-md border border-slate-200 bg-slate-50 p-2 text-[11px] font-mono tabular-nums">
          <div>
            <div className="text-slate-500 font-sans">SL (-1R)</div>
            <div className="text-rose-600 font-semibold">{stopLoss.toFixed(2)}</div>
            <div className="text-[10px] text-rose-600">-${riskDollars.toFixed(0)}</div>
          </div>
          <div>
            <div className="text-slate-500 font-sans">TP1 ({tp1R.toFixed(1)}R)</div>
            <div className="text-emerald-700 font-semibold">{tp1.toFixed(2)}</div>
            <div className="text-[10px] text-emerald-700">+${(riskDollars * tp1R).toFixed(0)}</div>
          </div>
          <div>
            <div className="text-slate-500 font-sans">TP2 ({tp2R.toFixed(1)}R)</div>
            <div className="text-emerald-700 font-semibold">{tp2.toFixed(2)}</div>
            <div className="text-[10px] text-emerald-700">+${(riskDollars * tp2R).toFixed(0)}</div>
          </div>
          <div>
            <div className="text-slate-500 font-sans">TP3 ({tp3R.toFixed(1)}R)</div>
            <div className="text-emerald-700 font-semibold">{tp3.toFixed(2)}</div>
            <div className="text-[10px] text-emerald-700">+${(riskDollars * tp3R).toFixed(0)}</div>
          </div>
        </div>

        {geometryError && (
          <div className="rounded border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
            {geometryError}
          </div>
        )}

        {tp3R < 3 && !geometryError && (
          <div className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
            Dhyan do: TP3 RR abhi 1:{tp3R.toFixed(1)} hai. Institutional rule ke hisaab se kam se kam 1:3 RR hona chahiye.
          </div>
        )}

        {/* Speaker Fibo (0 / 0.5 Eq / 1) + OTE (0.618–0.705–0.79) + 50% MT Target Blueprint */}
        {smc && (
          <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-[11px] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                Fibo 50% Eq &amp; OTE Blueprint ({modeLabel} · L{String(activeLectureOrder).padStart(2, '0')})
              </span>
              <span
                className={`font-mono font-semibold ${
                  fiboZoneAligned ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {smc.priceZone}
                {inOteSweetZone ? ' · OTE ✓' : ''}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-mono tabular-nums text-[10px] text-slate-700">
              <div>
                <div className="text-slate-500 font-sans">1.0 Origin</div>
                <div className="font-semibold text-slate-900">
                  {(smc.bias === 'BEARISH' ? smc.dealingRangeHigh : smc.dealingRangeLow).toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-amber-700 font-sans font-medium">0.5 Eq</div>
                <div className="font-semibold text-amber-800">{smc.equilibrium50.toFixed(2)}</div>
              </div>
              <div>
                <div className="text-slate-500 font-sans">0.0 Extreme</div>
                <div className="font-semibold text-slate-900">
                  {(smc.bias === 'BEARISH' ? smc.dealingRangeLow : smc.dealingRangeHigh).toFixed(2)}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-1.5 flex flex-wrap items-center justify-between gap-1 font-mono tabular-nums text-[10px] text-slate-600">
              <span>
                OTE: {smc.ote62.toFixed(2)} · <strong className="text-blue-700">{smc.ote705.toFixed(2)}</strong> · {smc.ote79.toFixed(2)}
              </span>
              <span>
                Open ({smc.bias === 'BEARISH' ? 'OHLC' : 'OLHC'}): {smc.dayOpenPrice.toFixed(2)}
              </span>
            </div>

            {leadPoi && (
              <div className="text-[10px] text-slate-700 leading-snug">
                <strong className="text-slate-900">Active PoI &amp; 50% MT:</strong>{' '}
                {leadPoi.kind.replace('_', ' ')} ({leadPoi.bottom.toFixed(2)}–{leadPoi.top.toFixed(2)}) ·{' '}
                <span className={leadPoi.mtBreached ? 'text-rose-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                  MT {leadPoi.mt50.toFixed(2)} ({leadPoi.mtBreached ? 'BREACHED' : 'Intact'})
                </span>
              </div>
            )}

            <div
              className={`text-[10px] leading-snug ${
                isProTrend ? 'text-emerald-800' : 'text-amber-800 font-medium'
              }`}
            >
              {isProTrend
                ? `Pro-Trend (${direction === 'LONG' ? 'BUY' : 'SELL'} with D1 ${htfBias?.d1Bias ?? smc.bias}): Poora ${direction === 'LONG' ? `PDH (${smc.pdh?.toFixed(2) ?? 'Swing High'})` : `PDL (${smc.pdl?.toFixed(2) ?? 'Swing Low'})`} target karo.`
                : `Counter-Trend Caution (${direction === 'LONG' ? 'BUY' : 'SELL'} vs D1 ${htfBias?.d1Bias ?? smc.bias}): Sirf nearest PoI / IDM par TP1–TP2 book karo!`}
            </div>
          </div>
        )}

        {/* Live Speaker Eye-Check Mentor & Confirmation-Gated 6-Point Habit Checklist */}
        <div className="space-y-2">
          {/* Speaker Aankhon-Dekha Live Scan Box */}
          <div
            className={`rounded-md border p-2.5 text-[11px] space-y-1 ${
              checklistComplete
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : nextPromptKey
                  ? 'border-blue-300 bg-blue-50/70 text-slate-900'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                Speaker Confirmation Scan ({livePassedCount}/{requiredKeys.length} Live · {checkedCount}/{requiredKeys.length} Ticked)
              </span>
              <button
                type="button"
                onClick={() => {
                  setStrictHabitGuard((v) => !v);
                  setHabitFeedback(null);
                }}
                className={`rounded border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                  strictHabitGuard
                    ? 'border-blue-300 bg-white text-blue-800'
                    : 'border-slate-300 bg-white text-slate-600'
                }`}
                title="Strict Guard ON hone par bina live confirmation ke checkbox locked rahega"
              >
                {strictHabitGuard ? 'Gate: STRICT' : 'Gate: SANDBOX'}
              </button>
            </div>
            <p className="leading-relaxed">
              {checklistComplete ? (
                'Saare Speaker confirmations verify aur tick ho chuke! Ab BUY ya SELL execute karo.'
              ) : nextPromptKey ? (
                <>
                  <strong className="text-blue-800">Ab Ise Check Karo →</strong>{' '}
                  {liveTruth[nextPromptKey].eyeQuestion} Chart par verify karke neeche box tick karo.
                </>
              ) : firstMissingKey ? (
                `Wait (${livePassedCount}/${requiredKeys.length}): ${liveTruth[firstMissingKey].liveNote} Jab confirmation aayega tab box khulega.`
              ) : (
                'Neeche saare unlocked points aankhon se dekh kar tick karo.'
              )}
            </p>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800">
              6-Point Confirmation-Gated Checklist
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {checkedCount}/{requiredKeys.length}
            </span>
          </div>

          {(
            [
              ['validKillzone', '1. NY Killzone (London 02–05 / NY 07–12 NY) chalu hai?'],
              ['htfBiasAndUntappedPoi', '2. Day Open + Fibo Eq/OTE 0.705 + Untapped PoI (50% MT intact)?'],
              ['liquiditySweepConfirmed', '3. IDM, Asian H/L ya PDH/PDL Liquidity Sweep hua?'],
              ['bodyCloseChoch', '4. Body-Close BOS/CHoCH (no Inside Bar / Trap Leg)?'],
              [
                'l12DeltaConfluence',
                l12ToolActive
                  ? '5. L12 Tool 01 Fort ok (Pattern 1–5 Trap nahi)?'
                  : '5. L12 Delta / Tool 01 (L01–L11 me auto-skip)',
              ],
              ['slOutsidePoiMin3R', '6. SL PoI ke bahar aur min 1:3 RR + sahi Target hai?'],
            ] as Array<[keyof PreTradeChecklist, string]>
          ).map(([key, label]) => {
            const disabledItem = key === 'l12DeltaConfluence' && !l12ToolActive;
            const liveOk = liveTruth[key].ok;
            const lockedByConfirmation = !disabledItem && strictHabitGuard && !liveOk;
            const checked = disabledItem ? true : checklist[key];
            const isNextToCheck = !disabledItem && key === nextPromptKey;

            return (
              <button
                key={key}
                type="button"
                disabled={disabledItem || lockedByConfirmation}
                onClick={() => toggleCheck(key)}
                className={`flex w-full items-start gap-2 rounded border px-2 py-1.5 text-left text-xs transition-colors ${
                  disabledItem
                    ? 'border-transparent text-slate-400 cursor-default'
                    : lockedByConfirmation
                      ? 'border-slate-200 bg-slate-50/60 text-slate-400 cursor-not-allowed'
                      : checked
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900 font-medium'
                        : isNextToCheck
                          ? 'border-blue-400 bg-blue-50/70 text-slate-900 hover:bg-blue-50'
                          : 'border-transparent text-slate-700 hover:bg-slate-100'
                }`}
              >
                {checked ? (
                  <CheckSquare className="mt-0.5 h-3.5 w-3.5 text-emerald-600 shrink-0" />
                ) : lockedByConfirmation ? (
                  <Lock className="mt-0.5 h-3.5 w-3.5 text-slate-400 shrink-0" />
                ) : isNextToCheck ? (
                  <ArrowRight className="mt-0.5 h-3.5 w-3.5 text-blue-600 shrink-0" />
                ) : (
                  <Square className="mt-0.5 h-3.5 w-3.5 text-slate-400 shrink-0" />
                )}
                <div className="flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2 leading-snug">
                    <span>{label}</span>
                    {!disabledItem && (
                      <span
                        className={`font-mono text-[10px] whitespace-nowrap font-semibold ${
                          checked
                            ? 'text-emerald-700'
                            : isNextToCheck
                              ? 'text-blue-700'
                              : lockedByConfirmation
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                        }`}
                      >
                        {checked
                          ? 'VERIFIED ✓'
                          : isNextToCheck
                            ? 'AB CHECK KARO'
                            : lockedByConfirmation
                              ? 'LOCKED · WAIT'
                              : 'UNLOCKED'}
                      </span>
                    )}
                  </div>
                  {!disabledItem && (
                    <div
                      className={`text-[10px] leading-snug ${
                        lockedByConfirmation ? 'text-slate-500' : 'text-slate-600'
                      }`}
                    >
                      {liveTruth[key].liveNote}
                    </div>
                  )}
                </div>
              </button>
            );
          })}

          {habitFeedback && (
            <div
              className={`rounded border px-2.5 py-1.5 text-[11px] font-medium leading-snug ${
                habitFeedback.ok
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-rose-300 bg-rose-50 text-rose-900'
              }`}
            >
              {habitFeedback.message}
            </div>
          )}
        </div>

        {/* BUY / SELL Execution Buttons */}
        <div className="space-y-1.5 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => handleSubmitOrder('LONG')}
              className="flex items-center justify-center gap-1.5 rounded-md bg-[#089981] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              BUY {orderType === 'LIMIT' ? 'LIMIT' : ''}
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => handleSubmitOrder('SHORT')}
              className="flex items-center justify-center gap-1.5 rounded-md bg-[#F23645] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap"
            >
              <TrendingDown className="h-3.5 w-3.5" />
              SELL {orderType === 'LIMIT' ? 'LIMIT' : ''}
            </button>
          </div>
          {!checklistComplete && !inCooldown && (
            <p className="text-[11px] text-slate-500 text-center">
              BUY / SELL unlock karne ke liye {remainingChecks} aur checklist point aankhon se dekh kar tick karo.
            </p>
          )}
        </div>
      </div>
      </>
      )}

      {/* Active & Pending Trade Management Controls */}
      <div className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-800">Chalu & Pending Trades</span>
          <div className="flex items-center gap-2">
            {openOrPending.length > 0 && onStepTradeCandle && canStepTradeCandle && (
              <button
                type="button"
                onClick={onStepTradeCandle}
                className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100 whitespace-nowrap"
              >
                <SkipForward className="h-3 w-3" />
                +1 Candle
              </button>
            )}
            <span className="font-mono tabular-nums text-slate-500">{openOrPending.length} open</span>
          </div>
        </div>

        {openOrPending.length === 0 ? (
          <p className="text-xs text-slate-500">
            Abhi koi chalu trade nahi hai. Upar ke 6 checks tick karke BUY ya SELL order lagao.
          </p>
        ) : (
          openOrPending.map((tr) => {
            const riskDist = Math.max(0.01, Math.abs(tr.entryPrice - tr.initialStopLoss));
            const floatingR =
              tr.status === 'OPEN'
                ? ((tr.direction === 'LONG' ? currentPrice - tr.entryPrice : tr.entryPrice - currentPrice) /
                    riskDist) *
                  tr.remainingFraction
                : 0;
            const totalR = tr.realizedR + floatingR;
            const totalUsd = tr.realizedPnlDollars + floatingR * tr.riskDollars;

            return (
              <div
                key={tr.id}
                className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-2"
              >
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span
                    className={`font-semibold ${
                      tr.direction === 'LONG' ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {tr.direction === 'LONG' ? 'BUY' : 'SELL'} {tr.status} ·{' '}
                    {(tr.lotSize * tr.remainingFraction).toFixed(2)} lot
                  </span>
                  <span className={totalR >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
                    {totalR >= 0 ? '+' : ''}
                    {totalR.toFixed(2)}R ({totalUsd >= 0 ? '+' : ''}${totalUsd.toFixed(0)})
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-600">
                  <span>In {tr.entryPrice.toFixed(2)}</span>
                  <span>·</span>
                  <span className={tr.breakevenActive ? 'text-blue-700 font-medium' : 'text-rose-700'}>
                    SL {tr.stopLoss.toFixed(2)}
                    {tr.breakevenActive ? ' (BE)' : ''}
                  </span>
                  <span>·</span>
                  <span className={tr.tp1Hit ? 'text-emerald-700 font-semibold' : ''}>
                    TP1 {tr.tp1.toFixed(2)}
                  </span>
                  <span>·</span>
                  <span className={tr.tp2Hit ? 'text-emerald-700 font-semibold' : ''}>
                    TP2 {tr.tp2.toFixed(2)}
                  </span>
                  <span>·</span>
                  <span>TP3 {tr.tp3.toFixed(2)}</span>
                </div>

                {tr.remainingFraction < 1 && (
                  <div className="text-[11px] text-emerald-700 font-mono tabular-nums">
                    Booked: {tr.realizedR >= 0 ? '+' : ''}
                    {tr.realizedR.toFixed(2)}R (${tr.realizedPnlDollars.toFixed(0)}) · Bacha hua:{' '}
                    {Math.round(tr.remainingFraction * 100)}%
                  </div>
                )}

                {tr.status === 'PENDING' ? (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-500">
                      Price {tr.entryPrice.toFixed(2)} touch hone ka wait...
                    </span>
                    <button
                      type="button"
                      onClick={() => onCancelPendingOrder(tr.id)}
                      className="rounded border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 whitespace-nowrap"
                    >
                      Cancel Limit
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={tr.remainingFraction <= 0.5}
                      onClick={() => onPartialClose(tr.id, 0.5, 'Partial 50% (TP1)')}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
                    >
                      Partial 50% (TP1)
                    </button>
                    <button
                      type="button"
                      disabled={tr.remainingFraction <= 0.25}
                      onClick={() => onPartialClose(tr.id, 0.25, 'Partial 25% (TP2)')}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
                    >
                      Partial 25% (TP2)
                    </button>
                    <button
                      type="button"
                      disabled={tr.breakevenActive}
                      onClick={() => onMoveSlBreakeven(tr.id)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
                    >
                      {tr.breakevenActive ? 'SL @ BE Active' : 'Move SL → BE'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleTrailingSl(tr.id)}
                      className={`rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                        tr.trailingSlActive
                          ? 'border-blue-300 bg-blue-50 text-blue-700'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {tr.trailingSlActive ? 'Trailing SL: ON' : 'Trailing SL: OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onCloseTradeMarket(tr.id)}
                      className="col-span-2 rounded border border-rose-300 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 whitespace-nowrap"
                    >
                      Close Market ({Math.round(tr.remainingFraction * 100)}% bacha hua)
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Recent Closed Trades Mini-Feed */}
        {recentClosed.length > 0 && (
          <div className="border-t border-slate-200 pt-2.5 space-y-1.5">
            <div className="text-[11px] font-medium text-slate-600">
              Haal ki Band Hui Trades
            </div>
            {recentClosed.map((tr) => (
              <div
                key={tr.id}
                className="flex flex-col gap-0.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className="text-slate-800 font-medium">
                    {tr.direction === 'LONG' ? 'BUY' : 'SELL'} @ {tr.entryPrice.toFixed(2)}
                  </span>
                  <span className={tr.realizedR >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
                    {tr.realizedR >= 0 ? '+' : ''}
                    {tr.realizedR.toFixed(2)}R ({tr.realizedPnlDollars >= 0 ? '+' : ''}$
                    {tr.realizedPnlDollars.toFixed(0)})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-slate-500 truncate">{tr.exitReason ?? 'Closed'}</span>
                  {tr.ambiguousCandleFlag && (
                    <span className="font-mono font-semibold text-amber-700 whitespace-nowrap">
                      AMBIGUOUS OHLC
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
