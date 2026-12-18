import type {
  Candle,
  CuratedQuestion,
  DrawingToolType,
  MasteryAngleId,
  RuleDetailSummary,
  SituationalOption,
  SituationalQuestion,
  Timeframe,
  TopicEntry,
} from '../types/trading';
import {
  GRAND_SYNTHESIS_TOPIC,
  getLectureNumericOrder,
  type CurriculumSnapshot,
} from '../data/curriculumStore';
import {
  LECTURE_HINGLISH_GUIDES,
  MASTERY_ANGLE_HINGLISH,
  buildHinglishRuleExplainer,
} from '../data/hinglishRuleHelper';
import { analyzeSmcSlice, classifyUtcSession, type SmcAnalysisResult } from './smcDetector';
import { buildSeenScenarioKey } from '../services/idbStorage';
import { toIstShortLabel } from '../utils/istTime';

export const MASTERY_ANGLE_LABELS: Record<MasteryAngleId, string> = MASTERY_ANGLE_HINGLISH;

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = seed >>> 0;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function fmtPrice(v: number | null): string {
  return v !== null && Number.isFinite(v) ? v.toFixed(2) : 'N/A';
}

function fmtUtc(ts: number): string {
  return toIstShortLabel(ts);
}

function sessionHinglish(session: string): string {
  switch (session) {
    case 'LONDON_KILLZONE':
      return 'London Killzone (02–05 NY · Active)';
    case 'NY_KILLZONE':
      return 'New York Killzone (07–10 NY · Active)';
    case 'LONDON_CLOSE':
      return 'London Close Killzone (10–12 NY · Active)';
    case 'ASIA':
      return 'Asian Range (20–00 NY · Liquidity Build)';
    case 'PRE_NY':
      return 'Pre-NY Pullback Hour (05–07 NY)';
    case 'CBDR_330_8':
      return 'CBDR / 3:30–8 Pre-Asian (14–20 NY)';
    default:
      return 'Off-Session Dead Hour';
  }
}

// ============================================================================
// FAST O(N) FEATURE SCANNER -> INDEXES 1,000 INTERLEAVED CHART SETUPS PER TOPIC
// ============================================================================
const F_INSIDE_BAR = 1 << 0;
const F_MOTHER_BREAK = 1 << 1;
const F_WICK_SWEEP = 1 << 2;
const F_BODY_BOS_CHOCH = 1 << 3;
const F_NEAR_PDH_PDL = 1 << 4;
const F_FVG_OB_EVENT = 1 << 5;
const F_KILLZONE = 1 << 6;
const F_OTE_DISCOUNT_PREM = 1 << 7;
const F_SWING_PIVOT = 1 << 8;
const F_DELTA_EXTREME = 1 << 9;

interface CachedTfFeatures {
  length: number;
  lastTime: number;
  masks: Uint16Array;
}

const tfFeatureCache = new Map<string, CachedTfFeatures>();

function getCandleFeatureMasks(tf: Timeframe, candles: Candle[]): Uint16Array {
  const len = candles.length;
  const lastTime = len > 0 ? candles[len - 1].time : 0;
  const cacheKey = `${tf}_${len}_${lastTime}`;
  const hit = tfFeatureCache.get(cacheKey);
  if (hit && hit.length === len && hit.lastTime === lastTime) {
    return hit.masks;
  }

  const masks = new Uint16Array(len);
  if (len < 10) {
    tfFeatureCache.set(cacheKey, { length: len, lastTime, masks });
    return masks;
  }

  let motherIdx = 0;
  let prevDayBucket = Math.floor(candles[0].time / 86400) * 86400;
  let curDayHigh = candles[0].high;
  let curDayLow = candles[0].low;
  let pdh: number | null = null;
  let pdl: number | null = null;

  let rollingHigh = candles[0].high;
  let rollingLow = candles[0].low;
  let prevSwingHigh = candles[0].high;
  let prevSwingLow = candles[0].low;

  for (let i = 1; i < len; i++) {
    const c = candles[i];
    const prev = candles[i - 1];
    let mask = 0;

    // Day boundary for PDH / PDL
    const dayB = Math.floor(c.time / 86400) * 86400;
    if (dayB > prevDayBucket) {
      pdh = curDayHigh;
      pdl = curDayLow;
      curDayHigh = c.high;
      curDayLow = c.low;
      prevDayBucket = dayB;
    } else {
      if (c.high > curDayHigh) curDayHigh = c.high;
      if (c.low < curDayLow) curDayLow = c.low;
    }

    // Inside bar / Mother candle break (L03)
    const mother = candles[motherIdx];
    const isInside = c.high <= mother.high && c.low >= mother.low;
    if (isInside) {
      mask |= F_INSIDE_BAR;
    } else {
      if (i - motherIdx > 1) {
        mask |= F_MOTHER_BREAK;
      }
      motherIdx = i;
    }

    // Session Killzone (L10)
    if (classifyUtcSession(c.time).inKillzone) {
      mask |= F_KILLZONE;
    }

    // Rolling 24-bar range & Equilibrium / OTE (L07, L10)
    if (i >= 24) {
      let hi = -Infinity;
      let lo = Infinity;
      for (let k = i - 24; k < i; k++) {
        if (candles[k].high > hi) hi = candles[k].high;
        if (candles[k].low < lo) lo = candles[k].low;
      }
      rollingHigh = hi;
      rollingLow = lo;
    } else {
      if (prev.high > rollingHigh) rollingHigh = prev.high;
      if (prev.low < rollingLow) rollingLow = prev.low;
    }
    const eq = (rollingHigh + rollingLow) / 2;
    const range = Math.max(0.2, rollingHigh - rollingLow);

    // Swing pivots & Wick Sweep vs Body Close (L02, L04, L08)
    if (i >= 5) {
      const p2 = candles[i - 2];
      const p3 = candles[i - 3];
      const p1 = candles[i - 1];
      if (p2.high > p3.high && p2.high > p1.high) {
        prevSwingHigh = p2.high;
        mask |= F_SWING_PIVOT;
      }
      if (p2.low < p3.low && p2.low < p1.low) {
        prevSwingLow = p2.low;
        mask |= F_SWING_PIVOT;
      }
    }

    if (
      (c.high > prevSwingHigh && c.close <= prevSwingHigh) ||
      (c.low < prevSwingLow && c.close >= prevSwingLow)
    ) {
      mask |= F_WICK_SWEEP;
    }
    if (c.close > prevSwingHigh || c.close < prevSwingLow) {
      mask |= F_BODY_BOS_CHOCH;
    }

    // PDH / PDL proximity or sweep (L05)
    const tol = Math.max(0.8, range * 0.14);
    if (
      (pdh !== null && Math.abs(c.high - pdh) <= tol) ||
      (pdl !== null && Math.abs(c.low - pdl) <= tol)
    ) {
      mask |= F_NEAR_PDH_PDL;
    }

    // FVG / Displacement / PoI Activity (L06)
    if (i >= 2) {
      const c2 = candles[i - 2];
      const hasFvg = c.low > c2.high + 0.2 || c.high < c2.low - 0.2;
      const bodyRatio = Math.abs(c.close - c.open) / Math.max(0.05, c.high - c.low);
      if (hasFvg || bodyRatio > 0.68) {
        mask |= F_FVG_OB_EVENT;
      }
    }

    // OTE / Premium-Discount zone interaction (L07, L10)
    const pos = (c.close - rollingLow) / range;
    if ((pos >= 0.18 && pos <= 0.42) || (pos >= 0.58 && pos <= 0.84) || Math.abs(c.close - eq) <= range * 0.1) {
      mask |= F_OTE_DISCOUNT_PREM;
    }

    // L12 Wick-Reversal / Absorption Pressure Divergence (L12)
    const barRange = Math.max(0.05, c.high - c.low);
    const upperWick = c.high - Math.max(c.open, c.close);
    const lowerWick = Math.min(c.open, c.close) - c.low;
    if (upperWick > barRange * 0.48 || lowerWick > barRange * 0.48) {
      mask |= F_DELTA_EXTREME;
    }

    masks[i] = mask;
  }

  tfFeatureCache.set(cacheKey, { length: len, lastTime, masks });
  return masks;
}

function getTopicPreferredMask(lectureCode: string, topicId: string): number {
  if (topicId === GRAND_SYNTHESIS_TOPIC.id) {
    return F_KILLZONE | F_WICK_SWEEP | F_BODY_BOS_CHOCH | F_FVG_OB_EVENT | F_DELTA_EXTREME;
  }
  const num = getLectureNumericOrder(lectureCode);
  switch (num) {
    case 1:
      return F_WICK_SWEEP | F_KILLZONE | F_SWING_PIVOT;
    case 2:
      return F_SWING_PIVOT | F_BODY_BOS_CHOCH | F_MOTHER_BREAK;
    case 3:
      return F_INSIDE_BAR | F_MOTHER_BREAK | F_SWING_PIVOT;
    case 4:
      return F_WICK_SWEEP | F_BODY_BOS_CHOCH;
    case 5:
      return F_NEAR_PDH_PDL | F_WICK_SWEEP;
    case 6:
      return F_FVG_OB_EVENT | F_BODY_BOS_CHOCH;
    case 7:
      return F_OTE_DISCOUNT_PREM | F_FVG_OB_EVENT | F_BODY_BOS_CHOCH;
    case 8:
      return F_SWING_PIVOT | F_WICK_SWEEP | F_BODY_BOS_CHOCH;
    case 9:
      return F_NEAR_PDH_PDL | F_BODY_BOS_CHOCH | F_KILLZONE;
    case 10:
      return F_KILLZONE | F_OTE_DISCOUNT_PREM;
    case 11:
      return F_FVG_OB_EVENT | F_BODY_BOS_CHOCH | F_KILLZONE;
    default:
      return F_DELTA_EXTREME | F_WICK_SWEEP | F_FVG_OB_EVENT | F_KILLZONE;
  }
}

export interface IndexedChartSetup {
  timeframe: Timeframe;
  candleIndex: number;
  candleTimestamp: number;
  patternHash: string;
  featureMask: number;
  score: number;
}

const indexedTopicCache = new Map<string, IndexedChartSetup[]>();

export function getSpeakerRecommendedTimeframe(
  lectureCode: string,
  topicId: string,
  ruleIds: string[] = [],
  levelNumber: number = 1
): Timeframe {
  const joined = ruleIds.join(' ').toUpperCase();
  if (joined.includes('L09-T') || joined.includes('L09-D') || joined.includes('OLHC') || joined.includes('WEEKLY')) {
    return 'D1';
  }
  if (joined.includes('L09-R')) return 'H4';
  if (joined.includes('L01-') || joined.includes('L02-')) return levelNumber % 2 === 0 ? 'H1' : 'H4';
  if (joined.includes('L08-')) return 'H1';
  if (joined.includes('L11-') || joined.includes('L12-') || joined.includes('L10-')) return 'M5';
  if (joined.includes('L06-') || joined.includes('L07-')) return levelNumber % 2 === 0 ? 'M15' : 'M5';
  if (joined.includes('L03-') || joined.includes('L04-') || joined.includes('L05-')) return 'M15';

  if (topicId === GRAND_SYNTHESIS_TOPIC.id) {
    const seq: Timeframe[] = ['M15', 'M5', 'H1'];
    return seq[Math.abs(levelNumber) % seq.length];
  }
  const num = getLectureNumericOrder(lectureCode);
  if (num <= 1) return 'H4';
  if (num === 2 || num === 8) return 'H1';
  if (num === 9) return 'D1';
  if (num === 3 || num === 4 || num === 5 || num === 7) return 'M15';
  return 'M5';
}

function getRuleDesiredFeatureBit(ruleIds: string[], lectureCode: string): number {
  const joined = ruleIds.join(' ').toUpperCase();
  if (joined.includes('L03-R38') || joined.includes('L03-R35') || joined.includes('L03-R36') || joined.includes('L03-R50')) {
    return F_INSIDE_BAR | F_MOTHER_BREAK;
  }
  if (joined.includes('L03-R19') || joined.includes('L03-R20') || joined.includes('L05-')) {
    return F_WICK_SWEEP | F_NEAR_PDH_PDL;
  }
  if (joined.includes('L04-') || joined.includes('L06-') || joined.includes('L07-')) {
    return F_FVG_OB_EVENT | F_OTE_DISCOUNT_PREM;
  }
  if (joined.includes('L08-')) return F_SWING_PIVOT | F_BODY_BOS_CHOCH;
  if (joined.includes('L09-')) return F_NEAR_PDH_PDL | F_BODY_BOS_CHOCH;
  if (joined.includes('L10-')) return F_KILLZONE | F_OTE_DISCOUNT_PREM;
  if (joined.includes('L12-')) return F_DELTA_EXTREME | F_WICK_SWEEP;
  return getTopicPreferredMask(lectureCode, '');
}

/**
 * Indexes up to 1,000 genuinely distinct, interleaved historical chart setups per topic.
 * When lockTimeframe=true (Free Practice), strictly stays on primaryTf and never switches TF.
 */
export function indexTopicScenarios(
  topic: TopicEntry,
  primaryTf: Timeframe,
  candlesByTf: Partial<Record<Timeframe, Candle[]>>,
  lockTimeframe: boolean = false
): IndexedChartSetup[] {
  const tfsOrder: Timeframe[] = lockTimeframe
    ? [primaryTf]
    : [
        primaryTf,
        ...(['M5', 'M15', 'M1', 'H1', 'H4', 'D1'] as Timeframe[]).filter((t) => t !== primaryTf),
      ];
  const sig = `${topic.id}_${primaryTf}_${lockTimeframe ? 'LOCK' : 'AUTO'}_${tfsOrder.map((tf) => candlesByTf[tf]?.length ?? 0).join('_')}`;
  const cached = indexedTopicCache.get(sig);
  if (cached) return cached;

  const prefMask = getTopicPreferredMask(topic.lectureIntroduced, topic.id);
  const candidates: IndexedChartSetup[] = [];
  const usedTimestamps = new Set<string>();

  for (const tf of tfsOrder) {
    const bars = candlesByTf[tf];
    if (!bars || bars.length < 30) continue;
    const masks = getCandleFeatureMasks(tf, bars);
    const minIdx = Math.min(45, Math.max(12, Math.floor(bars.length * 0.08)));

    // Pass 1: Pattern-matching setups (high relevance)
    for (let i = minIdx; i < bars.length - 1; i++) {
      const m = masks[i];
      const overlap = m & prefMask;
      if (overlap === 0) continue;

      let bits = 0;
      let tmp = overlap;
      while (tmp) {
        bits += tmp & 1;
        tmp >>= 1;
      }

      const ts = bars[i].time;
      const key = `${tf}_${ts}`;
      if (usedTimestamps.has(key)) continue;
      usedTimestamps.add(key);

      candidates.push({
        timeframe: tf,
        candleIndex: i,
        candleTimestamp: ts,
        patternHash: `P_${tf}_M${m.toString(16)}_${ts}`,
        featureMask: m,
        score: bits * 10 + (tf === primaryTf ? 5 : 0),
      });
    }

    if (candidates.length >= 1600) break;
  }

  // Pass 2: Supplement if dataset has fewer than 1,000 matched setups
  if (candidates.length < 1000) {
    for (const tf of tfsOrder) {
      const bars = candlesByTf[tf];
      if (!bars || bars.length < 30) continue;
      const masks = getCandleFeatureMasks(tf, bars);
      const minIdx = Math.min(45, Math.max(12, Math.floor(bars.length * 0.08)));
      for (let i = minIdx; i < bars.length - 1; i++) {
        const ts = bars[i].time;
        const key = `${tf}_${ts}`;
        if (usedTimestamps.has(key)) continue;
        usedTimestamps.add(key);
        candidates.push({
          timeframe: tf,
          candleIndex: i,
          candleTimestamp: ts,
          patternHash: `S_${tf}_M${masks[i].toString(16)}_${ts}`,
          featureMask: masks[i],
          score: tf === primaryTf ? 3 : 1,
        });
        if (candidates.length >= 1000) break;
      }
      if (candidates.length >= 1000) break;
    }
  }

  // Sort by highest instructional relevance, take top 1,000, shuffle deterministically,
  // then interleave by primary feature bucket so adjacent levels feel fresh & varied.
  candidates.sort((a, b) => b.score - a.score || a.candleTimestamp - b.candleTimestamp);
  const topPool = deterministicShuffle(candidates.slice(0, 1000), hashString(topic.id));

  const buckets: Record<string, IndexedChartSetup[]> = {
    INSIDE: [],
    SWEEP: [],
    BOS: [],
    POI: [],
    PDH: [],
    DELTA: [],
    KZ: [],
  };
  for (const item of topPool) {
    const m = item.featureMask;
    if (m & F_INSIDE_BAR) buckets.INSIDE.push(item);
    else if (m & F_WICK_SWEEP) buckets.SWEEP.push(item);
    else if (m & F_BODY_BOS_CHOCH) buckets.BOS.push(item);
    else if (m & F_FVG_OB_EVENT) buckets.POI.push(item);
    else if (m & F_NEAR_PDH_PDL) buckets.PDH.push(item);
    else if (m & F_DELTA_EXTREME) buckets.DELTA.push(item);
    else buckets.KZ.push(item);
  }

  const bucketKeys = Object.keys(buckets);
  const interleaved: IndexedChartSetup[] = [];
  let cursor = 0;
  while (interleaved.length < topPool.length) {
    let added = false;
    for (let b = 0; b < bucketKeys.length; b++) {
      const k = bucketKeys[(b + cursor) % bucketKeys.length];
      const item = buckets[k].shift();
      if (item) {
        interleaved.push(item);
        added = true;
      }
    }
    if (!added) break;
    cursor += 3;
  }

  indexedTopicCache.set(sig, interleaved);
  return interleaved;
}

const INTERLEAVED_ANGLES: MasteryAngleId[] = [1, 4, 2, 5, 3, 6, 7];

function pickNonRepeatingAngle(topicId: string, levelNumber: number): MasteryAngleId {
  const shift = hashString(topicId) % INTERLEAVED_ANGLES.length;
  const idx = (levelNumber - 1 + shift) % INTERLEAVED_ANGLES.length;
  return INTERLEAVED_ANGLES[idx];
}

/**
 * Generates zero-repeat Situational Q&A for ANY level 1..1000 of ANY topic
 * bound strictly to real IndexedDB XAUUSD historical candles with zero lookahead.
 *
 * STRICT LANGUAGE RULE:
 * - Trading terms, chart tags, and action buttons stay in English (BOS, CHoCH, IDM, Sweep, OB, FVG, PoI, PDH, PDL, Killzone, Delta, Footprint, BUY, SELL, WAIT).
 * - ALL prompts, 4 options, trap reasons, and "Karan: Aisa Kyun Hua?" breakdowns are in Saral Hindi (easy Hinglish).
 */
export function generateSituationalQuestion(params: {
  topic: TopicEntry;
  levelNumber: number; // 1..1000
  candles: Candle[];
  timeframe: Timeframe;
  curriculum: CurriculumSnapshot;
  candlesByTf?: Partial<Record<Timeframe, Candle[]>>;
  seenScenarioKeys?: Set<string>;
  masteredCuratedIds?: Set<string>;
  preferredCuratedId?: string;
  lockTimeframe?: boolean;
  forcedCandleIndex?: number;
  forcedAngle?: MasteryAngleId;
  isRetest?: boolean;
  originalMistakeId?: string;
  lastPatternHash?: string;
  lastCuratedId?: string;
}): SituationalQuestion {
  const {
    topic,
    levelNumber,
    candles,
    timeframe,
    curriculum,
    candlesByTf,
    seenScenarioKeys,
    masteredCuratedIds,
    preferredCuratedId,
    lockTimeframe = false,
    forcedCandleIndex,
    forcedAngle,
    isRetest,
    originalMistakeId,
    lastPatternHash,
    lastCuratedId,
  } = params;

  const isGrand = topic.id === GRAND_SYNTHESIS_TOPIC.id;
  const angle: MasteryAngleId = forcedAngle ?? pickNonRepeatingAngle(topic.id, levelNumber);
  const angleLabel = MASTERY_ANGLE_LABELS[angle];

  // Decide whether a Speaker Curated Question will be served BEFORE locking chart/TF so the chart & TF auto-match that exact rule!
  const curatedPool = isGrand
    ? curriculum.curatedQuestions
    : curriculum.curatedQuestions.filter(
        (cq) => cq.topicId === topic.id || cq.lecture === topic.lectureIntroduced
      );
  const nonRepeatPool =
    lastCuratedId && curatedPool.length > 1
      ? curatedPool.filter((cq) => cq.id !== lastCuratedId)
      : curatedPool;
  const unmasteredCurated = nonRepeatPool.filter(
    (cq) => !masteredCuratedIds || !masteredCuratedIds.has(cq.id)
  );
  const explicitCurated = preferredCuratedId
    ? curriculum.curatedQuestions.find((cq) => cq.id === preferredCuratedId) ?? null
    : null;
  const shouldServeCurated =
    Boolean(explicitCurated) ||
    (forcedCandleIndex === undefined &&
      !isRetest &&
      forcedAngle === undefined &&
      nonRepeatPool.length > 0 &&
      ((unmasteredCurated.length > 0 && levelNumber % 2 === 1) ||
        (unmasteredCurated.length === 0 && levelNumber % 5 === 1)));

  const pickedCurated = shouldServeCurated
    ? explicitCurated ??
      (unmasteredCurated.length > 0 ? unmasteredCurated : nonRepeatPool)[
        (levelNumber - 1) % (unmasteredCurated.length > 0 ? unmasteredCurated.length : nonRepeatPool.length)
      ]
    : null;

  // When solving Speaker Questions (lockTimeframe=false), auto-select the exact Speaker Timeframe for this lecture/rule!
  // When user is in Free Practice (lockTimeframe=true), NEVER override their chosen timeframe.
  const speakerRecommendedTf = pickedCurated
    ? getSpeakerRecommendedTimeframe(pickedCurated.lecture, topic.id, pickedCurated.ruleIds, levelNumber)
    : getSpeakerRecommendedTimeframe(topic.lectureIntroduced, topic.id, topic.ruleIds, levelNumber);

  const tfMap: Partial<Record<Timeframe, Candle[]>> = {
    ...(candlesByTf ?? {}),
    [timeframe]: candles,
  };
  const targetPrimaryTf: Timeframe =
    !lockTimeframe && (tfMap[speakerRecommendedTf]?.length ?? 0) >= 30
      ? speakerRecommendedTf
      : timeframe;
  const primaryCandles = tfMap[targetPrimaryTf] ?? candles;

  let chosenTf: Timeframe = targetPrimaryTf;
  let chosenCandles = primaryCandles;
  let candleIndex = Math.max(10, primaryCandles.length - 2);
  let patternHash = `F_${targetPrimaryTf}_${primaryCandles[candleIndex]?.time ?? 0}_A${angle}`;

  if (forcedCandleIndex !== undefined) {
    chosenTf = timeframe;
    chosenCandles = candles;
    candleIndex = Math.max(10, Math.min(candles.length - 1, forcedCandleIndex));
    const bar = candles[candleIndex];
    patternHash = `R_${timeframe}_${bar?.time ?? 0}_A${angle}`;
  } else {
    const pool = indexTopicScenarios(topic, targetPrimaryTf, tfMap, lockTimeframe);
    if (pool.length > 0) {
      const startSlot = (levelNumber - 1) % pool.length;
      let picked = pool[startSlot];
      const desiredBit = pickedCurated
        ? getRuleDesiredFeatureBit(pickedCurated.ruleIds, pickedCurated.lecture)
        : 0;

      const prevMaskTag = lastPatternHash?.match(/_M([0-9a-f]+)_/i)?.[1] ?? null;

      // Prefer unseen setup matching rule's visual candle pattern (e.g. Inside Bar for L03-I01, Sweep for L04-S, OB/FVG for L06)
      let foundRuleMatched = false;
      if (desiredBit !== 0) {
        for (let offset = 0; offset < Math.min(pool.length, 300); offset++) {
          const cand = pool[(startSlot + offset) % pool.length];
          const candHash = `${cand.patternHash}_A${angle}`;
          const seenKey = buildSeenScenarioKey(topic.id, cand.candleTimestamp, candHash);
          const unseenOk = !seenScenarioKeys || !seenScenarioKeys.has(seenKey);
          const notSamePattern = !prevMaskTag || cand.featureMask.toString(16) !== prevMaskTag;
          if (
            unseenOk &&
            notSamePattern &&
            (cand.featureMask & desiredBit) !== 0 &&
            (!lockTimeframe || cand.timeframe === timeframe)
          ) {
            picked = cand;
            foundRuleMatched = true;
            break;
          }
        }
      }

      if (!foundRuleMatched) {
        for (let offset = 0; offset < pool.length; offset++) {
          const cand = pool[(startSlot + offset) % pool.length];
          const candHash = `${cand.patternHash}_A${angle}`;
          const seenKey = buildSeenScenarioKey(topic.id, cand.candleTimestamp, candHash);
          const unseenOk = !seenScenarioKeys || seenScenarioKeys.size === 0 || !seenScenarioKeys.has(seenKey);
          const notSamePattern = !prevMaskTag || cand.featureMask.toString(16) !== prevMaskTag;
          if (unseenOk && (offset > 12 || notSamePattern)) {
            picked = cand;
            break;
          }
        }
      }
      const tfBars = tfMap[picked.timeframe];
      if (tfBars && tfBars.length > picked.candleIndex) {
        chosenTf = picked.timeframe;
        chosenCandles = tfBars;
        candleIndex = picked.candleIndex;
        patternHash = `${picked.patternHash}_A${angle}`;
      }
    } else {
      const seed = hashString(`${topic.id}::L${levelNumber}::${targetPrimaryTf}`);
      const minIdx = Math.min(60, Math.max(10, primaryCandles.length - 2));
      const maxIdx = Math.max(minIdx, primaryCandles.length - 2);
      const span = Math.max(1, maxIdx - minIdx);
      candleIndex = minIdx + (seed % span);
      patternHash = `G_${targetPrimaryTf}_${primaryCandles[candleIndex]?.time ?? 0}_A${angle}`;
    }
  }

  // Exact 260 visible bars matching TradingChartCanvas so every swing, IDM, and PoI price is 1:1 synced
  const visibleSlice = chosenCandles.slice(Math.max(0, candleIndex + 1 - 260), candleIndex + 1);
  const currentBar = visibleSlice[visibleSlice.length - 1];
  const prevBar = visibleSlice[visibleSlice.length - 2] ?? currentBar;
  const smc = analyzeSmcSlice(visibleSlice);

  const seed = hashString(`${topic.id}::${chosenTf}::${currentBar.time}::L${levelNumber}`);

  // Pull topic's verified Category A rules (zero omission)
  const topicRules = topic.ruleIds
    .map((id) => curriculum.ruleById.get(id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r && r.category === 'A'));
  const primaryRule =
    topicRules[seed % Math.max(1, topicRules.length)] ?? curriculum.rulesCategoryA[0];
  const primaryRuleHinglish = primaryRule
    ? buildHinglishRuleExplainer(primaryRule)
    : 'Strict Category A Institutional Rule follow karo.';

  const blueprintPool = curriculum.scenarios.filter(
    (sc) => sc.lecture === topic.lectureIntroduced || isGrand
  );
  const activeBlueprint =
    blueprintPool.length > 0 ? blueprintPool[seed % blueprintPool.length] : null;

  if (pickedCurated) {
    const ruleDetails: RuleDetailSummary[] = pickedCurated.ruleIds
      .map((id) => curriculum.ruleById.get(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((r) => ({
        id: r.id,
        lecture: r.lecture,
        section: r.section,
        summary: r.summary,
        hinglish: buildHinglishRuleExplainer(r),
        audioTimestamp: r.audioTimestamp ?? null,
      }));
    const curatedRule =
      pickedCurated.ruleIds
        .map((id) => curriculum.ruleById.get(id))
        .find((r) => Boolean(r)) ?? primaryRule;
    const curatedLesson = curatedRule ? buildHinglishRuleExplainer(curatedRule) : primaryRuleHinglish;
    const lecNum = getLectureNumericOrder(pickedCurated.lecture);

    const rawCuratedOptions: SituationalOption[] = [
      {
        id: 'opt_correct',
        text: pickedCurated.correctOption,
        isCorrect: true,
        whyWrongOrRight: curatedLesson,
      },
      ...pickedCurated.distractors.map((d, idx) => ({
        id: `opt_d_${idx}`,
        text: d.text,
        isCorrect: false,
        whyWrongOrRight: d.whyWrong,
      })),
    ];

    const shuffledCuratedOpts = deterministicShuffle(rawCuratedOptions, seed ^ 0x9e3779b9);
    const tol = Math.max(1.25, Number(((smc.dealingRangeHigh - smc.dealingRangeLow) * 0.14).toFixed(2)));
    const pinpointTarget =
      lecNum >= 3 && visibleSlice.length >= 30 && smc.nearestIdmPrice !== null
        ? {
            tool: 'IDM_MARK' as DrawingToolType,
            targetPrice: smc.nearestIdmPrice,
            tolerance: tol,
            label: `IDM (${smc.nearestIdmPrice.toFixed(2)})`,
            hintHinglish: `Chart par dashed IDM ya valid pullback low/high par IDM [I] mark karo.`,
          }
        : lecNum >= 7 && visibleSlice.length >= 30 && smc.equilibrium50 > 0
          ? {
              tool: 'FIBO_50' as DrawingToolType,
              targetPrice: smc.equilibrium50,
              tolerance: tol,
              label: `Fibo 50% Eq (${smc.equilibrium50.toFixed(2)})`,
              hintHinglish: `Dealing Range ke beech 50% Equilibrium par Fibo 50% mark karo.`,
            }
          : null;

    return {
      scenarioId: `${topic.id}_CURATED_${pickedCurated.id}_L${levelNumber}`,
      patternHash: `${patternHash}_C_${pickedCurated.id}`,
      levelNumber,
      isTheoryOnly: lecNum <= 2,
      topicId: topic.id,
      topicName: topic.name,
      lecture: pickedCurated.lecture,
      angle: 1,
      angleLabel: ruleDetails[0]?.section ?? `${pickedCurated.lecture} Core Rule`,
      timeframe: chosenTf,
      candleTimestamp: currentBar.time,
      candleIndex,
      curatedQuestionId: pickedCurated.id,
      prompt: pickedCurated.prompt,
      options: shuffledCuratedOpts,
      ruleIds: pickedCurated.ruleIds,
      ruleDetails,
      ruleLessonHinglish: curatedLesson,
      audioTimestamp: curatedRule?.audioTimestamp ?? null,
      karanExplanation:
        lecNum <= 2
          ? curatedLesson
          : `${curatedLesson} (${chosenTf} @ ${fmtUtc(currentBar.time)}: ${smc.liveStoryBannerHinglish})`,
      candleStory: lecNum <= 2 ? [] : smc.candleStory,
      autoDrawSteps: lecNum <= 2 ? [] : smc.autoDrawSteps,
      requiredTool: pinpointTarget?.tool,
      pinpointTarget,
      triggerType: 'STRUCTURE',
      isRetest,
      originalMistakeId,
    };
  }

  return buildDynamicChartScenario({
    topic,
    levelNumber,
    angle,
    angleLabel,
    timeframe: chosenTf,
    currentBar,
    prevBar,
    candleIndex,
    patternHash,
    smc,
    primaryRuleId: primaryRule?.id ?? 'L03-R38',
    primaryRuleSummary: primaryRule?.summary ?? '',
    primaryRuleHinglish,
    primaryRuleAudioTimestamp: primaryRule?.audioTimestamp ?? null,
    blueprintName: activeBlueprint?.name ?? topic.name,
    seed,
    isGrand,
    isRetest,
    originalMistakeId,
  });
}

function buildDynamicChartScenario(ctx: {
  topic: TopicEntry;
  levelNumber: number;
  angle: MasteryAngleId;
  angleLabel: string;
  timeframe: Timeframe;
  currentBar: Candle;
  prevBar: Candle;
  candleIndex: number;
  patternHash: string;
  smc: SmcAnalysisResult;
  primaryRuleId: string;
  primaryRuleSummary: string;
  primaryRuleHinglish: string;
  primaryRuleAudioTimestamp?: string | null;
  blueprintName: string;
  seed: number;
  isGrand: boolean;
  isRetest?: boolean;
  originalMistakeId?: string;
}): SituationalQuestion {
  const {
    topic,
    levelNumber,
    angle,
    angleLabel,
    timeframe,
    currentBar,
    prevBar,
    candleIndex,
    patternHash,
    smc,
    primaryRuleId,
    primaryRuleHinglish,
    blueprintName,
    seed,
    isGrand,
    isRetest,
    originalMistakeId,
  } = ctx;

  const lectureNum = getLectureNumericOrder(topic.lectureIntroduced);
  const lecGuide = LECTURE_HINGLISH_GUIDES.find((l) => l.code === topic.lectureIntroduced);
  const priceStr = fmtPrice(currentBar.close);
  const highStr = fmtPrice(currentBar.high);
  const lowStr = fmtPrice(currentBar.low);
  const eqStr = fmtPrice(smc.equilibrium50);
  const pdhStr = fmtPrice(smc.pdh);
  const pdlStr = fmtPrice(smc.pdl);
  const idmStr = fmtPrice(smc.nearestIdmPrice);
  const rangeStr = `${fmtPrice(smc.dealingRangeLow)}–${fmtPrice(smc.dealingRangeHigh)}`;
  const barRange = Math.max(0.05, currentBar.high - currentBar.low);
  const bodyPct = Math.round((Math.abs(currentBar.close - currentBar.open) / barRange) * 100);
  const upperWickPct = Math.round(((currentBar.high - Math.max(currentBar.open, currentBar.close)) / barRange) * 100);
  const lowerWickPct = Math.round(((Math.min(currentBar.open, currentBar.close) - currentBar.low) / barRange) * 100);
  const tappedZone =
    smc.currentBarTappedZone ?? smc.untappedZones[smc.untappedZones.length - 1] ?? null;

  let prompt = '';
  let correctText = '';
  let distractors: Array<{ text: string; why: string }> = [];
  let karan = '';
  let ruleIds: string[] = [primaryRuleId];
  let requiredTool: DrawingToolType | undefined;
  let triggerType: SituationalQuestion['triggerType'] = 'STRUCTURE';

  const variant = seed % 3;
  const confStatusText = smc.idmTakenForCurrentLeg
    ? `${smc.confirmedExtremeTag ?? 'Swing'} (${fmtPrice(smc.confirmedExtremePrice)}) IDM ke baad CONFIRM ho gaya`
    : `IDM (${idmStr}) abhi sweep nahi hua — ${smc.bias === 'BULLISH' ? 'HH' : 'LL'} pending hai`;

  if (angle === 7 || (isGrand && levelNumber % 4 === 0)) {
    // Final "Sab Kuch Ek Saath" 7-Step Grand Synthesis Drill (All 12 Lectures)
    triggerType = 'GRAND_SYNTHESIS';
    ruleIds = ['L10-K01', 'L09-D02', 'L05-Q04', 'L03-R38', 'L06-P01', 'L12-T06'];
    requiredTool = 'FIBO_50';

    const trapDetected =
      smc.primeTool.signal === 'BUYER_TRAP_5A' || smc.primeTool.signal === 'SELL_TRAP_5B';
    const validEntryNow =
      smc.inKillzone &&
      !trapDetected &&
      !smc.isCurrentInsideBar &&
      !smc.biasHealth.startsWith('BIAS_FLIP') &&
      ((smc.bias === 'BULLISH' &&
        smc.priceZone === 'DISCOUNT' &&
        smc.primeTool.signal === 'BULLISH_CONFLUENCE') ||
        (smc.bias === 'BEARISH' &&
          smc.priceZone === 'PREMIUM' &&
          smc.primeTool.signal === 'BEARISH_CONFLUENCE'));

    const grandIntros = [
      `[${fmtUtc(currentBar.time)} · ${smc.nyTimeLabel}] LIVE DESK CHECK — XAUUSD ${timeframe} (Close ${priceStr}, Day Open ${fmtPrice(smc.dayOpenPrice)}) ${sessionHinglish(smc.session)} me hai. ${confStatusText}, Eq ${eqStr} (${smc.priceZone}, OTE 0.705 ${fmtPrice(smc.ote705)}), PDH ${pdhStr} / PDL ${pdlStr}, Tool 01 = "${smc.primeTool.signal.replace(/_/g, ' ')}". Ab exact execution kya hona chahiye?`,
      `[${fmtUtc(currentBar.time)} · ${smc.nyTimeLabel}] 7-STEP CONFLUENCE AUDIT — ${timeframe} par XAUUSD @ ${priceStr} (${smc.bias} bias, ${smc.priceZone}, ${smc.biasHealthHinglish}). IDM ${idmStr}, Eq ${eqStr}, aur L12 Tool 01 = "${smc.primeTool.signal.replace(/_/g, ' ')}" ke saath sahi institutional call chuno:`,
      `[${fmtUtc(currentBar.time)} · ${smc.nyTimeLabel}] PROP-FIRM $100K DECISION — ${sessionHinglish(smc.session)} me ${timeframe} candle ${priceStr} par band hui. ${confStatusText}. ${smc.priorDaySignalHinglish} Ab BUY, SELL ya WAIT?`,
    ];
    prompt = grandIntros[variant];

    if (trapDetected) {
      correctText = `WAIT — L12 Delta / Tool 01 par ${smc.primeTool.signal.replace(/_/g, ' ')} divergence pakda gaya hai (@ ${priceStr}); retail breakout trap me mat phanso`;
      distractors = [
        {
          text: `Turant ${smc.bias === 'BULLISH' ? 'BUY' : 'SELL'} @ ${priceStr} dabao kyunki Top Price Pressure line ne purana level tod diya hai`,
          why: 'L12-T06 (Pattern 5A/5B): jab Top Price Pressure line fake break kare par Bottom Candle-Direction Balance strict LH/HL hold kare, to ye institutional trap hota hai.',
        },
        {
          text: 'Killzone aur L12 Tool 01 band karke sirf Hammer/Pin Bar dekh kar entry le lo',
          why: 'L01-I01 & L10-K01: bina Killzone, Dealing Range aur Order Flow confluence ke retail pattern par entry strictly mana hai.',
        },
        {
          text: 'SL hata kar double lot se average down karo taaki jaldi profit nikal aaye',
          why: 'Risk discipline violation: har trade me PoI ke bahar fixed SL aur max 1% Prop-Firm risk mandatory hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — Candle [1] se [3] dekho: (1) Session: ${sessionHinglish(smc.session)}, (2) Fibo 50% Eq ${eqStr} (${smc.priceZone}, OTE 0.705 ${fmtPrice(smc.ote705)}), (3) PDH ${pdhStr} / PDL ${pdlStr}, (4) IDM ${idmStr}, (5) L12 Tool 01 ne ${smc.primeTool.signal.replace(/_/g, ' ')} trap warn kiya — isliye abhi WAIT karna hi Top 1% decision hai.`;
    } else if (validEntryNow) {
      const dirBtn = smc.bias === 'BULLISH' ? 'BUY' : 'SELL';
      correctText = `${dirBtn} @ ${priceStr} (6-Point Lock ke baad) — NY Killzone active hai, price ${smc.priceZone} (OTE 0.705 ${fmtPrice(smc.ote705)}) me hai, aur L12 Fort aligned hai; SL PoI ke bahar & TP1 par 50% partial + BE`;
      distractors = [
        {
          text: `Counter-trend ${smc.bias === 'BULLISH' ? 'SELL' : 'BUY'} lo aur full opposite ${smc.bias === 'BULLISH' ? pdlStr : pdhStr} target rakho`,
          why: 'L09-R03 & L05-Q10: Counter-trend trade me kabhi full PDH/PDL nahi milta, sirf nearest untapped PoI target hota hai — aur yahan Pro-Trend confluence ready hai.',
        },
        {
          text: `Bina Body-Close CHoCH aur bina SL ke blind market order @ ${priceStr} maar do`,
          why: 'L03-R19 & L06-P01: bina Sweep + Body-Close CHoCH aur PoI ke bahar SL ke entry invalid mani jati hai.',
        },
        {
          text: `Dealing Range (${rangeStr}) aur 50% Eq (${eqStr}) ignore karke beech me entry le lo`,
          why: 'L07-P02 & L10-C04: Bullish ke liye Discount (<50% / OTE) aur Bearish ke liye Premium (>50% / OTE) zone hona zaroori hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — Saare 7 institutional steps candle [1]→[2]→[3] me align ho gaye! ${sessionHinglish(smc.session)} me Bias ${smc.bias}, zone ${smc.priceZone}, aur L12 Fort Pressure (${smc.primeTool.canonicalPressure.toFixed(1)}) + Balance (${smc.primeTool.candleDirectionBalance}) saath hain.`;
    } else {
      correctText = `WAIT @ ${priceStr} — Abhi poore 7 steps align nahi hue (${!smc.inKillzone ? 'NY/London Killzone active nahi hai' : smc.isCurrentInsideBar ? 'Inside Bar chal rahi hai' : `Price ${smc.priceZone} me hai jabki Bias ${smc.bias} hai`}); sahi Killzone + Sweep + Untapped PoI ka wait karo`;
      distractors = [
        {
          text: `FOMO me abhi ${smc.bias === 'BULLISH' ? 'BUY' : 'SELL'} @ ${priceStr} kar lo warna move nikal jayega`,
          why: 'L01-I06 & L10-K01: Dead session ya galat Premium/Discount zone me FOMO entry retail liquidity ban jati hai.',
        },
        {
          text: 'Inside Bar dekhte hi turant breakout order laga do',
          why: 'L03-R38: Inside Bars ko ignore karna hota hai; Mother Candle break hue bina structure move valid nahi hota.',
        },
        {
          text: 'RSI aur EMA crossover dekh kar trade le lo',
          why: 'L01-I01 & L01-I02: Big Players kabhi RSI/EMA par trade nahi karte.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — WAIT bhi ek winning institutional decision hai! Candle [3] @ ${priceStr} par Session = ${sessionHinglish(smc.session)}, Zone = ${smc.priceZone} (Eq ${eqStr}), aur Verdict = ${smc.speakerActionPlan.headlineHinglish}.`;
    }
  } else if (angle === 1) {
    // Angle 1: Situational Chart-Specific Category A Rule Application
    const motherLo = fmtPrice(smc.motherCandle?.low ?? prevBar.low);
    const motherHi = fmtPrice(smc.motherCandle?.high ?? prevBar.high);

    if (smc.isCurrentInsideBar) {
      triggerType = 'STRUCTURE';
      ruleIds = [primaryRuleId, 'L03-R38'];
      requiredTool = 'IDM_MARK';
      const pVars = [
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] XAUUSD ${timeframe} par Mother Candle (${motherLo}–${motherHi}) ke bilkul andar ye candle (H ${highStr}, L ${lowStr}, C ${priceStr}) close hui hai. ${primaryRuleId} rule ke mutabik isko kaise treat karoge?`,
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] Inside Bar Trap Check! Mother Range ${motherLo}–${motherHi} abhi break nahi hui aur current ${timeframe} bar (${lowStr}–${highStr}) andar hi band hui. Aapka agla action kya hoga?`,
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] ${timeframe} chart par Mother Candle (${motherLo}–${motherHi}) ke andar choppy candle (${priceStr}) bani hai. Kya is par naya IDM, pullback ya 3-candle swing mark karna sahi hai?`,
      ];
      prompt = pVars[variant];
      correctText = `Is candle (${lowStr}–${highStr}) ko Inside Bar maan kar SKIP karo — jab tak Mother Candle (${motherLo}–${motherHi}) break na ho, naya pullback, BOS ya 3-candle swing count nahi hoga`;
      distractors = [
        {
          text: `Close ${priceStr} dekh kar isko valid pullback aur naya IDM mark kar do`,
          why: 'L03-R38 & L08-S02: Mother Candle ke andar ki har candle Inside Bar (noise) hoti hai — structure mapping me count nahi hoti.',
        },
        {
          text: `High ${highStr} ya Low ${lowStr} par turant breakout BUY/SELL order laga do`,
          why: 'Inside Bar breakout dono side retail SL sweep karwata hai.',
        },
        {
          text: `Isko seedha Untapped OB maan kar bina FVG ke entry le lo`,
          why: 'L04-O05 & L06-P01: Valid OB ke liye displacement aur FVG imbalance hona zaroori hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — ${primaryRuleHinglish} Candle [2] Mother Candle (${motherLo}–${motherHi}) ke andar hi Candle [3] (${lowStr}–${highStr}) band hui hai, isliye structure me koi naya swing ya pullback add nahi hua.`;
    } else if (smc.currentBarSweptLiquidity) {
      triggerType = 'SWEEP';
      ruleIds = [primaryRuleId, 'L03-R20', 'L05-Q04'];
      requiredTool = 'SWEEP_MARK';
      const side = smc.currentBarSweptLiquidity === 'HIGH_SWEEP' ? `High (${highStr})` : `Low (${lowStr})`;
      const pVars = [
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] XAUUSD ${timeframe} par current candle ne ${side} par pichhla level sirf WICK (${Math.max(upperWickPct, lowerWickPct)}% wick) se nikala aur BODY (${bodyPct}%) wapas ${priceStr} par andar close ki. ${primaryRuleId} ke hisaab se ye kya hai?`,
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] Stop Hunt Audit @ ${priceStr}: ${timeframe} candle ne ${side} ke upar/neeche wick maari par closing andar de di (${Math.max(upperWickPct, lowerWickPct)}% wick). BOS maane ya Sweep?`,
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] Breakout Alert ya Trap? ${side} level sirf wick se touch hua aur ${priceStr} par candle close andar hui — speaker rule se isko kya naam doge?`,
      ];
      prompt = pVars[variant];
      correctText = `Sirf Liquidity Sweep (Stop Hunt) @ ${side} — valid BOS ke liye body close bahar zaroori hai aur confirmation wick extreme par shift ho gaya; ab CHoCH / PoI reaction check karo`;
      distractors = [
        {
          text: `Pakka Body-Close BOS — wick ne high/low tod diya hai isliye breakout direction me enter karo`,
          why: 'L03-R19 & L03-R20: Wick-only extension kabhi valid BOS nahi hota; breakout chasers yahin phans jate hain.',
        },
        {
          text: `Ye random noise hai — PDH (${pdhStr}) / PDL (${pdlStr}) aur Liquidity Sweep ko ignore kar do`,
          why: 'L05-Q01 & L05-Q04: Institutions pehle liquidity sweep karke hi real move start karte hain.',
        },
        {
          text: `Fibo 50% (${eqStr}) aur LTF CHoCH dekhe bina turant full lot order maar do`,
          why: 'Bina confirmation candle aur risk plan ke blind entry institutional rule ke khilaaf hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — ${primaryRuleHinglish} Candle [3] me ${Math.max(upperWickPct, lowerWickPct)}% wick aur ${priceStr} par wapas close dikhata hai ki Big Players ne retail stops sweep kiye hain (L03-R21: confirmation wick extreme par shift).`;
    } else if (tappedZone) {
      triggerType = 'POI_TAP';
      const zName = tappedZone.kind.replace(/_/g, ' ');
      const extraRule =
        tappedZone.kind === 'BPR'
          ? 'L08-B04'
          : tappedZone.kind.includes('VI')
            ? 'L06-V01'
            : tappedZone.kind.includes('BREAKER')
              ? 'L07-B01'
              : tappedZone.kind.includes('MITIGATION')
                ? 'L07-M01'
                : tappedZone.kind.includes('REJECTION')
                  ? 'L07-R01'
                  : 'L06-P01';
      ruleIds = [primaryRuleId, extraRule, 'L07-A05'];
      requiredTool = tappedZone.kind.includes('OB') || tappedZone.kind.includes('BREAKER') || tappedZone.kind.includes('REJECTION') ? 'OB_BOX' : 'FVG_BOX';
      const pVars = [
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] XAUUSD ${timeframe} @ ${priceStr} (${sessionHinglish(smc.session)}) abhi Untapped ${zName} (${fmtPrice(tappedZone.bottom)}–${fmtPrice(tappedZone.top)}, 50% MT ${fmtPrice(tappedZone.mt50)}) aur Eq ${eqStr} (${smc.priceZone}) par hai. Sahi step kya hai?`,
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] PoI Tap (${zName})! Price (${priceStr}) zone ${fmtPrice(tappedZone.bottom)}–${fmtPrice(tappedZone.top)} par pahuncha hai (${confStatusText}). Ab seedha order ya confirmation?`,
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] Institutional Zone Reaction @ ${priceStr}: ${sessionHinglish(smc.session)} me price ne ${zName} (50% MT ${fmtPrice(tappedZone.mt50)}) chhua hai. Next check kya hona chahiye?`,
      ];
      prompt = pVars[variant];
      correctText = `Untapped ${zName} (50% MT ${fmtPrice(tappedZone.mt50)}) mark karke check karo ki body 50% MT break na kare, aur LTF Sweep + Body-Close CHoCH + IDM (${idmStr}) verify karo`;
      distractors = [
        {
          text: `Zone touch hote hi bina SL, bina 50% MT check aur bina CHoCH ke blind market trade le lo`,
          why: 'L07-A05 & L11-F05: PoI tap par 50% MT hold aur LTF Sweep + Body-Close CHoCH check karne se fake zone failure se bachte hain.',
        },
        {
          text: `Purane mitigated (pehle tap ho chuke) zone par hi dobara entry plan karo`,
          why: 'L04-W04 & L06-P01: Mitigated zone ki orders fill ho chuki hoti hain — sirf Untapped PoI valid rehta hai.',
        },
        {
          text: `Dealing Range (${rangeStr}) aur OTE (0.618–0.705–0.79) chhod kar 23.6% par enter karo`,
          why: 'L07-P01 & L10-C04: Institutional pricing 50% Equilibrium aur OTE (0.618–0.705–0.79) se filter hoti hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — ${primaryRuleHinglish} Candle [1] par ${zName} bana (50% MT ${fmtPrice(tappedZone.mt50)}), Candle [2] ne inducement leg dikhaya, aur Candle [3] @ ${priceStr} par react kar raha hai.`;
    } else if (lectureNum === 9 || smc.priorDaySignal !== 'NEUTRAL') {
      triggerType = 'STRUCTURE';
      ruleIds = [primaryRuleId, 'L09-T03', 'L09-T05', 'L09-D02'];
      requiredTool = 'HLINE';
      prompt = `[${fmtUtc(currentBar.time)} · L09 Daily OLHC/OHLC & Open-Price] XAUUSD ${timeframe} @ ${priceStr}, Today Open = ${fmtPrice(smc.dayOpenPrice)}. ${smc.priorDaySignalHinglish} OLHC/OHLC Open-Price rule ke hisaab se kab BUY aur kab SELL valid hota hai?`;
      correctText = `Bullish OLHC me Day Open (${fmtPrice(smc.dayOpenPrice)}) ke NEECHE Discount me BUY aur Bearish OHLC me Day Open ke UPAR Premium me SELL lo (Inside Day ho to chop se bacho)`;
      distractors = [
        {
          text: `Day Open (${fmtPrice(smc.dayOpenPrice)}) ka koi kaam nahi hota — Bullish din me Open se kaafi upar chase karke BUY karo`,
          why: 'L09-T05: Universal Open-Price Rule kehta hai BUY hamesha Open ke neeche (Low manipulation par) aur SELL Open ke upar banta hai.',
        },
        {
          text: 'Agar kal ki Daily candle Inside Bar ho, tab double lot se breakout trade karo',
          why: 'L09-D07: Daily Inside Bar chop/range signal hota hai — blind breakout traps se bachna zaroori hai.',
        },
        {
          text: 'Kal PDL sweep hokar upar close hua ho to aaj blindly SELL plan karo',
          why: 'L09-D02: PDL wick-grab ke baad upar close agle din ke liye Bullish bias deta hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — ${smc.priorDaySignalHinglish} Bullish din OLHC (Open→Low manipulation→High→Close) aur Bearish din OHLC banata hai.`;
    } else {
      triggerType = 'STRUCTURE';
      ruleIds = [primaryRuleId, 'L07-P01', 'L10-C04'];
      requiredTool = 'FIBO_50';
      const pVars = [
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced} · ${blueprintName}] XAUUSD ${timeframe} Dealing Range ${rangeStr} me candle @ ${priceStr} (${smc.priceZone}, Eq ${eqStr}, OTE 0.705 ${fmtPrice(smc.ote705)}, Bias ${smc.bias}) par hai. ${confStatusText}. Institutional priority kya hai?`,
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] Wave & ITH/ITL Audit: ${timeframe} @ ${priceStr} (${smc.biasHealthHinglish}). Fibo 50% Eq ${eqStr} aur IDM ${idmStr} ko dekh kar sahi plan chuno:`,
        `[${fmtUtc(currentBar.time)} · ${topic.lectureIntroduced}] Structure Gate Check @ ${priceStr}: Active leg ${rangeStr} (${smc.priceZone}), IDM ${idmStr}, CHoCH level ${fmtPrice(smc.chochBoundaryPrice)}. ${primaryRuleId} ke hisaab se priority kya hogi?`,
      ];
      prompt = pVars[variant];
      correctText = `${smc.bias} Bias aur Fibo 50% Eq (${eqStr}) / OTE 0.705 (${fmtPrice(smc.ote705)}) ke hisaab se sahi ${smc.bias === 'BULLISH' ? 'Discount (<Eq)' : 'Premium (>Eq)'} zone me IDM (${idmStr}) sweep ke baad Untapped PoI par plan banao`;
      distractors = [
        {
          text: `Fibo 50% Eq (${eqStr}) ko ignore karke har ${bodyPct}% wali green/red candle ke pichhe chase karo`,
          why: 'L07-P02 & L09-R03: Equilibrium aur IDM filter ke bina momentum chase karna retail trap hai.',
        },
        {
          text: `Off-session me tight 0.5-pt SL ke saath trendline touch par enter karo`,
          why: 'L01-I01 & L10-K01: Trendline liquidity aur dead-hour entries institutional workflow me banned hain.',
        },
        {
          text: `PDH (${pdhStr}) aur PDL (${pdlStr}) dono ko hata kar sirf Bollinger Band dekho`,
          why: 'L01-I01 & L05-Q04: Retail indicators chhod kar external liquidity (PDH/PDL) track karna zaroori hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — ${primaryRuleHinglish} Abhi candle [3] @ ${priceStr} (${smc.priceZone}) par hai — ${smc.biasHealthHinglish}`;
    }
  } else if (angle === 2) {
    // Angle 2: Retail Trap Pehchano (WAIT Discipline)
    triggerType = smc.currentBarSweptLiquidity ? 'SWEEP' : 'STRUCTURE';
    ruleIds = [primaryRuleId, 'L03-R38', 'L03-R20'];

    if (smc.isCurrentInsideBar) {
      prompt = `[${fmtUtc(currentBar.time)}] RETAIL TRAP CHECK (${topic.lectureIntroduced}) — XAUUSD ${timeframe} @ ${priceStr}. Current candle (L ${lowStr} – H ${highStr}) poori tarah Mother Candle (${fmtPrice(smc.motherCandle?.low ?? prevBar.low)}–${fmtPrice(smc.motherCandle?.high ?? prevBar.high)}) ke andar close hui hai. Kya aap is bar ko valid pullback maan kar trade loge?`;
      correctText = `Nahi — WAIT dabao! Ye Inside Bar (${lowStr}–${highStr}) hai; valid pullback ya BOS tabhi count hoga jab Mother Candle break ho`;
      distractors = [
        {
          text: `Haan — Close ${priceStr} par colour badalte hi valid pullback aur IDM mark kar do`,
          why: 'L03-R38: Mother Candle ke andar banne wali saari candles structure mapping me skip ki jati hain.',
        },
        {
          text: `Haan — ${highStr} ke upar ya ${lowStr} ke neeche turant BUY/SELL stop order laga do`,
          why: 'Inside bar breakout classic retail trap hota hai jo sideways range me dono side SL hit karwata hai.',
        },
        {
          text: 'Inside Bar ko seedha valid OB maan kar bina FVG ke entry le lo',
          why: 'L04-O05 & L06-P01: Valid OB ke liye displacement, FVG imbalance aur liquidity sweep zaroori hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — Candle [2] Mother Candle ke andar hi Candle [3] (${lowStr}–${highStr}) close hui hai. Lecture 03 rule (L03-R38) ke mutabik jab tak Mother Candle break na ho, andar ki candle noise hai — isliye WAIT!`;
    } else if (smc.currentBarSweptLiquidity) {
      const side = smc.currentBarSweptLiquidity === 'HIGH_SWEEP' ? `High (${highStr})` : `Low (${lowStr})`;
      prompt = `[${fmtUtc(currentBar.time)}] RETAIL TRAP CHECK (${topic.lectureIntroduced}) — XAUUSD ${timeframe} @ ${priceStr}. Current candle ne sirf WICK se ${side} nikala hai par BODY wapas andar close hui hai. Kya ye valid Body-Close BOS hai?`;
      correctText = `Nahi — Ye sirf Liquidity Sweep @ ${side} hai, valid BOS nahi! Valid BOS ke liye candle ki poori Body level ke bahar close honi chahiye`;
      distractors = [
        {
          text: `Haan — Wick ${side} nikalte hi BOS pakka ho gaya, turant breakout side BUY/SELL karo`,
          why: 'L03-R19 & L03-R20: Sirf wick bahar nikalna Liquidity Sweep hota hai, BOS nahi. Breakout chasers yahin phans jate hain.',
        },
        {
          text: 'Wick Sweep ka koi kaam nahi hota, is candle ko ignore kar do',
          why: 'L05-Q01: Institutional reversal aur PoI reaction aksar exact Liquidity Sweep ke baad hi shuru hota hai.',
        },
        {
          text: `Bina LTF CHoCH aur bina SL ke 5% risk par opposite market order @ ${priceStr} le lo`,
          why: 'Confirmation (Body-Close CHoCH) aur max 1% Prop-Firm risk kabhi break nahi karna.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — Dekho Candle [3] ne sirf WICK se ${side} liquidity (retail SL) uthayi aur ${priceStr} par andar close ki! Body close ke bina isko BOS samajhna sabse badi retail galti hai.`;
    } else if (smc.fakeTrapLegWarning || smc.slowInducementWarning) {
      ruleIds = [primaryRuleId, smc.fakeTrapLegWarning ? 'L06-E02' : 'L11-L05'];
      const isSlow = Boolean(smc.slowInducementWarning);
      prompt = `[${fmtUtc(currentBar.time)}] ADVANCED TRAP CHECK (${isSlow ? 'L11-L05' : 'L06-E02'}) — XAUUSD ${timeframe} @ ${priceStr}. ${smc.slowInducementWarning ?? smc.fakeTrapLegWarning} Aise trap me speaker ka rule kya kehta hai?`;
      correctText = isSlow
        ? `WAIT — Slow overlapping counter candles (bina HTF PoI target ke) sirf Fake Inducement hain; inke sweep hone ka wait karo`
        : `WAIT — Bina FVG displacement ke pehla move aksar Fake Trap Leg hota hai; 2nd True Displacement + FVG ka wait karo`;
      distractors = [
        {
          text: `Turant breakout direction me full lot BUY/SELL @ ${priceStr} enter kar do`,
          why: isSlow
            ? 'L11-L05: Slow overlapping candles retail stops collect karti hain, phir ek sharp spike se unhe sweep kar deti hain.'
            : 'L06-E02: No-FVG first leg aksar buyers aur sellers dono ko trap karti hai.',
        },
        {
          text: 'SL ko hata kar grid averaging shuru kar do',
          why: 'Risk management violation: Prop-Firm trading me fixed SL aur 1% risk mandatory hai.',
        },
        {
          text: 'RSI divergence dekh kar counter entry le lo',
          why: 'L01-I01: Retail indicators institutional price delivery ko nahi pakad sakte.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — ${smc.slowInducementWarning ?? smc.fakeTrapLegWarning}`;
    } else {
      prompt = `[${fmtUtc(currentBar.time)}] RETAIL TRAP CHECK (${topic.lectureIntroduced}) — XAUUSD ${timeframe} @ ${priceStr} (${sessionHinglish(smc.session)}). Bias ${smc.bias} hai aur price ${smc.priceZone} (Fibo 50% Eq ${eqStr}) me hai. Yahan sabse bada retail trap kya hai?`;
      correctText =
        smc.bias === 'BULLISH' && smc.priceZone === 'PREMIUM'
          ? `Premium Zone (> Eq ${eqStr}) me @ ${priceStr} par FOMO BUY karna — WAIT karo jab tak price Discount (<${eqStr}) ke Untapped PoI par na aaye`
          : smc.bias === 'BEARISH' && smc.priceZone === 'DISCOUNT'
            ? `Discount Zone (< Eq ${eqStr}) me @ ${priceStr} par FOMO SELL karna — WAIT karo jab tak price Premium (>${eqStr}) ke Untapped PoI par na aaye`
            : `Bina Nearest Left IDM (${idmStr}) sweep hue @ ${priceStr} par entry lena — WAIT karo IDM Sweep + Untapped PoI ke liye`;
      distractors = [
        {
          text: `Fibo 50% Eq (${eqStr}) aur IDM (${idmStr}) ignore karke har ${bodyPct}% body candle par entry lo`,
          why: 'L03-R26 & L07-P02: IDM sweep aur Premium/Discount filter ke bina entry high-risk retail trap hai.',
        },
        {
          text: 'Jo OB pehle hi tap (mitigate) ho chuka hai, usi par dobara BUY/SELL karo',
          why: 'L04-W04 & L06-P01: Mitigated OB weak liquidity ban jata hai — sirf Untapped PoI par trade hota hai.',
        },
        {
          text: 'Off-session dead hours me tight SL rakh kar breakout chase karo',
          why: 'L01-I06 & L10-K01: Dead hours me market sideways reh kar retail SL hunt karta hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — ${primaryRuleHinglish} Institutions hamesha Discount (< ${eqStr}) me buy aur Premium (> ${eqStr}) me sell karte hain, wo bhi IDM (${idmStr}) sweep ke baad.`;
    }
  } else if (angle === 3) {
    // Angle 3: Next-Candle & Liquidity Target Prediction (L05, L09, L10 Asian H/L)
    triggerType = 'SWEEP';
    ruleIds = [primaryRuleId, 'L09-R03', 'L05-Q04', 'L10-C02'];

    const proTarget =
      smc.bias === 'BULLISH' ? `PDH / External High (${pdhStr})` : `PDL / External Low (${pdlStr})`;
    const counterPoi = tappedZone
      ? `${tappedZone.kind.replace(/_/g, ' ')} (${fmtPrice(tappedZone.bottom)}–${fmtPrice(tappedZone.top)})`
      : `Fibo 50% Equilibrium (${eqStr})`;

    const targetVars = [
      `[${fmtUtc(currentBar.time)}] LIQUIDITY TARGET (${topic.lectureIntroduced}) — XAUUSD ${timeframe} @ ${priceStr}. Current Bias ${smc.bias}, PDH ${pdhStr}, PDL ${pdlStr}, Asia H/L (${fmtPrice(smc.asiaHigh)}/${fmtPrice(smc.asiaLow)}), Eq ${eqStr}. Pro-Trend aur Counter-Trend setup me aapka exact target rule kya hona chahiye?`,
      `[${fmtUtc(currentBar.time)}] DRAW ON LIQUIDITY (${topic.lectureIntroduced}) — ${timeframe} par price ${priceStr} par hai (${confStatusText}). PDH ${pdhStr} aur PDL ${pdlStr} ko dekh kar Pro-Trend vs Counter-Trend TP kahan tak rakha jata hai?`,
      `[${fmtUtc(currentBar.time)}] TP PLACEMENT DRILL (${topic.lectureIntroduced}) — Bias ${smc.bias}, Eq ${eqStr}, PDH ${pdhStr}, PDL ${pdlStr}. Agar aap Counter-Trend pullback trade le rahe ho vs Pro-Trend trade, to target me kya farak hoga?`,
    ];
    prompt = targetVars[variant];
    correctText = `Pro-Trend trade me full external liquidity ${proTarget} target karo; Counter-Trend trade me sirf nearest Untapped PoI (${counterPoi}) tak hi hold karo`;
    distractors = [
      {
        text: `Counter-Trend trade me bhi hamesha opposite ${smc.bias === 'BULLISH' ? pdlStr : pdhStr} aur 1:15 RR ka wait karo`,
        why: 'L09-R03 & L05-Q10: Counter-trend sirf retracement hoti hai — nearest Untapped PoI se HTF trend wapas resume hokar SL maar dega.',
      },
      {
        text: `Pro-Trend trade @ ${priceStr} ko 1:1 RR par jaldi kaat do aur ${proTarget} ignore karo`,
        why: 'L05-Q04 & L09-T03: Institutional order flow external liquidity (PDH/PDL) kheenchta hai; min 1:3 RR discipline zaroori hai.',
      },
      {
        text: 'Pehle se koi TP1/TP2/TP3 set mat karo, emotion ke hisaab se exit karo',
        why: 'Har trade me entry se pehle Liquidity Targets (TP1–TP3) clear hone chahiye.',
      },
    ];
    karan = `Karan: Aisa Kyun Hua? — Lecture 05 & 09 rule: Pro-Trend me institutional liquidity draw ${proTarget} tak jata hai, lekin Counter-Trend move sirf nearest Untapped PoI (${counterPoi}) tak hi safe rehta hai.`;
  } else if (angle === 4) {
    // Angle 4: Fractal Multi-Timeframe Sync (3-Tier Matrix + ITH/ITL)
    triggerType = 'POI_TAP';
    ruleIds = [primaryRuleId, 'L11-F05', 'L11-S04'];

    const htfTf = timeframe === 'M1' || timeframe === 'M5' ? 'H1 / M15' : 'D1 / H4';
    const ltfTf = timeframe === 'D1' || timeframe === 'H4' ? 'H1 / M15' : 'M5 / M1';

    const mtfVars = [
      `[${fmtUtc(currentBar.time)}] 3-TIER FRACTAL SYNC (${topic.lectureIntroduced}) — XAUUSD ${timeframe} @ ${priceStr}. HTF (${htfTf}) Bias ${smc.bias} hai aur ${smc.biasHealthHinglish}. Jab price HTF PoI (${tappedZone ? `${fmtPrice(tappedZone.bottom)}–${fmtPrice(tappedZone.top)}` : `Eq ${eqStr}`}) tap kare, LTF (${ltfTf}) par sniper sequence kya hogi?`,
      `[${fmtUtc(currentBar.time)}] HTF → LTF REFINEMENT (${topic.lectureIntroduced}) — Price ${priceStr} par ${htfTf} Search Zone me aa chuka hai (${confStatusText}). Ab ${ltfTf} chart par entry lene ke liye aap kya wait karoge?`,
      `[${fmtUtc(currentBar.time)}] ITH/ITL vs STH/STL & MTF (${topic.lectureIntroduced}) — ${htfTf} par ITH (${fmtPrice(smc.ithPrice)}) / ITL (${fmtPrice(smc.itlPrice)}) aur ${ltfTf} structure dekhte hue ${priceStr} par kaunsa rule chalta hai?`,
    ];
    prompt = mtfVars[variant];
    correctText = `HTF (${htfTf}) PoI tap hone ke baad LTF (${ltfTf}) par Liquidity Sweep + Body-Close CHoCH + LTF Untapped OB/FVG retest par enter karo (jab tak HTF ITH/ITL intact hai)`;
    distractors = [
      {
        text: `HTF (${htfTf}) Bias aur ITH/ITL bhool jao aur LTF (${ltfTf}) @ ${priceStr} ke har swing par BUY/SELL karo`,
        why: 'L11-F05 & L06-H02: Bina HTF Bias aur HTF PoI ke LTF CHoCH fail ho kar retail inducement ban jata hai.',
      },
      {
        text: `HTF PoI touch (${priceStr}) hote hi bina LTF CHoCH aur bina Sweep ke blind heavy lot entry le lo`,
        why: 'L11-L03: Blind touch par PoI sweep ho sakta hai; LTF Sweep + Body-Close CHoCH aapko tight SL deta hai.',
      },
      {
        text: 'Jab STH/STL thoda pullback me break ho to HTF Bias ko turant flip maan lo',
        why: 'L11-S04: STH/STL break sirf temporary pullback hota hai — asli Bias Flip tabhi hota hai jab ITH/ITL break ho!',
      },
    ];
    karan = `Karan: Aisa Kyun Hua? — Lecture 11 3-Tier Matrix & ITH/ITL Health: HTF Destination deta hai, Mid-TF Pullback, aur LTF Sniper Entry! ${smc.biasHealthHinglish}`;
  } else if (angle === 5) {
    // Angle 5: Line-by-Line Tool & Confluence Enforcement
    triggerType = lectureNum >= 12 ? 'DELTA_DIVERGENCE' : 'POI_TAP';
    ruleIds = [primaryRuleId, lectureNum >= 12 ? 'L12-D05' : 'L07-P01'];

    if (lectureNum >= 12) {
      requiredTool = 'OB_BOX';
      prompt = `[${fmtUtc(currentBar.time)}] LINE-BY-LINE FORT CHECK (L12 Tool 01) — XAUUSD ${timeframe} @ ${priceStr}. Aapne HTF Bias (${smc.bias}), OTE 0.705 (${fmtPrice(smc.ote705)}), aur Untapped PoI mark kar liya hai (Control Pressure ${smc.primeTool.canonicalPressure.toFixed(1)}, Attack Balance ${smc.primeTool.candleDirectionBalance}). Entry se pehle mandatory check kya hai?`;
      correctText =
        'GUARDEER PRIME Tool 01 (Top Control Pressure + Bottom Attack Balance) verify karke confirm karo ki Patterns 1–5 (5A/5B Trap) nahi ban rahe, phir Position Tool se >= 1:3 RR lagao';
      distractors = [
        {
          text: `Seedha BUY/SELL @ ${priceStr} laga do; L12 Tool 01 sirf trade close hone ke baad dekhenge`,
          why: 'L12-D05 & L12-T06: Tool 01 entry se pehle Control vs Attack Trap filter karne ke liye hota hai.',
        },
        {
          text: 'H-Line aur OB Box hata kar MACD + Bollinger Band laga lo',
          why: 'L01-I01: Retail indicators institutional workflow me strictly banned hain.',
        },
        {
          text: `Fibo 50% (${eqStr}) aur PoI box draw kiye bina sirf Tool 01 colour dekh kar enter karo`,
          why: 'L12-E05 (E57): L12 Order Flow hamesha SMC HTF Bias + Untapped PoI (3-Chart Confirmation) ke saath stack hota hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — Exact sequence: (1) NY Killzone & Day Open/PDH/PDL, (2) Fibo 50% (${eqStr}) & OTE 0.705 (${fmtPrice(smc.ote705)}), (3) IDM (${idmStr}), (4) PoI Box, (5) L12 Tool 01 Fort (${smc.primeTool.signal.replace(/_/g, ' ')}), aur (6) Position Tool (>=1:3 RR)!`;
    } else {
      requiredTool = 'FIBO_50';
      prompt = `[${fmtUtc(currentBar.time)}] LINE-BY-LINE TOOL SEQUENCE (${topic.lectureIntroduced}) — XAUUSD ${timeframe} @ ${priceStr}. Dealing Range (${rangeStr}) me sahi Discount/Premium, OTE (0.618–0.705–0.79) aur Untapped PoI chunne ke liye aap pehle kaunsa tool draw karoge?`;
      correctText = `Pehle Fibo 50% Equilibrium (${eqStr}) & OTE (${fmtPrice(smc.ote62)}–${fmtPrice(smc.ote705)}–${fmtPrice(smc.ote79)}) draw karke Discount/Premium filter karo, phir sahi zone ke Untapped PoI par Box mark karo`;
      distractors = [
        {
          text: `Sabse pehle Position Tool (@ ${priceStr}) laga do, Fibo 50% aur IDM baad me dekh lenge`,
          why: 'Galat tool order! Position Tool hamesha aakhri step par lagta hai jab structure aur PoI confirm ho jaye.',
        },
        {
          text: 'Chart par 5–6 trendlines kheench kar jahan price touch kare wahan enter karo',
          why: 'L01-I01 & L05-Q01: Trendlines retail liquidity hoti hain jise Big Players sweep karte hain.',
        },
        {
          text: 'L01–L11 ke naked price action drill me bhi structure chhod kar sirf L12 Delta tool par depend raho',
          why: 'Shuruati drills me aankhon ko naked structure (IDM, BOS, CHoCH, OB/FVG) padhna seekhna zaroori hai.',
        },
      ];
      karan = `Karan: Aisa Kyun Hua? — ${lecGuide ? lecGuide.stepInRoutine : 'Line-by-line routine follow karo'}. Pehle Day Open/PDH/PDL & IDM, phir Fibo 50% (${eqStr}) + OTE 0.705, phir OB/FVG/BPR/VI Box, aur aakhir me Position Tool.`;
    }
  } else {
    // Angle 6: Active Trade Management (TP1 Partial, BE, Runners TP2/TP3, STH/STL Trail)
    triggerType = 'MANAGEMENT';
    ruleIds = [primaryRuleId, 'L08-I05', 'L12-E04'];
    requiredTool = smc.bias === 'BULLISH' ? 'LONG_POS' : 'SHORT_POS';

    const mgmtVars = [
      `[${fmtUtc(currentBar.time)}] ACTIVE TRADE MANAGEMENT (${topic.lectureIntroduced}) — XAUUSD ${timeframe} @ ${priceStr}. Aapka ${smc.bias === 'BULLISH' ? 'BUY' : 'SELL'} trade $100K Prop-Firm 1% risk ke saath TP1 (+2R) hit kar chuka hai aur price ${smc.bias === 'BULLISH' ? pdhStr : pdlStr} ki taraf ja raha hai. Institutional rule kya kehta hai?`,
      `[${fmtUtc(currentBar.time)}] RUNNER & STH/STL TRAILING (${topic.lectureIntroduced}) — ${timeframe} par position +2R (TP1) paar kar chuki hai (@ ${priceStr}). Prop-Firm $100K account ko risk-free karne ke liye turant kya karna chahiye?`,
      `[${fmtUtc(currentBar.time)}] PROP-FIRM CAPITAL LOCK (${topic.lectureIntroduced}) — Aapka ${smc.bias} trade TP1 hit kar gaya hai aur session me +3R target kareeb hai. Partial close aur SL ko kaise manage karoge?`,
    ];
    prompt = mgmtVars[variant];
    correctText =
      'TP1 par 50% Partial Close book karo, SL ko turant Breakeven (BE / Entry) par shift karo, aur baaki 50% runner ko STH/STL ya TP2/TP3 tak trail karo (opposing L12 divergence par exit)';
    distractors = [
      {
        text: 'SL ko aur door kar do aur profit dekhte hi 3x extra lot add kar do',
        why: 'Greed & risk violation! SL kabhi door nahi karte aur bina naye PoI/CHoCH ke over-leverage nahi karte.',
      },
      {
        text: 'TP1 hit hone ke baad bhi SL ko BE mat lao taaki reversal par full -1R loss ho sake',
        why: 'TP1 ke baad trade ko risk-free (BE) banana Prop-Firm capital bachane ka core rule hai.',
      },
      {
        text: 'Aaj +3R Daily Target pura hone ke baad bhi 2 extra trades le lo kyunki market accha chal raha hai',
        why: 'Daily Target Lock (+3R): +3R ke baad koi bhi extra trade lene par Overtrading/Greed Penalty lagti hai!',
      },
    ];
    karan = `Karan: Aisa Kyun Hua? — L08-I05 & L12-E04: Top 1% trader jeete hue trade ko loss me nahi badalta! TP1 (+2R) milte hi 50% partial book karo, SL ko BE par lao, aur baaki runner ko STH/STL ke peeche trail karo.`;
  }

  const rawOptions: SituationalOption[] = [
    {
      id: 'opt_correct',
      text: correctText,
      isCorrect: true,
      whyWrongOrRight: `Bilkul sahi! (${ruleIds.join(', ')}) — ${primaryRuleHinglish}`,
    },
    ...distractors.map((d, idx) => ({
      id: `opt_d_${idx}`,
      text: d.text,
      isCorrect: false,
      whyWrongOrRight: d.why,
    })),
  ];

  const options = deterministicShuffle(rawOptions, seed ^ 0x5bd1e995);

  // Compute exact chart pinpoint target so learner can train Eye + Hand muscle memory on the chart!
  const tol = Math.max(1.25, Number(((smc.dealingRangeHigh - smc.dealingRangeLow) * 0.14).toFixed(2)));
  let pinpointTarget: SituationalQuestion['pinpointTarget'] = null;
  const effTool = requiredTool ?? 'FIBO_50';
  if (effTool === 'IDM_MARK' && smc.nearestIdmPrice !== null) {
    pinpointTarget = {
      tool: 'IDM_MARK',
      targetPrice: smc.nearestIdmPrice,
      tolerance: tol,
      label: `IDM (${smc.nearestIdmPrice.toFixed(2)})`,
      hintHinglish: 'Valid pullback par IDM [I] click karke mark karo.',
    };
  } else if (effTool === 'SWEEP_MARK') {
    const swPrice =
      smc.lastEvent?.type.includes('SWEEP')
        ? smc.lastEvent.price
        : smc.currentBarSweptLiquidity === 'HIGH_SWEEP'
          ? currentBar.high
          : smc.currentBarSweptLiquidity === 'LOW_SWEEP'
            ? currentBar.low
            : smc.pdh ?? currentBar.high;
    pinpointTarget = {
      tool: 'SWEEP_MARK',
      targetPrice: swPrice,
      tolerance: tol,
      label: `Sweep Level (${swPrice.toFixed(2)})`,
      hintHinglish: 'Jis High/Low par wick sweep hui hai wahan Sweep [S] mark karo.',
    };
  } else if ((effTool === 'OB_BOX' || effTool === 'FVG_BOX') && tappedZone) {
    pinpointTarget = {
      tool: effTool,
      targetPrice: tappedZone.equilibrium,
      tolerance: Math.max(tol, Number(((tappedZone.top - tappedZone.bottom) * 0.85).toFixed(2))),
      label: `${tappedZone.kind.replace('_', ' ')} (${tappedZone.bottom.toFixed(2)}–${tappedZone.top.toFixed(2)})`,
      hintHinglish: `Untapped ${tappedZone.kind.replace('_', ' ')} zone ke beech click karke mark karo.`,
    };
  } else if (effTool === 'LONG_POS' || effTool === 'SHORT_POS') {
    pinpointTarget = {
      tool: effTool,
      targetPrice: currentBar.close,
      tolerance: tol,
      label: `Entry Zone (${currentBar.close.toFixed(2)})`,
      hintHinglish: 'Current setup ke entry price par Position Tool click karo.',
    };
  } else {
    pinpointTarget = {
      tool: 'FIBO_50',
      targetPrice: smc.equilibrium50,
      tolerance: tol,
      label: `Fibo 50% Eq (${smc.equilibrium50.toFixed(2)})`,
      hintHinglish: 'Dealing Range ke 50% Equilibrium level par Fibo 50% click karo.',
    };
  }

  return {
    scenarioId: `${topic.id}_LVL_${levelNumber}_A${angle}`,
    patternHash,
    levelNumber,
    topicId: topic.id,
    topicName: topic.name,
    lecture: topic.lectureIntroduced,
    angle,
    angleLabel,
    timeframe,
    candleTimestamp: currentBar.time,
    candleIndex,
    prompt,
    options,
    ruleIds,
    ruleLessonHinglish: primaryRuleHinglish,
    audioTimestamp: ctx.primaryRuleAudioTimestamp ?? null,
    karanExplanation: karan,
    candleStory: smc.candleStory,
    autoDrawSteps: smc.autoDrawSteps,
    requiredTool: effTool,
    pinpointTarget,
    triggerType,
    isRetest,
    originalMistakeId,
  };
}

/**
 * Mode A & Mode B Continuous Stepper Auto-Pause Detector:
 * Auto-pauses at Killzone Open, Liquidity Sweep (PDH/PDL/IDM), BOS/CHoCH, Untapped PoI Tap, and L12 Tool 01 Signal.
 */
export function detectReplayPauseEvent(
  visibleCandles: Candle[],
  prevSmc: SmcAnalysisResult | null,
  currSmc: SmcAnalysisResult
): {
  shouldPause: boolean;
  reason: string;
  angle: MasteryAngleId;
  triggerType: SituationalQuestion['triggerType'];
} {
  if (visibleCandles.length < 25) {
    return { shouldPause: false, reason: '', angle: 7, triggerType: 'STRUCTURE' };
  }
  const currBar = visibleCandles[visibleCandles.length - 1];

  if (
    (currSmc.primeTool.signal === 'BUYER_TRAP_5A' || currSmc.primeTool.signal === 'SELL_TRAP_5B') &&
    prevSmc?.primeTool.signal !== currSmc.primeTool.signal
  ) {
    return {
      shouldPause: true,
      reason: `L12 Delta / Tool 01 Signal: ${currSmc.primeTool.signal.replace(/_/g, ' ')} pakda gaya`,
      angle: 7,
      triggerType: 'DELTA_DIVERGENCE',
    };
  }

  if (currSmc.lastEvent && currSmc.lastEvent.time === currBar.time) {
    const t = currSmc.lastEvent.type;
    if (t === 'CHOCH_BULL' || t === 'CHOCH_BEAR' || t === 'BOS_BULL' || t === 'BOS_BEAR') {
      return {
        shouldPause: true,
        reason: `Structure Shift (${currSmc.lastEvent.label}) — Body Close confirm hua`,
        angle: 4,
        triggerType: 'STRUCTURE',
      };
    }
    if (t === 'SWEEP_HIGH' || t === 'SWEEP_LOW') {
      return {
        shouldPause: true,
        reason: `Liquidity Sweep (${currSmc.lastEvent.label}) — Stop Hunt detect hua`,
        angle: 2,
        triggerType: 'SWEEP',
      };
    }
  }

  if (currSmc.currentBarTappedZone && currSmc.inKillzone) {
    return {
      shouldPause: true,
      reason: `Untapped PoI Tap (${currSmc.currentBarTappedZone.kind.replace('_', ' ')}) Killzone me`,
      angle: 5,
      triggerType: 'POI_TAP',
    };
  }

  if (prevSmc && !prevSmc.inKillzone && currSmc.inKillzone) {
    return {
      shouldPause: true,
      reason: `Killzone Open hua: ${sessionHinglish(currSmc.session)}`,
      angle: 3,
      triggerType: 'KILLZONE',
    };
  }

  return { shouldPause: false, reason: '', angle: 7, triggerType: 'STRUCTURE' };
}

/**
 * Returns the exact curated, finite question deck for a lecture, optional topic,
 * or GRAND (Ultimate) synthesis — no artificial 1,000-question padding or repetition.
 */
export function buildLectureQuestionDeck(
  lectureCode: string,
  topicId: string | null,
  curriculum: CurriculumSnapshot
): CuratedQuestion[] {
  if (lectureCode === 'GRAND' || topicId === GRAND_SYNTHESIS_TOPIC.id) {
    return [...curriculum.curatedQuestions];
  }
  if (topicId) {
    const byTopic = curriculum.curatedQuestions.filter((cq) => cq.topicId === topicId);
    if (byTopic.length > 0) return byTopic;
  }
  return curriculum.curatedQuestions.filter((cq) => cq.lecture === lectureCode);
}

/**
 * Builds a SituationalQuestion directly from a CuratedQuestion.
 * Works cleanly even when `candles` is empty (0 CSV bars loaded), and keeps
 * L01/L02 strictly theory-focused with no premature IDM/Fibo chart pinpoints.
 */
export function buildCuratedDeckQuestion(params: {
  curated: CuratedQuestion;
  indexInDeck: number;
  totalInDeck: number;
  curriculum: CurriculumSnapshot;
  timeframe: Timeframe;
  candles: Candle[];
  candleIndex?: number;
  isRetest?: boolean;
  originalMistakeId?: string;
}): SituationalQuestion {
  const {
    curated,
    indexInDeck,
    totalInDeck,
    curriculum,
    timeframe,
    candles,
    candleIndex: requestedIdx,
    isRetest,
    originalMistakeId,
  } = params;

  const lecNum = getLectureNumericOrder(curated.lecture);
  const topic =
    curriculum.topicById.get(curated.topicId) ??
    curriculum.topics.find((t) => t.lectureIntroduced === curated.lecture) ??
    GRAND_SYNTHESIS_TOPIC;

  const seed = hashString(`DECK::${curated.id}::${curated.lecture}`);

  const ruleDetails: RuleDetailSummary[] = curated.ruleIds
    .map((id) => curriculum.ruleById.get(id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .map((r) => ({
      id: r.id,
      lecture: r.lecture,
      section: r.section,
      summary: r.summary,
      hinglish: buildHinglishRuleExplainer(r),
      audioTimestamp: r.audioTimestamp ?? null,
    }));

  const primaryRule =
    curated.ruleIds.map((id) => curriculum.ruleById.get(id)).find((r) => Boolean(r)) ??
    curriculum.rulesCategoryA.find((r) => r.lecture === curated.lecture) ??
    null;

  const primaryLesson = primaryRule
    ? buildHinglishRuleExplainer(primaryRule)
    : 'Is lecture ke core institutional rule ko dhyan se samjho.';

  const rawOptions: SituationalOption[] = [
    {
      id: 'opt_correct',
      text: curated.correctOption,
      isCorrect: true,
      whyWrongOrRight: primaryLesson,
    },
    ...curated.distractors.map((d, idx) => ({
      id: `opt_d_${idx}`,
      text: d.text,
      isCorrect: false,
      whyWrongOrRight: d.whyWrong,
    })),
  ];

  const options = deterministicShuffle(rawOptions, seed ^ 0x9e3779b9);

  const hasCandles = candles.length > 0;
  let safeIdx = 0;
  if (hasCandles) {
    if (requestedIdx !== undefined) {
      safeIdx = Math.max(0, Math.min(candles.length - 1, requestedIdx));
    } else if (candles.length >= 60) {
      const span = candles.length - 50;
      safeIdx = 35 + (seed % Math.max(1, span));
    } else {
      safeIdx = candles.length - 1;
    }
  }
  const bar = hasCandles ? candles[safeIdx] : null;
  const isTheoryOnly = lecNum <= 2 || candles.length < 30;

  let pinpointTarget: SituationalQuestion['pinpointTarget'] = null;
  let requiredTool: DrawingToolType | undefined = undefined;
  let candleStory: SituationalQuestion['candleStory'] = [];
  let autoDrawSteps: SituationalQuestion['autoDrawSteps'] = [];

  if (!isTheoryOnly && bar) {
    const slice = candles.slice(Math.max(0, safeIdx - 220), safeIdx + 1);
    const smc = analyzeSmcSlice(slice);
    candleStory = smc.candleStory;
    autoDrawSteps = smc.autoDrawSteps;
    const tol = Math.max(
      1.25,
      Number(((smc.dealingRangeHigh - smc.dealingRangeLow) * 0.14).toFixed(2))
    );
    if (lecNum >= 3 && smc.nearestIdmPrice !== null) {
      requiredTool = 'IDM_MARK';
      pinpointTarget = {
        tool: 'IDM_MARK',
        targetPrice: smc.nearestIdmPrice,
        tolerance: tol,
        label: `IDM (${smc.nearestIdmPrice.toFixed(2)})`,
        hintHinglish: 'Chart par nearest left valid pullback (IDM) par IDM [I] tool se mark karo.',
      };
    } else if (lecNum >= 7 && smc.equilibrium50 > 0) {
      requiredTool = 'FIBO_50';
      pinpointTarget = {
        tool: 'FIBO_50',
        targetPrice: smc.equilibrium50,
        tolerance: tol,
        label: `Fibo 50% Eq (${smc.equilibrium50.toFixed(2)})`,
        hintHinglish: 'Dealing Range ke 50% Equilibrium level par Fibo 50% tool mark karo.',
      };
    }
  }

  return {
    scenarioId: `DECK_${curated.id}`,
    patternHash: `DECK_${curated.id}_${bar?.time ?? 0}`,
    levelNumber: indexInDeck,
    indexInDeck,
    totalInDeck,
    isTheoryOnly,
    topicId: topic.id,
    topicName: topic.name,
    lecture: curated.lecture,
    angle: 1,
    angleLabel: ruleDetails[0]?.section ?? `${curated.lecture} Core Rule`,
    timeframe,
    candleTimestamp: bar?.time ?? 0,
    candleIndex: safeIdx,
    curatedQuestionId: curated.id,
    prompt: curated.prompt,
    options,
    ruleIds: curated.ruleIds,
    ruleDetails,
    ruleLessonHinglish: primaryLesson,
    audioTimestamp: primaryRule?.audioTimestamp ?? null,
    karanExplanation: primaryLesson,
    candleStory,
    autoDrawSteps,
    requiredTool,
    pinpointTarget,
    triggerType: 'STRUCTURE',
    isRetest,
    originalMistakeId,
  };
}

