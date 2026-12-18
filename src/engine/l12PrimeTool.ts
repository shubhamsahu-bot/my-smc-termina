import type { Candle } from '../types/trading';

export interface PrimeToolPoint {
  time: number;
  candlePressureDelta: number;
  cumulativePricePressure: number;
  directionVote: 1 | -1 | 0;
  cumulativeDirectionBalance: number;
}

export type PrimeSignalType =
  | 'BUYER_TRAP_5A'
  | 'SELL_TRAP_5B'
  | 'BULLISH_CONFLUENCE'
  | 'BEARISH_CONFLUENCE'
  | 'NEUTRAL';

export interface PrimeToolAnalysis {
  points: PrimeToolPoint[];
  canonicalPressure: number;
  candleDirectionBalance: number;
  upPressure: number;
  downPressure: number;
  upDownRatio: number;
  canonicalCandles: number;
  signal: PrimeSignalType;
  patternCode?: '1' | '2' | '3' | '4' | '5A' | '5B';
  signalSummary: string;
}

/**
 * Lecture 12 — GUARDEER PRIME · MODULE-1 · Tool 01 (E71 Verified Native OHLC Spec)
 *
 * Explicitly runs natively on standard MT5 OHLC candles (no fabricated CME bid/ask volume):
 * 1) Top Panel: Cumulative Candle / Price Pressure
 *    "OHLC structural pressure: body, close location, wick rejection and range activity · no trade-side volume"
 * 2) Bottom Panel: Cumulative Candle-Direction Balance (whiteboard: Cumulative Sub-Bar Direction Balance)
 *    "One canonical target candle = one direction vote" (+1 bull / -1 bear)
 */
export function computeL12PrimeTool(visibleCandles: Candle[]): PrimeToolAnalysis {
  if (visibleCandles.length === 0) {
    return {
      points: [],
      canonicalPressure: 0,
      candleDirectionBalance: 0,
      upPressure: 0,
      downPressure: 0,
      upDownRatio: 1,
      canonicalCandles: 0,
      signal: 'NEUTRAL',
      signalSummary: 'No visible candles loaded.',
    };
  }

  // Rolling 20-bar average range for scale-free range activity weighting
  const ranges = visibleCandles.map((c) => Math.max(0.01, c.high - c.low));

  const points: PrimeToolPoint[] = [];
  let cumPressure = 0;
  let cumDir = 0;
  let upPressure = 0;
  let downPressure = 0;

  for (let i = 0; i < visibleCandles.length; i++) {
    const c = visibleCandles[i];
    const range = ranges[i];

    // Local average range (strictly past/current bars — zero lookahead)
    const winStart = Math.max(0, i - 19);
    let sumRange = 0;
    for (let k = winStart; k <= i; k++) sumRange += ranges[k];
    const avgRange = Math.max(0.01, sumRange / (i - winStart + 1));

    // 1. Body component: signed body / range (-1..+1)
    const body = c.close - c.open;
    const bodyRatio = body / range;

    // 2. Close Location Value (CLV): ((close - low) - (high - close)) / range (-1..+1)
    const clv = (2 * c.close - c.high - c.low) / range;

    // 3. Wick rejection component: lower wick rejects downside (+), upper wick rejects upside (-)
    const upperWick = c.high - Math.max(c.open, c.close);
    const lowerWick = Math.min(c.open, c.close) - c.low;
    const wickBalance = (lowerWick - upperWick) / range;

    // 4. Range activity multiplier (capped to avoid outlier spikes)
    const rangeActivity = Math.min(2.5, Math.max(0.35, range / avgRange));

    // Composite OHLC structural pressure per canonical candle (scaled to match Tool 01 visual magnitude)
    const rawScore = (bodyRatio * 0.5 + clv * 0.3 + wickBalance * 0.2) * rangeActivity * 42;
    const delta = Number(rawScore.toFixed(2));

    cumPressure = Number((cumPressure + delta).toFixed(2));
    if (delta >= 0) upPressure += delta;
    else downPressure += Math.abs(delta);

    const vote: 1 | -1 | 0 = c.close > c.open ? 1 : c.close < c.open ? -1 : 0;
    cumDir += vote;

    points.push({
      time: c.time,
      candlePressureDelta: delta,
      cumulativePricePressure: cumPressure,
      directionVote: vote,
      cumulativeDirectionBalance: cumDir,
    });
  }

  // Detect L12-T02..T06 Patterns 1, 2, 3, 4, and 5A/5B on recent bars (zero lookahead)
  let signal: PrimeSignalType = 'NEUTRAL';
  let patternCode: PrimeToolAnalysis['patternCode'];
  let signalSummary = 'Price Pressure aur Candle-Direction Balance abhi neutral range me hain — WAIT karein.';

  if (points.length >= 16) {
    const last = points[points.length - 1];
    const recent = points.slice(-18, -4);
    const recentMaxP = Math.max(...recent.map((p) => p.cumulativePricePressure));
    const recentMinP = Math.min(...recent.map((p) => p.cumulativePricePressure));
    const recentMaxD = Math.max(...recent.map((p) => p.cumulativeDirectionBalance));
    const recentMinD = Math.min(...recent.map((p) => p.cumulativeDirectionBalance));

    const prev4 = points[points.length - 5];
    const prev8 = points[points.length - 9] ?? prev4;
    const pressureRising = last.cumulativePricePressure > prev4.cumulativePricePressure;
    const dirRising = last.cumulativeDirectionBalance > prev4.cumulativeDirectionBalance;
    const spanP = Math.max(1, recentMaxP - recentMinP);
    const spanD = Math.max(1, recentMaxD - recentMinD);

    // Recent leg step ratios for Patterns 1–4
    const leg1P = prev4.cumulativePricePressure - prev8.cumulativePricePressure;
    const leg2P = last.cumulativePricePressure - prev4.cumulativePricePressure;
    const leg1D = prev4.cumulativeDirectionBalance - prev8.cumulativeDirectionBalance;
    const leg2D = last.cumulativeDirectionBalance - prev4.cumulativeDirectionBalance;

    // Pattern 5A (L12-T06): Top breaks prior peak while Bottom holds strict lower high -> BUYER TRAP!
    if (last.cumulativePricePressure > recentMaxP && last.cumulativeDirectionBalance < recentMaxD) {
      signal = 'BUYER_TRAP_5A';
      patternCode = '5A';
      signalSummary =
        'Pattern 5A Buyer Trap! Top Price Pressure ne previous high break kiya, par Bottom Direction Balance ne strict Lower High hold kiya — DO NOT BUY!';
    }
    // Pattern 5B (Mirror): Top breaks prior low while Bottom holds strict higher low -> SELL TRAP!
    else if (last.cumulativePricePressure < recentMinP && last.cumulativeDirectionBalance > recentMinD) {
      signal = 'SELL_TRAP_5B';
      patternCode = '5B';
      signalSummary =
        'Pattern 5B Sell Trap! Top Price Pressure ne previous low break kiya, par Bottom Direction Balance ne strict Higher Low hold kiya — DO NOT SELL!';
    }
    // Pattern 1 (L12-T02): Top attacks prior high & FAILS (<= recentMaxP - 5% span) while Bottom breaks out upward
    else if (
      pressureRising &&
      dirRising &&
      last.cumulativeDirectionBalance > recentMaxD &&
      last.cumulativePricePressure < recentMaxP - spanP * 0.05
    ) {
      signal = 'BUYER_TRAP_5A';
      patternCode = '1';
      signalSummary =
        'L12 Pattern 1 Bearish Reversal Trap: Direction Balance ne high break kiya par Top Price Pressure fail hua — buying power exhausted hai!';
    } else if (
      !pressureRising &&
      !dirRising &&
      last.cumulativeDirectionBalance < recentMinD &&
      last.cumulativePricePressure > recentMinP + spanP * 0.05
    ) {
      signal = 'SELL_TRAP_5B';
      patternCode = '1';
      signalSummary =
        'L12 Pattern 1 Bullish Reversal Trap: Direction Balance ne low break kiya par Top Price Pressure fail hua — selling power exhausted hai!';
    }
    // Pattern 3 (L12-T04): Shrinking-attack near Equal High/Low on Top vs sharp opposite pullback on Bottom
    else if (
      Math.abs(last.cumulativePricePressure - recentMaxP) <= spanP * 0.08 &&
      leg2P >= 0 &&
      leg2D <= -Math.max(2, spanD * 0.25)
    ) {
      signal = 'BUYER_TRAP_5A';
      patternCode = '3';
      signalSummary =
        'L12 Pattern 3 Shrinking Buyers / Trap: Top Equal High ke paas ruk raha hai jabki Bottom tezi se weak ho raha hai — resistance rejection warning!';
    } else if (
      Math.abs(last.cumulativePricePressure - recentMinP) <= spanP * 0.08 &&
      leg2P <= 0 &&
      leg2D >= Math.max(2, spanD * 0.25)
    ) {
      signal = 'SELL_TRAP_5B';
      patternCode = '3';
      signalSummary =
        'L12 Pattern 3 Shrinking Sellers / Trap: Top Equal Low ke paas ruk raha hai jabki Bottom buyers dikha raha hai — support bounce warning!';
    }
    // Pattern 2 / 4 (L12-T03/T05): Asymmetric leg strength divergence -> strong trend continuation vs exhaustion
    else if (pressureRising && dirRising && last.candlePressureDelta > 8) {
      const strongContinuation = leg2P > Math.abs(leg1P) * 0.7 && leg2D > 0;
      signal = 'BULLISH_CONFLUENCE';
      patternCode = strongContinuation ? '4' : '2';
      signalSummary =
        'Dual Panel Bullish Alignment (L12 Confirmed): Top Price Pressure aur Bottom Candle-Direction Balance dono saath-saath HH/HL bana rahe hain.';
    } else if (!pressureRising && !dirRising && last.candlePressureDelta < -8) {
      const strongContinuation = Math.abs(leg2P) > Math.abs(leg1P) * 0.7 && leg2D < 0;
      signal = 'BEARISH_CONFLUENCE';
      patternCode = strongContinuation ? '4' : '2';
      signalSummary =
        'Dual Panel Bearish Alignment (L12 Confirmed): Top Price Pressure aur Bottom Candle-Direction Balance dono saath-saath LH/LL bana rahe hain.';
    }
  }

  const ratio = downPressure > 0 ? Number((upPressure / downPressure).toFixed(2)) : upPressure > 0 ? 9.99 : 1.0;

  return {
    points,
    canonicalPressure: cumPressure,
    candleDirectionBalance: cumDir,
    upPressure: Number(upPressure.toFixed(1)),
    downPressure: Number(downPressure.toFixed(1)),
    upDownRatio: ratio,
    canonicalCandles: visibleCandles.length,
    signal,
    patternCode,
    signalSummary,
  };
}
