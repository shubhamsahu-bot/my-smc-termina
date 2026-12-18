import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type Logical,
  type SeriesMarker,
  type Time,
} from 'lightweight-charts';
import type {
  Candle,
  CandleStoryPoint,
  ChartDrawing,
  DrawingToolType,
  SimulatedTrade,
} from '../types/trading';
import type { SmcAnalysisResult } from '../engine/smcDetector';
import { formatIstChartTick, formatIstCrosshairTime } from '../utils/istTime';

export interface PostMortemChartOverlay {
  userDirection: 'LONG' | 'SHORT';
  userEntry: number;
  userSl: number;
  userTp: number;
  idealDirection?: 'LONG' | 'SHORT';
  idealEntry?: number;
  idealSl?: number;
  idealTp?: number;
}

export interface ChartSignalLine {
  price: number;
  label: string;
  color: string;
  dashed?: boolean;
  dotted?: boolean;
  width?: 1 | 2;
}

/**
 * Optional per-timeframe overlay filter (used by Live Mode so each of the 7
 * timeframes renders ONLY what the Speaker checks on that timeframe — zero clutter).
 * When omitted, every existing Terminal overlay renders identically to before.
 */
export interface ChartOverlayFilter {
  killzones?: boolean;
  pdhPdl?: boolean;
  dayOpen?: boolean;
  asiaRange?: boolean;
  swings?: boolean;
  idm?: boolean;
  bos?: boolean;
  choch?: boolean;
  sweeps?: boolean;
  liquidityPools?: boolean;
  fiboLevels?: boolean;
  oteBand?: boolean;
  ithItl?: boolean;
  sthStl?: boolean;
  zones?: boolean;
  maxZones?: number;
  maxSegments?: number;
  /** When true, only core OB/FVG/OF zones are shown (hides Breaker/VI/GAP/BPR noise on HTF) */
  onlyCoreZones?: boolean;
  zoneMt50?: boolean;
  autoPositionBox?: boolean;
  /** Optional live signal lines (Entry, SL, TP1, TP2, TP3) rendered directly on chart */
  signalLines?: ChartSignalLine[];
}

interface TradingChartCanvasProps {
  candles: Candle[];
  smc: SmcAnalysisResult;
  showSmcOverlay: boolean;
  /** Speaker auto-draw step level (0 = pure naked, 1..6 = progressive auto-draw) */
  autoDrawStepLevel?: number;
  /** Cumulative lecture level (1..12). L01..L11 unlock layers step-by-step; 12 / Practice shows ALL */
  maxLectureLevel?: number;
  /** Optional role-specific layer filter (defaults to showing all unlocked layers) */
  overlayFilter?: ChartOverlayFilter;
  /** 1 -> 2 -> 3 Visual Candle Story markers shown after answer */
  storyPoints?: CandleStoryPoint[];
  showStoryMarkers?: boolean;
  activeTool: DrawingToolType;
  drawings: ChartDrawing[];
  onAddDrawing: (drawing: ChartDrawing) => void;
  activeTrades: SimulatedTrade[];
  postMortemOverlay?: PostMortemChartOverlay | null;
  mistakeHighlightTime: number | null;
  liveCommentary?: string | null;
  emptyStateNode?: React.ReactNode;
  /** Increment to fit all loaded candles into view (e.g. after Show All) */
  fitAllSeq?: number;
  height?: number;
}

interface SwingNodeCoord {
  x: number;
  y: number;
  tag: 'HH' | 'HL' | 'LH' | 'LL' | 'IDM';
  status: 'CONFIRMED' | 'PENDING';
  isHighSide: boolean;
}

interface SvgOverlayData {
  plotWidth: number;
  plotHeight: number;
  killzones: Array<{ x1: number; x2: number; label: string; fill: string; textColor: string }>;
  oteBand: { x1: number; x2: number; y1: number; y2: number; y705: number | null } | null;
  swingWave: SwingNodeCoord[];
  zones: Array<{
    x1: number;
    x2: number;
    y1: number;
    y2: number;
    yMt50: number | null;
    fill: string;
    stroke: string;
    label: string;
    textColor: string;
  }>;
  segments: Array<{
    x1: number;
    x2: number;
    y: number;
    labelY?: number;
    stroke: string;
    dashed: boolean;
    dashArray?: string;
    label: string;
    kind: 'IDM' | 'IDM_PENDING' | 'BOS' | 'CHOCH' | 'SWEEP';
    originLabel?: string;
    isHighSide?: boolean;
    isConfirmedBreak?: boolean;
  }>;
  userZoneBoxes: Array<{
    id: string;
    x1: number;
    x2: number;
    y1: number;
    y2: number;
    fill: string;
    stroke: string;
    textColor: string;
    dashed: boolean;
    label: string;
  }>;
  draftBox: {
    x1: number;
    x2: number;
    y1: number;
    y2: number;
    tool: 'OB_BOX' | 'FVG_BOX';
    label: string;
  } | null;
  positionBox: {
    x1: number;
    x2: number;
    yEntry: number;
    ySl: number;
    yTp: number;
    isLong: boolean;
  } | null;
  userPositionBoxes: Array<{
    id: string;
    x1: number;
    x2: number;
    yEntry: number;
    ySl: number;
    yTp: number;
    isLong: boolean;
    entry: number;
    sl: number;
    tp: number;
    rrRatio: number;
    valid: boolean;
    label: string;
  }>;
}

export const TradingChartCanvas: React.FC<TradingChartCanvasProps> = ({
  candles,
  smc,
  showSmcOverlay,
  autoDrawStepLevel = 0,
  maxLectureLevel = 12,
  storyPoints = [],
  showStoryMarkers = false,
  activeTool,
  drawings,
  onAddDrawing,
  activeTrades,
  postMortemOverlay = null,
  overlayFilter,
  mistakeHighlightTime,
  emptyStateNode = null,
  fitAllSeq = 0,
  height = 460,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const markersPluginRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const activeToolRef = useRef<DrawingToolType>(activeTool);
  const onAddDrawingRef = useRef(onAddDrawing);
  const candlesRef = useRef<Candle[]>(candles);
  candlesRef.current = candles;
  const lastViewKeyRef = useRef<{ firstTime: number; len: number; dt: number }>({
    firstTime: 0,
    len: 0,
    dt: 0,
  });
  const [autoScaleEnabled, setAutoScaleEnabled] = useState<boolean>(false);
  const autoScaleEnabledRef = useRef<boolean>(false);
  autoScaleEnabledRef.current = autoScaleEnabled;

  const [boxDraft, setBoxDraft] = useState<{
    tool: 'OB_BOX' | 'FVG_BOX';
    price1: number;
    time1: number;
    hoverPrice: number;
    hoverTime: number;
  } | null>(null);
  const boxDraftRef = useRef(boxDraft);
  boxDraftRef.current = boxDraft;

  const [svgOverlay, setSvgOverlay] = useState<SvgOverlayData>({
    plotWidth: 0,
    plotHeight: height,
    killzones: [],
    oteBand: null,
    swingWave: [],
    zones: [],
    segments: [],
    userZoneBoxes: [],
    draftBox: null,
    positionBox: null,
    userPositionBoxes: [],
  });

  activeToolRef.current = activeTool;
  onAddDrawingRef.current = onAddDrawing;

  const effStep = showSmcOverlay ? 6 : autoDrawStepLevel;

  const recomputeOverlayRef = useRef<() => void>(() => {});

  const recomputeOverlay = useCallback(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    const el = containerRef.current;
    if (!chart || !series || !el || candles.length === 0) {
      setSvgOverlay((prev) => ({
        ...prev,
        killzones: [],
        oteBand: null,
        swingWave: [],
        zones: [],
        segments: [],
        userZoneBoxes: [],
        draftBox: null,
        positionBox: null,
        userPositionBoxes: [],
      }));
      return;
    }

    const totalW = el.clientWidth;
    let scaleW = 56;
    try {
      if (chart.panes().length === 0) return;
      scaleW = chart.priceScale('right').width();
    } catch {
      return;
    }
    const plotWidth = Math.max(100, totalW - scaleW);
    const plotHeight = Math.max(100, height - 28);
    const ts = chart.timeScale();
    const visLogical = ts.getVisibleLogicalRange();
    const timeToIdx = new Map<number, number>();
    for (let i = 0; i < candles.length; i++) {
      timeToIdx.set(candles[i].time, i);
    }

    const lastTime = candles[candles.length - 1].time;
    const lastXRaw = ts.timeToCoordinate(lastTime as Time);
    const rightEdgeX =
      lastXRaw !== null ? Math.min(plotWidth - 4, lastXRaw + 32) : plotWidth - 8;

    const coordX = (t: number): number | null => {
      const c = ts.timeToCoordinate(t as Time);
      if (c !== null && Number.isFinite(c)) return c;
      const idx = timeToIdx.get(t);
      if (idx !== undefined) {
        const lc = ts.logicalToCoordinate(idx as Logical);
        if (lc !== null && Number.isFinite(lc)) return lc;
        if (visLogical) {
          const spanBars = Math.max(1, visLogical.to - visLogical.from);
          return ((idx - visLogical.from) / spanBars) * plotWidth;
        }
      }
      if (t <= candles[0].time) return 0;
      return null;
    };

    const coordY = (p: number): number | null => {
      const c = series.priceToCoordinate(p);
      return c !== null && Number.isFinite(c) ? c : null;
    };

    // Step 1 (L10+): Killzone & Session Highlight Boxes
    const killzones: SvgOverlayData['killzones'] = [];
    if (maxLectureLevel >= 10 && effStep >= 1 && (overlayFilter?.killzones ?? true)) {
      for (const kz of smc.killzoneBoxes) {
        const x1 = coordX(kz.startTime) ?? 0;
        const x2 = coordX(kz.endTime) ?? rightEdgeX;
        if (x2 < 0 || x1 > plotWidth) continue;
        const clX1 = Math.max(0, x1);
        const clX2 = Math.min(plotWidth, Math.max(clX1 + 6, x2));
        if (kz.session === 'LONDON_KILLZONE') {
          killzones.push({
            x1: clX1,
            x2: clX2,
            label: 'LONDON KZ',
            fill: 'rgba(37, 99, 235, 0.06)',
            textColor: '#1D4ED8',
          });
        } else if (kz.session === 'NY_KILLZONE') {
          killzones.push({
            x1: clX1,
            x2: clX2,
            label: 'NY KZ',
            fill: 'rgba(8, 153, 129, 0.07)',
            textColor: '#047857',
          });
        } else if (kz.session === 'LONDON_CLOSE') {
          killzones.push({
            x1: clX1,
            x2: clX2,
            label: 'LDN CLOSE KZ',
            fill: 'rgba(13, 148, 136, 0.06)',
            textColor: '#0F766E',
          });
        } else if (kz.session === 'CBDR_330_8') {
          killzones.push({
            x1: clX1,
            x2: clX2,
            label: 'CBDR / 3:30–8',
            fill: 'rgba(124, 58, 237, 0.05)',
            textColor: '#6D28D9',
          });
        } else if (kz.session === 'ASIA') {
          killzones.push({
            x1: clX1,
            x2: clX2,
            label: 'ASIA RANGE',
            fill: 'rgba(100, 116, 139, 0.05)',
            textColor: '#475569',
          });
        }
      }
    }

    // Step 2 (L03+): Pullback & IDM Purple Dot + Dashed Horizontal Line (pending only when not yet swept)
    const segments: SvgOverlayData['segments'] = [];
    if (
      maxLectureLevel >= 3 &&
      effStep >= 2 &&
      (overlayFilter?.idm ?? true) &&
      !smc.idmTakenForCurrentLeg &&
      smc.nearestIdmPrice !== null &&
      smc.nearestIdmTime !== null
    ) {
      const yIdm = coordY(smc.nearestIdmPrice);
      const xIdm = coordX(smc.nearestIdmTime);
      if (yIdm !== null && xIdm !== null) {
        segments.push({
          x1: Math.max(4, xIdm),
          x2: rightEdgeX,
          y: yIdm,
          stroke: '#7C3AED',
          dashed: true,
          dashArray: '3 3',
          label: `IDM (Wait Sweep)`,
          kind: 'IDM_PENDING',
          originLabel: 'IDM',
          isHighSide: smc.bias === 'BEARISH',
        });
      }
    }

    // Step 2 (L02+): Clean HH / HL / HL? / LH / LL Swing Labels
    // L02 shows fractal turning points; L03+ shows confirmed vs pending structure labels
    const swingWave: SwingNodeCoord[] = [];
    if (maxLectureLevel >= 2 && effStep >= 2 && (overlayFilter?.swings ?? true)) {
      const sourceNodes =
        maxLectureLevel >= 3 && effStep >= 3
          ? smc.connectedSwingPath.filter((n) => n.tag !== 'IDM')
          : maxLectureLevel === 2
            ? smc.connectedSwingPath.filter((n) => n.tag !== 'IDM').slice(-6)
            : smc.connectedSwingPath.filter((n) => n.tag !== 'IDM' && n.status === 'PENDING').slice(-2);

      for (const n of sourceNodes) {
        const x = coordX(n.time);
        const y = coordY(n.price);
        if (x === null || y === null) continue;
        if (x < -10 || x > plotWidth + 10) continue;
        const isHighSide = n.side ? n.side === 'HIGH' : n.tag === 'HH' || n.tag === 'LH';
        swingWave.push({
          x,
          y,
          tag: n.tag,
          status: maxLectureLevel === 2 ? 'CONFIRMED' : n.status,
          isHighSide,
        });
      }
    }

    // Step 3 (L03+): Horizontal Dashed IDM / BOS / CHoCH / SWEEP Lines + Active Protected HL/LH CHoCH & BOS Target
    if (maxLectureLevel >= 3 && effStep >= 3) {
      const segLimit = overlayFilter?.maxSegments ?? 80;
      const visibleSegs = smc.structuralSegments.slice(-segLimit);
      for (const seg of visibleSegs) {
        const isSweep = seg.type.includes('SWEEP');
        const isChoch = seg.type.includes('CHOCH');
        const isIdm = seg.type === 'IDM';
        const isBos = !isSweep && !isChoch && !isIdm;
        if (isIdm && !(overlayFilter?.idm ?? true)) continue;
        if (isSweep && !(overlayFilter?.sweeps ?? true)) continue;
        if (isChoch && !(overlayFilter?.choch ?? true)) continue;
        if (isBos && !(overlayFilter?.bos ?? true)) continue;
        const y = coordY(seg.price);
        const x1Raw = coordX(seg.fromTime);
        const x2Raw = coordX(seg.toTime);
        if (y === null || x1Raw === null || x2Raw === null) continue;
        if (x2Raw < 4 || x1Raw > plotWidth) continue;
        const x1 = Math.max(4, x1Raw);
        const x2 = Math.min(plotWidth - 2, Math.max(x1 + 14, x2Raw));
        const segW = x2 - x1;

        let displayLabel = seg.label;
        if (isIdm) {
          displayLabel =
            segW >= 155
              ? seg.label
              : segW >= 78
                ? 'IDM taken'
                : 'IDM ✓';
        } else if (isChoch) {
          if (segW < 92) {
            displayLabel = seg.type === 'CHOCH_BULL' ? 'CHoCH ↑ (BC)' : 'CHoCH ↓ (BC)';
          } else if (segW < 175) {
            displayLabel =
              seg.type === 'CHOCH_BULL' ? 'CHoCH ↑ · Body Close' : 'CHoCH ↓ · Body Close';
          }
        }

        segments.push({
          x1,
          x2,
          y,
          stroke: isIdm ? '#7C3AED' : isSweep ? '#D97706' : isChoch ? '#EA580C' : '#2563EB',
          dashed: true,
          dashArray: isSweep ? '2 3' : isIdm ? '3 3' : '5 3',
          label: displayLabel,
          kind: isIdm ? 'IDM' : isSweep ? 'SWEEP' : isChoch ? 'CHOCH' : 'BOS',
          originLabel: isIdm && segW >= 95 && x1Raw >= 4 ? 'IDM' : undefined,
          isConfirmedBreak: isChoch || (!isIdm && !isSweep),
          isHighSide:
            seg.type === 'IDM'
              ? seg.label.includes('LL')
              : seg.type === 'BOS_BULL' || seg.type === 'CHOCH_BULL' || seg.type === 'SWEEP_HIGH',
        });
      }

      // Render Active Protected HL/LH (CHoCH Boundary) if not already broken cleanly by a historical CHoCH segment at the exact same level
      if ((overlayFilter?.choch ?? true) && smc.chochBoundaryPrice !== null && smc.chochBoundaryTime !== null) {
        const yChoch = coordY(smc.chochBoundaryPrice);
        const xChoch = coordX(smc.chochBoundaryTime);
        const alreadyBrokenHere = visibleSegs.some(
          (s) => s.type.startsWith('CHOCH_') && Math.abs(s.price - smc.chochBoundaryPrice!) < 0.05 && s.fromTime === smc.chochBoundaryTime
        );
        if (yChoch !== null && xChoch !== null && !alreadyBrokenHere && xChoch < rightEdgeX - 8) {
          const isHl = smc.chochBoundaryTag === 'HL';
          segments.push({
            x1: Math.max(4, xChoch),
            x2: rightEdgeX,
            y: yChoch,
            stroke: '#EA580C',
            dashed: true,
            dashArray: '4 4',
            label: `${smc.chochBoundaryTag ?? (isHl ? 'HL' : 'LH')} → CHoCH (Body Close) ${smc.chochBoundaryPrice.toFixed(2)}`,
            kind: 'CHOCH',
            isConfirmedBreak: false,
            isHighSide: !isHl,
          });
        }
      }

      // Render Active Confirmed HH/LL (BOS Target) if IDM was taken and waiting for BOS body close
      if ((overlayFilter?.bos ?? true) && smc.idmTakenForCurrentLeg && smc.confirmedExtremePrice !== null && smc.confirmedExtremeTime !== null) {
        const yBos = coordY(smc.confirmedExtremePrice);
        const xBos = coordX(smc.confirmedExtremeTime);
        if (yBos !== null && xBos !== null && xBos < rightEdgeX - 8) {
          const isHh = smc.confirmedExtremeTag === 'HH';
          segments.push({
            x1: Math.max(4, xBos),
            x2: rightEdgeX,
            y: yBos,
            stroke: '#2563EB',
            dashed: true,
            dashArray: '4 4',
            label: `${smc.confirmedExtremeTag ?? (isHh ? 'HH' : 'LL')} (BOS ${smc.confirmedExtremePrice.toFixed(2)})`,
            kind: 'BOS',
            isHighSide: isHh,
          });
        }
      }

      // L05+ EQH / EQL Liquidity Pools
      if (maxLectureLevel >= 5 && (overlayFilter?.liquidityPools ?? true)) {
        for (const pool of smc.liquidityPools) {
          const yPool = coordY(pool.price);
          const xPool = coordX(pool.fromTime);
          if (yPool === null || xPool === null) continue;
          segments.push({
            x1: Math.max(4, xPool),
            x2: rightEdgeX,
            y: yPool,
            stroke: '#B45309',
            dashed: true,
            dashArray: '2 3',
            label: `${pool.type} ${pool.price.toFixed(2)}`,
            kind: 'SWEEP',
            isHighSide: pool.type === 'EQH',
          });
        }
      }
    }

    // De-conflict overlapping segment labels against BOTH other segments AND swingWave labels (prevents SWEECHoCH collision!)
    const placedLabelBoxes: Array<{ xMin: number; xMax: number; y: number }> = swingWave.map((pt) => {
      const clampedX = Math.min(plotWidth - 26, Math.max(12, pt.x));
      let yLabel = pt.isHighSide ? Math.max(20, pt.y - 8) : Math.min(plotHeight - 6, pt.y + 13);
      if (clampedX > plotWidth - 225 && yLabel < 38) {
        yLabel = Math.min(plotHeight - 6, Math.max(38, pt.y + 14));
      }
      return { xMin: clampedX - 18, xMax: clampedX + 18, y: yLabel };
    });

    for (const seg of segments) {
      const isIdmSeg = seg.kind === 'IDM' || seg.kind === 'IDM_PENDING';
      const isSweepSeg = seg.kind === 'SWEEP';
      const midX = (seg.x1 + seg.x2) / 2;
      const lx = isIdmSeg
        ? Math.min(plotWidth - 10, Math.max(seg.x1 + 24, seg.x2 - 4))
        : isSweepSeg
          ? Math.min(plotWidth - 46, Math.max(34, seg.x2 - Math.min(54, (seg.x2 - seg.x1) * 0.25)))
          : Math.min(plotWidth - 46, Math.max(34, midX));
      const estW = Math.max(66, seg.label.length * 7.6 + 18);
      const xMin = isIdmSeg ? lx - estW : lx - estW / 2;
      const xMax = isIdmSeg ? lx : lx + estW / 2;

      let candidateY = isIdmSeg
        ? seg.isHighSide
          ? Math.min(plotHeight - 6, seg.y + 12)
          : Math.max(20, seg.y - 6)
        : isSweepSeg
          ? Math.min(plotHeight - 6, seg.y + 13)
          : Math.max(20, seg.y - 7);

      // Avoid top-right Auto-Scale / Reset View buttons
      if (xMax > plotWidth - 225 && candidateY < 38) {
        candidateY = Math.min(plotHeight - 6, Math.max(40, seg.y + 14));
      }

      const offsets = isSweepSeg ? [0, 14, -18, 28, -30] : [0, -14, 15, -28, 28];
      for (const off of offsets) {
        const testY = Math.max(18, Math.min(plotHeight - 6, candidateY + off));
        const collides = placedLabelBoxes.some(
          (b) => Math.abs(b.y - testY) < 14 && !(xMax < b.xMin - 6 || xMin > b.xMax + 6)
        );
        if (!collides) {
          candidateY = testY;
          break;
        }
      }
      seg.labelY = candidateY;
      placedLabelBoxes.push({ xMin, xMax, y: candidateY });
    }

    // Step 4 (L10+): Active-Leg Fibo OTE (0.618 - 0.705 - 0.79) Band (Fibo 0/0.5/1 unlocks at L07 via priceLines)
    let oteBand: SvgOverlayData['oteBand'] = null;
    if (maxLectureLevel >= 10 && effStep >= 4 && (overlayFilter?.oteBand ?? true)) {
      const y62 = coordY(smc.ote62);
      const y705 = coordY(smc.ote705);
      const y79 = coordY(smc.ote79);
      const x1 = Math.max(0, coordX(smc.dealingRangeStartTime) ?? 40);
      if (y62 !== null && y79 !== null) {
        oteBand = {
          x1,
          x2: rightEdgeX,
          y1: Math.min(y62, y79),
          y2: Math.max(y62, y79),
          y705,
        };
      }
    }

    // Step 5 (L04+ Cumulative Zone Unlock): OB/FVG/OF (L04), VI/GAP+50%MT (L06), Breaker/Mitigation/Rejection/Reclaimed (L07), BPR (L08)
    const zones: SvgOverlayData['zones'] = [];
    if (maxLectureLevel >= 4 && effStep >= 5 && (overlayFilter?.zones ?? true)) {
      const onlyCore = overlayFilter?.onlyCoreZones ?? false;
      const filteredZones = smc.untappedZones.filter((z) => {
        if (
          z.kind === 'BULL_OB' ||
          z.kind === 'BEAR_OB' ||
          z.kind === 'BULL_OF' ||
          z.kind === 'BEAR_OF' ||
          z.kind === 'BULL_FVG' ||
          z.kind === 'BEAR_FVG'
        ) {
          return maxLectureLevel >= 4;
        }
        if (onlyCore) return false;
        if (z.kind === 'BULL_VI' || z.kind === 'BEAR_VI' || z.kind === 'BULL_GAP' || z.kind === 'BEAR_GAP') {
          return maxLectureLevel >= 6;
        }
        if (
          z.kind.includes('BREAKER') ||
          z.kind.includes('MITIGATION') ||
          z.kind.includes('REJECTION') ||
          z.kind.includes('RECLAIMED')
        ) {
          return maxLectureLevel >= 7;
        }
        if (z.kind === 'BPR') {
          return maxLectureLevel >= 8;
        }
        return true;
      });

      const maxZones = overlayFilter?.maxZones ?? 6;
      for (const z of filteredZones.slice(0, maxZones)) {
        const yTop = coordY(z.top);
        const yBot = coordY(z.bottom);
        const yMt50 = coordY(z.mt50);
        const xStart = coordX(z.time);
        if (yTop === null || yBot === null || xStart === null) continue;
        const isBpr = z.kind === 'BPR';
        const isBull = z.kind.startsWith('BULL');
        const isBreaker = z.kind.includes('BREAKER') || z.kind.includes('MITIGATION') || z.kind.includes('RECLAIMED');
        const isOb =
          z.kind.endsWith('OB') ||
          z.kind.endsWith('OF') ||
          z.kind.includes('REJECTION') ||
          z.kind.endsWith('VI');
        const showMtLine =
          (overlayFilter?.zoneMt50 ?? true) && maxLectureLevel >= 6 && (isOb || isBreaker || z.kind.endsWith('GAP'));
        const rolePrefix =
          z.role === 'DECISIONAL' ? 'DECISIONAL · ' : z.role === 'EXTREME' ? 'EXTREME · ' : '';
        zones.push({
          x1: Math.max(0, xStart),
          x2: rightEdgeX,
          y1: Math.min(yTop, yBot),
          y2: Math.max(yTop, yBot),
          yMt50: showMtLine ? yMt50 : null,
          fill: isBpr
            ? 'rgba(124, 58, 237, 0.13)'
            : isBreaker
              ? 'rgba(234, 88, 12, 0.13)'
              : isBull
                ? isOb
                  ? 'rgba(8, 153, 129, 0.14)'
                  : 'rgba(37, 99, 235, 0.10)'
                : isOb
                  ? 'rgba(242, 54, 69, 0.14)'
                  : 'rgba(217, 119, 6, 0.11)',
          stroke: isBpr
            ? '#7C3AED'
            : isBreaker
              ? '#EA580C'
              : isBull
                ? isOb
                  ? '#089981'
                  : '#2563EB'
                : isOb
                  ? '#F23645'
                  : '#D97706',
          label: `${rolePrefix}${z.kind.replace(/_/g, ' ')}`,
          textColor: isBpr
            ? '#5B21B6'
            : isBreaker
              ? '#9A3412'
              : isBull
                ? isOb
                  ? '#065F46'
                  : '#1E40AF'
                : isOb
                  ? '#9F1239'
                  : '#92400E',
        });
      }
    }

    // Step 6 (L12 / Practice Mode): Long/Short RR Position Tool projection box (when no open trade exists on chart)
    let positionBox: SvgOverlayData['positionBox'] = null;
    if ((overlayFilter?.autoPositionBox ?? true) && maxLectureLevel >= 12 && effStep >= 6 && activeTrades.every((t) => t.status === 'CLOSED')) {
      const last = candles[candles.length - 1];
      const isLong = smc.bias !== 'BEARISH';
      const span = Math.max(1.8, (smc.dealingRangeHigh - smc.dealingRangeLow) * 0.14);
      const slDist = Math.min(6, Math.max(1.5, Number(span.toFixed(2))));
      const entryP = last.close;
      const slP = isLong ? entryP - slDist : entryP + slDist;
      const tpP = isLong ? entryP + slDist * 3 : entryP - slDist * 3;
      const yEntry = coordY(entryP);
      const ySl = coordY(slP);
      const yTp = coordY(tpP);
      const x1 = lastXRaw ?? Math.max(0, rightEdgeX - 42);
      if (yEntry !== null && ySl !== null && yTp !== null) {
        positionBox = {
          x1,
          x2: Math.min(plotWidth - 2, x1 + 48),
          yEntry,
          ySl,
          yTp,
          isLong,
        };
      }
    }

    // User-placed interactive Position Boxes (LONG_POS / SHORT_POS with Entry, SL, TP, RR)
    const userPositionBoxes: SvgOverlayData['userPositionBoxes'] = [];
    for (const d of drawings) {
      if ((d.tool === 'LONG_POS' || d.tool === 'SHORT_POS') && d.price2 !== undefined && d.tpPrice !== undefined) {
        const yEntry = coordY(d.price);
        const ySl = coordY(d.price2);
        const yTp = coordY(d.tpPrice);
        if (yEntry === null || ySl === null || yTp === null) continue;
        const startX = (d.time ? coordX(d.time) : null) ?? lastXRaw ?? Math.max(24, rightEdgeX - 68);
        const endX = d.endTime
          ? coordX(d.endTime) ?? Math.min(plotWidth - 6, startX + 86)
          : Math.min(plotWidth - 6, Math.max(startX + 64, rightEdgeX + 26));
        const clX1 = Math.max(4, Math.min(plotWidth - 52, startX));
        const clX2 = Math.min(plotWidth - 4, Math.max(clX1 + 54, endX));
        const risk = Math.abs(d.price - d.price2);
        const reward = Math.abs(d.tpPrice - d.price);
        const rr = d.rrRatio ?? (risk > 0.01 ? Number((reward / risk).toFixed(2)) : 3.0);
        userPositionBoxes.push({
          id: d.id,
          x1: clX1,
          x2: clX2,
          yEntry,
          ySl,
          yTp,
          isLong: d.tool === 'LONG_POS',
          entry: d.price,
          sl: d.price2,
          tp: d.tpPrice,
          rrRatio: rr,
          valid: d.isValid !== false,
          label: d.label,
        });
      }
    }

    // User-drawn 2-click OB / FVG Zone Rectangles (and suggested ghost target boxes)
    const userZoneBoxes: SvgOverlayData['userZoneBoxes'] = [];
    for (const d of drawings) {
      if ((d.tool === 'OB_BOX' || d.tool === 'FVG_BOX') && d.price2 !== undefined) {
        const yA = coordY(Math.max(d.price, d.price2));
        const yB = coordY(Math.min(d.price, d.price2));
        if (yA === null || yB === null) continue;
        const startXRaw = d.time ? coordX(d.time) : null;
        const endXRaw = d.endTime ? coordX(d.endTime) : null;
        const x1Raw = startXRaw ?? Math.max(12, rightEdgeX - 110);
        const x2Raw = d.isSuggestedGhost
          ? rightEdgeX
          : endXRaw !== null
            ? Math.max(x1Raw + 28, endXRaw)
            : rightEdgeX;
        if (x2Raw < 0 || x1Raw > plotWidth) continue;
        const clX1 = Math.max(2, x1Raw);
        const clX2 = Math.min(plotWidth - 2, Math.max(clX1 + 24, x2Raw));
        const isOb = d.tool === 'OB_BOX';
        const isGhost = Boolean(d.isSuggestedGhost);
        const isValid = d.isValid !== false;
        const stroke = isGhost
          ? '#16A34A'
          : !isValid
            ? '#F23645'
            : isOb
              ? '#2563EB'
              : '#089981';
        const fill = isGhost
          ? 'rgba(22, 163, 74, 0.14)'
          : !isValid
            ? 'rgba(242, 54, 69, 0.12)'
            : isOb
              ? 'rgba(37, 99, 235, 0.16)'
              : 'rgba(8, 153, 129, 0.16)';
        const textColor = isGhost
          ? '#166534'
          : !isValid
            ? '#9F1239'
            : isOb
              ? '#1E40AF'
              : '#065F46';
        userZoneBoxes.push({
          id: d.id,
          x1: clX1,
          x2: clX2,
          y1: Math.min(yA, yB),
          y2: Math.max(yA, yB),
          fill,
          stroke,
          textColor,
          dashed: isGhost || !isValid,
          label: d.label,
        });
      }
    }

    // Live 2-click draft preview box for OB_BOX / FVG_BOX
    let draftBox: SvgOverlayData['draftBox'] = null;
    const activeDraft = boxDraftRef.current;
    if (activeDraft) {
      const y1 = coordY(Math.max(activeDraft.price1, activeDraft.hoverPrice));
      const y2 = coordY(Math.min(activeDraft.price1, activeDraft.hoverPrice));
      const xA = coordX(activeDraft.time1) ?? Math.max(20, rightEdgeX - 80);
      const xB = coordX(activeDraft.hoverTime) ?? Math.min(plotWidth - 10, xA + 60);
      if (y1 !== null && y2 !== null) {
        const hi = Math.max(activeDraft.price1, activeDraft.hoverPrice).toFixed(2);
        const lo = Math.min(activeDraft.price1, activeDraft.hoverPrice).toFixed(2);
        draftBox = {
          x1: Math.max(2, Math.min(xA, xB)),
          x2: Math.min(plotWidth - 2, Math.max(Math.max(xA, xB), Math.min(xA, xB) + 18)),
          y1: Math.min(y1, y2),
          y2: Math.max(Math.max(y1, y2), Math.min(y1, y2) + 6),
          tool: activeDraft.tool,
          label: `${activeDraft.tool === 'OB_BOX' ? 'OB' : 'FVG'} ${lo}–${hi}`,
        };
      }
    }

    setSvgOverlay({
      plotWidth,
      plotHeight,
      killzones,
      oteBand,
      swingWave,
      zones,
      segments,
      userZoneBoxes,
      draftBox,
      positionBox,
      userPositionBoxes,
    });
  }, [candles, smc, effStep, maxLectureLevel, overlayFilter, activeTrades, drawings, height]);

  recomputeOverlayRef.current = recomputeOverlay;

  // Initialize Classic TradingView Light-Mode Lightweight Charts v5 instance
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: '#FFFFFF' },
        textColor: '#334155',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: '#F1F5F9' },
        horzLines: { color: '#F1F5F9' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#64748B', width: 1, style: LineStyle.Dashed },
        horzLine: { color: '#64748B', width: 1, style: LineStyle.Dashed },
      },
      rightPriceScale: {
        borderColor: '#CBD5E1',
        autoScale: false,
        scaleMargins: { top: 0.1, bottom: 0.12 },
      },
      localization: {
        timeFormatter: (time: Time) => formatIstCrosshairTime(time),
      },
      timeScale: {
        borderColor: '#CBD5E1',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 10,
        tickMarkFormatter: (time: Time, tickMarkType: number) =>
          formatIstChartTick(time, tickMarkType),
      },
      handleScale: {
        axisPressedMouseMove: { time: true, price: true },
        axisDoubleClickReset: { time: true, price: true },
        mouseWheel: true,
        pinch: true,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#089981',
      downColor: '#F23645',
      borderUpColor: '#089981',
      borderDownColor: '#F23645',
      wickUpColor: '#089981',
      wickDownColor: '#F23645',
      priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
    });

    const markersPlugin = createSeriesMarkers(series, []);

    chart.subscribeCrosshairMove((param) => {
      const draft = boxDraftRef.current;
      if (!draft || !param.point) return;
      const hoverP = series.coordinateToPrice(param.point.y);
      if (hoverP === null || !Number.isFinite(hoverP)) return;
      const hoverT =
        typeof param.time === 'number' ? param.time : draft.hoverTime;
      boxDraftRef.current = {
        ...draft,
        hoverPrice: Number(hoverP.toFixed(2)),
        hoverTime: hoverT,
      };
      window.requestAnimationFrame(() => recomputeOverlayRef.current());
    });

    chart.subscribeClick((param) => {
      const tool = activeToolRef.current;
      if (tool === 'NONE' || !param.point) return;
      const price = series.coordinateToPrice(param.point.y);
      if (price === null || !Number.isFinite(price)) return;

      const rounded = Number(price.toFixed(2));
      const curCandles = candlesRef.current;
      const fallbackTime = curCandles[curCandles.length - 1]?.time ?? 0;
      const timeVal = typeof param.time === 'number' ? param.time : fallbackTime || undefined;

      // 2-click rectangle drawing for OB_BOX and FVG_BOX
      if (tool === 'OB_BOX' || tool === 'FVG_BOX') {
        const draft = boxDraftRef.current;
        if (!draft || draft.tool !== tool) {
          const nextDraft = {
            tool,
            price1: rounded,
            time1: timeVal ?? fallbackTime,
            hoverPrice: rounded,
            hoverTime: timeVal ?? fallbackTime,
          };
          boxDraftRef.current = nextDraft;
          setBoxDraft(nextDraft);
          window.requestAnimationFrame(() => recomputeOverlayRef.current());
          return;
        }
        const top = Math.max(draft.price1, rounded);
        const bottom = Math.min(draft.price1, rounded);
        const t2 = timeVal ?? draft.hoverTime ?? fallbackTime;
        const startT = Math.min(draft.time1, t2);
        const endT = Math.max(draft.time1, t2);
        boxDraftRef.current = null;
        setBoxDraft(null);
        const isBox = top - bottom >= 0.05;
        onAddDrawingRef.current({
          id: `drw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          tool,
          price: isBox ? top : rounded,
          price2: isBox ? bottom : undefined,
          time: startT || undefined,
          endTime: isBox && endT > startT ? endT : undefined,
          label: isBox
            ? `${tool === 'OB_BOX' ? 'OB Box' : 'FVG Box'} ${bottom.toFixed(2)}–${top.toFixed(2)}`
            : `${tool === 'OB_BOX' ? 'Untapped OB' : 'FVG Zone'} ${rounded}`,
          color: tool === 'OB_BOX' ? '#2563EB' : '#089981',
        });
        window.requestAnimationFrame(() => recomputeOverlayRef.current());
        return;
      }

      const labelMap: Record<Exclude<DrawingToolType, 'NONE' | 'OB_BOX' | 'FVG_BOX'>, { label: string; color: string }> = {
        HLINE: { label: `H-Line ${rounded}`, color: '#334155' },
        FIBO_50: { label: `Fibo 50% Eq ${rounded}`, color: '#D97706' },
        LONG_POS: { label: `Long Entry ${rounded}`, color: '#089981' },
        SHORT_POS: { label: `Short Entry ${rounded}`, color: '#F23645' },
        IDM_MARK: { label: `IDM ${rounded}`, color: '#D97706' },
        BOS_MARK: { label: `BOS ${rounded}`, color: '#2563EB' },
        CHOCH_MARK: { label: `CHoCH ${rounded}`, color: '#7C3AED' },
        SWEEP_MARK: { label: `Sweep ${rounded}`, color: '#EA580C' },
      };

      const meta = labelMap[tool];
      onAddDrawingRef.current({
        id: `drw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tool,
        price: rounded,
        time: timeVal,
        label: meta.label,
        color: meta.color,
      });
    });

    chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      window.requestAnimationFrame(() => recomputeOverlayRef.current());
    });

    chartRef.current = chart;
    seriesRef.current = series;
    markersPluginRef.current = markersPlugin;

    const onPointerMoveResync = (e: PointerEvent) => {
      if (e.buttons > 0) {
        window.requestAnimationFrame(() => recomputeOverlayRef.current());
      }
    };
    const onPointerUpResync = () => {
      window.requestAnimationFrame(() => recomputeOverlayRef.current());
    };
    const onWheelResync = () => {
      window.requestAnimationFrame(() => recomputeOverlayRef.current());
    };
    el.addEventListener('pointermove', onPointerMoveResync);
    el.addEventListener('pointerup', onPointerUpResync);
    el.addEventListener('wheel', onWheelResync, { passive: true });

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w > 0) {
          chart.applyOptions({ width: w });
          window.requestAnimationFrame(() => recomputeOverlayRef.current());
        }
      }
    });
    ro.observe(el);

    return () => {
      el.removeEventListener('pointermove', onPointerMoveResync);
      el.removeEventListener('pointerup', onPointerUpResync);
      el.removeEventListener('wheel', onWheelResync);
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      markersPluginRef.current = null;
    };
  }, [height]);

  const applyRightAutoScaleSafe = useCallback((chart: IChartApi | null, autoScale: boolean) => {
    if (!chart || chartRef.current !== chart || !seriesRef.current) return;
    try {
      if (chart.panes().length > 0) {
        chart.priceScale('right').applyOptions({ autoScale });
      }
    } catch {
      // Ignore disposed chart / missing pane during React lifecycle transitions
    }
  }, []);

  // Sync Auto-Scale toggle dynamically (default OFF so user has 100% free Y-axis control)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || candles.length === 0) return;
    applyRightAutoScaleSafe(chart, autoScaleEnabled);
    const raf = window.requestAnimationFrame(() => recomputeOverlayRef.current());
    return () => window.cancelAnimationFrame(raf);
  }, [autoScaleEnabled, candles.length, applyRightAutoScaleSafe]);

  // Clear active 2-click box draft when tool changes or Escape is pressed
  useEffect(() => {
    if (activeTool !== 'OB_BOX' && activeTool !== 'FVG_BOX' && boxDraftRef.current) {
      boxDraftRef.current = null;
      setBoxDraft(null);
      window.requestAnimationFrame(() => recomputeOverlayRef.current());
    }
  }, [activeTool]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && boxDraftRef.current) {
        boxDraftRef.current = null;
        setBoxDraft(null);
        window.requestAnimationFrame(() => recomputeOverlayRef.current());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleResetChartView = useCallback(() => {
    const chart = chartRef.current;
    if (!chart || chartRef.current !== chart || candles.length === 0) return;
    applyRightAutoScaleSafe(chart, true);
    try {
      if (candles.length < 15) {
        chart.timeScale().setVisibleLogicalRange({
          from: -2,
          to: Math.max(12, candles.length + 10),
        });
      } else {
        const visibleCount = Math.min(candles.length, 125);
        chart.timeScale().setVisibleLogicalRange({
          from: Math.max(0, candles.length - visibleCount),
          to: candles.length + 7,
        });
      }
    } catch {
      return;
    }
    window.requestAnimationFrame(() => {
      if (chartRef.current !== chart) return;
      if (!autoScaleEnabledRef.current) {
        applyRightAutoScaleSafe(chart, false);
      }
      recomputeOverlayRef.current();
    });
  }, [candles.length, applyRightAutoScaleSafe]);

  // Update visible candles (strictly zero-lookahead slice passed from parent)
  // Supports 0-candle empty state and 1-candle-by-1-candle replay cleanly.
  useEffect(() => {
    const series = seriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart) return;

    const formatted = candles.map((c) => ({
      time: c.time as Time,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));
    series.setData(formatted);

    let innerRaf = 0;
    if (formatted.length === 0) {
      lastViewKeyRef.current = { firstTime: 0, len: 0, dt: 0 };
    } else {
      const firstTime = candles[0].time;
      const dt = candles.length > 1 ? candles[1].time - candles[0].time : 0;
      const prev = lastViewKeyRef.current;
      const isTfChanged = prev.dt > 0 && dt > 0 && Math.abs(dt - prev.dt) > 30;
      const isResetToStart = formatted.length <= 2 && prev.len > formatted.length;
      const isEarlyGrowth = formatted.length <= 6 && prev.len < formatted.length;
      const isInitialOrNewDataset =
        prev.len === 0 ||
        isTfChanged ||
        isResetToStart ||
        isEarlyGrowth ||
        Math.abs(formatted.length - prev.len) > 12 ||
        firstTime !== prev.firstTime;

      if (isInitialOrNewDataset) {
        applyRightAutoScaleSafe(chart, true);
        try {
          if (formatted.length < 15) {
            chart.timeScale().setVisibleLogicalRange({
              from: -2,
              to: Math.max(12, formatted.length + 10),
            });
          } else {
            const visibleCount = Math.min(formatted.length, 125);
            chart.timeScale().setVisibleLogicalRange({
              from: Math.max(0, formatted.length - visibleCount),
              to: formatted.length + 7,
            });
          }
        } catch {
          // Ignore if unmounted mid-update
        }
        innerRaf = window.requestAnimationFrame(() => {
          if (chartRef.current !== chart) return;
          if (!autoScaleEnabledRef.current) {
            applyRightAutoScaleSafe(chart, false);
          }
          recomputeOverlayRef.current();
        });
      }
      lastViewKeyRef.current = { firstTime, len: formatted.length, dt };
    }
    const raf = window.requestAnimationFrame(() => recomputeOverlayRef.current());
    const tmr = window.setTimeout(() => recomputeOverlayRef.current(), 45);
    return () => {
      if (innerRaf) window.cancelAnimationFrame(innerRaf);
      window.cancelAnimationFrame(raf);
      window.clearTimeout(tmr);
    };
  }, [candles, recomputeOverlay, applyRightAutoScaleSafe]);

  // Fit all currently loaded candles into view when parent increments fitAllSeq (e.g. Show All / Fit All)
  useEffect(() => {
    if (!fitAllSeq) return;
    const chart = chartRef.current;
    if (!chart || candlesRef.current.length === 0) return;
    applyRightAutoScaleSafe(chart, true);
    try {
      chart.timeScale().fitContent();
    } catch {
      // ignore if chart unmounted
    }
    const raf = window.requestAnimationFrame(() => recomputeOverlayRef.current());
    return () => window.cancelAnimationFrame(raf);
  }, [fitAllSeq, applyRightAutoScaleSafe]);

  // Sync Markers & Price Lines (Speaker auto-draw steps, user drawings, trades, story [1]->[2]->[3], mistake)
  useEffect(() => {
    const series = seriesRef.current;
    const markersPlugin = markersPluginRef.current;
    if (!series || !markersPlugin) return;

    for (const pl of priceLinesRef.current) {
      series.removePriceLine(pl);
    }
    priceLinesRef.current = [];

    const addLine = (opts: {
      price: number;
      color: string;
      lineWidth?: 1 | 2 | 3 | 4;
      lineStyle?: LineStyle;
      title: string;
    }) => {
      const pl = series.createPriceLine({
        price: opts.price,
        color: opts.color,
        lineWidth: opts.lineWidth ?? 1,
        lineStyle: opts.lineStyle ?? LineStyle.Solid,
        axisLabelVisible: true,
        title: opts.title,
      });
      priceLinesRef.current.push(pl);
    };

    // 1. User-drawn interactive tools
    for (const d of drawings) {
      if ((d.tool === 'LONG_POS' || d.tool === 'SHORT_POS') && d.price2 !== undefined && d.tpPrice !== undefined) {
        addLine({
          price: d.price,
          color: d.isValid === false ? '#F23645' : '#0F172A',
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          title: `${d.tool === 'LONG_POS' ? 'ENTRY BUY' : 'ENTRY SELL'} (${d.price.toFixed(2)})`,
        });
        addLine({
          price: d.price2,
          color: '#F23645',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          title: `SL (${d.price2.toFixed(2)})`,
        });
        addLine({
          price: d.tpPrice,
          color: '#089981',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          title: `TP 1:${d.rrRatio ?? 3} (${d.tpPrice.toFixed(2)})`,
        });
        continue;
      }
      if ((d.tool === 'OB_BOX' || d.tool === 'FVG_BOX') && d.price2 !== undefined) {
        // Rendered as a true 2-point rectangle in the synchronized SVG layer
        continue;
      }
      addLine({
        price: d.price,
        color: d.color,
        lineWidth: d.tool === 'FIBO_50' || d.tool === 'OB_BOX' ? 2 : 1,
        lineStyle:
          d.tool === 'FIBO_50' || d.tool === 'IDM_MARK'
            ? LineStyle.Dashed
            : d.tool === 'SWEEP_MARK'
              ? LineStyle.Dotted
              : LineStyle.Solid,
        title: d.label,
      });
    }

    // 2. Cumulative Speaker Auto-Draw Price Lines (gated by maxLectureLevel L01..L12 & effStep 1..6)
    const markers: SeriesMarker<Time>[] = [];

    if (maxLectureLevel >= 5 && effStep >= 1 && (overlayFilter?.pdhPdl ?? true)) {
      if (smc.pdh !== null) {
        addLine({ price: smc.pdh, color: '#94A3B8', lineStyle: LineStyle.Dashed, title: 'PDH' });
      }
      if (smc.pdl !== null) {
        addLine({ price: smc.pdl, color: '#94A3B8', lineStyle: LineStyle.Dashed, title: 'PDL' });
      }
    }

    if (maxLectureLevel >= 9 && effStep >= 1 && (overlayFilter?.dayOpen ?? true) && smc.dayOpenPrice > 0) {
      addLine({
        price: smc.dayOpenPrice,
        color: '#475569',
        lineStyle: LineStyle.Dotted,
        title: `Day Open (${smc.bias === 'BEARISH' ? 'OHLC' : 'OLHC'})`,
      });
    }

    if (maxLectureLevel >= 10 && effStep >= 1 && (overlayFilter?.asiaRange ?? true)) {
      if (smc.asiaHigh !== null) {
        addLine({ price: smc.asiaHigh, color: '#64748B', lineStyle: LineStyle.Dotted, title: 'Asia H' });
      }
      if (smc.asiaLow !== null) {
        addLine({ price: smc.asiaLow, color: '#64748B', lineStyle: LineStyle.Dotted, title: 'Asia L' });
      }
    }

    if (maxLectureLevel >= 7 && effStep >= 4 && (overlayFilter?.fiboLevels ?? true)) {
      const isBearLeg = smc.bias === 'BEARISH';
      const fibOrigin = isBearLeg ? smc.dealingRangeHigh : smc.dealingRangeLow;
      const fibExtreme = isBearLeg ? smc.dealingRangeLow : smc.dealingRangeHigh;
      addLine({
        price: fibExtreme,
        color: '#64748B',
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        title: 'Fibo 0.0 (Extreme)',
      });
      addLine({
        price: smc.equilibrium50,
        color: '#D97706',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        title: `Fibo 0.5 Eq (${smc.priceZone === 'DISCOUNT' ? 'Disc' : smc.priceZone === 'PREMIUM' ? 'Prem' : 'Eq'})`,
      });
      addLine({
        price: fibOrigin,
        color: '#64748B',
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        title: 'Fibo 1.0 (Origin)',
      });
    }

    if (maxLectureLevel >= 8 && effStep >= 3) {
      if (overlayFilter?.ithItl ?? true) {
        if (smc.ithPrice !== null) {
          addLine({
            price: smc.ithPrice,
            color: '#DC2626',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            title: 'ITH',
          });
        }
        if (smc.itlPrice !== null) {
          addLine({
            price: smc.itlPrice,
            color: '#059669',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            title: 'ITL',
          });
        }
      }
      if (overlayFilter?.sthStl ?? true) {
        if (smc.sthPrice !== null && (smc.ithPrice === null || Math.abs(smc.sthPrice - smc.ithPrice) > 0.35)) {
          addLine({
            price: smc.sthPrice,
            color: '#94A3B8',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            title: 'STH',
          });
        }
        if (smc.stlPrice !== null && (smc.itlPrice === null || Math.abs(smc.stlPrice - smc.itlPrice) > 0.35)) {
          addLine({
            price: smc.stlPrice,
            color: '#94A3B8',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            title: 'STL',
          });
        }
      }
    }

    // 2B. Live Signal Plan Lines (Entry, SL, TP1, TP2, TP3) when provided by Live Mode
    if (overlayFilter?.signalLines && overlayFilter.signalLines.length > 0) {
      for (const sl of overlayFilter.signalLines) {
        if (!Number.isFinite(sl.price) || sl.price <= 0) continue;
        addLine({
          price: sl.price,
          color: sl.color,
          lineWidth: sl.width ?? 1,
          lineStyle: sl.dotted
            ? LineStyle.Dotted
            : sl.dashed
              ? LineStyle.Dashed
              : LineStyle.Solid,
          title: sl.label,
        });
      }
    }

    // 3. Active & Pending Trade Lines (Entry, SL, TP1, TP2, TP3)
    for (const tr of activeTrades) {
      if (tr.status === 'CLOSED') continue;
      const sideLabel = tr.direction === 'LONG' ? 'BUY' : 'SELL';
      addLine({
        price: tr.entryPrice,
        color: tr.direction === 'LONG' ? '#089981' : '#F23645',
        lineWidth: 2,
        title: `${sideLabel} ${tr.status} @ ${tr.entryPrice.toFixed(2)}`,
      });
      addLine({
        price: tr.stopLoss,
        color: tr.breakevenActive ? '#2563EB' : '#F23645',
        lineStyle: LineStyle.Dashed,
        title: tr.trailingSlActive
          ? 'SL (Trail)'
          : tr.breakevenActive
            ? 'SL (BE)'
            : 'SL',
      });
      addLine({ price: tr.tp1, color: '#089981', lineStyle: LineStyle.Dotted, title: 'TP1' });
      addLine({ price: tr.tp2, color: '#059669', lineStyle: LineStyle.Dotted, title: 'TP2' });
      addLine({ price: tr.tp3, color: '#047857', lineStyle: LineStyle.Dotted, title: 'TP3' });
    }

    // 3B. Post-Mortem SL Audit Comparison Lines (Your Real Trade vs Speaker Corrected Setup)
    if (postMortemOverlay) {
      const uTag = postMortemOverlay.userDirection === 'LONG' ? 'BUY' : 'SELL';
      addLine({
        price: postMortemOverlay.userEntry,
        color: '#D97706',
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        title: `Aapka ${uTag} Entry`,
      });
      addLine({
        price: postMortemOverlay.userSl,
        color: '#F23645',
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        title: `Aapka SL`,
      });
      addLine({
        price: postMortemOverlay.userTp,
        color: '#64748B',
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        title: `Aapka TP`,
      });

      if (
        postMortemOverlay.idealEntry !== undefined &&
        postMortemOverlay.idealSl !== undefined &&
        postMortemOverlay.idealTp !== undefined
      ) {
        const iTag = postMortemOverlay.idealDirection === 'SHORT' ? 'SELL' : 'BUY';
        addLine({
          price: postMortemOverlay.idealEntry,
          color: '#2563EB',
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          title: `Sahi ${iTag} Entry`,
        });
        addLine({
          price: postMortemOverlay.idealSl,
          color: '#EA580C',
          lineWidth: 1,
          lineStyle: LineStyle.Solid,
          title: `Sahi SL`,
        });
        addLine({
          price: postMortemOverlay.idealTp,
          color: '#089981',
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          title: `Sahi TP`,
        });
      }
    }

    // 4. Visual Candle Story [1] -> [2] -> [3] Markers (shown after user answers!)
    if (showStoryMarkers && storyPoints.length > 0) {
      const firstT = candles[0]?.time ?? 0;
      const lastT = candles[candles.length - 1]?.time ?? 0;
      for (const sp of storyPoints) {
        if (sp.time < firstT || sp.time > lastT) continue;
        markers.push({
          time: sp.time as Time,
          position: sp.position,
          color: sp.step === 1 ? '#2563EB' : sp.step === 2 ? '#D97706' : '#089981',
          shape: 'circle',
          text: `[${sp.step}] ${sp.title}`,
        });
      }
    }

    // 5. Ambiguous OHLC Candle Markers
    const firstVisibleTime = candles[0]?.time ?? 0;
    const lastVisibleTime = candles[candles.length - 1]?.time ?? 0;
    for (const tr of activeTrades) {
      if (
        tr.ambiguousCandleFlag &&
        tr.ambiguousCandleTime &&
        tr.ambiguousCandleTime >= firstVisibleTime &&
        tr.ambiguousCandleTime <= lastVisibleTime
      ) {
        markers.push({
          time: tr.ambiguousCandleTime as Time,
          position: 'aboveBar',
          color: '#D97706',
          shape: 'square',
          text: 'AMBIGUOUS OHLC',
        });
      }
    }

    // 6. Red Mistake Highlight Marker when answer is wrong
    if (mistakeHighlightTime !== null) {
      markers.push({
        time: mistakeHighlightTime as Time,
        position: 'aboveBar',
        color: '#F23645',
        shape: 'circle',
        text: 'MISTAKE CANDLE',
      });
    }

    markers.sort((a, b) => Number(a.time) - Number(b.time));
    markersPlugin.setMarkers(markers);

    const raf = window.requestAnimationFrame(() => recomputeOverlay());
    return () => window.cancelAnimationFrame(raf);
  }, [
    candles,
    smc,
    effStep,
    maxLectureLevel,
    overlayFilter,
    drawings,
    activeTrades,
    postMortemOverlay,
    mistakeHighlightTime,
    storyPoints,
    showStoryMarkers,
    recomputeOverlay,
  ]);

  // Structural swing labels rendered directly on candle peaks/troughs without jagged lines

  const hasSvgContent =
    effStep > 0 ||
    svgOverlay.userPositionBoxes.length > 0 ||
    svgOverlay.userZoneBoxes.length > 0 ||
    svgOverlay.draftBox !== null;

  return (
    <div className="w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
      <div className="relative w-full overflow-hidden bg-white">
        <div
          ref={containerRef}
          className={`w-full ${activeTool !== 'NONE' ? 'cursor-crosshair' : 'cursor-grab'}`}
          style={{ height }}
        />

        {candles.length === 0 && emptyStateNode && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-50/90 p-6">
            {emptyStateNode}
          </div>
        )}

      {/* Synchronized SVG Layer */}
      {svgOverlay.plotWidth > 0 && hasSvgContent && (
        <svg
          className="pointer-events-none absolute top-0 left-0 z-20"
          width={svgOverlay.plotWidth}
          height={svgOverlay.plotHeight}
          viewBox={`0 0 ${svgOverlay.plotWidth} ${svgOverlay.plotHeight}`}
        >
          {effStep > 0 && (
            <>
              {/* Step 1: Killzone Session Windows */}
              {svgOverlay.killzones.map((kz, idx) => (
                <g key={`kz_${idx}`}>
                  <rect
                    x={kz.x1}
                    y={0}
                    width={Math.max(4, kz.x2 - kz.x1)}
                    height={svgOverlay.plotHeight}
                    fill={kz.fill}
                  />
                  {kz.x2 - kz.x1 > 34 && (
                    <text
                      x={kz.x1 + 4}
                      y={13}
                      fill={kz.textColor}
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="600"
                    >
                      {kz.label}
                    </text>
                  )}
                </g>
              ))}

              {/* Step 4: Fibo OTE (0.618 - 0.705 Sweet Spot - 0.79) Band */}
              {svgOverlay.oteBand && (
                <g>
                  <rect
                    x={svgOverlay.oteBand.x1}
                    y={svgOverlay.oteBand.y1}
                    width={Math.max(20, svgOverlay.oteBand.x2 - svgOverlay.oteBand.x1)}
                    height={Math.max(3, svgOverlay.oteBand.y2 - svgOverlay.oteBand.y1)}
                    fill="rgba(37, 99, 235, 0.08)"
                    stroke="#2563EB"
                    strokeWidth="0.75"
                    strokeDasharray="3 3"
                  />
                  {svgOverlay.oteBand.y705 !== null && (
                    <line
                      x1={svgOverlay.oteBand.x1}
                      y1={svgOverlay.oteBand.y705}
                      x2={svgOverlay.oteBand.x2}
                      y2={svgOverlay.oteBand.y705}
                      stroke="#1D4ED8"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  )}
                  <text
                    x={svgOverlay.oteBand.x1 + 4}
                    y={svgOverlay.oteBand.y1 + 11}
                    fill="#1D4ED8"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                  >
                    OTE 0.618 · 0.705 · 0.79
                  </text>
                </g>
              )}

              {/* Step 5: Connected Search Zone Untapped OB, FVG, BPR, VI & Breaker Boxes + 50% MT */}
              {svgOverlay.zones.map((z, idx) => (
                <g key={`z_${idx}`}>
                  <rect
                    x={z.x1}
                    y={z.y1}
                    width={Math.max(16, z.x2 - z.x1)}
                    height={Math.max(6, z.y2 - z.y1)}
                    fill={z.fill}
                    stroke={z.stroke}
                    strokeWidth="1"
                  />
                  {z.yMt50 !== null && (
                    <>
                      <line
                        x1={z.x1}
                        y1={z.yMt50}
                        x2={z.x2}
                        y2={z.yMt50}
                        stroke={z.stroke}
                        strokeWidth="0.9"
                        strokeOpacity="0.75"
                        strokeDasharray="3 2"
                      />
                      <text
                        x={Math.max(z.x1 + 20, z.x2 - 4)}
                        y={z.yMt50 - 2}
                        textAnchor="end"
                        fill={z.textColor}
                        fontSize="7.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="600"
                      >
                        50% MT
                      </text>
                    </>
                  )}
                  <text
                    x={z.x1 + 4}
                    y={z.y1 + 10}
                    fill={z.textColor}
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {z.label}
                  </text>
                </g>
              ))}

              {/* Step 2 & 3: Clean Candle-Peak / Trough Labels (HH, HL, HL?, LH, LL) matching Textbook Style */}
              {svgOverlay.swingWave.map((pt, idx) => {
                const isConfirmed = pt.status === 'CONFIRMED';
                const fillColor = !isConfirmed
                  ? '#475569'
                  : pt.tag === 'HH' || pt.tag === 'HL'
                    ? '#089981'
                    : '#F23645';
                const clampedX = Math.min(svgOverlay.plotWidth - 26, Math.max(12, pt.x));
                let yLabel = pt.isHighSide
                  ? Math.max(20, pt.y - 8)
                  : Math.min(svgOverlay.plotHeight - 6, pt.y + 13);
                if (clampedX > svgOverlay.plotWidth - 225 && yLabel < 38) {
                  yLabel = Math.min(svgOverlay.plotHeight - 6, Math.max(38, pt.y + 14));
                }
                return (
                  <g key={`sw_${idx}`}>
                    <text
                      x={clampedX}
                      y={yLabel}
                      textAnchor="middle"
                      fill={fillColor}
                      stroke="#FFFFFF"
                      strokeWidth="3"
                      paintOrder="stroke"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                    >
                      {isConfirmed ? pt.tag : `${pt.tag}?`}
                    </text>
                  </g>
                );
              })}

              {/* Step 2 & 3: Horizontal Dashed IDM (Purple ● + Line), CHoCH (Orange), BOS (Blue), SWEEP (Amber Dotted) */}
              {svgOverlay.segments.map((s, idx) => {
                const midX = (s.x1 + s.x2) / 2;
                const isIdmSeg = s.kind === 'IDM' || s.kind === 'IDM_PENDING';
                const isSweepSeg = s.kind === 'SWEEP';
                const labelX = isIdmSeg
                  ? Math.min(svgOverlay.plotWidth - 10, Math.max(s.x1 + 24, s.x2 - 4))
                  : isSweepSeg
                    ? Math.min(svgOverlay.plotWidth - 46, Math.max(34, s.x2 - Math.min(54, (s.x2 - s.x1) * 0.25)))
                    : Math.min(svgOverlay.plotWidth - 46, Math.max(34, midX));
                const idmOriginY = s.isHighSide
                  ? Math.max(20, s.y - 9)
                  : Math.min(svgOverlay.plotHeight - 6, s.y + 13);
                const segLabelY =
                  s.labelY ??
                  (isIdmSeg
                    ? s.isHighSide
                      ? Math.min(svgOverlay.plotHeight - 6, s.y + 12)
                      : Math.max(20, s.y - 6)
                    : Math.max(20, s.y - 6));
                return (
                  <g key={`seg_${idx}`}>
                    <line
                      x1={s.x1}
                      y1={s.y}
                      x2={s.x2}
                      y2={s.y}
                      stroke={s.stroke}
                      strokeWidth={s.kind === 'BOS' || s.kind === 'CHOCH' ? '1.9' : '1.5'}
                      strokeDasharray={s.dashArray ?? (s.dashed ? '4 3' : undefined)}
                    />
                    {isIdmSeg && s.originLabel && (
                      <>
                        <circle
                          cx={s.x1}
                          cy={s.y}
                          r={3.8}
                          fill="#7C3AED"
                          stroke="#FFFFFF"
                          strokeWidth="1.2"
                        />
                        <text
                          x={s.x1}
                          y={idmOriginY}
                          textAnchor="middle"
                          fill="#7C3AED"
                          stroke="#FFFFFF"
                          strokeWidth="3"
                          paintOrder="stroke"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="700"
                        >
                          {s.originLabel}
                        </text>
                      </>
                    )}
                    {s.kind === 'SWEEP' && (
                      <circle
                        cx={s.x2}
                        cy={s.y}
                        r={2.8}
                        fill="#FFFFFF"
                        stroke={s.stroke}
                        strokeWidth="1.4"
                      />
                    )}
                    {s.kind === 'CHOCH' && s.isConfirmedBreak && (
                      <rect
                        x={s.x2 - 3.2}
                        y={s.y - 3.2}
                        width={6.4}
                        height={6.4}
                        rx={1}
                        fill={s.stroke}
                        stroke="#FFFFFF"
                        strokeWidth="1.2"
                      />
                    )}
                    <text
                      x={labelX}
                      y={segLabelY}
                      textAnchor={isIdmSeg ? 'end' : 'middle'}
                      fill={s.stroke}
                      stroke="#FFFFFF"
                      strokeWidth="3"
                      paintOrder="stroke"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                    >
                      {s.label}
                    </text>
                  </g>
                );
              })}

              {/* Step 6: Auto Long / Short RR Position Tool Preview */}
              {svgOverlay.positionBox && svgOverlay.userPositionBoxes.length === 0 && (
                <g>
                  <rect
                    x={svgOverlay.positionBox.x1}
                    y={Math.min(svgOverlay.positionBox.yEntry, svgOverlay.positionBox.yTp)}
                    width={Math.max(24, svgOverlay.positionBox.x2 - svgOverlay.positionBox.x1)}
                    height={Math.max(
                      6,
                      Math.abs(svgOverlay.positionBox.yTp - svgOverlay.positionBox.yEntry)
                    )}
                    fill="rgba(8, 153, 129, 0.14)"
                    stroke="#089981"
                    strokeWidth="1"
                  />
                  <rect
                    x={svgOverlay.positionBox.x1}
                    y={Math.min(svgOverlay.positionBox.yEntry, svgOverlay.positionBox.ySl)}
                    width={Math.max(24, svgOverlay.positionBox.x2 - svgOverlay.positionBox.x1)}
                    height={Math.max(
                      5,
                      Math.abs(svgOverlay.positionBox.ySl - svgOverlay.positionBox.yEntry)
                    )}
                    fill="rgba(242, 54, 69, 0.14)"
                    stroke="#F23645"
                    strokeWidth="1"
                  />
                  <text
                    x={svgOverlay.positionBox.x1 + 3}
                    y={
                      svgOverlay.positionBox.isLong
                        ? svgOverlay.positionBox.yTp + 10
                        : svgOverlay.positionBox.yTp - 4
                    }
                    fill="#065F46"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    1:3 RR Target
                  </text>
                </g>
              )}
            </>
          )}

          {/* Interactive User-Placed Long / Short Position Boxes (TradingView-Style Green Profit + Red SL) */}
          {svgOverlay.userPositionBoxes.map((pb) => {
            const boxW = Math.max(48, pb.x2 - pb.x1);
            const tpTop = Math.min(pb.yEntry, pb.yTp);
            const tpH = Math.max(8, Math.abs(pb.yTp - pb.yEntry));
            const slTop = Math.min(pb.yEntry, pb.ySl);
            const slH = Math.max(6, Math.abs(pb.ySl - pb.yEntry));
            return (
              <g key={pb.id}>
                <rect
                  x={pb.x1}
                  y={tpTop}
                  width={boxW}
                  height={tpH}
                  fill="rgba(8, 153, 129, 0.18)"
                  stroke="#089981"
                  strokeWidth={pb.valid ? '1.4' : '1.1'}
                />
                <rect
                  x={pb.x1}
                  y={slTop}
                  width={boxW}
                  height={slH}
                  fill="rgba(242, 54, 69, 0.18)"
                  stroke="#F23645"
                  strokeWidth="1.2"
                />
                <line
                  x1={pb.x1}
                  y1={pb.yEntry}
                  x2={pb.x1 + boxW}
                  y2={pb.yEntry}
                  stroke="#0F172A"
                  strokeWidth="1.5"
                />
                <text
                  x={pb.x1 + 5}
                  y={tpTop + 12}
                  fill="#065F46"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  paintOrder="stroke"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  {pb.isLong ? 'LONG' : 'SHORT'} · 1:{pb.rrRatio} RR · TP {pb.tp.toFixed(2)}
                </text>
                <text
                  x={pb.x1 + 5}
                  y={slTop + Math.min(slH - 2, 11)}
                  fill="#9F1239"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  paintOrder="stroke"
                  fontSize="8.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  SL {pb.sl.toFixed(2)}
                </text>
              </g>
            );
          })}
          {/* User-drawn 2-click OB / FVG Zone Boxes & Suggested Ghost Targets */}
          {svgOverlay.userZoneBoxes.map((zb) => (
            <g key={zb.id}>
              <rect
                x={zb.x1}
                y={zb.y1}
                width={Math.max(12, zb.x2 - zb.x1)}
                height={Math.max(6, zb.y2 - zb.y1)}
                fill={zb.fill}
                stroke={zb.stroke}
                strokeWidth="1.5"
                strokeDasharray={zb.dashed ? '4 3' : undefined}
              />
              <text
                x={zb.x1 + 4}
                y={zb.y1 + 11}
                fill={zb.textColor}
                stroke="#FFFFFF"
                strokeWidth="2.5"
                paintOrder="stroke"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {zb.label}
              </text>
            </g>
          ))}

          {/* Live 2-click draft preview rectangle */}
          {svgOverlay.draftBox && (
            <g>
              <rect
                x={svgOverlay.draftBox.x1}
                y={svgOverlay.draftBox.y1}
                width={Math.max(12, svgOverlay.draftBox.x2 - svgOverlay.draftBox.x1)}
                height={Math.max(6, svgOverlay.draftBox.y2 - svgOverlay.draftBox.y1)}
                fill={
                  svgOverlay.draftBox.tool === 'OB_BOX'
                    ? 'rgba(37, 99, 235, 0.14)'
                    : 'rgba(8, 153, 129, 0.14)'
                }
                stroke={svgOverlay.draftBox.tool === 'OB_BOX' ? '#2563EB' : '#089981'}
                strokeWidth="1.4"
                strokeDasharray="4 2"
              />
              <text
                x={svgOverlay.draftBox.x1 + 4}
                y={svgOverlay.draftBox.y1 + 11}
                fill={svgOverlay.draftBox.tool === 'OB_BOX' ? '#1E40AF' : '#065F46'}
                stroke="#FFFFFF"
                strokeWidth="2.5"
                paintOrder="stroke"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {svgOverlay.draftBox.label}
              </text>
            </g>
          )}
        </svg>
      )}

      {/* Compact Top-Right Chart Controls (Auto-Scale + Reset View) */}
      {candles.length > 0 && (
        <div className="absolute top-2 right-16 z-30 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoScaleEnabled((v) => !v)}
            className={`rounded border px-2 py-0.5 text-[10px] font-mono font-semibold shadow-xs transition-colors ${
              autoScaleEnabled
                ? 'border-blue-300 bg-blue-50 text-blue-800'
                : 'border-slate-300 bg-white/95 text-slate-700 hover:bg-slate-100'
            }`}
            title="Auto-Scale OFF hone par price axis ko freely drag/zoom kar sakte ho"
          >
            Auto-Scale: {autoScaleEnabled ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={handleResetChartView}
            className="rounded border border-slate-300 bg-white/95 px-2 py-0.5 text-[10px] font-mono font-medium text-slate-700 shadow-xs hover:bg-slate-100"
            title="Chart zoom aur price frame ko center karo"
          >
            Reset View
          </button>
        </div>
      )}

      {activeTool !== 'NONE' && candles.length > 0 && (
        <div className="pointer-events-none absolute top-2 left-3 z-20 rounded border border-blue-200 bg-white/95 px-2.5 py-1 text-xs font-medium text-blue-700 shadow-xs">
          {boxDraft
            ? `${boxDraft.tool === 'OB_BOX' ? 'OB Box' : 'FVG Box'}: 2nd corner click karo (Esc = cancel)`
            : activeTool === 'OB_BOX' || activeTool === 'FVG_BOX'
              ? `${activeTool === 'OB_BOX' ? 'OB Box' : 'FVG Box'}: 1st corner click karo, phir 2nd corner click karo`
              : `${activeTool.replace(/_/g, ' ')}: Chart par click karo`}
        </div>
      )}
      </div>
    </div>
  );
};
