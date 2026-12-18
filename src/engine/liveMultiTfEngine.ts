import type { Candle } from '../types/trading';
import {
  ALL_LIVE_TIMEFRAMES,
  LIVE_TF_LABELS,
  type LiveTimeframe,
} from '../services/liveSheetService';
import {
  analyzeSmcSlice,
  type SmcAnalysisResult,
  type SmcZone,
} from './smcDetector';
import { evaluateSpeakerSignalTruth } from '../components/SignalPracticePanel';
import { buildRecommendedPositionLevels } from './drawingValidator';
import type { ChartOverlayFilter } from '../components/TradingChartCanvas';

export interface LiveTfProfile {
  tf: LiveTimeframe;
  label: string;
  tier: 'HTF' | 'MTF' | 'LTF';
  roleTitle: string;
  speakerChecksHinglish: string;
  overlayFilter: ChartOverlayFilter;
}

/**
 * Role-specific, clutter-free Speaker overlay profile for all 7 timeframes (1W -> 1M).
 * Each chart displays ONLY what the Speaker checks on that exact timeframe — zero noise.
 */
export const LIVE_TF_PROFILES: Record<LiveTimeframe, LiveTfProfile> = {
  W1: {
    tf: 'W1',
    label: '1W',
    tier: 'HTF',
    roleTitle: 'Weekly Bias · Macro ERL',
    speakerChecksHinglish: 'Sirf Weekly bias, PWH/PWL, major swings, ITH/ITL, aur max 2–3 major OB/FVG.',
    overlayFilter: {
      killzones: false,
      pdhPdl: true,
      dayOpen: false,
      asiaRange: false,
      swings: true,
      idm: false,
      bos: false,
      choch: false,
      sweeps: false,
      liquidityPools: false,
      fiboLevels: false,
      oteBand: false,
      ithItl: true,
      sthStl: false,
      zones: true,
      maxZones: 3,
      onlyCoreZones: true,
      zoneMt50: false,
      autoPositionBox: false,
    },
  },
  D1: {
    tf: 'D1',
    label: '1D',
    tier: 'HTF',
    roleTitle: 'Daily Bias · L09/L11',
    speakerChecksHinglish: 'Daily bias, PDH/PDL, Day Open (OLHC/OHLC), ITH/ITL, max 3 major Daily OB/FVG.',
    overlayFilter: {
      killzones: false,
      pdhPdl: true,
      dayOpen: true,
      asiaRange: false,
      swings: true,
      idm: false,
      bos: false,
      choch: false,
      sweeps: false,
      liquidityPools: false,
      fiboLevels: false,
      oteBand: false,
      ithItl: true,
      sthStl: false,
      zones: true,
      maxZones: 3,
      onlyCoreZones: true,
      zoneMt50: false,
      autoPositionBox: false,
    },
  },
  H4: {
    tf: 'H4',
    label: '4H',
    tier: 'HTF',
    roleTitle: 'HTF Structure · Range',
    speakerChecksHinglish: 'Body-close BOS/CHoCH, swings, ITH/ITL, Fibo 0/0.5/1.0, max 4 OB/FVG zones.',
    overlayFilter: {
      killzones: false,
      pdhPdl: false,
      dayOpen: false,
      asiaRange: false,
      swings: true,
      idm: false,
      bos: true,
      choch: true,
      sweeps: false,
      liquidityPools: false,
      fiboLevels: true,
      oteBand: false,
      ithItl: true,
      sthStl: false,
      zones: true,
      maxZones: 4,
      maxSegments: 14,
      onlyCoreZones: true,
      zoneMt50: false,
      autoPositionBox: false,
    },
  },
  H1: {
    tf: 'H1',
    label: '1H',
    tier: 'HTF',
    roleTitle: 'Mid-TF Structure & IDM',
    speakerChecksHinglish: 'BOS/CHoCH (Body Close), IDM, swings, Fibo 0.5 Eq, EQH/EQL, max 4 OB/FVG.',
    overlayFilter: {
      killzones: false,
      pdhPdl: false,
      dayOpen: false,
      asiaRange: false,
      swings: true,
      idm: true,
      bos: true,
      choch: true,
      sweeps: false,
      liquidityPools: true,
      fiboLevels: true,
      oteBand: false,
      ithItl: false,
      sthStl: false,
      zones: true,
      maxZones: 4,
      maxSegments: 18,
      onlyCoreZones: true,
      zoneMt50: false,
      autoPositionBox: false,
    },
  },
  M15: {
    tf: 'M15',
    label: '15M',
    tier: 'MTF',
    roleTitle: 'Setup · ERL→IRL & KZ',
    speakerChecksHinglish: 'Killzones, Asia H/L, PDH/PDL, EQH/EQL, sweeps, IDM, BOS/CHoCH, OTE, max 5 PoI + 50% MT.',
    overlayFilter: {
      killzones: true,
      pdhPdl: true,
      dayOpen: false,
      asiaRange: true,
      swings: true,
      idm: true,
      bos: true,
      choch: true,
      sweeps: true,
      liquidityPools: true,
      fiboLevels: true,
      oteBand: true,
      ithItl: false,
      sthStl: false,
      zones: true,
      maxZones: 5,
      maxSegments: 24,
      onlyCoreZones: false,
      zoneMt50: true,
      autoPositionBox: false,
    },
  },
  M5: {
    tf: 'M5',
    label: '5M',
    tier: 'LTF',
    roleTitle: 'Entry Confirmation',
    speakerChecksHinglish: 'Killzones, sweeps, IDM, CHoCH (Body Close), BOS, fresh OB/FVG/Breaker + Entry/SL/TP.',
    overlayFilter: {
      killzones: true,
      pdhPdl: false,
      dayOpen: false,
      asiaRange: false,
      swings: false,
      idm: true,
      bos: true,
      choch: true,
      sweeps: true,
      liquidityPools: false,
      fiboLevels: false,
      oteBand: false,
      ithItl: false,
      sthStl: false,
      zones: true,
      maxZones: 4,
      maxSegments: 20,
      onlyCoreZones: false,
      zoneMt50: true,
      autoPositionBox: false,
    },
  },
  M1: {
    tf: 'M1',
    label: '1M',
    tier: 'LTF',
    roleTitle: 'Sniper Entry',
    speakerChecksHinglish: 'Clean sweeps, LTF CHoCH (Body Close), micro Entry OB/FVG (max 3) + Entry/SL/TP.',
    overlayFilter: {
      killzones: false,
      pdhPdl: false,
      dayOpen: false,
      asiaRange: false,
      swings: false,
      idm: false,
      bos: false,
      choch: true,
      sweeps: true,
      liquidityPools: false,
      fiboLevels: false,
      oteBand: false,
      ithItl: false,
      sthStl: false,
      zones: true,
      maxZones: 3,
      maxSegments: 14,
      onlyCoreZones: true,
      zoneMt50: true,
      autoPositionBox: false,
    },
  },
};

export interface PoiSheetRow {
  id: string;
  tf: LiveTimeframe;
  tfLabel: string;
  tier: 'HTF' | 'LTF';
  kindLabel: string;
  category: 'OB' | 'FVG' | 'ADVANCED' | 'KEY_LEVEL';
  direction: 'BULL' | 'BEAR' | 'NEUTRAL';
  role: string;
  priceOrBottom: number;
  top: number | null;
  mt50: number | null;
  status: 'UNTAPPED' | 'TAPPED' | 'ACTIVE';
  distancePts: number;
  time: number;
}

export interface LiveSignalChecklistItem {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface LiveSignalPlan {
  signal: 'BUY' | 'SELL' | 'WAIT';
  setupTier: 'A+' | 'B' | 'WAIT';
  entryTf: LiveTimeframe;
  currentPrice: number;
  entryPrice: number | null;
  slPrice: number | null;
  tp1: number | null;
  tp2: number | null;
  tp3: number | null;
  riskPts: number | null;
  rrTp1: number | null;
  rrTp2: number | null;
  rrTp3: number | null;
  slReason: string;
  tp1Reason: string;
  tp2Reason: string;
  tp3Reason: string;
  htfBiasSummary: {
    w1: string;
    d1: string;
    h4: string;
    h1: string;
    m15: string;
    m5: string;
    m1: string;
    alignedDirection: 'BULLISH' | 'BEARISH' | 'MIXED' | 'NEUTRAL';
  };
  checklist: LiveSignalChecklistItem[];
  reasonsHinglish: string[];
  trapsHinglish: string[];
  fingerprint: string;
}

export interface LiveMultiTfSnapshot {
  smcByTf: Record<LiveTimeframe, SmcAnalysisResult>;
  barCountByTf: Record<LiveTimeframe, number>;
  lastBarTimeByTf: Record<LiveTimeframe, number | null>;
  signalPlan: LiveSignalPlan;
  poiSheet: PoiSheetRow[];
  hasAnyData: boolean;
  computeMs: number;
}

export interface AiSecondOpinion {
  verdict: 'STRONG' | 'CAUTION' | 'WAIT' | 'TRAP';
  summaryHinglish: string;
  riskChecks: string[];
  actionNoteHinglish: string;
  model: string;
  checkedAtIso: string;
}

function classifyZoneCategory(kind: SmcZone['kind']): PoiSheetRow['category'] {
  if (kind === 'BULL_OB' || kind === 'BEAR_OB' || kind === 'BULL_OF' || kind === 'BEAR_OF') return 'OB';
  if (kind === 'BULL_FVG' || kind === 'BEAR_FVG' || kind === 'BULL_VI' || kind === 'BEAR_VI' || kind === 'BULL_GAP' || kind === 'BEAR_GAP') {
    return 'FVG';
  }
  return 'ADVANCED';
}

function formatZoneLabel(kind: SmcZone['kind']): string {
  return kind.replace(/_/g, ' ');
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function computeSignedDist(price: number, target: number): number {
  return round2(target - price);
}

function buildPoiSheet(
  smcByTf: Record<LiveTimeframe, SmcAnalysisResult>,
  barCountByTf: Record<LiveTimeframe, number>,
  currentPrice: number
): PoiSheetRow[] {
  if (!Number.isFinite(currentPrice) || currentPrice <= 0) return [];
  const rows: PoiSheetRow[] = [];

  for (const tf of ALL_LIVE_TIMEFRAMES) {
    if (barCountByTf[tf] < 3) continue;
    const smc = smcByTf[tf];
    const tfLabel = LIVE_TF_LABELS[tf];
    const tier: 'HTF' | 'LTF' = tf === 'W1' || tf === 'D1' || tf === 'H4' || tf === 'H1' ? 'HTF' : 'LTF';

    // Untapped / recently tapped institutional zones (capped per TF so sheet stays fast & clean)
    const zoneSource = (smc.allUntappedZones.length > 0 ? smc.allUntappedZones : smc.untappedZones).slice(0, 12);
    for (const z of zoneSource) {
      if (z.mitigated) continue;
      const mid = z.mt50 || z.equilibrium || (z.top + z.bottom) / 2;
      const dist = currentPrice >= z.bottom && currentPrice <= z.top ? 0 : computeSignedDist(currentPrice, mid);
      rows.push({
        id: `${tf}_z_${z.id}`,
        tf,
        tfLabel,
        tier,
        kindLabel: formatZoneLabel(z.kind),
        category: classifyZoneCategory(z.kind),
        direction: z.kind === 'BPR' ? 'NEUTRAL' : z.kind.startsWith('BULL') ? 'BULL' : 'BEAR',
        role: z.role ?? 'GENERAL',
        priceOrBottom: round2(z.bottom),
        top: round2(z.top),
        mt50: round2(z.mt50),
        status: z.hasTapped ? 'TAPPED' : 'UNTAPPED',
        distancePts: dist,
        time: z.time,
      });
    }

    const pushLevel = (
      suffix: string,
      label: string,
      price: number | null,
      direction: 'BULL' | 'BEAR' | 'NEUTRAL',
      role: string,
      time = smc.dealingRangeEndTime || 0
    ) => {
      if (price === null || !Number.isFinite(price) || price <= 0) return;
      rows.push({
        id: `${tf}_lvl_${suffix}_${round2(price)}`,
        tf,
        tfLabel,
        tier,
        kindLabel: label,
        category: 'KEY_LEVEL',
        direction,
        role,
        priceOrBottom: round2(price),
        top: null,
        mt50: null,
        status: 'ACTIVE',
        distancePts: computeSignedDist(currentPrice, price),
        time,
      });
    };

    if (tf === 'D1' || tf === 'M15') {
      pushLevel('pdh', 'PDH (ERL)', smc.pdh, 'BEAR', 'KEY LEVEL');
      pushLevel('pdl', 'PDL (ERL)', smc.pdl, 'BULL', 'KEY LEVEL');
    }
    if (tf === 'D1' && smc.dayOpenPrice > 0) {
      pushLevel('open', `Day Open (${smc.bias === 'BEARISH' ? 'OHLC' : 'OLHC'})`, smc.dayOpenPrice, 'NEUTRAL', 'KEY LEVEL');
    }
    if (tf === 'M15') {
      pushLevel('asiah', 'Asia High', smc.asiaHigh, 'BEAR', 'KEY LEVEL');
      pushLevel('asial', 'Asia Low', smc.asiaLow, 'BULL', 'KEY LEVEL');
    }
    if (tf === 'W1' || tf === 'D1' || tf === 'H4') {
      pushLevel('ith', 'ITH (Protected High)', smc.ithPrice, 'BEAR', 'STRUCTURE', smc.ithTime ?? 0);
      pushLevel('itl', 'ITL (Protected Low)', smc.itlPrice, 'BULL', 'STRUCTURE', smc.itlTime ?? 0);
    }
    if (tf === 'H1' || tf === 'M15' || tf === 'M5') {
      if (!smc.idmTakenForCurrentLeg) {
        pushLevel('idm', 'Active IDM (Wait Sweep)', smc.nearestIdmPrice, 'NEUTRAL', 'IDM', smc.nearestIdmTime ?? 0);
      }
      pushLevel(
        'choch',
        `${smc.chochBoundaryTag ?? 'HL/LH'} CHoCH (Body Close)`,
        smc.chochBoundaryPrice,
        smc.chochBoundaryTag === 'HL' ? 'BULL' : 'BEAR',
        'CHOCH',
        smc.chochBoundaryTime ?? 0
      );
      if (smc.idmTakenForCurrentLeg) {
        pushLevel(
          'bos',
          `${smc.confirmedExtremeTag ?? 'HH/LL'} BOS Target`,
          smc.confirmedExtremePrice,
          smc.confirmedExtremeTag === 'HH' ? 'BULL' : 'BEAR',
          'BOS',
          smc.confirmedExtremeTime ?? 0
        );
      }
      pushLevel('eq50', 'Fibo 0.50 Eq', smc.equilibrium50, 'NEUTRAL', 'EQUILIBRIUM');
    }
    if (tf === 'H1' || tf === 'M15') {
      for (let i = 0; i < Math.min(3, smc.liquidityPools.length); i++) {
        const pool = smc.liquidityPools[i];
        pushLevel(`pool_${i}`, `${pool.type} Liquidity`, pool.price, pool.type === 'EQH' ? 'BEAR' : 'BULL', 'LIQUIDITY', pool.toTime);
      }
    }
  }

  // Deduplicate very close identical labels on the same TF
  const seen = new Set<string>();
  const unique: PoiSheetRow[] = [];
  for (const r of rows) {
    const key = `${r.tf}|${r.kindLabel}|${r.priceOrBottom}|${r.top ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(r);
  }

  unique.sort((a, b) => Math.abs(a.distancePts) - Math.abs(b.distancePts));
  return unique.slice(0, 80);
}

function chooseAlignedDirection(biases: string[]): 'BULLISH' | 'BEARISH' | 'MIXED' | 'NEUTRAL' {
  let bull = 0;
  let bear = 0;
  for (const b of biases) {
    if (b === 'BULLISH') bull++;
    else if (b === 'BEARISH') bear++;
  }
  if (bull >= 2 && bear === 0) return 'BULLISH';
  if (bear >= 2 && bull === 0) return 'BEARISH';
  if (bull > 0 && bear === 0) return 'BULLISH';
  if (bear > 0 && bull === 0) return 'BEARISH';
  if (bull > 0 && bear > 0) return 'MIXED';
  return 'NEUTRAL';
}

function pickNearestOpposingTarget(
  direction: 'LONG' | 'SHORT',
  entry: number,
  risk: number,
  execSmc: SmcAnalysisResult,
  m15Smc: SmcAnalysisResult | null,
  d1Smc: SmcAnalysisResult | null
): { tp1: number; tp2: number; tp3: number; tp1Reason: string; tp2Reason: string; tp3Reason: string } {
  const isLong = direction === 'LONG';
  const sign = isLong ? 1 : -1;
  const baseTp1 = round2(entry + sign * risk * 1.0);
  const baseTp2 = round2(entry + sign * risk * 2.0);
  const baseTp3 = round2(entry + sign * risk * 3.0);

  const candidates: Array<{ price: number; label: string }> = [];
  const add = (p: number | null | undefined, label: string) => {
    if (typeof p !== 'number' || !Number.isFinite(p)) return;
    const delta = (p - entry) * sign;
    if (delta > risk * 0.6) {
      candidates.push({ price: round2(p), label });
    }
  };

  add(execSmc.equilibrium50, 'Fibo 0.50 Eq');
  add(isLong ? execSmc.dealingRangeHigh : execSmc.dealingRangeLow, 'Dealing Range ERL');
  for (const pool of execSmc.liquidityPools) {
    if ((isLong && pool.type === 'EQH') || (!isLong && pool.type === 'EQL')) {
      add(pool.price, `${pool.type} Pool`);
    }
  }
  if (m15Smc) {
    add(isLong ? m15Smc.asiaHigh : m15Smc.asiaLow, isLong ? 'Asia High' : 'Asia Low');
    add(isLong ? m15Smc.pdh : m15Smc.pdl, isLong ? 'PDH' : 'PDL');
  }
  if (d1Smc) {
    add(isLong ? d1Smc.pdh : d1Smc.pdl, isLong ? 'PDH (Daily ERL)' : 'PDL (Daily ERL)');
  }
  candidates.sort((a, b) => Math.abs(a.price - entry) - Math.abs(b.price - entry));

  // TP1: >= 1R and <= 1.7R liquidity/Eq if available, else 1:1 BE
  const c1 = candidates.find((c) => {
    const rr = Math.abs(c.price - entry) / risk;
    return rr >= 1.0 && rr <= 1.7;
  });
  const tp1 = c1 ? c1.price : baseTp1;
  const tp1Reason = c1 ? `${c1.label} (SL→BE)` : '1:1 RR (SL→BE)';

  // TP2: >= 1.8R and <= 2.7R, else 1:2 RR
  const c2 = candidates.find((c) => {
    const rr = Math.abs(c.price - entry) / risk;
    return rr >= 1.8 && rr <= 2.7 && c.price !== tp1;
  });
  const tp2 = c2 ? c2.price : baseTp2;
  const tp2Reason = c2 ? `${c2.label} (Partial)` : '1:2 RR (Partial)';

  // TP3: opposing ERL >= 2.8R (capped at 6R so unrealistic distant targets don't skew chart scale), else 1:3 RR
  const c3 = candidates.find((c) => {
    const rr = Math.abs(c.price - entry) / risk;
    return rr >= 2.8 && rr <= 6.0 && c.price !== tp1 && c.price !== tp2;
  });
  const tp3 = c3 ? c3.price : baseTp3;
  const tp3Reason = c3 ? `${c3.label} (ERL Target)` : '1:3 RR (Speaker Min)';

  return { tp1, tp2, tp3, tp1Reason, tp2Reason, tp3Reason };
}

export function computeLiveMultiTfSnapshot(
  byTf: Record<LiveTimeframe, Candle[]>
): LiveMultiTfSnapshot {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const smcByTf = {} as Record<LiveTimeframe, SmcAnalysisResult>;
  const barCountByTf = {} as Record<LiveTimeframe, number>;
  const lastBarTimeByTf = {} as Record<LiveTimeframe, number | null>;

  let hasAnyData = false;
  for (const tf of ALL_LIVE_TIMEFRAMES) {
    const bars = byTf[tf] ?? [];
    barCountByTf[tf] = bars.length;
    lastBarTimeByTf[tf] = bars.length > 0 ? bars[bars.length - 1].time : null;
    if (bars.length > 0) hasAnyData = true;
    smcByTf[tf] = analyzeSmcSlice(bars);
  }

  // Pick finest practical execution timeframe (M5 preferred, else M15, M1, H1, ...)
  const execPriority: LiveTimeframe[] = ['M5', 'M15', 'M1', 'H1', 'H4', 'D1', 'W1'];
  const entryTf: LiveTimeframe =
    execPriority.find((tf) => barCountByTf[tf] >= 20) ??
    execPriority.find((tf) => barCountByTf[tf] > 0) ??
    'M5';

  // Pick finest bar available for most up-to-date live price
  const pricePriority: LiveTimeframe[] = ['M1', 'M5', 'M15', 'H1', 'H4', 'D1', 'W1'];
  const priceTf = pricePriority.find((tf) => barCountByTf[tf] > 0) ?? entryTf;
  const priceBars = byTf[priceTf];
  const currentPrice = priceBars.length > 0 ? round2(priceBars[priceBars.length - 1].close) : 0;

  const execSmc = smcByTf[entryTf];
  const d1Bias = barCountByTf.D1 >= 5 ? smcByTf.D1.bias : 'N/A';
  const w1Bias = barCountByTf.W1 >= 4 ? smcByTf.W1.bias : 'N/A';
  const h4Bias = barCountByTf.H4 >= 8 ? smcByTf.H4.bias : 'N/A';
  const h1Bias = barCountByTf.H1 >= 8 ? smcByTf.H1.bias : 'N/A';
  const m15Bias = barCountByTf.M15 >= 10 ? smcByTf.M15.bias : 'N/A';
  const m5Bias = barCountByTf.M5 >= 10 ? smcByTf.M5.bias : 'N/A';
  const m1Bias = barCountByTf.M1 >= 10 ? smcByTf.M1.bias : 'N/A';

  const htfBiases = [d1Bias, h4Bias, h1Bias].filter((b) => b === 'BULLISH' || b === 'BEARISH');
  const alignedDirection = chooseAlignedDirection(htfBiases);

  const truth = evaluateSpeakerSignalTruth(execSmc, {
    d1Bias: d1Bias === 'N/A' ? execSmc.bias : d1Bias,
    h1Bias: h1Bias === 'N/A' ? execSmc.bias : h1Bias,
  });

  const reasons = [...truth.reasonsHinglish];
  const traps = [...truth.trapReasonsHinglish];
  let finalSignal: 'BUY' | 'SELL' | 'WAIT' = hasAnyData && barCountByTf[entryTf] >= 12 ? truth.expectedSignal : 'WAIT';

  if (!hasAnyData) {
    traps.length = 0;
    traps.push('Abhi koi live candle data loaded nahi hai. Google Sheet ya Apps Script URL connect karo.');
  } else if (barCountByTf[entryTf] < 12) {
    finalSignal = 'WAIT';
    traps.push(`Valid structure mapping ke liye kam se kam 12 candles chahiye (abhi ${barCountByTf[entryTf]} hain).`);
  }

  // Enforce strict Lecture 11 HTF boss alignment (D1 & H4 strongly opposing -> downgrade to WAIT counter-trend trap)
  const strongBearBoss = d1Bias === 'BEARISH' && (h4Bias === 'BEARISH' || h1Bias === 'BEARISH');
  const strongBullBoss = d1Bias === 'BULLISH' && (h4Bias === 'BULLISH' || h1Bias === 'BULLISH');
  if (finalSignal === 'BUY' && strongBearBoss) {
    finalSignal = 'WAIT';
    traps.unshift('L11 HTF Counter-Trend Guard: Daily + 4H/1H dono BEARISH hain — BUY trap ho sakta hai.');
  } else if (finalSignal === 'SELL' && strongBullBoss) {
    finalSignal = 'WAIT';
    traps.unshift('L11 HTF Counter-Trend Guard: Daily + 4H/1H dono BULLISH hain — SELL trap ho sakta hai.');
  }

  // Check if recent body-close CHoCH or BOS exists on entry TF
  const hasRecentChoch = execSmc.structuralSegments.slice(-6).some((s) => s.type.startsWith('CHOCH_'));
  const hasTappedPoi = execSmc.currentBarTappedZone !== null;
  const setupTier: 'A+' | 'B' | 'WAIT' =
    finalSignal === 'WAIT'
      ? 'WAIT'
      : hasTappedPoi &&
          hasRecentChoch &&
          ((finalSignal === 'BUY' && alignedDirection === 'BULLISH') ||
            (finalSignal === 'SELL' && alignedDirection === 'BEARISH'))
        ? 'A+'
        : 'B';

  // Build exact Entry / SL / TP1 / TP2 / TP3 (active when BUY/SELL; planned watch levels when WAIT with clear bias)
  const planDir: 'LONG' | 'SHORT' | null =
    finalSignal === 'BUY'
      ? 'LONG'
      : finalSignal === 'SELL'
        ? 'SHORT'
        : hasAnyData && barCountByTf[entryTf] >= 12 && alignedDirection !== 'MIXED' && alignedDirection !== 'NEUTRAL'
          ? alignedDirection === 'BULLISH'
            ? 'LONG'
            : 'SHORT'
          : hasAnyData && barCountByTf[entryTf] >= 12 && execSmc.bias !== 'NEUTRAL'
            ? execSmc.bias === 'BULLISH'
              ? 'LONG'
              : 'SHORT'
            : null;

  let entryPrice: number | null = null;
  let slPrice: number | null = null;
  let tp1: number | null = null;
  let tp2: number | null = null;
  let tp3: number | null = null;
  let riskPts: number | null = null;
  let rrTp1: number | null = null;
  let rrTp2: number | null = null;
  let rrTp3: number | null = null;
  let slReason = 'Outside PoI / Swing';
  let tp1Reason = '1:1 RR (SL→BE)';
  let tp2Reason = '1:2 RR (Partial)';
  let tp3Reason = '1:3 RR (Opposing ERL)';

  if (planDir && currentPrice > 0) {
    entryPrice = currentPrice;
    // When WAIT, snap planned entry to nearest untouched aligned PoI if one exists
    if (finalSignal === 'WAIT') {
      const alignedPois = (execSmc.untappedZones ?? []).filter((z) =>
        planDir === 'LONG' ? z.kind.startsWith('BULL') : z.kind.startsWith('BEAR')
      );
      if (alignedPois.length > 0) {
        const nearest = alignedPois.reduce((best, cur) =>
          Math.abs(cur.mt50 - currentPrice) < Math.abs(best.mt50 - currentPrice) ? cur : best
        );
        entryPrice = round2(planDir === 'LONG' ? nearest.top : nearest.bottom);
        slReason = `Outside ${formatZoneLabel(nearest.kind)}`;
      }
    }
    const rec = buildRecommendedPositionLevels(planDir, entryPrice, execSmc, 3.0);
    slPrice = rec.slPrice;
    const risk = Math.max(0.5, round2(Math.abs(entryPrice - slPrice)));
    riskPts = risk;
    const targets = pickNearestOpposingTarget(
      planDir,
      entryPrice,
      risk,
      execSmc,
      barCountByTf.M15 >= 10 ? smcByTf.M15 : null,
      barCountByTf.D1 >= 5 ? smcByTf.D1 : null
    );
    tp1 = targets.tp1;
    tp2 = targets.tp2;
    tp3 = targets.tp3;
    tp1Reason = targets.tp1Reason;
    tp2Reason = targets.tp2Reason;
    tp3Reason = targets.tp3Reason;
    rrTp1 = round2(Math.abs(tp1 - entryPrice) / risk);
    rrTp2 = round2(Math.abs(tp2 - entryPrice) / risk);
    rrTp3 = round2(Math.abs(tp3 - entryPrice) / risk);
  }

  // Lecture 11 7-rule checklist
  const checklist: LiveSignalChecklistItem[] = [
    {
      id: 'htf_bias',
      label: '1W/1D Macro Bias',
      ok: d1Bias === 'BULLISH' || d1Bias === 'BEARISH',
      detail: `1W: ${w1Bias} · 1D: ${d1Bias}`,
    },
    {
      id: 'htf_struct',
      label: '4H/1H Structure',
      ok: alignedDirection === 'BULLISH' || alignedDirection === 'BEARISH',
      detail: `4H: ${h4Bias} · 1H: ${h1Bias} (${alignedDirection})`,
    },
    {
      id: 'idm',
      label: 'IDM Swept',
      ok: execSmc.idmTakenForCurrentLeg,
      detail: execSmc.idmTakenForCurrentLeg
        ? 'IDM swept — HH/LL valid'
        : execSmc.nearestIdmPrice !== null
          ? `Wait IDM @ ${execSmc.nearestIdmPrice.toFixed(2)}`
          : 'No active IDM yet',
    },
    {
      id: 'killzone',
      label: 'Killzone Timing',
      ok: execSmc.inKillzone,
      detail: `${execSmc.session.replace(/_/g, ' ')} (${execSmc.nyTimeLabel})`,
    },
    {
      id: 'zone',
      label: 'Discount / Premium',
      ok:
        (execSmc.bias === 'BULLISH' && execSmc.priceZone === 'DISCOUNT') ||
        (execSmc.bias === 'BEARISH' && execSmc.priceZone === 'PREMIUM'),
      detail: `${execSmc.priceZone} (Eq ${execSmc.equilibrium50.toFixed(2)})`,
    },
    {
      id: 'ltf_choch',
      label: 'LTF CHoCH (Body Close)',
      ok: hasRecentChoch,
      detail: hasRecentChoch ? `${LIVE_TF_LABELS[entryTf]} CHoCH confirmed` : 'Wait body-close CHoCH',
    },
    {
      id: 'prime_tool',
      label: 'L12 Prime Tool Guard',
      ok:
        execSmc.primeTool.signal !== 'BUYER_TRAP_5A' &&
        execSmc.primeTool.signal !== 'SELL_TRAP_5B',
      detail: execSmc.primeTool.signal.replace(/_/g, ' '),
    },
  ];

  const poiSheet = buildPoiSheet(smcByTf, barCountByTf, currentPrice);
  const lastExecTime = lastBarTimeByTf[entryTf] ?? 0;
  const fingerprint = `${finalSignal}|${entryTf}|${lastExecTime}|${entryPrice ?? 0}|${slPrice ?? 0}|${tp3 ?? 0}`;

  const computeMs = round2((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);

  return {
    smcByTf,
    barCountByTf,
    lastBarTimeByTf,
    signalPlan: {
      signal: finalSignal,
      setupTier,
      entryTf,
      currentPrice,
      entryPrice,
      slPrice,
      tp1,
      tp2,
      tp3,
      riskPts,
      rrTp1,
      rrTp2,
      rrTp3,
      slReason,
      tp1Reason,
      tp2Reason,
      tp3Reason,
      htfBiasSummary: {
        w1: w1Bias,
        d1: d1Bias,
        h4: h4Bias,
        h1: h1Bias,
        m15: m15Bias,
        m5: m5Bias,
        m1: m1Bias,
        alignedDirection,
      },
      checklist,
      reasonsHinglish: finalSignal === 'WAIT' ? [] : reasons,
      trapsHinglish: traps,
      fingerprint,
    },
    poiSheet,
    hasAnyData,
    computeMs,
  };
}

/**
 * Sends ONLY the compact structured SMC snapshot to the server-side Gemini endpoint
 * (never ships raw candle arrays or exposes any API key to the browser).
 */
export async function requestAiSecondOpinion(
  snapshot: LiveMultiTfSnapshot,
  symbol: string
): Promise<AiSecondOpinion> {
  const sp = snapshot.signalPlan;
  const execSmc = snapshot.smcByTf[sp.entryTf];
  const nearbyPois = snapshot.poiSheet.slice(0, 8).map((r) => {
    const range = r.top !== null ? `${r.priceOrBottom.toFixed(2)}-${r.top.toFixed(2)}` : r.priceOrBottom.toFixed(2);
    return `${r.tfLabel} ${r.kindLabel} ${range} (${r.status}, ${r.distancePts >= 0 ? '+' : ''}${r.distancePts.toFixed(2)})`;
  });

  const res = await fetch('/api/live/ai-analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      symbol,
      currentPrice: sp.currentPrice,
      entryTf: sp.entryTf,
      signal: sp.signal,
      setupTier: sp.setupTier,
      alignedDirection: sp.htfBiasSummary.alignedDirection,
      session: execSmc.session,
      inKillzone: execSmc.inKillzone,
      primeToolSignal: execSmc.primeTool.signal,
      entryPrice: sp.entryPrice,
      slPrice: sp.slPrice,
      tp1: sp.tp1,
      tp2: sp.tp2,
      tp3: sp.tp3,
      rrTp3: sp.rrTp3,
      tfBias: {
        W1: sp.htfBiasSummary.w1,
        D1: sp.htfBiasSummary.d1,
        H4: sp.htfBiasSummary.h4,
        H1: sp.htfBiasSummary.h1,
        M15: sp.htfBiasSummary.m15,
        M5: sp.htfBiasSummary.m5,
        M1: sp.htfBiasSummary.m1,
      },
      reasons: sp.reasonsHinglish,
      traps: sp.trapsHinglish,
      nearbyPois,
    }),
  });

  const ct = (res.headers.get('content-type') ?? '').toLowerCase();
  if (!ct.includes('application/json')) {
    throw new Error(
      'AI Monitor backend endpoint nahi mila. Netlify par poora project (GitHub se) deploy karo taaki netlify/functions active rahein.'
    );
  }
  const data = (await res.json().catch(() => ({}))) as Partial<AiSecondOpinion> & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `AI Monitor error (${res.status}).`);
  }
  return {
    verdict: data.verdict ?? 'WAIT',
    summaryHinglish: data.summaryHinglish ?? '',
    riskChecks: Array.isArray(data.riskChecks) ? data.riskChecks : [],
    actionNoteHinglish: data.actionNoteHinglish ?? '',
    model: data.model ?? 'gemini-4-hydrogen',
    checkedAtIso: data.checkedAtIso ?? new Date().toISOString(),
  };
}
