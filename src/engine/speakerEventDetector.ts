import type { Candle, DrawingToolType, MappingSkillCategory } from '../types/trading';
import type { SmcAnalysisResult } from './smcDetector';

export interface SpeakerPromptEvent {
  id: string;
  category: MappingSkillCategory;
  tool: DrawingToolType;
  direction?: 'BULL' | 'BEAR';
  candleTime: number;
  price: number;
  top?: number;
  bottom?: number;
  /** Short target label (used only when revealed after 5 attempts or on correct hit) */
  targetLabel: string;
  headline: string;
  questionHinglish: string;
  ruleName: string;
  /** Non-spoiler rule hint shown during attempts 1–4 */
  ruleHintHinglish: string;
  /** Exact location explanation shown after 5/5 miss or early reveal */
  revealDetailHinglish: string;
}

export const SPEAKER_EVENT_CATEGORIES: MappingSkillCategory[] = [
  'IDM',
  'SWEEP',
  'BOS',
  'CHOCH',
  'OB_BULL',
  'OB_BEAR',
  'FVG_BULL',
  'FVG_BEAR',
  'FIBO_50',
];

export const DEFAULT_SPEAKER_CATEGORIES: MappingSkillCategory[] = [...SPEAKER_EVENT_CATEGORIES];

const MIN_FVG_SIZE = 0.35;
const MIN_OB_SIZE = 0.45;
const MIN_DEALING_RANGE_FOR_FIBO = 2.0;

function idmKey(time: number): string {
  return `IDM_T:${time}`;
}

function fiboKey(smc: SmcAnalysisResult): string {
  return `FIBO:${smc.dealingRangeStartTime}:${smc.dealingRangeHigh.toFixed(1)}:${smc.dealingRangeLow.toFixed(1)}`;
}

/**
 * Seeds `seenEventIds` with all already-present structure & zones at the current visible slice
 * so entering Speaker Practice mid-chart doesn't spam historical events — only newly forming ones pause the replay.
 */
export function seedInitialSeenEventIds(
  smc: SmcAnalysisResult,
  seenEventIds: Set<string>
): void {
  if (smc.nearestIdmTime !== null) {
    seenEventIds.add(idmKey(smc.nearestIdmTime));
  }
  for (const seg of smc.structuralSegments) {
    seenEventIds.add(`SEG:${seg.id}`);
    if (seg.type === 'IDM') {
      seenEventIds.add(idmKey(seg.fromTime));
    }
  }
  const zones = smc.allUntappedZones?.length ? smc.allUntappedZones : smc.untappedZones;
  for (const z of zones) {
    seenEventIds.add(`ZONE:${z.id}`);
  }
  if (smc.idmTakenForCurrentLeg && smc.dealingRangeStartTime > 0) {
    seenEventIds.add(fiboKey(smc));
  }
}

/**
 * Strictly zero-lookahead detector for newly formed institutional SMC events on `currBar`.
 * Mutates `seenEventIds` by adding each newly queued event's stable ID so no event ever double-fires.
 */
export function detectNewSpeakerEvents(
  prevSmc: SmcAnalysisResult | null,
  currSmc: SmcAnalysisResult,
  currBar: Candle,
  visibleLen: number,
  seenEventIds: Set<string>,
  enabledCategories: Set<MappingSkillCategory>
): SpeakerPromptEvent[] {
  const events: SpeakerPromptEvent[] = [];
  if (visibleLen < 3) return events;

  const isEnabled = (cat: MappingSkillCategory) => enabledCategories.has(cat);

  // 1. Structural Segments newly finalized (IDM taken, Sweep, BOS Body Close, CHoCH Body Close)
  // Order priority: CHoCH -> BOS -> SWEEP -> IDM so major reversals get attention first.
  const orderedSegs = [...currSmc.structuralSegments].sort((a, b) => {
    const rank = (t: string) =>
      t.startsWith('CHOCH') ? 1 : t.startsWith('BOS') ? 2 : t.startsWith('SWEEP') ? 3 : 4;
    return rank(a.type) - rank(b.type);
  });

  for (const seg of orderedSegs) {
    const key = `SEG:${seg.id}`;
    if (seenEventIds.has(key)) continue;
    // Only prompt segments whose break/sweep bar is close to or equal to currBar (not ancient seeded lines)
    if (seg.toTime < currBar.time - 1) {
      seenEventIds.add(key);
      continue;
    }

    if (seg.type === 'CHOCH_BULL' || seg.type === 'CHOCH_BEAR') {
      seenEventIds.add(key);
      if (!isEnabled('CHOCH')) continue;
      const isBull = seg.type === 'CHOCH_BULL';
      const dir: 'BULL' | 'BEAR' = isBull ? 'BULL' : 'BEAR';
      events.push({
        id: key,
        category: 'CHOCH',
        tool: 'CHOCH_MARK',
        direction: dir,
        candleTime: currBar.time,
        price: seg.price,
        targetLabel: `${isBull ? 'Bullish' : 'Bearish'} CHoCH (Body Close) @ ${seg.price.toFixed(2)}`,
        headline: `${isBull ? 'Bullish ↑' : 'Bearish ↓'} CHoCH (Body Close) bana hai!`,
        questionHinglish: isBull
          ? 'Downtrend ka protected LH (Lower High) Body Close se tuta hai! Chart par CHoCH [C] tool (Bullish) se us tutne wale level par click karo.'
          : 'Uptrend ka protected HL (Higher Low) Body Close se tuta hai! Chart par CHoCH [C] tool (Bearish) se us tutne wale level par click karo.',
        ruleName: 'CHoCH — Body Close Reversal of Protected HL/LH (Lecture 03)',
        ruleHintHinglish: isBull
          ? 'Pichhla confirmed LH (Lower High) dhundho jiske upar is candle ki poori BODY close hui hai — sirf wick sweep nahi.'
          : 'Pichhla confirmed HL (Higher Low) dhundho jiske neeche is candle ki poori BODY close hui hai — sirf wick sweep nahi.',
        revealDetailHinglish: `Sahi ${isBull ? 'Bullish' : 'Bearish'} CHoCH (Body Close) ${seg.price.toFixed(2)} par hai (protected ${isBull ? 'LH' : 'HL'} body close se break hua).`,
      });
    } else if (seg.type === 'BOS_BULL' || seg.type === 'BOS_BEAR') {
      seenEventIds.add(key);
      if (!isEnabled('BOS')) continue;
      const isBull = seg.type === 'BOS_BULL';
      const dir: 'BULL' | 'BEAR' = isBull ? 'BULL' : 'BEAR';
      events.push({
        id: key,
        category: 'BOS',
        tool: 'BOS_MARK',
        direction: dir,
        candleTime: currBar.time,
        price: seg.price,
        targetLabel: `${isBull ? 'Bullish' : 'Bearish'} BOS (Body Close) @ ${seg.price.toFixed(2)}`,
        headline: `${isBull ? 'Bullish ↑' : 'Bearish ↓'} BOS (Body Close) bana hai!`,
        questionHinglish: isBull
          ? 'Confirmed HH (Higher High) ke upar Body Close aaya hai! BOS [B] tool (Bullish) se exact BOS level mark karo.'
          : 'Confirmed LL (Lower Low) ke neeche Body Close aaya hai! BOS [B] tool (Bearish) se exact BOS level mark karo.',
        ruleName: 'BOS — Body Close Trend Continuation (Lecture 03)',
        ruleHintHinglish: isBull
          ? 'IDM lene ke baad jo HH confirm hua tha, uski top line par click karo jahan body close upar nikla hai.'
          : 'IDM lene ke baad jo LL confirm hua tha, uski bottom line par click karo jahan body close neeche nikla hai.',
        revealDetailHinglish: `Sahi ${isBull ? 'Bullish' : 'Bearish'} BOS ${seg.price.toFixed(2)} par hai — iske baad ${isBull ? 'HL' : 'LH'} confirm hota hai.`,
      });
    } else if (seg.type === 'SWEEP_HIGH' || seg.type === 'SWEEP_LOW') {
      seenEventIds.add(key);
      if (!isEnabled('SWEEP')) continue;
      const isHigh = seg.type === 'SWEEP_HIGH';
      events.push({
        id: key,
        category: 'SWEEP',
        tool: 'SWEEP_MARK',
        candleTime: currBar.time,
        price: seg.price,
        targetLabel: `${seg.label} @ ${seg.price.toFixed(2)}`,
        headline: `Liquidity Sweep hua (Wick · No Body Close)!`,
        questionHinglish: isHigh
          ? 'Candle ne sirf WICK se upar ka swing/liquidity grab kiya aur body andar close hui (ye BOS/CHoCH nahi hai!). Sweep [S] tool se mark karo.'
          : 'Candle ne sirf WICK se neeche ka swing/liquidity grab kiya aur body andar close hui (ye BOS/CHoCH nahi hai!). Sweep [S] tool se mark karo.',
        ruleName: 'Liquidity Sweep — Wick Grab Without Body Close (Lecture 03 & 05)',
        ruleHintHinglish:
          'Us swing high/low line par click karo jahan is candle ki wick bahar gayi par body level ke andar hi close hui.',
        revealDetailHinglish: `Sahi Liquidity Sweep level ${seg.price.toFixed(2)} (${seg.label}) par hai — body close nahi hua isliye ise BOS/CHoCH nahi maante.`,
      });
    } else if (seg.type === 'IDM') {
      seenEventIds.add(key);
      const tKey = idmKey(seg.fromTime);
      if (seenEventIds.has(tKey)) continue;
      seenEventIds.add(tKey);
      if (!isEnabled('IDM')) continue;
      events.push({
        id: key,
        category: 'IDM',
        tool: 'IDM_MARK',
        candleTime: currBar.time,
        price: seg.price,
        targetLabel: `IDM Taken @ ${seg.price.toFixed(2)}`,
        headline: 'IDM (Inducement) take ho gaya!',
        questionHinglish:
          'Price ne sabse nazdeeki left valid pullback (IDM) ko grab kar liya hai! IDM [I] tool se exact pullback level par click karo.',
        ruleName: 'Inducement (IDM) — Nearest Left Valid Pullback (Lecture 03)',
        ruleHintHinglish:
          'Recent extreme (high/low) ke theek pehle (left) ka sabse pehla valid pullback wick dhundho — Inside Bars ko ignore karo.',
        revealDetailHinglish: `Sahi IDM ${seg.price.toFixed(2)} par hai — IDM lene ke baad hi HH / LL confirm hota hai.`,
      });
    }
  }

  // 2. Newly formed active IDM candidate (even before price sweeps it, teach trader to spot it early!)
  if (
    currSmc.nearestIdmPrice !== null &&
    currSmc.nearestIdmTime !== null &&
    !currSmc.idmTakenForCurrentLeg &&
    (!prevSmc || prevSmc.nearestIdmTime !== currSmc.nearestIdmTime)
  ) {
    const tKey = idmKey(currSmc.nearestIdmTime);
    if (!seenEventIds.has(tKey)) {
      seenEventIds.add(tKey);
      if (isEnabled('IDM')) {
        events.push({
          id: tKey,
          category: 'IDM',
          tool: 'IDM_MARK',
          candleTime: currBar.time,
          price: currSmc.nearestIdmPrice,
          targetLabel: `Active Pullback IDM @ ${currSmc.nearestIdmPrice.toFixed(2)}`,
          headline: 'Naya Pullback IDM ban gaya hai!',
          questionHinglish:
            'Market ne naya valid pullback IDM bana diya hai. IDM [I] tool se us pullback point par click karo (HH/LL confirm karne ke liye yahi sweep hoga).',
          ruleName: 'Inducement (IDM) — Nearest Left Valid Pullback (Lecture 03)',
          ruleHintHinglish:
            'Uptrend me recent top se left sabse pehle pullback ka LOW, aur downtrend me recent bottom se left sabse pehle pullback ka HIGH check karo.',
          revealDetailHinglish: `Sahi Active IDM ${currSmc.nearestIdmPrice.toFixed(2)} par hai.`,
        });
      }
    }
  }

  // 3. Newly completed Fair Value Gaps (FVG) & Order Blocks (OB) on currBar
  const zones = currSmc.allUntappedZones?.length
    ? currSmc.allUntappedZones
    : currSmc.untappedZones;

  for (const z of zones) {
    if (z.mitigated || z.mtBreached) continue;
    const zKey = `ZONE:${z.id}`;
    if (seenEventIds.has(zKey)) continue;

    const span = z.top - z.bottom;
    const isFvg = z.kind === 'BULL_FVG' || z.kind === 'BEAR_FVG';
    const isOb = (z.kind === 'BULL_OB' || z.kind === 'BEAR_OB') && z.role !== 'ADVANCED';

    if (isFvg) {
      // 3-candle FVG finishes forming when candle i+1 (currBar) closes, so z.index === visibleLen - 2
      if (z.index !== visibleLen - 2 || span < MIN_FVG_SIZE) {
        seenEventIds.add(zKey);
        continue;
      }
      seenEventIds.add(zKey);
      const isBull = z.kind === 'BULL_FVG';
      const cat: MappingSkillCategory = isBull ? 'FVG_BULL' : 'FVG_BEAR';
      if (!isEnabled(cat)) continue;
      events.push({
        id: zKey,
        category: cat,
        tool: 'FVG_BOX',
        direction: isBull ? 'BULL' : 'BEAR',
        candleTime: currBar.time,
        price: z.equilibrium,
        top: z.top,
        bottom: z.bottom,
        targetLabel: `${isBull ? 'Bullish' : 'Bearish'} FVG (${z.bottom.toFixed(2)}–${z.top.toFixed(2)})`,
        headline: `Naya ${isBull ? 'Bullish ↑' : 'Bearish ↓'} FVG bana hai!`,
        questionHinglish: isBull
          ? 'Aakhiri 3 candles me naya Bullish Fair Value Gap (imbalance) bana hai! FVG Box [F] (Bullish) se 2-click karke exact gap draw karo.'
          : 'Aakhiri 3 candles me naya Bearish Fair Value Gap (imbalance) bana hai! FVG Box [F] (Bearish) se 2-click karke exact gap draw karo.',
        ruleName: `Fair Value Gap (${isBull ? 'Bullish' : 'Bearish'} FVG) — 3-Candle Imbalance (Lecture 04)`,
        ruleHintHinglish: isBull
          ? 'Aakhiri 3 candles dekho: Candle 1 ke HIGH se lekar Candle 3 ke LOW ke beech khali gap (bina overlap) hi Bullish FVG hota hai.'
          : 'Aakhiri 3 candles dekho: Candle 1 ke LOW se lekar Candle 3 ke HIGH ke beech khali gap (bina overlap) hi Bearish FVG hota hai.',
        revealDetailHinglish: `Sahi ${isBull ? 'Bullish' : 'Bearish'} FVG zone ${z.bottom.toFixed(2)} – ${z.top.toFixed(2)} hai (50% CE: ${z.equilibrium.toFixed(2)}).`,
      });
    } else if (isOb) {
      // Standard OB confirms when the displacement candle finishes right after it (within last 6 bars)
      if (z.index < visibleLen - 6 || span < MIN_OB_SIZE) {
        seenEventIds.add(zKey);
        continue;
      }
      seenEventIds.add(zKey);
      const isBull = z.kind === 'BULL_OB';
      const cat: MappingSkillCategory = isBull ? 'OB_BULL' : 'OB_BEAR';
      if (!isEnabled(cat)) continue;
      events.push({
        id: zKey,
        category: cat,
        tool: 'OB_BOX',
        direction: isBull ? 'BULL' : 'BEAR',
        candleTime: currBar.time,
        price: z.mt50,
        top: z.top,
        bottom: z.bottom,
        targetLabel: `${isBull ? 'Bullish' : 'Bearish'} OB (${z.bottom.toFixed(2)}–${z.top.toFixed(2)})`,
        headline: `Naya ${isBull ? 'Bullish ↑' : 'Bearish ↓'} Order Block (OB) bana hai!`,
        questionHinglish: isBull
          ? 'Strong up-move (FVG) ke theek pehle Bullish Order Block confirm hua hai! OB Box [O] (Bullish) se 2-click karke draw karo.'
          : 'Strong down-move (FVG) ke theek pehle Bearish Order Block confirm hua hai! OB Box [O] (Bearish) se 2-click karke draw karo.',
        ruleName: `Order Block (${isBull ? 'Bullish' : 'Bearish'} OB) — Last Candle Before Displacement (Lecture 04 & 07)`,
        ruleHintHinglish: isBull
          ? 'Tez upar wali FVG move ke theek pehle ki sabse aakhiri opposite/deepest down candle (high se low) hi Bullish OB hai.'
          : 'Tez neeche wali FVG move ke theek pehle ki sabse aakhiri opposite/highest up candle (high se low) hi Bearish OB hai.',
        revealDetailHinglish: `Sahi ${isBull ? 'Bullish' : 'Bearish'} OB zone ${z.bottom.toFixed(2)} – ${z.top.toFixed(2)} hai (50% MT: ${z.mt50.toFixed(2)}).`,
      });
    } else {
      seenEventIds.add(zKey);
    }
  }

  // 4. Newly confirmed Dealing Range -> Fibo 50% Equilibrium check (when IDM flips false -> true)
  const drSpan = currSmc.dealingRangeHigh - currSmc.dealingRangeLow;
  if (
    currSmc.idmTakenForCurrentLeg &&
    prevSmc &&
    !prevSmc.idmTakenForCurrentLeg &&
    drSpan >= MIN_DEALING_RANGE_FOR_FIBO &&
    currSmc.dealingRangeStartTime > 0
  ) {
    const fKey = fiboKey(currSmc);
    if (!seenEventIds.has(fKey)) {
      seenEventIds.add(fKey);
      if (isEnabled('FIBO_50')) {
        events.push({
          id: fKey,
          category: 'FIBO_50',
          tool: 'FIBO_50',
          candleTime: currBar.time,
          price: currSmc.equilibrium50,
          targetLabel: `Fibo 0.50 Eq @ ${currSmc.equilibrium50.toFixed(2)}`,
          headline: 'Dealing Range pakki — Fibo 50% Eq mark karo!',
          questionHinglish:
            'IDM take hone ke baad active Dealing Range confirm ho gayi hai. Fibo 50% tool se exact 0.50 Equilibrium (beech ka level) mark karo.',
          ruleName: 'Premium / Discount — Fibo 0.50 Equilibrium (Lecture 07)',
          ruleHintHinglish:
            'Active swing low (HL/LL) aur swing high (HH/LH) ke bilkul beech (50%) par click karo — BUY hamesha Discount, SELL Premium me.',
          revealDetailHinglish: `Sahi Fibo 0.50 Equilibrium ${currSmc.equilibrium50.toFixed(2)} par hai (Range: ${currSmc.dealingRangeLow.toFixed(2)} – ${currSmc.dealingRangeHigh.toFixed(2)}).`,
        });
      }
    }
  }

  return events;
}
