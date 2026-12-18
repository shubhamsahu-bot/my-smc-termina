import {
  ALL_TIMEFRAMES,
  type Candle,
  type Timeframe,
  type TimeframeStats,
} from '../types/trading';
import { toIstDateStr, toIstTimeStr } from '../utils/istTime';

export const TF_SECONDS: Record<Timeframe, number> = {
  M1: 60,
  M5: 300,
  M15: 900,
  H1: 3600,
  H4: 14400,
  D1: 86400,
};

export const TF_ORDER_FINE_TO_COARSE: Timeframe[] = ['M1', 'M5', 'M15', 'H1', 'H4', 'D1'];

/** Theoretical complete 24-hour bar counts per timeframe */
export const EXPECTED_BARS_PER_DAY: Record<Timeframe, number> = {
  M1: 1440,
  M5: 288,
  M15: 96,
  H1: 24,
  H4: 6,
  D1: 1,
};

/** Minimum bar count for an IST calendar day to be considered a full day (avoids picking 00:00–05:25 IST UTC-boundary stubs) */
export const MIN_FULL_DAY_BARS: Record<Timeframe, number> = {
  M1: 900,
  M5: 180,
  M15: 60,
  H1: 15,
  H4: 4,
  D1: 1,
};

/**
 * Aggregates lower-timeframe candles into an exact higher-timeframe OHLC series.
 * - Zero dropped candles: every input candle belongs to `Math.floor(time / bucketSec) * bucketSec`.
 * - Handles unsorted input safely.
 * - `open = first.open`, `high = max`, `low = min`, `close = last.close`, `tickVolume = sum`.
 */
export function resampleCandles(base: Candle[], targetTf: Timeframe): Candle[] {
  if (base.length === 0) return [];
  const bucketSec = TF_SECONDS[targetTf];
  if (!bucketSec || bucketSec <= 0) return [];

  // Ensure ascending order without mutating caller array
  let isSorted = true;
  for (let i = 1; i < base.length; i++) {
    if (base[i].time < base[i - 1].time) {
      isSorted = false;
      break;
    }
  }
  const ordered = isSorted ? base : [...base].sort((a, b) => a.time - b.time);

  const out: Candle[] = [];
  let curBucket = -1;
  let cur: Candle | null = null;

  for (let i = 0; i < ordered.length; i++) {
    const c = ordered[i];
    const b = Math.floor(c.time / bucketSec) * bucketSec;
    if (b !== curBucket || !cur) {
      if (cur) out.push(cur);
      curBucket = b;
      cur = {
        time: b,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        tickVolume: c.tickVolume ?? 0,
        spread: c.spread,
      };
    } else {
      if (c.high > cur.high) cur.high = c.high;
      if (c.low < cur.low) cur.low = c.low;
      cur.close = c.close;
      cur.tickVolume = (cur.tickVolume ?? 0) + (c.tickVolume ?? 0);
    }
  }
  if (cur) out.push(cur);

  return out;
}

export interface EffectiveTimeframesResult {
  effectiveByTf: Record<Timeframe, Candle[]>;
  effectiveStats: TimeframeStats[];
  /** Maps any auto-derived timeframe -> the finest source timeframe it was aggregated from */
  derivedFromByTf: Partial<Record<Timeframe, Timeframe>>;
}

/**
 * Fills empty higher timeframes automatically from the finest available lower timeframe CSV
 * (e.g. M1 -> M5, M15, H1, H4, D1; M5 -> M15, H1, H4, D1).
 * Rules:
 * - A directly uploaded real `'mt5'` CSV for a timeframe ALWAYS wins and is never overwritten.
 * - Real `'mt5'` data always beats `'sample'` data (so uploading M1 auto-derives higher TFs from M1 instead of leaving them empty or mixing).
 * - Never fabricates lower timeframes from higher ones (cannot invent M1 from H1).
 */
export function buildEffectiveTimeframes(
  rawByTf: Record<Timeframe, Candle[]>,
  rawStats: TimeframeStats[]
): EffectiveTimeframesResult {
  const statMap = new Map<Timeframe, TimeframeStats>();
  for (const s of rawStats) statMap.set(s.timeframe, s);

  const effectiveByTf: Record<Timeframe, Candle[]> = {
    D1: [],
    H4: [],
    H1: [],
    M15: [],
    M5: [],
    M1: [],
  };
  const derivedFromByTf: Partial<Record<Timeframe, Timeframe>> = {};

  // Find finest real 'mt5' timeframe (and finest 'sample' fallback if zero mt5 data exists)
  const finestMt5 = TF_ORDER_FINE_TO_COARSE.find(
    (tf) => statMap.get(tf)?.source === 'mt5' && (rawByTf[tf]?.length ?? 0) > 0
  );
  const finestSample = TF_ORDER_FINE_TO_COARSE.find(
    (tf) => statMap.get(tf)?.source === 'sample' && (rawByTf[tf]?.length ?? 0) > 0
  );

  for (const tf of ALL_TIMEFRAMES) {
    const raw = rawByTf[tf] ?? [];
    const rawSource = statMap.get(tf)?.source ?? 'empty';

    if (raw.length > 0 && rawSource === 'mt5') {
      effectiveByTf[tf] = raw;
      continue;
    }

    // Try deriving from finest strictly finer real MT5 timeframe
    if (finestMt5 && TF_SECONDS[finestMt5] < TF_SECONDS[tf]) {
      const derived = resampleCandles(rawByTf[finestMt5], tf);
      if (derived.length > 0) {
        effectiveByTf[tf] = derived;
        derivedFromByTf[tf] = finestMt5;
        continue;
      }
    }

    // Keep direct sample data if present (when no finer MT5 CSV exists)
    if (raw.length > 0 && rawSource === 'sample') {
      effectiveByTf[tf] = raw;
      continue;
    }

    // Fallback: derive from finest strictly finer sample timeframe if totally empty
    if (finestSample && TF_SECONDS[finestSample] < TF_SECONDS[tf]) {
      const derived = resampleCandles(rawByTf[finestSample], tf);
      if (derived.length > 0) {
        effectiveByTf[tf] = derived;
        derivedFromByTf[tf] = finestSample;
        continue;
      }
    }

    effectiveByTf[tf] = raw;
  }

  const effectiveStats: TimeframeStats[] = ALL_TIMEFRAMES.map((tf) => {
    const bars = effectiveByTf[tf];
    const derivedFrom = derivedFromByTf[tf];
    const rawSource = statMap.get(tf)?.source ?? 'empty';
    if (bars.length === 0) {
      return { timeframe: tf, count: 0, firstTime: null, lastTime: null, source: 'empty' };
    }
    const source: 'mt5' | 'sample' | 'empty' = derivedFrom
      ? (statMap.get(derivedFrom)?.source ?? 'mt5')
      : rawSource === 'empty'
        ? 'mt5'
        : rawSource;
    return {
      timeframe: tf,
      count: bars.length,
      firstTime: bars[0].time,
      lastTime: bars[bars.length - 1].time,
      source,
    };
  });

  return { effectiveByTf, effectiveStats, derivedFromByTf };
}

export interface SmartIstRange {
  fromDate: string;
  fromTime: string;
  toDate: string;
  toTime: string;
}

/**
 * Counts how many candles fall on each IST calendar date (YYYY-MM-DD), preserving chronological order.
 */
export function groupCandleCountsByIstDate(
  bars: Candle[]
): Array<{ istDate: string; count: number; firstTime: number; lastTime: number }> {
  const map = new Map<string, { istDate: string; count: number; firstTime: number; lastTime: number }>();
  for (let i = 0; i < bars.length; i++) {
    const t = bars[i].time;
    const d = toIstDateStr(t);
    const existing = map.get(d);
    if (!existing) {
      map.set(d, { istDate: d, count: 1, firstTime: t, lastTime: t });
    } else {
      existing.count += 1;
      existing.lastTime = t;
    }
  }
  return Array.from(map.values());
}

/**
 * Chooses the cleanest default IST date/time range for a timeframe:
 * - If the entire CSV spans <= 36 hours (e.g. a single UTC day 05:30 IST -> next day 05:25 IST),
 *   returns the ENTIRE CSV so zero candles are split across the IST midnight boundary.
 * - For intraday TFs (M1, M5, M15) with multi-day data, picks the LATEST FULL IST calendar day
 *   (avoiding the 00:00–05:25 IST partial stub caused by 23:55 UTC CSV endings!).
 * - For H1/H4/D1, shows a comfortable recent multi-day window (all bars up to 7d/30d/all) so structure is immediately clear.
 */
export function computeSmartDefaultRange(tf: Timeframe, bars: Candle[]): SmartIstRange {
  if (bars.length === 0) {
    return { fromDate: '', fromTime: '00:00', toDate: '', toTime: '23:59' };
  }

  const first = bars[0].time;
  const last = bars[bars.length - 1].time;
  const spanSec = last - first;

  // Single-session or <= 36-hour upload: load 100% of bars verbatim (never chop across IST midnight!)
  if (spanSec <= 36 * 3600) {
    return {
      fromDate: toIstDateStr(first),
      fromTime: toIstTimeStr(first),
      toDate: toIstDateStr(last),
      toTime: toIstTimeStr(last),
    };
  }

  if (tf === 'D1' || tf === 'H4') {
    const windowSec = tf === 'D1' ? 180 * 86400 : 30 * 86400;
    const startSec = Math.max(first, last - windowSec);
    return {
      fromDate: toIstDateStr(startSec),
      fromTime: '00:00',
      toDate: toIstDateStr(last),
      toTime: '23:59',
    };
  }

  if (tf === 'H1') {
    const startSec = Math.max(first, last - 7 * 86400);
    return {
      fromDate: toIstDateStr(startSec),
      fromTime: '00:00',
      toDate: toIstDateStr(last),
      toTime: '23:59',
    };
  }

  // M1 / M5 / M15: select the latest FULL IST calendar day (skip trailing partial 00:00–05:25 IST stub)
  const minFull = MIN_FULL_DAY_BARS[tf];
  const days = groupCandleCountsByIstDate(bars);
  let chosen = days[days.length - 1];
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count >= minFull) {
      chosen = days[i];
      break;
    }
  }
  // If no single IST day meets minFull (e.g. partial 10-hour CSV days), pick the fullest recent day
  if (chosen.count < minFull && days.length > 1) {
    let best = days[days.length - 1];
    for (let i = days.length - 2; i >= Math.max(0, days.length - 5); i--) {
      if (days[i].count > best.count) best = days[i];
    }
    chosen = best;
  }

  return {
    fromDate: chosen.istDate,
    fromTime: '00:00',
    toDate: chosen.istDate,
    toTime: '23:59',
  };
}
