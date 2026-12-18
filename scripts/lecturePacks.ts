import type { DiagramId } from './pdfCharts';

export interface LectureDeepPack {
  code: string;
  subtitle: string;
  neuronLock: string;
  storyAnalogy: string;
  keyPillars: Array<{ heading: string; points: string[] }>;
  errataFixed: string[];
  retailTraps: string[];
  quickCheck30s: string[];
  diagrams: DiagramId[];
}

export const ERRATA_HIGHLIGHTS_TOP: Array<{ id: string; wrongOldPdf: string; fixedTruth: string }> = [
  {
    id: 'E01 (L02)',
    wrongOldPdf: 'Fractal example me "factory ki image" likha tha.',
    fixedTruth: 'Screenshot 03:30 proof: "Chaos & Fractals" page par Sierpinski Triangle dikhaya gaya tha (object inside object).',
  },
  {
    id: 'E60 (L02)',
    wrongOldPdf: 'PDF P16 par pullback time "40 days" likha tha aur sirf 2-3 TF limit.',
    fixedTruth: 'Screenshot 23:30 proof: NIFTYBANK 5m par exact 13d 22h 10m (~14 din, 757 bars, 1,289.05 pts) tha! Aur Puzzle Analogy = saare 17 TFs (45m, 75m samet) combine karo.',
  },
  {
    id: 'E02 / K1 (L03)',
    wrongOldPdf: 'Inside bar pullback (V5) me inner candle low tootna valid maan liya gaya tha.',
    fixedTruth: '100% Proof (1:08:15 V5 & 1:12:20 I4): Speaker Mother candle ko "inside bar" bolte hain. C4 ko strictly C2 MOTHER candle ka Low todna aur Mother High ke upar body close dena hoga. Sirf inner low = INVALID (I4)!',
  },
  {
    id: 'E61 / K2 (L03)',
    wrongOldPdf: 'PDF P24 par 6th pullback (V6) ko galat "downtrend mirror" guess kiya tha.',
    fixedTruth: 'Screenshot 1:06:48 & 1:08:15 proof: V6 UPTREND ka deep pullback hai — C4 C3 Low ke neeche close hota hai, C5 C4 Low sweep karke wapas C3 High ke upar body close deta hai!',
  },
  {
    id: 'E04 / E09 / E11 (L04)',
    wrongOldPdf: 'FVG boundaries aur middle OBs par confusion tha.',
    fixedTruth: 'Bullish FVG = C1 High ↔ C3 Low | Bearish FVG = C1 Low ↔ C3 High (C3 High < C1 Low). Multiple OBs me sirf Decisional (1st near IDM) aur Extreme (at CHoCH) rakho — middle OBs SKIP!',
  },
  {
    id: 'E20 / E63 (L05)',
    wrongOldPdf: 'PDL→PDH R:R "1:90" aur Post-CHoCH R:R "128 pts" likha tha.',
    fixedTruth: 'Verified charts: 19,774→19,877 par R:R 18.68 (~1:19) aur 30m OB→1m CHoCH trade par exact R:R 28.91 (44,365) tha. "IFSC" spoken word = IFC (Institutional Funding Candle).',
  },
  {
    id: 'E28–E34 (L07)',
    wrongOldPdf: 'Breaker directions aur Reclaim polarity ulta-pulta tha.',
    fixedTruth: 'Bearish Breaker = BSL→SSL, Bullish Breaker = SSL→BSL (E30). Mitigation = single-side fail (LH safe + MB+FVG Unicorn). Reclaim BUY = left swing-LOW OBs, SELL = left swing-HIGH OBs (E33).',
  },
  {
    id: 'E35–E40 (L08)',
    wrongOldPdf: '3-candle swing aur Fractal bridge confusing tha.',
    fixedTruth: 'Inside bar 3-candle swing me INVALID. BUY Bias me ITH tootna zaroori aur ITL & STL SAFE (SL STL ke neeche trail). Exact Bridge (E37): Uptrend HTF STL = LTF ITL | Downtrend HTF STH = LTF ITH.',
  },
  {
    id: 'E42 / E44 / E46 (L09)',
    wrongOldPdf: 'OLHC/OHLC me L aur H swap the; Dealing Range BSL→SSL aur EQ 0.5 mana tha.',
    fixedTruth: 'Bullish = OLHC (BUY ≤ Open), Bearish = OHLC (SELL ≥ Open) strictly D1/W1/MN1 par. BSL→SSL DR bhi Monthly Bullish me Bullish hota hai (E44). Gold 1D EQ (0.5 = 1,980.798) live tap karta hai (E46)!',
  },
  {
    id: 'E48 / E49 / E69 (L10)',
    wrongOldPdf: 'CBDR Bearish labels aur Killzone clock unclear the.',
    fixedTruth: 'Forex Killzones NY UTC-4 (12h scale): Asian 20-00, London 02-05, NY 07-12, LC 10-12. Bearish CBDR me Asian HIGH sweep hota hai (E48). OTE exact TV = 0.618 / 0.705 / 0.79 (E69).',
  },
  {
    id: 'E54 / E55 / E71 (L11–L12)',
    wrongOldPdf: 'Fib UI drag, bridge reference, aur GUARDEER PRIME Tool 01 panels missing the.',
    fixedTruth: 'Major Fib 0/0.5/1: >0.5 hamesha Premium, <0.5 Discount (E54). H1/H4 bridge = L08 rule (E55). L12 Tool 01 = Top (Price Pressure = Control) + Bottom (Candle-Direction Balance = Attack) + Live Price; Pattern 5A break par DO NOT BUY (E71)!',
  },
];

export const LECTURE_PACKS: LectureDeepPack[] = [
  {
    code: 'L01',
    subtitle: 'SMC Foundation, Retail Traps & Institutional Liquidity Origin (No Prior PDF Existed)',
    neuronLock: '“Agar aapko nahi pata liquidity kahan hai, to market me AAP khud liquidity ho — Big Players aapke SL par apna order bharte hain.”',
    storyAnalogy:
      'Socho ek sabzi mandi me aapko 1 kg aalu lena hai — aap turant kharid loge (Retail: 10–100 lots, ₹1L–1Cr). Par kisi bade Seth (Bank/FII/Hedge Fund) ko 10,000 Cr–1 Lakh Cr ka maal lena ho to kya ek baar me milega? Nahi! Unhe bheed chahiye jo ulta sauda kare. Isliye Seth market ko Sideways ghumata hai taaki retail dono side SL lagaye aur option premium gale — phir saara SL kha kar asli move aata hai!',
    keyPillars: [
      {
        heading: '1. Retail Indicators & Patterns Kyu Fail Hote Hain? (L01-I01, I02, I04)',
        points: [
          'Retail log Pin Bar, Hammer, Inside Bar, W/M, H&S, Trendline, S/R aur EMA 50/100, MACD, RSI 60/40 use karte hain — par Institutions/FIIs/DIIs/Banks in par kabhi trade nahi karte.',
          'Manipulation Ratio (03:20 vs 04:15): W jaise pattern jaan-boojh kar 10 me se ~3–4 baar kaam karte hain (1:1 tak jate hain) taaki retail ko bharosa rahe aur wo har baar SL supply kare.',
        ],
      },
      {
        heading: '2. W-Pattern Neckline Trap vs Asli Institutional Origin (L01-I03)',
        points: [
          'Retail trader W ki Neckline breakout/retest (46,015.15) par BUY karta hai aur chhota SL (45,940.80) lagata hai — market wapas neeche ~45,600 tak aa kar uska SL udata hai.',
          'Asli Institutional Buying W ke 2nd Bottom par bane Lower Grey Origin Zone (~45,620–45,650) se shuru hoti hai.',
        ],
      },
      {
        heading: '3. Liquidity = Market ka Petrol & Sideways Order Filling (L01-I05, I06, I07)',
        points: [
          'Har retail Buy/Sell market me Liquidity paida karta hai. Price seedha 90° nahi chalta — wo ek-ek step (45,000 → 45,100 → 45,150) par liquidity kha kar badhta hai.',
          'Golden Axiom (11:35): Agar aapko chart par liquidity kahan padi hai ye nahi dikh raha, to aap hi dusron ka shikar (liquidity) ho!',
        ],
      },
      {
        heading: '4. Course Chart Notation Preview (L01-I08)',
        points: [
          'Live NIFTYBANK 5m preview labels: HTF POI, OB, IDM, BOS, IMB (FVG), LQD SWEEP, POI aur black-dot swings. Isi se 1:14 se 1:18 tak ke R:R setups bante hain.',
        ],
      },
    ],
    errataFixed: [
      'E14: Audio claim "99% retail fail" general warning hai; verified SEBI reality India F&O me ~89–93% traders loss karte hain.',
      '06:15 Check: Sideways order-filling concept audio-verified hai (alag box draw nahi tha, L06-H04 me poora rule aata hai).',
    ],
    retailTraps: [
      'EMA 50/100 crossover ya RSI 60/40 dekh kar trade maarna (L01-I01).',
      'Sideways confusion range ke andar baar-baar BUY/SELL karke option premium aur SL gawana (M36).',
    ],
    quickCheck30s: [
      'Kya maine retail indicator/trendline hata kar pehle Liquidity aur SL zones dekhe?',
      'Kya market sideways order-filling confusion zone me hai? Agar haan → WAIT!',
    ],
    diagrams: ['L01_W_ORIGIN'],
  },
  {
    code: 'L02',
    subtitle: 'Fractal & Multi-Timeframe (MTF) Anatomy — Puzzle Rule & 14-Day Pullback Trap',
    neuronLock: '“Ek timeframe sirf ek puzzle ka tukda hai — LTF ka poora downtrend aksar HTF uptrend ka sirf ek chhota pullback hota hai.”',
    storyAnalogy:
      'Agar aap sirf naak ka photo zoom karke dekho to kya poora insaan pehchan loge? Nahi! TradingView ke 17 timeframes (1m se 1M tak, 45m aur 75m samet) ek bade Puzzle ke tukde hain. Ek 1H ki red candle ke andar 60 chhoti 1m candles naach rahi hoti hain — lekin wo saari 1m candles us 1H candle ke High aur Low ke andar hi kaid rehti hain!',
    keyPillars: [
      {
        heading: '1. W Origin Follow-Up & Sierpinski Fractal (L02-C02..C09)',
        points: [
          'W 2nd Bottom Origin (45,025.25–45,176.90) se tight SL ke sath entry lene par seedha neckline (47,100.75) tak full momentum milta hai.',
          'Fractal (03:30 Sierpinski Triangle): Object ke andar wahi object (Self-similarity). Dhan/TV ke saare 17 TFs (1m, 2m, 3m, 5m, 10m, 15m, 20m, 30m, 45m, 75m, 1H–4H, 1D/1W/1M) ek dusre ke andar jude hain.',
        ],
      },
      {
        heading: '2. Puzzle Rule: Saare TFs Combine Karo (L02-C10..C15)',
        points: [
          'Audio overrides PDF 2-3 TF cap (X5): Kisi ek TF par alag pattern (5m me H&S/M) dikh sakta hai jabki 1H me W ban raha ho. Poore puzzle ke saare zaroori TFs milao.',
          'Time Math: 1H candle = 60 x 1m candles; 3H = 180 x 1m candles. Har LTF move HTF candle ke upper-wick High se lower-wick Low ke beech hi rehta hai.',
        ],
      },
      {
        heading: '3. HTF Candle ke Andar Intra-Candle Entry (L02-C16..C20)',
        points: [
          'HTF W/Up move pakadne ke liye Lower Grey Origin (45,025–45,176) par 1m me jao, red LTF downtrend ke baad trend change (CHoCH) aur minor pullback par BUY karo.',
          '1H Red Candle SELL (40,932 → 39,825): LTF pehle thoda neeche gir kar upar Grey Supply (~40,643–40,687) tap karta hai (upper wick banti hai), wahan se candle Low tak SELL.',
        ],
      },
      {
        heading: '4. Sabse Bada Mental Image Trap: 14-Din ka Pullback (L02-C22..C27)',
        points: [
          'NIFTYBANK 5m live proof (23:30): HTF Downtrend ke andar ek LTF pullback poore 13d 22h 10m (~14 din / 2 weekly expiry, 757 candles, 1,289.05 pts) tak UP dikha! Retail ne dimag me "Market Bullish hai" image bana li — aur phir HTF downtrend resume hote hi crash ho gaya.',
        ],
      },
    ],
    errataFixed: [
      'E01: Fractal diagram "factory ki image" nahi, Sierpinski Triangle ("Chaos & Fractals") tha.',
      'E60 (CRITICAL): Purane PDF P16 me "40 days" typo tha! Screenshot 23:30 proof = 13d 22h 10m (~14 days, 757 bars, +1,289.05 pts). Saath hi 45m & 75m dropdown TFs verified hain (X9).',
    ],
    retailTraps: [
      'Sirf 1m ya 5m dekh kar trade karna aur HTF direction bhool jana (M02).',
      'Lambi LTF pullback rally (2 hafte ki) dekh kar HTF downtrend me blindly Bullish ho jana (M05).',
    ],
    quickCheck30s: [
      'Kya maine HTF (1D/4H/1H) aur LTF (15m/5m/1m) puzzle ke saare tukde jod liye?',
      'Kya ye LTF trend kahin HTF ka sirf ek pullback/wick trap to nahi?',
    ],
    diagrams: ['L02_FRACTAL_MTF'],
  },
  {
    code: 'L03',
    subtitle: 'Structure Mapping Masterclass: BOS, CHoCH, IDM & All 6 Valid / 3 Invalid Pullbacks',
    neuronLock: '“Bina Left IDM liye koi HH/LL nahi banta; bina Body Close ke koi BOS/CHoCH nahi hota; Mother Candle ke andar ke bars skip karo!”',
    storyAnalogy:
      'Ghar ki seedhiyan chadhne ke liye aap ek kadam peeche hote ho (IDM = fuel) tabhi agla uncha kadam (BOS) lagta hai. Agar bina peeche dekhe seedha upar bhaag rahe ho, to abhi ek bada High pakka nahi hua! Aur Mother Candle ek bade box jaisi hai — jab tak bahar ki candle us bade box (Mother) ka Low nahi todegi, andar ke chhote bars (Inside Bars) sirf shor hain.',
    keyPillars: [
      {
        heading: '1. BOS & CHoCH ke Pakke Niyam (L03-R01..R22)',
        points: [
          'BOS = Trend Continuation (Uptrend me pichla HH tode; Downtrend me pichla LL tode). CHoCH = Trend Change (sirf EK baar hota hai, uske baad naye trend ke breaks BOS hain).',
          'Double CHoCH: Agar CHoCH ke baad bina BOS banaye opposite level toot jaye to 2nd CHoCH mark karo.',
          'CHoCH Point Location: Hamesha naye HH/LL ke nearest LEFT wala HL/LH hota hai (Right side kabhi nahi!). Har BOS ke baad CHoCH point naye confirmed HL/LH par shift hota hai. (Immediate post-CHoCH before HL/LH = last LL/HH). Standard rule: IDM par CHoCH mat mark karo (L05-Q12 exception ke alawa).',
          'Body Close Law (R19–R22): BOS aur CHoCH dono ke liye level ke bahar strict BODY CLOSE zaroori hai. Sirf Wick break = Sweep! Wick sweep ke baad agli candle ko us WICK extreme ke bahar body close dena hoga (drawing level swing par hi rehta hai).',
        ],
      },
      {
        heading: '2. Internal vs External & IDM Law (L03-R23..R34)',
        points: [
          'External = Main HL ↔ HH swing. Beech ke saare internal swings sirf IDM banane ke kaam aate hain — unpar BOS/CHoCH mat mark karo.',
          'IDM = HH/LL ke nearest LEFT valid pullback (Right side kabhi nahi). IDM wick, tap, sweep ya body close — kisi se bhi liya ja sakta hai.',
          'Confirmation Chain: IDM lene ke baad hi HH/LL confirm hota hai. BOS hone ke baad hi HL/LH confirm hota hai. Agar bina IDM liye seedha rally/drop ho (No IDM) → WAIT for CHoCH ya naya valid IDM (E03).',
          'Agar nearest swing me sirf wick break tha (confirming body close nahi mila) to wo invalid IDM hai — peeche agle valid swing par jao.',
        ],
      },
      {
        heading: '3. Saare 6 VALID (V1–V6) aur 3 INVALID (I4–I6) Pullbacks (L03-R35..R40, R50, R51)',
        points: [
          'Uptrend Valid Rule: ≥1 candle pichli candle ka Low grab kare + uske baad koi candle swing High ke upar Body Close de (Downtrend me bilkul ulta mirror). Confirming close kuch candles baad bhi aa sakta hai.',
          'V1 (4-Bar): C3 grabs C2 Low → C4 closes above C2 High. | V2 (Outside/Engulfing): C3 breaks C2 High & Low → C4 closes > C3 High.',
          'V3 (Inside Bar): C3 inside Mother C2 → C4 breaks Mother Low → C5 closes > Mother High. | V4 (Single Bar): C4 sweeps C3 Low & closes > C3 High.',
          'V5 (E02/K1 CRITICAL): Mother C2 + Inside C3 → C4 wicks strictly BELOW C2 MOTHER Low AND closes ABOVE C2 Mother High. Sirf inner C3 Low todna (I4) ya sirf touch karna (I5) ya body close na hona (I6) = INVALID!',
          'V6 (E61/K2 CRITICAL): Uptrend deep pullback — C4 closes below C3 Low, phir C5 C4 Low ko aur neeche sweep karke palat kar C3 High ke upar body close deta hai!',
        ],
      },
      {
        heading: '4. Gaps & Mapping Kahan Se Shuru Karein? (L03-R41..R49)',
        points: [
          'Poore Price Gap ko 1 single candle gino. Gap-up body close above LH = valid CHoCH; Gap-down LL ke baad IDM gap ke upar wala swing hota hai.',
          'Start at Extreme: Zoomed HTF (30m ya zoomed 5m) ke extreme Top ya Bottom se mapping shuru karo — kabhi chart ke beech se nahi! (~2/10 cases me PDH/PDL exception L05 me milega).',
        ],
      },
    ],
    errataFixed: [
      'E02/K1: Speaker Mother candle ko "inside bar" aur inner bar ko "inside bar ke andar wali candle" bolte hain. C4 ko Mother Low todna hi padega — sirf inner low (I4) 100% INVALID hai!',
      'E61/K2: V6 koi downtrend mirror nahi, Uptrend ka deep sweep+reclaim pullback hai (1:08:15 proof).',
      'E03: PDF P37 ka key bina IDM wale confusion ke karan exclude kiya gaya — "Bina IDM, koi HH/LL ya BOS nahi" strict rule hai.',
    ],
    retailTraps: [
      'Wick sweep ko BOS samajh kar breakout par ghus jana (M09).',
      'Inner candle low tootne par hi false IDM mark kar dena (M13).',
      'Right side ke swing ko IDM/CHoCH manna ya chart ke beech se mapping shuru karna (M08, M12).',
    ],
    quickCheck30s: [
      'Kya breakout Body Close se hua hai ya sirf Wick se?',
      'Kya HH/LL mark karne se pehle Nearest LEFT valid IDM (Mother Low broken if inside bar) sweep ho chuka hai?',
    ],
    diagrams: ['L03_STRUCTURE', 'L03_PULLBACKS'],
  },
  {
    code: 'L04',
    subtitle: 'FVG (Imbalance), Order Block Shifting, Multiple OBs, Order Flow & Refined OB',
    neuronLock: '“Search Zone sirf IDM ↔ HL/LH ke beech hai! OB me FVG zaroori hai (colour nahi), aur multiple OBs me sirf Decisional + Extreme chuno.”',
    storyAnalogy:
      'Healthy Price Action (15 slow candles) matlab aaram se chalti local train — wahan Big Money nahi baitha. Unhealthy PA (2–4 tezi wali candles, 100–150 pts ki chhalang) matlab Express Train jo station chhod gayi! Us chhooti hui jagah ko FVG (Imbalance) kehte hain, aur jis aakhiri ulte rang ki candle se Express chhooti wahi Order Block (OB) hai.',
    keyPillars: [
      {
        heading: '1. Healthy vs Unhealthy PA & FVG Rules (L04-F01..F09)',
        points: [
          'Bullish FVG (E09): C1 High ↔ C3 Low ke beech khali gap (C2 skip karke). Bearish FVG (E04): C1 Low ↔ C3 High ke beech gap (C3 High < C1 Low).',
          'Agar C1 aur C3 ke wicks/bodies touch ya overlap karein → NO FVG! Inside bars me Mother + inner = 1 single C1 candle mano.',
          'Candle colour ya FVG ke size se strength decide nahi hoti (chhota aur bada dono valid). Akela standalone FVG trade nahi hota (OB attached zaroori, SIBI/BISI ICT naam hain).',
        ],
      },
      {
        heading: '2. Strict Search Zone & Order Block Rules (L04-F10..O16)',
        points: [
          'Search Zone: Uptrend me strictly IDM aur HL (CHoCH) ke beech; Downtrend me IDM aur LH ke beech. IDM aur HH/LL ke beech kabhi OB mat dhundo!',
          'OB = Uptrend me strong buying se pehle ki aakhiri selling candle (sabse gehra Low wali); Downtrend me strong selling se pehle ki aakhiri buying candle (sabse uncha High wali). OB KA COLOUR MAT DEKHO (E12)!',
          'Mandatory FVG + Iterative Shifting (O06/O16): Agar OB candle ke aage FVG nahi hai, to move ki direction me agle candle par shift karte raho (2–3 candle tak) jab tak FVG na mile (e.g., 44,494.15–44,521.25).',
          'Multiple OBs (E11): Sirf 2 OBs mark karo — 1st OB near IDM (Decisional/Demand) aur Extreme OB near CHoCH. Beech ke saare middle OBs SKIP karo!',
          'Valid Tap: OB ka FVG, OB edge, ya OB ka 50% level.',
        ],
      },
      {
        heading: '3. Order Flow (OF) & Refined OB (L04-W01..T01)',
        points: [
          'Order Flow: Poori pichli opposite pullback leg (e.g., cyan box 44,375–44,465). Rule: HH/LL ke sabse paas wala pehla pullback IDM hota hai, ENTRY OF NAHI (E05/E06)!',
          'Sirf UNTAPPED OF kaam karta hai (pehle se touch/tapped OF dead hai). Multiple untapped OFs me bhi sirf 1st after IDM ya Extreme rakho.',
          'Refined OB (E62): HTF (30m/1H) OB (e.g., 135 pts) ko LTF (5m) par refine karke chhota SL (30 pts) pao! Refinement: agar pichle move ne Wick sweep kiya to wick zone mark karo; agar Body break kiya to candle ki 50% body open/zone mark karo.',
        ],
      },
    ],
    errataFixed: [
      'E04 & E09: Bearish FVG C1 Low ↔ C3 High aur Bullish FVG C1 High ↔ C3 Low live verified (44,453.55–44,492.45).',
      'E05 & E06: IDM pullback ko kabhi Entry Order Flow mat mano (51:15 live proof).',
      'E10, E11, E12: OB colour irrelevant hai (deepest wick matters), aur middle OBs skip karne hain.',
      'E62: Refined OB example date verified = 09–10 Aug 2023 (135 pts → 30 pts SL).',
    ],
    retailTraps: [
      'Red candle ko hi blindly Bullish OB manna jabki green candle ka Low aur neeche tha (M17).',
      'FVG ke bina OB mark karna (shift na karna) ya Middle OBs par limit laga dena (M18, M19).',
    ],
    quickCheck30s: [
      'Kya mera OB strictly IDM aur HL/LH ke beech hai aur uske aage clear FVG hai?',
      'Kya maine tapped OF aur middle OBs ko filter out kar diya?',
    ],
    diagrams: ['L04_FVG_OB_OF'],
  },
  {
    code: 'L05',
    subtitle: 'Liquidity Mastery, 4 PDH/PDL Cases, Post-CHoCH 1st Historical OB & IFC Sweeps',
    neuronLock: '“Bina Liquidity liye OB/FVG adhoora hai! PDH/PDL sweep ke baad 1st Left Swing ko CHoCH mano; aur CHoCH ke baad seedha koodne ke bajay Prior-Left 1st OB tak counter-move pakdo.”',
    storyAnalogy:
      'Car me sirf engine (OB/FVG) hone se gadi nahi chalti — usme Petrol (Liquidity / PDH / PDL / IDM Sweep) chahiye! Aur jab market kisi bade CHoCH level ko todta hai, to retail turant bhed-chaal me entry maar leta hai — jabki Big Players pehle piche left side ke 1st Historical OB se fuel lene upar/neeche counter-move maarte hain, phir 1:29 R:R ka asli blast hota hai!',
    keyPillars: [
      {
        heading: '1. Liquidity Basics & 4 Daily Trend + PDH/PDL Cases (L05-Q01..Q13)',
        points: [
          'Case 1 (UP + PDL Grab): Daily trend UP + price PDL sweep kare → Target full PDH! (Live proof 19,774.25 → 19,877 = R:R 18.68 / ~1:19, E63).',
          'Case 2 (UP + PDH Grab): Daily UP + price PDH sweep kare → SIRF nearest untapped LTF PoI tak neeche counter-target, phir UP continue!',
          'Case 3 (DOWN + PDH Grab): Daily DOWN + PDH sweep → Target full PDL.',
          'Case 4 (DOWN + PDL Grab): Daily DOWN + PDL sweep → SIRF nearest untapped LTF PoI tak upar counter-move, phir DOWN.',
          'Special Rule (Q12/Q13/Q39): PDH/PDL grab hone ke baad LTF (5m/1m) par jao aur FIRST LEFT SWING ko CHoCH maan kar LTF OB+FVG entry plan karo (sirf entry planning ke liye, main L03 structure rule nahi badalta).',
        ],
      },
      {
        heading: '2. Post-CHoCH Counter-Move & Prior-Left 1st Historical OB (L05-Q20..Q23, Q45)',
        points: [
          'BOS par direct kabhi BUY/SELL mat karo — PoI return ka wait karo (Q19).',
          'CHoCH hote hi andhadhund entry mat lo! Price aksar peeche (left side) pade 1st Historical Untapped OB (e.g., 30m OB 44,265–44,415) ko tap karne counter-move maarta hai. Wahan 1m CHoCH (44,365) par R:R 28.91 tak ka asli setup milta hai (E20)!',
          'Counter-trend trade me chhota target (1:4–1:6) aur with-trend me bada target rakho.',
        ],
      },
      {
        heading: '3. IFC (Institutional Funding Candle, spoken "IFSC") & Retail Traps (L05-Q24..Q48)',
        points: [
          'IFC = wo badi candle jo major High/Low (BOS ya CHoCH point) ka liquidity sweep kare aur body andar close kare (E13).',
          'BOS Sweep (IFC) → Price counter-move le kar nearest untapped PoI tak aata hai. CHoCH Sweep (IFC) → Trend flip FAIL, purana trend hi continue ho kar BOS target maarta hai!',
          'Trendlines/Wedges/S&R (~2/10 success, Q43) sirf raaste ke retail traps hain jo aapke PoI ke aage liquidity ikattha karte hain. Sharp giravat ke baad turant V-reversal expect mat karo.',
        ],
      },
    ],
    errataFixed: [
      'E13: Audio me "IFSC" sunai dene wala shabd asliyat me IFC (Institutional Funding Candle) hai.',
      'E20: Post-CHoCH 30m OB → 1m CHoCH trade par exact R:R 28.91 (44,365) tha, "128 pts" nahi.',
      'E63: PDL→PDH trade (19,774→19,877) ka exact R:R 18.68 (~1:19) tha, "1:90" PDF typo tha.',
    ],
    retailTraps: [
      'Liquidity sweep ke bina sirf random OB/FVG par limit order lagana (M21).',
      'BOS breakout par BUY/SELL karna ya CHoCH ke turant baad counter-move ka wait na karna (M22, M23).',
    ],
    quickCheck30s: [
      'Kya trade se pehle IDM, PDH/PDL, ya BOS/CHoCH par clean Liquidity Sweep hua hai?',
      'Kya mera target Pro-Trend (PDH/PDL) ya Counter-Trend (Nearest PoI) rule se match hai?',
    ],
    diagrams: ['L05_PDH_PDL_IFC'],
  },
  {
    code: 'L06',
    subtitle: '5 PoIs Hierarchy, HTF/LTF Priority Law, Haathi Displacement & Volume Imbalance',
    neuronLock: '“HTF BOSS hai! Middle OBs ko HAMESHA X se kato; HTF PoI tap par pehli FVG-less Fake Trap Leg chhodo aur Haathi Displacement + MSS + VI ke baad entry lo.”',
    storyAnalogy:
      'Agar jungle me Haathi (Institutional Displacement) niklega to ped todega aur zameen par gaddhe (FVG + Volume Imbalance) chhodega! Agar HTF PoI se chhoti-chhoti slow candles bina kisi FVG ke nikal rahi hain, to wo sirf Nakli Chaal (Fake Trap Leg) hai retail ko fasane ke liye. Asli trade sirf Haathi ke nikalne aur LTF MSS ke baad hi milta hai!',
    keyPillars: [
      {
        heading: '1. Saare 5 High-Probability PoIs (L06-P01..P08)',
        points: [
          'PoI #1 (IDM Sweep): Agar neeche abhi bhi untapped OB/FVG bache hain to 50% risky (LTF CHoCH must); agar neeche ZERO OB/FVG/OF hai to 95–100% high-prob! HTF IDM sweep ke dauran LTF sideways chop me mat phanso.',
          'PoI #2 (First OB after IDM): Decisional OB. Live Proof (E24): 1m par direct 2nd-candle rejection entry bhi valid hai! HTF par ho to LTF CHoCH/MSS + FVG lo.',
          'MIDDLE OBs FORBIDDEN: PoI #2 tootne par beech ke saare OBs par bada "X" lagao — seedha PoI #3 Extreme OB (CHoCH ke paas, ≥90% win rate) ka wait karo!',
          'PoI #4 (BOS Sweep): Bearish BOS Sweep me price NEECCHE targeted levels maarta hai (E26); Double BOS Sweep me target badh kar Equal Highs/Lows ho jata hai (G23).',
          'PoI #5 (CHoCH Sweep): ~90% win rate in original trend direction (E27).',
        ],
      },
      {
        heading: '2. HTF Priority Law & Options Decay Solution (L06-H01..H05)',
        points: [
          'HTF > LTF hamesha! LTF (1m) par HTF PoI ke khilaf trade mat karo. Agar Daily (D1) PoI hai to kam se kam 5m LTF use karo (1m noise skip, E27).',
          'LTF par 1m bodies HTF PoI ke bahar close ho jayein par HTF candle sirf wick dikhaye → HTF PoI abhi ZINDA hai!',
          'Indian Options Premium Decay (H04/E23): Multi-day sideways market me option buyers theta decay se marte hain. Solution: Daily Bias pakdo par 30m/LTF intraday par trade karo.',
        ],
      },
      {
        heading: '3. Haathi Displacement, Internal/External & Volume Imbalance (L06-E01..V02)',
        points: [
          'Fake Trap Leg vs True Displacement (E02): Pehli slow/no-FVG leg par mat ghuso! Wait for Haathi Displacement (bada FVG + MSS/CHoCH), aur SL Last Displacement Point (LDP) par rakho. D1/4H par Double Displacement + Daily VI check karo.',
          'Internal (IDM → HTF PoI, only after IDM body-close!) vs External (HTF PoI → HTF BOS).',
          'Volume Imbalance (VI, V01): Do lagatar candles ki BODIES ke beech khali gap jahan sirf WICKS overlap karein (e.g., 47,590.95–47,595.90) — ye FVG jaisa hi valid zone hai! Pure price gap = Liquidity Void (V02).',
        ],
      },
    ],
    errataFixed: [
      'E23: Options decay se bachne ke liye speaker Daily Bias + 30m/LTF intraday trade karte hain.',
      'E24: 1m First OB par direct 2nd-candle rejection entry 100% valid verified.',
      'E26: Bearish BOS Sweep targets DOWNWARD (upward likhna galat tha); Double BOS Sweep targets Equal Highs/Lows.',
      'E27: Daily (D1) PoI ke liye minimum 5m LTF use karo.',
    ],
    retailTraps: [
      'Middle OBs par entry lagana ya Fake No-FVG Trap Leg me jaldi kood jana (M27, M31).',
      '1m body close dekh kar HTF PoI ko dead maan lena jabki HTF sirf wick banaya ho (M30).',
    ],
    quickCheck30s: [
      'Kya maine saare Middle OBs skip karke sirf 5 Valid PoIs me se chuna hai?',
      'Kya HTF PoI tap par asli Haathi Displacement (FVG/VI + MSS) dikh chuka hai?',
    ],
    diagrams: ['L06_FIVE_POI'],
  },
  {
    code: 'L07',
    subtitle: 'Advanced SMC/ICT Blocks: Fib 0/0.5/1, Adv OB, Mitigation, Breaker, Rejection & Reclaim',
    neuronLock: '“Breaker = BOTH BSL+SSL sweep (Bearish BSL→SSL, Bullish SSL→BSL); Mitigation = 1 side fail (LH safe) + Unicorn MB+FVG; Reclaim BUY = Left Swing-LOW OBs!”',
    storyAnalogy:
      'Har baar FVG mile zaroori nahi! Jab FVG na ho to Big Money ke paas 5 khaas hathiyar hote hain: (1) Advanced OB (50% Mean Threshold gate), (2) Mitigation Block (ek side se haar kar wapas aana + FVG Unicorn), (3) Breaker Block (dono side BSL+SSL udata hai!), (4) Rejection Block (lambe wicks ka 50% MT), aur (5) Reclaim OB (purani left-side support/resistance OB ki yaad!).',
    keyPillars: [
      {
        heading: '1. Fibo 0 / 0.5 / 1 & Advanced OB (No-FVG) Rules (L07-P01..A06)',
        points: [
          'Sirf 3 Fib levels: 0, 0.5 (Equilibrium), 1! Bullish Bias me Discount (<0.5) = BUY; Bearish Bias me Premium (>0.5) = SELL. Bias ke bina blindly 0.5 mat khelo.',
          'Advanced OB (No FVG): Lagatar same-colour candles ka poora group ek OB hai (high to low). Agar beech me koi opposite bar bahar nikle to group SPLIT karo; agar wo Inside Bar hai to group EK hi rahega.',
          '50% Mean Threshold (MT): OB ka bilkul beech (50%) Gatekeeper hai — agar candle ki BODY 50% MT ke paar close ho jaye to OB INVALID!',
          'Partial Wick + FVG Overlap (E28): Agar SELL OB ka bottom wick (ya BUY OB ka top wick) unfilled FVG ko overlap kare to entry FVG+Wick se mil sakti hai (lekin agar price poora paar kar jaye to wapas 50% MT use karo).',
        ],
      },
      {
        heading: '2. Mitigation Block (MB) & Breaker Block (BB) (L07-M01..B04)',
        points: [
          'Mitigation Block (E29): Sirf EK side sweep/fail hota hai! Bearish MB: Higher High ke baad Lower High (SAFE — high nahi toota) + body close OB ke NEECHE. MANDATORY CONFLUENCE (M04/E34): Unicorn (MB + FVG overlap) zaroori hai + HTF liquidity!',
          'Breaker Block (E30): DONO sides (BSL aur SSL) sweep hote hain! Bearish Breaker (-BB) = pehle BSL sweep, phir strong body close neeche SSL todta hai (BSL → SSL). Bullish Breaker (+BB) = pehle SSL sweep, phir upar BSL todta hai (SSL → BSL). HTF PoI/liquidity catalyst zaroori!',
        ],
      },
      {
        heading: '3. Rejection Block (RB) & Reclaim OB (MMBM / MMSM) (L07-R01..C04)',
        points: [
          'Rejection Block (E33): LTF (1–3m) me ≥2 wicks, HTF (15m+) me ≥1 lamba wick. STRICT RULE: Candle BODY wick ke 50% MT ke paar close NAHI honi chahiye! (Counter-trend RB me target chhota IDM/first PoI; with-trend me bada target; Indian NSE = 6h 15m).',
          'Reclaim OB (E33 CRITICAL): BUY Model (MMBM) me LEFT SIDE ke swing-LOW OBs se BUY karo; SELL Model (MMSM) me LEFT SIDE ke swing-HIGH OBs se SELL karo! Reclaim OB #2+ se pehle prior swing ke paar body close zaroori. Agar >50% wick ho to RB 50% MT me badal do.',
        ],
      },
    ],
    errataFixed: [
      'E28 & E34: OB wick + unfilled FVG overlap & Unicorn (MB+FVG) exact polarity verified.',
      'E29: Bearish Mitigation me Lower High SAFE rehta hai aur body OB ke neeche close hoti hai.',
      'E30/E31/E32: Bearish Breaker = BSL→SSL, Bullish Breaker = SSL→BSL (donon BSL aur SSL sweep).',
      'E33: BUY Reclaim (MMBM) = LEFT swing-LOW OBs; SELL Reclaim (MMSM) = LEFT swing-HIGH OBs!',
    ],
    retailTraps: [
      'Mitigation (1 side) aur Breaker (both BSL+SSL) ko mix kar dena ya bina Unicorn FVG ke MB trade karna (M41, M42).',
      'Reclaim OB me left-side Low vs High polarity ulti kar dena (M45) ya 50% MT ke paar body close hone par bhi trade lena (M40, M43).',
    ],
    quickCheck30s: [
      'Kya Advance OB / RB me candle body 50% MT ke andar safe close hui hai?',
      'Kya Breaker me dono BSL+SSL sweep hain aur Mitigation me Unicorn FVG overlap hai?',
    ],
    diagrams: ['L07_ADV_BLOCKS'],
  },
  {
    code: 'L08',
    subtitle: '3-Candle Swing, PD Array Stacking, BPR, STH/STL, ITH/ITL & Core Fractal Bridge',
    neuronLock: '“BUY Bias = ITH tootna zaroori aur ITL & STL SAFE (SL STL ke neeche)! Exact Fractal Bridge: Uptrend HTF STL = LTF ITL | Downtrend HTF STH = LTF ITH.”',
    storyAnalogy:
      'Koi ek patli lakdi ka takhta (Single PD Array) aasani se toot sakta hai — par jab 2–3 takhte ek saath jod do (OB + FVG + VI = PD Array Stacking), to us par hathoda bhi be-asar hota hai! Isi tarah LTF par akele ITH/ITL map karna "Dark Reality Trap" hai jab tak use HTF STL/STH ke Bridge se na jodo.',
    keyPillars: [
      {
        heading: '1. 3-Candle Swing, Protection Law & PD Array Stacking (L08-S01..B04)',
        points: [
          '3-Candle Swing (E35): Beech wali candle (Mid) ka High/Low left aur right dono candles se bahar hona chahiye. Inside bars STRICTLY EXCLUDED (S02)!',
          'Bias-to-Bias Protection (S04/E40): Sirf sweep hone se swing "strong/protected" nahi hota — jab tak opposite side purane swing ke paar BODY CLOSE na de, swing protected nahi hai!',
          'PD Array Stacking (Plank Analogy): Double/Triple stack (OB + FVG + Volume Imbalance) = sabse mazboot PoI!',
          'Body-to-Body (Vol-to-Vol) OB 50% MT, Gap Imbalance 50% MT, aur BPR (Balanced Price Range): Left drop FVG + Right rally FVG ka sirf CLEAN UNMITIGATED overlap hissa BPR hai (wick-mitigated hissa kaat do!).',
        ],
      },
      {
        heading: '2. ITH / ITL vs STH / STL & Trailing SL Law (L08-I01..T03)',
        points: [
          'ITH/ITL = 3 nested 3-candle swings ka bada group (beech wala sabse uncha/neecha). STH/STL = unke beech ke chhote minor swings.',
          'BUY Bias Law (E36): ITH ko TOOTNA hi hoga, jabki ITL aur STL SAFE rehte hain → apna SL confirmed STL ke neeche trail karo! (SELL Bias me bilkul ulta: ITL tootega, ITH & STH SAFE, SL STH ke upar!).',
          'Sequential Alternation: Ek ITL confirm hone ke baad agla major swing ITH banega. Zero-PD-Array Fallback (T03): Agar leg me ek bhi PD Array na ho to ITL/ITH/CHoCH wick sweep ka wait karo.',
        ],
      },
      {
        heading: '3. Core Fractal Bridge — "Exact Rule" & Mistake Journal (L08-F01..F04, S06)',
        points: [
          'Dark Reality Warning (M02): Sirf 1m/5m par ITH/ITL khelna suicide hai!',
          'EXACT FRACTAL BRIDGE (E37/E38/E39): Uptrend me HTF ka STL hi LTF ka SAFE ITL hota hai (15m STL = 1m ITL)! Downtrend me HTF ka STH hi LTF ka SAFE ITH hota hai (1H STH = 15m ITH)!',
          '40–50 random trades/month aur 1960s indicators chhodo — roz Mistake Journal likho aur mahine me sirf 3–4 high-logic HTF setups lo.',
        ],
      },
    ],
    errataFixed: [
      'E35 & S02: 3-Candle Swing me inside bars strictly excluded hain.',
      'E36: BUY = ITH must break, ITL/STL safe | SELL = ITL must break, ITH/STH safe.',
      'E37/E38/E39: Uptrend HTF STL = LTF ITL (15m STL = 1m ITL); Downtrend HTF STH = LTF ITH (1H STH = 15m ITH).',
      'E40: Body close creates protection, sirf wick sweep nahi.',
    ],
    retailTraps: [
      'Inside bar ko 3-candle swing maan lena ya bina HTF bridge ke 1m ITH/ITL par blindly koodna (M46, M47).',
      'Target ITH/ITL complete hone ke baad bhi counter-side STH/STL ko safe samajh kar baithe rehna (M50).',
    ],
    quickCheck30s: [
      'Kya mera 3-candle swing inside-bar free hai aur opposing body-close se protected hai?',
      'Kya LTF ITL/ITH ko HTF STL/STH Bridge support kar raha hai?',
    ],
    diagrams: ['L08_SWING_ITH_BRIDGE'],
  },
  {
    code: 'L09',
    subtitle: 'Bias Masterclass: Time & Price (OLHC / OHLC), Daily Bias & Dealing Range EQ 0.5',
    neuronLock: '“MN1 → W1 → D1 → LTF! Bullish = OLHC (BUY ≤ Open), Bearish = OHLC (SELL ≥ Open); Body Close > PDH/PDL = CONTINUATION (Reversal nahi!).”',
    storyAnalogy:
      'Har Daily candle ki apni kahani hoti hai: Bullish din me Price pehle thoda neeche (Open se niche Lower Wick) jhootha gir kar retail ko darata hai, phir seedha upar blast karta hai (O-L-H-C). Bearish me pehle upar jhootha uthta hai (O-H-L-C)! Isliye Bullish din me hamesha Open ke neeche saste me BUY aur Bearish din me Open ke upar mehnge me SELL karo!',
    keyPillars: [
      {
        heading: '1. Top-Down Hierarchy & OLHC / OHLC Law (L09-T01..T07)',
        points: [
          'Strict Sequence: MN1 (Monthly) → W1 (Weekly) → D1 (Daily) → Dealing Range → 15m/5m/1m. Kabhi bottom-up mat dekho!',
          'OLHC / OHLC (E42): Bullish Candle = Open → Low → High → Close (BUY hamesha ≤ Open!). Bearish Candle = Open → High → Low → Close (SELL hamesha ≥ Open!). Strictly D1, W1, MN1 par apply hota hai, LTF par nahi.',
          'Direct-Expansion Exception (T05): Agar pichla bar pehle hi HTF PoI/liquidity tap kar chuka hai, to agle din fake opposite wick ka wait mat karo — market seedha open hote hi expand karega!',
          'Deepest Untapped PoI Rule: Agar upari LTF PoI par rejection na mile to Monthly + last 15m PD Array tak wait karo.',
        ],
      },
      {
        heading: '2. Daily Bias Rules (L09-D01..D07)',
        points: [
          'PDL Wick Grab + Bullish Close → Day 3 UP bias (PDH grab + Bearish close → Day 3 DOWN mirror).',
          'Body-Close Beyond PDH/PDL = CONTINUATION, NOT REVERSAL! (Jabki sirf wick sweep reversal dikhata hai).',
          'Gap vs Flat-Open: Agar OB maujood hai to flat open tap first; OB nahi hai to gap move. Counter-HTF Daily bias kamzor hota hai (~25–30 pts se target miss karta hai, E46/E47). Daily flip hote hi andha BTST mat lo — FVG/VB retest ka wait karo.',
        ],
      },
      {
        heading: '3. Dealing Range (2–4 Weeks) & Live EQ 0.5 Tap (L09-R01..R07)',
        points: [
          'Dealing Range (DR): Dono sides ka liquidity hunt (SSL+BSL ya BSL+SSL). CRITICAL FIX (E44): BSL → SSL sequence bhi BULLISH DR ho sakti hai agar Monthly/HTF Bullish hai!',
          'Live Gold XAUUSD 1D Proof (E46): Market Dealing Range ke bilkul beech EQ (0.5 = 1,980.798) par tap karke bhi bhaag sakta hai — "Web extra avoid EQ" dogma ko chhodo!',
          'Monthly Backing (E45): Agar Monthly target abhi pending hai to DR super strong hai; target poora hone ke baad market slow / macro risk me aa jata hai. Nirpaksh (unbiased) dimag se dekho!',
        ],
      },
    ],
    errataFixed: [
      'E42 (CRITICAL): Old docs me Bullish/Bearish ke L aur H swapped the! Bullish = O-L-H-C (BUY ≤ Open), Bearish = O-H-L-C (SELL ≥ Open).',
      'E44: BSL → SSL Dealing Range bhi Bullish hai agar HTF/Monthly Bullish ho.',
      'E45: Monthly backing target complete hone ke baad DR slow ho jata hai.',
      'E46/E47: XAUUSD 1D par EQ 0.5 (1,980.798) tap live verified! Counter-bias ~25–30 pts miss karta hai.',
    ],
    retailTraps: [
      'Bullish din me Open ke bahut upar chase karke BUY karna ya Daily Body-Close > PDH par sell marna (M54, M56).',
      '1m/5m se analysis start karna aur D1/W1 bias ignore karna (M53).',
    ],
    quickCheck30s: [
      'Kya mera MN1 → W1 → D1 Bias clear hai aur meri entry OLHC/OHLC Open ke sahi side par hai?',
      'Kya Dealing Range ki Monthly backing abhi pending hai?',
    ],
    diagrams: ['L09_BIAS_OLHC_DR'],
  },
  {
    code: 'L10',
    subtitle: 'Narrative, 3 B’s, Forex Killzones (NY UTC-4), 3:30–8 Model, CBDR, OTE & Judas Swing',
    neuronLock: '“Sahi price bhi galat TIME par bekaar hai! Sirf NY UTC-4 Killzones me khelo; Bearish CBDR me Asian HIGH sweep zaroori hai; aur 2–4 Judas Swings se bachne ke liye 1H Body-to-Body OTE use karo.”',
    storyAnalogy:
      'Ek dukan raat ke 3 baje khol kar baith jaoge to grahak aayenge? Nahi! Forex/Gold me grahak (Big Volume) sirf Killzones me aate hain. Subah Asian Range (dibba) banti hai, phir London/NY session khulte hi 2–4 jhoote Judas Swings retail ko ulte taraf fasa kar asali OTE (0.618–0.79) se udaan bharte hain!',
    keyPillars: [
      {
        heading: '1. Capital Discipline, 2-Part Narrative & 3 B’s (L10-N01..B06)',
        points: [
          '14–20 Trade Capital Space (E53): Poore account ko sirf 4 trades me mat jhonko — kam se kam 14–20 trades ka risk space rakho! Hope/Fear/Greed se bacho.',
          'Breakaway Gap (E52): Partial fill hue FVG ka untapped aadha hissa! Gold ke bade candle me price last PoI tak retrace aata hai (LTF 15m first PoI se launch, HTF last PoI tak jata hai).',
          '3 B’s (B1 → B2 → B3) + AMD/OLHC. Doji chop me WAIT karo. ATH (All-Time High) reversal tabhi mano jab confirmed 3-Candle Swing ya Indecisive Candle bane (E52 — sirf "decisive" nahi!).',
        ],
      },
      {
        heading: '2. Forex Killzones (NY UTC-4, 12h Scale) & 3:30–8 Pre-Asian Model (L10-K01..K06)',
        points: [
          'Exact NY UTC-4 Timings (E49): Asian 20:00–00:00 (5:30 AM IST), London 02:00–05:00, NY 07:00–12:00, London Close 10:00–12:00. Tool: FX Market Sessions (Toki), History 100, Hamburger, BG off, Dots on. Off-session bilkul WAIT! USD red-folder news (6:00/7:30/8:00 PM IST) Gold ke inverse chalti hai.',
          '3:30–8 Pre-Asian Model: PoI strictly 3:30–8:00 PM NY ke andar mark karo (15m→5m→1m). Asian (8:00 PM+) me tap hone par MANDATORY 1m displacement/MSS chahiye! Agar PoI 3:30–8 ke bahar ho to skip ya no-PoI swing H/L sweep fallback lo.',
        ],
      },
      {
        heading: '3. CBDR, OTE (0.618/0.705/0.79) & Judas Swing (L10-C01..C06)',
        points: [
          'CBDR (2:00–8:00 PM NY): STD-1..4 sirf EK bias direction me draw karo (zyada hit STD-1/2 par). Bearish CBDR (E48): Asian HIGH sweep hona chahiye aur Day High hold kare jab tak Asian Low na toote (agar Asian Low pehle toote to ABANDON!). HTF PoI + displacement zaroori.',
          'OTE Exact TV Ratios (E51/E69): 0.618, 0.705, 0.79 (audio rounded 0.62/0.70/0.79) + 0.5, 0, 1, -0.27, -0.62, -1. Clean single leg ya body-to-body session range (no wicks) par lagao. Agar 0.5 ke paas/neeche clean OB+FVG ho to OTE ka wait mat karo (C05)!',
          'Judas Swing: NY open me 2–4 fake swings aate hain — bachne ke liye 1H Body-to-Body OTE use karo (C06).',
        ],
      },
    ],
    errataFixed: [
      'E48 (CRITICAL): Bearish CBDR diagram Fig 10 me Asian High/Low labels ulte the — Bearish me Asian HIGH sweep hota hai!',
      'E49: Killzones strictly NY UTC-4 (12h scale): Asian 20-00, London 02-05, NY 07-12, LC 10-12.',
      'E51 & E69: Exact TradingView OTE = 0.618, 0.705, 0.79 (speaker ne rounded 0.62/0.70/0.79 bola).',
      'E52 & E53: ATH me Indecisive/3-candle swing chahiye; 14–20 trades ka capital space mandatory.',
    ],
    retailTraps: [
      'Killzone ke bahar dead hours me trade maarna ya bina 1m MSS ke 3:30-8 PoI me koodna (M63).',
      'CBDR dono side lagana (gambling) ya 2–4 NY Judas swings me SL dena (M64, M66).',
    ],
    quickCheck30s: [
      'Kya abhi active NY UTC-4 Killzone chal rahi hai aur USD red-folder news check ki?',
      'Kya maine Judas swing se bachne ke liye Body-to-Body OTE aur displacement verify kiya?',
    ],
    diagrams: ['L10_KZ_CBDR_OTE'],
  },
  {
    code: 'L11',
    subtitle: 'Advanced Fractal Nature, Spike Catching Algo, H1→15m Bridge & IRL-Before-ERL',
    neuronLock: '“W1/D1 BOSS hai! H4/H1 Pullback par Algo Reset karo; 15m ITH/ITL tabhi asli hai jab H1 STH/STL backing ho; aur IRL sweep hone ke baad hi ERL attack hota hai.”',
    storyAnalogy:
      'Ek 3-Manzil Building (3-Tier Matrix) samjho: Chhat (W1/D1) decide karti hai jana kahan hai (Destination); Beech ki manzil (H4/H1) Traffic Police hai jo Pullback/Continuation gate reset karti hai; aur Ground Floor (M15/M5/M1) sirf inhi ke andar execution karta hai! Aur yaad rakhna: ghar ke andar ka kachra (IRL) saaf hue bina bahar ki boundary (ERL) nahi tootegi!',
    keyPillars: [
      {
        heading: '1. 4-Pillar Apartment Law, 3-Tier Matrix & Pullback Gate (L11-F01..F06)',
        points: [
          'Kisi ek 10-min strategy (Silver Bullet, AMD) ke peeche mat bhago — 4 Pillars + Scale alignment zaroori.',
          'Scale-Mismatch & Post-Completion Trap: Jab 15m/1H target poora ho jaye par parent W1/D1 pending ho to fasna mat — HTF BOSS hai!',
          '3-Tier Matrix: W1/D1 (Destination) → H4/H1 (Hurdle/Cont) → M15/M5/M1 (sirf in zones ke andar!).',
          '3-Question Pullback End-Point Gate (No-Extra-Bridge): Asli pullback end point wo hai jo raaste ke saare LTF opposite PoIs ko todta jaye.',
        ],
      },
      {
        heading: '2. Algo 1 (Bottom-Up Spike Catching) & Major Fib Guardrail (L11-F07..S03, B01..B06)',
        points: [
          'Algo 1 Order: 1m → 3m → 5m → 15m → 30m → 1H → 4H → D1 → W1 (jab parent bar me FVG na ho to upar jao).',
          'RESET GATE: Jaise hi price H4/H1 Pullback ya Continuation zone me pahunche, Algo ko RESET karo (Pullback = reset down, Cont = reset up). Spike trade ka TP sirf T+1 PoI par book karo!',
          '1H MSS Self-Correction + Major Fib 0/0.5/1 Guardrail (E54/E70): Chart par drag chahe jidhar karo, >0.5 EQ hamesha PREMIUM aur <0.5 EQ hamesha DISCOUNT hai!',
        ],
      },
      {
        heading: '3. H1/H4 → 15m Bridge & IRL-Before-ERL + Advanced Inducement (L11-S04..L05)',
        points: [
          'H1/H4 Bridge (E55 fixes "L7" → L08!): H1/H4 ka STL/STH hi 15m ka safe ITL/ITH hai! Bina H1 STH/STL backing wale random 15m ITH/ITL fake hain.',
          'IRL vs ERL Law: Hamesha IRL (M1–M30 internal liquidity) pehle sweep hota hai, tabhi price ERL (H1/H4/D1 High/Low) ko todta hai! Bina IRL/LTF liquidity wala PoI "Dead PoI" hai (Deadly Combo = Liquidity + PoI). Zero-PoI sweep + Displacement + FVG bhi valid hai.',
          'Slow Overlapping Advanced Inducement: Slow ≥50% bar-retrace wali kamzor counter-bias leg aasani se toot kar fresh "private PoI" banati hai — use reversal mat samjho!',
        ],
      },
    ],
    errataFixed: [
      'E54 & E70: Major Fib 0/0.5/1 drag direction se koi farak nahi padta — upper >EQ hamesha Premium, lower <EQ Discount.',
      'E55: Audio me galti se "L7" bola gaya tha, sahi reference L08 STL/STH = LTF ITL/ITH Bridge hai.',
      'E56: Speaker ke "2-hour class" ke bajay actual recording length 5h+ verified.',
    ],
    retailTraps: [
      'LTF 5m MSS par blind flip kar dena jabki 1H MSS aur D1 BOSS ulta ho (M67, M70).',
      'Bina IRL sweep hue seedha ERL attack ki umeed karna ya Dead PoI par buy karna (M73).',
    ],
    quickCheck30s: [
      'Kya mera trade W1/D1 → H4/H1 Reset Gate → M15/5m/1m ke 3-Tier Matrix ke andar hai?',
      'Kya IRL pehle sweep ho chuka hai aur mere PoI ke aage fresh LTF liquidity padi hai?',
    ],
    diagrams: ['L11_FRACTAL_ALGO_ERL'],
  },
  {
    code: 'L12',
    subtitle: 'Order Flow Series L01: Net Delta, Absorption, GUARDEER PRIME Tool 01 & 5 Trap Patterns',
    neuronLock: '“Net Delta = Ask Buy − Bid Sell! GUARDEER PRIME Tool 01 par Top (Price Pressure) + Bottom (Candle-Direction) + Live Gold Price TEENO align chahiye — Pattern 5A break par kabhi BUY mat karo!”',
    storyAnalogy:
      'Ek Kila (Fort) socho: Top Chart (Cumulative Price Pressure) Kile ka Control Room hai, aur Bottom Chart (Cumulative Candle-Direction Balance) Kile ki Attacking Army! Agar Top Control Room upar naya High tod raha hai, par Bottom Attacking Army 50% ke neeche thak kar Lower High bana rahi hai (Pattern 5A) — to ye pakka Dhokha (Buyer Trap) hai! Do not buy!',
    keyPillars: [
      {
        heading: '1. Candle Delta Formula & Absorption Law (L12-D01..D04)',
        points: [
          'Whiteboard Example (03:00, E59): Prices 4301..4298 par Ask/Buy (800+600+300+200 = 1,900) − Bid/Sell (300+400+700+900 = 2,300) = −400 Net Negative Delta!',
          'Rule: Akela +Delta = BUY ya sirf 1 price level/adhoore bar par trade MAT karo! Poori 5m candle close + multi-bar structure zaroori hai.',
          'Absorption: Jab lagatar heavy +Delta buying hone par bhi price upar na badh paye (Passive limit sellers absorb kar lein) → tez reversal aata hai!',
        ],
      },
      {
        heading: '2. GUARDEER PRIME Tool 01 "Fort" Dual-Pane System (L12-D05, D06, E71)',
        points: [
          'Dual-Tool Engine: Top Chart = Cumulative Price Pressure (OHLC structural pressure — Control); Bottom Chart = Cumulative Candle-Direction Balance (Attack).',
          'MANDATORY 3-CHART CONFIRMATION: Top Chart + Bottom Chart + Live Price Chart (e.g., XAUUSD) teeno agree hone chahiye!',
        ],
      },
      {
        heading: '3. Saare 5 Bi-Directional Trap Patterns (L12-T01..T06, E71)',
        points: [
          'Top ↔ Bottom Swap & Bullish ↔ Bearish Mirror Invariance: Divergence dono charts me se kisi bhi ek par ban sakti hai!',
          'Pattern 1 (Failed-Attack Swing Trap): Price/Control hold, Attack fail (reversal confirm candle zaroori). Pattern 2 (Asymmetric Swing Break Divergence).',
          'Pattern 3 (Shrinking-Attack Equal-Highs vs Deep-Break Weak-Bounce, 01 Sept 2026). Pattern 4 (Trend-Pullback Final-Leg Mismatch).',
          'Pattern 5A Fake Break Filter (1:33:00 — MOST IMPORTANT): Ek chart purane High ko todta hai jabki dusra <50% hold kare → DO NOT BUY! Pattern 5B = 3-swing L-M-R / Double-Top fail.',
        ],
      },
      {
        heading: '4. Execution, Sessions, SMC Bridge & Data Honesty (L12-E01..P01)',
        points: [
          'Active Sessions Only: Asian (7:30+ IST), London, NY, LC. Early 4:00 AM 8–10 pt chop avoid karo! 5m signal par 5m-scale TP rakho (2:05 opposing divergence par book karo).',
          'SMC + Order Flow Bridge (E57, 1:50:45 & 1:55:25): Intro hype bhool jao — HTF Daily SMC PoIs (OB/FVG) ko Tool 01 se jodo! Isise 5.69R aur 8.86R live trades nikalte hain.',
          'Data Boundary (E58/E71): MT5 OHLC CSV par nakli CME futures tick-delta nahi banta — GUARDEER PRIME Tool 01 OHLC structural pressure par kaam karta hai.',
        ],
      },
    ],
    errataFixed: [
      'E57 (CRITICAL): Video ke shuru me "SMC useless" bolne ke baad 1:50:45 par speaker khud Daily SMC PoI + Tool 01 se 5.69R & 8.86R trades lete hain!',
      'E58 & E71: GUARDEER PRIME Tool 01 OHLC structural pressure engine hai (not CME tick footprint); Pattern 5A & Swap invariance 100% live verified.',
      'E59: Whiteboard table (4301..4298 → -400) aur 01 Sept 2026 replay timestamp verified.',
    ],
    retailTraps: [
      'Pattern 5A me akele Top chart ka high break dekh kar BUY karna jab Bottom <50% par ho (M77).',
      '4:00 AM ke early thin chop me ghusna ya HTF Daily SMC PoI ke khilaf Order Flow trade maarna (M78, M80).',
    ],
    quickCheck30s: [
      'Kya mera setup HTF SMC PoI (L01–L11) ke andar hai aur active Killzone me hai?',
      'Kya Tool 01 Top + Bottom + Live Price TEENO aligned hain aur koi Pattern 5A/5B divergence nahi hai?',
    ],
    diagrams: ['L12_DELTA_TOOL01'],
  },
];
