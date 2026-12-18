import type {
  ChartDrawing,
  DrawingToolType,
  MappingDirection,
  MappingSkillCategory,
} from '../types/trading';
import type { SmcAnalysisResult, SmcZone } from './smcDetector';

export interface MappingSkillMetaEntry {
  category: MappingSkillCategory;
  label: string;
  shortLabel: string;
  tool: DrawingToolType;
  direction?: 'BULL' | 'BEAR';
  ruleName: string;
}

export const MAPPING_SKILL_META: Record<MappingSkillCategory, MappingSkillMetaEntry> = {
  IDM: {
    category: 'IDM',
    label: 'IDM (Inducement)',
    shortLabel: 'IDM',
    tool: 'IDM_MARK',
    ruleName: 'Inducement (IDM) — Nearest Left Valid Pullback',
  },
  SWEEP: {
    category: 'SWEEP',
    label: 'Liquidity Sweep (Wick)',
    shortLabel: 'Sweep',
    tool: 'SWEEP_MARK',
    ruleName: 'Liquidity Sweep — Wick Grab Without Body Close',
  },
  BOS: {
    category: 'BOS',
    label: 'BOS (Body Close)',
    shortLabel: 'BOS',
    tool: 'BOS_MARK',
    ruleName: 'BOS — Body Close Trend Continuation',
  },
  CHOCH: {
    category: 'CHOCH',
    label: 'CHoCH (Body Close)',
    shortLabel: 'CHoCH',
    tool: 'CHOCH_MARK',
    ruleName: 'CHoCH — Body Close Reversal of Protected HL/LH',
  },
  OB_BULL: {
    category: 'OB_BULL',
    label: 'Bullish Order Block',
    shortLabel: 'Bull OB',
    tool: 'OB_BOX',
    direction: 'BULL',
    ruleName: 'Bullish Order Block — Last Down Candle Before Displacement',
  },
  OB_BEAR: {
    category: 'OB_BEAR',
    label: 'Bearish Order Block',
    shortLabel: 'Bear OB',
    tool: 'OB_BOX',
    direction: 'BEAR',
    ruleName: 'Bearish Order Block — Last Up Candle Before Displacement',
  },
  FVG_BULL: {
    category: 'FVG_BULL',
    label: 'Bullish FVG',
    shortLabel: 'Bull FVG',
    tool: 'FVG_BOX',
    direction: 'BULL',
    ruleName: 'Bullish Fair Value Gap — 3-Candle Up Imbalance',
  },
  FVG_BEAR: {
    category: 'FVG_BEAR',
    label: 'Bearish FVG',
    shortLabel: 'Bear FVG',
    tool: 'FVG_BOX',
    direction: 'BEAR',
    ruleName: 'Bearish Fair Value Gap — 3-Candle Down Imbalance',
  },
  FIBO_50: {
    category: 'FIBO_50',
    label: 'Fibo 50% Equilibrium',
    shortLabel: 'Fibo 50%',
    tool: 'FIBO_50',
    ruleName: 'Premium & Discount — Fibo 0.50 Equilibrium',
  },
  POSITION_BOX: {
    category: 'POSITION_BOX',
    label: 'Position Box (1:3 RR)',
    shortLabel: 'Pos Box',
    tool: 'LONG_POS',
    ruleName: 'Position Sizing — SL Outside PoI & Min 1:3 RR',
  },
  BIAS: {
    category: 'BIAS',
    label: 'Daily / HTF Bias',
    shortLabel: 'Daily Bias',
    tool: 'HLINE',
    ruleName: 'Lecture 11 — True HTF Daily Bias',
  },
};

export interface ExpectedMappingTarget {
  tool: DrawingToolType;
  price: number;
  top?: number;
  bottom?: number;
  time?: number;
  direction?: 'BULL' | 'BEAR';
  label: string;
  category?: MappingSkillCategory;
  ruleName?: string;
  hintHinglish?: string;
}

export interface DrawingValidationResult {
  accepted: boolean;
  correctedTool: DrawingToolType;
  actualCorrectTool?: DrawingToolType | null;
  normalizedPrice: number;
  slPrice?: number;
  tpPrice?: number;
  rrRatio?: number;
  label: string;
  color: string;
  /** Full rule title for display next to the feedback */
  ruleName?: string;
  /** Mapping skill bucket tracked for weak-area leaderboard */
  skillCategory?: MappingSkillCategory;
  /** Matched or expected Bullish/Bearish direction */
  detectedDirection?: 'BULL' | 'BEAR';
  /** Non-spoiler directional & rule hint shown on attempts 1–4 (never leaks exact target price) */
  hintHinglish?: string;
  /** Complete explanation (may contain exact coordinates — shown once accepted or after 5/5 reveal) */
  messageHinglish: string;
  suggestedPrice: number | null;
  suggestedTop?: number | null;
  suggestedBottom?: number | null;
  suggestedTime?: number | null;
  suggestedLabel: string | null;
}

export interface PositionBoxGradeResult {
  accepted: boolean;
  direction: 'LONG' | 'SHORT';
  entryPrice: number;
  slPrice: number;
  tpPrice: number;
  rrRatio: number;
  issuesHinglish: string[];
  summaryHinglish: string;
}

export interface ValidateDrawingOptions {
  maxLectureLevel?: number;
  clickedTime?: number;
  price2?: number;
  slPrice?: number;
  tpPrice?: number;
  targetRr?: number;
  /** User-selected direction for OB/FVG/BOS/CHoCH (AUTO accepts either direction) */
  expectedDirection?: MappingDirection;
  /** Optional exact target when grading a Speaker Guided Practice prompt */
  expectedTarget?: ExpectedMappingTarget | null;
}

const TOOL_NICE_NAME: Record<DrawingToolType, string> = {
  NONE: 'Cursor',
  HLINE: 'H-Line',
  IDM_MARK: 'IDM [I]',
  BOS_MARK: 'BOS [B]',
  CHOCH_MARK: 'CHoCH [C]',
  SWEEP_MARK: 'Sweep [S]',
  OB_BOX: 'OB Box [O]',
  FVG_BOX: 'FVG Box [F]',
  FIBO_50: 'Fibo 50%',
  LONG_POS: 'Long Box [L]',
  SHORT_POS: 'Short Box [K]',
};

function getAllActiveZones(smc: SmcAnalysisResult): SmcZone[] {
  return smc.allUntappedZones && smc.allUntappedZones.length > 0
    ? smc.allUntappedZones
    : smc.untappedZones;
}

function zoneDirection(z: SmcZone): 'BULL' | 'BEAR' | undefined {
  if (z.kind.startsWith('BULL')) return 'BULL';
  if (z.kind.startsWith('BEAR')) return 'BEAR';
  return undefined;
}

function zoneMatchesDirection(z: SmcZone, dir?: MappingDirection): boolean {
  if (!dir || dir === 'AUTO' || z.kind === 'BPR') return true;
  return dir === 'BULL' ? z.kind.startsWith('BULL') : z.kind.startsWith('BEAR');
}

function dirWord(dir?: 'BULL' | 'BEAR'): string {
  return dir === 'BULL' ? 'Bullish' : dir === 'BEAR' ? 'Bearish' : '';
}

function buildDirectionalNudge(userPrice: number, targetPrice: number | null, ruleHint: string): string {
  if (targetPrice === null || !Number.isFinite(targetPrice)) return ruleHint;
  const diff = targetPrice - userPrice;
  if (Math.abs(diff) < 0.05) return ruleHint;
  const move = diff > 0 ? 'Thoda UPAR check karo' : 'Thoda NICHE check karo';
  return `${move} — ${ruleHint}`;
}

function inferDefaultSkillCategory(
  tool: Exclude<DrawingToolType, 'NONE'>,
  dir?: MappingDirection | 'BULL' | 'BEAR',
  matchedZone?: SmcZone | null
): MappingSkillCategory {
  const zDir = matchedZone ? zoneDirection(matchedZone) : undefined;
  const effDir = zDir ?? (dir === 'BULL' || dir === 'BEAR' ? dir : undefined);
  switch (tool) {
    case 'IDM_MARK':
      return 'IDM';
    case 'SWEEP_MARK':
      return 'SWEEP';
    case 'BOS_MARK':
      return 'BOS';
    case 'CHOCH_MARK':
      return 'CHOCH';
    case 'OB_BOX':
      return effDir === 'BEAR' ? 'OB_BEAR' : 'OB_BULL';
    case 'FVG_BOX':
      return effDir === 'BEAR' ? 'FVG_BEAR' : 'FVG_BULL';
    case 'FIBO_50':
      return 'FIBO_50';
    case 'LONG_POS':
    case 'SHORT_POS':
      return 'POSITION_BOX';
    case 'HLINE':
    default:
      return 'BIAS';
  }
}

function zonePriorityMatch(zones: SmcZone[], clickedPrice: number, tol: number): SmcZone | null {
  let best: SmcZone | null = null;
  let bestDist = Infinity;
  for (const z of zones) {
    if (z.mitigated || z.mtBreached) continue;
    const inside = clickedPrice >= z.bottom - tol && clickedPrice <= z.top + tol;
    if (!inside) continue;
    const dist = Math.abs(clickedPrice - z.mt50);
    if (dist < bestDist) {
      bestDist = dist;
      best = z;
    }
  }
  return best;
}

function nearestZone(zones: SmcZone[], clickedPrice: number): SmcZone | null {
  let best: SmcZone | null = null;
  let bestDist = Infinity;
  for (const z of zones) {
    if (z.mitigated || z.mtBreached) continue;
    const dist = Math.abs(clickedPrice - z.mt50);
    if (dist < bestDist) {
      bestDist = dist;
      best = z;
    }
  }
  return best;
}

function zoneBoxOverlapMatch(
  zones: SmcZone[],
  p1: number,
  p2: number,
  tol: number
): { hit: SmcZone | null; tooWide: boolean; candidate: SmcZone | null } {
  const boxLow = Math.min(p1, p2);
  const boxHigh = Math.max(p1, p2);
  const boxHeight = boxHigh - boxLow;
  const pad = tol * 0.6;
  let best: SmcZone | null = null;
  let bestOverlap = -1;
  let bestTooWide = false;
  for (const z of zones) {
    if (z.mitigated || z.mtBreached) continue;
    const overlap = Math.min(boxHigh + pad, z.top) - Math.max(boxLow - pad, z.bottom);
    if (overlap <= 0) continue;
    const zHeight = Math.max(0.25, z.top - z.bottom);
    const tooWide = boxHeight > Math.max(tol * 3.8, zHeight * 4.5);
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      best = z;
      bestTooWide = tooWide;
    }
  }
  return { hit: best && !bestTooWide ? best : null, tooWide: Boolean(best && bestTooWide), candidate: best };
}

interface TruthLevel {
  price: number;
  label: string;
  direction?: 'BULL' | 'BEAR';
}

function findNearestLevel(
  levels: TruthLevel[],
  clickedPrice: number,
  tol: number
): {
  matched: TruthLevel | null;
  closest: TruthLevel | null;
  distance: number;
} {
  let closest: TruthLevel | null = null;
  let closestDist = Infinity;
  for (const lv of levels) {
    const d = Math.abs(clickedPrice - lv.price);
    if (d < closestDist) {
      closestDist = d;
      closest = lv;
    }
  }
  return {
    matched: closest && closestDist <= tol ? closest : null,
    closest,
    distance: closestDist,
  };
}

function collectChartTruth(smc: SmcAnalysisResult, maxLecture = 12) {
  const idmLevels: TruthLevel[] = [];
  if (smc.nearestIdmPrice !== null) {
    idmLevels.push({ price: smc.nearestIdmPrice, label: 'Active Pullback IDM' });
  }
  const bosLevels: TruthLevel[] = [];
  if (smc.confirmedExtremePrice !== null && smc.confirmedExtremeTag) {
    bosLevels.push({
      price: smc.confirmedExtremePrice,
      label: `Next BOS (${smc.confirmedExtremeTag})`,
      direction: smc.confirmedExtremeTag === 'HH' ? 'BULL' : 'BEAR',
    });
  }
  const chochLevels: TruthLevel[] = [];
  if (smc.chochBoundaryPrice !== null && smc.chochBoundaryTag) {
    chochLevels.push({
      price: smc.chochBoundaryPrice,
      label: `Protected ${smc.chochBoundaryTag} CHoCH`,
      // Breaking HL below = Bearish CHoCH; breaking LH above = Bullish CHoCH
      direction: smc.chochBoundaryTag === 'HL' ? 'BEAR' : 'BULL',
    });
  }
  if (maxLecture >= 8) {
    if (smc.ithPrice !== null) {
      chochLevels.push({ price: smc.ithPrice, label: 'Major ITH Protection', direction: 'BULL' });
    }
    if (smc.itlPrice !== null) {
      chochLevels.push({ price: smc.itlPrice, label: 'Major ITL Protection', direction: 'BEAR' });
    }
  }
  const sweepLevels: TruthLevel[] = [];

  for (const seg of smc.structuralSegments) {
    if (seg.type === 'IDM') idmLevels.push({ price: seg.price, label: seg.label });
    if (seg.type.startsWith('BOS_')) {
      bosLevels.push({
        price: seg.price,
        label: seg.label,
        direction: seg.type === 'BOS_BULL' ? 'BULL' : 'BEAR',
      });
    }
    if (seg.type.startsWith('CHOCH_')) {
      chochLevels.push({
        price: seg.price,
        label: seg.label,
        direction: seg.type === 'CHOCH_BULL' ? 'BULL' : 'BEAR',
      });
    }
    if (seg.type.startsWith('SWEEP_')) sweepLevels.push({ price: seg.price, label: seg.label });
  }

  for (const pool of smc.liquidityPools) {
    sweepLevels.push({ price: pool.price, label: `${pool.type} Liquidity Pool` });
  }

  if (smc.pdh !== null) sweepLevels.push({ price: smc.pdh, label: 'PDH Liquidity' });
  if (smc.pdl !== null) sweepLevels.push({ price: smc.pdl, label: 'PDL Liquidity' });
  if (smc.asiaHigh !== null) sweepLevels.push({ price: smc.asiaHigh, label: 'Asia High Liquidity' });
  if (smc.asiaLow !== null) sweepLevels.push({ price: smc.asiaLow, label: 'Asia Low Liquidity' });
  if (smc.nearestIdmPrice !== null) sweepLevels.push({ price: smc.nearestIdmPrice, label: 'IDM Liquidity' });

  const allZones = getAllActiveZones(smc);
  const obCandidates = allZones.filter(
    (z) =>
      z.kind.endsWith('_OB') ||
      z.kind.endsWith('_OF') ||
      z.kind.includes('BREAKER') ||
      z.kind.includes('MITIGATION') ||
      z.kind.includes('REJECTION') ||
      z.kind.includes('RECLAIMED')
  );
  const fvgCandidates = allZones.filter(
    (z) => z.kind.endsWith('_FVG') || z.kind.endsWith('_GAP') || z.kind === 'BPR' || z.kind.endsWith('_VI')
  );
  const fiboTargets: TruthLevel[] = [
    { price: smc.equilibrium50, label: 'Fibo 0.50 Eq' },
    { price: smc.ote62, label: 'OTE 0.618' },
    { price: smc.ote705, label: 'OTE 0.705 Sweet Spot' },
    { price: smc.ote79, label: 'OTE 0.79' },
  ];

  return { idmLevels, bosLevels, chochLevels, sweepLevels, obCandidates, fvgCandidates, fiboTargets };
}

function getToolMinLecture(tool: Exclude<DrawingToolType, 'NONE'>): number {
  switch (tool) {
    case 'HLINE':
      return 1;
    case 'IDM_MARK':
    case 'BOS_MARK':
    case 'CHOCH_MARK':
    case 'SWEEP_MARK':
      return 3;
    case 'OB_BOX':
    case 'FVG_BOX':
      return 4;
    case 'FIBO_50':
      return 7;
    case 'LONG_POS':
    case 'SHORT_POS':
      return 12;
  }
}

/**
 * Computes institutional default SL (outside nearest untapped PoI or swing) and >= 1:3 RR TP
 * when user drops a Long/Short Position Box on the chart.
 */
export function buildRecommendedPositionLevels(
  direction: 'LONG' | 'SHORT',
  entryPrice: number,
  smc: SmcAnalysisResult,
  targetRr = 3.0
): { slPrice: number; tpPrice: number; rrRatio: number } {
  const range = Math.max(2.5, smc.dealingRangeHigh - smc.dealingRangeLow);
  const minBuffer = Math.max(1.2, Number((range * 0.08).toFixed(2)));
  const maxDefaultDist = Math.max(4.5, Number((range * 0.28).toFixed(2)));

  const dirPois = getAllActiveZones(smc).filter((z) =>
    direction === 'LONG' ? z.kind.startsWith('BULL') || z.kind === 'BPR' : z.kind.startsWith('BEAR') || z.kind === 'BPR'
  );
  const nearPoi = zonePriorityMatch(dirPois, entryPrice, range * 0.16) ?? nearestZone(dirPois, entryPrice);

  let slPrice: number;
  if (direction === 'LONG') {
    const anchor = nearPoi ? nearPoi.bottom - minBuffer * 0.5 : entryPrice - minBuffer * 1.4;
    const rawDist = Math.max(minBuffer, entryPrice - anchor);
    const dist = Math.min(maxDefaultDist, rawDist);
    slPrice = Number((entryPrice - dist).toFixed(2));
  } else {
    const anchor = nearPoi ? nearPoi.top + minBuffer * 0.5 : entryPrice + minBuffer * 1.4;
    const rawDist = Math.max(minBuffer, anchor - entryPrice);
    const dist = Math.min(maxDefaultDist, rawDist);
    slPrice = Number((entryPrice + dist).toFixed(2));
  }

  const risk = Math.max(0.8, Math.abs(entryPrice - slPrice));
  const rr = Math.max(3.0, targetRr);
  const tpPrice = Number((direction === 'LONG' ? entryPrice + risk * rr : entryPrice - risk * rr).toFixed(2));

  return {
    slPrice,
    tpPrice,
    rrRatio: Number(rr.toFixed(2)),
  };
}

/**
 * Full Speaker-Grade Position Box Validation (L12 + Ultimate Practice).
 */
export function validatePositionBoxPlacement(
  direction: 'LONG' | 'SHORT',
  entryPrice: number,
  slPrice: number,
  tpPrice: number,
  smc: SmcAnalysisResult
): PositionBoxGradeResult {
  const issues: string[] = [];
  const isLong = direction === 'LONG';
  const range = Math.max(2.0, smc.dealingRangeHigh - smc.dealingRangeLow);
  const tol = Math.max(1.35, Number((range * 0.16).toFixed(2)));

  // 1. Directional Geometry Check
  if (isLong && (slPrice >= entryPrice || tpPrice <= entryPrice)) {
    issues.push('Long Position Box me SL Entry ke NICHE aur TP Entry ke UPAR hona chahiye.');
  }
  if (!isLong && (slPrice <= entryPrice || tpPrice >= entryPrice)) {
    issues.push('Short Position Box me SL Entry ke UPAR aur TP Entry ke NICHE hona chahiye.');
  }

  // 2. RR >= 1:3 Rule
  const risk = Math.abs(entryPrice - slPrice);
  const reward = Math.abs(tpPrice - entryPrice);
  const rrRatio = risk > 0.01 ? Number((reward / risk).toFixed(2)) : 0;
  if (rrRatio < 2.95) {
    issues.push(
      `Risk-Reward abhi 1:${rrRatio} hai — Speaker rule ke hisaab se setup tabhi lena hai jab kam se kam 1:3.0 RR mile.`
    );
  }

  // 3. Discount / Premium / 0.5 Eq Boundary Check (E46 verified: exact 0.5 EQ tap allowed)
  const eqTol = Math.max(0.9, Number((range * 0.04).toFixed(2)));
  const zoneOk = isLong ? entryPrice <= smc.equilibrium50 + eqTol : entryPrice >= smc.equilibrium50 - eqTol;
  if (!zoneOk) {
    issues.push(
      isLong
        ? `Aap PREMIUM zone (>0.50 Eq ${smc.equilibrium50.toFixed(2)}) me LONG laga rahe ho — BUY hamesha Discount (<0.50 Eq) me rakho!`
        : `Aap DISCOUNT zone (<0.50 Eq ${smc.equilibrium50.toFixed(2)}) me SHORT laga rahe ho — SELL hamesha Premium (>0.50 Eq) me rakho!`
    );
  }

  // 4. Untapped PoI + SL Outside PoI Check
  const dirPois = getAllActiveZones(smc).filter((z) =>
    isLong ? z.kind.startsWith('BULL') || z.kind === 'BPR' : z.kind.startsWith('BEAR') || z.kind === 'BPR'
  );
  const nearPoi = zonePriorityMatch(dirPois, entryPrice, tol);
  if (nearPoi) {
    if (isLong && slPrice > nearPoi.bottom) {
      issues.push(
        `SL (${slPrice.toFixed(2)}) PoI (${nearPoi.bottom.toFixed(2)}–${nearPoi.top.toFixed(2)}) ke andar hai — Speaker rule: SL hamesha OB/PoI ke bahar rakho taaki sweep me na kate!`
      );
    }
    if (!isLong && slPrice < nearPoi.top) {
      issues.push(
        `SL (${slPrice.toFixed(2)}) PoI (${nearPoi.bottom.toFixed(2)}–${nearPoi.top.toFixed(2)}) ke andar hai — Speaker rule: SL hamesha OB/PoI ke bahar rakho!`
      );
    }
  }

  // 5. L12 Prime Tool Trap Warning
  if (smc.primeTool.signal === 'BUYER_TRAP_5A' && isLong) {
    issues.push(
      'L12 Prime Tool Alert (5A Buyer Trap): Upar jate waqt OHLC pressure sellers ke favor me hai — fake breakout trap ka khatra hai!'
    );
  }
  if (smc.primeTool.signal === 'SELL_TRAP_5B' && !isLong) {
    issues.push(
      'L12 Prime Tool Alert (5B Seller Trap): Niche jate waqt OHLC pressure buyers ke favor me hai — fake breakdown trap ka khatra hai!'
    );
  }

  const isCounterTrend =
    (isLong && smc.bias === 'BEARISH') || (!isLong && smc.bias === 'BULLISH');

  const accepted = issues.length === 0;
  const summaryHinglish = accepted
    ? `Sahi ${direction} Position Box ✓ (1:${rrRatio} RR)! ${
        nearPoi
          ? `Entry Untapped ${nearPoi.kind.replace(/_/g, ' ')} (${nearPoi.bottom.toFixed(2)}–${nearPoi.top.toFixed(2)}) par aur SL zone ke bahar (${slPrice.toFixed(2)}) safe hai.`
          : `${isLong ? 'Discount' : 'Premium'} zone me valid placement.`
      }${isCounterTrend ? ' Note: Ye Counter-Trend trade hai — nearest opposite PoI par partial book karna mat bhoolna!' : ' Pro-Trend alignment strong hai — PDH/PDL target rakho!'}`
    : issues[0];

  return {
    accepted,
    direction,
    entryPrice,
    slPrice,
    tpPrice,
    rrRatio,
    issuesHinglish: issues,
    summaryHinglish,
  };
}

/**
 * Validates interactive chart drawing clicks against the exact Speaker Rules (L01–L12),
 * including Bullish/Bearish direction checks, strict Cross-Tool Mismatch Detection,
 * Inside Bar guard, and optional exact-target grading for Speaker Guided Practice.
 */
export function validateUserChartDrawing(
  tool: Exclude<DrawingToolType, 'NONE'>,
  clickedPrice: number,
  smc: SmcAnalysisResult,
  currentPrice: number,
  opts: ValidateDrawingOptions = {}
): DrawingValidationResult {
  const rounded = Number(clickedPrice.toFixed(2));
  const midPrice = opts.price2 !== undefined ? Number(((rounded + opts.price2) / 2).toFixed(2)) : rounded;
  const range = Math.max(2.0, smc.dealingRangeHigh - smc.dealingRangeLow);
  const tol = Math.max(1.35, Number((range * 0.14).toFixed(2)));
  const maxLecture = opts.maxLectureLevel ?? 12;
  const expectedDir = opts.expectedDirection ?? 'AUTO';

  // 0. Cumulative Lecture Tool Gate
  const minLec = getToolMinLecture(tool);
  if (maxLecture < minLec) {
    return {
      accepted: false,
      correctedTool: tool,
      actualCorrectTool: null,
      normalizedPrice: rounded,
      label: `Locked (L${String(minLec).padStart(2, '0')} Tool)`,
      color: '#64748B',
      ruleName: `Lecture ${String(minLec).padStart(2, '0')} Tool Gate`,
      skillCategory: inferDefaultSkillCategory(tool, expectedDir),
      suggestedPrice: null,
      suggestedLabel: null,
      hintHinglish: `Ye tool Lecture ${String(minLec).padStart(2, '0')} me unlock hoga — abhi current lecture ke tools use karo.`,
      messageHinglish: `Ye tool abhi unlocked nahi hai! Speaker ne ye concept Lecture ${String(minLec).padStart(2, '0')} me sikhaya hai — pehle current lecture clear karo.`,
    };
  }

  // 1. Inside Bar Guard (L03-R38): Reject structure/PoI marks placed directly on a Mother-Candle Inside Bar
  if (
    opts.clickedTime !== undefined &&
    (tool === 'IDM_MARK' || tool === 'BOS_MARK' || tool === 'CHOCH_MARK' || tool === 'OB_BOX')
  ) {
    const insideHit = smc.insideBars.find(
      (ib) =>
        ib.time === opts.clickedTime &&
        midPrice >= ib.low - tol * 0.4 &&
        midPrice <= ib.high + tol * 0.4
    );
    if (insideHit) {
      const cat = opts.expectedTarget?.category ?? inferDefaultSkillCategory(tool, expectedDir);
      return {
        accepted: false,
        correctedTool: tool,
        actualCorrectTool: null,
        normalizedPrice: rounded,
        label: `Galat: Inside Bar (${rounded})`,
        color: '#F23645',
        ruleName: 'Inside Bar Filter — Skip Inside Candles (Lecture 03)',
        skillCategory: cat,
        suggestedPrice: insideHit.motherHigh,
        suggestedLabel: `Mother Bar Range (${insideHit.motherLow.toFixed(2)}–${insideHit.motherHigh.toFixed(2)})`,
        hintHinglish:
          'Ye candle Mother Candle ke andar Inside Bar hai — Inside Bar ko ignore karo aur bahar ki valid candle check karo.',
        messageHinglish: `Galat Jagah! Ye candle Mother Candle (${insideHit.motherLow.toFixed(2)}–${insideHit.motherHigh.toFixed(2)}) ke andar Inside Bar hai (L03 Rule). Inside bar ko skip karte hain — is par IDM, BOS, CHoCH ya OB mat mark karo.`,
      };
    }
  }

  // 1B. Speaker Guided Practice Exact-Target Grading (when active prompt expects one specific event)
  if (opts.expectedTarget && tool !== 'HLINE') {
    const tgt = opts.expectedTarget;
    const cat = tgt.category ?? inferDefaultSkillCategory(tgt.tool as Exclude<DrawingToolType, 'NONE'>, tgt.direction);
    const ruleName = tgt.ruleName ?? MAPPING_SKILL_META[cat].ruleName;
    const hasBox = tgt.top !== undefined && tgt.bottom !== undefined;
    const baseHint = tgt.hintHinglish ?? 'Rule ke hisaab se exact candle level dobara check karo.';

    if (tool !== tgt.tool) {
      return {
        accepted: false,
        correctedTool: tool,
        actualCorrectTool: tgt.tool,
        normalizedPrice: rounded,
        label: `Galat Tool (${TOOL_NICE_NAME[tgt.tool]} Chuno)`,
        color: '#F23645',
        ruleName,
        skillCategory: cat,
        detectedDirection: tgt.direction,
        suggestedPrice: tgt.price,
        suggestedTop: tgt.top ?? null,
        suggestedBottom: tgt.bottom ?? null,
        suggestedTime: tgt.time ?? null,
        suggestedLabel: tgt.label,
        hintHinglish: `Galat Tool! Abhi Speaker ne ${MAPPING_SKILL_META[cat].label} puchha hai — upar se ${TOOL_NICE_NAME[tgt.tool]}${tgt.direction ? ` (${dirWord(tgt.direction)})` : ''} chuno.`,
        messageHinglish: `Galat Tool! Abhi ${MAPPING_SKILL_META[cat].label} mark karna hai (${TOOL_NICE_NAME[tgt.tool]}). Sahi jagah: ${tgt.label}.`,
      };
    }

    // Check explicit Bullish/Bearish direction if user armed a non-AUTO direction
    if (tgt.direction && expectedDir !== 'AUTO' && expectedDir !== tgt.direction) {
      return {
        accepted: false,
        correctedTool: tool,
        actualCorrectTool: tgt.tool,
        normalizedPrice: rounded,
        label: `Galat Direction (${dirWord(tgt.direction)} Hai)`,
        color: '#F23645',
        ruleName,
        skillCategory: cat,
        detectedDirection: tgt.direction,
        suggestedPrice: tgt.price,
        suggestedTop: tgt.top ?? null,
        suggestedBottom: tgt.bottom ?? null,
        suggestedTime: tgt.time ?? null,
        suggestedLabel: tgt.label,
        hintHinglish: `Galat Direction! Ye ${dirWord(tgt.direction)} setup hai, ${dirWord(expectedDir)} nahi — toolbar me ${dirWord(tgt.direction)} switch karo aur dobara lagao.`,
        messageHinglish: `Galat Direction! Ye ${dirWord(tgt.direction)} ${MAPPING_SKILL_META[cat].shortLabel} hai, ${dirWord(expectedDir)} nahi. Sahi jagah: ${tgt.label}.`,
      };
    }

    let targetHit = false;
    let tooWide = false;
    if (hasBox) {
      const top = tgt.top!;
      const bottom = tgt.bottom!;
      const zHeight = Math.max(0.25, top - bottom);
      const pad = Math.max(tol * 0.55, zHeight * 0.35);
      if (opts.price2 !== undefined) {
        const bLow = Math.min(rounded, opts.price2);
        const bHigh = Math.max(rounded, opts.price2);
        const overlap = Math.min(bHigh + pad, top) - Math.max(bLow - pad, bottom);
        const bHeight = bHigh - bLow;
        tooWide = bHeight > Math.max(tol * 3.8, zHeight * 4.5);
        targetHit = overlap > 0 && !tooWide;
      } else {
        targetHit = rounded >= bottom - pad && rounded <= top + pad;
      }
    } else {
      targetHit = Math.abs(rounded - tgt.price) <= tol * 1.15;
    }

    if (targetHit) {
      return {
        accepted: true,
        correctedTool: tool,
        normalizedPrice: Number(tgt.price.toFixed(2)),
        label: `Sahi ${MAPPING_SKILL_META[cat].shortLabel} ✓ (${hasBox ? `${tgt.bottom!.toFixed(2)}–${tgt.top!.toFixed(2)}` : tgt.price.toFixed(2)})`,
        color: '#089981',
        ruleName,
        skillCategory: cat,
        detectedDirection: tgt.direction,
        suggestedPrice: tgt.price,
        suggestedTop: tgt.top ?? null,
        suggestedBottom: tgt.bottom ?? null,
        suggestedTime: tgt.time ?? null,
        suggestedLabel: tgt.label,
        hintHinglish: `Bilkul sahi ${MAPPING_SKILL_META[cat].label}!`,
        messageHinglish: `Shabaash! Sahi ${MAPPING_SKILL_META[cat].label} ✓ — ${tgt.label}. Ab Next / Play se aage badho.`,
      };
    }

    return {
      accepted: false,
      correctedTool: tool,
      normalizedPrice: rounded,
      label: tooWide ? `${MAPPING_SKILL_META[cat].shortLabel} Box Bada Hai` : `Galat ${MAPPING_SKILL_META[cat].shortLabel}`,
      color: '#F23645',
      ruleName,
      skillCategory: cat,
      detectedDirection: tgt.direction,
      suggestedPrice: tgt.price,
      suggestedTop: tgt.top ?? null,
      suggestedBottom: tgt.bottom ?? null,
      suggestedTime: tgt.time ?? null,
      suggestedLabel: tgt.label,
      hintHinglish: tooWide
        ? `Aapka box bahut bada hai — sirf exact ${MAPPING_SKILL_META[cat].shortLabel} candle/gap ke upar tightly draw karo.`
        : buildDirectionalNudge(midPrice, tgt.price, baseHint),
      messageHinglish: tooWide
        ? `Box bahut bada tha. Sahi ${MAPPING_SKILL_META[cat].label} sirf yahan hai: ${tgt.label}.`
        : `Galat Jagah! Sahi ${MAPPING_SKILL_META[cat].label} yahan hai: ${tgt.label}.`,
    };
  }

  const truth = collectChartTruth(smc, maxLecture);

  // Helper: Check what ACTUALLY exists at checkPrice when the chosen tool fails
  const diagnoseCrossToolMismatch = (
    chosenTool: Exclude<DrawingToolType, 'NONE'>,
    checkPrice: number
  ): {
    actualTool: DrawingToolType;
    actualPrice: number;
    actualLabel: string;
    actualZone?: SmcZone;
    hintNoSpoiler: string;
    hinglishReason: string;
  } | null => {
    const bosHit = findNearestLevel(truth.bosLevels, checkPrice, tol);
    const chochHit = findNearestLevel(truth.chochLevels, checkPrice, tol);
    const idmHit = findNearestLevel(truth.idmLevels, checkPrice, tol);
    const sweepHit = findNearestLevel(truth.sweepLevels, checkPrice, tol);
    const obHit = zonePriorityMatch(truth.obCandidates, checkPrice, tol);
    const fvgHit = zonePriorityMatch(truth.fvgCandidates, checkPrice, tol);

    if (chosenTool === 'CHOCH_MARK' && bosHit.matched) {
      return {
        actualTool: 'BOS_MARK',
        actualPrice: bosHit.matched.price,
        actualLabel: `BOS @ ${bosHit.matched.price.toFixed(2)}`,
        hintNoSpoiler:
          'Galat Tool! Jahan aapne click kiya wahan trend reverse nahi, continue (BOS) ho raha hai — CHoCH ke liye protected HL/LH dekho.',
        hinglishReason: `Galat Tool! Yahan CHoCH nahi, BOS (${bosHit.matched.price.toFixed(2)}) hoga — market trend reverse nahi kar raha, pichle HH/LL ko Body Close se break karke trend continue kar raha hai.`,
      };
    }
    if (chosenTool === 'BOS_MARK' && chochHit.matched) {
      return {
        actualTool: 'CHOCH_MARK',
        actualPrice: chochHit.matched.price,
        actualLabel: `CHoCH (Body Close) @ ${chochHit.matched.price.toFixed(2)}`,
        hintNoSpoiler:
          'Galat Tool! Ye trend continuation (BOS) nahi, reversal boundary (CHoCH — protected HL/LH) hai.',
        hinglishReason: `Galat Tool! Yahan BOS nahi, CHoCH (Body Close) (${chochHit.matched.price.toFixed(2)}) hoga — ye protected HL/LH boundary hai jiske Body Close break par trend reverse hota hai.`,
      };
    }
    if ((chosenTool === 'BOS_MARK' || chosenTool === 'CHOCH_MARK') && sweepHit.matched) {
      const segSweep = smc.structuralSegments.find(
        (s) => s.type.startsWith('SWEEP_') && Math.abs(s.price - checkPrice) <= tol
      );
      if (segSweep || !bosHit.matched) {
        return {
          actualTool: 'SWEEP_MARK',
          actualPrice: sweepHit.matched.price,
          actualLabel: `Sweep @ ${sweepHit.matched.price.toFixed(2)}`,
          hintNoSpoiler: `Galat Tool! Yahan ${chosenTool === 'BOS_MARK' ? 'BOS' : 'CHoCH'} nahi, sirf Liquidity Sweep (wick) hai kyunki body bahar close nahi hui.`,
          hinglishReason: `Galat Tool! Yahan ${chosenTool === 'BOS_MARK' ? 'BOS' : 'CHoCH'} nahi, sirf Liquidity Sweep (${sweepHit.matched.label} @ ${sweepHit.matched.price.toFixed(2)}) hai kyunki candle ki body level ke bahar close nahi hui — sirf wick ne stop hunt kiya hai.`,
        };
      }
    }
    if ((chosenTool === 'BOS_MARK' || chosenTool === 'CHOCH_MARK') && idmHit.matched) {
      return {
        actualTool: 'IDM_MARK',
        actualPrice: idmHit.matched.price,
        actualLabel: `IDM @ ${idmHit.matched.price.toFixed(2)}`,
        hintNoSpoiler: `Galat Tool! Ye ${chosenTool === 'BOS_MARK' ? 'BOS' : 'CHoCH'} nahi, pehla pullback IDM (Inducement) hai.`,
        hinglishReason: `Galat Tool! Ye ${chosenTool === 'BOS_MARK' ? 'BOS' : 'CHoCH'} nahi, IDM (Inducement) (${idmHit.matched.price.toFixed(2)}) hai — yahan sirf pehla pullback liquidity sweep ho raha hai, trend break nahi.`,
      };
    }
    if (chosenTool === 'IDM_MARK' && chochHit.matched) {
      return {
        actualTool: 'CHOCH_MARK',
        actualPrice: chochHit.matched.price,
        actualLabel: `CHoCH (Body Close) @ ${chochHit.matched.price.toFixed(2)}`,
        hintNoSpoiler:
          'Galat Tool! Ye chhota IDM nahi, major protected CHoCH (HL/LH) boundary hai.',
        hinglishReason: `Galat Tool! Ye chhota IDM nahi, major protected CHoCH (Body Close) boundary (${chochHit.matched.price.toFixed(2)}) hai.`,
      };
    }
    if (chosenTool === 'IDM_MARK' && bosHit.matched) {
      return {
        actualTool: 'BOS_MARK',
        actualPrice: bosHit.matched.price,
        actualLabel: `BOS @ ${bosHit.matched.price.toFixed(2)}`,
        hintNoSpoiler: 'Galat Tool! Ye IDM nahi, trend continuation BOS level hai.',
        hinglishReason: `Galat Tool! Ye IDM nahi, trend continuation BOS level (${bosHit.matched.price.toFixed(2)}) hai.`,
      };
    }
    if (chosenTool === 'OB_BOX' && fvgHit && !obHit) {
      return {
        actualTool: 'FVG_BOX',
        actualPrice: fvgHit.equilibrium,
        actualLabel: `FVG (${fvgHit.bottom.toFixed(2)}–${fvgHit.top.toFixed(2)})`,
        actualZone: fvgHit,
        hintNoSpoiler:
          'Galat Tool! Yahan Order Block nahi, 3-candle Fair Value Gap (FVG) hai — FVG Box [F] use karo.',
        hinglishReason: `Galat Tool! Yahan Order Block nahi, 3-candle FVG (${fvgHit.bottom.toFixed(2)}–${fvgHit.top.toFixed(2)}) hai — iske liye FVG Box tool chuno.`,
      };
    }
    if (chosenTool === 'FVG_BOX' && obHit && !fvgHit) {
      return {
        actualTool: 'OB_BOX',
        actualPrice: obHit.mt50,
        actualLabel: `OB (${obHit.bottom.toFixed(2)}–${obHit.top.toFixed(2)})`,
        actualZone: obHit,
        hintNoSpoiler:
          'Galat Tool! Yahan FVG nahi, Untapped Order Block (OB) hai — OB Box [O] use karo.',
        hinglishReason: `Galat Tool! Yahan FVG nahi, Untapped Order Block (${obHit.bottom.toFixed(2)}–${obHit.top.toFixed(2)}) hai — iske liye OB Box tool chuno.`,
      };
    }
    return null;
  };

  if (tool === 'OB_BOX') {
    const dirCandidates = truth.obCandidates.filter((z) => zoneMatchesDirection(z, expectedDir));
    const checkList = expectedDir === 'AUTO' ? truth.obCandidates : dirCandidates;

    const boxCheck =
      opts.price2 !== undefined
        ? zoneBoxOverlapMatch(checkList, rounded, opts.price2, tol)
        : { hit: zonePriorityMatch(checkList, rounded, tol), tooWide: false, candidate: null };
    const hit = boxCheck.hit;
    if (hit) {
      const zDir = zoneDirection(hit);
      const cat: MappingSkillCategory = zDir === 'BEAR' ? 'OB_BEAR' : 'OB_BULL';
      return {
        accepted: true,
        correctedTool: tool,
        normalizedPrice: Number(hit.mt50.toFixed(2)),
        label: `Sahi ${zDir ? `${dirWord(zDir)} ` : ''}OB ✓ (${hit.bottom.toFixed(2)}–${hit.top.toFixed(2)})`,
        color: zDir === 'BEAR' ? '#BE123C' : '#089981',
        ruleName: MAPPING_SKILL_META[cat].ruleName,
        skillCategory: cat,
        detectedDirection: zDir,
        hintHinglish: `Sahi ${dirWord(zDir)} Order Block!`,
        messageHinglish: `Sahi ${dirWord(zDir)} Order Block ✓! Aapka box untapped ${hit.kind.replace(/_/g, ' ')} (${hit.bottom.toFixed(2)}–${hit.top.toFixed(2)}) se match ho gaya — 50% MT ${hit.mt50.toFixed(2)} intact hai.`,
        suggestedPrice: hit.mt50,
        suggestedTop: hit.top,
        suggestedBottom: hit.bottom,
        suggestedTime: hit.time,
        suggestedLabel: `${hit.kind.replace(/_/g, ' ')} (${hit.bottom.toFixed(2)}–${hit.top.toFixed(2)})`,
      };
    }

    // Check if user hit an OPPOSITE-direction OB (wrong Bullish/Bearish choice!)
    if (expectedDir !== 'AUTO') {
      const oppList = truth.obCandidates.filter((z) => !zoneMatchesDirection(z, expectedDir));
      const oppCheck =
        opts.price2 !== undefined
          ? zoneBoxOverlapMatch(oppList, rounded, opts.price2, tol)
          : { hit: zonePriorityMatch(oppList, rounded, tol), tooWide: false, candidate: null };
      if (oppCheck.hit) {
        const actualDir = zoneDirection(oppCheck.hit);
        const cat: MappingSkillCategory = expectedDir === 'BEAR' ? 'OB_BEAR' : 'OB_BULL';
        return {
          accepted: false,
          correctedTool: tool,
          actualCorrectTool: 'OB_BOX',
          normalizedPrice: rounded,
          label: `Galat Direction: Ye ${dirWord(actualDir)} OB Hai`,
          color: '#F23645',
          ruleName: MAPPING_SKILL_META[cat].ruleName,
          skillCategory: cat,
          detectedDirection: actualDir,
          suggestedPrice: oppCheck.hit.mt50,
          suggestedTop: oppCheck.hit.top,
          suggestedBottom: oppCheck.hit.bottom,
          suggestedTime: oppCheck.hit.time,
          suggestedLabel: `${dirWord(actualDir)} OB @ ${oppCheck.hit.bottom.toFixed(2)}–${oppCheck.hit.top.toFixed(2)}`,
          hintHinglish: `Galat Direction! Ye ${dirWord(actualDir)} OB hai, ${dirWord(expectedDir)} OB nahi — toolbar me ${dirWord(actualDir)} chuno ya ${dirWord(expectedDir)} OB dhundho.`,
          messageHinglish: `Galat Direction! Yahan ${dirWord(actualDir)} Order Block (${oppCheck.hit.bottom.toFixed(2)}–${oppCheck.hit.top.toFixed(2)}) hai, ${dirWord(expectedDir)} nahi.`,
        };
      }
    }

    const best = nearestZone(checkList.length > 0 ? checkList : truth.obCandidates, midPrice);
    const cat = inferDefaultSkillCategory(tool, expectedDir, best);
    if (boxCheck.tooWide && best) {
      return {
        accepted: false,
        correctedTool: tool,
        normalizedPrice: rounded,
        label: `OB Box Bada Hai`,
        color: '#F23645',
        ruleName: MAPPING_SKILL_META[cat].ruleName,
        skillCategory: cat,
        detectedDirection: zoneDirection(best),
        suggestedPrice: best.mt50,
        suggestedTop: best.top,
        suggestedBottom: best.bottom,
        suggestedTime: best.time,
        suggestedLabel: `${best.kind.replace(/_/g, ' ')} @ ${best.bottom.toFixed(2)}–${best.top.toFixed(2)}`,
        hintHinglish:
          'Aapka OB box bahut bada hai — sirf ek aakhiri opposite candle (high se low) ko tightly cover karo.',
        messageHinglish: `Galat OB Box! Aapka box bahut bada hai. Sahi ${best.kind.replace(/_/g, ' ')} sirf yahan lagao: ${best.bottom.toFixed(2)}–${best.top.toFixed(2)}.`,
      };
    }

    const mismatch = diagnoseCrossToolMismatch(tool, midPrice);
    if (mismatch) {
      return {
        accepted: false,
        correctedTool: tool,
        actualCorrectTool: mismatch.actualTool,
        normalizedPrice: rounded,
        label: `Galat: Yahan ${mismatch.actualTool.replace('_BOX', '')}`,
        color: '#F23645',
        ruleName: MAPPING_SKILL_META[cat].ruleName,
        skillCategory: cat,
        suggestedPrice: mismatch.actualPrice,
        suggestedTop: mismatch.actualZone?.top ?? null,
        suggestedBottom: mismatch.actualZone?.bottom ?? null,
        suggestedTime: mismatch.actualZone?.time ?? null,
        suggestedLabel: mismatch.actualLabel,
        hintHinglish: mismatch.hintNoSpoiler,
        messageHinglish: mismatch.hinglishReason,
      };
    }

    return {
      accepted: false,
      correctedTool: tool,
      normalizedPrice: rounded,
      label: `Galat OB (${rounded})`,
      color: '#F23645',
      ruleName: MAPPING_SKILL_META[cat].ruleName,
      skillCategory: cat,
      detectedDirection: best ? zoneDirection(best) : undefined,
      suggestedPrice: best ? best.mt50 : null,
      suggestedTop: best ? best.top : null,
      suggestedBottom: best ? best.bottom : null,
      suggestedTime: best ? best.time : null,
      suggestedLabel: best ? `${best.kind.replace(/_/g, ' ')} @ ${best.bottom.toFixed(2)}–${best.top.toFixed(2)}` : null,
      hintHinglish: best
        ? buildDirectionalNudge(
            midPrice,
            best.mt50,
            'FVG wali tez displacement move ke theek pehle ki aakhiri opposite candle (untapped, 50% MT intact) dhundho.'
          )
        : `Abhi chart par koi valid untapped ${expectedDir !== 'AUTO' ? `${dirWord(expectedDir)} ` : ''}Order Block nahi hai — aage candles chalao.`,
      messageHinglish: best
        ? `Galat OB! Yahan valid Untapped Order Block nahi hai (ya mitigate ho chuka hai). Sahi jagah yahan lagao: ${best.bottom.toFixed(2)}–${best.top.toFixed(2)} (${best.kind.replace(/_/g, ' ')}).`
        : `Galat OB! Abhi chart par koi valid Untapped ${expectedDir !== 'AUTO' ? `${dirWord(expectedDir)} ` : ''}Order Block nahi hai — FVG + Displacement wali akhiri opposite candle banne ka wait karo.`,
    };
  }

  if (tool === 'FVG_BOX') {
    const dirCandidates = truth.fvgCandidates.filter((z) => zoneMatchesDirection(z, expectedDir));
    const checkList = expectedDir === 'AUTO' ? truth.fvgCandidates : dirCandidates;

    const boxCheck =
      opts.price2 !== undefined
        ? zoneBoxOverlapMatch(checkList, rounded, opts.price2, tol)
        : { hit: zonePriorityMatch(checkList, rounded, tol), tooWide: false, candidate: null };
    const hit = boxCheck.hit;
    if (hit) {
      const zDir = zoneDirection(hit);
      const cat: MappingSkillCategory = zDir === 'BEAR' ? 'FVG_BEAR' : 'FVG_BULL';
      return {
        accepted: true,
        correctedTool: tool,
        normalizedPrice: Number(hit.equilibrium.toFixed(2)),
        label: `Sahi ${zDir ? `${dirWord(zDir)} ` : ''}FVG ✓ (${hit.bottom.toFixed(2)}–${hit.top.toFixed(2)})`,
        color: zDir === 'BEAR' ? '#BE123C' : '#089981',
        ruleName: MAPPING_SKILL_META[cat].ruleName,
        skillCategory: cat,
        detectedDirection: zDir,
        hintHinglish: `Sahi ${dirWord(zDir)} FVG!`,
        messageHinglish: `Sahi ${dirWord(zDir)} FVG / Imbalance ✓! Aapka box 3-candle gap (${hit.bottom.toFixed(2)}–${hit.top.toFixed(2)}) se bilkul match ho gaya.`,
        suggestedPrice: hit.equilibrium,
        suggestedTop: hit.top,
        suggestedBottom: hit.bottom,
        suggestedTime: hit.time,
        suggestedLabel: `${hit.kind.replace(/_/g, ' ')} (${hit.bottom.toFixed(2)}–${hit.top.toFixed(2)})`,
      };
    }

    // Opposite-direction FVG check
    if (expectedDir !== 'AUTO') {
      const oppList = truth.fvgCandidates.filter((z) => !zoneMatchesDirection(z, expectedDir));
      const oppCheck =
        opts.price2 !== undefined
          ? zoneBoxOverlapMatch(oppList, rounded, opts.price2, tol)
          : { hit: zonePriorityMatch(oppList, rounded, tol), tooWide: false, candidate: null };
      if (oppCheck.hit) {
        const actualDir = zoneDirection(oppCheck.hit);
        const cat: MappingSkillCategory = expectedDir === 'BEAR' ? 'FVG_BEAR' : 'FVG_BULL';
        return {
          accepted: false,
          correctedTool: tool,
          actualCorrectTool: 'FVG_BOX',
          normalizedPrice: rounded,
          label: `Galat Direction: Ye ${dirWord(actualDir)} FVG Hai`,
          color: '#F23645',
          ruleName: MAPPING_SKILL_META[cat].ruleName,
          skillCategory: cat,
          detectedDirection: actualDir,
          suggestedPrice: oppCheck.hit.equilibrium,
          suggestedTop: oppCheck.hit.top,
          suggestedBottom: oppCheck.hit.bottom,
          suggestedTime: oppCheck.hit.time,
          suggestedLabel: `${dirWord(actualDir)} FVG @ ${oppCheck.hit.bottom.toFixed(2)}–${oppCheck.hit.top.toFixed(2)}`,
          hintHinglish: `Galat Direction! Ye ${dirWord(actualDir)} FVG hai, ${dirWord(expectedDir)} FVG nahi — toolbar me ${dirWord(actualDir)} switch karo ya ${dirWord(expectedDir)} gap dhundho.`,
          messageHinglish: `Galat Direction! Ye ${dirWord(actualDir)} FVG (${oppCheck.hit.bottom.toFixed(2)}–${oppCheck.hit.top.toFixed(2)}) hai, ${dirWord(expectedDir)} nahi.`,
        };
      }
    }

    const best = nearestZone(checkList.length > 0 ? checkList : truth.fvgCandidates, midPrice);
    const cat = inferDefaultSkillCategory(tool, expectedDir, best);
    if (boxCheck.tooWide && best) {
      return {
        accepted: false,
        correctedTool: tool,
        normalizedPrice: rounded,
        label: `FVG Box Bada Hai`,
        color: '#F23645',
        ruleName: MAPPING_SKILL_META[cat].ruleName,
        skillCategory: cat,
        detectedDirection: zoneDirection(best),
        suggestedPrice: best.equilibrium,
        suggestedTop: best.top,
        suggestedBottom: best.bottom,
        suggestedTime: best.time,
        suggestedLabel: `${best.kind.replace(/_/g, ' ')} @ ${best.bottom.toFixed(2)}–${best.top.toFixed(2)}`,
        hintHinglish:
          'FVG box bahut bada hai — sirf Candle 1 aur Candle 3 ke wicks ke beech ke khali gap par tightly draw karo.',
        messageHinglish: `Galat FVG Box! Box bahut bada hai. Sahi FVG (Candle 1 aur 3 ke wicks ke beech gap) yahan lagao: ${best.bottom.toFixed(2)}–${best.top.toFixed(2)}.`,
      };
    }

    const mismatch = diagnoseCrossToolMismatch(tool, midPrice);
    if (mismatch) {
      return {
        accepted: false,
        correctedTool: tool,
        actualCorrectTool: mismatch.actualTool,
        normalizedPrice: rounded,
        label: `Galat: Yahan ${mismatch.actualTool.replace('_BOX', '')}`,
        color: '#F23645',
        ruleName: MAPPING_SKILL_META[cat].ruleName,
        skillCategory: cat,
        suggestedPrice: mismatch.actualPrice,
        suggestedTop: mismatch.actualZone?.top ?? null,
        suggestedBottom: mismatch.actualZone?.bottom ?? null,
        suggestedTime: mismatch.actualZone?.time ?? null,
        suggestedLabel: mismatch.actualLabel,
        hintHinglish: mismatch.hintNoSpoiler,
        messageHinglish: mismatch.hinglishReason,
      };
    }

    return {
      accepted: false,
      correctedTool: tool,
      normalizedPrice: rounded,
      label: `Galat FVG (${rounded})`,
      color: '#F23645',
      ruleName: MAPPING_SKILL_META[cat].ruleName,
      skillCategory: cat,
      detectedDirection: best ? zoneDirection(best) : undefined,
      suggestedPrice: best ? best.equilibrium : null,
      suggestedTop: best ? best.top : null,
      suggestedBottom: best ? best.bottom : null,
      suggestedTime: best ? best.time : null,
      suggestedLabel: best ? `${best.kind.replace(/_/g, ' ')} @ ${best.bottom.toFixed(2)}–${best.top.toFixed(2)}` : null,
      hintHinglish: best
        ? buildDirectionalNudge(
            midPrice,
            best.equilibrium,
            '3-candle imbalance dhundho jahan Candle 1 aur Candle 3 ke wicks ke beech khali gap abhi tak bhara na ho.'
          )
        : `Abhi chart par koi open unfilled ${expectedDir !== 'AUTO' ? `${dirWord(expectedDir)} ` : ''}FVG nahi hai — displacement candle banne do.`,
      messageHinglish: best
        ? `Galat FVG! Yahan unfilled FVG nahi hai. Sahi jagah yahan lagao: ${best.bottom.toFixed(2)}–${best.top.toFixed(2)}.`
        : `Galat FVG! Abhi chart par koi open Untapped ${expectedDir !== 'AUTO' ? `${dirWord(expectedDir)} ` : ''}FVG nahi hai — strong displacement candle ke baad gap banne do.`,
    };
  }

  if (tool === 'FIBO_50') {
    const { matched, closest } = findNearestLevel(truth.fiboTargets, rounded, tol * 1.15);
    if (matched) {
      return {
        accepted: true,
        correctedTool: tool,
        normalizedPrice: Number(matched.price.toFixed(2)),
        label: `Sahi ${matched.label} ✓ (${matched.price.toFixed(2)})`,
        color: '#D97706',
        ruleName: MAPPING_SKILL_META.FIBO_50.ruleName,
        skillCategory: 'FIBO_50',
        suggestedPrice: matched.price,
        suggestedLabel: matched.label,
        hintHinglish: 'Sahi Fibo level!',
        messageHinglish: `Sahi Fibo ✓ (${matched.label} @ ${matched.price.toFixed(2)})! Yaad rakho: Uptrend BUY hamesha Discount (<0.5 Eq ${smc.equilibrium50.toFixed(2)}) aur Downtrend SELL hamesha Premium (>0.5 Eq) me lete hain.`,
      };
    }

    return {
      accepted: false,
      correctedTool: tool,
      normalizedPrice: rounded,
      label: `Galat Fibo (${rounded})`,
      color: '#F23645',
      ruleName: MAPPING_SKILL_META.FIBO_50.ruleName,
      skillCategory: 'FIBO_50',
      suggestedPrice: closest?.price ?? smc.equilibrium50,
      suggestedLabel: closest ? `${closest.label} @ ${closest.price.toFixed(2)}` : `Fibo 0.50 Eq @ ${smc.equilibrium50.toFixed(2)}`,
      hintHinglish: buildDirectionalNudge(
        rounded,
        smc.equilibrium50,
        'Active Dealing Range ke low aur high ke bilkul beech (0.50 Eq) ya OTE (0.618–0.79) par click karo.'
      ),
      messageHinglish: `Mana hai! ${rounded.toFixed(2)} active Dealing Range (${smc.dealingRangeLow.toFixed(2)}–${smc.dealingRangeHigh.toFixed(2)}) ke 0.50 Eq (${smc.equilibrium50.toFixed(2)}) ya OTE (0.618–0.79) se door hai. Sahi Fibo 0.50 Eq yahan hoga: ${smc.equilibrium50.toFixed(2)}.`,
    };
  }

  if (tool === 'IDM_MARK') {
    const { matched, closest } = findNearestLevel(truth.idmLevels, rounded, tol);
    if (matched) {
      return {
        accepted: true,
        correctedTool: tool,
        normalizedPrice: Number(matched.price.toFixed(2)),
        label: `Sahi IDM ✓ (${matched.price.toFixed(2)})`,
        color: '#7C3AED',
        ruleName: MAPPING_SKILL_META.IDM.ruleName,
        skillCategory: 'IDM',
        suggestedPrice: matched.price,
        suggestedLabel: matched.label,
        hintHinglish: 'Sahi IDM!',
        messageHinglish: `Sahi IDM ✓ (${matched.price.toFixed(2)})! Pullback IDM lene ke baad hi trend ka extreme HH (uptrend) ya LL (downtrend) confirm hota hai.`,
      };
    }

    const mismatch = diagnoseCrossToolMismatch(tool, rounded);
    if (mismatch) {
      return {
        accepted: false,
        correctedTool: tool,
        actualCorrectTool: mismatch.actualTool,
        normalizedPrice: rounded,
        label: `Galat Tool (${mismatch.actualLabel})`,
        color: '#F23645',
        ruleName: MAPPING_SKILL_META.IDM.ruleName,
        skillCategory: 'IDM',
        suggestedPrice: mismatch.actualPrice,
        suggestedLabel: mismatch.actualLabel,
        hintHinglish: mismatch.hintNoSpoiler,
        messageHinglish: mismatch.hinglishReason,
      };
    }

    return {
      accepted: false,
      correctedTool: tool,
      normalizedPrice: rounded,
      label: `Galat IDM (${rounded})`,
      color: '#F23645',
      ruleName: MAPPING_SKILL_META.IDM.ruleName,
      skillCategory: 'IDM',
      suggestedPrice: closest?.price ?? null,
      suggestedLabel: closest ? `${closest.label} @ ${closest.price.toFixed(2)}` : null,
      hintHinglish: buildDirectionalNudge(
        rounded,
        closest?.price ?? null,
        closest
          ? 'Recent extreme (HH/LL) ke theek left sabse pehla valid pullback wick dhundho (Inside Bars skip karo).'
          : 'Abhi chart par koi clear valid pullback IDM nahi bana — aage candles chalao.'
      ),
      messageHinglish: closest
        ? `Galat IDM! ${rounded.toFixed(2)} valid Inducement nahi hai. Yahan lagao (sahi jagah): ${closest.price.toFixed(2)}.`
        : `Galat IDM! Abhi chart par koi clear pullback IDM confirm nahi hua — valid pullback banne ka wait karo.`,
    };
  }

  if (tool === 'BOS_MARK') {
    const dirLevels =
      expectedDir === 'AUTO'
        ? truth.bosLevels
        : truth.bosLevels.filter((l) => !l.direction || l.direction === expectedDir);
    const { matched, closest } = findNearestLevel(dirLevels, rounded, tol);
    if (matched) {
      return {
        accepted: true,
        correctedTool: tool,
        normalizedPrice: Number(matched.price.toFixed(2)),
        label: `Sahi ${matched.direction ? `${dirWord(matched.direction)} ` : ''}BOS ✓ (${matched.price.toFixed(2)})`,
        color: '#2563EB',
        ruleName: MAPPING_SKILL_META.BOS.ruleName,
        skillCategory: 'BOS',
        detectedDirection: matched.direction,
        suggestedPrice: matched.price,
        suggestedLabel: matched.label,
        hintHinglish: 'Sahi BOS!',
        messageHinglish: `Sahi BOS ✓ (${matched.price.toFixed(2)})! Confirmed ${smc.confirmedExtremeTag ?? 'Swing'} par BODY CLOSE hone par hi BOS maante hain, wick par nahi.`,
      };
    }

    if (expectedDir !== 'AUTO') {
      const opp = findNearestLevel(
        truth.bosLevels.filter((l) => l.direction && l.direction !== expectedDir),
        rounded,
        tol
      );
      if (opp.matched) {
        return {
          accepted: false,
          correctedTool: tool,
          actualCorrectTool: 'BOS_MARK',
          normalizedPrice: rounded,
          label: `Galat Direction: Ye ${dirWord(opp.matched.direction)} BOS Hai`,
          color: '#F23645',
          ruleName: MAPPING_SKILL_META.BOS.ruleName,
          skillCategory: 'BOS',
          detectedDirection: opp.matched.direction,
          suggestedPrice: opp.matched.price,
          suggestedLabel: opp.matched.label,
          hintHinglish: `Galat Direction! Ye ${dirWord(opp.matched.direction)} BOS hai, ${dirWord(expectedDir)} BOS nahi — direction switch karo.`,
          messageHinglish: `Galat Direction! Yahan ${dirWord(opp.matched.direction)} BOS (${opp.matched.price.toFixed(2)}) hai, ${dirWord(expectedDir)} nahi.`,
        };
      }
    }

    const mismatch = diagnoseCrossToolMismatch(tool, rounded);
    if (mismatch) {
      return {
        accepted: false,
        correctedTool: tool,
        actualCorrectTool: mismatch.actualTool,
        normalizedPrice: rounded,
        label: `Galat Tool: Yahan ${mismatch.actualTool.replace('_MARK', '')}`,
        color: '#F23645',
        ruleName: MAPPING_SKILL_META.BOS.ruleName,
        skillCategory: 'BOS',
        suggestedPrice: mismatch.actualPrice,
        suggestedLabel: mismatch.actualLabel,
        hintHinglish: mismatch.hintNoSpoiler,
        messageHinglish: mismatch.hinglishReason,
      };
    }

    const fallbackClosest = closest ?? findNearestLevel(truth.bosLevels, rounded, tol).closest;
    return {
      accepted: false,
      correctedTool: tool,
      normalizedPrice: rounded,
      label: `Galat BOS (${rounded})`,
      color: '#F23645',
      ruleName: MAPPING_SKILL_META.BOS.ruleName,
      skillCategory: 'BOS',
      detectedDirection: fallbackClosest?.direction,
      suggestedPrice: fallbackClosest?.price ?? null,
      suggestedLabel: fallbackClosest ? `${fallbackClosest.label} @ ${fallbackClosest.price.toFixed(2)}` : null,
      hintHinglish: buildDirectionalNudge(
        rounded,
        fallbackClosest?.price ?? null,
        fallbackClosest
          ? 'IDM lene ke baad confirmed HH/LL ko Body Close se todne wala level dhundho (wick sweep nahi).'
          : 'Pehle IDM take hone do, uske baad hi confirmed HH/LL par BOS banega.'
      ),
      messageHinglish: fallbackClosest
        ? `Galat BOS! ${rounded.toFixed(2)} BOS level nahi hai. Yahan lagao (sahi jagah): ${fallbackClosest.price.toFixed(2)}.`
        : `Galat BOS! Pehle IDM take hone do, uske baad confirmed HH/LL Body Close break par hi BOS mark karo.`,
    };
  }

  if (tool === 'CHOCH_MARK') {
    const dirLevels =
      expectedDir === 'AUTO'
        ? truth.chochLevels
        : truth.chochLevels.filter((l) => !l.direction || l.direction === expectedDir);
    const { matched, closest } = findNearestLevel(dirLevels, rounded, tol);
    if (matched) {
      return {
        accepted: true,
        correctedTool: tool,
        normalizedPrice: Number(matched.price.toFixed(2)),
        label: `Sahi ${matched.direction ? `${dirWord(matched.direction)} ` : ''}CHoCH (Body Close) ✓ (${matched.price.toFixed(2)})`,
        color: '#EA580C',
        ruleName: MAPPING_SKILL_META.CHOCH.ruleName,
        skillCategory: 'CHOCH',
        detectedDirection: matched.direction,
        suggestedPrice: matched.price,
        suggestedLabel: matched.label,
        hintHinglish: 'Sahi CHoCH (Body Close)!',
        messageHinglish: `Sahi CHoCH ✓ (${matched.price.toFixed(2)})! Jab protected HL (uptrend) / LH (downtrend) Body Close se tuta tabhi trend reversal (CHoCH) confirm hota hai.`,
      };
    }

    if (expectedDir !== 'AUTO') {
      const opp = findNearestLevel(
        truth.chochLevels.filter((l) => l.direction && l.direction !== expectedDir),
        rounded,
        tol
      );
      if (opp.matched) {
        return {
          accepted: false,
          correctedTool: tool,
          actualCorrectTool: 'CHOCH_MARK',
          normalizedPrice: rounded,
          label: `Galat Direction: Ye ${dirWord(opp.matched.direction)} CHoCH Hai`,
          color: '#F23645',
          ruleName: MAPPING_SKILL_META.CHOCH.ruleName,
          skillCategory: 'CHOCH',
          detectedDirection: opp.matched.direction,
          suggestedPrice: opp.matched.price,
          suggestedLabel: opp.matched.label,
          hintHinglish: `Galat Direction! Ye ${dirWord(opp.matched.direction)} CHoCH hai, ${dirWord(expectedDir)} CHoCH nahi — direction switch karo.`,
          messageHinglish: `Galat Direction! Yahan ${dirWord(opp.matched.direction)} CHoCH (${opp.matched.price.toFixed(2)}) hai, ${dirWord(expectedDir)} nahi.`,
        };
      }
    }

    const mismatch = diagnoseCrossToolMismatch(tool, rounded);
    if (mismatch) {
      return {
        accepted: false,
        correctedTool: tool,
        actualCorrectTool: mismatch.actualTool,
        normalizedPrice: rounded,
        label: `Galat Tool: Yahan ${mismatch.actualTool.replace('_MARK', '')}`,
        color: '#F23645',
        ruleName: MAPPING_SKILL_META.CHOCH.ruleName,
        skillCategory: 'CHOCH',
        suggestedPrice: mismatch.actualPrice,
        suggestedLabel: mismatch.actualLabel,
        hintHinglish: mismatch.hintNoSpoiler,
        messageHinglish: mismatch.hinglishReason,
      };
    }

    const fallbackClosest = closest ?? findNearestLevel(truth.chochLevels, rounded, tol).closest;
    return {
      accepted: false,
      correctedTool: tool,
      normalizedPrice: rounded,
      label: `Galat CHoCH (${rounded})`,
      color: '#F23645',
      ruleName: MAPPING_SKILL_META.CHOCH.ruleName,
      skillCategory: 'CHOCH',
      detectedDirection: fallbackClosest?.direction,
      suggestedPrice: fallbackClosest?.price ?? null,
      suggestedLabel: fallbackClosest ? `${fallbackClosest.label} @ ${fallbackClosest.price.toFixed(2)}` : null,
      hintHinglish: buildDirectionalNudge(
        rounded,
        fallbackClosest?.price ?? null,
        fallbackClosest
          ? 'Protected HL (uptrend) ya LH (downtrend) dhundho — CHoCH sirf BODY CLOSE par hi hota hai, wick sweep par nahi.'
          : 'Abhi chart par koi valid protected HL/LH CHoCH level nahi bana hai.'
      ),
      messageHinglish: fallbackClosest
        ? `Galat CHoCH! ${rounded.toFixed(2)} major CHoCH boundary nahi hai. Yahan lagao (sahi jagah): ${fallbackClosest.price.toFixed(2)}.`
        : `Galat CHoCH! Abhi chart par koi valid protected HL/LH CHoCH level nahi bana hai.`,
    };
  }

  if (tool === 'SWEEP_MARK') {
    const { matched, closest } = findNearestLevel(truth.sweepLevels, rounded, tol);
    if (matched) {
      return {
        accepted: true,
        correctedTool: tool,
        normalizedPrice: Number(matched.price.toFixed(2)),
        label: `Sahi Sweep ✓ (${matched.price.toFixed(2)})`,
        color: '#D97706',
        ruleName: MAPPING_SKILL_META.SWEEP.ruleName,
        skillCategory: 'SWEEP',
        suggestedPrice: matched.price,
        suggestedLabel: matched.label,
        hintHinglish: 'Sahi Liquidity Sweep!',
        messageHinglish: `Sahi Liquidity Sweep ✓ (${matched.label} @ ${matched.price.toFixed(2)})! Wick se liquidity grab karke candle wapas range ke andar close ho to wo institutional trap hota hai.`,
      };
    }

    return {
      accepted: false,
      correctedTool: tool,
      normalizedPrice: rounded,
      label: `Galat Sweep (${rounded})`,
      color: '#F23645',
      ruleName: MAPPING_SKILL_META.SWEEP.ruleName,
      skillCategory: 'SWEEP',
      suggestedPrice: closest?.price ?? null,
      suggestedLabel: closest ? `${closest.label} @ ${closest.price.toFixed(2)}` : null,
      hintHinglish: buildDirectionalNudge(
        rounded,
        closest?.price ?? null,
        closest
          ? 'Kisi key liquidity pool (PDH/PDL, Asia H/L, IDM, ya EQH/EQL) par jahan wick bahar gayi ho wahan click karo.'
          : 'Har random candle wick Sweep nahi hoti — pehle clear High/Low pool dhundho.'
      ),
      messageHinglish: closest
        ? `Mana hai! ${rounded.toFixed(2)} par koi key liquidity pool (PDH/PDL, Asia H/L, IDM) nahi hai. Sahi liquidity sweep level yahan hai: ${closest.label} (${closest.price.toFixed(2)}).`
        : `Mana hai! Har random candle wick Sweep nahi hoti — pehle clear High/Low pool dhundho.`,
    };
  }

  if (tool === 'LONG_POS' || tool === 'SHORT_POS') {
    const isLong = tool === 'LONG_POS';
    const direction = isLong ? 'LONG' : 'SHORT';
    const defaults = buildRecommendedPositionLevels(direction, rounded, smc, opts.targetRr ?? 3.0);
    const slPrice = opts.slPrice ?? defaults.slPrice;
    const tpPrice = opts.tpPrice ?? defaults.tpPrice;

    const grade = validatePositionBoxPlacement(direction, rounded, slPrice, tpPrice, smc);
    const dirPois = getAllActiveZones(smc).filter((z) =>
      isLong ? z.kind.startsWith('BULL') || z.kind === 'BPR' : z.kind.startsWith('BEAR') || z.kind === 'BPR'
    );
    const bestPoi = nearestZone(dirPois, rounded);

    return {
      accepted: grade.accepted,
      correctedTool: tool,
      normalizedPrice: rounded,
      slPrice: grade.slPrice,
      tpPrice: grade.tpPrice,
      rrRatio: grade.rrRatio,
      label: grade.accepted
        ? `${direction} Box ✓ 1:${grade.rrRatio} (${rounded})`
        : `Galat ${direction} Box (${rounded})`,
      color: grade.accepted ? (isLong ? '#089981' : '#F23645') : '#F23645',
      ruleName: MAPPING_SKILL_META.POSITION_BOX.ruleName,
      skillCategory: 'POSITION_BOX',
      detectedDirection: isLong ? 'BULL' : 'BEAR',
      suggestedPrice: bestPoi ? bestPoi.mt50 : smc.ote705,
      suggestedLabel: bestPoi
        ? `${bestPoi.kind.replace(/_/g, ' ')} @ ${bestPoi.mt50.toFixed(2)}`
        : `OTE 0.705 @ ${smc.ote705.toFixed(2)}`,
      hintHinglish: grade.accepted
        ? 'Sahi Position Box!'
        : `${isLong ? 'BUY hamesha Discount (<50% Eq)' : 'SELL hamesha Premium (>50% Eq)'} me untapped PoI par rakho, SL zone ke bahar aur kam se kam 1:3 RR ke saath.`,
      messageHinglish: grade.accepted
        ? `${grade.summaryHinglish} (Live price: ${currentPrice.toFixed(2)})`
        : grade.summaryHinglish,
    };
  }

  // HLINE: neutral observation marker with nearby institutional context
  const refLevels: TruthLevel[] = [
    { price: smc.equilibrium50, label: 'Fibo 0.50 Eq' },
    ...(smc.pdh ? [{ price: smc.pdh, label: 'PDH' }] : []),
    ...(smc.pdl ? [{ price: smc.pdl, label: 'PDL' }] : []),
    ...(smc.nearestIdmPrice ? [{ price: smc.nearestIdmPrice, label: 'IDM' }] : []),
    ...(smc.chochBoundaryPrice ? [{ price: smc.chochBoundaryPrice, label: `Protected ${smc.chochBoundaryTag ?? 'CHoCH'}` }] : []),
    ...smc.liquidityPools.map((p) => ({ price: p.price, label: p.type })),
  ];
  const { closest } = findNearestLevel(refLevels, rounded, tol);
  return {
    accepted: true,
    correctedTool: 'HLINE',
    normalizedPrice: rounded,
    label: `H-Line ${rounded}`,
    color: '#334155',
    ruleName: 'Horizontal Reference Line',
    suggestedPrice: closest?.price ?? rounded,
    suggestedLabel: closest?.label ?? null,
    messageHinglish: closest
      ? `H-Line @ ${rounded.toFixed(2)} mark hui (paas me: ${closest.label} @ ${closest.price.toFixed(2)}).`
      : `H-Line @ ${rounded.toFixed(2)} mark hui.`,
  };
}

export interface MappingAuditSummary {
  total: number;
  valid: number;
  invalid: number;
  summaryHinglish: string;
}

export function auditUserDrawings(
  drawings: ChartDrawing[],
  smc: SmcAnalysisResult,
  currentPrice: number
): MappingAuditSummary {
  const realMarks = drawings.filter((d) => !d.isSuggestedGhost && d.tool !== 'NONE');
  let valid = 0;
  let invalid = 0;
  for (const d of realMarks) {
    if (d.tool === 'HLINE') {
      valid += 1;
      continue;
    }
    const res = validateUserChartDrawing(
      d.tool as Exclude<DrawingToolType, 'NONE'>,
      d.price,
      smc,
      currentPrice,
      {
        price2: d.tool === 'OB_BOX' || d.tool === 'FVG_BOX' ? d.price2 : undefined,
        slPrice: d.tool === 'LONG_POS' || d.tool === 'SHORT_POS' ? d.price2 : undefined,
        tpPrice: d.tpPrice,
        expectedDirection: d.direction ?? 'AUTO',
      }
    );
    if (res.accepted) valid += 1;
    else invalid += 1;
  }
  const total = realMarks.length;
  const summaryHinglish =
    total === 0
      ? 'Abhi chart par koi drawing nahi hai. Upar se tool chuno aur mark karo.'
      : invalid === 0
        ? `Shabaash! Aapke saare ${valid}/${total} marks engine se bilkul match ho rahe hain.`
        : `${valid}/${total} marks sahi hain, ${invalid} galat hain. Red marks hata kar "Sahi Jagah Dikhao" se check karo.`;
  return { total, valid, invalid, summaryHinglish };
}
