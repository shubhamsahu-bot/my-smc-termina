import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Lock,
  Play,
  SkipForward,
  Unlock,
} from 'lucide-react';
import type { ChartDrawing, DrawingToolType, Timeframe } from '../types/trading';
import { PRACTICE_SYLLABUS, type PracticeStageSpec } from '../data/practiceSyllabus';

export interface LivePracticeChallenge {
  headline: string;
  promptHinglish: string;
  expectedTools: DrawingToolType[];
  targetPrice: number | null;
}

interface LivePracticePanelProps {
  stage: PracticeStageSpec;
  completedStageNumbers: number[];
  freeStageExplore: boolean;
  onToggleFreeStageExplore: () => void;
  onSelectStage: (stageNumber: number) => void;
  currentTimeframe: Timeframe;
  onSwitchTimeframeSynced: (tf: Timeframe) => void;
  completedMissionIds: string[];
  liveChallenge: LivePracticeChallenge | null;
  onDismissLiveChallenge: () => void;
  onArmTool: (tool: DrawingToolType) => void;
  activeTool: DrawingToolType;
  targetRr: number;
  onChangeTargetRr: (rr: number) => void;
  placedPositionBox: ChartDrawing | null;
  onExecutePlacedBox?: (box: ChartDrawing) => void;
  onAdvanceStage: () => void;
  onNextCandle: () => void;
}

export const LivePracticePanel: React.FC<LivePracticePanelProps> = ({
  stage,
  completedStageNumbers,
  freeStageExplore,
  onToggleFreeStageExplore,
  onSelectStage,
  currentTimeframe,
  onSwitchTimeframeSynced,
  completedMissionIds,
  liveChallenge,
  onDismissLiveChallenge,
  onArmTool,
  activeTool,
  targetRr,
  onChangeTargetRr,
  placedPositionBox,
  onExecutePlacedBox,
  onAdvanceStage,
  onNextCandle,
}) => {
  const highestCleared =
    completedStageNumbers.length > 0 ? Math.max(...completedStageNumbers) : 0;
  const maxSequentialUnlocked = Math.min(PRACTICE_SYLLABUS.length, highestCleared + 1);
  const allMissionsDone = stage.missions.every((m) => completedMissionIds.includes(m.id));
  const stageDone = completedStageNumbers.includes(stage.stageNumber);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3.5 shadow-xs text-xs">
      {/* 1. Cumulative Lecture Progression Stepper (L01 -> L12 -> Ultimate) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900 text-sm">{stage.title}</span>
            <span className="font-mono text-[11px] text-slate-500">
              {completedStageNumbers.length}/{PRACTICE_SYLLABUS.length} Cleared
            </span>
          </div>
          <div className="text-[11px] text-slate-600">{stage.whatIsUnlockedHinglish}</div>
        </div>

        <button
          type="button"
          onClick={onToggleFreeStageExplore}
          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            freeStageExplore
              ? 'border-blue-300 bg-blue-50 text-blue-800'
              : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
          title="Strict Sequential mode me ek-ek lecture clear karke aage badho, ya Free Jump ON karke kisi bhi stage par practice karo"
        >
          {freeStageExplore ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          {freeStageExplore ? 'Free Stage Jump: ON' : 'Sequential Lock: ON'}
        </button>
      </div>

      {/* Stage Selector Strip */}
      <div className="flex flex-wrap items-center gap-1">
        {PRACTICE_SYLLABUS.map((s) => {
          const isCurrent = s.stageNumber === stage.stageNumber;
          const isCleared = completedStageNumbers.includes(s.stageNumber);
          const isUnlocked = freeStageExplore || s.stageNumber <= maxSequentialUnlocked;
          return (
            <button
              key={s.code}
              type="button"
              disabled={!isUnlocked}
              onClick={() => onSelectStage(s.stageNumber)}
              title={
                isUnlocked
                  ? `${s.title} (${s.mtfChainLabel})`
                  : `Pehle ${PRACTICE_SYLLABUS[s.stageNumber - 2]?.code ?? 'earlier'} stage clear karo (ya Free Stage Jump ON karo)`
              }
              className={`rounded px-2 py-1 font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                isCurrent
                  ? s.isUltimate
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'bg-blue-600 text-white font-semibold'
                  : isCleared
                    ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : isUnlocked
                      ? 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      : 'border border-slate-200/70 bg-slate-50/40 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isCleared ? `✓ ${s.code}` : s.code}
            </button>
          );
        })}
      </div>

      {/* 2. Speaker Top-Down Multi-Timeframe (MTF) Synced Coach */}
      <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-slate-900 font-semibold">
            <Compass className="h-3.5 w-3.5 text-blue-600 shrink-0" />
            <span>Speaker MTF Flow: {stage.mtfChainLabel}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1 font-mono">
            <span className="text-[10px] text-slate-500 mr-1">Same Candle Sync:</span>
            {stage.mtfSequence.map((tf, idx) => {
              const isStart = tf === stage.recommendedStartTf;
              const isActive = currentTimeframe === tf;
              return (
                <React.Fragment key={tf}>
                  {idx > 0 && <span className="text-slate-300 text-[10px]">→</span>}
                  <button
                    type="button"
                    onClick={() => onSwitchTimeframeSynced(tf)}
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : isStart
                          ? 'border border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {tf}
                    {isStart ? ' (Start)' : ''}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="text-[11px] text-slate-700 leading-relaxed">
          {stage.whyStartHereHinglish}
        </div>
        <div className="text-[11px] text-slate-500 leading-relaxed">
          <strong className="text-slate-700">Scope Guard:</strong> {stage.notYetUnlockedNoteHinglish}
        </div>
      </div>

      {/* 3. Live Auto-Paused Chart Challenge Banner (When Play / Space hits a real chart event) */}
      {liveChallenge && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-amber-950">{liveChallenge.headline}</div>
            <button
              type="button"
              onClick={onDismissLiveChallenge}
              className="text-[11px] text-amber-800 hover:text-amber-950 underline whitespace-nowrap"
            >
              Skip Challenge & Aage Badho
            </button>
          </div>
          <p className="text-xs text-amber-900 leading-relaxed">{liveChallenge.promptHinglish}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {liveChallenge.expectedTools
              .filter((t) => stage.allowedTools.includes(t))
              .map((tool) => (
                <button
                  key={tool}
                  type="button"
                  onClick={() => onArmTool(tool)}
                  className={`rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    activeTool === tool
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-amber-400 bg-white text-amber-950 hover:bg-amber-100'
                  }`}
                >
                  Arm {tool.replace('_MARK', '').replace('_BOX', '').replace('_', ' ')} Tool
                </button>
              ))}
          </div>
        </div>
      )}

      {/* 4. Interactive Hands-On Missions for This Lecture */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-900">
            Active Stage Missions ({completedMissionIds.filter((id) => stage.missions.some((m) => m.id === id)).length}/
            {stage.missions.length})
          </span>
          <span className="text-[11px] text-slate-500">
            Play dabao aur chart par sahi jagah click karo
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {stage.missions.map((m) => {
            const done = completedMissionIds.includes(m.id);
            return (
              <div
                key={m.id}
                className={`rounded-md border p-2.5 space-y-1.5 ${
                  done ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        done ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                    />
                    <span>{m.title}</span>
                  </div>
                  {m.requiredTool && !done && (
                    <button
                      type="button"
                      onClick={() => onArmTool(m.requiredTool!)}
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                        activeTool === m.requiredTool
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {activeTool === m.requiredTool ? 'Armed ✓' : 'Select Tool'}
                    </button>
                  )}
                </div>
                <div className="text-[11px] text-slate-600 leading-relaxed">
                  {m.instructionHinglish}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Position Box Controls (L12 & Ultimate Stage Only) */}
      {stage.stageNumber >= 12 && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-emerald-950">
              Position Box Tool Setup (Entry · SL Outside PoI · TP Target)
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[11px]">
              <span className="text-slate-600">Target RR:</span>
              {[3, 4, 5].map((rr) => (
                <button
                  key={rr}
                  type="button"
                  onClick={() => onChangeTargetRr(rr)}
                  className={`rounded px-2 py-0.5 font-semibold whitespace-nowrap ${
                    targetRr === rr
                      ? 'bg-emerald-700 text-white'
                      : 'border border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100'
                  }`}
                >
                  1:{rr}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onArmTool('LONG_POS')}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTool === 'LONG_POS'
                  ? 'bg-emerald-700 text-white'
                  : 'border border-emerald-400 bg-white text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              Arm Long Position Box
            </button>
            <button
              type="button"
              onClick={() => onArmTool('SHORT_POS')}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTool === 'SHORT_POS'
                  ? 'bg-rose-700 text-white'
                  : 'border border-rose-400 bg-white text-rose-900 hover:bg-rose-100'
              }`}
            >
              Arm Short Position Box
            </button>
            {placedPositionBox && onExecutePlacedBox && (
              <button
                type="button"
                onClick={() => onExecutePlacedBox(placedPositionBox)}
                className="inline-flex items-center gap-1 rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <Play className="h-3 w-3" />
                Box → Trade Dock Me Load Karo & Candles Play Karo
              </button>
            )}
          </div>
        </div>
      )}

      {/* 6. Speaker Watchlist + Stage Graduation CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
        <div className="space-y-0.5 text-[11px] text-slate-600">
          {stage.speakerWatchlistHinglish.map((line, i) => (
            <div key={i}>• {line}</div>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onNextCandle}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Next Candle
          </button>
          {(allMissionsDone || stageDone) && stage.stageNumber < PRACTICE_SYLLABUS.length && (
            <button
              type="button"
              onClick={onAdvanceStage}
              className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              Stage Clear ✓ · Next ({PRACTICE_SYLLABUS[stage.stageNumber].code})
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
