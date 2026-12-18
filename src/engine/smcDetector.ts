import type {
  Candle,
  CandleStoryPoint,
  SpeakerAutoDrawStep,
} from '../types/trading';
import { computeL12PrimeTool, type PrimeToolAnalysis } from './l12PrimeTool';

export type SessionName =
  | 'ASIA'
  | 'LONDON_KILLZONE'
  | 'PRE_NY'
  | 'NY_KILLZONE'
  | 'LONDON_CLOSE'
  | 'CBDR_330_8'
  | 'OFF_SESSION';

export interface SmcZone {
  id: string;
  kind:
    | 'BULL_OB'
    | 'BEAR_OB'
    | 'BULL_OF'
    | 'BEAR_OF'
    | 'BULL_FVG'
    | 'BEAR_FVG'
    | 'BULL_GAP'
    | 'BEAR_GAP'
    | 'BULL_BREAKER'
    | 'BEAR_BREAKER'
    | 'BULL_MITIGATION'
    | 'BEAR_MITIGATION'
    | 'BULL_REJECTION'
    | 'BEAR_REJECTION'
    | 'BULL_RECLAIMED'
    | 'BEAR_RECLAIMED'
    | 'BULL_VI'
    | 'BEAR_VI'
    | 'BPR';
  role?: 'DECISIONAL' | 'EXTREME' | 'ADVANCED' | 'GENERAL';
  time: number;
  index: number;
  top: number;
  bottom: number;
  equilibrium: number;
  mt50: number;
  mtBreached: boolean;
  mitigated: boolean;
  hasTapped?: boolean;
}

export interface LiquidityPool {
  type: 'EQH' | 'EQL';
  price: number;
  fromTime: number;
  toTime: number;
}

export interface SmcMarkerEvent {
  time: number;
  index: number;
  type:
    | 'IDM'
    | 'BOS_BULL'
    | 'BOS_BEAR'
    | 'CHOCH_BULL'
    | 'CHOCH_BEAR'
    | 'SWEEP_HIGH'
    | 'SWEEP_LOW'
    | 'INSIDE_BAR';
  price: number;
  label: string;
  side?: 'HIGH' | 'LOW';
}

export interface StructuralSegment {
  id: string;
  type: 'IDM' | 'BOS_BULL' | 'BOS_BEAR' | 'CHOCH_BULL' | 'CHOCH_BEAR' | 'SWEEP_HIGH' | 'SWEEP_LOW';
  fromTime: number;
  toTime: number;
  price: number;
  label: string;
}

export interface SwingNode {
  id: string;
  time: number;
  index: number;
  price: number;
  tag: 'HH' | 'HL' | 'LH' | 'LL' | 'IDM';
  status: 'CONFIRMED' | 'PENDING';
  side?: 'HIGH' | 'LOW';
}

export interface KillzoneWindowBox {
  session: SessionName;
  startTime: number;
  endTime: number;
  high: number;
  low: number;
}

export type PriorDaySignal =
  | 'PDL_SWEEP_BULL'
  | 'PDH_SWEEP_BEAR'
  | 'PDH_CLOSE_CONT_BULL'
  | 'PDL_CLOSE_CONT_BEAR'
  | 'INSIDE_DAY_CHOP'
  | 'NEUTRAL';

export type BiasHealthStatus =
  | 'INTACT'
  | 'TEMP_PULLBACK_STL_BROKEN'
  | 'BIAS_FLIP_ITL_BROKEN'
  | 'TEMP_PULLBACK_STH_BROKEN'
  | 'BIAS_FLIP_ITH_BROKEN';

export interface SpeakerActionStep {
  step: string;
  status: 'OK' | 'WARN' | 'WAIT';
  detail: string;
}

export interface SpeakerActionPlan {
  verdict: 'WAIT' | 'LOOK_FOR_BUY' | 'LOOK_FOR_SELL' | 'COUNTER_TREND_CAUTION';
  headlineHinglish: string;
  nextActionHinglish: string;
  whatToLookSteps: SpeakerActionStep[];
}

export interface InsideBarRecord {
  time: number;
  index: number;
  high: number;
  low: number;
  close: number;
  motherHigh: number;
  motherLow: number;
}

export interface SmcAnalysisResult {
  bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  session: SessionName;
  inKillzone: boolean;
  nyTimeLabel: string;
  isCurrentInsideBar: boolean;
  insideBarCount: number;
  insideBars: InsideBarRecord[];
  motherCandle: { time: number; index: number; high: number; low: number } | null;
  pdh: number | null;
  pdl: number | null;
  asiaHigh: number | null;
  asiaLow: number | null;
  asiaHighSwept: boolean;
  asiaLowSwept: boolean;
  cbdrHigh: number | null;
  cbdrLow: number | null;
  judasSwingWarning: string | null;
  dayOpenPrice: number;
  openPriceCompliantLong: boolean;
  openPriceCompliantShort: boolean;
  priorDaySignal: PriorDaySignal;
  priorDaySignalHinglish: string;
  dealingRangeHigh: number;
  dealingRangeLow: number;
  dealingRangeStartTime: number;
  dealingRangeEndTime: number;
  equilibrium50: number;
  ote62: number;
  ote705: number;
  ote79: number;
  priceZone: 'PREMIUM' | 'DISCOUNT' | 'EQUILIBRIUM';
  nearestIdmPrice: number | null;
  nearestIdmTime: number | null;
  idmTakenForCurrentLeg: boolean;
  confirmedExtremePrice: number | null;
  confirmedExtremeTime: number | null;
  confirmedExtremeTag: 'HH' | 'LL' | null;
  chochBoundaryPrice: number | null;
  chochBoundaryTime: number | null;
  chochBoundaryTag: 'HL' | 'LH' | null;
  searchZoneRange: { top: number; bottom: number; label: string } | null;
  ithPrice: number | null;
  ithTime: number | null;
  itlPrice: number | null;
  itlTime: number | null;
  sthPrice: number | null;
  stlPrice: number | null;
  bosSweepCount: number;
  liquidityPools: LiquidityPool[];
  biasHealth: BiasHealthStatus;
  biasHealthHinglish: string;
  fakeTrapLegWarning: string | null;
  slowInducementWarning: string | null;
  connectedSwingPath: SwingNode[];
  lastEvent: SmcMarkerEvent | null;
  markers: SmcMarkerEvent[];
  structuralSegments: StructuralSegment[];
  killzoneBoxes: KillzoneWindowBox[];
  untappedZones: SmcZone[];
  /** Full list of unmitigated zones in the visible day (used by drawing validator & speaker detector) */
  allUntappedZones: SmcZone[];
  currentBarTappedZone: SmcZone | null;
  currentBarSweptLiquidity: 'HIGH_SWEEP' | 'LOW_SWEEP' | null;
  primeTool: PrimeToolAnalysis;
  speakerActionPlan: SpeakerActionPlan;
  liveStoryBannerHinglish: string;
  autoDrawSteps: SpeakerAutoDrawStep[];
  candleStory: CandleStoryPoint[];
}

// Fast exact US Eastern Daylight Time (EDT vs EST) offset without Intl inside hot loops
const dstCache = new Map<number, { startUtc: number; endUtc: number }>();

function getUsDstBoundsUtcSeconds(year: number): { startUtc: number; endUtc: number } {
  const cached = dstCache.get(year);
  if (cached) return cached;
  // 2nd Sunday of March at 02:00 EST (07:00 UTC)
  const mar1Dow = new Date(Date.UTC(year, 2, 1)).getUTCDay();
  const marFirstSun = mar1Dow === 0 ? 1 : 8 - mar1Dow;
  const marSecondSun = marFirstSun + 7;
  const startUtc = Math.floor(Date.UTC(year, 2, marSecondSun, 7, 0, 0) / 1000);

  // 1st Sunday of November at 02:00 EDT (06:00 UTC)
  const nov1Dow = new Date(Date.UTC(year, 10, 1)).getUTCDay();
  const novFirstSun = nov1Dow === 0 ? 1 : 8 - nov1Dow;
  const endUtc = Math.floor(Date.UTC(year, 10, novFirstSun, 6, 0, 0) / 1000);

  const bounds = { startUtc, endUtc };
  dstCache.set(year, bounds);
  return bounds;
}

export function getNewYorkTimeParts(unixSeconds: number): {
  hour: number;
  minute: number;
  totalMinutes: number;
  nyDayBucket: number;
  isEdt: boolean;
  label: string;
} {
  const d = new Date(unixSeconds * 1000);
  const year = d.getUTCFullYear();
  const { startUtc, endUtc } = getUsDstBoundsUtcSeconds(year);
  const isEdt = unixSeconds >= startUtc && unixSeconds < endUtc;
  const offsetSec = isEdt ? -4 * 3600 : -5 * 3600;
  const nySec = unixSeconds + offsetSec;
  const nyDate = new Date(nySec * 1000);
  const hour = nyDate.getUTCHours();
  const minute = nyDate.getUTCMinutes();
  const nyDayBucket = Math.floor(nySec / 86400) * 86400;
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return {
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
    nyDayBucket,
    isEdt,
    label: `${hh}:${mm} NY (${isEdt ? 'EDT' : 'EST'})`,
  };
}

/**
 * Lecture 10 Exact Forex Killzone & Session Mapper (America/New_York Time, E49 & E69 Verified):
 * - Asian Range: 20:00 – 00:00 NY
 * - London Killzone: 02:00 – 05:00 NY
 * - Pre-NY Window: 05:00 – 07:00 NY
 * - New York Killzone: 07:00 – 10:00 NY (pre-LC expansion)
 * - London Close Killzone: 10:00 – 12:00 NY (NY KZ / LC overlap)
 * - CBDR (14:00–20:00 NY) & 3:30–8 Pre-Asian (15:30–20:00 NY)
 */
export function classifyUtcSession(unixSeconds: number): { session: SessionName; inKillzone: boolean } {
  const { totalMinutes } = getNewYorkTimeParts(unixSeconds);
  // 20:00 - 24:00 NY
  if (totalMinutes >= 20 * 60) {
    return { session: 'ASIA', inKillzone: false };
  }
  // 02:00 - 05:00 NY
  if (totalMinutes >= 2 * 60 && totalMinutes < 5 * 60) {
    return { session: 'LONDON_KILLZONE', inKillzone: true };
  }
  // 05:00 - 07:00 NY
  if (totalMinutes >= 5 * 60 && totalMinutes < 7 * 60) {
    return { session: 'PRE_NY', inKillzone: false };
  }
  // 07:00 - 10:00 NY
  if (totalMinutes >= 7 * 60 && totalMinutes < 10 * 60) {
    return { session: 'NY_KILLZONE', inKillzone: true };
  }
  // 10:00 - 12:00 NY (London Close Killzone / NY session overlap per L10 07:00-12:00 NY)
  if (totalMinutes >= 10 * 60 && totalMinutes < 12 * 60) {
    return { session: 'LONDON_CLOSE', inKillzone: true };
  }
  // 14:00 - 20:00 NY (CBDR 14:00-20:00 + 3:30-8 Pre-Asian 15:30-20:00)
  if (totalMinutes >= 14 * 60 && totalMinutes < 20 * 60) {
    return { session: 'CBDR_330_8', inKillzone: false };
  }
  return { session: 'OFF_SESSION', inKillzone: false };
}

function fmt(v: number | null): string {
  return v !== null && Number.isFinite(v) ? v.toFixed(2) : 'N/A';
}

export function sessionDisplayHinglish(s: SessionName): string {
  switch (s) {
    case 'LONDON_KILLZONE':
      return 'London Killzone (02–05 NY)';
    case 'NY_KILLZONE':
      return 'New York Killzone (07–10 NY)';
    case 'LONDON_CLOSE':
      return 'London Close Killzone (10–12 NY)';
    case 'ASIA':
      return 'Asian Range (20–00 NY)';
    case 'PRE_NY':
      return 'Pre-NY Window (05–07 NY)';
    case 'CBDR_330_8':
      return 'CBDR / 3:30–8 Pre-Asian (14–20 NY)';
    default:
      return 'Off-Session Dead Hour (00–02 / 12–14 NY)';
  }
}

interface PivotAnchor {
  idx: number;
  price: number;
  time: number;
}

/**
 * STRICT ZERO-LOOKAHEAD SPEAKER-CONNECTED SMC ENGINE (L01–L12 COMPLETE)
 * Implements every Category A Speaker rule from MASTER_RULEBOOK.md:
 * 1. Exact NY DST Killzones + CBDR (14–20) / 3:30–8 + Asian High/Low tracking (L10)
 * 2. Daily OLHC/OHLC Open-Price Filter & Prior-Day PDH/PDL Wick-Grab vs Body-Close vs Inside-Day (L09)
 * 3. Mother Candle & Inside Bar exclusion (L03)
 * 4. Valid Pullback -> Nearest Left IDM Sweep gate BEFORE HH/LL confirmation (L03)
 * 5. Body-Close BOS/CHoCH vs Wick Sweep (with shifted wick-extreme confirmation) (L04, L08)
 * 6. Dynamic Dealing Range + Fibo 50% Eq + Exact OTE (0.618 / 0.705 / 0.79) (L07, L10, E69)
 * 7. 5-Condition Untapped PoI + Advanced Blocks: Breaker, Mitigation, Rejection, Volume Imbalance (VI), BPR & 50% MT (L06–L08)
 * 8. 3-Candle Swing Pivots -> ITH/ITL vs STH/STL Bias-Health Diagnostic & Fake Leg / Slow Inducement Alerts (L08, L11)
 * 9. Live Speaker Decision Playbook ("Kab Kya Dekhna Hai, Kab Kya Karna Hai")
 */
export function analyzeSmcSlice(visibleCandles: Candle[]): SmcAnalysisResult {
  const primeTool = computeL12PrimeTool(visibleCandles);

  if (visibleCandles.length < 5) {
    const last = visibleCandles[visibleCandles.length - 1];
    const p = last?.close ?? 0;
    const t = last?.time ?? 0;
    const sess = last ? classifyUtcSession(last.time) : { session: 'OFF_SESSION' as SessionName, inKillzone: false };
    const nyLabel = last ? getNewYorkTimeParts(last.time).label : '00:00 NY';
    return {
      bias: 'NEUTRAL',
      session: sess.session,
      inKillzone: sess.inKillzone,
      nyTimeLabel: nyLabel,
      isCurrentInsideBar: false,
      insideBarCount: 0,
      insideBars: [],
      motherCandle: null,
      pdh: null,
      pdl: null,
      asiaHigh: null,
      asiaLow: null,
      asiaHighSwept: false,
      asiaLowSwept: false,
      cbdrHigh: null,
      cbdrLow: null,
      judasSwingWarning: null,
      dayOpenPrice: last?.open ?? p,
      openPriceCompliantLong: true,
      openPriceCompliantShort: true,
      priorDaySignal: 'NEUTRAL',
      priorDaySignalHinglish: 'Prior-Day candle data load ho raha hai.',
      dealingRangeHigh: last?.high ?? p,
      dealingRangeLow: last?.low ?? p,
      dealingRangeStartTime: t,
      dealingRangeEndTime: t,
      equilibrium50: p,
      ote62: p,
      ote705: p,
      ote79: p,
      priceZone: 'EQUILIBRIUM',
      nearestIdmPrice: null,
      nearestIdmTime: null,
      idmTakenForCurrentLeg: false,
      confirmedExtremePrice: null,
      confirmedExtremeTime: null,
      confirmedExtremeTag: null,
      chochBoundaryPrice: null,
      chochBoundaryTime: null,
      chochBoundaryTag: null,
      searchZoneRange: null,
      ithPrice: null,
      ithTime: null,
      itlPrice: null,
      itlTime: null,
      sthPrice: null,
      stlPrice: null,
      bosSweepCount: 0,
      liquidityPools: [],
      biasHealth: 'INTACT',
      biasHealthHinglish: 'Structure build hone ka wait karo.',
      fakeTrapLegWarning: null,
      slowInducementWarning: null,
      connectedSwingPath: [],
      lastEvent: null,
      markers: [],
      structuralSegments: [],
      killzoneBoxes: [],
      untappedZones: [],
      allUntappedZones: [],
      currentBarTappedZone: null,
      currentBarSweptLiquidity: null,
      primeTool,
      speakerActionPlan: {
        verdict: 'WAIT',
        headlineHinglish: 'WAIT — Candles load ho rahi hain',
        nextActionHinglish: 'Kam se kam 10–15 candles build hone do taaki Dealing Range aur IDM ban sake.',
        whatToLookSteps: [],
      },
      liveStoryBannerHinglish: 'Step 1: Candles load ho rahi hain — structure mapping start hone ka wait karo.',
      autoDrawSteps: [],
      candleStory: [],
    };
  }

  const lastBar = visibleCandles[visibleCandles.length - 1];
  const { session, inKillzone } = classifyUtcSession(lastBar.time);
  const nyParts = getNewYorkTimeParts(lastBar.time);

  // 1. Daily Boundaries (NY Trading Day): Day Open (OLHC/OHLC), PDH/PDL & Prior-Day Candle Signal (L09)
  const lastDayBucket = nyParts.nyDayBucket;
  let dayOpenPrice = visibleCandles[0].open;
  for (let i = visibleCandles.length - 1; i >= 0; i--) {
    if (getNewYorkTimeParts(visibleCandles[i].time).nyDayBucket === lastDayBucket) {
      dayOpenPrice = visibleCandles[i].open;
    } else {
      break;
    }
  }

  // Group last 2 closed days (D-1 and D-2) for PDH/PDL + L09 Daily Candle Signal
  interface DayOhlc {
    bucket: number;
    open: number;
    high: number;
    low: number;
    close: number;
  }
  const closedDays: DayOhlc[] = [];
  let scanBucket = -1;
  let curDayAgg: DayOhlc | null = null;
  for (let i = visibleCandles.length - 1; i >= 0; i--) {
    const c = visibleCandles[i];
    const db = getNewYorkTimeParts(c.time).nyDayBucket;
    if (db >= lastDayBucket) continue;
    if (db !== scanBucket) {
      if (curDayAgg) {
        closedDays.push(curDayAgg);
        if (closedDays.length >= 2) break;
      }
      scanBucket = db;
      curDayAgg = { bucket: db, open: c.open, high: c.high, low: c.low, close: c.close };
    } else if (curDayAgg) {
      curDayAgg.open = c.open; // walking backward reaches earliest bar's open
      if (c.high > curDayAgg.high) curDayAgg.high = c.high;
      if (c.low < curDayAgg.low) curDayAgg.low = c.low;
    }
  }
  if (curDayAgg && closedDays.length < 2) closedDays.push(curDayAgg);

  const prevDay = closedDays[0] ?? null;
  const twoDaysAgo = closedDays[1] ?? null;
  const pdh = prevDay ? prevDay.high : null;
  const pdl = prevDay ? prevDay.low : null;

  let priorDaySignal: PriorDaySignal = 'NEUTRAL';
  let priorDaySignalHinglish = 'Prior Day OHLC clean range me hai — local structure follow karo.';
  if (prevDay && twoDaysAgo) {
    const sweptTwoDaysLow = prevDay.low < twoDaysAgo.low && prevDay.close >= twoDaysAgo.low;
    const sweptTwoDaysHigh = prevDay.high > twoDaysAgo.high && prevDay.close <= twoDaysAgo.high;
    const insidePrevDay = prevDay.high <= twoDaysAgo.high && prevDay.low >= twoDaysAgo.low;
    const closedAboveTwoDaysHigh = prevDay.close > twoDaysAgo.high;
    const closedBelowTwoDaysLow = prevDay.close < twoDaysAgo.low;

    if (insidePrevDay) {
      priorDaySignal = 'INSIDE_DAY_CHOP';
      priorDaySignalHinglish =
        'L09 Inside-Day Alert: Kal ki Daily candle pichle din ke andar band hui — aaj range/chop hone ka high chance hai (careful!).';
    } else if (sweptTwoDaysLow && !sweptTwoDaysHigh) {
      priorDaySignal = 'PDL_SWEEP_BULL';
      priorDaySignalHinglish =
        'L09 OLHC Bullish Signal: Kal ne PDL sweep karke body upar close ki — aaj Bullish expansion (Day Open ke neeche discount BUY) high probability hai.';
    } else if (sweptTwoDaysHigh && !sweptTwoDaysLow) {
      priorDaySignal = 'PDH_SWEEP_BEAR';
      priorDaySignalHinglish =
        'L09 OHLC Bearish Signal: Kal ne PDH sweep karke body neeche close ki — aaj Bearish expansion (Day Open ke upar premium SELL) high probability hai.';
    } else if (closedAboveTwoDaysHigh) {
      priorDaySignal = 'PDH_CLOSE_CONT_BULL';
      priorDaySignalHinglish =
        'L09 Continuation Up: Kal ne pichhle High ke upar Body Close diya — aaj bhi Bullish continuation bias active hai.';
    } else if (closedBelowTwoDaysLow) {
      priorDaySignal = 'PDL_CLOSE_CONT_BEAR';
      priorDaySignalHinglish =
        'L09 Continuation Down: Kal ne pichhle Low ke neeche Body Close diya — aaj bhi Bearish continuation bias active hai.';
    }
  }

  // 1B. Killzone, Asia & CBDR / 3:30–8 Session Boxes + Asian High / Low + CBDR High / Low (L10-C01/C02)
  const killzoneBoxes: KillzoneWindowBox[] = [];
  let curBox: KillzoneWindowBox | null = null;
  let asiaHigh: number | null = null;
  let asiaLow: number | null = null;
  let asiaEndIdx = -1;
  let cbdrHigh: number | null = null;
  let cbdrLow: number | null = null;
  let cbdrEndIdx = -1;

  for (let i = Math.max(0, visibleCandles.length - 1500); i < visibleCandles.length; i++) {
    const c = visibleCandles[i];
    const s = classifyUtcSession(c.time).session;
    const track =
      s === 'ASIA' ||
      s === 'LONDON_KILLZONE' ||
      s === 'NY_KILLZONE' ||
      s === 'LONDON_CLOSE' ||
      s === 'CBDR_330_8';

    if (s === 'ASIA') {
      if (asiaEndIdx === -1 || i - asiaEndIdx > 3) {
        asiaHigh = c.high;
        asiaLow = c.low;
      } else {
        asiaHigh = asiaHigh !== null ? Math.max(asiaHigh, c.high) : c.high;
        asiaLow = asiaLow !== null ? Math.min(asiaLow, c.low) : c.low;
      }
      asiaEndIdx = i;
    } else if (s === 'CBDR_330_8') {
      if (cbdrEndIdx === -1 || i - cbdrEndIdx > 3) {
        cbdrHigh = c.high;
        cbdrLow = c.low;
      } else {
        cbdrHigh = cbdrHigh !== null ? Math.max(cbdrHigh, c.high) : c.high;
        cbdrLow = cbdrLow !== null ? Math.min(cbdrLow, c.low) : c.low;
      }
      cbdrEndIdx = i;
    }

    if (!track) {
      if (curBox) {
        killzoneBoxes.push(curBox);
        curBox = null;
      }
      continue;
    }
    if (!curBox || curBox.session !== s || c.time - curBox.endTime > 14400) {
      if (curBox) killzoneBoxes.push(curBox);
      curBox = {
        session: s,
        startTime: c.time,
        endTime: c.time,
        high: c.high,
        low: c.low,
      };
    } else {
      curBox.endTime = c.time;
      if (c.high > curBox.high) curBox.high = c.high;
      if (c.low < curBox.low) curBox.low = c.low;
    }
  }
  if (curBox) killzoneBoxes.push(curBox);

  let asiaHighSwept = false;
  let asiaLowSwept = false;
  if (asiaEndIdx >= 0 && asiaHigh !== null && asiaLow !== null) {
    for (let i = asiaEndIdx + 1; i < visibleCandles.length; i++) {
      if (visibleCandles[i].high > asiaHigh) asiaHighSwept = true;
      if (visibleCandles[i].low < asiaLow) asiaLowSwept = true;
    }
  }

  // 2. Lecture 03 Mother Candle & Inside Bar Filtering (strictly non-inside bars form structure)
  const isInside: boolean[] = new Array(visibleCandles.length).fill(false);
  const insideBars: InsideBarRecord[] = [];
  let motherIdx = 0;
  let insideBarCount = 0;
  for (let i = 1; i < visibleCandles.length; i++) {
    const m = visibleCandles[motherIdx];
    const c = visibleCandles[i];
    if (c.high <= m.high && c.low >= m.low) {
      isInside[i] = true;
      insideBarCount++;
      insideBars.push({
        time: c.time,
        index: i,
        high: c.high,
        low: c.low,
        close: c.close,
        motherHigh: m.high,
        motherLow: m.low,
      });
    } else {
      motherIdx = i;
    }
  }
  const isCurrentInsideBar = isInside[visibleCandles.length - 1];
  const mBar = visibleCandles[motherIdx];
  const motherCandle = mBar
    ? { time: mBar.time, index: motherIdx, high: mBar.high, low: mBar.low }
    : null;

  const scanStart = Math.max(0, visibleCandles.length - 1500);
  const validStream: Array<{ idx: number; bar: Candle }> = [];
  for (let i = scanStart; i < visibleCandles.length; i++) {
    if (!isInside[i]) validStream.push({ idx: i, bar: visibleCandles[i] });
  }

  // 3. Speaker-Style Sequential Market Structure Chain (IDM -> HH/LL -> BOS/Sweep -> HL/LH -> CHoCH)
  // Strictly obeys L03-R01..R51: Mother+Inside bars merged, 2-step Valid Pullback (Grab + Body Close),
  // IDM strictly left of HH/LL, Sweep threshold shift without duplicating arrows, CHoCH at broken HL/LH.
  const markers: SmcMarkerEvent[] = [];
  const structuralSegments: StructuralSegment[] = [];
  const connectedSwingPath: SwingNode[] = [];

  interface PendingPullbackState {
    extremePrice: number;
    extremeIdx: number;
    extremeTime: number;
    triggerCloseLevel: number;
  }

  let bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL' = 'NEUTRAL';
  let legOrigin: PivotAnchor | null = null;
  let chochThreshold: number | null = null;
  let pendingExtreme: PivotAnchor | null = null;
  let idmCandidate: PivotAnchor | null = null;
  let idmTaken = false;
  let confirmedExtreme: PivotAnchor | null = null;
  let bosThreshold: number | null = null;
  let bosSweepOrigin: PivotAnchor | null = null;
  let pullbackDepthAnchor: PivotAnchor | null = null;
  let pendingPullback: PendingPullbackState | null = null;
  let lastConfirmedPb: PivotAnchor | null = null;
  let activeChochSweepSeg: StructuralSegment | null = null;
  let activeBosSweepSeg: StructuralSegment | null = null;
  let currentBarSweptLiquidity: 'HIGH_SWEEP' | 'LOW_SWEEP' | null = null;
  let bosSweepCount = 0;
  let chochSweepCount = 0;
  let lastChochIndex = -1;
  let pdlChochUsed = false;
  let pdhChochUsed = false;

  const barStepSec =
    visibleCandles.length >= 2
      ? Math.max(60, visibleCandles[visibleCandles.length - 1].time - visibleCandles[visibleCandles.length - 2].time)
      : 900;
  const isIntradayTf = barStepSec <= 3600;

  const findExtremeInCandles = (fromIdx: number, toIdx: number, mode: 'HIGH' | 'LOW'): PivotAnchor => {
    const start = Math.max(0, Math.min(fromIdx, toIdx));
    const end = Math.min(visibleCandles.length - 1, Math.max(fromIdx, toIdx));
    let bestIdx = start;
    let bestBar = visibleCandles[start];
    for (let j = start + 1; j <= end; j++) {
      const b = visibleCandles[j];
      if (mode === 'HIGH' ? b.high >= bestBar.high : b.low <= bestBar.low) {
        bestIdx = j;
        bestBar = b;
      }
    }
    return {
      idx: bestIdx,
      price: mode === 'HIGH' ? bestBar.high : bestBar.low,
      time: bestBar.time,
    };
  };

  // Scan [originIdx .. endIdx] on validStream (inside bars excluded) for the latest valid pullback
  // (grab + body close) sitting strictly left of endIdx/peak whose level has NOT been swept yet.
  const findUntouchedValidPullback = (
    originIdx: number,
    endIdx: number,
    dir: 'BULLISH' | 'BEARISH'
  ): PivotAnchor | null => {
    const sub = validStream.filter((v) => v.idx >= originIdx && v.idx <= endIdx);
    if (sub.length < 2) return null;
    let pb: PendingPullbackState | null = null;
    let untouchedPb: PivotAnchor | null = null;
    let subExtremeIdx = sub[0].idx;
    let subExtremePrice = dir === 'BULLISH' ? sub[0].bar.high : sub[0].bar.low;

    for (let s = 1; s < sub.length; s++) {
      const prevB = sub[s - 1].bar;
      const b = sub[s].bar;
      const bIdx = sub[s].idx;

      // If an earlier confirmed pullback inside this range was already swept before endIdx, invalidate it
      if (untouchedPb && bIdx > untouchedPb.idx) {
        if (dir === 'BULLISH' ? b.low <= untouchedPb.price : b.high >= untouchedPb.price) {
          untouchedPb = null;
        }
      }

      if (dir === 'BULLISH') {
        if (!pb) {
          if (b.low < prevB.low) {
            if (b.close > prevB.high) {
              untouchedPb = { idx: bIdx, price: b.low, time: b.time };
            } else {
              pb = {
                extremePrice: b.low,
                extremeIdx: bIdx,
                extremeTime: b.time,
                triggerCloseLevel: prevB.high,
              };
            }
          }
        } else {
          if (b.low < pb.extremePrice) {
            pb.extremePrice = b.low;
            pb.extremeIdx = bIdx;
            pb.extremeTime = b.time;
          }
          if (b.close > pb.triggerCloseLevel) {
            untouchedPb = {
              idx: pb.extremeIdx,
              price: pb.extremePrice,
              time: pb.extremeTime,
            };
            pb = null;
          }
        }
        if (b.high > subExtremePrice) {
          subExtremePrice = b.high;
          subExtremeIdx = bIdx;
        }
      } else {
        if (!pb) {
          if (b.high > prevB.high) {
            if (b.close < prevB.low) {
              untouchedPb = { idx: bIdx, price: b.high, time: b.time };
            } else {
              pb = {
                extremePrice: b.high,
                extremeIdx: bIdx,
                extremeTime: b.time,
                triggerCloseLevel: prevB.low,
              };
            }
          }
        } else {
          if (b.high > pb.extremePrice) {
            pb.extremePrice = b.high;
            pb.extremeIdx = bIdx;
            pb.extremeTime = b.time;
          }
          if (b.close < pb.triggerCloseLevel) {
            untouchedPb = {
              idx: pb.extremeIdx,
              price: pb.extremePrice,
              time: pb.extremeTime,
            };
            pb = null;
          }
        }
        if (b.low < subExtremePrice) {
          subExtremePrice = b.low;
          subExtremeIdx = bIdx;
        }
      }
    }

    if (untouchedPb && untouchedPb.idx <= subExtremeIdx && untouchedPb.idx < endIdx) {
      return untouchedPb;
    }
    return null;
  };

  if (validStream.length >= 8) {
    // L03-R44/R46: Start at the EARLIER genuine High/Low anchor in opening ~22% of visible valid bars
    // so intermediate pullbacks, IDM, BOS, and CHoCH reversals inside bars 10..70 are never skipped!
    const seedScanEnd = Math.min(
      validStream.length - 8,
      Math.min(24, Math.max(6, Math.floor(validStream.length * 0.22)))
    );
    let seedHiPos = 0;
    let seedLoPos = 0;
    for (let s = 1; s <= seedScanEnd; s++) {
      if (validStream[s].bar.high >= validStream[seedHiPos].bar.high) seedHiPos = s;
      if (validStream[s].bar.low <= validStream[seedLoPos].bar.low) seedLoPos = s;
    }

    const seedHi = validStream[seedHiPos];
    const seedLo = validStream[seedLoPos];
    const earlierPos = Math.min(seedHiPos, seedLoPos);
    const kStart = earlierPos + 1;

    if (seedLoPos <= seedHiPos) {
      bias = 'BULLISH';
      legOrigin = { idx: seedLo.idx, price: seedLo.bar.low, time: seedLo.bar.time };
      chochThreshold = legOrigin.price;
      pendingExtreme = { idx: seedLo.idx, price: seedLo.bar.high, time: seedLo.bar.time };
      idmCandidate = null;
      lastConfirmedPb = null;
      connectedSwingPath.push({
        id: `NODE_HL_${legOrigin.time}`,
        time: legOrigin.time,
        index: legOrigin.idx,
        price: legOrigin.price,
        tag: 'HL',
        status: 'CONFIRMED',
        side: 'LOW',
      });
    } else {
      bias = 'BEARISH';
      legOrigin = { idx: seedHi.idx, price: seedHi.bar.high, time: seedHi.bar.time };
      chochThreshold = legOrigin.price;
      pendingExtreme = { idx: seedHi.idx, price: seedHi.bar.low, time: seedHi.bar.time };
      idmCandidate = null;
      lastConfirmedPb = null;
      connectedSwingPath.push({
        id: `NODE_LH_${legOrigin.time}`,
        time: legOrigin.time,
        index: legOrigin.idx,
        price: legOrigin.price,
        tag: 'LH',
        status: 'CONFIRMED',
        side: 'HIGH',
      });
    }

    // Track rolling recent PDL/PDH liquidity sweep for L05-Q12 (1st-left-swing LTF CHoCH)
    let recentPdlSweepIdx = -999;
    let recentPdhSweepIdx = -999;

    for (let k = kStart; k < validStream.length; k++) {
      const curr = validStream[k];
      const prev = validStream[k - 1];
      const c = curr.bar;
      const idx = curr.idx;
      const isLast = idx === visibleCandles.length - 1;

      if (!legOrigin || !pendingExtreme || chochThreshold === null) continue;

      if (pdl !== null && c.low < pdl && c.close >= pdl) recentPdlSweepIdx = idx;
      if (pdh !== null && c.high > pdh && c.close <= pdh) recentPdhSweepIdx = idx;

      if (bias === 'BULLISH') {
        // 1. CHoCH Bearish Check: Body close below HL threshold (L03-R10, R16, R17, R19)
        if (c.close < chochThreshold) {
          const brokenLevel = { ...legOrigin };
          const peakRangeEnd = Math.max(brokenLevel.idx, idx - 1);
          const truePeak = findExtremeInCandles(brokenLevel.idx, peakRangeEnd, 'HIGH');
          const peakNode =
            confirmedExtreme && confirmedExtreme.price >= truePeak.price
              ? confirmedExtreme
              : truePeak;

          const alreadyHasPeak = connectedSwingPath.some(
            (n) => n.time === peakNode.time && (n.tag === 'HH' || n.tag === 'LH')
          );
          if (!alreadyHasPeak) {
            connectedSwingPath.push({
              id: `NODE_LH_FLIP_${peakNode.time}`,
              time: peakNode.time,
              index: peakNode.idx,
              price: peakNode.price,
              tag: 'LH',
              status: 'CONFIRMED',
              side: 'HIGH',
            });
          }

          markers.push({
            time: c.time,
            index: idx,
            type: 'CHOCH_BEAR',
            price: brokenLevel.price,
            label: 'CHoCH ↓ · Body Close',
            side: 'LOW',
          });
          if (activeChochSweepSeg) {
            const dropIdx = structuralSegments.findIndex((s) => s.id === activeChochSweepSeg!.id);
            if (dropIdx >= 0) structuralSegments.splice(dropIdx, 1);
          }
          structuralSegments.push({
            id: `SEG_CHOCH_BEAR_${c.time}`,
            type: 'CHOCH_BEAR',
            fromTime: brokenLevel.time,
            toTime: c.time,
            price: brokenLevel.price,
            label: `CHoCH ↓ · Body Close (${brokenLevel.price.toFixed(2)})`,
          });

          bias = 'BEARISH';
          lastChochIndex = idx;
          bosSweepCount = 0;
          chochSweepCount = 0;
          legOrigin = { ...peakNode };
          chochThreshold = legOrigin.price;
          pendingExtreme = { idx, price: c.low, time: c.time };
          confirmedExtreme = null;
          bosThreshold = null;
          bosSweepOrigin = null;
          const carriedIdm = findUntouchedValidPullback(legOrigin.idx, idx, 'BEARISH');
          idmCandidate = carriedIdm;
          lastConfirmedPb = carriedIdm;
          idmTaken = false;
          pullbackDepthAnchor = null;
          pendingPullback = null;
          activeChochSweepSeg = null;
          activeBosSweepSeg = null;
          continue;
        }

        // L05-Q12 Intraday Early PDH Sweep -> 1st Left Pullback CHoCH ↓
        if (
          isIntradayTf &&
          !pdhChochUsed &&
          idx - recentPdhSweepIdx <= 12 &&
          idmCandidate &&
          idmCandidate.idx > legOrigin.idx &&
          idmCandidate.price > chochThreshold &&
          c.close < idmCandidate.price
        ) {
          pdhChochUsed = true;
          const brokenSwing = { ...idmCandidate };
          const peakRangeEnd = Math.max(legOrigin.idx, idx - 1);
          const truePeak = findExtremeInCandles(legOrigin.idx, peakRangeEnd, 'HIGH');
          const peakNode =
            confirmedExtreme && confirmedExtreme.price >= truePeak.price
              ? confirmedExtreme
              : truePeak;

          markers.push({
            time: c.time,
            index: idx,
            type: 'CHOCH_BEAR',
            price: brokenSwing.price,
            label: 'CHoCH ↓ (PDH) · Body Close',
            side: 'LOW',
          });
          structuralSegments.push({
            id: `SEG_CHOCH_PDH_${c.time}`,
            type: 'CHOCH_BEAR',
            fromTime: brokenSwing.time,
            toTime: c.time,
            price: brokenSwing.price,
            label: `CHoCH ↓ (PDH) · Body Close`,
          });
          bias = 'BEARISH';
          lastChochIndex = idx;
          bosSweepCount = 0;
          chochSweepCount = 0;
          legOrigin = { ...peakNode };
          chochThreshold = legOrigin.price;
          pendingExtreme = { idx, price: c.low, time: c.time };
          confirmedExtreme = null;
          bosThreshold = null;
          bosSweepOrigin = null;
          const carriedIdm = findUntouchedValidPullback(legOrigin.idx, idx, 'BEARISH');
          idmCandidate = carriedIdm;
          lastConfirmedPb = carriedIdm;
          idmTaken = false;
          pullbackDepthAnchor = null;
          pendingPullback = null;
          activeChochSweepSeg = null;
          activeBosSweepSeg = null;
          continue;
        }

        // 2. HL Wick Sweep Check (L03-R20, R21, R22 — shift outward up to 2 sweeps; NEVER snap backward above a sweep wick so CHoCH stays strict Body Close)
        if (c.low < chochThreshold && c.close >= chochThreshold) {
          if (chochSweepCount < 2 && c.close >= legOrigin.price) {
            chochThreshold = c.low;
            chochSweepCount++;
          }
          if (isLast) currentBarSweptLiquidity = 'LOW_SWEEP';
          if (!activeChochSweepSeg) {
            markers.push({
              time: c.time,
              index: idx,
              type: 'SWEEP_LOW',
              price: c.low,
              label: 'SWEEP HL',
              side: 'LOW',
            });
            activeChochSweepSeg = {
              id: `SEG_SW_HL_${c.time}`,
              type: 'SWEEP_LOW',
              fromTime: legOrigin.time,
              toTime: c.time,
              price: legOrigin.price,
              label: 'SWEEP HL (Wick · No CHoCH)',
            };
            structuralSegments.push(activeChochSweepSeg);
          } else {
            activeChochSweepSeg.toTime = c.time;
          }
        }

        // 3. Post-IDM Phase: Track Pullback Trough (HL?) & Check BOS vs Sweep on Confirmed HH
        if (idmTaken && confirmedExtreme && bosThreshold !== null) {
          if (!pullbackDepthAnchor || c.low < pullbackDepthAnchor.price) {
            pullbackDepthAnchor = { idx, price: c.low, time: c.time };
          }

          if (c.close > bosThreshold) {
            const brokenBos = bosSweepOrigin ?? { ...confirmedExtreme };
            markers.push({
              time: c.time,
              index: idx,
              type: 'BOS_BULL',
              price: brokenBos.price,
              label: 'BOS ↑',
              side: 'HIGH',
            });
            if (activeBosSweepSeg) {
              const dropIdx = structuralSegments.findIndex((s) => s.id === activeBosSweepSeg!.id);
              if (dropIdx >= 0) structuralSegments.splice(dropIdx, 1);
            }
            structuralSegments.push({
              id: `SEG_BOS_BULL_${c.time}`,
              type: 'BOS_BULL',
              fromTime: brokenBos.time,
              toTime: c.time,
              price: brokenBos.price,
              label: 'BOS ↑',
            });

            // L03-R29: HL is lowest low in the range between confirmed HH and BOS
            const hlAnchor = findExtremeInCandles(
              confirmedExtreme.idx,
              Math.max(confirmedExtreme.idx, idx - 1),
              'LOW'
            );
            const resolvedHl =
              pullbackDepthAnchor && pullbackDepthAnchor.price <= hlAnchor.price
                ? pullbackDepthAnchor
                : hlAnchor;

            if (!connectedSwingPath.some((n) => n.time === resolvedHl.time && n.tag === 'HL')) {
              connectedSwingPath.push({
                id: `NODE_HL_${resolvedHl.time}`,
                time: resolvedHl.time,
                index: resolvedHl.idx,
                price: resolvedHl.price,
                tag: 'HL',
                status: 'CONFIRMED',
                side: 'LOW',
              });
            }

            legOrigin = { ...resolvedHl };
            chochThreshold = legOrigin.price;
            bosSweepCount = 0;
            chochSweepCount = 0;
            pendingExtreme = { idx, price: c.high, time: c.time };
            confirmedExtreme = null;
            bosThreshold = null;
            bosSweepOrigin = null;
            const carriedIdm = findUntouchedValidPullback(legOrigin.idx, idx, 'BULLISH');
            idmCandidate = carriedIdm;
            lastConfirmedPb = carriedIdm;
            idmTaken = false;
            pullbackDepthAnchor = null;
            pendingPullback = null;
            activeChochSweepSeg = null;
            activeBosSweepSeg = null;
            continue;
          } else if (c.high > bosThreshold && c.close <= bosThreshold) {
            // L03-R21/R22 & L06-P05 Double BOS Sweep tracking (cap threshold shift at 2 sweeps when closing inside HH)
            if (bosSweepCount < 2 && c.close <= confirmedExtreme.price) {
              bosThreshold = c.high;
              bosSweepOrigin = { idx, price: c.high, time: c.time };
            }
            bosSweepCount++;
            if (isLast) currentBarSweptLiquidity = 'HIGH_SWEEP';
            if (!activeBosSweepSeg) {
              markers.push({
                time: c.time,
                index: idx,
                type: 'SWEEP_HIGH',
                price: c.high,
                label: 'SWEEP HH',
                side: 'HIGH',
              });
              activeBosSweepSeg = {
                id: `SEG_SW_HH_${c.time}`,
                type: 'SWEEP_HIGH',
                fromTime: confirmedExtreme.time,
                toTime: c.time,
                price: confirmedExtreme.price,
                label: 'SWEEP HH (Wick · No BOS)',
              };
              structuralSegments.push(activeBosSweepSeg);
            } else {
              activeBosSweepSeg.toTime = c.time;
              if (bosSweepCount >= 2) {
                activeBosSweepSeg.label = '2x SWEEP HH (Wick)';
              }
            }
          }
          continue;
        }

        // 4. Pre-IDM Phase: Strictly Build 2-Step Valid Pullback (Grab + Body Close) Left of HH? (L03-R26..R40, R50)
        // Purge stale unpromoted pullback if swept before becoming IDM
        if (lastConfirmedPb && idx > lastConfirmedPb.idx && c.low <= lastConfirmedPb.price) {
          if (!idmCandidate || lastConfirmedPb.idx !== idmCandidate.idx) {
            lastConfirmedPb = null;
          }
        }

        if (c.high > pendingExtreme.price && c.close < c.open) {
          pendingExtreme = { idx, price: c.high, time: c.time };
          if (lastConfirmedPb && lastConfirmedPb.idx <= pendingExtreme.idx) {
            idmCandidate = { ...lastConfirmedPb };
          }
        }

        // Check if existing valid IDM (strictly earlier than this bar) was swept/tapped (L03-R30)
        if (idmCandidate && idx > idmCandidate.idx && c.low <= idmCandidate.price) {
          idmTaken = true;
          confirmedExtreme = { ...pendingExtreme };
          bosThreshold = confirmedExtreme.price;
          bosSweepOrigin = null;
          pullbackDepthAnchor = { idx, price: c.low, time: c.time };
          activeBosSweepSeg = null;

          if (!connectedSwingPath.some((n) => n.time === confirmedExtreme!.time && n.tag === 'HH')) {
            connectedSwingPath.push({
              id: `NODE_HH_${confirmedExtreme.time}`,
              time: confirmedExtreme.time,
              index: confirmedExtreme.idx,
              price: confirmedExtreme.price,
              tag: 'HH',
              status: 'CONFIRMED',
              side: 'HIGH',
            });
          }
          connectedSwingPath.push({
            id: `NODE_IDM_${idmCandidate.time}`,
            time: idmCandidate.time,
            index: idmCandidate.idx,
            price: idmCandidate.price,
            tag: 'IDM',
            status: 'CONFIRMED',
            side: 'LOW',
          });
          markers.push({
            time: c.time,
            index: idx,
            type: 'IDM',
            price: idmCandidate.price,
            label: 'IDM ✓',
            side: 'LOW',
          });
          structuralSegments.push({
            id: `SEG_IDM_${c.time}`,
            type: 'IDM',
            fromTime: idmCandidate.time,
            toTime: c.time,
            price: idmCandidate.price,
            label: 'IDM taken → HH confirm',
          });

          // G5 Same-Bar Evaluation: If this engulfing bar ALSO body-closed above confirmed HH, fire BOS immediately!
          if (c.close > bosThreshold) {
            const brokenBos = { ...confirmedExtreme };
            markers.push({
              time: c.time,
              index: idx,
              type: 'BOS_BULL',
              price: brokenBos.price,
              label: 'BOS ↑',
              side: 'HIGH',
            });
            structuralSegments.push({
              id: `SEG_BOS_BULL_${c.time}`,
              type: 'BOS_BULL',
              fromTime: brokenBos.time,
              toTime: c.time,
              price: brokenBos.price,
              label: 'BOS ↑',
            });
            const resolvedHl = { idx, price: c.low, time: c.time };
            if (!connectedSwingPath.some((n) => n.time === resolvedHl.time && n.tag === 'HL')) {
              connectedSwingPath.push({
                id: `NODE_HL_${resolvedHl.time}`,
                time: resolvedHl.time,
                index: resolvedHl.idx,
                price: resolvedHl.price,
                tag: 'HL',
                status: 'CONFIRMED',
                side: 'LOW',
              });
            }
            legOrigin = { ...resolvedHl };
            chochThreshold = legOrigin.price;
            bosSweepCount = 0;
            chochSweepCount = 0;
            pendingExtreme = { idx, price: c.high, time: c.time };
            confirmedExtreme = null;
            bosThreshold = null;
            bosSweepOrigin = null;
            idmCandidate = null;
            lastConfirmedPb = null;
            idmTaken = false;
            pullbackDepthAnchor = null;
            pendingPullback = null;
            activeChochSweepSeg = null;
            activeBosSweepSeg = null;
          }
          continue;
        }

        // Update Valid Pullback State Machine (L03-R35, R36, R39, R40, R50)
        if (!pendingPullback) {
          if (c.low < prev.bar.low) {
            if (c.close > prev.bar.high) {
              lastConfirmedPb = { idx, price: c.low, time: c.time };
            } else {
              pendingPullback = {
                extremePrice: c.low,
                extremeIdx: idx,
                extremeTime: c.time,
                triggerCloseLevel: prev.bar.high,
              };
            }
          }
        } else {
          if (c.low < pendingPullback.extremePrice) {
            pendingPullback.extremePrice = c.low;
            pendingPullback.extremeIdx = idx;
            pendingPullback.extremeTime = c.time;
          }
          if (c.close > pendingPullback.triggerCloseLevel) {
            lastConfirmedPb = {
              idx: pendingPullback.extremeIdx,
              price: pendingPullback.extremePrice,
              time: pendingPullback.extremeTime,
            };
            pendingPullback = null;
          }
        }

        if (c.high > pendingExtreme.price) {
          pendingExtreme = { idx, price: c.high, time: c.time };
        }
        // L03-R26 & R27: Only promote pullback to IDM if it sits at/left of pendingExtreme
        if (lastConfirmedPb && lastConfirmedPb.idx <= pendingExtreme.idx) {
          idmCandidate = { ...lastConfirmedPb };
        }
      } else {
        // BEARISH LEG
        // 1. CHoCH Bullish Check: Body close above LH threshold (L03-R10, R16, R17, R19)
        if (c.close > chochThreshold) {
          const brokenLevel = { ...legOrigin };
          const troughRangeEnd = Math.max(brokenLevel.idx, idx - 1);
          const trueTrough = findExtremeInCandles(brokenLevel.idx, troughRangeEnd, 'LOW');
          const troughNode =
            confirmedExtreme && confirmedExtreme.price <= trueTrough.price
              ? confirmedExtreme
              : trueTrough;

          const alreadyHasTrough = connectedSwingPath.some(
            (n) => n.time === troughNode.time && (n.tag === 'LL' || n.tag === 'HL')
          );
          if (!alreadyHasTrough) {
            connectedSwingPath.push({
              id: `NODE_HL_FLIP_${troughNode.time}`,
              time: troughNode.time,
              index: troughNode.idx,
              price: troughNode.price,
              tag: 'HL',
              status: 'CONFIRMED',
              side: 'LOW',
            });
          }

          markers.push({
            time: c.time,
            index: idx,
            type: 'CHOCH_BULL',
            price: brokenLevel.price,
            label: 'CHoCH ↑ · Body Close',
            side: 'HIGH',
          });
          if (activeChochSweepSeg) {
            const dropIdx = structuralSegments.findIndex((s) => s.id === activeChochSweepSeg!.id);
            if (dropIdx >= 0) structuralSegments.splice(dropIdx, 1);
          }
          structuralSegments.push({
            id: `SEG_CHOCH_BULL_${c.time}`,
            type: 'CHOCH_BULL',
            fromTime: brokenLevel.time,
            toTime: c.time,
            price: brokenLevel.price,
            label: `CHoCH ↑ · Body Close (${brokenLevel.price.toFixed(2)})`,
          });

          bias = 'BULLISH';
          lastChochIndex = idx;
          bosSweepCount = 0;
          chochSweepCount = 0;
          legOrigin = { ...troughNode };
          chochThreshold = legOrigin.price;
          pendingExtreme = { idx, price: c.high, time: c.time };
          confirmedExtreme = null;
          bosThreshold = null;
          bosSweepOrigin = null;
          const carriedIdm = findUntouchedValidPullback(legOrigin.idx, idx, 'BULLISH');
          idmCandidate = carriedIdm;
          lastConfirmedPb = carriedIdm;
          idmTaken = false;
          pullbackDepthAnchor = null;
          pendingPullback = null;
          activeChochSweepSeg = null;
          activeBosSweepSeg = null;
          continue;
        }

        // L05-Q12 Intraday Early PDL Sweep -> 1st Left Pullback CHoCH ↑
        if (
          isIntradayTf &&
          !pdlChochUsed &&
          idx - recentPdlSweepIdx <= 12 &&
          idmCandidate &&
          idmCandidate.idx > legOrigin.idx &&
          idmCandidate.price < chochThreshold &&
          c.close > idmCandidate.price
        ) {
          pdlChochUsed = true;
          const brokenSwing = { ...idmCandidate };
          const troughRangeEnd = Math.max(legOrigin.idx, idx - 1);
          const trueTrough = findExtremeInCandles(legOrigin.idx, troughRangeEnd, 'LOW');
          const troughNode =
            confirmedExtreme && confirmedExtreme.price <= trueTrough.price
              ? confirmedExtreme
              : trueTrough;

          markers.push({
            time: c.time,
            index: idx,
            type: 'CHOCH_BULL',
            price: brokenSwing.price,
            label: 'CHoCH ↑ (PDL) · Body Close',
            side: 'HIGH',
          });
          structuralSegments.push({
            id: `SEG_CHOCH_PDL_${c.time}`,
            type: 'CHOCH_BULL',
            fromTime: brokenSwing.time,
            toTime: c.time,
            price: brokenSwing.price,
            label: `CHoCH ↑ (PDL) · Body Close`,
          });
          bias = 'BULLISH';
          lastChochIndex = idx;
          bosSweepCount = 0;
          chochSweepCount = 0;
          legOrigin = { ...troughNode };
          chochThreshold = legOrigin.price;
          pendingExtreme = { idx, price: c.high, time: c.time };
          confirmedExtreme = null;
          bosThreshold = null;
          bosSweepOrigin = null;
          const carriedIdm = findUntouchedValidPullback(legOrigin.idx, idx, 'BULLISH');
          idmCandidate = carriedIdm;
          lastConfirmedPb = carriedIdm;
          idmTaken = false;
          pullbackDepthAnchor = null;
          pendingPullback = null;
          activeChochSweepSeg = null;
          activeBosSweepSeg = null;
          continue;
        }

        // 2. LH Wick Sweep Check (L03-R20, R21, R22 — shift outward up to 2 sweeps; NEVER snap backward below a sweep wick so CHoCH stays strict Body Close)
        if (c.high > chochThreshold && c.close <= chochThreshold) {
          if (chochSweepCount < 2 && c.close <= legOrigin.price) {
            chochThreshold = c.high;
            chochSweepCount++;
          }
          if (isLast) currentBarSweptLiquidity = 'HIGH_SWEEP';
          if (!activeChochSweepSeg) {
            markers.push({
              time: c.time,
              index: idx,
              type: 'SWEEP_HIGH',
              price: c.high,
              label: 'SWEEP LH',
              side: 'HIGH',
            });
            activeChochSweepSeg = {
              id: `SEG_SW_LH_${c.time}`,
              type: 'SWEEP_HIGH',
              fromTime: legOrigin.time,
              toTime: c.time,
              price: legOrigin.price,
              label: 'SWEEP LH (Wick · No CHoCH)',
            };
            structuralSegments.push(activeChochSweepSeg);
          } else {
            activeChochSweepSeg.toTime = c.time;
          }
        }

        // 3. Post-IDM Phase: Track Pullback Peak (LH?) & Check BOS vs Sweep on Confirmed LL
        if (idmTaken && confirmedExtreme && bosThreshold !== null) {
          if (!pullbackDepthAnchor || c.high > pullbackDepthAnchor.price) {
            pullbackDepthAnchor = { idx, price: c.high, time: c.time };
          }

          if (c.close < bosThreshold) {
            const brokenBos = bosSweepOrigin ?? { ...confirmedExtreme };
            markers.push({
              time: c.time,
              index: idx,
              type: 'BOS_BEAR',
              price: brokenBos.price,
              label: 'BOS ↓',
              side: 'LOW',
            });
            if (activeBosSweepSeg) {
              const dropIdx = structuralSegments.findIndex((s) => s.id === activeBosSweepSeg!.id);
              if (dropIdx >= 0) structuralSegments.splice(dropIdx, 1);
            }
            structuralSegments.push({
              id: `SEG_BOS_BEAR_${c.time}`,
              type: 'BOS_BEAR',
              fromTime: brokenBos.time,
              toTime: c.time,
              price: brokenBos.price,
              label: 'BOS ↓',
            });

            // L03-R29: LH is highest high in the range between confirmed LL and BOS
            const lhAnchor = findExtremeInCandles(
              confirmedExtreme.idx,
              Math.max(confirmedExtreme.idx, idx - 1),
              'HIGH'
            );
            const resolvedLh =
              pullbackDepthAnchor && pullbackDepthAnchor.price >= lhAnchor.price
                ? pullbackDepthAnchor
                : lhAnchor;

            if (!connectedSwingPath.some((n) => n.time === resolvedLh.time && n.tag === 'LH')) {
              connectedSwingPath.push({
                id: `NODE_LH_${resolvedLh.time}`,
                time: resolvedLh.time,
                index: resolvedLh.idx,
                price: resolvedLh.price,
                tag: 'LH',
                status: 'CONFIRMED',
                side: 'HIGH',
              });
            }

            legOrigin = { ...resolvedLh };
            chochThreshold = legOrigin.price;
            bosSweepCount = 0;
            chochSweepCount = 0;
            pendingExtreme = { idx, price: c.low, time: c.time };
            confirmedExtreme = null;
            bosThreshold = null;
            bosSweepOrigin = null;
            const carriedIdm = findUntouchedValidPullback(legOrigin.idx, idx, 'BEARISH');
            idmCandidate = carriedIdm;
            lastConfirmedPb = carriedIdm;
            idmTaken = false;
            pullbackDepthAnchor = null;
            pendingPullback = null;
            activeChochSweepSeg = null;
            activeBosSweepSeg = null;
            continue;
          } else if (c.low < bosThreshold && c.close >= bosThreshold) {
            if (bosSweepCount < 2 && c.close >= confirmedExtreme.price) {
              bosThreshold = c.low;
              bosSweepOrigin = { idx, price: c.low, time: c.time };
            }
            bosSweepCount++;
            if (isLast) currentBarSweptLiquidity = 'LOW_SWEEP';
            if (!activeBosSweepSeg) {
              markers.push({
                time: c.time,
                index: idx,
                type: 'SWEEP_LOW',
                price: c.low,
                label: 'SWEEP LL',
                side: 'LOW',
              });
              activeBosSweepSeg = {
                id: `SEG_SW_LL_${c.time}`,
                type: 'SWEEP_LOW',
                fromTime: confirmedExtreme.time,
                toTime: c.time,
                price: confirmedExtreme.price,
                label: 'SWEEP LL (Wick · No BOS)',
              };
              structuralSegments.push(activeBosSweepSeg);
            } else {
              activeBosSweepSeg.toTime = c.time;
              if (bosSweepCount >= 2) {
                activeBosSweepSeg.label = '2x SWEEP LL (Wick)';
              }
            }
          }
          continue;
        }

        // 4. Pre-IDM Phase: Bearish Mirror of Valid Pullback + Left-of-LL IDM (L03-R37)
        if (lastConfirmedPb && idx > lastConfirmedPb.idx && c.high >= lastConfirmedPb.price) {
          if (!idmCandidate || lastConfirmedPb.idx !== idmCandidate.idx) {
            lastConfirmedPb = null;
          }
        }

        if (c.low < pendingExtreme.price && c.close >= c.open) {
          pendingExtreme = { idx, price: c.low, time: c.time };
          if (lastConfirmedPb && lastConfirmedPb.idx <= pendingExtreme.idx) {
            idmCandidate = { ...lastConfirmedPb };
          }
        }

        if (idmCandidate && idx > idmCandidate.idx && c.high >= idmCandidate.price) {
          idmTaken = true;
          confirmedExtreme = { ...pendingExtreme };
          bosThreshold = confirmedExtreme.price;
          bosSweepOrigin = null;
          pullbackDepthAnchor = { idx, price: c.high, time: c.time };
          activeBosSweepSeg = null;

          if (!connectedSwingPath.some((n) => n.time === confirmedExtreme!.time && n.tag === 'LL')) {
            connectedSwingPath.push({
              id: `NODE_LL_${confirmedExtreme.time}`,
              time: confirmedExtreme.time,
              index: confirmedExtreme.idx,
              price: confirmedExtreme.price,
              tag: 'LL',
              status: 'CONFIRMED',
              side: 'LOW',
            });
          }
          connectedSwingPath.push({
            id: `NODE_IDM_${idmCandidate.time}`,
            time: idmCandidate.time,
            index: idmCandidate.idx,
            price: idmCandidate.price,
            tag: 'IDM',
            status: 'CONFIRMED',
            side: 'HIGH',
          });
          markers.push({
            time: c.time,
            index: idx,
            type: 'IDM',
            price: idmCandidate.price,
            label: 'IDM ✓',
            side: 'HIGH',
          });
          structuralSegments.push({
            id: `SEG_IDM_${c.time}`,
            type: 'IDM',
            fromTime: idmCandidate.time,
            toTime: c.time,
            price: idmCandidate.price,
            label: 'IDM taken → LL confirm',
          });

          // G5 Same-Bar Evaluation: If this engulfing bar ALSO body-closed below confirmed LL, fire BOS immediately!
          if (c.close < bosThreshold) {
            const brokenBos = { ...confirmedExtreme };
            markers.push({
              time: c.time,
              index: idx,
              type: 'BOS_BEAR',
              price: brokenBos.price,
              label: 'BOS ↓',
              side: 'LOW',
            });
            structuralSegments.push({
              id: `SEG_BOS_BEAR_${c.time}`,
              type: 'BOS_BEAR',
              fromTime: brokenBos.time,
              toTime: c.time,
              price: brokenBos.price,
              label: 'BOS ↓',
            });
            const resolvedLh = { idx, price: c.high, time: c.time };
            if (!connectedSwingPath.some((n) => n.time === resolvedLh.time && n.tag === 'LH')) {
              connectedSwingPath.push({
                id: `NODE_LH_${resolvedLh.time}`,
                time: resolvedLh.time,
                index: resolvedLh.idx,
                price: resolvedLh.price,
                tag: 'LH',
                status: 'CONFIRMED',
                side: 'HIGH',
              });
            }
            legOrigin = { ...resolvedLh };
            chochThreshold = legOrigin.price;
            bosSweepCount = 0;
            chochSweepCount = 0;
            pendingExtreme = { idx, price: c.low, time: c.time };
            confirmedExtreme = null;
            bosThreshold = null;
            bosSweepOrigin = null;
            idmCandidate = null;
            lastConfirmedPb = null;
            idmTaken = false;
            pullbackDepthAnchor = null;
            pendingPullback = null;
            activeChochSweepSeg = null;
            activeBosSweepSeg = null;
          }
          continue;
        }

        if (!pendingPullback) {
          if (c.high > prev.bar.high) {
            if (c.close < prev.bar.low) {
              lastConfirmedPb = { idx, price: c.high, time: c.time };
            } else {
              pendingPullback = {
                extremePrice: c.high,
                extremeIdx: idx,
                extremeTime: c.time,
                triggerCloseLevel: prev.bar.low,
              };
            }
          }
        } else {
          if (c.high > pendingPullback.extremePrice) {
            pendingPullback.extremePrice = c.high;
            pendingPullback.extremeIdx = idx;
            pendingPullback.extremeTime = c.time;
          }
          if (c.close < pendingPullback.triggerCloseLevel) {
            lastConfirmedPb = {
              idx: pendingPullback.extremeIdx,
              price: pendingPullback.extremePrice,
              time: pendingPullback.extremeTime,
            };
            pendingPullback = null;
          }
        }

        if (c.low < pendingExtreme.price) {
          pendingExtreme = { idx, price: c.low, time: c.time };
        }
        if (lastConfirmedPb && lastConfirmedPb.idx <= pendingExtreme.idx) {
          idmCandidate = { ...lastConfirmedPb };
        }
      }
    }
  }

  if (!idmTaken && pendingExtreme) {
    const pendTag = bias === 'BULLISH' ? 'HH' : 'LL';
    if (!connectedSwingPath.some((n) => n.time === pendingExtreme!.time)) {
      connectedSwingPath.push({
        id: `NODE_PEND_${pendingExtreme.time}`,
        time: pendingExtreme.time,
        index: pendingExtreme.idx,
        price: pendingExtreme.price,
        tag: pendTag,
        status: 'PENDING',
        side: bias === 'BULLISH' ? 'HIGH' : 'LOW',
      });
    }
  } else if (idmTaken && pullbackDepthAnchor) {
    const pendPullTag = bias === 'BULLISH' ? 'HL' : 'LH';
    if (!connectedSwingPath.some((n) => n.time === pullbackDepthAnchor!.time && n.tag === pendPullTag)) {
      connectedSwingPath.push({
        id: `NODE_PEND_PB_${pullbackDepthAnchor.time}`,
        time: pullbackDepthAnchor.time,
        index: pullbackDepthAnchor.idx,
        price: pullbackDepthAnchor.price,
        tag: pendPullTag,
        status: 'PENDING',
        side: bias === 'BULLISH' ? 'LOW' : 'HIGH',
      });
    }
  }

  connectedSwingPath.sort((a, b) => a.time - b.time);

  const nearestIdmPrice = idmCandidate?.price ?? null;
  const nearestIdmTime = idmCandidate?.time ?? null;

  if (pdh !== null && lastBar.high > pdh && lastBar.close <= pdh) {
    currentBarSweptLiquidity = 'HIGH_SWEEP';
  } else if (pdl !== null && lastBar.low < pdl && lastBar.close >= pdl) {
    currentBarSweptLiquidity = 'LOW_SWEEP';
  }

  if (bias === 'NEUTRAL' && visibleCandles.length >= 24) {
    const ref = visibleCandles[visibleCandles.length - 24];
    bias = lastBar.close >= ref.close ? 'BULLISH' : 'BEARISH';
  }

  // 3B. L08 3-Candle Swing Pivots (No Inside Bars) & STH/STL vs ITH/ITL Hierarchy + L11-S04 Bias-Health
  const threeCandleHighs: PivotAnchor[] = [];
  const threeCandleLows: PivotAnchor[] = [];
  for (let k = 1; k < validStream.length - 1; k++) {
    const L = validStream[k - 1].bar;
    const M = validStream[k].bar;
    const R = validStream[k + 1].bar;
    if (M.high > L.high && M.high > R.high) {
      threeCandleHighs.push({ idx: validStream[k].idx, price: M.high, time: M.time });
    }
    if (M.low < L.low && M.low < R.low) {
      threeCandleLows.push({ idx: validStream[k].idx, price: M.low, time: M.time });
    }
  }

  // ITH = middle swing higher than left & right adjacent 3-candle highs; ITL = mirror low
  let ithPrice: number | null = null;
  let ithTime: number | null = null;
  let itlPrice: number | null = null;
  let itlTime: number | null = null;
  for (let i = 1; i < threeCandleHighs.length - 1; i++) {
    if (
      threeCandleHighs[i].price > threeCandleHighs[i - 1].price &&
      threeCandleHighs[i].price > threeCandleHighs[i + 1].price
    ) {
      ithPrice = threeCandleHighs[i].price;
      ithTime = threeCandleHighs[i].time;
    }
  }
  for (let i = 1; i < threeCandleLows.length - 1; i++) {
    if (
      threeCandleLows[i].price < threeCandleLows[i - 1].price &&
      threeCandleLows[i].price < threeCandleLows[i + 1].price
    ) {
      itlPrice = threeCandleLows[i].price;
      itlTime = threeCandleLows[i].time;
    }
  }
  const sthPrice = threeCandleHighs.length > 0 ? threeCandleHighs[threeCandleHighs.length - 1].price : null;
  const stlPrice = threeCandleLows.length > 0 ? threeCandleLows[threeCandleLows.length - 1].price : null;

  // L05-Q17: EQH / EQL Liquidity Pools (0.05% tolerance across distinct 3-candle pivots >= 4 bars apart, untapped)
  const liquidityPools: LiquidityPool[] = [];
  for (let a = Math.max(0, threeCandleHighs.length - 10); a < threeCandleHighs.length; a++) {
    for (let b = a + 1; b < threeCandleHighs.length; b++) {
      const p1 = threeCandleHighs[a];
      const p2 = threeCandleHighs[b];
      if (p2.idx - p1.idx < 4) continue;
      const eqTol = Math.max(0.25, p1.price * 0.0005);
      if (Math.abs(p1.price - p2.price) <= eqTol) {
        const poolPrice = Math.max(p1.price, p2.price);
        let swept = false;
        for (let k = p2.idx + 1; k < visibleCandles.length - 1; k++) {
          if (visibleCandles[k].high > poolPrice + 0.05) {
            swept = true;
            break;
          }
        }
        if (!swept) {
          liquidityPools.push({ type: 'EQH', price: poolPrice, fromTime: p1.time, toTime: lastBar.time });
          break;
        }
      }
    }
  }
  for (let a = Math.max(0, threeCandleLows.length - 10); a < threeCandleLows.length; a++) {
    for (let b = a + 1; b < threeCandleLows.length; b++) {
      const p1 = threeCandleLows[a];
      const p2 = threeCandleLows[b];
      if (p2.idx - p1.idx < 4) continue;
      const eqTol = Math.max(0.25, p1.price * 0.0005);
      if (Math.abs(p1.price - p2.price) <= eqTol) {
        const poolPrice = Math.min(p1.price, p2.price);
        let swept = false;
        for (let k = p2.idx + 1; k < visibleCandles.length - 1; k++) {
          if (visibleCandles[k].low < poolPrice - 0.05) {
            swept = true;
            break;
          }
        }
        if (!swept) {
          liquidityPools.push({ type: 'EQL', price: poolPrice, fromTime: p1.time, toTime: lastBar.time });
          break;
        }
      }
    }
  }

  let biasHealth: BiasHealthStatus = 'INTACT';
  let biasHealthHinglish =
    bias === 'BULLISH'
      ? `L11-S04 Healthy Bullish: ITL (${fmt(itlPrice)}) aur STL (${fmt(stlPrice)}) safe hain.`
      : `L11-S04 Healthy Bearish: ITH (${fmt(ithPrice)}) aur STH (${fmt(sthPrice)}) safe hain.`;

  if (bias === 'BULLISH') {
    if (itlPrice !== null && lastBar.close < itlPrice) {
      biasHealth = 'BIAS_FLIP_ITL_BROKEN';
      biasHealthHinglish = `L11-S04 BIAS FLIP ALERT: Close ne ITL (${fmt(itlPrice)}) tod diya — Bullish bias invalid ho sakta hai!`;
    } else if (stlPrice !== null && lastBar.close < stlPrice) {
      biasHealth = 'TEMP_PULLBACK_STL_BROKEN';
      biasHealthHinglish = `L11-S04 Temporary Pullback: STL (${fmt(stlPrice)}) break hua hai par ITL (${fmt(itlPrice)}) abhi safe hai.`;
    }
  } else if (bias === 'BEARISH') {
    if (ithPrice !== null && lastBar.close > ithPrice) {
      biasHealth = 'BIAS_FLIP_ITH_BROKEN';
      biasHealthHinglish = `L11-S04 BIAS FLIP ALERT: Close ne ITH (${fmt(ithPrice)}) tod diya — Bearish bias invalid ho sakta hai!`;
    } else if (sthPrice !== null && lastBar.close > sthPrice) {
      biasHealth = 'TEMP_PULLBACK_STH_BROKEN';
      biasHealthHinglish = `L11-S04 Temporary Pullback: STH (${fmt(sthPrice)}) break hua hai par ITH (${fmt(ithPrice)}) abhi safe hai.`;
    }
  }

  // 4. Dynamic Active-Leg Dealing Range + Fibo 50% Eq + Exact OTE (0.618 / 0.705 / 0.79 per E69)
  const activeExtreme = confirmedExtreme ?? pendingExtreme;
  const hasActiveLeg =
    legOrigin !== null &&
    activeExtreme !== null &&
    Math.abs(activeExtreme.price - legOrigin.price) > 0.5;

  const fallbackSlice = visibleCandles.slice(-48);
  const dealingRangeHigh = hasActiveLeg
    ? Math.max(legOrigin!.price, activeExtreme!.price)
    : Math.max(...fallbackSlice.map((c) => c.high));
  const dealingRangeLow = hasActiveLeg
    ? Math.min(legOrigin!.price, activeExtreme!.price)
    : Math.min(...fallbackSlice.map((c) => c.low));
  const dealingRangeStartTime = hasActiveLeg
    ? Math.min(legOrigin!.time, activeExtreme!.time)
    : (fallbackSlice[0]?.time ?? lastBar.time);
  const dealingRangeEndTime = lastBar.time;

  const span = Math.max(0.01, dealingRangeHigh - dealingRangeLow);
  const equilibrium50 = Number((dealingRangeLow + span * 0.5).toFixed(2));
  const ote62 =
    bias === 'BEARISH'
      ? Number((dealingRangeLow + span * 0.618).toFixed(2))
      : Number((dealingRangeHigh - span * 0.618).toFixed(2));
  const ote705 =
    bias === 'BEARISH'
      ? Number((dealingRangeLow + span * 0.705).toFixed(2))
      : Number((dealingRangeHigh - span * 0.705).toFixed(2));
  const ote79 =
    bias === 'BEARISH'
      ? Number((dealingRangeLow + span * 0.79).toFixed(2))
      : Number((dealingRangeHigh - span * 0.79).toFixed(2));

  const priceZone: 'PREMIUM' | 'DISCOUNT' | 'EQUILIBRIUM' =
    lastBar.close > equilibrium50 + span * 0.03
      ? 'PREMIUM'
      : lastBar.close < equilibrium50 - span * 0.03
        ? 'DISCOUNT'
        : 'EQUILIBRIUM';

  const openPriceCompliantLong = lastBar.close <= dayOpenPrice + span * 0.03;
  const openPriceCompliantShort = lastBar.close >= dayOpenPrice - span * 0.03;

  const searchZoneRange =
    legOrigin && idmCandidate
      ? {
          top: Math.max(legOrigin.price, idmCandidate.price),
          bottom: Math.min(legOrigin.price, idmCandidate.price),
          label: `Search Zone (${bias === 'BULLISH' ? 'IDM ↔ HL' : 'IDM ↔ LH'})`,
        }
      : null;

  // 5. Untapped PoIs: FVG, OB (Colour-Agnostic + Iterative Shift + Inside-Bar Merge L04-O04/O06/O08/O09),
  //    Order Flow (L04-W01), Gap Imbalance (L06-V02/L08-B03), VI (L06-V01), Advanced Contiguous OB (L07-A02..A06),
  //    Rejection Block (L07-R01), Breaker/Mitigation (L07-B01/M01), Reclaim OB (L07-C01..C04), and Clean-Slice BPR (L08-B04)
  const zones: SmcZone[] = [];
  const poiStart = Math.max(2, visibleCandles.length - 1500);

  const bullFvgs: SmcZone[] = [];
  const bearFvgs: SmcZone[] = [];

  for (let i = poiStart; i < visibleCandles.length - 1; i++) {
    const cPrev = visibleCandles[i - 1];
    const cMid = visibleCandles[i];
    const cNext = visibleCandles[i + 1];

    // Normal Bullish FVG + Iterative/Inside-Bar Merged/Deepest Bullish OB (L04-O04/O06/O08/O09)
    if (cNext.low > cPrev.high + 0.15) {
      const top = cNext.low;
      const bottom = cPrev.high;
      const mt = Number(((top + bottom) / 2).toFixed(2));
      const fvg: SmcZone = {
        id: `BFVG_${cMid.time}`,
        kind: 'BULL_FVG',
        role: 'GENERAL',
        time: cMid.time,
        index: i,
        top,
        bottom,
        equilibrium: mt,
        mt50: mt,
        mtBreached: false,
        mitigated: false,
      };
      zones.push(fvg);
      bullFvgs.push(fvg);

      // Find origin OB: prefer deepest bearish bar in [i-3..i-1], merge Mother+Inner if inside bar,
      // or iteratively shift to cPrev (candle carrying FVG) regardless of colour (L04-O04/O06/O16)
      let obIdx = i - 1;
      let obTop = cPrev.high;
      let obBottom = cPrev.low;
      if (isInside[i - 1] && i - 2 >= 0) {
        obIdx = i - 2;
        obTop = Math.max(visibleCandles[i - 2].high, cPrev.high);
        obBottom = Math.min(visibleCandles[i - 2].low, cPrev.low);
      } else if (cPrev.close >= cPrev.open) {
        let bestOpp = -1;
        for (let b = i - 2; b >= Math.max(0, i - 3); b--) {
          if (visibleCandles[b].close < visibleCandles[b].open) {
            if (bestOpp === -1 || visibleCandles[b].low < visibleCandles[bestOpp].low) {
              bestOpp = b;
            }
          }
        }
        if (bestOpp !== -1) {
          obIdx = bestOpp;
          obTop = Math.max(visibleCandles[bestOpp].high, cPrev.high);
          obBottom = Math.min(visibleCandles[bestOpp].low, cPrev.low);
        }
      }
      // L07-A06 (E28): Refine MT cleanly when OB wick partially overlaps unfilled FVG
      const obAnchor = visibleCandles[obIdx];
      const obMt = Number(((obTop + obBottom) / 2).toFixed(2));
      zones.push({
        id: `BOB_${obAnchor.time}_${i}`,
        kind: 'BULL_OB',
        role: obTop > fvg.bottom ? 'EXTREME' : 'GENERAL',
        time: obAnchor.time,
        index: obIdx,
        top: obTop,
        bottom: obBottom,
        equilibrium: obMt,
        mt50: obMt,
        mtBreached: false,
        mitigated: false,
      });
    }

    // Normal Bearish FVG + Iterative/Inside-Bar Merged/Deepest Bearish OB (L04-O04/O06/O08/O09)
    if (cNext.high < cPrev.low - 0.15) {
      const top = cPrev.low;
      const bottom = cNext.high;
      const mt = Number(((top + bottom) / 2).toFixed(2));
      const fvg: SmcZone = {
        id: `SFVG_${cMid.time}`,
        kind: 'BEAR_FVG',
        role: 'GENERAL',
        time: cMid.time,
        index: i,
        top,
        bottom,
        equilibrium: mt,
        mt50: mt,
        mtBreached: false,
        mitigated: false,
      };
      zones.push(fvg);
      bearFvgs.push(fvg);

      let obIdx = i - 1;
      let obTop = cPrev.high;
      let obBottom = cPrev.low;
      if (isInside[i - 1] && i - 2 >= 0) {
        obIdx = i - 2;
        obTop = Math.max(visibleCandles[i - 2].high, cPrev.high);
        obBottom = Math.min(visibleCandles[i - 2].low, cPrev.low);
      } else if (cPrev.close <= cPrev.open) {
        let bestOpp = -1;
        for (let b = i - 2; b >= Math.max(0, i - 3); b--) {
          if (visibleCandles[b].close > visibleCandles[b].open) {
            if (bestOpp === -1 || visibleCandles[b].high > visibleCandles[bestOpp].high) {
              bestOpp = b;
            }
          }
        }
        if (bestOpp !== -1) {
          obIdx = bestOpp;
          obTop = Math.max(visibleCandles[bestOpp].high, cPrev.high);
          obBottom = Math.min(visibleCandles[bestOpp].low, cPrev.low);
        }
      }
      const obAnchor = visibleCandles[obIdx];
      const obMt = Number(((obTop + obBottom) / 2).toFixed(2));
      zones.push({
        id: `SOB_${obAnchor.time}_${i}`,
        kind: 'BEAR_OB',
        role: obBottom < fvg.top ? 'EXTREME' : 'GENERAL',
        time: obAnchor.time,
        index: obIdx,
        top: obTop,
        bottom: obBottom,
        equilibrium: obMt,
        mt50: obMt,
        mtBreached: false,
        mitigated: false,
      });
    }

    // Gap Imbalance / Liquidity Void (L06-V02 / L08-B03): wick-to-wick void between adjacent candles
    if (cMid.low > cPrev.high + 0.08) {
      const mt = Number(((cMid.low + cPrev.high) / 2).toFixed(2));
      zones.push({
        id: `BGAP_${cMid.time}`,
        kind: 'BULL_GAP',
        role: 'ADVANCED',
        time: cMid.time,
        index: i,
        top: cMid.low,
        bottom: cPrev.high,
        equilibrium: mt,
        mt50: mt,
        mtBreached: false,
        mitigated: false,
      });
    } else if (cMid.high < cPrev.low - 0.08) {
      const mt = Number(((cPrev.low + cMid.high) / 2).toFixed(2));
      zones.push({
        id: `SGAP_${cMid.time}`,
        kind: 'BEAR_GAP',
        role: 'ADVANCED',
        time: cMid.time,
        index: i,
        top: cPrev.low,
        bottom: cMid.high,
        equilibrium: mt,
        mt50: mt,
        mtBreached: false,
        mitigated: false,
      });
    }

    // Volume Imbalance (L06-V01): body-to-body gap with overlapping wicks
    const prevBodyTop = Math.max(cPrev.open, cPrev.close);
    const prevBodyBot = Math.min(cPrev.open, cPrev.close);
    const midBodyTop = Math.max(cMid.open, cMid.close);
    const midBodyBot = Math.min(cMid.open, cMid.close);
    if (
      cMid.close > cMid.open &&
      cPrev.close > cPrev.open &&
      midBodyBot > prevBodyTop + 0.1 &&
      cMid.low <= cPrev.high
    ) {
      const mt = Number(((midBodyBot + prevBodyTop) / 2).toFixed(2));
      zones.push({
        id: `BVI_${cMid.time}`,
        kind: 'BULL_VI',
        role: 'ADVANCED',
        time: cMid.time,
        index: i,
        top: midBodyBot,
        bottom: prevBodyTop,
        equilibrium: mt,
        mt50: mt,
        mtBreached: false,
        mitigated: false,
      });
    } else if (
      cMid.close < cMid.open &&
      cPrev.close < cPrev.open &&
      midBodyTop < prevBodyBot - 0.1 &&
      cMid.high >= cPrev.low
    ) {
      const mt = Number(((prevBodyBot + midBodyTop) / 2).toFixed(2));
      zones.push({
        id: `SVI_${cMid.time}`,
        kind: 'BEAR_VI',
        role: 'ADVANCED',
        time: cMid.time,
        index: i,
        top: prevBodyBot,
        bottom: midBodyTop,
        equilibrium: mt,
        mt50: mt,
        mtBreached: false,
        mitigated: false,
      });
    }

    // Rejection Block (L07-R01): strong swing wick (>= 38% range) at 3-bar pivot
    const midRange = Math.max(0.05, cMid.high - cMid.low);
    const lowerWick = midBodyBot - cMid.low;
    const upperWick = cMid.high - midBodyTop;
    if (cMid.low <= cPrev.low && cMid.low <= cNext.low && lowerWick / midRange >= 0.38) {
      const mt = Number(((midBodyBot + cMid.low) / 2).toFixed(2));
      zones.push({
        id: `BRB_${cMid.time}`,
        kind: 'BULL_REJECTION',
        role: 'ADVANCED',
        time: cMid.time,
        index: i,
        top: midBodyBot,
        bottom: cMid.low,
        equilibrium: mt,
        mt50: mt,
        mtBreached: false,
        mitigated: false,
      });
    } else if (cMid.high >= cPrev.high && cMid.high >= cNext.high && upperWick / midRange >= 0.38) {
      const mt = Number(((cMid.high + midBodyTop) / 2).toFixed(2));
      zones.push({
        id: `SRB_${cMid.time}`,
        kind: 'BEAR_REJECTION',
        role: 'ADVANCED',
        time: cMid.time,
        index: i,
        top: cMid.high,
        bottom: midBodyTop,
        equilibrium: mt,
        mt50: mt,
        mtBreached: false,
        mitigated: false,
      });
    }
  }

  // Advanced Contiguous OB (L07-A02..A04): Consecutive same-colour candles at recent 3-bar swing pivots
  for (const piv of threeCandleLows.slice(-6)) {
    if (piv.idx < poiStart || piv.idx >= visibleCandles.length - 2) continue;
    if (zones.some((z) => z.kind === 'BULL_OB' && Math.abs(z.index - piv.idx) <= 2)) continue;
    const pivBar = visibleCandles[piv.idx];
    let gStart = piv.idx;
    while (gStart > poiStart && visibleCandles[gStart - 1].close <= visibleCandles[gStart - 1].open && piv.idx - gStart < 3) {
      gStart--;
    }
    let top = pivBar.high;
    let bot = pivBar.low;
    for (let j = gStart; j <= piv.idx; j++) {
      top = Math.max(top, visibleCandles[j].high);
      bot = Math.min(bot, visibleCandles[j].low);
    }
    const mt = Number(((top + bot) / 2).toFixed(2));
    zones.push({
      id: `AOB_B_${pivBar.time}`,
      kind: 'BULL_OB',
      role: 'ADVANCED',
      time: visibleCandles[gStart].time,
      index: piv.idx,
      top,
      bottom: bot,
      equilibrium: mt,
      mt50: mt,
      mtBreached: false,
      mitigated: false,
    });
  }
  for (const piv of threeCandleHighs.slice(-6)) {
    if (piv.idx < poiStart || piv.idx >= visibleCandles.length - 2) continue;
    if (zones.some((z) => z.kind === 'BEAR_OB' && Math.abs(z.index - piv.idx) <= 2)) continue;
    const pivBar = visibleCandles[piv.idx];
    let gStart = piv.idx;
    while (gStart > poiStart && visibleCandles[gStart - 1].close >= visibleCandles[gStart - 1].open && piv.idx - gStart < 3) {
      gStart--;
    }
    let top = pivBar.high;
    let bot = pivBar.low;
    for (let j = gStart; j <= piv.idx; j++) {
      top = Math.max(top, visibleCandles[j].high);
      bot = Math.min(bot, visibleCandles[j].low);
    }
    const mt = Number(((top + bot) / 2).toFixed(2));
    zones.push({
      id: `AOB_S_${pivBar.time}`,
      kind: 'BEAR_OB',
      role: 'ADVANCED',
      time: visibleCandles[gStart].time,
      index: piv.idx,
      top,
      bottom: bot,
      equilibrium: mt,
      mt50: mt,
      mtBreached: false,
      mitigated: false,
    });
  }

  // Order Flow (L04-W01..W07): Institutional pullback leg following IDM or swing pivot
  if (idmCandidate && legOrigin && idmCandidate.idx < visibleCandles.length - 2) {
    const pbStart = Math.max(legOrigin.idx, idmCandidate.idx - 4);
    const pbSlice = visibleCandles.slice(pbStart, idmCandidate.idx + 1);
    if (pbSlice.length >= 2) {
      const ofTop = Math.max(...pbSlice.map((b) => b.high));
      const ofBot = Math.min(...pbSlice.map((b) => b.low));
      const ofMt = Number(((ofTop + ofBot) / 2).toFixed(2));
      zones.push({
        id: `OF_${bias}_${idmCandidate.time}`,
        kind: bias === 'BULLISH' ? 'BULL_OF' : 'BEAR_OF',
        role: 'DECISIONAL',
        time: pbSlice[0].time,
        index: idmCandidate.idx,
        top: ofTop,
        bottom: ofBot,
        equilibrium: ofMt,
        mt50: ofMt,
        mtBreached: false,
        mitigated: false,
      });
    }
  }

  // Check Mitigation + 50% MT Breach + Failed OB Flip -> Breaker / Mitigation Block (L07-B01 / L07-M01) + Reclaim OB (L07-C01..C04)
  const flippedZones: SmcZone[] = [];
  for (const z of zones) {
    const isBull = z.kind.startsWith('BULL');
    const isBlock =
      z.kind.endsWith('_OB') ||
      z.kind.endsWith('_OF') ||
      z.kind.includes('REJECTION') ||
      z.kind.includes('BREAKER') ||
      z.kind.includes('MITIGATION') ||
      z.kind.includes('RECLAIMED');
    for (let k = z.index + 2; k < visibleCandles.length - 1; k++) {
      const b = visibleCandles[k];
      // Check 50% MT violation
      if (isBull && b.close < z.mt50) z.mtBreached = true;
      if (!isBull && b.close > z.mt50) z.mtBreached = true;

      // Full body break through OB flips into Breaker (if prior sweep/dual liquidity L07-B01) or Mitigation Block
      if ((z.kind === 'BULL_OB' && b.close < z.bottom) || (z.kind === 'BEAR_OB' && b.close > z.top)) {
        z.mitigated = true;
        z.mtBreached = true;
        const sweptBefore =
          markers.some(
            (m) => (m.type === 'SWEEP_HIGH' || m.type === 'SWEEP_LOW') && Math.abs(m.index - z.index) <= 8
          ) ||
          (z.kind === 'BULL_OB' &&
            threeCandleLows.some((p) => p.idx >= z.index && p.idx < k && p.price < z.bottom)) ||
          (z.kind === 'BEAR_OB' &&
            threeCandleHighs.some((p) => p.idx >= z.index && p.idx < k && p.price > z.top));
        const flipKind =
          z.kind === 'BULL_OB'
            ? sweptBefore
              ? 'BEAR_BREAKER'
              : 'BEAR_MITIGATION'
            : sweptBefore
              ? 'BULL_BREAKER'
              : 'BULL_MITIGATION';
        flippedZones.push({
          id: `FLIP_${z.id}_${b.time}`,
          kind: flipKind,
          role: 'ADVANCED',
          time: b.time,
          index: k,
          top: z.top,
          bottom: z.bottom,
          equilibrium: z.mt50,
          mt50: z.mt50,
          mtBreached: false,
          mitigated: false,
        });

        // L07-C01..C04 Reclaimed OB (MMBM / MMSM): If market later flipped via CHoCH and reclaims this broken left-side OB
        if (lastChochIndex >= 0 && z.index < lastChochIndex && k <= lastChochIndex + 4) {
          if (bias === 'BULLISH' && z.kind === 'BULL_OB') {
            flippedZones.push({
              id: `RECL_B_${z.id}_${b.time}`,
              kind: 'BULL_RECLAIMED',
              role: 'ADVANCED',
              time: b.time,
              index: lastChochIndex,
              top: z.top,
              bottom: z.bottom,
              equilibrium: z.mt50,
              mt50: z.mt50,
              mtBreached: false,
              mitigated: false,
            });
          } else if (bias === 'BEARISH' && z.kind === 'BEAR_OB') {
            flippedZones.push({
              id: `RECL_S_${z.id}_${b.time}`,
              kind: 'BEAR_RECLAIMED',
              role: 'ADVANCED',
              time: b.time,
              index: lastChochIndex,
              top: z.top,
              bottom: z.bottom,
              equilibrium: z.mt50,
              mt50: z.mt50,
              mtBreached: false,
              mitigated: false,
            });
          }
        }
        break;
      }

      if (b.low <= z.top && b.high >= z.bottom) {
        if (isBlock) {
          // L07-A05: Wick tap respecting 50% MT does NOT kill OB; body close past far edge or MT violation invalidates it
          z.hasTapped = true;
          if ((isBull && b.close < z.bottom) || (!isBull && b.close > z.top) || z.mtBreached) {
            z.mitigated = true;
            break;
          }
        } else {
          z.mitigated = true;
          break;
        }
      }
    }
  }

  for (const fz of flippedZones) {
    const isBull = fz.kind.startsWith('BULL');
    for (let k = fz.index + 1; k < visibleCandles.length - 1; k++) {
      const b = visibleCandles[k];
      if (isBull && b.close < fz.mt50) fz.mtBreached = true;
      if (!isBull && b.close > fz.mt50) fz.mtBreached = true;
      if (b.low <= fz.top && b.high >= fz.bottom) {
        fz.hasTapped = true;
        if (fz.mtBreached || (isBull && b.close < fz.bottom) || (!isBull && b.close > fz.top)) {
          fz.mitigated = true;
          break;
        }
      }
    }
    zones.push(fz);
  }

  // BPR (Balanced Price Range, L08-B04): clean-slice overlap of opposing UNBROKEN Bullish & Bearish FVG
  for (const bf of bullFvgs) {
    if (bf.mtBreached) continue;
    for (const sf of bearFvgs) {
      if (sf.mtBreached || Math.abs(bf.index - sf.index) > 22) continue;
      const ovTop = Math.min(bf.top, sf.top);
      const ovBot = Math.max(bf.bottom, sf.bottom);
      if (ovTop > ovBot + 0.15) {
        const mt = Number(((ovTop + ovBot) / 2).toFixed(2));
        let bprInvalid = false;
        const startCheck = Math.max(bf.index, sf.index) + 1;
        for (let k = startCheck; k < visibleCandles.length - 1; k++) {
          const b = visibleCandles[k];
          if (b.close >= ovBot && b.close <= ovTop && b.low < ovBot && b.high > ovTop) {
            bprInvalid = true;
            break;
          }
        }
        if (!bprInvalid) {
          zones.push({
            id: `BPR_${Math.max(bf.time, sf.time)}`,
            kind: 'BPR',
            role: 'ADVANCED',
            time: Math.max(bf.time, sf.time),
            index: Math.max(bf.index, sf.index),
            top: ovTop,
            bottom: ovBot,
            equilibrium: mt,
            mt50: mt,
            mtBreached: false,
            mitigated: false,
          });
        }
      }
    }
  }

  let currentBarTappedZone: SmcZone | null = null;
  for (const z of zones) {
    if (!z.mitigated && !z.mtBreached && lastBar.low <= z.top && lastBar.high >= z.bottom) {
      currentBarTappedZone = z;
      break;
    }
  }

  const allUntapped = zones.filter((z) => !z.mitigated && !z.mtBreached);
  const prioritizedZones: SmcZone[] = [];
  if (searchZoneRange && legOrigin && idmCandidate) {
    const wantBull = bias === 'BULLISH';
    const inSearch = allUntapped.filter(
      (z) =>
        (z.kind === 'BPR' || (wantBull ? z.kind.startsWith('BULL') : z.kind.startsWith('BEAR'))) &&
        z.top >= searchZoneRange.bottom - 1 &&
        z.bottom <= searchZoneRange.top + 1
    );
    if (inSearch.length > 0) {
      const sortUntappedFirst = (a: SmcZone, b: SmcZone) =>
        Number(Boolean(a.hasTapped)) - Number(Boolean(b.hasTapped));
      const byNearIdm = [...inSearch].sort(
        (a, b) =>
          sortUntappedFirst(a, b) ||
          Math.abs(a.equilibrium - idmCandidate!.price) - Math.abs(b.equilibrium - idmCandidate!.price)
      );
      const byNearExtreme = [...inSearch].sort(
        (a, b) =>
          sortUntappedFirst(a, b) ||
          Math.abs(a.equilibrium - legOrigin!.price) - Math.abs(b.equilibrium - legOrigin!.price)
      );
      const decisional = byNearIdm[0];
      if (decisional.role === 'GENERAL') decisional.role = 'DECISIONAL';
      prioritizedZones.push(decisional);

      const extreme = byNearExtreme.find((z) => z.id !== decisional.id);
      if (extreme) {
        if (extreme.role === 'GENERAL') extreme.role = 'EXTREME';
        prioritizedZones.push(extreme);
      }
    }
  }

  // Prioritize currentBarTappedZone & BPR/Breaker/Reclaimed/OF along with standard OBs
  if (currentBarTappedZone && !prioritizedZones.some((p) => p.id === currentBarTappedZone!.id)) {
    prioritizedZones.unshift(currentBarTappedZone);
  }
  for (const z of allUntapped.slice().reverse()) {
    if (prioritizedZones.length >= 8) break;
    if (!prioritizedZones.some((p) => p.id === z.id)) {
      prioritizedZones.push(z);
    }
  }
  const untappedZones = prioritizedZones;
  const lastEvent = markers[markers.length - 1] ?? null;
  const focusZone = currentBarTappedZone ?? untappedZones[0] ?? null;

  // 5B. L06-E02 Fake Trap Leg, L11-L05 Slow Overlapping Inducement & L10-C02/C06 CBDR / Judas Swing Warning
  let fakeTrapLegWarning: string | null = null;
  let slowInducementWarning: string | null = null;
  let judasSwingWarning: string | null = null;
  if (visibleCandles.length >= 6) {
    const recent3 = visibleCandles.slice(-3);
    const hasRecentFvg = zones.some(
      (z) => (z.kind === 'BULL_FVG' || z.kind === 'BEAR_FVG') && z.index >= visibleCandles.length - 5
    );
    const impulseBreak =
      lastEvent &&
      lastEvent.time === lastBar.time &&
      (lastEvent.type.includes('BOS') || lastEvent.type.includes('CHOCH'));
    if (impulseBreak && !hasRecentFvg) {
      fakeTrapLegWarning =
        'L06-E02 Fake Trap Alert: Is push me koi FVG/Displacement nahi bana — pehli leg retail trap ho sakti hai; 2nd True Displacement ka wait karo!';
    }

    // Check 3+ overlapping counter bars (>= 50% overlap between adjacent bars)
    const b1 = recent3[0];
    const b2 = recent3[1];
    const b3 = recent3[2];
    const ov12 = Math.max(0, Math.min(b1.high, b2.high) - Math.max(b1.low, b2.low));
    const ov23 = Math.max(0, Math.min(b2.high, b3.high) - Math.max(b2.low, b3.low));
    const r1 = Math.max(0.05, b1.high - b1.low);
    const r2 = Math.max(0.05, b2.high - b2.low);
    if (ov12 / r1 >= 0.5 && ov23 / r2 >= 0.5 && !hasRecentFvg && !currentBarTappedZone) {
      slowInducementWarning =
        'L11-L05 Slow Overlapping Inducement: Dheeme overlapping candles bina HTF PoI ke sirf retail fuel (trap) bana rahi hain — sweep hone do!';
    }

    if (session === 'LONDON_KILLZONE' || session === 'PRE_NY') {
      if (bias === 'BULLISH' && asiaHighSwept && !asiaLowSwept) {
        judasSwingWarning =
          'L10-C02/C06 Judas Alert: London/Pre-NY ne Asian High pehle hi break kar diya — NY Killzone me setup force mat karo ya inverse reversal dekho!';
      } else if (bias === 'BEARISH' && asiaLowSwept && !asiaHighSwept) {
        judasSwingWarning =
          'L10-C02/C06 Judas Alert: London/Pre-NY ne Asian Low pehle hi break kar diya — Bearish target already deliver ho chuka ho sakta hai!';
      }
    } else if (session === 'NY_KILLZONE' && ((bias === 'BULLISH' && asiaLowSwept) || (bias === 'BEARISH' && asiaHighSwept))) {
      judasSwingWarning =
        'L10-C06 Judas Swing Active: Opposite Asian side sweep ho chuki hai — ab NY expansion move high probability hai!';
    }
  }

  // 6. Speaker Live Decision Playbook ("Kab Kya Dekhna Hai, Kab Kya Karna Hai")
  const hasSweepOrIdm = idmTaken || currentBarSweptLiquidity !== null || asiaHighSwept || asiaLowSwept;
  const zoneAligned =
    (bias === 'BULLISH' && (priceZone === 'DISCOUNT' || openPriceCompliantLong)) ||
    (bias === 'BEARISH' && (priceZone === 'PREMIUM' || openPriceCompliantShort));
  const trapOnTool01 = primeTool.signal.includes('TRAP');
  const hasBodyConfirmation = Boolean(
    lastEvent && (lastEvent.type.includes('BOS') || lastEvent.type.includes('CHOCH'))
  );

  const whatToLookSteps: SpeakerActionStep[] = [
    {
      step: '1. Daily OLHC & Open',
      status: priorDaySignal === 'INSIDE_DAY_CHOP' ? 'WARN' : 'OK',
      detail: `${bias} · Open ${fmt(dayOpenPrice)} (${bias === 'BULLISH' ? (openPriceCompliantLong ? 'BUY <= Open OK' : 'Above Open') : openPriceCompliantShort ? 'SELL >= Open OK' : 'Below Open'})`,
    },
    {
      step: '2. Session & Asia H/L',
      status: inKillzone ? 'OK' : 'WAIT',
      detail: `${sessionDisplayHinglish(session)} · Asia ${asiaLowSwept ? 'Low Swept ✓' : asiaHighSwept ? 'High Swept ✓' : 'Range Intact'}`,
    },
    {
      step: '3. IDM & ERL/IRL Sweep',
      status: hasSweepOrIdm ? 'OK' : 'WAIT',
      detail: idmTaken
        ? `IDM (${fmt(nearestIdmPrice)}) Swept ✓`
        : currentBarSweptLiquidity
          ? `${currentBarSweptLiquidity.replace('_', ' ')} ✓`
          : `Wait IDM ${fmt(nearestIdmPrice)}`,
    },
    {
      step: '4. Fibo 50% & OTE',
      status: zoneAligned ? 'OK' : 'WARN',
      detail: `${priceZone} (Eq ${fmt(equilibrium50)} · OTE 0.705 ${fmt(ote705)})`,
    },
    {
      step: '5. Untapped PoI / BPR / VI',
      status: currentBarTappedZone ? 'OK' : untappedZones.length > 0 ? 'WARN' : 'WAIT',
      detail: currentBarTappedZone
        ? `Tapped ${currentBarTappedZone.kind.replace('_', ' ')} (MT ${fmt(currentBarTappedZone.mt50)})`
        : focusZone
          ? `Wait ${focusZone.kind.replace('_', ' ')} (${fmt(focusZone.bottom)}–${fmt(focusZone.top)})`
          : 'No Untapped PoI yet',
    },
    {
      step: '6. Health & L12 Tool 01',
      status:
        trapOnTool01 || fakeTrapLegWarning || biasHealth.startsWith('BIAS_FLIP')
          ? 'WARN'
          : hasBodyConfirmation
            ? 'OK'
            : 'WAIT',
      detail: trapOnTool01
        ? `${primeTool.signal.replace(/_/g, ' ')} TRAP!`
        : biasHealth.startsWith('BIAS_FLIP')
          ? 'ITH/ITL Broken!'
          : `${primeTool.signal.replace(/_/g, ' ')}`,
    },
  ];

  let verdict: SpeakerActionPlan['verdict'] = 'WAIT';
  let headlineHinglish = '';
  let nextActionHinglish = '';

  if (isCurrentInsideBar) {
    verdict = 'WAIT';
    headlineHinglish = 'WAIT — Inside Bar (Mother Candle ke andar noise hai)';
    nextActionHinglish = `Kya dekho: Mother Candle (${fmt(motherCandle?.low ?? null)}–${fmt(motherCandle?.high ?? null)}) ke bahar candle close hone ka wait karo.`;
  } else if (trapOnTool01) {
    verdict = 'WAIT';
    headlineHinglish = `WAIT — L12 ${primeTool.signal.replace(/_/g, ' ')} Trap Active!`;
    nextActionHinglish = 'Kya karo: Top Price Pressure aur Bottom Candle-Direction Balance diverge kar rahe hain — retail breakout me entry mat lo.';
  } else if (biasHealth === 'BIAS_FLIP_ITL_BROKEN' || biasHealth === 'BIAS_FLIP_ITH_BROKEN') {
    verdict = 'COUNTER_TREND_CAUTION';
    headlineHinglish = 'ALERT — ITH/ITL Break! Bias Flip ho sakta hai';
    nextActionHinglish = 'Kya karo: Agar trade lo to sirf nearest Untapped PoI tak Counter-Trend book karo, full PDH/PDL expect mat karo.';
  } else if (!inKillzone) {
    verdict = 'WAIT';
    headlineHinglish = `WAIT — ${sessionDisplayHinglish(session)} (No Killzone)`;
    nextActionHinglish = 'Kya karo: London (02–05 NY) ya NY/LC Killzone (07–12 NY) shuru hone do; CBDR/Asia sirf liquidity levels banate hain.';
  } else if (!hasSweepOrIdm) {
    verdict = 'WAIT';
    headlineHinglish = `WAIT — IDM (${fmt(nearestIdmPrice)}) ya PDH/PDL Sweep Baaki Hai`;
    nextActionHinglish = 'Kya dekho: Pehle IDM ya Asian High/Low sweep hone do — bina fuel ke trade trap hota hai.';
  } else if (!zoneAligned || (!currentBarTappedZone && !hasBodyConfirmation)) {
    verdict = 'WAIT';
    headlineHinglish = `WATCH — Price abhi ${priceZone} me hai, PoI / OTE (${fmt(ote705)}) tap hone do`;
    nextActionHinglish = `Kya dekho: ${bias === 'BULLISH' ? 'Discount (<50% Eq)' : 'Premium (>50% Eq)'} ke ${focusZone ? focusZone.kind.replace('_', ' ') : 'Untapped PoI'} par sweep + Body-Close CHoCH aane do.`;
  } else {
    verdict = bias === 'BEARISH' ? 'LOOK_FOR_SELL' : 'LOOK_FOR_BUY';
    headlineHinglish = `${bias === 'BEARISH' ? 'SELL READY' : 'BUY READY'} — Killzone + Sweep + ${priceZone} Aligned!`;
    nextActionHinglish = `Kya karo: ${bias === 'BEARISH' ? 'SELL' : 'BUY'} Setup par 6-Point Habit Lock verify karo, SL PoI ke bahar rakho, aur Pro-Trend target ${bias === 'BEARISH' ? fmt(pdl) : fmt(pdh)} rakho (min 1:3 RR).`;
  }

  const speakerActionPlan: SpeakerActionPlan = {
    verdict,
    headlineHinglish,
    nextActionHinglish,
    whatToLookSteps,
  };

  // 7. Dynamic 1-Line Saral Hindi Live Story Banner
  const confTag = confirmedExtreme ? (bias === 'BULLISH' ? 'HH' : 'LL') : null;
  const chochTag = legOrigin ? (bias === 'BULLISH' ? 'HL' : 'LH') : null;

  let liveStoryBannerHinglish = '';
  if (isCurrentInsideBar) {
    liveStoryBannerHinglish = `Step 1: Inside Bar (Mother Candle ${fmt(motherCandle?.low ?? null)}–${fmt(motherCandle?.high ?? null)} ke andar) — Is candle ko skip karo -> Step 2: Bahar close hone par hi naya pullback/IDM banega.`;
  } else if (currentBarSweptLiquidity) {
    liveStoryBannerHinglish = `Step 1: Price ne sirf WICK se ${currentBarSweptLiquidity === 'HIGH_SWEEP' ? 'High' : 'Low'} sweep kiya -> Step 2: Body andar close hui (ye BOS nahi, Liquidity Sweep hai) -> Step 3: Ab opposite CHoCH ya PoI reaction dekho.`;
  } else if (lastEvent && lastEvent.time === lastBar.time && (lastEvent.type === 'BOS_BULL' || lastEvent.type === 'BOS_BEAR')) {
    liveStoryBannerHinglish = `Step 1: IDM ke baad confirm level par Body-Close BOS (${fmt(lastEvent.price)}) hua -> Step 2: Naya ${chochTag} aur Fibo 50% Eq (${fmt(equilibrium50)}) set hua -> Step 3: Ab agle pullback aur IDM ka wait karo.`;
  } else if (lastEvent && lastEvent.time === lastBar.time && (lastEvent.type === 'CHOCH_BULL' || lastEvent.type === 'CHOCH_BEAR')) {
    liveStoryBannerHinglish = `Step 1: CHoCH (${fmt(lastEvent.price)}) Body Close se trend shift hua -> Step 2: Ab OTE 0.705 (${fmt(ote705)}) aur Decisional/Extreme PoI par retest dekho -> Step 3: L12 confluence par entry.`;
  } else if (currentBarTappedZone) {
    liveStoryBannerHinglish = `Step 1: IDM (${fmt(nearestIdmPrice)}) clear ho chuka -> Step 2: Price ab ${currentBarTappedZone.kind.replace('_', ' ')} (${fmt(currentBarTappedZone.bottom)}–${fmt(currentBarTappedZone.top)}, 50% MT ${fmt(currentBarTappedZone.mt50)}) tap kar raha hai -> Step 3: LTF Sweep + CHoCH + Tool 01 check karo.`;
  } else if (idmTaken && confirmedExtreme) {
    liveStoryBannerHinglish = `Step 1: Price ne Valid Pullback IDM (${fmt(nearestIdmPrice)}) le liya -> Step 2: Ab ${confTag} (${fmt(confirmedExtreme.price)}) CONFIRM ho gaya hai -> Step 3: Search Zone (${fmt(searchZoneRange?.bottom ?? equilibrium50)}–${fmt(searchZoneRange?.top ?? equilibrium50)}) ke Untapped PoI aur BOS par nazar rakho.`;
  } else if (nearestIdmPrice !== null) {
    liveStoryBannerHinglish = `Step 1: ${sessionDisplayHinglish(session)} me Valid Pullback IDM (${fmt(nearestIdmPrice)}) mark hua -> Step 2: Abhi price ke IDM lene ka wait hai -> Step 3: IDM sweep ke baad hi ${bias === 'BULLISH' ? 'HH' : 'LL'} confirm hoga.`;
  } else {
    liveStoryBannerHinglish = `Step 1: ${sessionDisplayHinglish(session)} me ${bias} impulse leg ban raha hai (PDH ${fmt(pdh)} / PDL ${fmt(pdl)}) -> Step 2: Pehle valid pullback par IDM banne do -> Step 3: Bina IDM ke ${bias === 'BULLISH' ? 'HH' : 'LL'} confirm nahi hota.`;
  }

  // 8. Speaker-Style Sequential 6-Step Auto-Draw Narration Sequence (Exact Rulebook Order!)
  const autoDrawSteps: SpeakerAutoDrawStep[] = [
    {
      stepNo: 1,
      key: 'KILLZONE_PDH_PDL',
      label: '1. Killzone, Open & PDH/L',
      commentaryHinglish: `Step 1 (Time & Daily OLHC): ${sessionDisplayHinglish(session)} · Day Open ${fmt(dayOpenPrice)} · Asia H/L (${fmt(asiaHigh)}/${fmt(asiaLow)}) · PDH (${fmt(pdh)}) / PDL (${fmt(pdl)}). ${priorDaySignalHinglish}`,
    },
    {
      stepNo: 2,
      key: 'IDM_PULLBACK',
      label: '2. Pullback & IDM',
      commentaryHinglish:
        nearestIdmPrice !== null
          ? `Step 2 (IDM First — Inside Bars Skipped): Valid pullback par IDM (${fmt(nearestIdmPrice)}) mark hua — ${idmTaken ? `IDM sweep ho chuka, isliye ${confTag} (${fmt(confirmedExtreme?.price ?? null)}) confirm ho gaya!` : `pehle IDM lena zaroori hai tabhi ${bias === 'BULLISH' ? 'HH' : 'LL'} confirm hoga.`}`
          : `Step 2 (IDM Wait): Mother Candle (${fmt(motherCandle?.low ?? null)}–${fmt(motherCandle?.high ?? null)}) ke inside bars skip ho rahe hain — pehle valid pullback IDM banne do.`,
    },
    {
      stepNo: 3,
      key: 'SWEEP_BOS_CHOCH',
      label: '3. Wave, ITH/L & BOS',
      commentaryHinglish: currentBarSweptLiquidity
        ? `Step 3 (Sweep vs Body Close): Sirf WICK se liquidity sweep hui — confirmation wick extreme par shift hua! ${biasHealthHinglish}`
        : lastEvent
          ? `Step 3 (Connected Wave): ${connectedSwingPath.map((n) => n.tag).slice(-4).join(' → ')} + "${lastEvent.label}" @ ${fmt(lastEvent.price)}. ${biasHealthHinglish}`
          : `Step 3 (Connected Wave): ${connectedSwingPath.map((n) => n.tag).slice(-4).join(' → ') || bias} path · ${biasHealthHinglish}`,
    },
    {
      stepNo: 4,
      key: 'FIBO_50_OTE',
      label: '4. Fibo 50% & OTE',
      commentaryHinglish: `Step 4 (Active Leg Fibo + E69 OTE): Range ${fmt(dealingRangeLow)}–${fmt(dealingRangeHigh)} · 50% Eq ${fmt(equilibrium50)} · OTE 0.618 (${fmt(ote62)}) / 0.705 (${fmt(ote705)}) / 0.79 (${fmt(ote79)}) — price ${priceZone} me hai.`,
    },
    {
      stepNo: 5,
      key: 'OB_FVG_POI',
      label: '5. PoI, BPR, VI & Breaker',
      commentaryHinglish: currentBarTappedZone
        ? `Step 5 (PoI Tap + 50% MT): Price ne ${currentBarTappedZone.kind.replace('_', ' ')} (${fmt(currentBarTappedZone.bottom)}–${fmt(currentBarTappedZone.top)}, 50% MT ${fmt(currentBarTappedZone.mt50)}) tap kiya hai!`
        : focusZone
          ? `Step 5 (Untapped Institutional PoI): ${focusZone.role ?? 'Untapped'} ${focusZone.kind.replace('_', ' ')} (${fmt(focusZone.bottom)}–${fmt(focusZone.top)}) active hai.${fakeTrapLegWarning ? ` · ${fakeTrapLegWarning}` : ''}`
          : `Step 5 (Untapped PoI): Naye displacement FVG / OB / VI / BPR zone ka wait karo.`,
    },
    {
      stepNo: 6,
      key: 'L12_POSITION',
      label: '6. L12 & Entry/SL/TP',
      commentaryHinglish: `Step 6 (L12 Tool 01 + Verdict): ${primeTool.signal.replace(/_/g, ' ')} (Pressure ${primeTool.canonicalPressure >= 0 ? '+' : ''}${primeTool.canonicalPressure.toFixed(1)}, Balance ${primeTool.candleDirectionBalance}) · Verdict: ${headlineHinglish}`,
    },
  ];

  // 9. Visual 1 -> 2 -> 3 Candle Story Points
  const storyIdx1 = Math.max(
    1,
    Math.min(
      visibleCandles.length - 3,
      focusZone?.index ?? legOrigin?.idx ?? visibleCandles.length - 12
    )
  );
  const storyIdx2 = Math.max(
    storyIdx1 + 1,
    Math.min(
      visibleCandles.length - 2,
      (idmCandidate && idmCandidate.idx < visibleCandles.length - 1 ? idmCandidate.idx : null) ??
        (lastEvent && lastEvent.index < visibleCandles.length - 1 ? lastEvent.index : null) ??
        (motherIdx < visibleCandles.length - 1 ? motherIdx : visibleCandles.length - 2)
    )
  );
  const storyIdx3 = visibleCandles.length - 1;

  const c1 = visibleCandles[storyIdx1];
  const c2 = visibleCandles[storyIdx2];
  const c3 = visibleCandles[storyIdx3];

  const candleStory: CandleStoryPoint[] = [
    {
      step: 1,
      time: c1.time,
      price: bias === 'BULLISH' ? c1.low : c1.high,
      position: bias === 'BULLISH' ? 'belowBar' : 'aboveBar',
      title: focusZone ? `${focusZone.kind.replace('_', ' ')}` : 'Swing Origin',
      detailHinglish: focusZone
        ? `Candle [1] par ${focusZone.kind.replace('_', ' ')} (${fmt(focusZone.bottom)}–${fmt(focusZone.top)}, 50% MT ${fmt(focusZone.mt50)}) bana — yahan institutional orders pending the.`
        : `Candle [1] (${fmt(c1.low)}–${fmt(c1.high)}) ne active swing origin aur dealing range shuru kiya.`,
    },
    {
      step: 2,
      time: c2.time,
      price: c2.high - c2.open >= c2.open - c2.low ? c2.high : c2.low,
      position: c2.close >= c2.open ? 'belowBar' : 'aboveBar',
      title: isCurrentInsideBar
        ? 'Mother Candle Range'
        : nearestIdmPrice !== null
          ? 'IDM Pullback'
          : 'Manipulation / Pullback',
      detailHinglish: isCurrentInsideBar
        ? `Candle [2] Mother Candle (${fmt(c2.low)}–${fmt(c2.high)}) hai — iske andar koi bhi structure count nahi hota.`
        : `Candle [2] (${fmt(c2.low)}–${fmt(c2.high)}) ne ${nearestIdmPrice !== null ? `valid pullback IDM (${fmt(nearestIdmPrice)})` : 'pullback liquidity'} banayi jiske baad ${bias === 'BULLISH' ? 'HH' : 'LL'} confirm hota hai.`,
    },
    {
      step: 3,
      time: c3.time,
      price: c3.close >= c3.open ? c3.high : c3.low,
      position: c3.close >= c3.open ? 'aboveBar' : 'belowBar',
      title: currentBarSweptLiquidity
        ? 'Wick Sweep Trigger'
        : isCurrentInsideBar
          ? 'Inside Bar (WAIT)'
          : currentBarTappedZone
            ? 'Untapped PoI Tap'
            : lastEvent && lastEvent.time === c3.time
              ? `${lastEvent.label} Confirmation`
              : 'Decision Candle',
      detailHinglish: currentBarSweptLiquidity
        ? `Candle [3] (Close ${fmt(c3.close)}) ne sirf WICK se liquidity sweep ki aur body andar close hui — retail breakout trap hua.`
        : isCurrentInsideBar
          ? `Candle [3] (${fmt(c3.low)}–${fmt(c3.high)}) Mother Candle ke andar band hui — strict WAIT rule.`
          : currentBarTappedZone
            ? `Candle [3] (${fmt(c3.close)}) ne exact ${currentBarTappedZone.kind.replace('_', ' ')} tap kiya (${sessionDisplayHinglish(session)}).`
            : `Candle [3] (Close ${fmt(c3.close)}) abhi ${priceZone} zone (${nyParts.label}) me decision point par hai.`,
    },
  ];

  return {
    bias,
    session,
    inKillzone,
    nyTimeLabel: nyParts.label,
    isCurrentInsideBar,
    insideBarCount,
    insideBars: insideBars.slice(-120),
    motherCandle,
    pdh,
    pdl,
    asiaHigh,
    asiaLow,
    asiaHighSwept,
    asiaLowSwept,
    cbdrHigh,
    cbdrLow,
    judasSwingWarning,
    dayOpenPrice,
    openPriceCompliantLong,
    openPriceCompliantShort,
    priorDaySignal,
    priorDaySignalHinglish,
    dealingRangeHigh,
    dealingRangeLow,
    dealingRangeStartTime,
    dealingRangeEndTime,
    equilibrium50,
    ote62,
    ote705,
    ote79,
    priceZone,
    nearestIdmPrice,
    nearestIdmTime,
    idmTakenForCurrentLeg: idmTaken,
    confirmedExtremePrice: confirmedExtreme?.price ?? null,
    confirmedExtremeTime: confirmedExtreme?.time ?? null,
    confirmedExtremeTag: confirmedExtreme ? (bias === 'BULLISH' ? 'HH' : 'LL') : null,
    chochBoundaryPrice: legOrigin?.price ?? null,
    chochBoundaryTime: legOrigin?.time ?? null,
    chochBoundaryTag: legOrigin ? (bias === 'BULLISH' ? 'HL' : 'LH') : null,
    searchZoneRange,
    ithPrice,
    ithTime,
    itlPrice,
    itlTime,
    sthPrice,
    stlPrice,
    bosSweepCount,
    liquidityPools: liquidityPools.slice(-4),
    biasHealth,
    biasHealthHinglish,
    fakeTrapLegWarning,
    slowInducementWarning,
    connectedSwingPath: connectedSwingPath.slice(-48),
    lastEvent,
    markers: markers.slice(-60),
    structuralSegments: (() => {
      const tail = structuralSegments.slice(-60);
      const hasBos = tail.some((s) => s.type === 'BOS_BULL' || s.type === 'BOS_BEAR');
      const hasChoch = tail.some((s) => s.type === 'CHOCH_BULL' || s.type === 'CHOCH_BEAR');
      const extra: StructuralSegment[] = [];
      if (!hasChoch) {
        const recentChoch = [...structuralSegments]
          .reverse()
          .find((s) => s.type === 'CHOCH_BULL' || s.type === 'CHOCH_BEAR');
        if (recentChoch) extra.push(recentChoch);
      }
      if (!hasBos) {
        const recentBos = [...structuralSegments]
          .reverse()
          .find((s) => s.type === 'BOS_BULL' || s.type === 'BOS_BEAR');
        if (recentBos) extra.push(recentBos);
      }
      if (extra.length > 0) {
        return [...extra, ...tail.slice(-(60 - extra.length))];
      }
      return tail;
    })(),
    killzoneBoxes: killzoneBoxes.slice(-10),
    untappedZones,
    allUntappedZones: allUntapped.slice(-150),
    currentBarTappedZone,
    currentBarSweptLiquidity,
    primeTool,
    speakerActionPlan,
    liveStoryBannerHinglish,
    autoDrawSteps,
    candleStory,
  };
}
