import type { DrawingToolType, Timeframe } from '../types/trading';

export type PracticeMissionKind =
  | 'SYNC_HTF_CHECK'
  | 'MARK_HLINE'
  | 'MARK_IDM'
  | 'MARK_BOS'
  | 'MARK_CHOCH'
  | 'MARK_SWEEP'
  | 'MARK_OB'
  | 'MARK_FVG'
  | 'MARK_FIBO'
  | 'PLACE_POSITION_BOX';

export interface PracticeMissionSpec {
  id: string;
  kind: PracticeMissionKind;
  title: string;
  requiredTool?: DrawingToolType;
  requiredTf?: Timeframe[];
  instructionHinglish: string;
  targetCount: number;
}

export interface PracticeStageSpec {
  stageNumber: number; // 1..12 = L01..L12, 13 = Ultimate Position Box Stage
  code: string; // 'L01' .. 'L12' | 'ULTIMATE'
  title: string;
  shortLabel: string;
  isUltimate?: boolean;
  recommendedStartTf: Timeframe;
  mtfSequence: Timeframe[];
  mtfChainLabel: string;
  whyStartHereHinglish: string;
  whatIsUnlockedHinglish: string;
  notYetUnlockedNoteHinglish: string;
  speakerWatchlistHinglish: string[];
  allowedTools: DrawingToolType[];
  missions: PracticeMissionSpec[];
}

export const PRACTICE_SYLLABUS: PracticeStageSpec[] = [
  {
    stageNumber: 1,
    code: 'L01',
    title: 'L01: Institutional Liquidity & Retail Traps',
    shortLabel: 'L01 · Liquidity Roots',
    recommendedStartTf: 'H1',
    mtfSequence: ['D1', 'H1'],
    mtfChainLabel: 'D1 -> H1 (Big Picture Only)',
    whyStartHereHinglish:
      'L01 me Speaker kehte hain ki pehle H1/D1 par dekho kahan equal highs/lows aur sideways consolidation me retail traders ke Stop Loss jama ho rahe hain.',
    whatIsUnlockedHinglish:
      'Abhi sirf naked candles aur H-Line tool unlocked hai taaki aap retail trap levels pehchan sako.',
    notYetUnlockedNoteHinglish:
      'L02 me Fractal Origins aur L03 me IDM / BOS / CHoCH tools khulenge — abhi sirf Liquidity Pools dekho.',
    speakerWatchlistHinglish: [
      'Sideways ranges aur clear High/Low jahan retail breakout buyers/sellers ke SL pade hon.',
      'Badi displacement candle jo side-ways order filling ke baad nikli ho.',
    ],
    allowedTools: ['NONE', 'HLINE'],
    missions: [
      {
        id: 'L01_M1',
        kind: 'SYNC_HTF_CHECK',
        title: 'H1/D1 Context Dekho & 5 Candles Play Karo',
        requiredTf: ['D1', 'H1'],
        instructionHinglish:
          'Play ya Next Candle daba kar kam se kam 5 candles chalao aur dekho institutions kahan liquidity collect kar rahe hain.',
        targetCount: 1,
      },
      {
        id: 'L01_M2',
        kind: 'MARK_HLINE',
        title: 'Key Liquidity Pool Par H-Line Lagao',
        requiredTool: 'HLINE',
        instructionHinglish:
          'H-Line tool chuno aur chart par kisi clear PDH/PDL, EQH/EQL ya retail breakout trap level par click karo.',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 2,
    code: 'L02',
    title: 'L02: Fractal Nature & Origin Zones (TF Anatomy)',
    shortLabel: 'L02 · Fractals & Origin',
    recommendedStartTf: 'H1',
    mtfSequence: ['H1', 'M15', 'M1'],
    mtfChainLabel: 'H1 Origin -> M15 -> M1 Fractal Shifts',
    whyStartHereHinglish:
      'Speaker ka L02 rule: Pehle H1 par 1 candle ka High/Low (Origin Zone) dekho, phir usi time par M1 par utar kar dekho ki us 1H candle ke andar 60 M1 candles kaise structure bana rahi hain.',
    whatIsUnlockedHinglish:
      'H1 -> M1 synced MTF switch aur Origin Zone H-Line marking unlocked hai. BOS/CHoCH/OB abhi LOCKED hain kyunki wo L03–L04 ke baad aate hain.',
    notYetUnlockedNoteHinglish:
      'Speaker ne L02 me BOS/CHoCH/IDM ya Position Box nahi sikhaya — yahan sirf HTF candle ke andar LTF fractal origin samajhna hai.',
    speakerWatchlistHinglish: [
      'H1 par koi clean Origin Candle high/low H-Line se mark karo.',
      'Phir bilkul usi candle timestamp par M1 par switch karke uske andar ka momentum dekho.',
    ],
    allowedTools: ['NONE', 'HLINE'],
    missions: [
      {
        id: 'L02_M1',
        kind: 'MARK_HLINE',
        title: 'H1 Origin Level Mark Karo',
        requiredTool: 'HLINE',
        requiredTf: ['H1', 'H4', 'D1'],
        instructionHinglish:
          'H1 timeframe par jaakar ek clear Origin High/Low par H-Line lagao (jahan se move start hua).',
        targetCount: 1,
      },
      {
        id: 'L02_M2',
        kind: 'SYNC_HTF_CHECK',
        title: 'Same Time Par M15 / M1 Fractal Shift Dekho',
        requiredTf: ['M15', 'M5', 'M1'],
        instructionHinglish:
          'Date change kiye bina MTF Coach se M15 ya M1 par switch karo aur us same H1 zone ke andar LTF candles play karke dekho.',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 3,
    code: 'L03',
    title: 'L03: Pullbacks, Inside Bars, IDM, BOS & CHoCH',
    shortLabel: 'L03 · Structure Engine',
    recommendedStartTf: 'H1',
    mtfSequence: ['H1', 'M15', 'M5'],
    mtfChainLabel: 'H1/M15 Zoomed-Out Extreme -> M5 IDM / BOS / CHoCH',
    whyStartHereHinglish:
      'L03 me Speaker sikhate hain: Chart ko zoom-out karke H1 ya M15 ke clear Extreme High/Low se structure mapping shuru karo (Top-down ya Bottom-up), Mother Candle ke andar ke Inside Bars skip karo, aur sirf Nearest Left Pullback ko IDM mano.',
    whatIsUnlockedHinglish:
      'Ab IDM ●, BOS, CHoCH aur Wick Sweep tools UNLOCKED hain! Galat jagah click karne par (jaise BOS par CHoCH marna ya Inside Bar par click karna) app turant correction dega.',
    notYetUnlockedNoteHinglish:
      'OB aur FVG L04 me aayenge — abhi 100% dhyan pure valid Market Structure (IDM -> HH/LL -> BOS vs CHoCH vs Sweep) par rakho.',
    speakerWatchlistHinglish: [
      'IDM = Trend direction ke extreme ke bilkul left me pehla untouched valid pullback.',
      'BOS = Confirmed HH/LL ke bahar BODY CLOSE (wick nahi).',
      'CHoCH = Protected HL/LH boundary ke bahar BODY CLOSE (trend reversal).',
      'Wick Sweep = Sirf wick nikli, body wapas andar close hui -> line shift hoti hai, trend reverse nahi.',
    ],
    allowedTools: ['NONE', 'HLINE', 'IDM_MARK', 'BOS_MARK', 'CHOCH_MARK', 'SWEEP_MARK'],
    missions: [
      {
        id: 'L03_M1',
        kind: 'MARK_IDM',
        title: 'Nearest Left Valid IDM Mark Karo',
        requiredTool: 'IDM_MARK',
        instructionHinglish:
          'IDM Tool chuno aur chart par active valid pullback Inducement par click karo (Inside Bar skip karna!).',
        targetCount: 1,
      },
      {
        id: 'L03_M2',
        kind: 'MARK_BOS',
        title: 'Body-Close BOS Identify Karo',
        requiredTool: 'BOS_MARK',
        instructionHinglish:
          'BOS Tool chuno aur valid confirmed HH/LL break level par click karo (agar CHoCH par click kiya to app tokega!).',
        targetCount: 1,
      },
      {
        id: 'L03_M3',
        kind: 'MARK_CHOCH',
        title: 'Protected Boundary CHoCH Mark Karo',
        requiredTool: 'CHOCH_MARK',
        instructionHinglish:
          'CHoCH Tool se protected HL/LH reversal boundary mark karo (BOS level par CHoCH mat lagana!).',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 4,
    code: 'L04',
    title: 'L04: Order Block, FVG, Single-Candle OF & Search Zone',
    shortLabel: 'L04 · OB, FVG & Search Zone',
    recommendedStartTf: 'H1',
    mtfSequence: ['H1', 'M15', 'M5'],
    mtfChainLabel: 'H1/M15 Search Zone -> M5 Decisional / Extreme OB & FVG',
    whyStartHereHinglish:
      'L04 me Speaker batate hain: Pehle IDM se Extreme tak ka "Search Zone" mark karo (IDM se pehle koi OB valid nahi!), phir sirf us zone ke andar Decisional aur Extreme Untapped OB + FVG dhoondho.',
    whatIsUnlockedHinglish:
      'L03 tools ke saath ab OB Box aur FVG Box tools unlocked hain.',
    notYetUnlockedNoteHinglish:
      'Fibo 0.50 Eq (L07) aur Position Box (L12) baad me aayenge — pehle Untapped OB + FVG selection perfect karo.',
    speakerWatchlistHinglish: [
      'Valid OB wahi hai jiske saath FVG / Imbalance ho aur IDM sweep ho chuka ho.',
      'Agar candle OB me tap karke bina close upar/niche jaye (liquidity sweep), to wahi candle Single-Candle Order Flow ban jaati hai.',
    ],
    allowedTools: ['NONE', 'HLINE', 'IDM_MARK', 'BOS_MARK', 'CHOCH_MARK', 'SWEEP_MARK', 'OB_BOX', 'FVG_BOX'],
    missions: [
      {
        id: 'L04_M1',
        kind: 'MARK_IDM',
        title: 'Search Zone Boundary (IDM) Set Karo',
        requiredTool: 'IDM_MARK',
        instructionHinglish:
          'Pehle IDM mark karo taaki Decisional/Extreme Search Zone clear ho.',
        targetCount: 1,
      },
      {
        id: 'L04_M2',
        kind: 'MARK_OB',
        title: 'Untapped OB (With FVG) Mark Karo',
        requiredTool: 'OB_BOX',
        instructionHinglish:
          'OB Tool se ek valid Untapped Decisional ya Extreme Order Block par click karo (mitigated OB mana hai!).',
        targetCount: 1,
      },
      {
        id: 'L04_M3',
        kind: 'MARK_FVG',
        title: 'Unfilled 3-Candle FVG Mark Karo',
        requiredTool: 'FVG_BOX',
        instructionHinglish:
          'FVG Tool se open 3-candle Fair Value Gap par click karo.',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 5,
    code: 'L05',
    title: 'L05: External & Internal Liquidity (PDH/PDL, EQH/EQL)',
    shortLabel: 'L05 · External & Internal Liq',
    recommendedStartTf: 'D1',
    mtfSequence: ['D1', 'H1', 'M15'],
    mtfChainLabel: 'D1 PDH/PDL -> H1 EQH/EQL -> M15 Sweep',
    whyStartHereHinglish:
      'L05 ke hisaab se mapping D1 par Previous Day High/Low (PDH/PDL) mark karke shuru hoti hai, phir H1/M15 par EQH/EQL aur Trendline Liquidity ke sweep hone ka wait kiya jata hai.',
    whatIsUnlockedHinglish:
      'D1 PDH/PDL overlay + Liquidity Sweep aur Structure/OB/FVG tools active hain.',
    notYetUnlockedNoteHinglish:
      'Sweep-First Rule: Bina external/internal liquidity liye entry mat lo.',
    speakerWatchlistHinglish: [
      'PDH aur PDL sabse strong Daily liquidity magnets hain.',
      'Trendline aur Equal Highs/Lows retail traps hain — pehle unhe sweep hone do.',
    ],
    allowedTools: ['NONE', 'HLINE', 'IDM_MARK', 'BOS_MARK', 'CHOCH_MARK', 'SWEEP_MARK', 'OB_BOX', 'FVG_BOX'],
    missions: [
      {
        id: 'L05_M1',
        kind: 'SYNC_HTF_CHECK',
        title: 'D1 / H1 Par PDH/PDL Check Karo',
        requiredTf: ['D1', 'H1'],
        instructionHinglish:
          'D1 ya H1 par switch karke aaj ke PDH aur PDL levels verify karo.',
        targetCount: 1,
      },
      {
        id: 'L05_M2',
        kind: 'MARK_SWEEP',
        title: 'PDH/PDL, Asia ya IDM Sweep Mark Karo',
        requiredTool: 'SWEEP_MARK',
        instructionHinglish:
          'Sweep Tool chuno aur chart par valid Liquidity Pool (PDH, PDL, Asia H/L ya IDM sweep) par click karo.',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 6,
    code: 'L06',
    title: 'L06: 5 Valid PoIs, HTF/LTF Alignment & Entry Module',
    shortLabel: 'L06 · 5-PoI & Entry Module',
    recommendedStartTf: 'H1',
    mtfSequence: ['H1', 'M15', 'M5', 'M1'],
    mtfChainLabel: 'H1 PoI Tap -> M15 -> M5/M1 Sweep + Body-Close CHoCH',
    whyStartHereHinglish:
      'L06 ka exact Speaker sequence: Pehle H1/M15 par Untapped PoI (5 conditions pass) mark karo. Jab price wahan tap kare tab M5 ya M1 par utar kar Sweep + Body-Close CHoCH + LTF PoI dekho.',
    whatIsUnlockedHinglish:
      'HTF PoI -> LTF CHoCH -> LTF OB/FVG/VI 3-step Entry Module ab active hai.',
    notYetUnlockedNoteHinglish:
      'Fake Trap vs True Displacement samjho — bina LTF confirmation Blind Limit order lagana mana hai.',
    speakerWatchlistHinglish: [
      'PoI ke paas aane se pehle ya andar Sweep + Body Close CHoCH zaroori hai.',
      'Agar HTF OB par Volume Imbalance (VI) hai to wo aur high-probability hota hai.',
    ],
    allowedTools: ['NONE', 'HLINE', 'IDM_MARK', 'BOS_MARK', 'CHOCH_MARK', 'SWEEP_MARK', 'OB_BOX', 'FVG_BOX'],
    missions: [
      {
        id: 'L06_M1',
        kind: 'MARK_OB',
        title: 'H1 / M15 Par Untapped HTF PoI Mark Karo',
        requiredTool: 'OB_BOX',
        requiredTf: ['D1', 'H4', 'H1', 'M15'],
        instructionHinglish:
          'H1 ya M15 par jaakar Untapped Order Block (Search Zone ke andar) mark karo.',
        targetCount: 1,
      },
      {
        id: 'L06_M2',
        kind: 'MARK_CHOCH',
        title: 'LTF (M5/M1) Par Confirmation CHoCH Mark Karo',
        requiredTool: 'CHOCH_MARK',
        requiredTf: ['M5', 'M1'],
        instructionHinglish:
          'Same timestamp par M5 ya M1 par drop karke LTF reversal CHoCH mark karo.',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 7,
    code: 'L07',
    title: 'L07: Fibo 50% Premium/Discount & Advanced OBs (50% MT)',
    shortLabel: 'L07 · Fibo 50% & Adv OBs',
    recommendedStartTf: 'H1',
    mtfSequence: ['H1', 'M15', 'M5'],
    mtfChainLabel: 'H1/M15 Fibo 0–0.5–1 -> 50% MT Check -> M5 Execution',
    whyStartHereHinglish:
      'L07 me Speaker kehte hain: Current Dealing Range ke Origin se Extreme tak Fibo lagao — BUY sirf Discount (<0.50 Eq) me aur SELL sirf Premium (>0.50 Eq) me dhoondho, aur jis OB ka 50% Mean Threshold body-close se toot gaya ho use reject karo.',
    whatIsUnlockedHinglish:
      'Ab Fibo 0.50 Eq / OTE tool UNLOCKED hai along with Breaker, Mitigation aur Wick Rejection Blocks.',
    notYetUnlockedNoteHinglish:
      'Wrong zone (Premium me Buy / Discount me Sell) lene par Coach turant block karega.',
    speakerWatchlistHinglish: [
      'Fibo 0.50 Equilibrium har range ka divider hai.',
      'OB ka 50% Mean Threshold (MT) body close se breach nahi hona chahiye.',
    ],
    allowedTools: [
      'NONE',
      'HLINE',
      'IDM_MARK',
      'BOS_MARK',
      'CHOCH_MARK',
      'SWEEP_MARK',
      'OB_BOX',
      'FVG_BOX',
      'FIBO_50',
    ],
    missions: [
      {
        id: 'L07_M1',
        kind: 'MARK_FIBO',
        title: 'Dealing Range Ka Fibo 0.50 Eq Mark Karo',
        requiredTool: 'FIBO_50',
        instructionHinglish:
          'Fibo 50% tool chuno aur current Dealing Range ke 0.50 Equilibrium ya OTE level par click karo.',
        targetCount: 1,
      },
      {
        id: 'L07_M2',
        kind: 'MARK_OB',
        title: 'Intact 50% MT Wala Valid OB Mark Karo',
        requiredTool: 'OB_BOX',
        instructionHinglish:
          'Discount (Buy) ya Premium (Sell) side me intact 50% MT wala OB mark karo.',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 8,
    code: 'L08',
    title: 'L08: 3-Candle Swings, BPR & ITH/ITL Protected Hierarchy',
    shortLabel: 'L08 · ITH/ITL & BPR',
    recommendedStartTf: 'H4',
    mtfSequence: ['H4', 'H1', 'M15'],
    mtfChainLabel: 'H4/H1 ITH & ITL Protection -> M15 BPR & STH/STL',
    whyStartHereHinglish:
      'L08 me Speaker sikhate hain: H4/H1 par 3-Candle Swings (bina Inside Bar) se Intermediate Term High/Low (ITH/ITL) aur Short Term (STH/STL) pehchano taaki fake pullback aur real bias flip me farq samajh aaye.',
    whatIsUnlockedHinglish:
      'ITH/ITL Bias-Health lines aur Balanced Price Range (BPR) zones unlocked hain.',
    notYetUnlockedNoteHinglish:
      'STH/STL tootna sirf temporary pullback hai; asli trend flip sirf ITH/ITL tootne par hota hai.',
    speakerWatchlistHinglish: [
      'Bullish trend tab tak safe hai jab tak ITL intact hai.',
      'BPR (overlapping opposing FVGs) strong magnetic rejection zone banta hai.',
    ],
    allowedTools: [
      'NONE',
      'HLINE',
      'IDM_MARK',
      'BOS_MARK',
      'CHOCH_MARK',
      'SWEEP_MARK',
      'OB_BOX',
      'FVG_BOX',
      'FIBO_50',
    ],
    missions: [
      {
        id: 'L08_M1',
        kind: 'SYNC_HTF_CHECK',
        title: 'H4 / H1 Par ITH-ITL Bias Health Verify Karo',
        requiredTf: ['D1', 'H4', 'H1'],
        instructionHinglish:
          'H4 ya H1 par jaakar check karo ki ITH/ITL intact hai ya sirf STH/STL sweep hua hai.',
        targetCount: 1,
      },
      {
        id: 'L08_M2',
        kind: 'MARK_CHOCH',
        title: 'Major Protected Boundary (CHoCH/ITL) Mark Karo',
        requiredTool: 'CHOCH_MARK',
        instructionHinglish:
          'Protected major swing boundary (CHoCH) ya valid BOS level chart par verify karke mark karo.',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 9,
    code: 'L09',
    title: 'L09: Daily Bias, OLHC/OHLC, Dealing Range & Pro/Counter Targets',
    shortLabel: 'L09 · Daily Bias & OLHC',
    recommendedStartTf: 'D1',
    mtfSequence: ['D1', 'H4', 'H1', 'M15'],
    mtfChainLabel: 'D1 PDH/PDL & OLHC/OHLC -> H1 Dealing Range -> M15 Entry',
    whyStartHereHinglish:
      'L09 me Speaker Daily Workflow batate hain: Hamesha D1 candle se shuru karo — dekho kal ka PDH sweep hua ya PDL, aur aaj ka Day Open (NY Midnight Open) price ke kis side hai (Bullish = OLHC open ke niche buy; Bearish = OHLC open ke upar sell).',
    whatIsUnlockedHinglish:
      'Day Open Line + Prior Day Signal + Dealing Range Targets (Pro-trend = PDH/PDL; Counter-trend = Nearest PoI) active hain.',
    notYetUnlockedNoteHinglish:
      'Inside Day (na PDH sweep na PDL sweep) me chop risk high hota hai — wait karo.',
    speakerWatchlistHinglish: [
      'PDL Sweep + Bullish Reaction -> Bullish Day Bias (OLHC).',
      'PDH Sweep + Bearish Reaction -> Bearish Day Bias (OHLC).',
    ],
    allowedTools: [
      'NONE',
      'HLINE',
      'IDM_MARK',
      'BOS_MARK',
      'CHOCH_MARK',
      'SWEEP_MARK',
      'OB_BOX',
      'FVG_BOX',
      'FIBO_50',
    ],
    missions: [
      {
        id: 'L09_M1',
        kind: 'SYNC_HTF_CHECK',
        title: 'D1 Par Aaj Ka Bias (OLHC/OHLC) Read Karo',
        requiredTf: ['D1', 'H4'],
        instructionHinglish:
          'D1 par switch karke check karo ki Day Open aur PDH/PDL ke hisaab se aaj Bullish (OLHC) hai ya Bearish (OHLC).',
        targetCount: 1,
      },
      {
        id: 'L09_M2',
        kind: 'MARK_FIBO',
        title: 'H1 Dealing Range Par 0.50 Eq Check Lagao',
        requiredTool: 'FIBO_50',
        requiredTf: ['H1', 'M15'],
        instructionHinglish:
          'H1 ya M15 par aakar Dealing Range ka Fibo 0.50 Eq mark karo.',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 10,
    code: 'L10',
    title: "L10: 3 B's, Killzones (NY), CBDR 3:30–8 & OTE (0.618–0.705–0.79)",
    shortLabel: 'L10 · Killzones & OTE',
    recommendedStartTf: 'H1',
    mtfSequence: ['D1', 'H1', 'M15', 'M5'],
    mtfChainLabel: 'D1 Bias -> H1/M15 Asia Range + CBDR -> M5 Killzone OTE',
    whyStartHereHinglish:
      'L10 me Time + Price merge hota hai: D1 bias ke baad H1/M15 par Asian Range (20:00–00:00 NY) aur 3:30–8:00 AM sweep dekho, phir London/NY Killzone me M5/M1 par OTE (0.618–0.705–0.79) + PoI par entry dhoondho.',
    whatIsUnlockedHinglish:
      'Killzones (London 2–5, NY 7–10, LC 10–12 NY), Asia High/Low aur OTE Sweet Spot band unlocked hain.',
    notYetUnlockedNoteHinglish:
      'Killzone ke bahar dead hours me trade karne par low probability hoti hai.',
    speakerWatchlistHinglish: [
      'London Killzone me Judas Swing aksar Asia High ya Low ko sweep karta hai.',
      'OTE 0.705 Sweet Spot jab Untapped OB/FVG se overlap kare to sniper entry milti hai.',
    ],
    allowedTools: [
      'NONE',
      'HLINE',
      'IDM_MARK',
      'BOS_MARK',
      'CHOCH_MARK',
      'SWEEP_MARK',
      'OB_BOX',
      'FVG_BOX',
      'FIBO_50',
    ],
    missions: [
      {
        id: 'L10_M1',
        kind: 'MARK_SWEEP',
        title: 'Asia High/Low ya Killzone Sweep Mark Karo',
        requiredTool: 'SWEEP_MARK',
        instructionHinglish:
          'Sweep Tool se Asia High/Low ya PDH/PDL liquidity sweep mark karo.',
        targetCount: 1,
      },
      {
        id: 'L10_M2',
        kind: 'MARK_FIBO',
        title: 'OTE Band (0.618–0.705–0.79) Mark Karo',
        requiredTool: 'FIBO_50',
        instructionHinglish:
          'Fibo Tool se 0.50 Eq ya OTE 0.705 sweet spot mark karo.',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 11,
    code: 'L11',
    title: 'L11: 3-Tier Fractal Matrix, ERL/IRL & Slow Inducement',
    shortLabel: 'L11 · 3-Tier Matrix',
    recommendedStartTf: 'D1',
    mtfSequence: ['D1', 'H1', 'M5'],
    mtfChainLabel: 'Tier-1 D1/H4 -> Tier-2 H1/M15 -> Tier-3 M5/M1',
    whyStartHereHinglish:
      'L11 me Speaker 3-Tier Matrix dete hain: Tier-1 (D1/H4) sirf Direction/PDH-PDL ke liye, Tier-2 (H1/M15) PoI & ERL/IRL ke liye, aur Tier-3 (M5/M1) CHoCH + Spike Entry ke liye — bina slow-inducement trap me fanse.',
    whatIsUnlockedHinglish:
      '3-Tier Matrix + Slow Inducement Detector + ITH/ITL Integrity Guard active hain.',
    notYetUnlockedNoteHinglish:
      'Slow compression channel bana kar price jab PoI ke paas aata hai to pehle fast sweep karta hai — usse pehle enter mat karo.',
    speakerWatchlistHinglish: [
      'ERL (External Range High/Low) sweep ke baad price IRL (FVG/OB) ki taraf bhagta hai, aur IRL tap ke baad ERL ki taraf.',
    ],
    allowedTools: [
      'NONE',
      'HLINE',
      'IDM_MARK',
      'BOS_MARK',
      'CHOCH_MARK',
      'SWEEP_MARK',
      'OB_BOX',
      'FVG_BOX',
      'FIBO_50',
    ],
    missions: [
      {
        id: 'L11_M1',
        kind: 'SYNC_HTF_CHECK',
        title: 'Tier-1 (D1/H4) -> Tier-2 (H1/M15) Sync Karo',
        requiredTf: ['D1', 'H4', 'H1', 'M15'],
        instructionHinglish:
          'Pehle Tier-1 (D1/H4) check karke Tier-2 (H1/M15) par same timestamp par utro.',
        targetCount: 1,
      },
      {
        id: 'L11_M2',
        kind: 'MARK_OB',
        title: 'IRL (OB/FVG) Zone Mark Karo & Tier-3 M5/M1 Dekho',
        requiredTool: 'OB_BOX',
        instructionHinglish:
          'Valid untapped IRL OB ya FVG mark karo aur M5/M1 par entry spike verify karo.',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 12,
    code: 'L12',
    title: 'L12: GUARDEER PRIME Tool 01 + Volume Traps & Position Box',
    shortLabel: 'L12 · Prime Tool & Box',
    recommendedStartTf: 'D1',
    mtfSequence: ['D1', 'H1', 'M15', 'M5'],
    mtfChainLabel: 'D1 Bias -> H1/M15 Structure + Prime Tool -> M5 Position Box',
    whyStartHereHinglish:
      'L12 me Speaker complete Institutional Filter dikhate hain: D1 Bias + H1/M15 PoI + Volume Delta Divergence / Trap (5A/5B) check karke ab aap chart par Long/Short Position Box tool place kar sakte ho.',
    whatIsUnlockedHinglish:
      'ALL TOOLS UNLOCKED (including Long & Short Position Box with Entry, SL & >= 1:3 TP)!',
    notYetUnlockedNoteHinglish:
      'Rule 5A/5B: Agar volume buyers/sellers ke against trap dikhaye (e.g. Bullish candle par negative volume trap), to fake breakout se bacho.',
    speakerWatchlistHinglish: [
      'Price + Volume Trap check (L12 Prime Tool 01) verify karke hi Long/Short Box lagao.',
      'SL hamesha PoI ke bahar aur TP kam se kam 1:3 RR par rakho.',
    ],
    allowedTools: [
      'NONE',
      'HLINE',
      'IDM_MARK',
      'BOS_MARK',
      'CHOCH_MARK',
      'SWEEP_MARK',
      'OB_BOX',
      'FVG_BOX',
      'FIBO_50',
      'LONG_POS',
      'SHORT_POS',
    ],
    missions: [
      {
        id: 'L12_M1',
        kind: 'MARK_OB',
        title: 'M15 / M5 Par Untapped PoI Verify Karo',
        requiredTool: 'OB_BOX',
        instructionHinglish:
          'Pehle M15 ya M5 par clean Untapped OB / FVG mark karo.',
        targetCount: 1,
      },
      {
        id: 'L12_M2',
        kind: 'PLACE_POSITION_BOX',
        title: 'Long / Short Position Box (>=1:3 RR) Place Karo',
        requiredTool: 'LONG_POS',
        instructionHinglish:
          'Long Position ya Short Position Box tool chuno aur Discount/Premium PoI par Entry, SL (outside PoI) aur TP (>=1:3 RR) lagao!',
        targetCount: 1,
      },
    ],
  },
  {
    stageNumber: 13,
    code: 'ULTIMATE',
    title: 'ULTIMATE: Complete Speaker Top-Down MTF Live Trading Lab',
    shortLabel: 'ULTIMATE · Position Box Lab',
    isUltimate: true,
    recommendedStartTf: 'D1',
    mtfSequence: ['D1', 'H4', 'H1', 'M15', 'M5', 'M1'],
    mtfChainLabel: 'D1 (Bias/OLHC) -> H1/M15 (IDM/BOS/PoI) -> M5/M1 (Sweep+CHoCH+Box)',
    whyStartHereHinglish:
      'Yahi Speaker ka Complete Live Workflow hai! Step 1: D1 par PDH/PDL + Day Open (OLHC/OHLC) dekho. Step 2: H1/M15 par IDM -> BOS -> Search Zone + Fibo 0.50 Eq mark karo. Step 3: M5/M1 par utar kar Killzone Sweep + CHoCH + Untapped PoI par Long/Short Position Box lagao aur candles Play karke TP/SL outcome test karo!',
    whatIsUnlockedHinglish:
      'Full Institutional Arsenal Unlocked: MTF Synced Replay + Cross-Tool Mistake Guard + Interactive Long/Short Position Box + Live Execution.',
    notYetUnlockedNoteHinglish:
      'Har step check hoga: Galat tool (BOS vs CHoCH), galat zone (Premium BUY / Discount SELL), tight SL (PoI ke andar), ya <1:3 RR par Coach turant rokega.',
    speakerWatchlistHinglish: [
      '1) D1 Bias & PDH/PDL verify karo.',
      '2) H1/M15 par IDM + BOS/CHoCH + PoI mark karo.',
      '3) M5/M1 par Sweep + CHoCH ke baad Long/Short Position Box (SL outside PoI, >=1:3 RR) daal kar Play dabao!',
    ],
    allowedTools: [
      'NONE',
      'HLINE',
      'IDM_MARK',
      'BOS_MARK',
      'CHOCH_MARK',
      'SWEEP_MARK',
      'OB_BOX',
      'FVG_BOX',
      'FIBO_50',
      'LONG_POS',
      'SHORT_POS',
    ],
    missions: [
      {
        id: 'ULT_M1',
        kind: 'SYNC_HTF_CHECK',
        title: 'D1 -> H1/M15 Top-Down Bias & Structure Sync',
        requiredTf: ['D1', 'H4', 'H1', 'M15'],
        instructionHinglish:
          'Pehle D1 ya H1 par Bias & Dealing Range dekho, phir H1/M15 par structure trace karo.',
        targetCount: 1,
      },
      {
        id: 'ULT_M2',
        kind: 'MARK_IDM',
        title: 'Structure Confirm: IDM / BOS / CHoCH Mark Karo',
        requiredTool: 'IDM_MARK',
        instructionHinglish:
          'Chart par active IDM, BOS ya CHoCH mark karke structure leg lock karo.',
        targetCount: 1,
      },
      {
        id: 'ULT_M3',
        kind: 'MARK_OB',
        title: 'Untapped Entry PoI (OB / FVG / Fibo) Mark Karo',
        requiredTool: 'OB_BOX',
        instructionHinglish:
          'Search Zone ke andar Untapped OB, FVG ya OTE 0.705 mark karo.',
        targetCount: 1,
      },
      {
        id: 'ULT_M4',
        kind: 'PLACE_POSITION_BOX',
        title: 'Final Long/Short Position Box Place & Simulate Karo',
        requiredTool: 'LONG_POS',
        requiredTf: ['M15', 'M5', 'M1'],
        instructionHinglish:
          'M15/M5/M1 par Long ya Short Position Box chart par click karke lagao (SL outside PoI, RR >= 1:3) aur candles aage badha kar TP hit test karo!',
        targetCount: 1,
      },
    ],
  },
];

export function getPracticeStageByNumber(stageNumber: number): PracticeStageSpec {
  const clamped = Math.max(1, Math.min(PRACTICE_SYLLABUS.length, stageNumber));
  return PRACTICE_SYLLABUS[clamped - 1];
}
