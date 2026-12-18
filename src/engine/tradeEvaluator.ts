import type { Candle, SimulatedTrade } from '../types/trading';

export interface TradeBarEvalOutcome {
  updatedTrades: SimulatedTrade[];
  newlyClosed: SimulatedTrade[];
  newlyTriggeredPending: SimulatedTrade[];
  milestoneAlerts: string[];
  ambiguousTrades: SimulatedTrade[];
  totalDeltaDollars: number;
  totalDeltaR: number;
}

/**
 * Evaluates all PENDING and OPEN trades against the newly revealed OHLC bar.
 * - Activates PENDING LIMIT orders when bar [low, high] touches entryPrice.
 * - Trails SL behind favorable bar extremes when trailingSlActive is enabled.
 * - Strictly flags "Ambiguous OHLC Candle" when a single bar touches both SL and any TP (conservative SL-first Prop-Firm rule).
 * - Uses exact custom TP1 / TP2 / TP3 R-multiples rather than hardcoded constants.
 */
export function evaluateTradesOnBar(
  trades: SimulatedTrade[],
  bar: Candle
): TradeBarEvalOutcome {
  const updatedTrades: SimulatedTrade[] = [];
  const newlyClosed: SimulatedTrade[] = [];
  const newlyTriggeredPending: SimulatedTrade[] = [];
  const milestoneAlerts: string[] = [];
  const ambiguousTrades: SimulatedTrade[] = [];
  let totalDeltaDollars = 0;
  let totalDeltaR = 0;

  for (const orig of trades) {
    if (orig.status === 'CLOSED') {
      updatedTrades.push(orig);
      continue;
    }

    const tr: SimulatedTrade = { ...orig };
    const riskDist = Math.max(0.01, Math.abs(tr.entryPrice - tr.initialStopLoss));

    // 1. Activate PENDING LIMIT order if bar touched entry price
    if (tr.status === 'PENDING') {
      if (bar.low <= tr.entryPrice && bar.high >= tr.entryPrice) {
        tr.status = 'OPEN';
        newlyTriggeredPending.push(tr);
        milestoneAlerts.push(
          `${tr.direction === 'LONG' ? 'BUY' : 'SELL'} Limit fill ho gaya @ ${tr.entryPrice.toFixed(2)}.`
        );
      } else {
        updatedTrades.push(tr);
        continue;
      }
    }

    // 2. Trailing SL update if active (trails behind favorable bar extremes by 1R)
    if (tr.trailingSlActive && tr.status === 'OPEN') {
      if (tr.direction === 'LONG') {
        const candSl = Number((bar.high - riskDist).toFixed(2));
        if (candSl > tr.stopLoss) {
          tr.stopLoss = candSl;
          if (candSl >= tr.entryPrice) tr.breakevenActive = true;
        }
      } else {
        const candSl = Number((bar.low + riskDist).toFixed(2));
        if (candSl < tr.stopLoss) {
          tr.stopLoss = candSl;
          if (candSl <= tr.entryPrice) tr.breakevenActive = true;
        }
      }
    }

    // 3. Check exact OHLC touches on SL, TP1, TP2, TP3
    const touchedSl =
      tr.direction === 'LONG' ? bar.low <= tr.stopLoss : bar.high >= tr.stopLoss;
    const touchedTp1 =
      !tr.tp1Hit && (tr.direction === 'LONG' ? bar.high >= tr.tp1 : bar.low <= tr.tp1);
    const touchedTp2 =
      !tr.tp2Hit && (tr.direction === 'LONG' ? bar.high >= tr.tp2 : bar.low <= tr.tp2);
    const touchedTp3 =
      !tr.tp3Hit && (tr.direction === 'LONG' ? bar.high >= tr.tp3 : bar.low <= tr.tp3);

    // 4. Ambiguous OHLC Candle check: single bar spans both SL and any unhit TP target
    if (touchedSl && (touchedTp1 || touchedTp2 || touchedTp3)) {
      tr.ambiguousCandleFlag = true;
      tr.ambiguousCandleTime = bar.time;
      ambiguousTrades.push(tr);
      milestoneAlerts.push(
        `Ambiguous OHLC Candle Flag: Ek hi candle ne SL (${tr.stopLoss.toFixed(2)}) aur TP dono touch kiye — conservative rule se SL Hit mana gaya.`
      );
    }

    // 5. Conservative Prop-Firm Rule: evaluate SL first when touched
    if (touchedSl) {
      const slR =
        ((tr.direction === 'LONG' ? tr.stopLoss - tr.entryPrice : tr.entryPrice - tr.stopLoss) /
          riskDist) *
        tr.remainingFraction;
      const pnl = Number((slR * tr.riskDollars).toFixed(2));
      tr.realizedR = Number((tr.realizedR + slR).toFixed(2));
      tr.realizedPnlDollars = Number((tr.realizedPnlDollars + pnl).toFixed(2));
      tr.remainingFraction = 0;
      tr.status = 'CLOSED';
      tr.closedAtIso = new Date().toISOString();
      tr.exitReason = tr.ambiguousCandleFlag
        ? 'SL Hit (Ambiguous OHLC Candle — SL aur TP dono touch hue)'
        : tr.breakevenActive
          ? tr.stopLoss === tr.entryPrice
            ? 'BE Stop Hit (No Loss Exit)'
            : 'Trailing SL Hit (Profit Locked)'
          : 'SL Hit';

      totalDeltaDollars += pnl;
      totalDeltaR += slR;
      newlyClosed.push(tr);
      updatedTrades.push(tr);
      continue;
    }

    // 6. Auto-record TP3 full exit using exact TP3 R-multiple
    if (touchedTp3) {
      const tp3RFull =
        (tr.direction === 'LONG' ? tr.tp3 - tr.entryPrice : tr.entryPrice - tr.tp3) / riskDist;
      const rGain = Math.max(0.1, tp3RFull) * tr.remainingFraction;
      const pnl = Number((rGain * tr.riskDollars).toFixed(2));
      tr.tp1Hit = true;
      tr.tp2Hit = true;
      tr.tp3Hit = true;
      tr.realizedR = Number((tr.realizedR + rGain).toFixed(2));
      tr.realizedPnlDollars = Number((tr.realizedPnlDollars + pnl).toFixed(2));
      tr.remainingFraction = 0;
      tr.status = 'CLOSED';
      tr.closedAtIso = new Date().toISOString();
      tr.exitReason = `TP3 (+${tp3RFull.toFixed(1)}R) Full Target Hit`;

      milestoneAlerts.push(
        `TP3 Full Target Hit! Total +${tr.realizedR.toFixed(2)}R (+$${tr.realizedPnlDollars.toFixed(0)}) book hua.`
      );
      totalDeltaDollars += pnl;
      totalDeltaR += rGain;
      newlyClosed.push(tr);
      updatedTrades.push(tr);
      continue;
    }

    // 7. Mark TP1 / TP2 milestones with Saral Hinglish trade-management alerts
    if (touchedTp1) {
      tr.tp1Hit = true;
      milestoneAlerts.push(
        `TP1 (${tr.tp1.toFixed(2)}) touch hua! Ab Partial 50% book karo aur SL → BE par shift karo.`
      );
    }
    if (touchedTp2) {
      tr.tp2Hit = true;
      milestoneAlerts.push(
        `TP2 (${tr.tp2.toFixed(2)}) touch hua! Partial book karo ya Trailing SL ON karke TP3 runner hold karo.`
      );
    }

    updatedTrades.push(tr);
  }

  return {
    updatedTrades,
    newlyClosed,
    newlyTriggeredPending,
    milestoneAlerts,
    ambiguousTrades,
    totalDeltaDollars,
    totalDeltaR,
  };
}
