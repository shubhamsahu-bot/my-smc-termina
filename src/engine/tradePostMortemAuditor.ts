import type { Candle } from '../types/trading';
import type { SmcAnalysisResult, SmcZone } from './smcDetector';

export interface TradeAuditInput {
  direction: 'LONG' | 'SHORT';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  smc: SmcAnalysisResult;
  candles: Candle[];
  htfBias?: { d1Bias: string; h1Bias: string };
}

export interface TradeRuleViolation {
  ruleCode: string;
  title: string;
  whatWentWrong: string;
  whatShouldHaveBeen: string;
}

export interface IdealCorrectedPlan {
  direction: 'LONG' | 'SHORT';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  rr: number;
  reasonHinglish: string;
}

export interface RealTradeAuditReport {
  verdict: 'RULE_ALIGNED' | 'RISKY_WARNING' | 'RULE_VIOLATION';
  score: number;
  headlineHinglish: string;
  slRootCauseHinglish: string;
  violations: TradeRuleViolation[];
  passedChecks: string[];
  idealSetup: IdealCorrectedPlan;
  userRr: number;
}

function fmt(v: number | null | undefined): string {
  return v !== null && v !== undefined && Number.isFinite(v) ? v.toFixed(2) : 'N/A';
}

function pickBestZone(zones: SmcZone[], dir: 'LONG' | 'SHORT', refPrice: number): SmcZone | null {
  const aligned = zones.filter((z) =>
    z.kind === 'BPR' ? true : dir === 'LONG' ? z.kind.startsWith('BULL') : z.kind.startsWith('BEAR')
  );
  if (aligned.length === 0) return null;
  const intact = aligned.filter((z) => !z.mtBreached);
  const pool = intact.length > 0 ? intact : aligned;
  return [...pool].sort((a, b) => {
    const aRoleScore = a.role === 'DECISIONAL' || a.role === 'EXTREME' ? 0 : 100;
    const bRoleScore = b.role === 'DECISIONAL' || b.role === 'EXTREME' ? 0 : 100;
    const aDist = Math.abs(a.equilibrium - refPrice);
    const bDist = Math.abs(b.equilibrium - refPrice);
    return aRoleScore + aDist - (bRoleScore + bDist);
  })[0];
}

/**
 * Pure L01-L12 Speaker Rulebook Post-Mortem Auditor.
 * Audits any real-market or simulated BUY/SELL Entry + SL + TP against the active chart slice
 * and explains exactly why SL hit / what went wrong + what the Speaker setup should have been.
 */
export function auditRealTradePosition(input: TradeAuditInput): RealTradeAuditReport {
  const { direction, entryPrice, stopLoss, takeProfit, smc, candles, htfBias } = input;
  const violations: TradeRuleViolation[] = [];
  const passedChecks: string[] = [];

  const slDist = Math.abs(entryPrice - stopLoss);
  const tpDist = Math.abs(takeProfit - entryPrice);
  const userRr = slDist > 0.01 ? Number((tpDist / slDist).toFixed(2)) : 0;
  const geometryValid =
    entryPrice > 0 &&
    slDist >= 0.2 &&
    (direction === 'LONG' ? stopLoss < entryPrice && takeProfit > entryPrice : stopLoss > entryPrice && takeProfit < entryPrice);

  if (!geometryValid) {
    violations.push({
      ruleCode: 'L12-GEO',
      title: 'SL / TP Geometry Galat Hai',
      whatWentWrong:
        direction === 'LONG'
          ? `BUY trade me SL (${fmt(stopLoss)}) Entry (${fmt(entryPrice)}) se neeche aur TP (${fmt(takeProfit)}) upar hona chahiye.`
          : `SELL trade me SL (${fmt(stopLoss)}) Entry (${fmt(entryPrice)}) se upar aur TP (${fmt(takeProfit)}) neeche hona chahiye.`,
      whatShouldHaveBeen: 'Hamesha trade direction ke hisaab se valid SL aur TP levels set karo.',
    });
  }

  // 1. L03 & L11: Bias & ITH/ITL Alignment
  const expectedDirFromBias = smc.bias === 'BEARISH' ? 'SHORT' : 'LONG';
  const d1Dir = htfBias?.d1Bias === 'BEARISH' ? 'SHORT' : htfBias?.d1Bias === 'BULLISH' ? 'LONG' : expectedDirFromBias;
  const biasFlipAgainst =
    (direction === 'LONG' && smc.biasHealth === 'BIAS_FLIP_ITL_BROKEN') ||
    (direction === 'SHORT' && smc.biasHealth === 'BIAS_FLIP_ITH_BROKEN');

  if (biasFlipAgainst) {
    violations.push({
      ruleCode: 'L08 / L11-S04',
      title: 'ITH/ITL Break Ke Against Trade (Bias Flip)',
      whatWentWrong: smc.biasHealthHinglish,
      whatShouldHaveBeen: `Jab ${direction === 'LONG' ? `ITL (${fmt(smc.itlPrice)})` : `ITH (${fmt(smc.ithPrice)})`} body close se toot jaye, tab purane trend ke favor me entry nahi leni chahiye — opposite CHoCH/BOS direction me PoI dhoondo.`,
    });
  } else if (smc.bias !== 'NEUTRAL' && direction !== expectedDirFromBias) {
    violations.push({
      ruleCode: 'L03 / L11',
      title: 'Counter-Trend Entry (Chart Bias Ke Khilaf)',
      whatWentWrong: `Chart ka active structure ${smc.bias} hai, aur aapne uske against ${direction === 'LONG' ? 'BUY' : 'SELL'} position lagayi.`,
      whatShouldHaveBeen: `Master trend ${smc.bias} ke saath ${smc.bias === 'BULLISH' ? 'Discount (<50% Eq) me BUY' : 'Premium (>50% Eq) me SELL'} plan karna zyada high-probability hota hai; counter-trend sirf nearest PoI tak rakho.`,
    });
  } else if (htfBias && htfBias.d1Bias !== 'NEUTRAL' && direction !== d1Dir) {
    violations.push({
      ruleCode: 'L11-HTF',
      title: 'D1 Higher-Timeframe Bias Ke Against Setup',
      whatWentWrong: `D1 timeframe ${htfBias.d1Bias} hai, par aapne counter-trend ${direction === 'LONG' ? 'BUY' : 'SELL'} trade liya.`,
      whatShouldHaveBeen: `D1 ${htfBias.d1Bias} orderflow ke saath sync karke LTF CHoCH + PoI par entry leni chahiye thi.`,
    });
  } else {
    passedChecks.push(`Trend Bias Aligned: Trade ${smc.bias} structure ke saath sync me hai.`);
  }

  // 2. L03: Inside Bar / Mother Candle Trap
  if (smc.isCurrentInsideBar) {
    violations.push({
      ruleCode: 'L03-R05',
      title: 'Inside Bar Ke Andar Entry (Mother Candle Noise)',
      whatWentWrong: `Decision candle abhi Mother Candle (${fmt(smc.motherCandle?.low)}–${fmt(smc.motherCandle?.high)}) ke andar hai — ye sirf sideways consolidation hai.`,
      whatShouldHaveBeen: 'Mother Candle ke bahar clear body-close breakout aur valid pullback hone tak WAIT karna tha.',
    });
  }

  // 3. L10: Killzone Timing Filter
  if (!smc.inKillzone) {
    violations.push({
      ruleCode: 'L10-KZ',
      title: 'Killzone Se Bahar (Dead Hours / Asia Chop) Me Trade',
      whatWentWrong: `Entry ${smc.session.replace(/_/g, ' ')} (${smc.nyTimeLabel}) me li gayi jab Smart Money institutional volume low hota hai ya Asia range engineering chal rahi hoti hai.`,
      whatShouldHaveBeen: 'London Killzone (02:00–05:00 NY) ya New York / London Close Killzone (07:00–12:00 NY) khulne par hi execution karna tha.',
    });
  } else {
    passedChecks.push(`Killzone Timing OK: ${smc.session.replace(/_/g, ' ')} (${smc.nyTimeLabel}).`);
  }

  // 4. L03 / L05 / L10: Liquidity / IDM Sweep Gate
  const hasAnySweep =
    smc.idmTakenForCurrentLeg ||
    smc.currentBarSweptLiquidity !== null ||
    smc.asiaHighSwept ||
    smc.asiaLowSwept ||
    smc.markers.some((m) => m.type === 'IDM' || m.type.includes('SWEEP'));

  if (!hasAnySweep) {
    violations.push({
      ruleCode: 'L03-IDM',
      title: 'Bina IDM / Liquidity Sweep Ke Early Entry (Aap Khud Fuel Bane)',
      whatWentWrong: `Nearest IDM (${fmt(smc.nearestIdmPrice)}) ya Asian/PDH-PDL liquidity sweep hone se PEHLE hi entry le li gayi.`,
      whatShouldHaveBeen: `Speaker Golden Rule: Pehle market ko IDM (${fmt(smc.nearestIdmPrice)}) ya Asia/PDL-PDH sweep karne do, uske baad hi untapped PoI par entry lo.`,
    });
  } else {
    passedChecks.push('Liquidity Fuel Ready: IDM / Liquidity sweep chart par confirm ho chuka hai.');
  }

  // 5. L09: Day Open OLHC / OHLC + Inside Day Check
  if (smc.priorDaySignal === 'INSIDE_DAY_CHOP') {
    violations.push({
      ruleCode: 'L09-ID',
      title: 'Inside-Day Range Chop Condition',
      whatWentWrong: 'Kal ki Daily candle pichle din ke range ke andar band hui — market high-probability trend ke bajay dono taraf wick sweep (chop) karta hai.',
      whatShouldHaveBeen: 'Inside Day me sirf extreme PDH/PDL sweep par chhote target lena chahiye ya skip karna chahiye.',
    });
  }
  if (direction === 'LONG' && entryPrice > smc.dayOpenPrice + 1.5) {
    violations.push({
      ruleCode: 'L09-OLHC',
      title: 'Bullish OLHC Rule Violation (Day Open Ke Upar Buy)',
      whatWentWrong: `BUY Entry (${fmt(entryPrice)}) aaj ke Day Open (${fmt(smc.dayOpenPrice)}) ke upar li gayi.`,
      whatShouldHaveBeen: `L09 OLHC ke hisaab se BUY ke liye Day Open (${fmt(smc.dayOpenPrice)}) par ya uske neeche Manipulation dip ka wait karna chahiye tha.`,
    });
  } else if (direction === 'SHORT' && entryPrice < smc.dayOpenPrice - 1.5) {
    violations.push({
      ruleCode: 'L09-OHLC',
      title: 'Bearish OHLC Rule Violation (Day Open Ke Neeche Sell)',
      whatWentWrong: `SELL Entry (${fmt(entryPrice)}) aaj ke Day Open (${fmt(smc.dayOpenPrice)}) ke neeche li gayi.`,
      whatShouldHaveBeen: `L09 OHLC ke hisaab se SELL ke liye Day Open (${fmt(smc.dayOpenPrice)}) ke upar Judas manipulation spike ka wait karna chahiye tha.`,
    });
  } else {
    passedChecks.push(`L09 Day Open Filter OK (Open ${fmt(smc.dayOpenPrice)}).`);
  }

  // 6. L07 & L10: Fibo 50% Equilibrium & OTE Alignment
  const span = Math.max(1, smc.dealingRangeHigh - smc.dealingRangeLow);
  const fibZoneWrong =
    (direction === 'LONG' && entryPrice > smc.equilibrium50 + span * 0.04) ||
    (direction === 'SHORT' && entryPrice < smc.equilibrium50 - span * 0.04);

  if (fibZoneWrong) {
    violations.push({
      ruleCode: 'L07 / L10-FIBO',
      title: direction === 'LONG' ? 'Premium Zone (>50% Eq) Me BUY Kiya' : 'Discount Zone (<50% Eq) Me SELL Kiya',
      whatWentWrong: `Aapki Entry (${fmt(entryPrice)}) active range (${fmt(smc.dealingRangeLow)}–${fmt(smc.dealingRangeHigh)}) ke ${direction === 'LONG' ? 'Premium (mehenge)' : 'Discount (saste)'} hisse me thi (50% Eq = ${fmt(smc.equilibrium50)}).`,
      whatShouldHaveBeen: `${direction === 'LONG' ? 'BUY ke liye 50% Eq ke neeche Discount' : 'SELL ke liye 50% Eq ke upar Premium'} aur OTE Sweet Spot (${fmt(smc.ote62)}–${fmt(smc.ote79)}, best ${fmt(smc.ote705)}) ka wait karna chahiye tha.`,
    });
  } else {
    passedChecks.push(`Fibo Zone Aligned: ${direction === 'LONG' ? 'Discount' : 'Premium'} / Eq (${fmt(smc.equilibrium50)}).`);
  }

  // 7. L04 / L06 / L07 / L08: Untapped PoI & 50% MT Check
  const dirZones = smc.untappedZones.filter((z) =>
    z.kind === 'BPR' ? true : direction === 'LONG' ? z.kind.startsWith('BULL') : z.kind.startsWith('BEAR')
  );
  const tol = Math.max(1.2, span * 0.04);
  const matchedZone = dirZones.find((z) => entryPrice >= z.bottom - tol && entryPrice <= z.top + tol) ?? null;

  if (!matchedZone) {
    const suggestedZ = pickBestZone(smc.untappedZones, direction, entryPrice);
    violations.push({
      ruleCode: 'L04 / L07-POI',
      title: 'Bina Valid Untapped PoI Ke Beech Chart Me Entry',
      whatWentWrong: `Entry (${fmt(entryPrice)}) kisi valid ${direction === 'LONG' ? 'Bullish' : 'Bearish'} Untapped OB, FVG, VI, Breaker ya BPR zone par nahi thi.`,
      whatShouldHaveBeen: suggestedZ
        ? `Price ko ${suggestedZ.kind.replace(/_/g, ' ')} (${fmt(suggestedZ.bottom)}–${fmt(suggestedZ.top)}, 50% MT ${fmt(suggestedZ.mt50)}) tak aane dena chahiye tha.`
        : 'Jab tak clear displacement ke saath naya Untapped OB/FVG na bane tab tak trade skip karna chahiye tha.',
    });
  } else if (matchedZone.mtBreached) {
    violations.push({
      ruleCode: 'L06-MT50',
      title: '50% Mean Threshold (MT) Breach Ho Chuka Tha',
      whatWentWrong: `Is ${matchedZone.kind.replace(/_/g, ' ')} ka 50% MT (${fmt(matchedZone.mt50)}) pehle hi body close se break ho chuka hai — zone kamzor ho gaya.`,
      whatShouldHaveBeen: '50% MT breach hone par extreme next zone ya Breaker flip ka wait karna chahiye tha.',
    });
  } else {
    passedChecks.push(`PoI & 50% MT Valid: ${matchedZone.kind.replace(/_/g, ' ')} (${fmt(matchedZone.bottom)}–${fmt(matchedZone.top)}).`);
  }

  // 8. L06 / L11 / L12: Fake Leg, Slow Inducement & L12 Trap
  if (smc.fakeTrapLegWarning) {
    violations.push({
      ruleCode: 'L06-E02',
      title: 'Fake Trap Leg (No FVG Displacement)',
      whatWentWrong: smc.fakeTrapLegWarning,
      whatShouldHaveBeen: 'Pehli weak leg me entry mat lo — true displacement (FVG ke saath) banne ka wait karo.',
    });
  }
  if (smc.slowInducementWarning) {
    violations.push({
      ruleCode: 'L11-L05',
      title: 'Slow Overlapping Inducement Trap',
      whatWentWrong: smc.slowInducementWarning,
      whatShouldHaveBeen: 'Dheeme overlapping pullback ke sweep hone ke baad hi entry lo.',
    });
  }
  if (
    (direction === 'LONG' && smc.primeTool.signal === 'BUYER_TRAP_5A') ||
    (direction === 'SHORT' && smc.primeTool.signal === 'SELL_TRAP_5B')
  ) {
    violations.push({
      ruleCode: 'L12-P5',
      title: `L12 Tool 01 ${smc.primeTool.signal.replace(/_/g, ' ')} Warning`,
      whatWentWrong: smc.primeTool.signalSummary,
      whatShouldHaveBeen: 'Jab Top Price Pressure aur Bottom Candle-Direction Balance diverge karein to trap entry bilkul skip karo.',
    });
  }

  // 9. L03 / L04 / L12: SL Structural Protection & Minimum 1:3 RR
  const structuralFloor = matchedZone ? matchedZone.bottom : smc.chochBoundaryTag === 'HL' ? smc.chochBoundaryPrice : null;
  const structuralCeil = matchedZone ? matchedZone.top : smc.chochBoundaryTag === 'LH' ? smc.chochBoundaryPrice : null;

  if (direction === 'LONG' && structuralFloor !== null && stopLoss >= structuralFloor) {
    violations.push({
      ruleCode: 'L04 / L12-SL',
      title: 'SL PoI / Structural Low Ke Andar (Bahut Tight) Tha',
      whatWentWrong: `Aapka SL (${fmt(stopLoss)}) safe structural low / PoI bottom (${fmt(structuralFloor)}) ke upar tha — normal liquidity sweep me SL aasani se hit ho sakta hai.`,
      whatShouldHaveBeen: `SL hamesha PoI / protected low (${fmt(structuralFloor)}) ke neeche kam se kam 0.80–1.50 pts buffer dekar (${fmt(structuralFloor - 1.2)}) rakhna chahiye tha.`,
    });
  } else if (direction === 'SHORT' && structuralCeil !== null && stopLoss <= structuralCeil) {
    violations.push({
      ruleCode: 'L04 / L12-SL',
      title: 'SL PoI / Structural High Ke Andar (Bahut Tight) Tha',
      whatWentWrong: `Aapka SL (${fmt(stopLoss)}) safe structural high / PoI top (${fmt(structuralCeil)}) ke neeche tha — normal upper wick sweep me SL ud jayega.`,
      whatShouldHaveBeen: `SL hamesha PoI / protected high (${fmt(structuralCeil)}) ke upar buffer dekar (${fmt(structuralCeil + 1.2)}) rakhna chahiye tha.`,
    });
  } else if (slDist < 1.2) {
    violations.push({
      ruleCode: 'L12-SL',
      title: 'XAUUSD Ke Liye SL Bahut Chhota Hai (< 1.2 pts)',
      whatWentWrong: `Gold par ${slDist.toFixed(2)} pts ka SL spread aur normal M1/M5 wick noise me bina structure tootne ke bhi hit ho jata hai.`,
      whatShouldHaveBeen: 'Kam se kam PoI extreme + spread buffer ke saath safe SL distance rakho.',
    });
  } else {
    passedChecks.push(`SL Structure Check OK (${slDist.toFixed(2)} pts risk).`);
  }

  if (geometryValid && userRr < 3.0) {
    violations.push({
      ruleCode: 'L12-RR',
      title: `Risk:Reward 1:3 Se Kam Hai (1:${userRr.toFixed(2)})`,
      whatWentWrong: `Aapne sirf 1:${userRr.toFixed(2)} RR plan kiya — ek-do SL cover karne ke liye Speaker rule se kam hai.`,
      whatShouldHaveBeen: 'TP target PDH/PDL ya agle opposing Untapped PoI par rakhkar kam se kam 1:3 RR lena chahiye tha.',
    });
  } else if (geometryValid) {
    passedChecks.push(`Risk:Reward 1:${userRr.toFixed(2)} (>= 1:3 Institutional Target).`);
  }

  // 10. Build Ideal Corrected Speaker Setup ("Aisa Hona Chahiye Tha")
  const recDir: 'LONG' | 'SHORT' =
    smc.bias === 'BEARISH' ? 'SHORT' : smc.bias === 'BULLISH' ? 'LONG' : direction;
  const bestRecZone = pickBestZone(smc.untappedZones, recDir, smc.ote705);
  const lastPrice = candles[candles.length - 1]?.close ?? entryPrice;

  const recEntry = Number(
    (bestRecZone
      ? recDir === 'LONG'
        ? Math.min(bestRecZone.top, Math.max(bestRecZone.bottom, bestRecZone.mt50))
        : Math.max(bestRecZone.bottom, Math.min(bestRecZone.top, bestRecZone.mt50))
      : Number.isFinite(smc.ote705) && smc.ote705 > 0
        ? smc.ote705
        : lastPrice
    ).toFixed(2)
  );

  const rawSl = bestRecZone
    ? recDir === 'LONG'
      ? bestRecZone.bottom - 1.2
      : bestRecZone.top + 1.2
    : recDir === 'LONG'
      ? Math.min(recEntry - 3.5, (smc.dealingRangeLow || recEntry - 4) - 0.8)
      : Math.max(recEntry + 3.5, (smc.dealingRangeHigh || recEntry + 4) + 0.8);

  const minSafeDist = 2.0;
  const recSl = Number(
    (recDir === 'LONG'
      ? Math.min(recEntry - minSafeDist, rawSl)
      : Math.max(recEntry + minSafeDist, rawSl)
    ).toFixed(2)
  );
  const recRisk = Math.max(1.5, Math.abs(recEntry - recSl));
  const minTp3 = recDir === 'LONG' ? recEntry + recRisk * 3.0 : recEntry - recRisk * 3.0;

  let recTp = minTp3;
  if (recDir === 'LONG' && smc.pdh !== null && smc.pdh >= minTp3) {
    recTp = Math.min(smc.pdh, recEntry + recRisk * 5.0);
  } else if (recDir === 'SHORT' && smc.pdl !== null && smc.pdl <= minTp3) {
    recTp = Math.max(smc.pdl, recEntry - recRisk * 5.0);
  }
  recTp = Number(recTp.toFixed(2));
  const recRr = Number((Math.abs(recTp - recEntry) / recRisk).toFixed(2));

  // Score calculation
  const penalty = violations.reduce((sum, v) => {
    if (v.ruleCode.includes('IDM') || v.ruleCode.includes('L11') || v.ruleCode.includes('POI') || v.ruleCode.includes('SL')) {
      return sum + 20;
    }
    if (v.ruleCode.includes('KZ') || v.ruleCode.includes('FIBO') || v.ruleCode.includes('R05') || v.ruleCode.includes('P5')) {
      return sum + 15;
    }
    return sum + 10;
  }, 0);
  const score = Math.max(0, Math.min(100, 100 - penalty));

  const verdict: RealTradeAuditReport['verdict'] =
    violations.length === 0 || score >= 85
      ? 'RULE_ALIGNED'
      : score >= 55 && violations.length <= 2
        ? 'RISKY_WARNING'
        : 'RULE_VIOLATION';

  const headlineHinglish =
    verdict === 'RULE_ALIGNED'
      ? `Rule Aligned (${score}/100) — Setup SMC rules ke hisaab se sahi tha (SL aaya to sirf probability/variance tha).`
      : verdict === 'RISKY_WARNING'
        ? `Risky Setup (${score}/100) — ${violations.length} rule kami thi jisse SL lagne ka risk badh gaya.`
        : `Rule Violation (${score}/100) — Aapka SL ${violations.length} badi Speaker galti ki wajah se hit hua!`;

  const slRootCauseHinglish =
    violations.length > 0
      ? `Main SL Kaaran (${violations[0].ruleCode}): ${violations[0].whatWentWrong} Sahi Tarika: ${violations[0].whatShouldHaveBeen}`
      : 'Saare main L01–L12 filters pass the — aapne Killzone, Liquidity Sweep, Discount/Premium aur Safe SL sab follow kiya.';

  const reasonHinglish = `${recDir === 'LONG' ? 'BUY' : 'SELL'} @ ${fmt(recEntry)} (${
    bestRecZone ? `${bestRecZone.kind.replace(/_/g, ' ')} 50% MT` : 'OTE 0.705'
  }), Protected SL @ ${fmt(recSl)} (zone ke bahar buffer), aur Target @ ${fmt(recTp)} (1:${recRr} RR) — ${
    !smc.inKillzone
      ? 'lekin pehle London/NY Killzone khulne do'
      : !hasAnySweep
        ? `pehle IDM (${fmt(smc.nearestIdmPrice)}) sweep hone do`
        : 'LTF Body-Close CHoCH ke baad hi enter karo'
  }.`;

  return {
    verdict,
    score,
    headlineHinglish,
    slRootCauseHinglish,
    violations,
    passedChecks,
    idealSetup: {
      direction: recDir,
      entryPrice: recEntry,
      stopLoss: recSl,
      takeProfit: recTp,
      rr: recRr,
      reasonHinglish,
    },
    userRr,
  };
}
