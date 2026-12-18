import React from 'react';
import { ArrowRight, BookOpen, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type { DrawingToolType, SituationalOption, SituationalQuestion } from '../types/trading';

interface PinpointFeedback {
  matched: boolean;
  messageHinglish: string;
}

interface QuestionDrillPanelProps {
  question: SituationalQuestion | null;
  selectedOptionId: string | null;
  activeToolUsed: DrawingToolType[];
  pinpointFeedback?: PinpointFeedback | null;
  onSelectOption: (option: SituationalOption) => void;
  onNextQuestion: () => void;
  onRestartDeck?: () => void;
  onNextLecture?: () => void;
  nextLectureLabel?: string | null;
  deckCompleted?: boolean;
  deckTotal?: number;
  deckMastered?: number;
  modeLabel: string;
  pauseReason?: string | null;
  uniqueSeenCount?: number;
  isLastInDeck?: boolean;
  emptyHint?: string;
}

export const QuestionDrillPanel: React.FC<QuestionDrillPanelProps> = ({
  question,
  selectedOptionId,
  activeToolUsed,
  pinpointFeedback,
  onSelectOption,
  onNextQuestion,
  onRestartDeck,
  onNextLecture,
  nextLectureLabel,
  deckCompleted = false,
  deckTotal,
  deckMastered,
  modeLabel,
  pauseReason,
  isLastInDeck = false,
  emptyHint,
}) => {
  if (deckCompleted) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              {modeLabel} Complete!
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Is lecture ke saare zaroori sawal ({deckTotal ?? 0} questions) aapne solve kar liye hain
              {typeof deckMastered === 'number' && typeof deckTotal === 'number'
                ? ` · Mastered: ${deckMastered} / ${deckTotal}`
                : ''}.
              Jab tak pakka yaad na ho tab tak dobara practice kar sakte ho, ya agle lecture par badh sakte ho.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {onRestartDeck && (
            <button
              type="button"
              onClick={onRestartDeck}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Dobara Practice Karo (Repeat Deck)
            </button>
          )}
          {onNextLecture && nextLectureLabel && (
            <button
              type="button"
              onClick={onNextLecture}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              <span>Agla Step: {nextLectureLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-700 shadow-xs">
        {emptyHint ?? (
          <>
            Free Backtest Mode me aap <strong className="text-slate-900">Play [P]</strong>,{' '}
            <strong className="text-slate-900">Next [→]</strong> aur{' '}
            <strong className="text-slate-900">Prev [←]</strong> se apni marzi se candle-by-candle practice kar sakte ho. Upar se koi bhi tool (IDM, BOS, CHoCH, OB Box, FVG Box, H-Line) chuno aur chart par click/draw karo — system turant batayega sahi hai ya galat!
          </>
        )}
      </div>
    );
  }

  const answered = selectedOptionId !== null;
  const selectedOpt = question.options.find((o) => o.id === selectedOptionId) ?? null;
  const isCorrect = Boolean(selectedOpt?.isCorrect);
  const toolCheckNeeded = Boolean(question.requiredTool);
  const usedRequiredTool =
    !question.requiredTool || activeToolUsed.includes(question.requiredTool);

  const qIndex = question.indexInDeck ?? question.levelNumber;
  const qTotal = question.totalInDeck ?? deckTotal;
  const ruleTitles =
    question.ruleDetails && question.ruleDetails.length > 0
      ? question.ruleDetails.map((r) => r.section).filter(Boolean)
      : [];

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs">
      {/* Clean Header — No 1,000 cap, No terse raw codes */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-slate-600">
          <span className="font-semibold text-slate-900">{modeLabel}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-blue-700 font-semibold">
            {qTotal ? `Sawal ${qIndex} / ${qTotal}` : `Sawal ${qIndex}`}
          </span>
          {typeof deckMastered === 'number' && typeof qTotal === 'number' && qTotal > 0 && (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-emerald-700">
                Yaad Hue: {deckMastered}/{qTotal}
              </span>
            </>
          )}
          {question.isRetest && (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-semibold text-amber-700">Mistake Re-Test</span>
            </>
          )}
        </div>
        {ruleTitles.length > 0 && (
          <div className="inline-flex items-center gap-1.5 text-slate-600 max-w-md truncate" title={ruleTitles.join(' · ')}>
            <BookOpen className="h-3.5 w-3.5 text-blue-600 shrink-0" />
            <span className="truncate font-medium text-slate-800">{ruleTitles[0]}</span>
          </div>
        )}
      </div>

      {pauseReason && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900">
          Auto-Pause: {pauseReason} — Jawab chuno aur replay aage badhao.
        </div>
      )}

      <div className="p-4 space-y-4">
        {/* Question Prompt (Saral Hinglish) */}
        <p className="text-sm sm:text-[15px] font-medium leading-relaxed text-slate-900">
          {question.prompt}
        </p>

        {/* Optional Chart Pinpoint Prompt (strictly lecture-gated, never shown in L01) */}
        {(toolCheckNeeded || question.pinpointTarget) && !answered && (
          <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {question.pinpointTarget ? (
                  <>
                    <strong className="text-blue-700">Chart Marking (Optional):</strong>{' '}
                    {question.pinpointTarget.hintHinglish}
                  </>
                ) : (
                  <>
                    Practice Tip: Chart par{' '}
                    <strong className="text-blue-700">
                      {question.requiredTool?.replace(/_/g, ' ')}
                    </strong>{' '}
                    mark karke verify kar sakte ho.
                  </>
                )}
              </span>
              <span
                className={
                  pinpointFeedback?.matched || (usedRequiredTool && !question.pinpointTarget)
                    ? 'text-emerald-700 font-semibold whitespace-nowrap'
                    : 'text-amber-700 font-medium whitespace-nowrap'
                }
              >
                {pinpointFeedback
                  ? pinpointFeedback.matched
                    ? 'Sahi Mark Kiya'
                    : 'Dubara Check Karo'
                  : usedRequiredTool
                    ? 'Tool Marked'
                    : 'Chart Par Mark Karo'}
              </span>
            </div>
            {pinpointFeedback && (
              <div
                className={`rounded px-2.5 py-1.5 text-[11px] font-medium ${
                  pinpointFeedback.matched
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}
              >
                {pinpointFeedback.messageHinglish}
              </div>
            )}
          </div>
        )}

        {/* 4 Options */}
        <div className="grid grid-cols-1 gap-2">
          {question.options.map((opt, idx) => {
            const letter = ['A', 'B', 'C', 'D'][idx] ?? String(idx + 1);
            const isPicked = opt.id === selectedOptionId;

            let borderCls =
              'border-slate-200 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/40 text-slate-900';
            if (answered) {
              if (opt.isCorrect) {
                borderCls = 'border-emerald-400 bg-emerald-50 text-emerald-950';
              } else if (isPicked && !opt.isCorrect) {
                borderCls = 'border-rose-400 bg-rose-50 text-rose-950';
              } else {
                borderCls = 'border-slate-200 bg-slate-50 text-slate-500';
              }
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={answered}
                onClick={() => onSelectOption(opt)}
                className={`w-full rounded-md border px-3.5 py-2.5 text-left text-xs sm:text-sm transition-colors ${borderCls} disabled:cursor-default`}
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono font-semibold text-slate-500 shrink-0">
                    {letter}.
                  </span>
                  <div className="space-y-1 flex-1">
                    <div className="leading-snug font-medium">{opt.text}</div>
                    {answered && (
                      <div
                        className={`text-xs leading-relaxed ${
                          opt.isCorrect ? 'text-emerald-800' : 'text-slate-600'
                        }`}
                      >
                        {opt.isCorrect ? 'Sahi Kyun Hai: ' : 'Ye Galat Kyun Hai: '}
                        {opt.whyWrongOrRight}
                      </div>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Explanation after answer */}
        {answered && (
          <div
            className={`rounded-md border p-4 space-y-3 ${
              isCorrect
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-rose-300 bg-rose-50/80'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                    <span className="text-emerald-900">Bilkul Sahi Jawab!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-rose-700 shrink-0" />
                    <span className="text-rose-900">
                      Galat Jawab — Is rule ko right sidebar me ek baar phir padh lo
                    </span>
                  </>
                )}
              </div>
              {question.audioTimestamp && (
                <span className="font-mono text-xs text-slate-500">
                  Lecture Audio: {question.audioTimestamp}
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm leading-relaxed text-slate-800">
              {question.karanExplanation}
            </p>

            {/* Full Rule Names (never just raw IDs) */}
            {question.ruleDetails && question.ruleDetails.length > 0 && (
              <div className="rounded-md border border-slate-200 bg-white p-3 space-y-2">
                <div className="text-xs font-semibold text-blue-800">
                  Is Sawal Ke Pure Rules (Yaad Rakho)
                </div>
                <div className="space-y-2">
                  {question.ruleDetails.map((rd) => (
                    <div key={rd.id} className="text-xs space-y-0.5 border-b border-slate-100 last:border-b-0 pb-1.5 last:pb-0">
                      <div className="font-semibold text-slate-900">
                        {rd.section}
                      </div>
                      <p className="text-slate-700 leading-relaxed">{rd.hinglish}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onNextQuestion}
                className="flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
              >
                <span>{isLastInDeck ? 'Deck Complete Dekho' : 'Agla Sawal'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
