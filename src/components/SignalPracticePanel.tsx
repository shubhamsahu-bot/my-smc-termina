import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Lock,
  Play,
  ShieldCheck,
  Shuffle,
  Unlock,
} from 'lucide-react';
import type { Candle, ChartDrawing, DrawingToolType, Timeframe } from '../types/trading';
import type { SmcAnalysisResult } from '../engine/smcDetector';

export type SignalCall = 'BUY' | 'SELL' | 'WAIT';

export interface SignalGroundTruth {
  expectedSignal: SignalCall;
  headlineHinglish: string;
  reasonsHinglish: string[];
  trapReasonsHinglish: string[];
  directionBiasLabel: string;
}

export function evaluateSpeakerSignalTruth(
  smc: SmcAnalysisResult,
  htfBias: { d1Bias: string; h1Bias: string }
): SignalGroundTruth {
  const traps: string[] = [];
  const reasons: string[] = [];

  if (!smc.inKillzone) {
    traps.push(`Abhi Off-Session (${smc.nyTimeLabel}) hai — Speaker rule: Killzone ke bahar entry nahi lete.`);
  }
  if (smc.isCurrentInsideBar) {
    traps.push('Current candle Inside Bar hai — Mother Candle ke breakout close ka wait karo.');
  }
  if (smc.priorDaySignal === 'INSIDE_DAY_CHOP') {
    traps.push('Prior-Day Inside Day Chop — na PDH sweep hua na PDL sweep.');
  }
  if (smc.slowInducementWarning) {
    traps.push(`Slow Inducement Trap: ${smc.slowInducementWarning}`);
  }
  if (!smc.idmTakenForCurrentLeg && smc.nearestIdmPrice !== null) {
    traps.push(`IDM (${smc.nearestIdmPrice.toFixed(2)}) abhi sweep nahi hua — pehle IDM sweep zaroori hai.`);
  }

  const verdict = smc.speakerActionPlan.verdict;
  const wantBuy = verdict === 'LOOK_FOR_BUY' || (smc.bias === 'BULLISH' && smc.priceZone === 'DISCOUNT');
  const wantSell = verdict === 'LOOK_FOR_SELL' || (smc.bias === 'BEARISH' && smc.priceZone === 'PREMIUM');

  if (wantBuy && smc.primeTool.signal === 'BUYER_TRAP_5A') {
    traps.push('L12 Prime Tool Alert (5A Buyer Trap): Price upar ja raha hai par OHLC delta sellers ke favor me hai!');
  }
  if (wantSell && smc.primeTool.signal === 'SELL_TRAP_5B') {
    traps.push('L12 Prime Tool Alert (5B Seller Trap): Price niche ja raha hai par OHLC delta buyers ke favor me hai!');
  }

  if (wantBuy && !smc.openPriceCompliantLong && smc.priorDaySignal !== 'PDL_SWEEP_BULL') {
    traps.push('Day Open Rule: Bullish OLHC me entry Day Open ke niche/paas Discount me best hoti hai.');
  }
  if (wantSell && !smc.openPriceCompliantShort && smc.priorDaySignal !== 'PDH_SWEEP_BEAR') {
    traps.push('Day Open Rule: Bearish OHLC me entry Day Open ke upar/paas Premium me best hoti hai.');
  }

  if (wantBuy && traps.length === 0) {
    reasons.push(`Structure ${smc.bias} + Price ${smc.priceZone} zone (<= 0.50 Eq ${smc.equilibrium50.toFixed(2)}) me hai.`);
    if (smc.currentBarTappedZone) {
      reasons.push(`Untapped ${smc.currentBarTappedZone.kind.replace(/_/g, ' ')} tap ho raha hai (50% MT intact).`);
    }
    if (htfBias.d1Bias === 'BULLISH' || htfBias.h1Bias === 'BULLISH') {
      reasons.push(`HTF Alignment OK (D1: ${htfBias.d1Bias}, H1: ${htfBias.h1Bias}).`);
    }
    return {
      expectedSignal: 'BUY',
      headlineHinglish: 'Valid BUY Signal — Discount Untapped PoI + Killzone Alignment!',
      reasonsHinglish: reasons,
      trapReasonsHinglish: [],
      directionBiasLabel: 'BULLISH BUY SETUP',
    };
  }

  if (wantSell && traps.length === 0) {
    reasons.push(`Structure ${smc.bias} + Price ${smc.priceZone} zone (>= 0.50 Eq ${smc.equilibrium50.toFixed(2)}) me hai.`);
    if (smc.currentBarTappedZone) {
      reasons.push(`Untapped ${smc.currentBarTappedZone.kind.replace(/_/g, ' ')} tap ho raha hai (50% MT intact).`);
    }
    if (htfBias.d1Bias === 'BEARISH' || htfBias.h1Bias === 'BEARISH') {
      reasons.push(`HTF Alignment OK (D1: ${htfBias.d1Bias}, H1: ${htfBias.h1Bias}).`);
    }
    return {
      expectedSignal: 'SELL',
      headlineHinglish: 'Valid SELL Signal — Premium Untapped PoI + Killzone Alignment!',
      reasonsHinglish: reasons,
      trapReasonsHinglish: [],
      directionBiasLabel: 'BEARISH SELL SETUP',
    };
  }

  if (traps.length === 0) {
    traps.push(
      `Price abhi ${smc.priceZone} zone me hai par koi confirmed Untapped PoI / Discount-Premium edge clear nahi hua.`
    );
  }

  return {
    expectedSignal: 'WAIT',
    headlineHinglish: 'NO-TRADE / WAIT Signal — Trap ya Incomplete Confirmation!',
    reasonsHinglish: traps,
    trapReasonsHinglish: traps,
    directionBiasLabel: 'WAIT / TRAP GUARD',
  };
}

export interface SignalOutcomeSummary {
  locked: boolean;
  userCall: SignalCall | null;
  passed: boolean;
  lockedTruth?: SignalGroundTruth;
  futureBarsPlayed: number;
  outcomeLabel: string;
  outcomeDetailHinglish: string;
  rResult: number;
}

interface SignalPracticePanelProps {
  smc: SmcAnalysisResult;
  currentBar: Candle | null;
  currentTimeframe: Timeframe;
  htfBias: { d1Bias: string; h1Bias: string };
  signalStats: {
    totalSignals: number;
    correctSignals: number;
    trapsAvoided: number;
    netSignalR: number;
  };
  pendingCall: SignalCall | null;
  onSelectCall: (call: SignalCall) => void;
  placedBox: ChartDrawing | null;
  activeTool: DrawingToolType;
  onArmTool: (tool: DrawingToolType) => void;
  onAutoPlaceBox: (dir: 'LONG' | 'SHORT') => void;
  signalOutcome: SignalOutcomeSummary | null;
  onLockAndVerifySignal: () => void;
  onPlaySignalOutcomeBars: () => void;
  onNextSignalSetup: (kind: 'ANY' | 'VALID' | 'TRAP') => void;
  onSwitchTimeframeSynced: (tf: Timeframe) => void;
}

export const SignalPracticePanel: React.FC<SignalPracticePanelProps> = ({
  smc,
  currentBar,
  currentTimeframe,
  htfBias,
  signalStats,
  pendingCall,
  onSelectCall,
  placedBox,
  activeTool,
  onArmTool,
  onAutoPlaceBox,
  signalOutcome,
  onLockAndVerifySignal,
  onPlaySignalOutcomeBars,
  onNextSignalSetup,
  onSwitchTimeframeSynced,
}) => {
  const groundTruth = evaluateSpeakerSignalTruth(smc, htfBias);
  const accuracy =
    signalStats.totalSignals > 0
      ? Math.round((signalStats.correctSignals / signalStats.totalSignals) * 100)
      : 0;

  const isLocked = Boolean(signalOutcome?.locked);
  const requiresBox = pendingCall === 'BUY' || pendingCall === 'SELL';
  const boxMatchesDir =
    !requiresBox ||
    (placedBox &&
      ((pendingCall === 'BUY' && placedBox.tool === 'LONG_POS') ||
        (pendingCall === 'SELL' && placedBox.tool === 'SHORT_POS')));

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3.5 shadow-xs text-xs">
      {/* Header + Verified Signal Score */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div>
          <div className="flex items-center gap-2">
            <Crosshair className="h-4 w-4 text-blue-600" />
            <span className="font-semibold text-slate-900 text-sm">
              Signal Practice Mode (BUY / SELL / WAIT · Locked Setup Drill)
            </span>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">
            Pehle MTF check karo, phir BUY / SELL + Position Box ya WAIT lock karo — lock hone ke baad hi future candles play hongi!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 font-mono tabular-nums text-[11px] text-slate-700">
          <span>Signals: {signalStats.totalSignals}</span>
          <span className="text-slate-300">·</span>
          <span>Acc: {accuracy}%</span>
          <span className="text-slate-300">·</span>
          <span>Traps Avoided: {signalStats.trapsAvoided}</span>
          <span className="text-slate-300">·</span>
          <span className={signalStats.netSignalR >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
            Net {signalStats.netSignalR >= 0 ? '+' : ''}{signalStats.netSignalR.toFixed(1)}R
          </span>
        </div>
      </div>

      {/* Step 1: Synced MTF & Speaker Confluence Snapshot */}
      <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono tabular-nums text-[11px] text-slate-800 flex flex-wrap items-center gap-2">
            <span>D1 Bias: <strong>{htfBias.d1Bias}</strong></span>
            <span className="text-slate-300">·</span>
            <span>H1 Bias: <strong>{htfBias.h1Bias}</strong></span>
            <span className="text-slate-300">·</span>
            <span className={smc.inKillzone ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
              KZ: {smc.inKillzone ? smc.session.replace(/_/g, ' ') : 'OFF-SESSION'} ({smc.nyTimeLabel})
            </span>
            <span className="text-slate-300">·</span>
            <span>Zone: <strong>{smc.priceZone}</strong></span>
            <span className="text-slate-300">·</span>
            <span>Prime Tool: <strong>{smc.primeTool.signal.replace(/_/g, ' ')}</strong></span>
          </div>

          <div className="flex items-center gap-1 font-mono text-[10px]">
            {(['D1', 'H1', 'M15', 'M5'] as Timeframe[]).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => onSwitchTimeframeSynced(tf)}
                className={`rounded px-2 py-0.5 font-semibold whitespace-nowrap ${
                  currentTimeframe === tf
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Step 2: Signal Decision Controls (Strict Lock Before Playout) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-900">
            Step 2: Aapka Final Signal Call Kya Hai? {currentBar ? `(@ ${currentBar.close.toFixed(2)})` : ''}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
            {isLocked ? <Lock className="h-3.5 w-3.5 text-emerald-600" /> : <Unlock className="h-3.5 w-3.5 text-amber-600" />}
            {isLocked ? 'Signal LOCKED ✓' : 'Waiting for Decision Lock'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => onSelectCall('BUY')}
            className={`rounded-md border py-2 px-3 font-semibold text-xs transition-colors ${
              pendingCall === 'BUY'
                ? 'border-emerald-700 bg-emerald-600 text-white shadow-xs'
                : 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 disabled:opacity-60'
            }`}
          >
            BUY Signal (Long)
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => onSelectCall('SELL')}
            className={`rounded-md border py-2 px-3 font-semibold text-xs transition-colors ${
              pendingCall === 'SELL'
                ? 'border-rose-700 bg-rose-600 text-white shadow-xs'
                : 'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100 disabled:opacity-60'
            }`}
          >
            SELL Signal (Short)
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => onSelectCall('WAIT')}
            className={`rounded-md border py-2 px-3 font-semibold text-xs transition-colors ${
              pendingCall === 'WAIT'
                ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                : 'border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200 disabled:opacity-60'
            }`}
          >
            WAIT (Trap / No Setup)
          </button>
        </div>

        {/* Position Box Requirement for BUY / SELL Calls */}
        {requiresBox && !isLocked && (
          <div className="rounded-md border border-blue-200 bg-blue-50/70 p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] text-slate-800">
              {boxMatchesDir && placedBox ? (
                <span className="text-emerald-800 font-semibold">
                  Position Box Ready ✓: Entry {placedBox.price.toFixed(2)} · SL {placedBox.price2?.toFixed(2)} · TP {placedBox.tpPrice?.toFixed(2)} (1:{placedBox.rrRatio ?? 3} RR)
                </span>
              ) : (
                <span>
                  {pendingCall} lock karne se pehle chart par <strong>{pendingCall === 'BUY' ? 'Long Box' : 'Short Box'}</strong> lagao (ya 1-click Place Box dabao).
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onArmTool(pendingCall === 'BUY' ? 'LONG_POS' : 'SHORT_POS')}
                className={`rounded border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                  activeTool === (pendingCall === 'BUY' ? 'LONG_POS' : 'SHORT_POS')
                    ? 'border-blue-700 bg-blue-600 text-white'
                    : 'border-blue-300 bg-white text-blue-800 hover:bg-blue-50'
                }`}
              >
                Click on Chart
              </button>
              <button
                type="button"
                onClick={() => onAutoPlaceBox(pendingCall === 'BUY' ? 'LONG' : 'SHORT')}
                className="rounded border border-emerald-400 bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                Quick Place Box @ Live
              </button>
            </div>
          </div>
        )}

        {/* Lock & Verify Action Button */}
        {!isLocked && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={!pendingCall || (requiresBox && !boxMatchesDir)}
              onClick={onLockAndVerifySignal}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500 transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="h-4 w-4" />
              Lock Signal & Verify Rulebook
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNextSignalSetup('VALID')}
                className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-900 hover:bg-emerald-100 whitespace-nowrap"
              >
                Load Real Setup
              </button>
              <button
                type="button"
                onClick={() => onNextSignalSetup('TRAP')}
                className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
              >
                Load Trap Test
              </button>
              <button
                type="button"
                onClick={() => onNextSignalSetup('ANY')}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
              >
                <Shuffle className="h-3 w-3" />
                Random Signal
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Step 3: Post-Lock Speaker Verdict & Live Candle Outcome Playout */}
      {signalOutcome && signalOutcome.locked && (() => {
        const displayTruth = signalOutcome.lockedTruth ?? groundTruth;
        return (
          <div
            className={`rounded-md border p-3 space-y-2.5 ${
              signalOutcome.passed
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-rose-300 bg-rose-50 text-rose-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold">
                {signalOutcome.passed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                )}
                <span>
                  {signalOutcome.passed ? 'Signal Call Sahi ✓' : 'Galat Signal Call ✕'} · Speaker Verdict:{' '}
                  {displayTruth.expectedSignal}
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold">{signalOutcome.outcomeLabel}</span>
            </div>

            <div className="text-xs leading-relaxed">
              <strong>Karan:</strong> {displayTruth.headlineHinglish}{' '}
              {signalOutcome.outcomeDetailHinglish}
            </div>

            <ul className="space-y-0.5 text-[11px] opacity-90">
              {displayTruth.reasonsHinglish.map((r, i) => (
                <li key={i}>• {r}</li>
              ))}
            </ul>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/10">
            <button
              type="button"
              disabled={signalOutcome.futureBarsPlayed >= 35}
              onClick={onPlaySignalOutcomeBars}
              className="inline-flex items-center gap-1.5 rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-400 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              {signalOutcome.futureBarsPlayed === 0
                ? 'Play Next 15 Future Candles (Test Outcome)'
                : signalOutcome.futureBarsPlayed < 35
                  ? `Play +15 More Candles (${signalOutcome.futureBarsPlayed} played)`
                  : 'Outcome Complete'}
            </button>

            <button
              type="button"
              onClick={() => onNextSignalSetup('ANY')}
              className="rounded bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              Next Signal Drill →
            </button>
          </div>
        </div>
        );
      })()}
    </div>
  );
};
