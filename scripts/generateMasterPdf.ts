import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { PALETTE, drawLectureDiagram, type Doc } from './pdfCharts';
import { ERRATA_HIGHLIGHTS_TOP, LECTURE_PACKS, type LectureDeepPack } from './lecturePacks';

interface RuleJson {
  id: string;
  lecture: string;
  section: string;
  category: string;
  graded: boolean;
  summary: string;
  audioTimestamp?: string | null;
  pdfPage?: string | null;
  corrections?: string[];
}

interface MistakeJson {
  id: string;
  lecture: string;
  ruleIds: string[];
  mistake: string;
}

interface CatCJson {
  id: string;
  lecture: string;
  question?: string;
  proposal?: string;
  summary?: string;
}

const FONT_REGULAR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const FONT_MONO = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf';
const FONT_MONO_BOLD = '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf';

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const ML = 36;
const MR = 36;
const MT = 40;
const MB = 40;
const CW = PAGE_W - ML - MR;
const MAX_Y = PAGE_H - MB;

function cleanText(s: string): string {
  return (s || '')
    .replace(/इंसीसिव कैंडल/g, 'Indecisive Candle (Doji)')
    .replace(/[\u0900-\u097F]+/g, '')
    .replace(/[\u{1F000}-\u{1FAFF}\uFE0F\u200D]+/gu, '[Doji]')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildSaralRuleHint(rule: RuleJson): string {
  const lec = rule.lecture;
  const t = rule.summary;

  if (lec === 'L01' && /\b(liquidity|sweep|retail|stop|candle|trap|w\s*model)\b/i.test(t)) {
    return 'Saral Yaad: Retail SL = Institutional Liquidity; W Model me sweep ke baad hi smart money move karta hai.';
  }
  if (lec === 'L02' && /\b(fractal|timeframe|mtf|bias|4h|daily|weekly|alignment)\b/i.test(t)) {
    return 'Saral Yaad: HTF (D1/H4) direction decide karta hai; LTF (15m/5m/1m) sirf uska ek pullback ya sniper entry hai.';
  }
  if (['L03', 'L04', 'L05', 'L07', 'L08'].includes(lec) && /\b(inside[- ]?bars?|mother\s+candle)\b/i.test(t)) {
    return 'Saral Yaad: Mother Candle ke andar wali Inside Bars ignore karo; V5 me C4 ko Mother Low todna zaroori hai.';
  }
  if (['L03', 'L04', 'L05', 'L06', 'L11'].includes(lec) && /\b(idm|inducement)\b/i.test(t)) {
    return 'Saral Yaad: Nearest LEFT IDM sweep hue bina HH/LL pakka nahi hota (Right side kabhi IDM nahi).';
  }
  if (/\bwick\b/i.test(t) && /\bbody\b/i.test(t)) {
    return 'Saral Yaad: Sirf Wick = Sweep/Stop Hunt; asli BOS/CHoCH ke liye level ke bahar strict Body Close chahiye.';
  }
  if (['L04', 'L05', 'L06', 'L07', 'L08', 'L09', 'L10', 'L11'].includes(lec) && /\b(fvg|fair value gap|imbalance|liquidity void)\b/i.test(t)) {
    return 'Saral Yaad: FVG = C1 aur C3 ke beech khali gap (touch na karein). Stand-alone FVG nahi, OB+FVG/VI chuno.';
  }
  if (lec === 'L07' && /\b(breaker|mitigation|reclaim|rejection block)\b/i.test(t)) {
    return 'Saral Yaad: Breaker = BSL+SSL dono sweep; Mitigation = 1 side fail + MB+FVG Unicorn; RB = body <=50% MT.';
  }
  if (['L08', 'L11'].includes(lec) && /\b(ith|itl|sth|stl)\b/i.test(t)) {
    return 'Saral Yaad: BUY me ITH toote aur ITL/STL safe (SL STL ke neeche); HTF STL = LTF ITL Exact Bridge.';
  }
  if (['L09', 'L10', 'L11'].includes(lec) && /\b(olhc|ohlc|dealing range|daily bias|pdh|pdl)\b/i.test(t)) {
    return 'Saral Yaad: Bullish = OLHC (BUY <= Open), Bearish = OHLC (SELL >= Open); Body Close > PDH/PDL = Continuation.';
  }
  if (lec === 'L10' && /\b(killzone|cbdr|ote|judas|asian range)\b/i.test(t)) {
    return 'Saral Yaad: Sirf NY UTC-4 Killzone me khelo; Bearish CBDR = Asian High sweep; OTE = 0.618/0.705/0.79.';
  }
  if (lec === 'L12' && /\b(delta|absorption|guardeer|tool\s*0?1|pattern\s*[1-5][ab]?)\b/i.test(t)) {
    return 'Saral Yaad: Net Delta = Ask-Bid; Tool 01 par Top+Bottom+Price alignment (Pattern 5A break = DO NOT BUY).';
  }
  if (lec === 'L11' && /\b(erl|irl|algo|fractal|tier)\b/i.test(t)) {
    return 'Saral Yaad: W1/D1 BOSS hai -> H4/H1 par Algo Reset -> M15/5m/1m execution; IRL pehle sweep hoga tabhi ERL.';
  }
  return '';
}

class PdfCursor {
  doc: Doc;
  y = MT;
  currentHeader = 'SMC Master Handbook (L01–L12)';

  constructor(doc: Doc) {
    this.doc = doc;
  }

  ensureSpace(needed: number, newHeader?: string): void {
    if (this.y + needed > MAX_Y) {
      this.newPage(newHeader ?? this.currentHeader);
    }
  }

  newPage(header?: string): void {
    this.doc.addPage({ size: 'A4', margin: 0 });
    if (header) this.currentHeader = header;
    this.y = MT;
  }

  drawSectionTitle(title: string, badge?: string, color = PALETTE.blue): void {
    this.doc.font('Bold').fontSize(11);
    const titleW = badge ? CW - 106 : CW - 14;
    const th = this.doc.heightOfString(title, { width: titleW });
    const barH = Math.max(16, th + 2);
    this.ensureSpace(barH + 14);
    this.doc.save();
    this.doc.rect(ML, this.y, 4, barH).fill(color);
    this.doc.font('Bold').fontSize(11).fillColor(PALETTE.text).text(title, ML + 10, this.y + 1.5, { width: titleW });
    if (badge) {
      this.doc.font('MonoBold').fontSize(7.2);
      const bw = Math.min(92, this.doc.widthOfString(badge) + 12);
      this.doc.roundedRect(ML + CW - bw, this.y + 1, bw, 14, 3).fill(PALETTE.surface).strokeColor(PALETTE.border).stroke();
      this.doc.fillColor(color).text(badge, ML + CW - bw, this.y + 4, { width: bw, align: 'center' });
    }
    this.doc.restore();
    this.y += Math.max(22, barH + 7);
  }

  drawCalloutBox(label: string, body: string, bg: string, border: string, labelColor: string): void {
    this.doc.font('Bold').fontSize(8.2);
    const lblH = this.doc.heightOfString(label, { width: CW - 18 });
    this.doc.font('Regular').fontSize(8.4);
    const bodyH = this.doc.heightOfString(body, { width: CW - 18, lineGap: 2 });
    const boxH = lblH + bodyH + 14;
    this.ensureSpace(boxH + 6);

    this.doc.save();
    this.doc.roundedRect(ML, this.y, CW, boxH, 5).fillAndStroke(bg, border);
    this.doc.font('Bold').fontSize(8.2).fillColor(labelColor).text(label, ML + 9, this.y + 6, { width: CW - 18 });
    this.doc.font('Regular').fontSize(8.4).fillColor(PALETTE.text).text(body, ML + 9, this.y + 6 + lblH + 2, {
      width: CW - 18,
      lineGap: 2,
    });
    this.doc.restore();
    this.y += boxH + 7;
  }

  drawBulletCard(heading: string, points: string[], accent = PALETTE.blue): void {
    this.doc.font('Bold').fontSize(8.6);
    const headH = this.doc.heightOfString(heading, { width: CW - 16 });
    this.doc.font('Regular').fontSize(8.1);
    let ptsH = 0;
    const itemHeights: number[] = [];
    for (const p of points) {
      const h = this.doc.heightOfString('• ' + p, { width: CW - 20, lineGap: 1.6 });
      itemHeights.push(h);
      ptsH += h + 3;
    }
    const totalH = headH + ptsH + 14;
    this.ensureSpace(totalH + 6);

    this.doc.save();
    this.doc.roundedRect(ML, this.y, CW, totalH, 4).fillAndStroke('#FFFFFF', PALETTE.border);
    this.doc.rect(ML, this.y, 3.5, totalH).fill(accent);
    this.doc.font('Bold').fontSize(8.6).fillColor(PALETTE.text).text(heading, ML + 10, this.y + 6, { width: CW - 18 });
    let cy = this.y + 6 + headH + 4;
    this.doc.font('Regular').fontSize(8.1).fillColor('#1E293B');
    points.forEach((p, idx) => {
      this.doc.text('• ' + p, ML + 12, cy, { width: CW - 20, lineGap: 1.6 });
      cy += itemHeights[idx] + 3;
    });
    this.doc.restore();
    this.y += totalH + 6;
  }
}

async function generate(): Promise<void> {
  const rootDir = process.cwd();
  const ruleIndexPath = path.join(rootDir, 'LECTURE_RULE_INDEX.json');
  const mistakePath = path.join(rootDir, 'MISTAKE_DATABASE.json');

  const ruleIndex = JSON.parse(fs.readFileSync(ruleIndexPath, 'utf-8')) as {
    lectureStatus: Record<string, { title: string; ruleCount: number }>;
    rules: RuleJson[];
    pendingEngineProposalsCategoryC?: CatCJson[];
  };
  const mistakeDb = JSON.parse(fs.readFileSync(mistakePath, 'utf-8')) as {
    instructorMistakeCatalog: MistakeJson[];
  };

  const publicOut = path.join(rootDir, 'public', 'SMC_Lectures_01_to_12_Master_Handbook_Saral_Hindi.pdf');
  const artifactOut = '/.aistudio/artifacts/brain/b2195b6a-1299-46f4-8c6f-0ecacbd6ae97/SMC_Lectures_01_to_12_Master_Handbook_Saral_Hindi.pdf';

  const doc = new PDFDocument({
    size: 'A4',
    margin: 0,
    bufferPages: true,
    info: {
      Title: 'Institutional SMC Master Handbook (Lectures 01–12 · Saral Hindi + Visual Charts)',
      Author: 'Institutional SMC Muscle-Memory System',
      Subject: 'Zero-Omission 12-Lecture Smart Money Concepts Reference with E01-E71 Visual Corrections',
    },
  });

  doc.registerFont('Regular', FONT_REGULAR);
  doc.registerFont('Bold', FONT_BOLD);
  doc.registerFont('Mono', FONT_MONO);
  doc.registerFont('MonoBold', FONT_MONO_BOLD);

  const stream = fs.createWriteStream(publicOut);
  doc.pipe(stream);

  const cur = new PdfCursor(doc);

  // ============================================================================
  // PAGE 1: COVER PAGE & TABLE OF CONTENTS
  // ============================================================================
  doc.save();
  doc.rect(0, 0, PAGE_W, 180).fill('#0F172A');
  doc.rect(0, 180, PAGE_W, 4).fill(PALETTE.bull);
  doc.font('MonoBold').fontSize(8.8).fillColor('#34D399').text('100% SCREENSHOT & AUDIO VERIFIED · ZERO OMISSION · LIGHT-MODE VISUAL EDITION', ML, 26, { width: CW });
  doc.font('Bold').fontSize(21).fillColor('#FFFFFF').text('INSTITUTIONAL SMC\nMASTER HANDBOOK (L01 – L12)', ML, 46, { width: CW, lineGap: 2 });
  doc.font('Regular').fontSize(10).fillColor('#CBD5E1').text(
    'Saral Hindi (Easy Hinglish) + TradingView Light-Mode Charts · Har ek Rule, Sub-Rule, Exception, aur 71 Corrected Screenshot Proofs ke saath dimag ke ek-ek neuron me baithane wali complete guide.',
    ML,
    114,
    { width: CW, lineGap: 2 }
  );
  doc.restore();

  // KPI strip below banner
  const stats = [
    ['12 LECTURES', 'L01 se L12 Poora Course'],
    ['342 RULES (CAT A)', '100% Verified · Zero Skipped'],
    ['71 ERRATA FIXED', 'Old PDF Mistakes E01–E71'],
    ['14 VECTOR CHARTS', 'Valid ✓ vs Invalid ✗ Diagrams'],
  ];
  const statW = (CW - 18) / 4;
  stats.forEach((st, idx) => {
    const sx = ML + idx * (statW + 6);
    doc.save().roundedRect(sx, 196, statW, 40, 4).fillAndStroke('#F8FAFC', PALETTE.border).restore();
    doc.font('MonoBold').fontSize(8.8).fillColor(PALETTE.blue).text(st[0], sx + 6, 203, { width: statW - 12 });
    doc.font('Regular').fontSize(7.2).fillColor(PALETTE.muted).text(st[1], sx + 6, 217, { width: statW - 12 });
  });

  // Table of Contents
  cur.y = 250;
  cur.drawSectionTitle('COURSE INDEX — LECTURE 01 TO LECTURE 12 + GRAND SYNTHESIS', 'COMPLETE MAP', PALETTE.text);
  LECTURE_PACKS.forEach((lp, i) => {
    const statusInfo = ruleIndex.lectureStatus[lp.code];
    const titleH = doc.font('Bold').fontSize(8.3).heightOfString(lp.subtitle, { width: CW - 122 });
    const lockH = doc.font('Regular').fontSize(7.3).heightOfString(lp.neuronLock, { width: CW - 52 });
    const rowH = Math.max(26, titleH + lockH + 7);
    const rowY = cur.y;
    doc.save().roundedRect(ML, rowY, CW, rowH, 3).fillAndStroke(i % 2 === 0 ? '#FFFFFF' : '#F8FAFC', PALETTE.border).restore();
    doc.font('MonoBold').fontSize(8.6).fillColor(PALETTE.blue).text(lp.code, ML + 8, rowY + 4);
    doc.font('Bold').fontSize(8.3).fillColor(PALETTE.text).text(lp.subtitle, ML + 42, rowY + 3.5, { width: CW - 122 });
    doc.font('Mono').fontSize(7.1).fillColor(PALETTE.muted).text(`${statusInfo?.ruleCount ?? 0} Cat-A Rules`, ML + CW - 74, rowY + 4.5, { width: 68, align: 'right' });
    doc.font('Regular').fontSize(7.3).fillColor('#047857').text(lp.neuronLock, ML + 42, rowY + 3.5 + titleH + 1.5, { width: CW - 52 });
    cur.y += rowH + 2;
  });

  // Footer note on cover
  doc.save().roundedRect(ML, cur.y + 4, CW, 40, 4).fillAndStroke('#EFF6FF', '#93C5FD').restore();
  doc.font('Bold').fontSize(8).fillColor(PALETTE.blue).text('IS PDF KO PADHNE KA TARIKA (MUSCLE-MEMORY FORMULA):', ML + 10, cur.y + 9);
  doc.font('Regular').fontSize(7.8).fillColor(PALETTE.text).text(
    'Har lecture me pehle "Neuron Lock" aur "Saral Kahani" padho → phir Chart Diagram par Valid ✓ vs Invalid ✗ dekho → phir Saare Rules & Retail Traps padh kar Practice Simulator me turant apply karo.',
    ML + 10,
    cur.y + 21,
    { width: CW - 20, lineGap: 1.4 }
  );

  // ============================================================================
  // PAGE 2: 10 GOLDEN COMMANDMENTS + E01-E71 ERRATA FIX LOG
  // ============================================================================
  cur.newPage('Golden Rules & Screenshot Errata Corrections (E01–E71)');
  cur.drawSectionTitle('10 GOLDEN NEURON SUTRA (HAR TRADE SE PEHLE YAAD RAKHO)', 'BRAIN LOCK', PALETTE.bull);
  const tenGolden = [
    '1. Liquidity Pehle: "Agar aapko nahi pata liquidity kahan hai, to AAP khud liquidity ho." Bina IDM / PDH / PDL sweep ke trade mat lo.',
    '2. Fractal Puzzle: 1m se 1M tak saare TFs ek puzzle hain. LTF ka poora downtrend aksar HTF uptrend ka sirf ek chhota pullback (e.g., ~14 din) hota hai.',
    '3. Strict Body Close: Sirf Wick bahar jana Sweep hai, BOS/CHoCH nahi! Wick sweep par confirmation line wick ke extreme par shift ho jati hai.',
    '4. IDM = Left Only & Mother Bar Law: Inside Bar skip karo; V5 pullback me C4 ko strictly C2 MOTHER candle ka Low todna aur Mother High ke upar close dena zaroori hai.',
    '5. OB Search Zone & Colour Irrelevant: Sirf IDM ↔ HL/LH ke beech OB dhundo, FVG mandatory hai (nahi ho to shift karo), aur Middle OBs hamesha SKIP karo!',
    '6. HTF Priority & Haathi Displacement: HTF BOSS hai! HTF PoI par pehli FVG-less Fake Trap Leg chhodo; Haathi Displacement + MSS + VI ke baad hi entry lo.',
    '7. Advanced Blocks Exact Polarity: Breaker = BOTH BSL+SSL (Bearish BSL→SSL, Bullish SSL→BSL); Mitigation = LH safe + Unicorn MB+FVG; Reclaim BUY = Left swing-LOW OBs.',
    '8. ITH/ITL & Core Fractal Bridge: BUY Bias me ITH toote aur ITL/STL safe (SL STL ke neeche). Exact Bridge: Uptrend HTF STL = LTF ITL (15m STL = 1m ITL).',
    '9. Time & Price + Killzones: Bullish = OLHC (BUY ≤ Open), Bearish = OHLC (SELL ≥ Open). Sirf NY UTC-4 Killzones me khelo; Body-to-Body OTE se 2–4 Judas swings se bacho.',
    '10. Tool 01 & IRL→ERL Bridge: IRL (M1–M30) pehle sweep hoga tabhi ERL tootega. GUARDEER PRIME Tool 01 par Top+Bottom+Price teeno align chahiye (Pattern 5A break = NO BUY!).',
  ];
  cur.drawBulletCard('Dimag ke Ek-Ek Neuron Me Baithane Wale 10 Sutra:', tenGolden, PALETTE.bull);

  cur.drawSectionTitle('PURANE PDF KI GALTIYAN JO SCREENSHOTS SE 100% THEEK KI GAYIN (E01–E71)', 'ERRATA FIXED', PALETTE.bear);
  ERRATA_HIGHLIGHTS_TOP.forEach((er) => {
    const h1 = doc.font('Regular').fontSize(7.8).heightOfString(`Purana Galat PDF: ${er.wrongOldPdf}`, { width: CW - 84 });
    const h2 = doc.font('Bold').fontSize(7.9).heightOfString(`100% Verified Sahi Rule: ${er.fixedTruth}`, { width: CW - 84 });
    const boxH = h1 + h2 + 10;
    cur.ensureSpace(boxH + 4);
    doc.save().roundedRect(ML, cur.y, CW, boxH, 3).fillAndStroke('#FFFDFD', '#FECACA').restore();
    doc.font('MonoBold').fontSize(7.6).fillColor(PALETTE.bear).text(er.id, ML + 6, cur.y + 5, { width: 70 });
    doc.font('Regular').fontSize(7.8).fillColor('#7F1D1D').text(`✗ Purana Galat PDF: ${er.wrongOldPdf}`, ML + 78, cur.y + 4, { width: CW - 84 });
    doc.font('Bold').fontSize(7.9).fillColor('#065F46').text(`✓ Verified Sahi Rule: ${er.fixedTruth}`, ML + 78, cur.y + 4 + h1 + 2, { width: CW - 84 });
    cur.y += boxH + 4;
  });

  // ============================================================================
  // LECTURES L01 TO L12 (ZERO OMISSIONS)
  // ============================================================================
  for (const pack of LECTURE_PACKS) {
    const lecMeta = ruleIndex.lectureStatus[pack.code];
    const lecRules = ruleIndex.rules.filter((r) => r.lecture === pack.code);
    const lecMistakes = mistakeDb.instructorMistakeCatalog.filter((m) => m.lecture === pack.code);

    cur.newPage(`${pack.code}: ${pack.subtitle}`);

    // Lecture Hero Banner
    const subH = doc.font('Bold').fontSize(12).heightOfString(pack.subtitle, { width: CW - 24 });
    const lockH = doc.font('Bold').fontSize(8.5).heightOfString('NEURON LOCK: ' + pack.neuronLock, { width: CW - 36 });
    const lockBoxY = cur.y + 21 + subH + 6;
    const lockBoxH = lockH + 10;
    const bannerH = 21 + subH + 6 + lockBoxH + 8;
    doc.save();
    doc.roundedRect(ML, cur.y, CW, bannerH, 6).fill('#0F172A');
    doc.roundedRect(ML, cur.y, 6, bannerH, 2).fill(PALETTE.bull);
    doc.font('MonoBold').fontSize(8.2).fillColor('#34D399').text(
      `${pack.code}  ·  ${lecMeta?.ruleCount ?? lecRules.length} CATEGORY A VERIFIED RULES  ·  ZERO OMISSION`,
      ML + 14,
      cur.y + 8
    );
    doc.font('Bold').fontSize(12).fillColor('#FFFFFF').text(pack.subtitle, ML + 14, cur.y + 21, { width: CW - 24 });
    doc.roundedRect(ML + 12, lockBoxY, CW - 24, lockBoxH, 4).fill('#1E293B');
    doc.font('Bold').fontSize(8.5).fillColor('#FDE68A').text('NEURON LOCK: ' + pack.neuronLock, ML + 18, lockBoxY + 5, { width: CW - 36 });
    doc.restore();
    cur.y += bannerH + 8;

    // Story / Analogy
    cur.drawCalloutBox('DIMAG ME BAITHAO (Saral Kahani / Desi Example):', pack.storyAnalogy, '#EFF6FF', '#93C5FD', PALETTE.blue);

    // Visual Charts for this lecture
    for (const diagId of pack.diagrams) {
      const diagH = diagId === 'L03_PULLBACKS' ? 252 : 168;
      cur.ensureSpace(diagH + 8);
      drawLectureDiagram(doc, diagId, ML, cur.y, CW, diagH);
      cur.y += diagH + 8;
    }

    // Core Pillars
    cur.drawSectionTitle(`${pack.code} KE MUKHYA NIYAM AUR DETAILS (SARAL HINDI BREAKDOWN)`, `${pack.code} CORE`, PALETTE.blue);
    for (const pillar of pack.keyPillars) {
      cur.drawBulletCard(pillar.heading, pillar.points, PALETTE.blue);
    }

    // Errata & Traps & 30s Quick Check
    if (pack.errataFixed.length > 0) {
      cur.drawBulletCard(`Screenshot & Audio Corrections Fixed in ${pack.code} (Koi Purani Galti Nahi):`, pack.errataFixed, PALETTE.amber);
    }
    cur.drawBulletCard(`Kahan Retail Phasta Hai? (${pack.code} Trap Alerts + Mistakes Catalog):`, [
      ...pack.retailTraps,
      ...lecMistakes.map((m) => `[${m.id} · ${m.ruleIds.join('/')}] ${m.mistake}`),
    ], PALETTE.bear);

    cur.drawBulletCard(`${pack.code} 30-Second Self-Check (Chart Dekhte Hi Turant Pucho):`, pack.quickCheck30s, PALETTE.bull);

    // COMPLETE ZERO-OMISSION CATEGORY A RULE LEDGER FOR THIS LECTURE
    cur.drawSectionTitle(
      `${pack.code} COMPLETE VERIFIED RULE LEDGER (ALL ${lecRules.length} RULES — ZERO OMISSION)`,
      `${lecRules.length} RULES`,
      PALETTE.purple
    );

    for (let idx = 0; idx < lecRules.length; idx++) {
      const r = lecRules[idx];
      const metaLine = `${r.id}  |  ${r.section}${r.audioTimestamp ? `  |  Audio: ${r.audioTimestamp}` : ''}${r.pdfPage ? `  |  PDF: ${r.pdfPage}` : ''}${r.corrections?.length ? `  |  Fixed: ${r.corrections.join(',')}` : ''}`;
      const hint = buildSaralRuleHint(r);
      const sumClean = cleanText(r.summary);

      const hMeta = doc.font('MonoBold').fontSize(7.1).heightOfString(metaLine, { width: CW - 14 });
      const hSum = doc.font('Regular').fontSize(7.7).heightOfString(sumClean, { width: CW - 14, lineGap: 1.3 });
      const hHint = hint ? doc.font('Bold').fontSize(7.3).heightOfString(hint, { width: CW - 14 }) + 2 : 0;
      const rowH = hMeta + hSum + hHint + 9;

      cur.ensureSpace(rowH + 3);
      doc.save();
      doc.roundedRect(ML, cur.y, CW, rowH, 3).fillAndStroke(idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC', '#E2E8F0');
      doc.font('MonoBold').fontSize(7.1).fillColor(r.corrections?.length ? PALETTE.amber : PALETTE.blue).text(metaLine, ML + 7, cur.y + 4, { width: CW - 14 });
      doc.font('Regular').fontSize(7.7).fillColor(PALETTE.text).text(sumClean, ML + 7, cur.y + 4 + hMeta + 1.5, { width: CW - 14, lineGap: 1.3 });
      if (hint) {
        doc.font('Bold').fontSize(7.3).fillColor('#065F46').text(hint, ML + 7, cur.y + 4 + hMeta + 1.5 + hSum + 2, { width: CW - 14 });
      }
      doc.restore();
      cur.y += rowH + 3;
    }
  }

  // ============================================================================
  // FINAL SECTION: GRAND SYNTHESIS + 6-POINT LOCK + PROP RISK + CATEGORY C NOTE
  // ============================================================================
  cur.newPage('Grand Synthesis Blueprint, 6-Point Lock & Category C Separation');
  cur.drawSectionTitle('FINAL GRAND SYNTHESIS: L01 → L12 SAB KUCH EK SAATH', 'BLUEPRINT', PALETTE.bull);
  cur.ensureSpace(152);
  drawLectureDiagram(doc, 'GRAND_SYNTHESIS_FLOW', ML, cur.y, CW, 142);
  cur.y += 150;

  cur.drawBulletCard('6-Point Pre-Trade Lock & Prop-Firm ($100K · 1% Risk) Discipline:', [
    '1. Killzone Active Lock: Sirf London (02–05 NY) ya New York (07–12 NY) me trade. Dead hours me WAIT.',
    '2. HTF Bias & Fibo 50% Lock: Bullish me sirf Discount (<0.5) aur OLHC ≤ Open me BUY; Bearish me Premium (>0.5) aur OHLC ≥ Open me SELL.',
    '3. Liquidity Sweep Lock: Kya IDM / IRL / PDH / PDL sweep ho chuka hai? Bina sweep ke entry nahi.',
    '4. Valid Untapped PoI Lock: Decisional/Extreme OB+FVG, Unicorn MB+FVG, Breaker, ya Volume Imbalance tapped to nahi?',
    '5. LTF CHoCH + Tool 01 Lock: Haathi Displacement + Body-Close MSS + Tool 01 3-Chart confirmation (no Pattern 5A/5B trap).',
    '6. Risk & Psychology Shield: Har trade fixed 1% ($1,000) risk, min 1:3 RR. TP1 par 50% partial close + SL Breakeven. 2 consecutive loss → 60-sec Cooldown; +3R daily profit → Greed Lock (terminal close)!',
  ], PALETTE.bull);

  const catC = ruleIndex.pendingEngineProposalsCategoryC ?? [];
  cur.drawSectionTitle(`ISOLATED CATEGORY C APPENDIX (OPTIONAL REFERENCE ONLY — ${catC.length} ITEMS)`, 'NON-GRADED', PALETTE.amber);
  cur.drawCalloutBox(
    'STRICT CATEGORY C BOUNDARY NOTICE:',
    'Neeche diye gaye items sirf engineering / optional book-reference proposals (G0, G1–G54, PDF+) hain. Inhe kabhi Category A graded Instructor Rules ke saath mix mat karna.',
    PALETTE.amberSoft,
    PALETTE.amber,
    '#92400E'
  );

  for (let i = 0; i < catC.length; i++) {
    const c = catC[i];
    const line = `[${c.id} · ${c.lecture}] ${cleanText(c.question || '')} → ${cleanText(c.proposal || c.summary || '')}`;
    const h = doc.font('Regular').fontSize(7.3).heightOfString(line, { width: CW - 12 }) + 6;
    cur.ensureSpace(h + 2);
    doc.save().roundedRect(ML, cur.y, CW, h, 2).fillAndStroke('#FFFBEB', '#FDE68A').restore();
    doc.font('Regular').fontSize(7.3).fillColor('#78350F').text(line, ML + 6, cur.y + 3, { width: CW - 12 });
    cur.y += h + 2.5;
  }

  // Stamp running header & page numbers across pages 2..N
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    if (i > 0) {
      doc.save();
      doc.font('Mono').fontSize(7).fillColor(PALETTE.subtle).text(
        'INSTITUTIONAL SMC MASTER HANDBOOK (L01–L12) · SARAL HINDI + VISUAL CHARTS · 100% VERIFIED',
        ML,
        16,
        { width: CW - 80 }
      );
      doc.font('MonoBold').fontSize(7).fillColor(PALETTE.blue).text(`Page ${i + 1} / ${range.count}`, ML, 16, { width: CW, align: 'right' });
      doc.moveTo(ML, 27).lineTo(PAGE_W - MR, 27).strokeColor('#E2E8F0').lineWidth(0.6).stroke();
      doc.moveTo(ML, PAGE_H - 26).lineTo(PAGE_W - MR, PAGE_H - 26).strokeColor('#E2E8F0').lineWidth(0.6).stroke();
      doc.font('Mono').fontSize(6.8).fillColor(PALETTE.subtle).text(
        'Zero-Omission Course Reference · Category A Rules Primary · Errata E01–E71 Fixed',
        ML,
        PAGE_H - 20,
        { width: CW, align: 'center' }
      );
      doc.restore();
    } else {
      doc.save();
      doc.font('MonoBold').fontSize(7.2).fillColor(PALETTE.subtle).text(`Page 1 / ${range.count}`, ML, PAGE_H - 22, { width: CW, align: 'right' });
      doc.restore();
    }
  }

  doc.end();

  await new Promise<void>((resolve, reject) => {
    stream.on('finish', resolve);
    stream.on('error', reject);
  });

  fs.mkdirSync(path.dirname(artifactOut), { recursive: true });
  fs.copyFileSync(publicOut, artifactOut);

  const bytes = fs.statSync(publicOut).size;
  console.log(`Generated PDF successfully: ${publicOut} (${(bytes / 1024).toFixed(1)} KB, ${range.count} pages)`);
  console.log(`Copied artifact PDF to: ${artifactOut}`);
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
