import type PDFKit from 'pdfkit';

export type Doc = PDFKit.PDFDocument;

export const PALETTE = {
  bg: '#FFFFFF',
  surface: '#F8FAFC',
  grid: '#F1F5F9',
  border: '#CBD5E1',
  borderDark: '#94A3B8',
  text: '#0F172A',
  muted: '#475569',
  subtle: '#64748B',
  bull: '#089981',
  bullSoft: '#D1FAE5',
  bear: '#F23645',
  bearSoft: '#FFE4E6',
  blue: '#2563EB',
  blueSoft: '#DBEAFE',
  amber: '#D97706',
  amberSoft: '#FEF3C7',
  purple: '#7C3AED',
  purpleSoft: '#EDE9FE',
  cyan: '#0891B2',
  cyanSoft: '#CFFAFE',
  slateBar: '#64748B',
};

export interface CandleSpec {
  x: number;
  o: number;
  h: number;
  l: number;
  c: number;
  w?: number;
  color?: string;
  labelTop?: string;
  labelBottom?: string;
  dim?: boolean;
}

export function drawChartBox(
  doc: Doc,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  badge?: string
): { cx: number; cy: number; cw: number; ch: number } {
  doc.save();
  doc.roundedRect(x, y, w, h, 5).fillAndStroke(PALETTE.bg, PALETTE.border);
  doc.save();
  doc.roundedRect(x, y, w, 20, 5).clip();
  doc.rect(x, y, w, 20).fill(PALETTE.surface);
  doc.restore();
  doc.moveTo(x, y + 20).lineTo(x + w, y + 20).strokeColor(PALETTE.border).lineWidth(0.75).stroke();

  doc
    .font('Bold')
    .fontSize(8)
    .fillColor(PALETTE.text)
    .text(title, x + 8, y + 5.5, { width: badge ? w - 102 : w - 16, lineBreak: false, ellipsis: true });

  if (badge) {
    const bw = Math.min(92, doc.widthOfString(badge) + 12);
    doc.roundedRect(x + w - bw - 6, y + 3.5, bw, 13, 3).fill(PALETTE.blueSoft);
    doc
      .font('MonoBold')
      .fontSize(6.6)
      .fillColor(PALETTE.blue)
      .text(badge, x + w - bw - 6, y + 6, { width: bw, align: 'center', lineBreak: false });
  }

  const cy = y + 22;
  doc.strokeColor(PALETTE.grid).lineWidth(0.5);
  for (let gx = x + 35; gx < x + w - 10; gx += 42) {
    doc.moveTo(gx, cy).lineTo(gx, y + h - 2).stroke();
  }
  for (let gy = cy + 20; gy < y + h - 10; gy += 24) {
    doc.moveTo(x + 2, gy).lineTo(x + w - 2, gy).stroke();
  }
  doc.restore();
  return { cx: x + 6, cy: y + 24, cw: w - 12, ch: h - 28 };
}

export function drawCandle(doc: Doc, c: CandleSpec): void {
  const cw = c.w ?? 9;
  const isBull = c.c <= c.o;
  const col = c.color ?? (isBull ? PALETTE.bull : PALETTE.bear);
  const topBody = Math.min(c.o, c.c);
  const botBody = Math.max(c.o, c.c);
  const bodyH = Math.max(2.5, botBody - topBody);

  doc.save();
  if (c.dim) doc.opacity(0.45);
  doc.moveTo(c.x, c.h).lineTo(c.x, c.l).strokeColor(col).lineWidth(1.25).stroke();
  doc.roundedRect(c.x - cw / 2, topBody, cw, bodyH, 1).fillAndStroke(col, col);
  doc.restore();

  if (c.labelTop) {
    doc.font('MonoBold').fontSize(6).fillColor(PALETTE.text).text(c.labelTop, c.x - 16, c.h - 8.5, {
      width: 32,
      align: 'center',
      lineBreak: false,
    });
  }
  if (c.labelBottom) {
    doc.font('Mono').fontSize(6).fillColor(PALETTE.muted).text(c.labelBottom, c.x - 18, c.l + 2, {
      width: 36,
      align: 'center',
      lineBreak: false,
    });
  }
}

export function drawZone(
  doc: Doc,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
  label?: string,
  labelColor?: string,
  dashed = false
): void {
  doc.save();
  doc.fillColor(fill).fillOpacity(0.55).rect(x, y, w, h).fill();
  doc.fillOpacity(1).strokeColor(stroke).lineWidth(0.9);
  if (dashed) doc.dash(3, { space: 2 });
  doc.rect(x, y, w, h).stroke();
  doc.undash();
  if (label) {
    doc
      .font('MonoBold')
      .fontSize(6.2)
      .fillColor(labelColor ?? stroke)
      .text(label, x + 4, y + Math.max(2, (h - 7) / 2), { width: w - 8, lineBreak: false, ellipsis: true });
  }
  doc.restore();
}

export function drawHLine(
  doc: Doc,
  x1: number,
  x2: number,
  y: number,
  color: string,
  label?: string,
  pos: 'above' | 'below' | 'right' = 'above',
  dashed = false
): void {
  doc.save();
  doc.strokeColor(color).lineWidth(1.05);
  if (dashed) doc.dash(3.5, { space: 2.5 });
  doc.moveTo(x1, y).lineTo(x2, y).stroke();
  doc.undash();
  if (label) {
    doc.font('MonoBold').fontSize(6.1).fillColor(color);
    if (pos === 'above') {
      doc.text(label, x1 + 2, y - 8, { lineBreak: false });
    } else if (pos === 'below') {
      doc.text(label, x1 + 2, y + 2, { lineBreak: false });
    } else {
      doc.text(label, x2 + 3, y - 3.5, { lineBreak: false });
    }
  }
  doc.restore();
}

export function drawPath(
  doc: Doc,
  pts: Array<[number, number]>,
  color = PALETTE.text,
  width = 1.5,
  dashed = false
): void {
  if (pts.length < 2) return;
  doc.save();
  doc.strokeColor(color).lineWidth(width).lineJoin('round').lineCap('round');
  if (dashed) doc.dash(3, { space: 2 });
  doc.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    doc.lineTo(pts[i][0], pts[i][1]);
  }
  doc.stroke();
  doc.undash();
  doc.restore();
}

export function drawDot(doc: Doc, x: number, y: number, color: string, r = 2.8, label?: string, dx = 4, dy = -4): void {
  doc.save();
  doc.circle(x, y, r).fill(color);
  if (label) {
    doc.font('MonoBold').fontSize(6.2).fillColor(color).text(label, x + dx, y + dy, { lineBreak: false });
  }
  doc.restore();
}

export function drawVerdict(doc: Doc, x: number, y: number, ok: boolean, text: string): void {
  const fill = ok ? PALETTE.bullSoft : PALETTE.bearSoft;
  const fg = ok ? '#065F46' : '#9F1239';
  const symbol = ok ? '✓ ' : '✗ ';
  const full = symbol + text;
  doc.save();
  doc.font('Bold').fontSize(6.4);
  const bw = Math.min(180, doc.widthOfString(full) + 10);
  doc.roundedRect(x, y, bw, 12, 3).fill(fill);
  doc.fillColor(fg).text(full, x + 5, y + 2.5, { width: bw - 8, lineBreak: false });
  doc.restore();
}

export function drawStepCircle(doc: Doc, x: number, y: number, num: string, color = PALETTE.blue): void {
  doc.save();
  doc.circle(x, y, 5.5).fill(color);
  doc.font('Bold').fontSize(6.4).fillColor('#FFFFFF').text(num, x - 5.5, y - 3.3, {
    width: 11,
    align: 'center',
    lineBreak: false,
  });
  doc.restore();
}

export type DiagramId =
  | 'L01_W_ORIGIN'
  | 'L02_FRACTAL_MTF'
  | 'L03_STRUCTURE'
  | 'L03_PULLBACKS'
  | 'L04_FVG_OB_OF'
  | 'L05_PDH_PDL_IFC'
  | 'L06_FIVE_POI'
  | 'L07_ADV_BLOCKS'
  | 'L08_SWING_ITH_BRIDGE'
  | 'L09_BIAS_OLHC_DR'
  | 'L10_KZ_CBDR_OTE'
  | 'L11_FRACTAL_ALGO_ERL'
  | 'L12_DELTA_TOOL01'
  | 'GRAND_SYNTHESIS_FLOW';

export function drawLectureDiagram(
  doc: Doc,
  id: DiagramId,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  switch (id) {
    case 'L01_W_ORIGIN': {
      const b = drawChartBox(doc, x, y, w, h, 'L01 VISUAL: Retail W-Neckline Trap vs Institutional Lower Grey Origin', '03:20 · 04:15');
      const midX = b.cx + b.cw * 0.56;
      doc.save().strokeColor(PALETTE.border).moveTo(midX, b.cy).lineTo(midX, b.cy + b.ch).stroke().restore();

      drawVerdict(doc, b.cx + 4, b.cy, false, 'Neckline Breakout = Trap');
      const nY = b.cy + 40;
      const zY = b.cy + b.ch - 40;
      drawZone(doc, b.cx + 38, zY, b.cw * 0.45, 16, '#E2E8F0', PALETTE.slateBar, 'LOWER GREY ORIGIN (~45,620-650)', PALETTE.text);
      drawHLine(doc, b.cx + 8, midX - 8, nY, PALETTE.bear, 'Retail Neckline (46,015.15)', 'above', true);

      drawPath(doc, [
        [b.cx + 12, b.cy + 20],
        [b.cx + 50, zY + 10],
        [b.cx + 92, nY],
        [b.cx + 132, zY + 6],
        [b.cx + 174, nY - 10],
        [b.cx + 194, nY - 1],
        [b.cx + 225, zY + 20],
      ], PALETTE.text, 1.7);

      drawDot(doc, b.cx + 132, zY + 6, PALETTE.bull, 3.2, '✓ BUY Origin', 6, -12);
      drawDot(doc, b.cx + 194, nY - 1, PALETTE.bear, 3.2, '✗ SL Hunt (45,940)', -26, -12);
      drawVerdict(doc, b.cx + 4, b.cy + b.ch - 14, true, '2nd Bottom Grey Zone = Asli Entry (Small SL)');

      const rx = midX + 10;
      doc.font('Bold').fontSize(7.4).fillColor(PALETTE.text).text('Big Players Order Filling (06:15):', rx, b.cy + 2);
      drawZone(doc, rx, b.cy + 16, b.cw * 0.4 - 6, 38, PALETTE.amberSoft, PALETTE.amber);
      doc.font('MonoBold').fontSize(6.6).fillColor('#92400E').text('SIDEWAYS CONFUSION BOX\n10,000 Cr – 1 Lakh Cr Order Fill\n(Retail SL Hunt + Option Decay)', rx + 6, b.cy + 21, { width: b.cw * 0.4 - 16, lineGap: 1.5 });

      drawPath(doc, [
        [rx + 12, b.cy + b.ch - 18],
        [rx + 54, b.cy + b.ch - 32],
        [rx + 78, b.cy + b.ch - 23],
        [rx + 115, b.cy + b.ch - 46],
        [rx + 138, b.cy + b.ch - 36],
        [rx + 180, b.cy + 68],
      ], PALETTE.bull, 1.6);
      doc.font('MonoBold').fontSize(6.3).fillColor(PALETTE.muted).text('45000 → 45100 → 45150 (Fuel)', rx + 6, b.cy + b.ch - 10);
      break;
    }

    case 'L02_FRACTAL_MTF': {
      const b = drawChartBox(doc, x, y, w, h, 'L02 VISUAL: 1H Candle = 60 x 1m LTF Bars + 14-Day Pullback Trap (E60)', '13:45 · 23:30');
      const div1 = b.cx + 125;
      const div2 = b.cx + 312;
      doc.save().strokeColor(PALETTE.border).moveTo(div1, b.cy).lineTo(div1, b.cy + b.ch).moveTo(div2, b.cy).lineTo(div2, b.cy + b.ch).stroke().restore();

      doc.font('Bold').fontSize(7.1).fillColor(PALETTE.text).text('1H Candle (40,932 → 39,825)', b.cx + 2, b.cy + 1);
      drawCandle(doc, { x: b.cx + 58, h: b.cy + 28, o: b.cy + 46, c: b.cy + b.ch - 32, l: b.cy + b.ch - 20, w: 18, labelTop: '40,932', labelBottom: '39,825' });
      doc.font('Mono').fontSize(6).fillColor(PALETTE.subtle).text('Upper Wick = LTF Retrace', b.cx + 4, b.cy + b.ch - 7);

      doc.font('Bold').fontSize(7.1).fillColor(PALETTE.blue).text('Andar ka 1m LTF Move (Range Inside)', div1 + 8, b.cy + 1);
      drawHLine(doc, div1 + 8, div2 - 8, b.cy + 25, PALETTE.borderDark, '1H High Bound', 'above', true);
      drawHLine(doc, div1 + 8, div2 - 8, b.cy + b.ch - 16, PALETTE.borderDark, '1H Low Target', 'below', true);
      drawZone(doc, div1 + 12, b.cy + 34, 125, 16, '#E2E8F0', PALETTE.slateBar, 'LTF Supply (~40,643)', PALETTE.text);
      drawPath(doc, [
        [div1 + 14, b.cy + 58],
        [div1 + 42, b.cy + 88],
        [div1 + 68, b.cy + 70],
        [div1 + 84, b.cy + 92],
        [div1 + 114, b.cy + 42],
        [div1 + 142, b.cy + 100],
        [div1 + 172, b.cy + b.ch - 18],
      ], PALETTE.bear, 1.6);
      drawDot(doc, div1 + 114, b.cy + 42, PALETTE.bear, 3, 'SELL Tap!', 6, -4);

      doc.font('Bold').fontSize(7.1).fillColor(PALETTE.bear).text('Extended Pullback Image Trap (E60)', div2 + 8, b.cy + 1);
      drawPath(doc, [
        [div2 + 12, b.cy + 26],
        [div2 + 44, b.cy + b.ch - 30],
        [div2 + 70, b.cy + b.ch - 52],
        [div2 + 92, b.cy + b.ch - 38],
        [div2 + 118, b.cy + 58],
        [div2 + 142, b.cy + 42],
        [div2 + 174, b.cy + b.ch - 22],
      ], PALETTE.text, 1.6);
      drawDot(doc, div2 + 142, b.cy + 42, PALETTE.amber, 3, 'Retail "UP" Trap', -66, -11);
      doc.font('MonoBold').fontSize(6.2).fillColor('#9F1239').text('NIFTYBANK 5m: 13d 22h 10m (~14 din)\n757 bars · 1,289 pts (NOT 40 days!)', div2 + 8, b.cy + b.ch - 19);
      break;
    }

    case 'L03_STRUCTURE': {
      const b = drawChartBox(doc, x, y, w, h, 'L03 VISUAL: IDM (Left Only) → HH Confirm → Body-Close BOS vs Wick Sweep → CHoCH', 'L03-R05..R34');
      drawStepCircle(doc, b.cx + 12, b.cy + 6, '1', PALETTE.amber);
      doc.font('Bold').fontSize(6.5).fillColor(PALETTE.text).text('Left IDM Sweep → HH Pakka', b.cx + 21, b.cy + 2.5);
      drawStepCircle(doc, b.cx + 160, b.cy + 6, '2', PALETTE.blue);
      doc.font('Bold').fontSize(6.5).fillColor(PALETTE.text).text('Body Close > Wick → BOS', b.cx + 169, b.cy + 2.5);
      drawStepCircle(doc, b.cx + 318, b.cy + 6, '3', PALETTE.bear);
      doc.font('Bold').fontSize(6.5).fillColor(PALETTE.text).text('HL Toota → CHoCH (Ek Baar)', b.cx + 327, b.cy + 2.5);

      const p0: [number, number] = [b.cx + 14, b.cy + b.ch - 14];
      const p1: [number, number] = [b.cx + 75, b.cy + 52];
      const p2: [number, number] = [b.cx + 108, b.cy + 80];
      const p3: [number, number] = [b.cx + 148, b.cy + 40];
      const p4: [number, number] = [b.cx + 190, b.cy + 94];
      const p5: [number, number] = [b.cx + 238, b.cy + 28];
      const p6: [number, number] = [b.cx + 266, b.cy + 54];
      const p7: [number, number] = [b.cx + 308, b.cy + 20];
      const p8: [number, number] = [b.cx + 350, b.cy + 68];
      const p9: [number, number] = [b.cx + 425, b.cy + b.ch - 12];

      drawHLine(doc, p2[0] - 8, p4[0] + 10, p2[1], PALETTE.amber, '1. IDM (Left)', 'above', true);
      drawHLine(doc, p3[0] - 6, p5[0] - 12, p3[1], PALETTE.blue, 'Prior High (BOS)', 'above', false);
      drawHLine(doc, p5[0] - 8, p7[0] + 15, p5[1] - 2, PALETTE.purple, 'Wick Extreme Shift', 'above', true);
      drawHLine(doc, p4[0] - 8, p9[0] + 12, p4[1], PALETTE.bear, 'HL (CHoCH Point)', 'below', false);

      drawPath(doc, [p0, p1, p2, p3, p4], PALETTE.bull, 1.6);
      drawCandle(doc, { x: p5[0], h: p5[1] - 2, o: p3[1] + 18, c: p3[1] + 7, l: p3[1] + 24, w: 8, color: PALETTE.amber, labelBottom: 'Sweep✗' });
      drawCandle(doc, { x: p7[0], h: p7[1] - 2, o: p3[1] + 10, c: p5[1] - 8, l: p3[1] + 14, w: 8, color: PALETTE.bull, labelTop: 'BOS ✓' });
      drawPath(doc, [p4, [p5[0] - 5, p3[1] + 18], [p6[0], p6[1]], [p7[0] - 5, p3[1] + 10]], PALETTE.bull, 1.2, true);
      drawPath(doc, [p7, p8, p9], PALETTE.bear, 1.6);
      drawDot(doc, p2[0], p2[1], PALETTE.amber, 3);
      drawDot(doc, p3[0], p3[1], PALETTE.bull, 3, 'HH', -17, -6);
      drawDot(doc, p4[0], p4[1], PALETTE.blue, 3, 'HL (Post-BOS)', -16, 11);
      drawDot(doc, b.cx + 394, p4[1], PALETTE.bear, 3.4, 'CHoCH ↓ (Flip)', 6, -4);
      break;
    }

    case 'L03_PULLBACKS': {
      const b = drawChartBox(doc, x, y, w, h, 'L03 VISUAL: All 6 VALID (V1–V6 ✓) vs 3 INVALID (I4–I6 ✗) Pullbacks (E02 · E61)', '1:08:15 · 1:12:20');
      const cols = 3;
      const rows = 3;
      const cellW = b.cw / cols;
      const cellH = b.ch / rows;

      const drawCell = (
        row: number,
        col: number,
        title: string,
        ok: boolean,
        fn: (cx: number, cy: number, cw: number, ch: number) => void
      ) => {
        const rx = b.cx + col * cellW + 2;
        const ry = b.cy + row * cellH + 2;
        const rw = cellW - 4;
        const rh = cellH - 4;
        doc.save();
        doc.roundedRect(rx, ry, rw, rh, 3).fillAndStroke(ok ? '#F0FDF4' : '#FFF1F2', ok ? '#86EFAC' : '#FDA4AF');
        doc.font('Bold').fontSize(6.5).fillColor(ok ? '#065F46' : '#9F1239').text((ok ? '✓ ' : '✗ ') + title, rx + 5, ry + 3, { width: rw - 10, lineBreak: false, ellipsis: true });
        doc.restore();
        fn(rx + 6, ry + 20, rw - 12, rh - 24);
      };

      drawCell(0, 0, 'V1: 4-Bar Standard', true, (cx, cy, cw, ch) => {
        drawCandle(doc, { x: cx + 22, h: cy + ch - 28, o: cy + ch - 6, c: cy + ch - 24, l: cy + ch - 2, w: 6 });
        drawCandle(doc, { x: cx + 48, h: cy + 12, o: cy + ch - 14, c: cy + 16, l: cy + ch - 12, w: 6, labelBottom: 'C2' });
        drawHLine(doc, cx + 42, cx + 115, cy + 12, PALETTE.blue, '', 'above', true);
        drawHLine(doc, cx + 42, cx + 86, cy + ch - 12, PALETTE.amber, '', 'below', true);
        drawCandle(doc, { x: cx + 74, h: cy + 15, o: cy + 19, c: cy + ch - 10, l: cy + ch - 5, w: 6, labelBottom: 'C3' });
        drawCandle(doc, { x: cx + 102, h: cy + 2, o: cy + ch - 14, c: cy + 6, l: cy + ch - 11, w: 6, labelBottom: 'C4✓' });
      });

      drawCell(0, 1, 'V2: Outside / Engulfing Bar', true, (cx, cy, cw, ch) => {
        drawCandle(doc, { x: cx + 22, h: cy + ch - 26, o: cy + ch - 6, c: cy + ch - 22, l: cy + ch - 2, w: 6 });
        drawCandle(doc, { x: cx + 50, h: cy + 14, o: cy + ch - 14, c: cy + 18, l: cy + ch - 12, w: 6, labelBottom: 'C2' });
        drawCandle(doc, { x: cx + 78, h: cy + 8, o: cy + 16, c: cy + ch - 10, l: cy + ch - 4, w: 7, labelBottom: 'C3' });
        drawHLine(doc, cx + 72, cx + 120, cy + 8, PALETTE.blue, '', 'above', true);
        drawCandle(doc, { x: cx + 106, h: cy + 1, o: cy + ch - 14, c: cy + 4, l: cy + ch - 12, w: 6, labelBottom: 'C4✓' });
      });

      drawCell(0, 2, 'V3: Inside → C4 Low → C5 Close', true, (cx, cy, cw, ch) => {
        drawCandle(doc, { x: cx + 22, h: cy + 12, o: cy + ch - 14, c: cy + 16, l: cy + ch - 10, w: 7, labelBottom: 'M' });
        drawHLine(doc, cx + 16, cx + 118, cy + 12, PALETTE.blue, '', 'above', true);
        drawHLine(doc, cx + 16, cx + 102, cy + ch - 10, PALETTE.amber, '', 'below', true);
        drawCandle(doc, { x: cx + 48, h: cy + 17, o: cy + 21, c: cy + ch - 17, l: cy + ch - 13, w: 5, color: PALETTE.slateBar, labelBottom: 'In' });
        drawCandle(doc, { x: cx + 74, h: cy + 15, o: cy + 19, c: cy + ch - 12, l: cy + ch - 3, w: 6, labelBottom: 'C4' });
        drawCandle(doc, { x: cx + 104, h: cy + 2, o: cy + ch - 12, c: cy + 5, l: cy + ch - 10, w: 6, labelBottom: 'C5✓' });
      });

      drawCell(1, 0, 'V4: Single Bar Sweep + Close', true, (cx, cy, cw, ch) => {
        drawCandle(doc, { x: cx + 30, h: cy + 15, o: cy + ch - 14, c: cy + 19, l: cy + ch - 12, w: 7, labelBottom: 'C3' });
        drawHLine(doc, cx + 24, cx + 102, cy + 15, PALETTE.blue, 'C3 H', 'above', true);
        drawHLine(doc, cx + 24, cx + 84, cy + ch - 12, PALETTE.amber, '', 'below', true);
        drawCandle(doc, { x: cx + 72, h: cy + 3, o: cy + ch - 16, c: cy + 7, l: cy + ch - 2, w: 7, labelBottom: 'C4✓' });
      });

      drawCell(1, 1, 'V5 (E02): Sweep MOTHER Low', true, (cx, cy, cw, ch) => {
        drawCandle(doc, { x: cx + 26, h: cy + 14, o: cy + ch - 14, c: cy + 18, l: cy + ch - 10, w: 7, labelBottom: 'M' });
        drawHLine(doc, cx + 20, cx + 115, cy + 14, PALETTE.blue, 'M High', 'above', true);
        drawHLine(doc, cx + 20, cx + 102, cy + ch - 10, PALETTE.amber, '', 'below', true);
        drawCandle(doc, { x: cx + 56, h: cy + 19, o: cy + 22, c: cy + ch - 17, l: cy + ch - 14, w: 5, color: PALETTE.slateBar, labelBottom: 'In' });
        drawCandle(doc, { x: cx + 88, h: cy + 3, o: cy + ch - 12, c: cy + 7, l: cy + ch - 2, w: 7, labelBottom: 'C4✓' });
      });

      drawCell(1, 2, 'V6 (E61): C4<C3L, C5 Close>C3H', true, (cx, cy, cw, ch) => {
        drawCandle(doc, { x: cx + 18, h: cy + ch - 24, o: cy + ch - 6, c: cy + ch - 20, l: cy + ch - 2, w: 6 });
        drawCandle(doc, { x: cx + 44, h: cy + 14, o: cy + ch - 14, c: cy + 18, l: cy + ch - 12, w: 6, labelBottom: 'C3' });
        drawHLine(doc, cx + 38, cx + 116, cy + 14, PALETTE.blue, 'C3 H', 'above', true);
        drawCandle(doc, { x: cx + 72, h: cy + 17, o: cy + 19, c: cy + ch - 7, l: cy + ch - 5, w: 6, labelBottom: 'C4' });
        drawCandle(doc, { x: cx + 100, h: cy + 3, o: cy + ch - 10, c: cy + 6, l: cy + ch - 1, w: 7, labelBottom: 'C5✓' });
      });

      drawCell(2, 0, 'I4 (E02): Only Inner Low Broken', false, (cx, cy, cw, ch) => {
        drawCandle(doc, { x: cx + 24, h: cy + 10, o: cy + ch - 12, c: cy + 14, l: cy + ch - 8, w: 7, labelBottom: 'M' });
        drawHLine(doc, cx + 18, cx + 120, cy + ch - 8, PALETTE.bear, 'M Low Safe', 'below', false);
        drawCandle(doc, { x: cx + 56, h: cy + 17, o: cy + 21, c: cy + ch - 17, l: cy + ch - 14, w: 5, color: PALETTE.slateBar, labelBottom: 'In' });
        drawCandle(doc, { x: cx + 88, h: cy + 4, o: cy + ch - 18, c: cy + 7, l: cy + ch - 11, w: 6, labelBottom: 'C4✗' });
      });

      drawCell(2, 1, 'I5: Touch Low Only (No Break)', false, (cx, cy, cw, ch) => {
        drawCandle(doc, { x: cx + 28, h: cy + 14, o: cy + ch - 12, c: cy + 18, l: cy + ch - 8, w: 7, labelBottom: 'C2' });
        drawHLine(doc, cx + 22, cx + 115, cy + ch - 8, PALETTE.bear, 'Equal Low', 'below', true);
        drawCandle(doc, { x: cx + 62, h: cy + 18, o: cy + 22, c: cy + ch - 10, l: cy + ch - 8, w: 6 });
        drawCandle(doc, { x: cx + 92, h: cy + 4, o: cy + ch - 12, c: cy + 8, l: cy + ch - 10, w: 6, labelBottom: '✗' });
      });

      drawCell(2, 2, 'I6: Low Broken, No Body > High', false, (cx, cy, cw, ch) => {
        drawCandle(doc, { x: cx + 28, h: cy + 12, o: cy + ch - 14, c: cy + 16, l: cy + ch - 12, w: 7, labelBottom: 'C2' });
        drawHLine(doc, cx + 22, cx + 115, cy + 12, PALETTE.bear, 'Wick Only', 'above', true);
        drawCandle(doc, { x: cx + 62, h: cy + 8, o: cy + 19, c: cy + ch - 10, l: cy + ch - 4, w: 6 });
        drawCandle(doc, { x: cx + 94, h: cy + 6, o: cy + ch - 16, c: cy + 15, l: cy + ch - 12, w: 6, labelBottom: '✗' });
      });
      break;
    }

    case 'L04_FVG_OB_OF': {
      const b = drawChartBox(doc, x, y, w, h, 'L04 VISUAL: FVG Gap + OB Shifting + Multiple OBs + Order Flow + Refined OB', 'L04-F03..R05');
      const d1 = b.cx + b.cw * 0.32;
      const d2 = b.cx + b.cw * 0.67;
      doc.save().strokeColor(PALETTE.border).moveTo(d1, b.cy).lineTo(d1, b.cy + b.ch).moveTo(d2, b.cy).lineTo(d2, b.cy + b.ch).stroke().restore();

      doc.font('Bold').fontSize(7).fillColor(PALETTE.bull).text('A) Bullish FVG (C1 H ↔ C3 L)', b.cx + 2, b.cy + 1);
      drawCandle(doc, { x: b.cx + 22, h: b.cy + b.ch - 48, o: b.cy + b.ch - 14, c: b.cy + b.ch - 40, l: b.cy + b.ch - 10, w: 8, labelBottom: 'C1' });
      drawCandle(doc, { x: b.cx + 46, h: b.cy + 34, o: b.cy + b.ch - 42, c: b.cy + 40, l: b.cy + b.ch - 44, w: 8, labelTop: 'C2' });
      drawCandle(doc, { x: b.cx + 70, h: b.cy + 22, o: b.cy + 40, c: b.cy + 26, l: b.cy + 48, w: 8, labelTop: 'C3' });
      drawZone(doc, b.cx + 18, b.cy + 48, 60, b.ch - 96, PALETTE.cyanSoft, PALETTE.cyan, 'FVG ✓');
      drawVerdict(doc, b.cx + 4, b.cy + b.ch - 14, false, 'C1 & C3 Touch = NO FVG');

      doc.font('Bold').fontSize(7).fillColor(PALETTE.blue).text('B) Search Zone: IDM ↔ HL', d1 + 6, b.cy + 1);
      drawHLine(doc, d1 + 8, d2 - 8, b.cy + 24, PALETTE.amber, 'IDM (Nearest Left)', 'above', true);
      drawZone(doc, d1 + 10, b.cy + 34, b.cw * 0.31, 16, PALETTE.bullSoft, PALETTE.bull, 'OB #1 Decisional ✓', '#065F46');
      drawZone(doc, d1 + 10, b.cy + 62, b.cw * 0.31, 14, PALETTE.bearSoft, PALETTE.bear, 'Middle OB → SKIP ✗', '#9F1239', true);
      drawZone(doc, d1 + 10, b.cy + b.ch - 26, b.cw * 0.31, 16, PALETTE.bullSoft, PALETTE.bull, 'OB #2 Extreme (CHoCH) ✓', '#065F46');
      doc.font('Mono').fontSize(5.9).fillColor(PALETTE.muted).text('No FVG? Shift next bar · Color Irrelevant', d1 + 6, b.cy + b.ch - 7);

      doc.font('Bold').fontSize(7).fillColor(PALETTE.purple).text('C) Order Flow & Refined OB', d2 + 6, b.cy + 1);
      drawZone(doc, d2 + 8, b.cy + 24, b.cw * 0.29, 20, PALETTE.bearSoft, PALETTE.bear, 'Tapped OF ✗ (Skip)', '#9F1239', true);
      drawZone(doc, d2 + 8, b.cy + 56, b.cw * 0.29, 22, PALETTE.cyanSoft, PALETTE.cyan, 'Untapped OF ✓ (Valid)', '#0E7490');
      doc.font('Bold').fontSize(6.8).fillColor(PALETTE.text).text('Refined OB (LTF 135→30pt):', d2 + 8, b.cy + b.ch - 36);
      doc.font('Regular').fontSize(6.6).fillColor(PALETTE.muted).text('• Wick sweep → Wick Zone\n• Body break → 50% Body Open', d2 + 8, b.cy + b.ch - 24);
      break;
    }

    case 'L05_PDH_PDL_IFC': {
      const b = drawChartBox(doc, x, y, w, h, 'L05 VISUAL: PDH/PDL 4 Cases + Post-CHoCH 1st Historical OB + IFC Sweeps', 'E13 · E20 · E63');
      const mid = b.cx + b.cw * 0.49;
      doc.save().strokeColor(PALETTE.border).moveTo(mid, b.cy).lineTo(mid, b.cy + b.ch).stroke().restore();

      doc.font('Bold').fontSize(6.9).fillColor(PALETTE.text).text('A) 4 PDH/PDL Cases (1st Left Swing = CHoCH):', b.cx + 2, b.cy + 1);
      const cw = (mid - b.cx - 12) / 2;
      const ch = (b.ch - 24) / 2;
      const cases = [
        { t: '1. UP + PDL Grab', d: 'Target: PDH (R:R 18.68!)', c: PALETTE.bull },
        { t: '2. UP + PDH Grab', d: 'Short Counter → LTF PoI → UP', c: PALETTE.amber },
        { t: '3. DOWN + PDH Grab', d: 'Target: PDL', c: PALETTE.bear },
        { t: '4. DOWN + PDL Grab', d: 'Counter → LTF PoI → DOWN', c: PALETTE.amber },
      ];
      cases.forEach((cs, idx) => {
        const rx = b.cx + (idx % 2) * (cw + 4);
        const ry = b.cy + 18 + Math.floor(idx / 2) * (ch + 4);
        doc.save().roundedRect(rx, ry, cw, ch, 3).fillAndStroke('#F8FAFC', PALETTE.border).restore();
        doc.font('Bold').fontSize(6.6).fillColor(cs.c).text(cs.t, rx + 5, ry + 5);
        doc.font('Regular').fontSize(6.4).fillColor(PALETTE.text).text(cs.d, rx + 5, ry + 17, { width: cw - 10 });
      });

      const rx = mid + 8;
      doc.font('Bold').fontSize(6.9).fillColor(PALETTE.blue).text('B) Post-CHoCH Prior-Left 1st OB Launch (E20) & IFC', rx, b.cy + 1);
      drawZone(doc, rx + 4, b.cy + 24, 92, 18, '#E2E8F0', PALETTE.slateBar, 'Prior-Left 1st OB (30m)', PALETTE.text);
      drawPath(doc, [
        [rx + 18, b.cy + 40],
        [rx + 55, b.cy + b.ch - 18],
        [rx + 90, b.cy + 58],
        [rx + 115, b.cy + b.ch - 28],
        [rx + 150, b.cy + 34],
        [rx + 172, b.cy + 54],
        [rx + 186, b.cy + 43],
        [rx + 225, b.cy + b.ch - 14],
      ], PALETTE.text, 1.5);
      drawDot(doc, rx + 150, b.cy + 34, PALETTE.bear, 3.2, '1st Hist OB (SELL 28.91R)', -20, -12);
      drawDot(doc, rx + 186, b.cy + 43, PALETTE.purple, 2.8, '1m CHoCH', 5, -4);
      doc.font('MonoBold').fontSize(6).fillColor(PALETTE.amber).text('IFC ("IFSC") BOS Sweep → Counter | CHoCH Sweep → Continuation', rx + 2, b.cy + b.ch - 8);
      break;
    }

    case 'L06_FIVE_POI': {
      const b = drawChartBox(doc, x, y, w, h, 'L06 VISUAL: 5 PoIs Hierarchy + Fake Trap vs True Haathi Displacement + VI', 'E24 · E26 · E27');
      const mid = b.cx + b.cw * 0.54;
      doc.save().strokeColor(PALETTE.border).moveTo(mid, b.cy).lineTo(mid, b.cy + b.ch).stroke().restore();

      const items = [
        { s: '1. IDM Sweep — 50% risky if OB left | 95-100% if zero OB', c: PALETTE.amberSoft, b: PALETTE.amber },
        { s: '2. First OB — Direct 2nd-candle 1m rejection VALID (E24)', c: PALETTE.bullSoft, b: PALETTE.bull },
        { s: '✗ Middle OBs — SKIP ALL MIDDLE OBs! (No-Trade Zone)', c: PALETTE.bearSoft, b: PALETTE.bear },
        { s: '3. Extreme OB — ≥90% Win Prob (CHoCH adjacent)', c: PALETTE.bullSoft, b: PALETTE.bull },
        { s: '4. BOS Sweep (Counter/EQH) | 5. CHoCH Sweep (~90%)', c: PALETTE.blueSoft, b: PALETTE.blue },
      ];
      items.forEach((it, idx) => {
        const ry = b.cy + 3 + idx * 24;
        drawZone(doc, b.cx + 4, ry, mid - b.cx - 12, 20, it.c, it.b, it.s, PALETTE.text, it.s.startsWith('✗'));
      });

      const rx = mid + 8;
      doc.font('Bold').fontSize(7).fillColor(PALETTE.text).text('Displacement Filter & Volume Imbalance (V01):', rx, b.cy + 1);
      drawPath(doc, [[rx + 10, b.cy + 58], [rx + 28, b.cy + 42], [rx + 46, b.cy + 48], [rx + 65, b.cy + 34], [rx + 84, b.cy + 62]], PALETTE.bear, 1.4, true);
      drawVerdict(doc, rx + 4, b.cy + 16, false, 'Slow No-FVG = Trap');
      drawPath(doc, [[rx + 102, b.cy + 68], [rx + 132, b.cy + 18]], PALETTE.bull, 2.2);
      drawVerdict(doc, rx + 104, b.cy + 16, true, 'Haathi FVG+MSS (SL=LDP)');

      doc.font('Bold').fontSize(6.6).fillColor(PALETTE.purple).text('Volume Imbalance (Body Gap, Wicks Overlap):', rx + 4, b.cy + 78);
      drawCandle(doc, { x: rx + 26, h: b.cy + b.ch - 32, o: b.cy + b.ch - 6, c: b.cy + b.ch - 24, l: b.cy + b.ch - 4, w: 8 });
      drawCandle(doc, { x: rx + 50, h: b.cy + b.ch - 46, o: b.cy + b.ch - 32, c: b.cy + b.ch - 43, l: b.cy + b.ch - 29, w: 8 });
      drawZone(doc, rx + 18, b.cy + b.ch - 32, 40, 8, PALETTE.purpleSoft, PALETTE.purple);
      doc.font('MonoBold').fontSize(6.3).fillColor(PALETTE.purple).text('VI Body Gap (47,590–595)', rx + 64, b.cy + b.ch - 31);
      break;
    }

    case 'L07_ADV_BLOCKS': {
      const b = drawChartBox(doc, x, y, w, h, 'L07 VISUAL: Mitigation (LH Safe) vs Breaker (BSL→SSL) vs Rejection vs Reclaim', 'E28..E34');
      const cw = (b.cw - 9) / 4;
      const panels = [
        { t: '1. Adv OB & Overlap (E28)', bg: '#F8FAFC' },
        { t: '2. Mitigation (LH Safe, E29)', bg: '#F0FDF4' },
        { t: '3. Breaker (BSL→SSL, E30)', bg: '#FEF2F2' },
        { t: '4. Reclaim & RB (E33)', bg: '#EFF6FF' },
      ];
      panels.forEach((p, idx) => {
        const px = b.cx + idx * (cw + 3);
        doc.save().roundedRect(px, b.cy, cw, b.ch, 3).fillAndStroke(p.bg, PALETTE.border).restore();
        doc.font('Bold').fontSize(6.5).fillColor(PALETTE.text).text(p.t, px + 4, b.cy + 4, { width: cw - 8 });
      });

      const p1 = b.cx;
      drawCandle(doc, { x: p1 + 22, h: b.cy + 26, o: b.cy + 50, c: b.cy + 30, l: b.cy + 58, w: 8, color: PALETTE.bull });
      drawZone(doc, p1 + 32, b.cy + 48, cw - 38, 22, PALETTE.cyanSoft, PALETTE.cyan, 'Wick+FVG ✓');
      drawHLine(doc, p1 + 8, p1 + cw - 8, b.cy + 40, PALETTE.amber, '50% MT Gate', 'above', true);
      doc.font('Regular').fontSize(6.1).fillColor(PALETTE.muted).text('Body > MT = Invalid\nInside bar = Same group', p1 + 5, b.cy + b.ch - 22, { width: cw - 10 });

      const p2 = b.cx + cw + 3;
      drawPath(doc, [
        [p2 + 8, b.cy + 65],
        [p2 + 26, b.cy + 32],
        [p2 + 44, b.cy + 58],
        [p2 + 64, b.cy + 42],
        [p2 + 84, b.cy + 94],
        [p2 + 100, b.cy + 60],
        [p2 + 114, b.cy + 105],
      ], PALETTE.bear, 1.5);
      drawZone(doc, p2 + 30, b.cy + 54, cw - 36, 12, PALETTE.purpleSoft, PALETTE.purple, 'MB+FVG Unicorn');
      drawDot(doc, p2 + 64, b.cy + 42, PALETTE.bull, 2.5, 'LH Safe', -10, -10);

      const p3 = b.cx + (cw + 3) * 2;
      drawHLine(doc, p3 + 10, p3 + cw - 10, b.cy + 34, PALETTE.amber, 'BSL Swept', 'above', true);
      drawPath(doc, [
        [p3 + 8, b.cy + 70],
        [p3 + 26, b.cy + 38],
        [p3 + 42, b.cy + 58],
        [p3 + 58, b.cy + 26],
        [p3 + 78, b.cy + 95],
        [p3 + 96, b.cy + 58],
        [p3 + 112, b.cy + 106],
      ], PALETTE.bear, 1.5);
      drawZone(doc, p3 + 28, b.cy + 52, cw - 34, 12, PALETTE.bearSoft, PALETTE.bear, 'Bear Breaker (-BB)');
      doc.font('Mono').fontSize(5.8).fillColor(PALETTE.muted).text('Bull BB = SSL→BSL (E30)', p3 + 5, b.cy + b.ch - 10);

      const p4 = b.cx + (cw + 3) * 3;
      drawPath(doc, [
        [p4 + 8, b.cy + 42],
        [p4 + 26, b.cy + 76],
        [p4 + 44, b.cy + 56],
        [p4 + 60, b.cy + 86],
        [p4 + 78, b.cy + 32],
        [p4 + 94, b.cy + 62],
        [p4 + 112, b.cy + 24],
      ], PALETTE.bull, 1.5);
      drawZone(doc, p4 + 16, b.cy + 66, cw - 24, 12, PALETTE.bullSoft, PALETTE.bull, 'Left Low = BUY Reclaim');
      doc.font('Regular').fontSize(6).fillColor(PALETTE.muted).text('RB: ≥2 LTF wicks, Body ≤50% MT\nSELL Reclaim = Left High OBs', p4 + 5, b.cy + b.ch - 22, { width: cw - 10 });
      break;
    }

    case 'L08_SWING_ITH_BRIDGE': {
      const b = drawChartBox(doc, x, y, w, h, 'L08 VISUAL: 3-Candle Swing (E35) + ITH/ITL Safe Trail (E36) + Fractal Bridge (E37)', 'L08-S01..F04');
      const d1 = b.cx + b.cw * 0.34;
      doc.save().strokeColor(PALETTE.border).moveTo(d1, b.cy).lineTo(d1, b.cy + b.ch).stroke().restore();

      doc.font('Bold').fontSize(7).fillColor(PALETTE.text).text('3-Candle Swing & BPR:', b.cx + 2, b.cy + 1);
      drawCandle(doc, { x: b.cx + 22, h: b.cy + 40, o: b.cy + 65, c: b.cy + 44, l: b.cy + 70, w: 7 });
      drawCandle(doc, { x: b.cx + 42, h: b.cy + 24, o: b.cy + 46, c: b.cy + 28, l: b.cy + 52, w: 8, color: PALETTE.bull, labelTop: 'Mid✓' });
      drawCandle(doc, { x: b.cx + 62, h: b.cy + 38, o: b.cy + 42, c: b.cy + 66, l: b.cy + 72, w: 7 });

      drawCandle(doc, { x: b.cx + 104, h: b.cy + 24, o: b.cy + 70, c: b.cy + 28, l: b.cy + 74, w: 8, labelTop: 'M' });
      drawCandle(doc, { x: b.cx + 124, h: b.cy + 34, o: b.cy + 56, c: b.cy + 38, l: b.cy + 62, w: 6, color: PALETTE.slateBar, labelTop: 'In✗' });
      drawCandle(doc, { x: b.cx + 144, h: b.cy + 30, o: b.cy + 40, c: b.cy + 64, l: b.cy + 68, w: 7 });
      doc.font('Mono').fontSize(6.1).fillColor(PALETTE.bear).text('Inside bar strictly excluded (S02)', b.cx + 4, b.cy + b.ch - 22);
      doc.font('MonoBold').fontSize(6.1).fillColor(PALETTE.purple).text('BPR = Clean overlap Left & Right FVG', b.cx + 4, b.cy + b.ch - 10);

      const rx = d1 + 8;
      doc.font('Bold').fontSize(6.9).fillColor(PALETTE.blue).text('BULLISH BIAS: ITH MUST BREAK · ITL & STL SAFE (SL Trail below STL)', rx, b.cy + 1);
      drawPath(doc, [
        [rx + 12, b.cy + b.ch - 26],
        [rx + 56, b.cy + 36],
        [rx + 96, b.cy + b.ch - 36],
        [rx + 132, b.cy + 56],
        [rx + 162, b.cy + b.ch - 44],
        [rx + 215, b.cy + 22],
        [rx + 270, b.cy + 50],
      ], PALETTE.bull, 1.6);
      drawHLine(doc, rx + 48, rx + 230, b.cy + 36, PALETTE.bull, 'ITH Must Break ✓', 'above', true);
      drawDot(doc, rx + 96, b.cy + b.ch - 36, PALETTE.blue, 3, 'ITL SAFE', -15, 5);
      drawDot(doc, rx + 162, b.cy + b.ch - 44, PALETTE.amber, 3, 'STL (SL Trail)', -18, 5);

      drawZone(doc, rx + 4, b.cy + b.ch - 17, b.cw * 0.62, 16, PALETTE.blueSoft, PALETTE.blue, 'BRIDGE (E37): Uptrend HTF STL = LTF ITL (15m=1m) | Down HTF STH = LTF ITH');
      break;
    }

    case 'L09_BIAS_OLHC_DR': {
      const b = drawChartBox(doc, x, y, w, h, 'L09 VISUAL: OLHC/OHLC (D1/W1/MN1, E42) + Bullish BSL→SSL DR + EQ 0.5 Tap', 'E42 · E44 · E46');
      const mid = b.cx + b.cw * 0.48;
      doc.save().strokeColor(PALETTE.border).moveTo(mid, b.cy).lineTo(mid, b.cy + b.ch).stroke().restore();

      doc.font('Bold').fontSize(6.7).fillColor(PALETTE.bull).text('OLHC (Bull): BUY ≤ Open', b.cx + 4, b.cy + 1);
      drawCandle(doc, { x: b.cx + 38, o: b.cy + 66, l: b.cy + 94, h: b.cy + 20, c: b.cy + 28, w: 12 });
      drawDot(doc, b.cx + 38, b.cy + 66, PALETTE.text, 2.3, 'O', -10, -4);
      drawDot(doc, b.cx + 38, b.cy + 94, PALETTE.bull, 2.3, 'L (BUY)', 8, -4);
      drawDot(doc, b.cx + 38, b.cy + 20, PALETTE.bull, 2.3, 'H', 8, -4);

      const ox = b.cx + 124;
      doc.font('Bold').fontSize(6.7).fillColor(PALETTE.bear).text('OHLC (Bear): SELL ≥ Open', ox, b.cy + 1);
      drawCandle(doc, { x: ox + 32, o: b.cy + 42, h: b.cy + 18, l: b.cy + 94, c: b.cy + 86, w: 12 });
      drawDot(doc, ox + 32, b.cy + 42, PALETTE.text, 2.3, 'O', -10, -4);
      drawDot(doc, ox + 32, b.cy + 18, PALETTE.bear, 2.3, 'H (SELL)', 8, -4);
      drawDot(doc, ox + 32, b.cy + 94, PALETTE.bear, 2.3, 'L', 8, -4);
      doc.font('MonoBold').fontSize(5.9).fillColor(PALETTE.muted).text('Body Close > PDH/PDL = CONTINUATION (Not Reversal)', b.cx + 4, b.cy + b.ch - 8);

      const rx = mid + 8;
      doc.font('Bold').fontSize(6.7).fillColor(PALETTE.text).text('DR (BSL→SSL Still Bullish if Monthly UP) & EQ 0.5 (E46)', rx, b.cy + 1);
      drawHLine(doc, rx + 8, rx + b.cw * 0.47, b.cy + 24, PALETTE.bear, '1.0 High (BSL)', 'above', false);
      drawHLine(doc, rx + 8, rx + b.cw * 0.47, b.cy + 62, PALETTE.amber, '0.5 EQ (XAUUSD 1D 1,980.798)', 'above', true);
      drawHLine(doc, rx + 8, rx + b.cw * 0.47, b.cy + b.ch - 18, PALETTE.bull, '0.0 Low (SSL)', 'below', false);
      drawPath(doc, [
        [rx + 14, b.cy + 74],
        [rx + 50, b.cy + 20],
        [rx + 96, b.cy + b.ch - 14],
        [rx + 146, b.cy + 45],
        [rx + 182, b.cy + 62],
        [rx + 225, b.cy + 16],
      ], PALETTE.text, 1.5);
      drawDot(doc, rx + 182, b.cy + 62, PALETTE.blue, 3.2, 'EQ Tap ✓', 6, 4);
      break;
    }

    case 'L10_KZ_CBDR_OTE': {
      const b = drawChartBox(doc, x, y, w, h, 'L10 VISUAL: NY UTC-4 Killzones (E49) + Bearish CBDR (E48) + OTE 0.618–0.79', 'E48 · E49 · E69');
      const mid = b.cx + b.cw * 0.53;
      doc.save().strokeColor(PALETTE.border).moveTo(mid, b.cy).lineTo(mid, b.cy + b.ch).stroke().restore();

      doc.font('Bold').fontSize(6.9).fillColor(PALETTE.text).text('Forex Killzones (NY UTC-4 · 12h Scale) & 3:30-8:', b.cx + 2, b.cy + 1);
      const kzs = [
        { s: '3:30–8 PM: PoI inside; Asian 8PM+ tap + 1m MSS', bg: PALETTE.cyanSoft, br: PALETTE.cyan },
        { s: 'Asian 20:00–00:00 (5:30 AM IST) | CBDR 14-20 Box', bg: '#F1F5F9', br: PALETTE.slateBar },
        { s: 'London 02:00–05:00 NY | Daily Manipulation Swing', bg: PALETTE.blueSoft, br: PALETTE.blue },
        { s: 'NY 07:00–12:00 NY (LC 10-12) · USD Red-Folder News!', bg: PALETTE.bullSoft, br: PALETTE.bull },
      ];
      kzs.forEach((kz, i) => {
        drawZone(doc, b.cx + 4, b.cy + 16 + i * 24, mid - b.cx - 12, 20, kz.bg, kz.br, kz.s, PALETTE.text);
      });

      const rx = mid + 8;
      doc.font('Bold').fontSize(6.9).fillColor(PALETTE.bear).text('Bearish CBDR (E48: Asian HIGH Swept) + OTE', rx, b.cy + 1);
      drawZone(doc, rx + 8, b.cy + 34, 85, 36, PALETTE.amberSoft, PALETTE.amber, 'CBDR / Asian Box', '#92400E');
      drawHLine(doc, rx + 8, rx + 145, b.cy + 34, PALETTE.bear, 'Asian HIGH Swept ✓', 'above', true);
      drawHLine(doc, rx + 8, rx + 145, b.cy + 70, PALETTE.blue, 'Asian LOW (Hold first!)', 'below', true);
      drawPath(doc, [[rx + 18, b.cy + 58], [rx + 60, b.cy + 42], [rx + 96, b.cy + 26], [rx + 138, b.cy + 92]], PALETTE.bear, 1.6);
      doc.font('MonoBold').fontSize(6.1).fillColor(PALETTE.text).text('STD-1 → STD-2 (High Hits) → STD-3/4 (1 Bias Only)', rx + 4, b.cy + b.ch - 22);
      doc.font('MonoBold').fontSize(6.1).fillColor(PALETTE.blue).text('OTE: 0.618 · 0.705 · 0.79 (1H Body-to-Body vs Judas)', rx + 4, b.cy + b.ch - 10);
      break;
    }

    case 'L11_FRACTAL_ALGO_ERL': {
      const b = drawChartBox(doc, x, y, w, h, 'L11 VISUAL: 3-Tier Matrix + H4/H1 Reset Algo + H1→15m Bridge (E55) + IRL→ERL', 'L11-F01..L05');
      const mid = b.cx + b.cw * 0.5;
      doc.save().strokeColor(PALETTE.border).moveTo(mid, b.cy).lineTo(mid, b.cy + b.ch).stroke().restore();

      doc.font('Bold').fontSize(6.9).fillColor(PALETTE.blue).text('3-Tier Matrix & Bottom-Up Spike Reset:', b.cx + 2, b.cy + 1);
      drawZone(doc, b.cx + 6, b.cy + 18, mid - b.cx - 14, 22, PALETTE.purpleSoft, PALETTE.purple, 'Tier 1: W1/D1 = Destination (BOSS! Scale Filter)', PALETTE.text);
      drawZone(doc, b.cx + 6, b.cy + 44, mid - b.cx - 14, 24, PALETTE.blueSoft, PALETTE.blue, 'Tier 2: H4/H1 = Reset Gate (Pullback/Cont Reset)', PALETTE.text);
      drawZone(doc, b.cx + 6, b.cy + 72, mid - b.cx - 14, 22, PALETTE.bullSoft, PALETTE.bull, 'Tier 3: M15/M5/M1 = Algo 1 (1m→1H) T+1 Spike TP', PALETTE.text);
      doc.font('MonoBold').fontSize(6).fillColor(PALETTE.amber).text('Major 0/0.5/1 (E54): >EQ ALWAYS Premium, <EQ Discount', b.cx + 4, b.cy + b.ch - 10);

      const rx = mid + 8;
      doc.font('Bold').fontSize(6.9).fillColor(PALETTE.text).text('IRL (M1-M30) → ERL (H1/H4) + H1→15m Bridge:', rx, b.cy + 1);
      drawHLine(doc, rx + 8, rx + b.cw * 0.45, b.cy + 22, PALETTE.blue, 'ERL Target (H1/H4 High)', 'above', false);
      drawHLine(doc, rx + 8, rx + b.cw * 0.45, b.cy + b.ch - 26, PALETTE.amber, 'IRL (M15/M5 Low)', 'above', true);
      drawPath(doc, [
        [rx + 14, b.cy + 74],
        [rx + 46, b.cy + 44],
        [rx + 88, b.cy + b.ch - 18],
        [rx + 125, b.cy + 50],
        [rx + 150, b.cy + 64],
        [rx + 195, b.cy + 16],
      ], PALETTE.bull, 1.6);
      drawDot(doc, rx + 88, b.cy + b.ch - 18, PALETTE.amber, 3, '1. IRL Sweep', 6, -4);
      drawDot(doc, rx + 195, b.cy + 16, PALETTE.bull, 3, '2. ERL Hit ✓', -46, 5);
      doc.font('Regular').fontSize(6.1).fillColor(PALETTE.muted).text('Slow ≥50% Overlapping Retrace = Adv IDM (Breaks cleanly)', rx + 4, b.cy + b.ch - 8);
      break;
    }

    case 'L12_DELTA_TOOL01': {
      const b = drawChartBox(doc, x, y, w, h, 'L12 VISUAL: Candle Net Delta Table (E59) + GUARDEER PRIME Tool 01 Fort (E71)', '03:00 · 1:33:00');
      const d1 = b.cx + b.cw * 0.36;
      doc.save().strokeColor(PALETTE.border).moveTo(d1, b.cy).lineTo(d1, b.cy + b.ch).stroke().restore();

      doc.font('Bold').fontSize(6.9).fillColor(PALETTE.text).text('Ask/Buy − Bid/Sell = Net Delta:', b.cx + 2, b.cy + 1);
      drawZone(doc, b.cx + 4, b.cy + 16, d1 - b.cx - 12, 84, PALETTE.cyanSoft, PALETTE.cyan);
      doc.font('MonoBold').fontSize(6.3).fillColor(PALETTE.text).text('PRICE   ASK/BUY   BID/SELL   DELTA', b.cx + 10, b.cy + 21);
      doc.font('Mono').fontSize(6.5).fillColor(PALETTE.text).text(
        '4301     800       300      +500\n4300     600       400      +200\n4299     300       700      -400\n4298     200       900      -700',
        b.cx + 10,
        b.cy + 34,
        { lineGap: 2.5 }
      );
      doc.font('MonoBold').fontSize(6.4).fillColor(PALETTE.bear).text('Total: 1900 − 2300 = −400 (Bearish)', b.cx + 8, b.cy + 86);
      doc.font('Regular').fontSize(6.1).fillColor(PALETTE.muted).text('Absorption: +Delta par price upar na jaye!', b.cx + 4, b.cy + b.ch - 10);

      const rx = d1 + 8;
      doc.font('Bold').fontSize(6.9).fillColor(PALETTE.blue).text('GUARDEER PRIME Tool 01 — 3-Chart Confirm & Pattern 5A Trap:', rx, b.cy + 1);
      drawZone(doc, rx + 4, b.cy + 16, b.cw * 0.61, 40, '#F8FAFC', PALETTE.border);
      doc.font('Bold').fontSize(6.1).fillColor(PALETTE.blue).text('TOP: Cumulative Price Pressure (Control) — Breaks High ↑', rx + 8, b.cy + 18);
      drawHLine(doc, rx + 40, rx + 240, b.cy + 34, PALETTE.slateBar, '', 'above', true);
      drawPath(doc, [[rx + 18, b.cy + 50], [rx + 65, b.cy + 34], [rx + 125, b.cy + 48], [rx + 185, b.cy + 27], [rx + 245, b.cy + 52]], PALETTE.blue, 1.5);
      drawDot(doc, rx + 185, b.cy + 27, PALETTE.amber, 2.8, 'Fake Break!', 6, -3);

      drawZone(doc, rx + 4, b.cy + 62, b.cw * 0.61, 40, '#FFF1F2', '#FDA4AF');
      doc.font('Bold').fontSize(6.1).fillColor(PALETTE.bear).text('BOTTOM: Candle-Direction Balance (Attack) — Holds LH (<50%)', rx + 8, b.cy + 64);
      drawHLine(doc, rx + 40, rx + 240, b.cy + 76, PALETTE.slateBar, '', 'above', true);
      drawPath(doc, [[rx + 18, b.cy + 96], [rx + 65, b.cy + 76], [rx + 125, b.cy + 94], [rx + 185, b.cy + 86], [rx + 245, b.cy + 98]], PALETTE.bear, 1.5);
      drawDot(doc, rx + 185, b.cy + 86, PALETTE.bear, 2.8, 'DO NOT BUY! (E71)', 6, -3);

      doc.font('MonoBold').fontSize(6).fillColor('#065F46').text('Rule: Daily SMC PoI (E57) + Active Session (No 4AM chop) + All 3 Charts Aligned!', rx + 4, b.cy + b.ch - 9);
      break;
    }

    case 'GRAND_SYNTHESIS_FLOW': {
      const b = drawChartBox(doc, x, y, w, h, 'GRAND SYNTHESIS: 7-Step Cumulative Institutional Execution Pipeline (L01 → L12)', '100% LOCKED');
      const steps = [
        ['1. HTF Bias', 'MN1→W1→D1\nOLHC / DR EQ\n(L09, L11)'],
        ['2. Killzone', 'NY UTC-4 Window\nNo Off-Session\n(L10)'],
        ['3. Structure', 'BOS / CHoCH\nLeft IDM Sweep\n(L03, L08)'],
        ['4. IRL → ERL', 'IRL Sweep First\nThen HTF ERL\n(L05, L11)'],
        ['5. Untapped PoI', 'OB+FVG / Unicorn\nRefined / VI / BB\n(L04, L06, L07)'],
        ['6. LTF Confirm', '15m/5m/1m MSS\nHaathi + Tool 01\n(L06, L12)'],
        ['7. Risk & Exit', '6-Pt Lock · 1% Risk\nTP1 50%+BE · +3R\n(Prop Shield)'],
      ];
      const sw = (b.cw - 6 * 5) / 7;
      steps.forEach((st, i) => {
        const sx = b.cx + i * (sw + 5);
        const sy = b.cy + 10;
        drawZone(doc, sx, sy, sw, b.ch - 22, i % 2 === 0 ? PALETTE.blueSoft : PALETTE.bullSoft, i % 2 === 0 ? PALETTE.blue : PALETTE.bull);
        drawStepCircle(doc, sx + sw / 2, sy + 12, String(i + 1), i % 2 === 0 ? PALETTE.blue : PALETTE.bull);
        doc.font('Bold').fontSize(6.6).fillColor(PALETTE.text).text(st[0], sx + 2, sy + 22, { width: sw - 4, align: 'center' });
        doc.font('Regular').fontSize(6).fillColor(PALETTE.muted).text(st[1], sx + 2, sy + 36, { width: sw - 4, align: 'center', lineGap: 1.5 });
        if (i < steps.length - 1) {
          doc.font('Bold').fontSize(8.5).fillColor(PALETTE.slateBar).text('→', sx + sw + 0.5, sy + 42, { width: 5, align: 'center', lineBreak: false });
        }
      });
      break;
    }
  }
}
