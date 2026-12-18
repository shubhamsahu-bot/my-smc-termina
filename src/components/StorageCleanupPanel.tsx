import React, { useCallback, useEffect, useState } from 'react';
import { HardDrive, RefreshCw, Trash2, X } from 'lucide-react';
import type { TimeframeStats } from '../types/trading';
import { clearAllCandles, clearAllOfflineStorage, estimateBrowserStorage } from '../services/idbStorage';

interface StorageCleanupPanelProps {
  tfStats: TimeframeStats[];
  onAfterClear: (cleared: { candles: boolean; trades: boolean; mistakes: boolean; progress: boolean }) => Promise<void>;
  onClearLiveRam?: () => void;
  liveRamBarCount?: number;
  onClose?: () => void;
  compact?: boolean;
}

type ConfirmAction = 'CANDLES' | 'TRADES' | 'MISTAKES' | 'ALL' | null;

export const StorageCleanupPanel: React.FC<StorageCleanupPanelProps> = ({
  tfStats,
  onAfterClear,
  onClearLiveRam,
  liveRamBarCount = 0,
  onClose,
  compact = false,
}) => {
  const [estimate, setEstimate] = useState<{ usageMb: number; quotaMb: number } | null>(null);
  const [confirming, setConfirming] = useState<ConfirmAction>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const totalOfflineCandles = tfStats.reduce((sum, s) => sum + s.count, 0);

  const refreshEstimate = useCallback(async () => {
    const est = await estimateBrowserStorage();
    setEstimate(est);
  }, []);

  useEffect(() => {
    void refreshEstimate();
  }, [refreshEstimate, totalOfflineCandles]);

  const runAction = async (action: Exclude<ConfirmAction, null>) => {
    setBusy(true);
    setFeedback(null);
    try {
      if (action === 'CANDLES') {
        await clearAllCandles();
        await onAfterClear({ candles: true, trades: false, mistakes: false, progress: false });
        setFeedback('Saare offline candles delete ho gaye. Aapki Study progress aur Weak Areas safe hain.');
      } else if (action === 'TRADES') {
        await clearAllOfflineStorage({ candles: false, trades: true, mistakes: false, progress: false });
        await onAfterClear({ candles: false, trades: true, mistakes: false, progress: false });
        setFeedback('Saare saved demo trades clear ho gaye.');
      } else if (action === 'MISTAKES') {
        await clearAllOfflineStorage({ candles: false, trades: false, mistakes: true, progress: false });
        await onAfterClear({ candles: false, trades: false, mistakes: true, progress: false });
        setFeedback('Mistake log aur mapping mistakes clear ho gaye.');
      } else {
        await clearAllOfflineStorage({ candles: true, trades: true, mistakes: true, progress: true });
        if (onClearLiveRam) onClearLiveRam();
        await onAfterClear({ candles: true, trades: true, mistakes: true, progress: true });
        setFeedback('Pura offline storage reset ho gaya.');
      }
      setConfirming(null);
      await refreshEstimate();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Storage clear karne me dikkat aayi.');
    } finally {
      setBusy(false);
    }
  };

  const renderConfirmButton = (
    action: Exclude<ConfirmAction, null>,
    label: string,
    sublabel: string,
    tone: 'neutral' | 'danger'
  ) => {
    const isConfirm = confirming === action;
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-slate-200 py-2.5 first:border-t-0">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900">{label}</div>
          <div className="text-[11px] text-slate-500">{sublabel}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {isConfirm ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(action)}
                className="rounded-md bg-rose-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50 whitespace-nowrap"
              >
                {busy ? 'Deleting...' : 'Haan, Delete Karo'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(null)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirming(action)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap disabled:opacity-50 ${
                tone === 'danger'
                  ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Trash2 className="h-3 w-3" />
              Delete
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`rounded-lg border border-slate-200 bg-white ${compact ? 'p-3' : 'p-4'}`}>
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <HardDrive className="h-3.5 w-3.5 text-slate-600" />
            <span>Storage &amp; Cleanup (Mobile / Offline)</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Live Monitor ka data sirf RAM me rehta hai — offline CSV candles yahan se jab chaho delete kar sakte ho.
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void refreshEstimate()}
            className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            title="Storage size refresh karo"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              title="Band karo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 text-xs font-mono tabular-nums border-b border-slate-200">
        <div>
          <div className="text-[10px] font-sans uppercase tracking-wide text-slate-500">Browser Storage</div>
          <div className="mt-0.5 font-semibold text-slate-900">
            {estimate ? `${estimate.usageMb.toFixed(2)} MB` : '—'}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-sans uppercase tracking-wide text-slate-500">Offline Candles</div>
          <div className="mt-0.5 font-semibold text-slate-900">
            {totalOfflineCandles.toLocaleString()}
          </div>
        </div>
        {onClearLiveRam && (
          <div>
            <div className="text-[10px] font-sans uppercase tracking-wide text-slate-500">Live RAM Bars</div>
            <div className="mt-0.5 font-semibold text-emerald-700">
              {liveRamBarCount.toLocaleString()}
            </div>
          </div>
        )}
      </div>

      <div className="pt-1">
        {onClearLiveRam && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 border-b border-slate-200">
            <div>
              <div className="text-xs font-semibold text-slate-900">Clear Live RAM Cache</div>
              <div className="text-[11px] text-slate-500">
                Screen par loaded live candles turant memory se hatao (offline CSV safe rahega).
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearLiveRam();
                setFeedback('Live RAM cache saaf ho gaya.');
              }}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              Clear RAM
            </button>
          </div>
        )}

        {renderConfirmButton(
          'CANDLES',
          'Delete All Offline Candles',
          'Saare CSV/sample candles delete honge. Study progress, Weak Areas aur demo trades safe rahenge.',
          'neutral'
        )}
        {renderConfirmButton(
          'TRADES',
          'Delete Saved Demo Trades',
          'Sirf demo trade history clear hogi.',
          'neutral'
        )}
        {renderConfirmButton(
          'MISTAKES',
          'Delete Quiz & Mapping Mistakes',
          'Mistake log aur weak-area history clear hogi.',
          'neutral'
        )}
        {renderConfirmButton(
          'ALL',
          'Reset Everything (Full Clean)',
          'Candles, trades, mistakes, aur progress sab reset ho jayega.',
          'danger'
        )}
      </div>

      {feedback && (
        <div className="mt-2 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800">
          {feedback}
        </div>
      )}
    </div>
  );
};
