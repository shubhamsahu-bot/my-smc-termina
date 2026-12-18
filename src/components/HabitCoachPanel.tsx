import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  RotateCcw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { ChartDrawing, DrawingToolType, Timeframe } from '../types/trading';
import type { SmcAnalysisResult } from '../engine/smcDetector';
import { auditUserDrawings } from '../engine/drawingValidator';
import { toIstShortLabel } from '../utils/istTime';

export type HabitStepId = 'BIAS' | 'LIQUIDITY' | 'IDM' | 'BOS_CHOCH' | 'POI' | 'ENTRY';
export type UserBiasCall = 'BULLISH' | 'BEARISH' | 'NEUTRAL';

export interface HtfBiasSnapshot {
  d1Bias: string;
  h4Bias: string;
  h1Bias: string;
  m15Bias: string;
  d1HasData: boolean;
  h4HasData: boolean;
  h1HasData: boolean;
}

interface HabitCoachPanelProps {
  smc: SmcAnalysisResult;
  currentBarTime: number | null;
  currentPrice: number;
  currentTimeframe: Timeframe;
  htfBias: HtfBiasSnapshot;
  drawings: ChartDrawing[];
  activeTool: DrawingToolType;
  onArmTool: (tool: DrawingToolType) => void;
  onSwitchTimeframeSynced: (tf: Timeframe) => void;
  onToggleSmcOverlay: () => void;
  showSmcOverlay: boolean;
  onResetRoutine?: () => void;
}

interface StepMeta {
  id: HabitStepId;
  num: number;
  shortTitle: string;
  fullTitle: string;
  lectureRef: string;
  instructionHinglish: string;
  ruleReminder: string;
  recommendedTfs: Timeframe[];
  recommendedTools: Array<{ tool: DrawingToolType; label: string }>;
}

const STEPS: StepMeta[] = [
  {
    id: 'BIAS',
    num: 1,
    shortTitle: 'Daily Bias',
    fullTitle: 'Step 1 — Daily / HTF Bias Nikalo (Tier-1: D1 / H4)',
    lectureRef: 'Lecture 09 & 11',
    instructionHinglish:
      'Sabse pehle D1 ya H4 chart dekho. Pichhle din ka PDH/PDL, Day Open (OLHC/OHLC), aur ITH/ITL protection check karke neeche apna Bias lock karo.',
    ruleReminder:
      'Lecture 11 Rule (True Meaning of Bias): HTF Boss (D1/H4) direction batata hai. STH/STL tootna sirf pullback hai; ITH/ITL Body Close se tute tabhi bias flip hota hai.',
    recommendedTfs: ['D1', 'H4'],
    recommendedTools: [{ tool: 'HLINE', label: 'H-Line (PDH/PDL)' }],
  },
  {
    id: 'LIQUIDITY',
    num: 2,
    shortTitle: 'Session & Liq',
    fullTitle: 'Step 2 — IST Session / Killzone & Liquidity Check',
    lectureRef: 'Lecture 05 & 10',
    instructionHinglish:
      'Ab check karo kya abhi valid Killzone (London ya NY) chal raha hai (IST me). Agar Off-Session hai to wait karo. PDH/PDL, Asia H/L ya EQH/EQL par H-Line ya Sweep mark karo.',
    ruleReminder:
      'Lecture 05 Rule: Bina liquidity sweep (ERL) ke koi bhi PoI dead hota hai. Killzone ke bahar fake moves se bacho.',
    recommendedTfs: ['H1', 'M15'],
    recommendedTools: [
      { tool: 'HLINE', label: 'H-Line' },
      { tool: 'SWEEP_MARK', label: 'Sweep Mark' },
    ],
  },
  {
    id: 'IDM',
    num: 3,
    shortTitle: 'IDM & HH/LL',
    fullTitle: 'Step 3 — Mid-TF Structure & Nearest Left IDM',
    lectureRef: 'Lecture 03 & 11',
    instructionHinglish:
      'Ab H1 ya M15 par aao (same time synced). Inside Bar ko skip karte hue sabse nazdeeki valid left pullback par IDM tool se click karo.',
    ruleReminder:
      'Structure Rule: HH / LL confirm hota hai IDM ke lene se. IDM se pehle kabhi entry mat lo.',
    recommendedTfs: ['H1', 'M15'],
    recommendedTools: [{ tool: 'IDM_MARK', label: 'IDM [I]' }],
  },
  {
    id: 'BOS_CHOCH',
    num: 4,
    shortTitle: 'BOS / CHoCH',
    fullTitle: 'Step 4 — BOS & CHoCH (Body Close) Verify Karo',
    lectureRef: 'Lecture 03',
    instructionHinglish:
      'Ab chart par check karo trend continue hua (BOS) ya reverse (CHoCH). BOS ya CHoCH tool chuno aur exact level par click karo — system turant batayega sahi hai ya galat.',
    ruleReminder:
      'Structure Rule: HL / LH confirm hota hai BOS (Body Close) ke baad. CHoCH tab hota hai jab HL (uptrend) ya LH (downtrend) Body Close se tute — sirf wick sweep nahi!',
    recommendedTfs: ['H1', 'M15'],
    recommendedTools: [
      { tool: 'BOS_MARK', label: 'BOS [B]' },
      { tool: 'CHOCH_MARK', label: 'CHoCH [C]' },
    ],
  },
  {
    id: 'POI',
    num: 5,
    shortTitle: 'Fibo & PoI Box',
    fullTitle: 'Step 5 — Fibo 50% & OB / FVG Box Draw Karo (IRL)',
    lectureRef: 'Lecture 04, 07 & 11',
    instructionHinglish:
      'Ab Fibo 50% Equilibrium check karo (Bullish = Discount me BUY, Bearish = Premium me SELL). IDM ke baad untapped OB Box ya FVG Box (2-click drag) chart par draw karo.',
    ruleReminder:
      'Lecture 11 Rule (ERL → IRL Sequence): Pehle ERL/IDM sweep, phir IRL (Untapped OB / FVG jiska 50% MT intact ho).',
    recommendedTfs: ['M15', 'M5'],
    recommendedTools: [
      { tool: 'FIBO_50', label: 'Fibo 50%' },
      { tool: 'OB_BOX', label: 'OB Box [O]' },
      { tool: 'FVG_BOX', label: 'FVG Box [F]' },
    ],
  },
  {
    id: 'ENTRY',
    num: 6,
    shortTitle: 'LTF Entry Box',
    fullTitle: 'Step 6 — LTF Confirmation & Position Box (Tier-3)',
    lectureRef: 'Lecture 06, 11 & 12',
    instructionHinglish:
      'Jab price HTF PoI ko tap kare, tab M5 ya M1 par jao. LTF Sweep + CHoCH (Body Close) ke baad Long ya Short Box lagao (SL PoI ke bahar, RR >= 1:3) aur Next/Play dabao.',
    ruleReminder:
      'Lecture 12 Rule: Blind entry nahi — SL hamesha zone ke bahar aur kam se kam 1:3 RR hone par hi trade execute karo.',
    recommendedTfs: ['M5', 'M1'],
    recommendedTools: [
      { tool: 'CHOCH_MARK', label: 'LTF CHoCH' },
      { tool: 'LONG_POS', label: 'Long Box' },
      { tool: 'SHORT_POS', label: 'Short Box' },
    ],
  },
];

export const HabitCoachPanel: React.FC<HabitCoachPanelProps> = ({
  smc,
  currentBarTime,
  currentPrice,
  currentTimeframe,
  htfBias,
  drawings,
  activeTool,
  onArmTool,
  onSwitchTimeframeSynced,
  onToggleSmcOverlay,
  showSmcOverlay,
  onResetRoutine,
}) => {
  const [activeStep, setActiveStep] = useState<HabitStepId>('BIAS');
  const [manualDone, setManualDone] = useState<Set<HabitStepId>>(new Set());
  const [userBias, setUserBias] = useState<UserBiasCall | null>(null);
  const [auditReport, setAuditReport] = useState<string | null>(null);

  // Determine canonical engine bias (prefer D1 -> H4 -> H1 -> active TF)
  const expectedBias: UserBiasCall = useMemo(() => {
    const pick =
      htfBias.d1HasData && htfBias.d1Bias !== 'NEUTRAL'
        ? htfBias.d1Bias
        : htfBias.h4HasData && htfBias.h4Bias !== 'NEUTRAL'
          ? htfBias.h4Bias
          : htfBias.h1HasData && htfBias.h1Bias !== 'NEUTRAL'
            ? htfBias.h1Bias
            : smc.bias;
    if (pick === 'BULLISH' || pick === 'BEARISH') return pick;
    return 'NEUTRAL';
  }, [htfBias, smc.bias]);

  const biasMatched = userBias !== null && userBias === expectedBias;

  // Auto-detect step completion from valid user drawings
  const autoDone = useMemo(() => {
    const s = new Set<HabitStepId>(manualDone);
    if (userBias !== null && biasMatched) s.add('BIAS');
    const real = drawings.filter((d) => !d.isSuggestedGhost);
    if (real.some((d) => d.tool === 'HLINE' || (d.tool === 'SWEEP_MARK' && d.isValid !== false))) {
      s.add('LIQUIDITY');
    }
    if (real.some((d) => d.tool === 'IDM_MARK' && d.isValid !== false)) s.add('IDM');
    if (real.some((d) => (d.tool === 'BOS_MARK' || d.tool === 'CHOCH_MARK') && d.isValid !== false)) {
      s.add('BOS_CHOCH');
    }
    if (
      real.some(
        (d) =>
          (d.tool === 'OB_BOX' || d.tool === 'FVG_BOX' || d.tool === 'FIBO_50') &&
          d.isValid !== false
      )
    ) {
      s.add('POI');
    }
    if (real.some((d) => d.tool === 'LONG_POS' || d.tool === 'SHORT_POS')) s.add('ENTRY');
    return s;
  }, [manualDone, userBias, biasMatched, drawings]);

  const stepMeta = STEPS.find((st) => st.id === activeStep) ?? STEPS[0];
  const stepIdx = STEPS.findIndex((st) => st.id === activeStep);
  const doneCount = autoDone.size;

  const handleCompleteAndNext = () => {
    setManualDone((prev) => new Set(prev).add(activeStep));
    if (stepIdx < STEPS.length - 1) {
      setActiveStep(STEPS[stepIdx + 1].id);
    }
  };

  const handleReset = () => {
    setActiveStep('BIAS');
    setManualDone(new Set());
    setUserBias(null);
    setAuditReport(null);
    onResetRoutine?.();
  };

  const handleAudit = () => {
    const res = auditUserDrawings(drawings, smc, currentPrice);
    setAuditReport(res.summaryHinglish);
  };

  const sessionText =
    smc.session === 'LONDON_KILLZONE'
      ? 'London Killzone (Active)'
      : smc.session === 'NY_KILLZONE'
        ? 'NY Killzone (Active)'
        : smc.session === 'LONDON_CLOSE'
          ? 'London Close KZ'
          : smc.session === 'ASIA'
            ? 'Asia Range (Liquidity Build)'
            : 'Off-Session (Wait karo)';

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs">
          <Compass className="h-4 w-4 text-blue-600 shrink-0" />
          <span className="font-semibold text-slate-900">
            Guided Habit Coach (Lecture 11 Process)
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums font-semibold text-blue-700">
            {doneCount} / {STEPS.length} Steps
          </span>
          {currentBarTime !== null && (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-600">
                {toIstShortLabel(currentBarTime)}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAudit}
            className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
          >
            Meri Mapping Check Karo
          </button>
          <button
            type="button"
            onClick={onToggleSmcOverlay}
            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            {showSmcOverlay ? 'Hint Lines Chhupao' : 'Hint Lines Dikhao'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap"
            title="Naye setup/din ke liye routine reset karo"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Horizontal 6-Step Progress Rail */}
      <div className="grid grid-cols-3 sm:grid-cols-6 border-b border-slate-200 bg-white text-[11px]">
        {STEPS.map((st) => {
          const isDone = autoDone.has(st.id);
          const isActive = st.id === activeStep;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStep(st.id)}
              className={`flex items-center justify-center gap-1.5 border-r last:border-r-0 border-slate-200 px-2 py-2 font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-blue-600 text-white font-semibold'
                  : isDone
                    ? 'bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100/70'
                    : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {isDone && !isActive ? (
                <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />
              ) : (
                <span className="font-mono text-[10px] opacity-80">{st.num}.</span>
              )}
              <span className="truncate">{st.shortTitle}</span>
            </button>
          );
        })}
      </div>

      {/* Active Step Instruction Body */}
      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">{stepMeta.fullTitle}</h3>
          <span className="text-[11px] font-medium text-slate-500">{stepMeta.lectureRef}</span>
        </div>

        <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
          <strong className="text-blue-700">Ab tum ye karo:</strong> {stepMeta.instructionHinglish}
        </p>

        {/* Step 1 Interactive Daily Bias Picker */}
        {activeStep === 'BIAS' && (
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Aapke CSV ka live context: D1{' '}
                <strong className="text-slate-900">{htfBias.d1HasData ? 'Loaded' : 'No CSV'}</strong>{' '}
                · H4{' '}
                <strong className="text-slate-900">{htfBias.h4HasData ? 'Loaded' : 'No CSV'}</strong>{' '}
                · Active TF <strong className="text-slate-900">{currentTimeframe}</strong>
              </span>
              {smc.dayOpenPrice > 0 && (
                <span className="font-mono tabular-nums text-slate-700">
                  Day Open: {smc.dayOpenPrice.toFixed(2)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setUserBias('BULLISH')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  userBias === 'BULLISH'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50'
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                Daily Bias: BULLISH (BUY)
              </button>
              <button
                type="button"
                onClick={() => setUserBias('BEARISH')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  userBias === 'BEARISH'
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-rose-300 bg-white text-rose-800 hover:bg-rose-50'
                }`}
              >
                <TrendingDown className="h-3.5 w-3.5" />
                Daily Bias: BEARISH (SELL)
              </button>
              <button
                type="button"
                onClick={() => setUserBias('NEUTRAL')}
                className={`rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  userBias === 'NEUTRAL'
                    ? 'border-slate-800 bg-slate-800 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                NEUTRAL / WAIT
              </button>
            </div>
            {userBias !== null && (
              <div
                className={`rounded border px-3 py-2 text-xs leading-relaxed ${
                  biasMatched
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-rose-300 bg-rose-50 text-rose-900'
                }`}
              >
                {biasMatched ? (
                  <>
                    <strong>Bilkul Sahi Bias ({expectedBias})!</strong>{' '}
                    {expectedBias === 'BULLISH'
                      ? 'Ab sirf Discount (<50% Eq) me BUY setup dhundho, Premium me chase mat karo.'
                      : expectedBias === 'BEARISH'
                        ? 'Ab sirf Premium (>50% Eq) me SELL setup dhundho, Discount me chase mat karo.'
                        : 'Abhi trend clear nahi hai — clear CHoCH (Body Close) ya PDH/PDL sweep ka wait karo.'}
                  </>
                ) : (
                  <>
                    <strong>Bias Dobara Check Karo!</strong> Aapne {userBias} chuna, jabki abhi tak ke candles ({currentTimeframe}
                    {htfBias.d1HasData ? ` / D1: ${htfBias.d1Bias}` : ''}
                    {htfBias.h4HasData ? ` / H4: ${htfBias.h4Bias}` : ''}
                    {htfBias.h1HasData ? ` / H1: ${htfBias.h1Bias}` : ''}) ke hisaab se bias{' '}
                    <strong>{expectedBias}</strong> hai. {smc.biasHealthHinglish}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Step 2 Session Status */}
        {activeStep === 'LIQUIDITY' && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <span>
              Session:{' '}
              <strong className={smc.inKillzone ? 'text-emerald-700' : 'text-amber-700'}>
                {sessionText}
              </strong>
            </span>
            <span className="font-mono tabular-nums text-slate-600">
              PDH: {smc.pdh ? smc.pdh.toFixed(2) : '—'} · PDL: {smc.pdl ? smc.pdl.toFixed(2) : '—'}
            </span>
            <span className="font-mono tabular-nums text-slate-600">
              Asia H/L: {smc.asiaHigh ? smc.asiaHigh.toFixed(2) : '—'} /{' '}
              {smc.asiaLow ? smc.asiaLow.toFixed(2) : '—'}
            </span>
          </div>
        )}

        {/* Step 5 Zone & Trap Info */}
        {activeStep === 'POI' && (
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs space-y-1">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums text-slate-700">
              <span>
                Fibo 0.50 Eq: <strong className="text-slate-900">{smc.equilibrium50 > 0 ? smc.equilibrium50.toFixed(2) : '—'}</strong>
              </span>
              <span>
                Current Zone:{' '}
                <strong
                  className={
                    smc.priceZone === 'DISCOUNT'
                      ? 'text-emerald-700'
                      : smc.priceZone === 'PREMIUM'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                  }
                >
                  {smc.priceZone}
                </strong>
              </span>
            </div>
            {smc.slowInducementWarning && (
              <div className="flex items-center gap-1.5 text-amber-800 font-medium">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span>L11 Alert: {smc.slowInducementWarning}</span>
              </div>
            )}
          </div>
        )}

        {/* Quick Timeframe Switch & Tool Arm Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-medium text-slate-500 mr-1">TF:</span>
            {stepMeta.recommendedTfs.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => onSwitchTimeframeSynced(tf)}
                className={`rounded border px-2 py-1 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  currentTimeframe === tf
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {tf}
              </button>
            ))}
            <span className="text-[11px] font-medium text-slate-500 ml-2 mr-1">Tool:</span>
            {stepMeta.recommendedTools.map((t) => (
              <button
                key={t.tool}
                type="button"
                onClick={() => onArmTool(activeTool === t.tool ? 'NONE' : t.tool)}
                className={`rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  activeTool === t.tool
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCompleteAndNext}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <span>{stepIdx === STEPS.length - 1 ? 'Routine Complete ✓' : 'Agla Step'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2 leading-relaxed">
          {stepMeta.ruleReminder}
        </p>

        {auditReport && (
          <div className="rounded-md border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-medium text-blue-900">
            Mapping Check: {auditReport}
          </div>
        )}
      </div>
    </div>
  );
};
