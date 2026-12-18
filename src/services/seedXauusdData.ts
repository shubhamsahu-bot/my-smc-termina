import type { Candle, Timeframe } from '../types/trading';

/**
 * Deterministic PRNG so sample XAUUSD datasets remain reproducible offline
 * until the user imports their real IC Markets MT5 CSV files.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates realistic multi-timeframe XAUUSD price action with authentic:
 * - Asia consolidation ranges (00:00-06:00 UTC)
 * - London Killzone liquidity sweeps & displacement (07:00-10:00 UTC)
 * - New York Killzone PDH/PDL sweeps, IDM traps, OB/FVG retests (12:00-16:00 UTC)
 * - Inside Bars (Mother Candles), BOS/CHoCH, and L12 Tool 01 divergence waves.
 */
export function generateSampleXauusdDataset(): Record<Timeframe, Candle[]> {
  const rand = mulberry32(20261215);

  // Build ~44 weekday trading days of M5 base candles (~12,672 bars) and aggregate cleanly up to M15/H1/H4/D1
  // plus high-resolution M1 slice for recent 4 days (~5,760 bars) so all 6 TFs give 3,000+ distinct setups.
  const endDateUtc = Date.UTC(2026, 11, 14, 23, 55, 0) / 1000; // Yesterday (2026-12-14)
  const tradingDays = 62;
  const m5Candles: Candle[] = [];

  let price = 4285.5;
  let macroTrend = 1; // flips every few days to create clear HTF BOS/CHoCH & OBs

  const startDayTs = endDateUtc - tradingDays * 86400;

  for (let d = 0; d < tradingDays; d++) {
    const dayStart = Math.floor((startDayTs + d * 86400) / 86400) * 86400;
    const dow = new Date(dayStart * 1000).getUTCDay();
    if (dow === 0 || dow === 6) continue; // Skip weekends like real XAUUSD

    if (d % 4 === 0) {
      if (price < 4140) macroTrend = 1;
      else if (price > 4560) macroTrend = -1;
      else macroTrend = rand() > 0.45 ? 1 : -1;
    }

    // Daily narrative: OLHC (bullish) or OHLC (bearish) per Lecture 09
    const dailyBias = rand() > 0.28 ? macroTrend : -macroTrend;

    for (let bar = 0; bar < 288; bar++) {
      const ts = dayStart + bar * 300; // 5-minute bars
      const hourUtc = Math.floor((bar * 5) / 60);

      let drift = 0;
      let vol = 0.95;

      if (hourUtc < 6) {
        // Asia Range: oscillating liquidity engineering (~1.5-4 pt waves)
        vol = 0.85;
        drift = Math.sin(bar * 0.42) * 0.42;
      } else if (hourUtc === 7) {
        // London Open Manipulation (Judas Sweep opposite to daily bias)
        vol = 1.7;
        drift = -dailyBias * 0.95;
      } else if (hourUtc >= 8 && hourUtc <= 10) {
        // London Killzone Expansion / Displacement creating OB + FVG + BOS
        vol = 2.05;
        drift = dailyBias * (bar % 14 >= 10 ? -0.65 : 1.15);
      } else if (hourUtc === 11) {
        // Pre-NY Pullback / Inducement (IDM)
        vol = 1.2;
        drift = -dailyBias * 0.72;
      } else if (hourUtc === 12 || hourUtc === 13) {
        // NY Open Sweep & Retest of London PoI -> Expansion
        vol = 2.25;
        drift = bar % 12 < 4 ? -dailyBias * 0.95 : dailyBias * 1.35;
      } else if (hourUtc >= 14 && hourUtc <= 16) {
        // NY Continuation toward PDH/PDL with intraday pullbacks
        vol = 1.8;
        drift = dailyBias * (bar % 16 >= 12 ? -0.7 : 0.95);
      } else {
        // Late NY / Pre-Asian Consolidation
        vol = 0.82;
        drift = Math.cos(bar * 0.35) * 0.32 + (rand() - 0.5) * 0.35;
      }

      // Inject deliberate Mother Candle + Inside Bar clusters ~9% of bars for L03 drills
      // Guard: avoid trapping long sequences inside ultra-wide NY wicks
      const prev = m5Candles[m5Candles.length - 1];
      const open = prev ? prev.close : price;

      let high: number;
      let low: number;
      let close: number;

      if (prev && rand() < 0.085 && prev.high - prev.low > 1.4 && prev.high - prev.low < 7.5) {
        // Strictly inside mother candle
        const mid = (prev.high + prev.low) / 2;
        const span = (prev.high - prev.low) * 0.34;
        close = Number((mid + (rand() - 0.5) * span).toFixed(2));
        high = Number(Math.min(prev.high - 0.05, Math.max(open, close) + span * 0.35).toFixed(2));
        low = Number(Math.max(prev.low + 0.05, Math.min(open, close) - span * 0.35).toFixed(2));
        const fixedOpen = Number(Math.min(high, Math.max(low, open)).toFixed(2));
        const fixedClose = Number(Math.min(high, Math.max(low, close)).toFixed(2));
        m5Candles.push({
          time: ts,
          open: fixedOpen,
          high,
          low,
          close: fixedClose,
          tickVolume: Math.round(120 + rand() * 180),
        });
        price = fixedClose;
        continue;
      }

      const noise = (rand() - 0.5) * vol * 2.15;
      // Gentle mean guidance only at extreme bounds (no harsh jump clamping)
      const gentleReversion = price < 4100 ? 0.65 : price > 4600 ? -0.65 : 0;
      close = Number((open + drift + noise + gentleReversion).toFixed(2));
      const upperWick = Math.abs((rand() * 0.85 + 0.15) * vol);
      const lowerWick = Math.abs((rand() * 0.85 + 0.15) * vol);
      high = Number(Math.max(open, close, Math.max(open, close) + upperWick).toFixed(2));
      low = Number(Math.min(open, close, Math.min(open, close) - lowerWick).toFixed(2));

      m5Candles.push({
        time: ts,
        open,
        high,
        low,
        close,
        tickVolume: Math.round(250 + vol * 320 + rand() * 240),
      });
      price = close;
    }
  }

  function aggregate(base: Candle[], bucketSec: number): Candle[] {
    const map = new Map<number, Candle>();
    for (const c of base) {
      const bucket = Math.floor(c.time / bucketSec) * bucketSec;
      const cur = map.get(bucket);
      if (!cur) {
        map.set(bucket, { ...c, time: bucket });
      } else {
        cur.high = Math.max(cur.high, c.high);
        cur.low = Math.min(cur.low, c.low);
        cur.close = c.close;
        cur.tickVolume = (cur.tickVolume ?? 0) + (c.tickVolume ?? 0);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.time - b.time);
  }

  // Synthesize M1 candles for the most recent 4 trading days from M5 bars (5,760 M1 bars)
  const recentM5 = m5Candles.slice(-1152);
  const m1Candles: Candle[] = [];
  for (const b of recentM5) {
    let curO = b.open;
    for (let k = 0; k < 5; k++) {
      const t = b.time + k * 60;
      const frac = (k + 1) / 5;
      const target = b.open + (b.close - b.open) * frac;
      const c = k === 4 ? b.close : Number((target + (rand() - 0.5) * 0.45).toFixed(2));
      const h = Number(
        Math.min(b.high, Math.max(curO, c) + rand() * Math.max(0.15, (b.high - b.low) * 0.25)).toFixed(2)
      );
      const l = Number(
        Math.max(b.low, Math.min(curO, c) - rand() * Math.max(0.15, (b.high - b.low) * 0.25)).toFixed(2)
      );
      m1Candles.push({
        time: t,
        open: Number(curO.toFixed(2)),
        high: k === 2 ? Math.max(h, b.high) : h,
        low: k === 1 ? Math.min(l, b.low) : l,
        close: c,
        tickVolume: Math.round((b.tickVolume ?? 300) / 5),
      });
      curO = c;
    }
  }

  return {
    D1: aggregate(m5Candles, 86400),
    H4: aggregate(m5Candles, 14400),
    H1: aggregate(m5Candles, 3600),
    M15: aggregate(m5Candles, 900),
    M5: m5Candles,
    M1: m1Candles,
  };
}
