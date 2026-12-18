import type { Candle, Timeframe } from '../types/trading';

export interface ParsedCsvResult {
  timeframe: Timeframe;
  candles: Candle[];
  skippedRows: number;
  detectedDelimiter: string;
  fileName: string;
}

/**
 * Infers timeframe from MT5 filename (e.g. XAUUSD_M15.csv, XAUUSDm_H1.csv, XAUUSD_D1.csv)
 * or falls back to median bar spacing in seconds.
 */
export function inferTimeframe(fileName: string, candles: Candle[]): Timeframe {
  const upper = fileName.toUpperCase();
  if (/(^|[_\-\s])(D1|DAILY|1D)([_\-\s.]|$)/.test(upper)) return 'D1';
  if (/(^|[_\-\s])(H4|4H|240)([_\-\s.]|$)/.test(upper)) return 'H4';
  if (/(^|[_\-\s])(H1|1H|60)([_\-\s.]|$)/.test(upper)) return 'H1';
  if (/(^|[_\-\s])(M15|15M)([_\-\s.]|$)/.test(upper)) return 'M15';
  if (/(^|[_\-\s])(M5|5M)([_\-\s.]|$)/.test(upper)) return 'M5';
  if (/(^|[_\-\s])(M1|1M)([_\-\s.]|$)/.test(upper)) return 'M1';

  if (candles.length >= 3) {
    const diffs: number[] = [];
    for (let i = 1; i < Math.min(candles.length, 40); i++) {
      const d = candles[i].time - candles[i - 1].time;
      if (d > 0) diffs.push(d);
    }
    if (diffs.length > 0) {
      diffs.sort((a, b) => a - b);
      const med = diffs[Math.floor(diffs.length / 2)];
      if (med >= 43200) return 'D1';
      if (med >= 10800) return 'H4';
      if (med >= 2400) return 'H1';
      if (med >= 600) return 'M15';
      if (med >= 180) return 'M5';
      return 'M1';
    }
  }
  return 'M15';
}

function parseDateTimeToUtcSeconds(
  dateStr: string,
  timeStr?: string,
  sourceOffsetMinutes = 0
): number | null {
  const trimmedDate = dateStr.trim();
  if (!trimmedDate) return null;

  // Unix epoch seconds (or milliseconds) exported by TradingView/brokers
  if (/^\d{10,13}$/.test(trimmedDate) && (!timeStr || !timeStr.includes(':'))) {
    const rawNum = Number(trimmedDate);
    if (!Number.isFinite(rawNum)) return null;
    const sec = trimmedDate.length >= 13 ? Math.floor(rawNum / 1000) : Math.floor(rawNum);
    return sec;
  }

  // ISO-8601 string with explicit T separator (e.g. 2025-01-15T08:15:00Z or +05:30)
  if (trimmedDate.includes('T')) {
    const hasExplicitTz = /([Zz]|[+-]\d{2}:?\d{2})$/.test(trimmedDate);
    if (hasExplicitTz) {
      const ms = Date.parse(trimmedDate);
      return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
    }
    const [dPart, tPart] = trimmedDate.split('T');
    return parseDateTimeToUtcSeconds(dPart, tPart, sourceOffsetMinutes);
  }

  // Strip optional trailing timezone offset on combined time string
  const cleanDate = trimmedDate.replace(/\./g, '-').replace(/\//g, '-');
  let year: number;
  let month: number;
  let day: number;

  if (/^\d{8}$/.test(cleanDate)) {
    // Compact YYYYMMDD (e.g. 20250115)
    year = parseInt(cleanDate.slice(0, 4), 10);
    month = parseInt(cleanDate.slice(4, 6), 10);
    day = parseInt(cleanDate.slice(6, 8), 10);
  } else {
    const dateParts = cleanDate.split('-');
    if (dateParts.length !== 3) return null;

    if (dateParts[0].length <= 2 && dateParts[2].length === 4) {
      // DD-MM-YYYY (or unambiguous MM-DD-YYYY when second token > 12)
      const p0 = parseInt(dateParts[0], 10);
      const p1 = parseInt(dateParts[1], 10);
      year = parseInt(dateParts[2], 10);
      if (p1 > 12 && p0 >= 1 && p0 <= 12) {
        month = p0;
        day = p1;
      } else {
        day = p0;
        month = p1;
      }
    } else {
      // YYYY-MM-DD
      year = parseInt(dateParts[0], 10);
      month = parseInt(dateParts[1], 10);
      day = parseInt(dateParts[2], 10);
    }
  }
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    year < 1970 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  let hour = 0;
  let minute = 0;
  let second = 0;
  let explicitTzHandled = false;
  let explicitOffsetMin = 0;

  if (timeStr && timeStr.includes(':')) {
    let cleanTime = timeStr.trim();
    const tzMatch = cleanTime.match(/([Zz]|([+-])(\d{2}):?(\d{2}))$/);
    if (tzMatch) {
      explicitTzHandled = true;
      if (tzMatch[1].toUpperCase() !== 'Z') {
        const sign = tzMatch[2] === '-' ? -1 : 1;
        explicitOffsetMin = sign * (parseInt(tzMatch[3], 10) * 60 + parseInt(tzMatch[4], 10));
      }
      cleanTime = cleanTime.slice(0, cleanTime.length - tzMatch[0].length).trim();
    }
    let amPm: 'AM' | 'PM' | null = null;
    const amPmMatch = cleanTime.match(/\s*(AM|PM)$/i);
    if (amPmMatch) {
      amPm = amPmMatch[1].toUpperCase() as 'AM' | 'PM';
      cleanTime = cleanTime.slice(0, cleanTime.length - amPmMatch[0].length).trim();
    }
    const tParts = cleanTime.split(':');
    hour = parseInt(tParts[0] ?? '0', 10) || 0;
    minute = parseInt(tParts[1] ?? '0', 10) || 0;
    second = parseInt(tParts[2] ?? '0', 10) || 0;
    if (amPm === 'PM' && hour < 12) hour += 12;
    if (amPm === 'AM' && hour === 12) hour = 0;
  }

  const ms = Date.UTC(year, month - 1, day, hour, minute, second);
  if (!Number.isFinite(ms)) return null;
  const offsetToSubtractMin = explicitTzHandled ? explicitOffsetMin : sourceOffsetMinutes;
  return Math.floor(ms / 1000) - offsetToSubtractMin * 60;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  if (delimiter === '\t' || !line.includes('"')) {
    return line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
  }
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function parseCsvNum(raw: string | undefined): number {
  if (!raw) return Number.NaN;
  return parseFloat(raw.replace(/,/g, '').trim());
}

/**
 * Parses standard IC Markets / MT5 / TradingView / Google Sheets exported CSV/TSV files:
 * Supports:
 * 1) <DATE>\t<TIME>\t<OPEN>\t<HIGH>\t<LOW>\t<CLOSE>\t<TICKVOL>\t<VOL>\t<SPREAD>
 * 2) <DATE>,<TIME>,<OPEN>,<HIGH>,<LOW>,<CLOSE>,<TICKVOL>
 * 3) <DATE>\t<OPEN>\t<HIGH>\t<LOW>\t<CLOSE> (D1 daily format without TIME)
 * 4) Combined ISO datetime: 2025-01-15 08:15:00 or 2025-01-15T08:15:00Z
 * 5) TradingView Unix timestamp: time,open,high,low,close
 * 6) Google Sheets quoted cells with thousands commas (e.g. "2,650.50") and AM/PM time
 * `sourceOffsetMinutes` converts local/broker CSV times to canonical UTC seconds
 * (e.g., 0 for UTC, 120 for UTC+2 MT5 winter, 180 for UTC+3 MT5 summer, 330 for IST).
 */
export function parseMt5CsvText(
  rawText: string,
  fileName: string,
  explicitTimeframe?: Timeframe,
  sourceOffsetMinutes = 0
): ParsedCsvResult {
  const lines = rawText.split(/\r?\n/);
  let detectedDelimiter = '\t';

  // Detect delimiter from first non-empty line
  const firstNonEmpty = lines.find((l) => l.trim().length > 0) ?? '';
  if (firstNonEmpty.includes('\t')) detectedDelimiter = '\t';
  else if (firstNonEmpty.includes(';')) detectedDelimiter = ';';
  else detectedDelimiter = ',';

  let headerCols: string[] | null = null;
  let startIdx = 0;

  const firstTokens = splitCsvLine(firstNonEmpty.replace(/^\uFEFF/, ''), detectedDelimiter).map((s) =>
    s.trim().toUpperCase().replace(/[<>"]/g, '')
  );

  if (
    firstTokens.includes('DATE') ||
    firstTokens.includes('TIME') ||
    firstTokens.includes('TIMESTAMP') ||
    firstTokens.includes('OPEN') ||
    firstTokens.includes('DATETIME')
  ) {
    headerCols = firstTokens;
    startIdx = lines.indexOf(firstNonEmpty) + 1;
  }

  const idxDate = headerCols
    ? headerCols.findIndex(
        (c) => c === 'DATE' || c === 'DATETIME' || c === 'TIMESTAMP' || c === 'TIME'
      )
    : 0;
  const idxSeparateDate = headerCols
    ? headerCols.findIndex((c) => c === 'DATE' || c === 'DATETIME')
    : -1;
  const idxTime =
    headerCols && idxSeparateDate >= 0 ? headerCols.indexOf('TIME') : -1;
  const idxOpen = headerCols ? headerCols.indexOf('OPEN') : -1;
  const idxHigh = headerCols ? headerCols.indexOf('HIGH') : -1;
  const idxLow = headerCols ? headerCols.indexOf('LOW') : -1;
  const idxClose = headerCols ? headerCols.indexOf('CLOSE') : -1;
  const idxTickVol = headerCols
    ? headerCols.findIndex((c) => c === 'TICKVOL' || c === 'TICK_VOLUME' || c === 'VOLUME')
    : -1;
  const idxSpread = headerCols ? headerCols.indexOf('SPREAD') : -1;

  const dedupMap = new Map<number, Candle>();
  let skippedRows = 0;

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const cols = splitCsvLine(line, detectedDelimiter);
    if (cols.length < 5) {
      skippedRows++;
      continue;
    }

    let timeSec: number | null = null;
    let o: number;
    let h: number;
    let l: number;
    let c: number;
    let tickVolume: number | undefined;
    let spread: number | undefined;

    if (headerCols && idxOpen >= 0 && idxHigh >= 0 && idxLow >= 0 && idxClose >= 0) {
      const dateRaw = cols[idxDate >= 0 ? idxDate : 0] ?? '';
      if (idxTime >= 0) {
        timeSec = parseDateTimeToUtcSeconds(dateRaw, cols[idxTime], sourceOffsetMinutes);
      } else if (dateRaw.includes(' ')) {
        const spIdx = dateRaw.indexOf(' ');
        timeSec = parseDateTimeToUtcSeconds(
          dateRaw.slice(0, spIdx),
          dateRaw.slice(spIdx + 1),
          sourceOffsetMinutes
        );
      } else {
        timeSec = parseDateTimeToUtcSeconds(dateRaw, undefined, sourceOffsetMinutes);
      }
      o = parseCsvNum(cols[idxOpen]);
      h = parseCsvNum(cols[idxHigh]);
      l = parseCsvNum(cols[idxLow]);
      c = parseCsvNum(cols[idxClose]);
      if (idxTickVol >= 0 && cols[idxTickVol]) {
        const tv = parseCsvNum(cols[idxTickVol]);
        if (Number.isFinite(tv)) tickVolume = tv;
      }
      if (idxSpread >= 0 && cols[idxSpread]) {
        const sp = parseCsvNum(cols[idxSpread]);
        if (Number.isFinite(sp)) spread = sp;
      }
    } else {
      // Headerless MT5 CSV auto-detection
      const col1IsTime = cols[1]?.includes(':');
      if (col1IsTime && cols.length >= 6) {
        timeSec = parseDateTimeToUtcSeconds(cols[0], cols[1], sourceOffsetMinutes);
        o = parseCsvNum(cols[2]);
        h = parseCsvNum(cols[3]);
        l = parseCsvNum(cols[4]);
        c = parseCsvNum(cols[5]);
        if (cols[6]) {
          const tv = parseCsvNum(cols[6]);
          if (Number.isFinite(tv)) tickVolume = tv;
        }
      } else {
        const first = cols[0];
        if (first.includes(' ')) {
          const spIdx = first.indexOf(' ');
          timeSec = parseDateTimeToUtcSeconds(
            first.slice(0, spIdx),
            first.slice(spIdx + 1),
            sourceOffsetMinutes
          );
        } else {
          timeSec = parseDateTimeToUtcSeconds(first, undefined, sourceOffsetMinutes);
        }
        o = parseCsvNum(cols[1]);
        h = parseCsvNum(cols[2]);
        l = parseCsvNum(cols[3]);
        c = parseCsvNum(cols[4]);
        if (cols[5]) {
          const tv = parseCsvNum(cols[5]);
          if (Number.isFinite(tv)) tickVolume = tv;
        }
      }
    }

    if (
      timeSec === null ||
      !Number.isFinite(o) ||
      !Number.isFinite(h) ||
      !Number.isFinite(l) ||
      !Number.isFinite(c) ||
      h < l
    ) {
      skippedRows++;
      continue;
    }

    dedupMap.set(timeSec, {
      time: timeSec,
      open: o,
      high: h,
      low: l,
      close: c,
      tickVolume,
      spread,
    });
  }

  const candles = Array.from(dedupMap.values()).sort((a, b) => a.time - b.time);
  const timeframe = explicitTimeframe ?? inferTimeframe(fileName, candles);

  return {
    timeframe,
    candles,
    skippedRows,
    detectedDelimiter: detectedDelimiter === '\t' ? 'TAB' : detectedDelimiter,
    fileName,
  };
}
