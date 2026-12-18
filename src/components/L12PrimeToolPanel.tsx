import React, { useEffect, useRef, useState } from 'react';
import {
  ColorType,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts';
import { Lock } from 'lucide-react';
import type { PrimeToolAnalysis } from '../engine/l12PrimeTool';
import { formatIstChartTick, formatIstCrosshairTime, toIstShortLabel } from '../utils/istTime';

interface L12PrimeToolPanelProps {
  analysis: PrimeToolAnalysis;
  locked: boolean;
  lockReason?: string;
  timeframe: string;
}

/**
 * Lecture 12 GUARDEER PRIME · MODULE-1 · Tool 01 + Delta/Footprint Reference Inspector (Light Mode)
 * - Runs natively on OHLC candles (Cumulative Price Pressure + Candle-Direction Balance)
 * - Locked during L01–L11 naked price-action drills; unlocked in L12, Grand Synthesis, and Mode B Replay
 */
export const L12PrimeToolPanel: React.FC<L12PrimeToolPanelProps> = ({
  analysis,
  locked,
  lockReason,
  timeframe,
}) => {
  const [subTab, setSubTab] = useState<'TOOL_01' | 'DELTA_TABLE'>('TOOL_01');
  const topContainerRef = useRef<HTMLDivElement | null>(null);
  const botContainerRef = useRef<HTMLDivElement | null>(null);
  const topChartRef = useRef<IChartApi | null>(null);
  const botChartRef = useRef<IChartApi | null>(null);
  const topSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const topHistRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const botSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  useEffect(() => {
    if (locked || subTab !== 'TOOL_01') return;
    const topEl = topContainerRef.current;
    const botEl = botContainerRef.current;
    if (!topEl || !botEl) return;

    const baseOpts = (el: HTMLDivElement, h: number) => ({
      width: el.clientWidth,
      height: h,
      layout: {
        background: { type: ColorType.Solid, color: '#FFFFFF' },
        textColor: '#334155',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 10,
      },
      grid: {
        vertLines: { color: '#F1F5F9' },
        horzLines: { color: '#F1F5F9' },
      },
      rightPriceScale: { borderColor: '#CBD5E1' },
      localization: {
        timeFormatter: (time: Time) => formatIstCrosshairTime(time),
      },
      timeScale: {
        borderColor: '#CBD5E1',
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time: Time, tickMarkType: number) =>
          formatIstChartTick(time, tickMarkType),
      },
      crosshair: {
        vertLine: { color: '#64748B', style: LineStyle.Dashed },
        horzLine: { color: '#64748B', style: LineStyle.Dashed },
      },
    });

    const topChart = createChart(topEl, baseOpts(topEl, 118));
    const botChart = createChart(botEl, baseOpts(botEl, 108));

    const topHist = topChart.addSeries(HistogramSeries, {
      priceFormat: { type: 'price', precision: 1, minMove: 0.1 },
    });
    const topLine = topChart.addSeries(LineSeries, {
      color: '#2563EB',
      lineWidth: 2,
      priceLineVisible: true,
    });
    const botHist = botChart.addSeries(HistogramSeries, {
      priceFormat: { type: 'price', precision: 0, minMove: 1 },
    });

    topChartRef.current = topChart;
    botChartRef.current = botChart;
    topHistRef.current = topHist;
    topSeriesRef.current = topLine;
    botSeriesRef.current = botHist;

    const ro = new ResizeObserver(() => {
      if (topEl.clientWidth > 0) topChart.applyOptions({ width: topEl.clientWidth });
      if (botEl.clientWidth > 0) botChart.applyOptions({ width: botEl.clientWidth });
    });
    ro.observe(topEl);

    return () => {
      ro.disconnect();
      topChart.remove();
      botChart.remove();
      topChartRef.current = null;
      botChartRef.current = null;
      topSeriesRef.current = null;
      topHistRef.current = null;
      botSeriesRef.current = null;
    };
  }, [locked, subTab]);

  useEffect(() => {
    if (locked || subTab !== 'TOOL_01' || !topSeriesRef.current || !topHistRef.current || !botSeriesRef.current) return;
    const pts = analysis.points.slice(-110);

    topSeriesRef.current.setData(
      pts.map((p) => ({
        time: p.time as Time,
        value: p.cumulativePricePressure,
      }))
    );

    topHistRef.current.setData(
      pts.map((p) => ({
        time: p.time as Time,
        value: p.candlePressureDelta,
        color: p.candlePressureDelta >= 0 ? 'rgba(8,153,129,0.40)' : 'rgba(242,54,69,0.40)',
      }))
    );

    botSeriesRef.current.setData(
      pts.map((p) => ({
        time: p.time as Time,
        value: p.cumulativeDirectionBalance,
        color: p.directionVote >= 0 ? '#089981' : '#F23645',
      }))
    );

    topChartRef.current?.timeScale().fitContent();
    botChartRef.current?.timeScale().fitContent();
  }, [analysis, locked, subTab]);

  if (locked) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm shadow-xs">
        <div className="flex items-center gap-3">
          <Lock className="h-4 w-4 text-slate-500 shrink-0" />
          <div>
            <div className="font-medium text-slate-900">
              Lecture 12 Delta / Footprint / GUARDEER PRIME Tool 01 — Locked
            </div>
            <div className="text-xs text-slate-600 mt-0.5">
              {lockReason ??
                'L01–L11 ke naked price-action drills me ye tool locked rehta hai taaki aapki aankhein pehle raw IDM, BOS, CHoCH aur PoI seekh sakein. Lecture 12, Grand Synthesis aur Mode B Replay me ye khud unlock ho jata hai.'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const signalTone =
    analysis.signal === 'BUYER_TRAP_5A' || analysis.signal === 'SELL_TRAP_5B'
      ? 'text-amber-700'
      : analysis.signal === 'BULLISH_CONFLUENCE'
        ? 'text-emerald-700'
        : analysis.signal === 'BEARISH_CONFLUENCE'
          ? 'text-rose-700'
          : 'text-slate-600';

  const recentBars = analysis.points.slice(-8).reverse();

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-900">GUARDEER PRIME · Tool 01 (Delta / Pressure)</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="font-mono text-slate-600">XAUUSD {timeframe}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-slate-600">OHLC Structural Pressure (Bina fake CME volume ke)</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 rounded border border-slate-200 bg-white p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setSubTab('TOOL_01')}
              className={`rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                subTab === 'TOOL_01' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tool 01 Chart
            </button>
            <button
              type="button"
              onClick={() => setSubTab('DELTA_TABLE')}
              className={`rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                subTab === 'DELTA_TABLE' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Delta & Footprint Breakdown
            </button>
          </div>
          <div className={`text-xs font-semibold tabular-nums ${signalTone}`}>
            {analysis.signal.replace(/_/g, ' ')}
          </div>
        </div>
      </div>

      {subTab === 'TOOL_01' ? (
        <>
          {/* Top Panel: Cumulative Candle / Price Pressure */}
          <div className="px-3 pt-2 pb-1 bg-white">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-slate-800">Cumulative Candle / Price Pressure</span>
              <span className="text-slate-500">Body, close location, wick rejection aur range activity</span>
            </div>
            <div ref={topContainerRef} className="w-full" />
          </div>

          {/* Bottom Panel: Cumulative Candle-Direction Balance */}
          <div className="border-t border-slate-200 px-3 pt-2 pb-1 bg-white">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-medium text-slate-800">Cumulative Candle-Direction Balance</span>
              <span className="text-slate-500">Har closed candle = 1 direction vote (+1 Bull / -1 Bear)</span>
            </div>
            <div ref={botContainerRef} className="w-full" />
          </div>
        </>
      ) : (
        <div className="p-3.5 space-y-3 text-xs bg-white">
          <div className="rounded border border-slate-200 bg-slate-50 p-3 text-slate-700 leading-relaxed">
            <strong className="text-slate-900">Lecture 12 Delta Formula (Whiteboard 03:00):</strong>{' '}
            <span className="font-mono text-blue-700 font-semibold">Candle Delta = Ask/Buy Volume - Bid/Sell Volume</span>{' '}
            (Example: <span className="font-mono">1,900 - 2,300 = -400</span> contracts). Asli CME tick-by-tick Footprint ke liye CME Futures feed chahiye hoti hai; MT5 OHLC CSV par ye panel bina fake bid/ask banaye authentic <strong className="text-slate-900">OHLC Structural Pressure Delta</strong> aur <strong className="text-slate-900">Direction Vote</strong> dikhata hai.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono tabular-nums text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1.5 px-2">Candle Time (IST)</th>
                  <th className="py-1.5 px-2 text-right">Bar Pressure Delta</th>
                  <th className="py-1.5 px-2 text-right">Cum. Pressure</th>
                  <th className="py-1.5 px-2 text-right">Direction Vote</th>
                  <th className="py-1.5 px-2 text-right">Cum. Dir Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {recentBars.map((b) => (
                  <tr key={b.time}>
                    <td className="py-1.5 px-2 text-slate-700">
                      {toIstShortLabel(b.time)}
                    </td>
                    <td className={`py-1.5 px-2 text-right font-semibold ${b.candlePressureDelta >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {b.candlePressureDelta >= 0 ? '+' : ''}
                      {b.candlePressureDelta.toFixed(1)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-slate-900">
                      {b.cumulativePricePressure.toFixed(1)}
                    </td>
                    <td className={`py-1.5 px-2 text-right ${b.directionVote >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {b.directionVote > 0 ? '+1 (Bull)' : b.directionVote < 0 ? '-1 (Bear)' : '0'}
                    </td>
                    <td className="py-1.5 px-2 text-right text-slate-900">
                      {b.cumulativeDirectionBalance}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Exact Tool 01 Telemetry Footer */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 border-t border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-mono tabular-nums">
        <div>
          <div className="text-[10px] text-slate-500 font-sans">Canonical Pressure</div>
          <div className={analysis.canonicalPressure >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
            {analysis.canonicalPressure >= 0 ? '+' : ''}
            {analysis.canonicalPressure.toFixed(1)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 font-sans">Direction Balance</div>
          <div className={analysis.candleDirectionBalance >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
            {analysis.candleDirectionBalance >= 0 ? '+' : ''}
            {analysis.candleDirectionBalance}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 font-sans">Up Pressure</div>
          <div className="text-emerald-700 font-semibold">{analysis.upPressure.toFixed(1)}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 font-sans">Down Pressure</div>
          <div className="text-rose-600 font-semibold">{analysis.downPressure.toFixed(1)}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 font-sans">Up/Down Ratio</div>
          <div className="text-slate-900 font-semibold">{analysis.upDownRatio.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 font-sans">Canonical Candles</div>
          <div className="text-slate-900 font-semibold">{analysis.canonicalCandles}</div>
        </div>
      </div>

      <div className="border-t border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700">
        {analysis.signalSummary}
      </div>
    </div>
  );
};
