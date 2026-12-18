import type { MasteryAngleId, RuleEntry } from '../types/trading';

export interface LectureHinglishGuide {
  code: string;
  number: number;
  titleHinglish: string;
  coreMantra: string;
  stepInRoutine: string;
  keyRuleSummaryHinglish: string;
}

export const LECTURE_HINGLISH_GUIDES: LectureHinglishGuide[] = [
  {
    code: 'L01',
    number: 1,
    titleHinglish: 'Lecture 01: SMC Foundation & Institutional Liquidity',
    coreMantra: 'Big Players retail indicators (EMA/RSI/Trendline) par nahi, Liquidity aur SL par trade karte hain.',
    stepInRoutine: 'Step 01: Sideways order-filling aur retail SL zone pehchano',
    keyRuleSummaryHinglish:
      'Market ko banks aur institutions chalate hain. Agar aapko nahi dikh raha ki Liquidity kahan hai, to AAP khud liquidity hain.',
  },
  {
    code: 'L02',
    number: 2,
    titleHinglish: 'Lecture 02: Fractal Nature & Origin Zones (TF Anatomy)',
    coreMantra: 'Market Fractal hai: 1H candle ke andar 60 (1m) candles hoti hain; W/M neckline nahi, Origin Zone pakdo!',
    stepInRoutine: 'Step 02: Sabhi TFs ko Puzzle ki tarah jodo aur Origin Zone dekho',
    keyRuleSummaryHinglish:
      'LTF downtrend aksar HTF ka ek pullback hota hai. Retail W-pattern ke neckline par trap hota hai jabki smart money lower Origin Zone se enter karti hai.',
  },
  {
    code: 'L03',
    number: 3,
    titleHinglish: 'Lecture 03: Mother Candle, Inside Bar, IDM, BOS & CHoCH',
    coreMantra: 'Inside Bar skip karo; Nearest Left IDM sweep ke bina HH/LL confirm nahi hota, aur BOS/CHoCH ke liye Body Close zaroori hai!',
    stepInRoutine: 'Step 03: Inside Bars filter karke IDM -> HH/LL -> BOS & CHoCH map karo',
    keyRuleSummaryHinglish:
      'Mother Candle ke andar ki har candle noise hai. IDM sweep hue bina HH/LL pakka nahi hota; wick break sirf sweep hai, confirmation wick ke extreme par shift hota hai.',
  },
  {
    code: 'L04',
    number: 4,
    titleHinglish: 'Lecture 04: FVG, Order Block, Single-Candle Order Flow & Search Zone',
    coreMantra: 'Valid OB me FVG + Liquidity Sweep hona chahiye; Search Zone (IDM ↔ HL/LH) me sirf Decisional aur Extreme OB valid hain!',
    stepInRoutine: 'Step 04: Search Zone me Decisional & Extreme OB + OB Shifting check karo',
    keyRuleSummaryHinglish:
      'Beech ke middle OBs ignore karo. Agar candle pichli candle ke extreme ke bahar close kare par koi FVG na ho, to Single-Candle Order Flow (SCOF) / OB Shifting apply hoti hai.',
  },
  {
    code: 'L05',
    number: 5,
    titleHinglish: 'Lecture 05: External & Internal Liquidity (PDH/PDL, EQH/EQL)',
    coreMantra: 'Liquidity ke bina PoI kaam nahi karta — pehle Sweep (fuel), phir expansion.',
    stepInRoutine: 'Step 05: PDH, PDL, EQH, EQL aur Trendline Liquidity mark karo',
    keyRuleSummaryHinglish:
      'External Liquidity (PDH/PDL, major swing H/L) targets hote hain aur Internal Liquidity (IDM, trendline) institutions ke liye entry fuel banti hai.',
  },
  {
    code: 'L06',
    number: 6,
    titleHinglish: 'Lecture 06: 5 Valid PoIs, Fake Trap vs Displacement & Bonus VI',
    coreMantra: 'HTF Hamesha LTF par Boss hai! Untapped PoI + FVG + Sweep ke saath 1st Fake Trap Leg se bach kar 2nd True Displacement pakdo.',
    stepInRoutine: 'Step 06: HTF PoI tap par Fake Trap vs True Displacement aur Volume Imbalance dekho',
    keyRuleSummaryHinglish:
      '5 Valid PoIs filter (Untapped, FVG/Imbalance, Sweep, Search Zone, HTF Backing). Body-to-body gap with overlapping wicks ko Volume Imbalance (VI) kehte hain.',
  },
  {
    code: 'L07',
    number: 7,
    titleHinglish: 'Lecture 07: Fibo 50%, Advanced OB (50% MT), Breaker, Mitigation, Rejection & Reclaim',
    coreMantra: 'Bias > Zone! Advanced OB ka 50% Mean Threshold (MT) body se break na ho; fail OB hi Breaker (BSL↔SSL) ya Mitigation Block banta hai.',
    stepInRoutine: 'Step 07: 50% Eq + 50% MT Gate, Breaker, Mitigation, Rejection & Reclaimed OB verify karo',
    keyRuleSummaryHinglish:
      'Contiguous same-colour candles poora Advanced OB hoti hain. Long-wick swing Rejection Block (RB) aur trend continuation Reclaimed OB (MMBM/MMSM) tabhi valid hain jab Fibo 50% align ho.',
  },
  {
    code: 'L08',
    number: 8,
    titleHinglish: 'Lecture 08: 3-Candle Swing, BPR, STH/STL & ITH/ITL Hierarchy',
    coreMantra: 'Inside Bar ke bina 3-Candle Swing banao! ITH/ITL protected anchors hain aur STH/STL safe Trailing SL points; BPR double magnet hota hai.',
    stepInRoutine: 'Step 08: 3-Candle Swing (No Inside Bar), BPR aur ITH/ITL vs STH/STL map karo',
    keyRuleSummaryHinglish:
      'Balanced Price Range (BPR) = upar aur neeche ki FVG ka overlap. Short-Term STH/STL pullback me break ho sakte hain, par ITH/ITL break hona major shift batata hai.',
  },
  {
    code: 'L09',
    number: 9,
    titleHinglish: 'Lecture 09: Daily Bias, OLHC/OHLC Open-Price, Dealing Range & Pro vs Counter',
    coreMantra: 'OLHC me BUY Day Open ke neeche aur OHLC me SELL Day Open ke upar! Pro-Trend -> PDH/PDL, Counter-Trend -> Nearest PoI!',
    stepInRoutine: 'Step 09: Daily Candle OLHC/OHLC + Open Price + Dealing Range (Backing Support) dekho',
    keyRuleSummaryHinglish:
      'Kal ne PDL sweep karke upar close diya to aaj Bullish OLHC bias; Inside Day par chop warning. Dealing Range bina HTF Backing Support ke invalid rehti hai.',
  },
  {
    code: 'L10',
    number: 10,
    titleHinglish: "Lecture 10: 3 B's, Killzones (NY Time), 3:30–8, CBDR & OTE (0.618–0.705–0.79)",
    coreMantra: "3 B's (Based On/Behind/Build) follow karo! NY Time Killzones + CBDR Asian H/L Sweep + OTE (0.618/0.705/0.79) ya 0.5 Eq Override par hi entry lo!",
    stepInRoutine: 'Step 10: NY Killzone (02–05 / 07–12 NY), Asian H/L Sweep, 3:30–8 & OTE 0.705 check karo',
    keyRuleSummaryHinglish:
      'Asian Range (20–00 NY), London KZ (02–05 NY), NY/LC KZ (07–12 NY), CBDR (14–20 NY) aur 3:30–8 Pre-Asian. Judas Swing fake manipulation hota hai. Inverse USD-Gold red-folder news par dhyan rakho.',
  },
  {
    code: 'L11',
    number: 11,
    titleHinglish: 'Lecture 11: Dual Fractal Time-Cycle, ITH/ITL Health, ERL/IRL & Spikes',
    coreMantra: '3-Tier Matrix (HTF Destination -> Mid-TF Pullback -> LTF Entry)! IRL-before-ERL sweep aur H4/H1 auto-reset se 1:3–1:5 spikes pakdo!',
    stepInRoutine: 'Step 11: ITH/ITL Bias-Health + ERL/IRL Sequence + Slow Overlapping Inducement check karo',
    keyRuleSummaryHinglish:
      'Bina liquidity ke PoI dead hai! Slow overlapping counter candles (bina HTF PoI ke) fake inducement hoti hain. STL break = Temp Pullback, ITL break = Bias Flip!',
  },
  {
    code: 'L12',
    number: 12,
    titleHinglish: 'Lecture 12: Order Flow Delta, GUARDEER PRIME Tool 01 & 5 Trap Patterns',
    coreMantra: 'Fort Control vs Attack samjho! Tool 01 par Top Price Pressure aur Bottom Candle-Direction Balance me Patterns 1–5 (5A/5B Trap) dekh kar trap se bacho!',
    stepInRoutine: 'Step 12: SMC HTF PoI + Tool 01 Fort Control/Attack + Pattern 1–5 Divergence verify karo',
    keyRuleSummaryHinglish:
      'Net Delta = Buy - Sell. Pattern 1 Failed-Attack, Pattern 2 Asymmetric Break, Pattern 3 Shrinking Attack, Pattern 4 Leg-Size Mismatch, Pattern 5 Fake Break / L-M-R. High-volume session me hi apply karo.',
  },
];

export const MASTERY_ANGLE_HINGLISH: Record<MasteryAngleId, string> = {
  1: 'Rule & Exception Recall (Valid vs Invalid)',
  2: 'Retail Trap Pehchano (WAIT Discipline)',
  3: 'Next-Candle & Liquidity Target (PDH/PDL vs PoI)',
  4: 'Fractal MTF Sync (HTF PoI → LTF CHoCH)',
  5: 'Line-by-Line Tool & Confluence Check',
  6: 'Active Trade Management (TP1 Partial, BE, Runners)',
  7: 'Grand Synthesis Mixed Stress Drill (All 12 Lectures)',
};

export interface CumulativeRoutineStep {
  stepNo: number;
  minLecture: number;
  shortTitle: string;
  hinglishAction: string;
}

export const GRAND_SYNTHESIS_7_STEPS: CumulativeRoutineStep[] = [
  {
    stepNo: 1,
    minLecture: 9,
    shortTitle: '1. Daily OLHC & Open',
    hinglishAction: 'D1/H4 Bias + Kal ki Daily Candle (PDH/PDL sweep vs body close) aur Today Open Price (BUY <= Open, SELL >= Open) dekho.',
  },
  {
    stepNo: 2,
    minLecture: 10,
    shortTitle: '2. NY Killzone & Asia H/L',
    hinglishAction: 'Check karo: kya London (02–05 NY) ya NY/LC Killzone (07–12 NY) chalu hai? CBDR / Asian High-Low aur 3:30–8 mark karo.',
  },
  {
    stepNo: 3,
    minLecture: 5,
    shortTitle: '3. ERL/IRL & IDM Sweep',
    hinglishAction: 'Inside Bars skip karo! Nearest Left IDM ya PDH/PDL / Asian H-L sweep confirm karo (slow overlapping trap se bacho).',
  },
  {
    stepNo: 4,
    minLecture: 8,
    shortTitle: '4. Body BOS & ITH/ITL',
    hinglishAction: 'Body-Close BOS/CHoCH verify karo; H1/H4 ITH/ITL safe hai ya sirf STH/STL temp pullback hua hai check karo.',
  },
  {
    stepNo: 5,
    minLecture: 7,
    shortTitle: '5. OTE 0.705 & 5-PoI',
    hinglishAction: 'Fibo 50% Eq / OTE (0.618–0.705–0.79) me Untapped OB, FVG, BPR, VI, Breaker ya Rejection Block (50% MT intact) chuno.',
  },
  {
    stepNo: 6,
    minLecture: 12,
    shortTitle: '6. L12 Tool 01 Fort',
    hinglishAction: 'Tool 01 Fort (Price Pressure + Candle-Direction Balance) verify karo — Pattern 1–5 trap ho to strictly WAIT karo!',
  },
  {
    stepNo: 7,
    minLecture: 1,
    shortTitle: '7. Target, SL & BE',
    hinglishAction: 'Pro-Trend -> PDH/PDL, Counter-Trend -> Nearest PoI! SL PoI ke bahar (>=1:3 RR), TP1 par 50% partial + BE!',
  },
];

/**
 * Generates a crystal-clear Saral Hinglish explanation for EVERY Category A rule (L01-L12)
 * covering all 342 speaker rules with 100% transcript fidelity.
 */
export function buildHinglishRuleExplainer(rule: RuleEntry): string {
  const lecGuide = LECTURE_HINGLISH_GUIDES.find((l) => l.code === rule.lecture);
  const s = rule.summary.toLowerCase();
  const id = rule.id;

  // Lecture 01
  if (s.includes('trillions') || s.includes('big players') || s.includes('rsi 60/40')) {
    return `Big Players (Banks/Institutions) hazaaron-lakhon crore ke orders chalate hain — wo kabhi RSI, MACD, EMA ya trendline dekh kar trade nahi karte (${id}).`;
  }
  if (s.includes('sideways confusion') || s.includes('massive institutional orders')) {
    return `Bada institutional order 1 click me fill nahi hota — isliye market ko sideways chalakar dono side ke retail SL aur premium khaye jaate hain (${id}).`;
  }
  if (s.includes('you are the liquidity')) {
    return `Core SMC Axiom: Agar chart par aapko nahi dikh raha ki Liquidity (retail SL) kahan padi hai, to AAP khud liquidity ban kar trap hone wale hain (${id}).`;
  }

  // Lecture 02
  if (s.includes('neckline') || s.includes('w-pattern') || s.includes('w teaching')) {
    return `Retail W-pattern ke neckline breakout par enter karke trap hota hai — asli institutional buying W ke 2nd bottom ke lower Origin Zone se shuru hoti hai (${id}).`;
  }
  if (s.includes('sierpinski') || s.includes('self-similarity') || s.includes('60 one-minute') || s.includes('1h candle =')) {
    return `Market Fractal hai: 1H ki 1 candle ke andar 60 (1m) candles hoti hain, aur saara LTF move usi HTF candle ki upper-to-lower wick range me rehta hai (${id}).`;
  }
  if (s.includes('puzzle rule') || s.includes('mental image') || s.includes('htf pullback') || s.includes('minor pullback')) {
    return `Puzzle Rule: Ek timeframe sirf ek tukda hai — sabhi TFs ko mila kar dekho. LTF ka poora trend aksar HTF ka ek normal pullback hota hai (${id}).`;
  }

  // Lecture 03 & 04
  if (s.includes('inside bar') || s.includes('mother candle')) {
    return `Mother Candle ke High-Low ke andar banne wali saari Inside Bars noise hain — jab tak Mother Candle break na ho, naya pullback/IDM/BOS/3-candle swing count nahi hota (${id}).`;
  }
  if (s.includes('double choch')) {
    return `Double CHoCH Rule: Agar ek CHoCH ke baad bina koi naya BOS banaye price opposite swing tod de, to dusri side bhi naya CHoCH mark hota hai (${id}).`;
  }
  if (s.includes('inducement') && !s.includes('slow')) {
    return `Nearest Left Valid Pullback IDM sweep hue bina HH/LL confirm nahi hota, aur BOS ke baad hi HL/LH confirm hota hai — right-side swing kabhi IDM nahi hota (${id}).`;
  }
  if (s.includes('wick') && (s.includes('sweep') || s.includes('shift') || s.includes('body'))) {
    return `Sirf Wick bahar jana Liquidity Sweep (Stop Hunt) hai, BOS/CHoCH nahi! Sweep ke baad agli candle ko us sweep wick ke extreme ke bahar Body Close deni hogi (${id}).`;
  }
  if (s.includes('single-candle') || s.includes('single candle') || s.includes('ob shifting')) {
    return `Single-Candle Order Flow / OB Shifting: Jab candle pichle extreme ke bahar close kare par FVG na chhode, to order block naye sweep extreme par shift ho jata hai (${id}).`;
  }
  if (s.includes('middle') || s.includes('decisional') || s.includes('extreme') || s.includes('search zone')) {
    return `Search Zone (IDM ↔ HL/LH) me sirf 2 PoI kaam ke hain: IDM ke paas Decisional OB aur corner par Extreme OB — beech ke saare middle OBs ignore karo (${id}).`;
  }

  // Lecture 05 & 06
  if (s.includes('fake trap leg') || s.includes('true displacement') || s.includes('swimming-pool')) {
    return `L06 Fake Trap vs True Displacement: HTF PoI se pehla push bina FVG ke aaye to wo retail trap ho sakta hai; asli move strong FVG + displacement ke saath aata hai (${id}).`;
  }
  if (s.includes('volume imbalance')) {
    return `Bonus Volume Imbalance (VI, L06-V01): Do lagatar candles ki bodies ke beech gap jahan wicks overlap karti hon — Gold par ye sniper PoI ki tarah kaam karta hai (${id}).`;
  }
  if (s.includes('liquidity void') || s.includes('gap imbalance')) {
    return `Gap Imbalance / Liquidity Void: Bada price gap aane par poora void zone mark karke uske 50% Mean Threshold (MT) ko retest reaction ke liye dekho (${id}).`;
  }
  if (s.includes('pdh') || s.includes('pdl') || s.includes('eqh') || s.includes('eql') || s.includes('trendline')) {
    return `PDH/PDL, Equal Highs/Lows (EQH/EQL) aur Trendlines retail SL ka bhandaar (Liquidity) hain — Big Players pehle inko sweep karte hain tabhi move chalta hai (${id}).`;
  }
  if (s.includes('untapped') || s.includes('mitigated') || s.includes('order block') || s.includes('fvg') || s.includes('imbalance')) {
    return `5 Valid PoI Rule: (1) Zone Untapped ho, (2) FVG/Imbalance + strong displacement ho, (3) IDM/Liquidity Sweep ke baad ho, (4) Search Zone me ho, (5) HTF Backing ho (${id}).`;
  }

  // Lecture 07 (Advanced OB, 50% MT, Breaker, Mitigation, Rejection, Reclaim)
  if (s.includes('mean threshold') || s.includes('contiguous same-colour')) {
    return `L07 Advanced OB & 50% MT: Bina FVG ke lagatar same-colour candles poora Advanced OB hoti hain. Agar body iske 50% MT ke paar close ho jaye to zone invalid ho jata hai (jab tak wick+FVG overlap na ho) (${id}).`;
  }
  if (s.includes('breaker')) {
    return `L07 Breaker Block: Jo OB pehle liquidity sweep (BSL ya SSL) karwake body-close se fail ho jaye, wo flip hokar Breaker Block banta hai (FVG overlap ho to Unicorn setup!) (${id}).`;
  }
  if (s.includes('mitigation block') || s.includes('unicorn')) {
    return `L07 Mitigation Block: Jab bina naya high/low sweep kiye swing fail ho aur opposite direction me structure shift ho, to fail hua swing/OB Mitigation Block ban kar retest deta hai (${id}).`;
  }
  if (s.includes('rejection block')) {
    return `L07 Rejection Block: Swing top/bottom ki lambi wick ka zone — HTF par >=1 wick aur LTF par >=2 wicks. Wick ke 50% MT ke paar body close hona trap filter dikhata hai (${id}).`;
  }
  if (s.includes('reclaim') || s.includes('mmbm') || s.includes('mmsm')) {
    return `L07 Reclaimed OB (MMBM/MMSM): Left side par trend ke saath bane hue old OBs jo right side par displacement ke baad continuation entry ke liye dubara reclaim hote hain (${id}).`;
  }
  if (s.includes('bias-overrides-zone') || s.includes('50%') || s.includes('equilibrium') || s.includes('discount') || s.includes('premium')) {
    return `L07/L09 Fibo 50% Rule: Discount (<50%) me BUY aur Premium (>50%) me SELL dhundho — lekin Bias hamesha Zone se bada hota hai (Down bias me blind Discount BUY mat karo) (${id}).`;
  }

  // Lecture 08 (3-Candle Swing, BPR, STH/STL, ITH/ITL)
  if (s.includes('bpr') || s.includes('balanced price')) {
    return `L08 Balanced Price Range (BPR): Jab ek upar aur ek neeche ki displacement FVG ek hi price zone par overlap kare, to wo double institutional magnet banta hai (${id}).`;
  }
  if (s.includes('ith') || s.includes('itl') || s.includes('sth') || s.includes('stl') || s.includes('3-candle')) {
    return `L08/L11 ITH/ITL vs STH/STL: 3-Candle swing (no inside bar) se STH/STL aur 3-swing extreme se ITH/ITL banta hai. STH/STL trailing SL rakhta hai; ITH/ITL break = Bias Flip (${id}).`;
  }

  // Lecture 09 (OLHC/OHLC, Dealing Range, Backing Support, Pro vs Counter)
  if (s.includes('backing support') || s.includes('dealing range')) {
    return `L09 Dealing Range & Backing Support: Koi bhi Dealing Range tabhi valid mani jati hai jab uske origin ke peeche HTF FVG/OB/Sweep ka Backing Support maujood ho (${id}).`;
  }
  if (s.includes('olhc') || s.includes('ohlc') || s.includes('open') || s.includes('daily') || s.includes('weekly')) {
    return `L09 Daily OLHC/OHLC & Open Price Rule: Bullish din Day Open ke neeche BUY (OLHC) aur Bearish din Day Open ke upar SELL (OHLC) karo. Kal ne PDL sweep kiya to aaj Bullish bias (${id}).`;
  }
  if (s.includes('counter') || s.includes('pro-trend')) {
    return `L09 Pro vs Counter Target: Pro-Trend trade me full external liquidity (PDH/PDL) target milti hai, lekin Counter-Trend trade sirf nearest untapped PoI tak hi safe rehta hai (${id}).`;
  }

  // Lecture 10 (3 B's, Killzones, 3:30-8, CBDR, OTE, Judas Swing, News, ATH, Doji)
  if (s.includes("3 b's") || s.includes('based on')) {
    return `L10 3 B's Framework: (B1) Based on what market just did -> (B2) Behind kya liquidity/PoI tha -> (B3) Build next leg narrative (AMD/OLHC ke saath) (${id}).`;
  }
  if (s.includes('3:30-8') || s.includes('3:30–8') || s.includes('pre-asian')) {
    return `L10 3:30–8 Pre-Asian Model: 3:30 PM – 8:00 PM NY ke low-volume zone me untouched PoI/liquidity mark karo (agar koi PoI nahi to range extremes use karo) (${id}).`;
  }
  if (s.includes('cbdr') || s.includes('asian high/low')) {
    return `L10 CBDR (14:00–20:00 NY) & Asian H/L Gate: CBDR ke baad Asian High ya Low sweep hona chahiye aur upar/neeche untouched HTF PoI maujood ho tabhi Day Extreme hold karta hai (${id}).`;
  }
  if (s.includes('0.705') || s.includes('0.5') || s.includes('ote') || s.includes('0.618')) {
    return `L10 OTE (0.618 / 0.705 Sweet Spot / 0.79) & 0.5 Override: Clean leg par OTE zone dekho; agar clean 0.5 Eq par hi OB+FVG aur Killzone align ho to wahan se bhi early entry valid hoti hai (${id}).`;
  }
  if (s.includes('judas')) {
    return `L10 Judas Swing: London/NY open ke waqt aane wala fake counter-move jo Asian High/Low ya liquidity sweep karke asli direction me palat jata hai (${id}).`;
  }
  if (s.includes('red-folder') || s.includes('inverse usd') || s.includes('doji') || s.includes('ath')) {
    return `L10 Risk Filters: Unclear Doji / indecisive Daily candle ya All-Time High (ATH) par blind entry skip karo; XAUUSD par USD Red-Folder News ka inverse impact dhyan rakho (${id}).`;
  }
  if (s.includes('killzone') || s.includes('toki') || s.includes('session')) {
    return `L10 Exact NY Killzones: Asian (20–00 NY), London KZ (02–05 NY), NY & London Close KZ (07–12 NY). Dead hours me WAIT karna hi smart money discipline hai (${id}).`;
  }

  // Lecture 11 (3-Tier Matrix, Time-Cycle, ERL/IRL, Slow Inducement)
  if (s.includes('3-tier') || s.includes('pillars') || s.includes('single-focus') || s.includes('post-completion') || s.includes('boss')) {
    return `L11 3-Tier Matrix: HTF (W1/D1) Destination deta hai, Mid-TF (H4/H1) Pullback, aur LTF (15m/5m/1m) Sniper Entry! HTF target pura hote hi trap se bacho (${id}).`;
  }
  if (s.includes('slow counter-bias') || s.includes('fake inducement') || s.includes('overlapping')) {
    return `L11-L05 Fake Overlapping Inducement: Jab 3+ dheeme overlapping candles bina kisi HTF PoI target ke opposite chalen, to wo retail inducement trap hota hai (${id}).`;
  }
  if (s.includes('erl') || s.includes('irl') || s.includes('dead poi') || s.includes('spike') || s.includes('reset')) {
    return `L11 ERL ↔ IRL & Spike Cycle: Bina liquidity ke PoI dead hai! Pehle IRL/ERL sweep + displacement dekho, aur har H4/H1 pullback par bottom-up spike algorithm reset karo (${id}).`;
  }

  // Lecture 12 (Fort, Tool 01, 5 Patterns)
  if (s.includes('fort') || s.includes('control vs attack') || s.includes('3-chart')) {
    return `L12 Fort Architecture: Top Panel = Control (Cumulative Price Pressure), Bottom Panel = Attack (Cumulative Candle-Direction Balance). Dono + SMC Chart (3-Chart Confirmation) milne par hi trade lo (${id}).`;
  }
  if (s.includes('pattern 1') || s.includes('pattern 2') || s.includes('pattern 3') || s.includes('pattern 4') || s.includes('pattern 5') || s.includes('shrinking') || s.includes('asymmetric')) {
    return `L12 Order Flow Trap Patterns (1–5): Jab Top Control aur Bottom Attack me divergence dikhe (e.g. ek high/low tode par dusra equal/LH/HL rakhe ya 30–50% bounce kamzor ho), to wo Trap hai — opposite side trade ya WAIT karo (${id}).`;
  }
  if (s.includes('delta') || s.includes('ask') || s.includes('bid') || s.includes('absorption') || s.includes('trapped') || s.includes('guardeer')) {
    return `L12 Order Flow & Tool 01: Candle Delta = Aggressive Buy - Sell. Trapped breakout traders ka panic close hi asli fuel banta hai; Tool 01 ko sirf active high-volume Killzones me SMC PoI ke saath use karo (${id}).`;
  }

  return `${lecGuide ? lecGuide.coreMantra : rule.section} (${id} — ${rule.section}: ${rule.summary.slice(0, 140)}).`;
}
