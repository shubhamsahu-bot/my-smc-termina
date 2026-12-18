/**
 * Indian Standard Time (IST, UTC+5:30) formatting & parsing utilities.
 * All internal candle timestamps remain canonical UTC Unix seconds so that
 * New York DST killzone calculations stay exact; UI display and backtest
 * date/time pickers use IST consistently.
 */

export const IST_OFFSET_MINUTES = 330; // +05:30
export const IST_OFFSET_SECONDS = IST_OFFSET_MINUTES * 60; // 19800

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export interface CsvTimezonePreset {
  label: string;
  shortLabel: string;
  offsetMinutes: number;
}

export const CSV_TIMEZONE_PRESETS: CsvTimezonePreset[] = [
  { label: 'UTC / GMT (UTC+0:00)', shortLabel: 'UTC+0', offsetMinutes: 0 },
  { label: 'MT5 Server Winter (UTC+2:00)', shortLabel: 'UTC+2', offsetMinutes: 120 },
  { label: 'MT5 Server Summer (UTC+3:00)', shortLabel: 'UTC+3', offsetMinutes: 180 },
  { label: 'IST — India (UTC+5:30)', shortLabel: 'IST', offsetMinutes: 330 },
  { label: 'New York EST (UTC-5:00)', shortLabel: 'EST', offsetMinutes: -300 },
  { label: 'New York EDT (UTC-4:00)', shortLabel: 'EDT', offsetMinutes: -240 },
];

function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

function getIstParts(utcSec: number): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  monthName: string;
} {
  const d = new Date((utcSec + IST_OFFSET_SECONDS) * 1000);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const second = d.getUTCSeconds();
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    monthName: SHORT_MONTHS[d.getUTCMonth()] ?? 'Jan',
  };
}

/** Returns YYYY-MM-DD in IST */
export function toIstDateStr(utcSec: number): string {
  if (!Number.isFinite(utcSec)) return '';
  const p = getIstParts(utcSec);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** Returns HH:mm (or HH:mm:ss) in IST */
export function toIstTimeStr(utcSec: number, includeSeconds = false): string {
  if (!Number.isFinite(utcSec)) return '00:00';
  const p = getIstParts(utcSec);
  return includeSeconds
    ? `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`
    : `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** Returns YYYY-MM-DD HH:mm IST */
export function toIstDateTimeStr(utcSec: number): string {
  if (!Number.isFinite(utcSec)) return '—';
  return `${toIstDateStr(utcSec)} ${toIstTimeStr(utcSec)} IST`;
}

/** Returns DD MMM HH:mm IST (e.g., 15 Jan 14:30 IST) */
export function toIstShortLabel(utcSec: number): string {
  if (!Number.isFinite(utcSec)) return '—';
  const p = getIstParts(utcSec);
  return `${pad2(p.day)} ${p.monthName} ${pad2(p.hour)}:${pad2(p.minute)} IST`;
}

/** Returns DD MMM YYYY in IST */
export function toIstCompactDate(utcSec: number): string {
  if (!Number.isFinite(utcSec)) return '—';
  const p = getIstParts(utcSec);
  return `${pad2(p.day)} ${p.monthName} ${p.year}`;
}

/**
 * Converts an IST date string (YYYY-MM-DD) and IST time string (HH:mm or HH:mm:ss)
 * to canonical UTC Unix seconds.
 */
export function istDateTimeToUtcSec(dateStr: string, timeStr = '00:00'): number | null {
  const parts = dateStr.trim().split('-');
  if (parts.length !== 3) return null;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;

  const tParts = timeStr.trim().split(':');
  const hour = parseInt(tParts[0] ?? '0', 10) || 0;
  const minute = parseInt(tParts[1] ?? '0', 10) || 0;
  const second = parseInt(tParts[2] ?? '0', 10) || 0;

  const asUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  if (!Number.isFinite(asUtcMs)) return null;
  return Math.floor(asUtcMs / 1000) - IST_OFFSET_SECONDS;
}

/** Lightweight Charts tickMarkType values: 0=Year, 1=Month, 2=DayOfMonth, 3=Time, 4=TimeWithSeconds */
export function formatIstChartTick(time: unknown, tickMarkType: number): string {
  const utcSec = typeof time === 'number' ? time : Number(time);
  if (!Number.isFinite(utcSec)) return '';
  const p = getIstParts(utcSec);
  switch (tickMarkType) {
    case 0:
      return `${p.year}`;
    case 1:
      return `${p.monthName} ${p.year}`;
    case 2:
      return `${pad2(p.day)} ${p.monthName}`;
    case 4:
      return `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
    case 3:
    default:
      return `${pad2(p.hour)}:${pad2(p.minute)}`;
  }
}

/** Lightweight Charts crosshair tooltip formatter in IST */
export function formatIstCrosshairTime(time: unknown): string {
  const utcSec = typeof time === 'number' ? time : Number(time);
  if (!Number.isFinite(utcSec)) return '';
  const p = getIstParts(utcSec);
  return `${pad2(p.day)} ${p.monthName} ${p.year} · ${pad2(p.hour)}:${pad2(p.minute)} IST`;
}

/** Removes raw markdown bold markers (**) before rendering strings in plain JSX text */
export function stripMarkdownBold(text: string): string {
  return text.replace(/\*\*/g, '');
}
