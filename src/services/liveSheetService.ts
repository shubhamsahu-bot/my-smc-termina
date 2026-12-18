import type { Candle, Timeframe, TimeframeStats } from '../types/trading';
import { ALL_TIMEFRAMES } from '../types/trading';
import { buildEffectiveTimeframes, TF_ORDER_FINE_TO_COARSE } from './candleResampler';
import { inferTimeframe, parseMt5CsvText } from './mt5CsvParser';

export type LiveTimeframe = 'W1' | Timeframe;

export const ALL_LIVE_TIMEFRAMES: LiveTimeframe[] = ['W1', 'D1', 'H4', 'H1', 'M15', 'M5', 'M1'];

export const LIVE_TF_LABELS: Record<LiveTimeframe, string> = {
  W1: '1W',
  D1: '1D',
  H4: '4H',
  H1: '1H',
  M15: '15M',
  M5: '5M',
  M1: '1M',
};

export type LiveFeedSourceType = 'APPS_SCRIPT' | 'GOOGLE_SHEET';
export type LiveTabMode = 'SINGLE' | 'MULTI';
export type LiveRefreshIntervalSec = 0 | 15 | 30 | 60 | 180 | 300;

/**
 * Non-secret live feed connection settings (NO API keys or credentials stored here).
 * Live candle rows themselves NEVER get persisted to IndexedDB or localStorage.
 */
export interface LiveFeedConfig {
  sourceType: LiveFeedSourceType;
  appsScriptUrl: string;
  sheetIdOrUrl: string;
  tabMode: LiveTabMode;
  singleTabName: string;
  singleTabTf: 'AUTO' | Timeframe;
  multiTabNames: Partial<Record<LiveTimeframe, string>>;
  tzOffsetMinutes: number;
  refreshSec: LiveRefreshIntervalSec;
  symbol: string;
}

export const DEFAULT_LIVE_FEED_CONFIG: LiveFeedConfig = {
  sourceType: 'GOOGLE_SHEET',
  appsScriptUrl: '',
  sheetIdOrUrl: '',
  tabMode: 'SINGLE',
  singleTabName: 'M5',
  singleTabTf: 'AUTO',
  multiTabNames: {
    W1: '',
    D1: 'D1',
    H4: 'H4',
    H1: 'H1',
    M15: 'M15',
    M5: 'M5',
    M1: 'M1',
  },
  tzOffsetMinutes: 0,
  refreshSec: 60,
  symbol: 'XAUUSD',
};

const CONFIG_STORAGE_KEY = 'smc_live_feed_config_v1';

const DESKTOP_BAR_CAP: Record<LiveTimeframe, number> = {
  M1: 1800,
  M5: 900,
  M15: 600,
  H1: 600,
  H4: 500,
  D1: 450,
  W1: 260,
};

const MOBILE_BAR_CAP: Record<LiveTimeframe, number> = {
  M1: 900,
  M5: 500,
  M15: 360,
  H1: 360,
  H4: 300,
  D1: 260,
  W1: 180,
};

export function createEmptyLiveCandles(): Record<LiveTimeframe, Candle[]> {
  return {
    W1: [],
    D1: [],
    H4: [],
    H1: [],
    M15: [],
    M5: [],
    M1: [],
  };
}

/**
 * Extracts a Google Spreadsheet ID from either a full Google Sheets URL
 * (e.g. https://docs.google.com/spreadsheets/d/<ID>/edit#gid=0) or a raw ID string.
 */
export function extractGoogleSheetId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed) && !trimmed.includes('http')) {
    return trimmed;
  }
  return null;
}

export function isValidAppsScriptUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const u = new URL(trimmed);
    return (
      u.protocol === 'https:' &&
      (u.hostname === 'script.google.com' || u.hostname === 'script.googleusercontent.com')
    );
  } catch {
    return false;
  }
}

export function buildGoogleSheetCsvUrl(sheetId: string, tabName?: string): string {
  const base = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv`;
  const cleanTab = tabName?.trim();
  return cleanTab ? `${base}&sheet=${encodeURIComponent(cleanTab)}` : base;
}

export function buildAppsScriptUrl(baseUrl: string, tabName?: string, limit?: number): string {
  const u = new URL(baseUrl.trim());
  if (tabName && tabName.trim()) {
    u.searchParams.set('sheet', tabName.trim());
  }
  if (limit && limit > 0) {
    u.searchParams.set('limit', String(limit));
  }
  u.searchParams.set('_t', String(Math.floor(Date.now() / 1000)));
  return u.toString();
}

export function validateLiveFeedConfig(cfg: LiveFeedConfig): string | null {
  if (cfg.sourceType === 'APPS_SCRIPT') {
    if (!cfg.appsScriptUrl.trim()) {
      return 'Apna Google Apps Script Web App URL paste karo.';
    }
    if (!isValidAppsScriptUrl(cfg.appsScriptUrl)) {
      return 'Valid HTTPS Google Apps Script URL chahiye (https://script.google.com/macros/s/.../exec).';
    }
    return null;
  }
  const sheetId = extractGoogleSheetId(cfg.sheetIdOrUrl);
  if (!sheetId) {
    return 'Valid Google Sheet URL ya Spreadsheet ID paste karo (docs.google.com/spreadsheets/d/...).';
  }
  return null;
}

function sanitizeConfig(raw: unknown): LiveFeedConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_LIVE_FEED_CONFIG };
  const r = raw as Record<string, unknown>;
  const sourceType: LiveFeedSourceType = r.sourceType === 'APPS_SCRIPT' ? 'APPS_SCRIPT' : 'GOOGLE_SHEET';
  const tabMode: LiveTabMode = r.tabMode === 'MULTI' ? 'MULTI' : 'SINGLE';
  const validRefresh: LiveRefreshIntervalSec[] = [0, 15, 30, 60, 180, 300];
  const refreshSec = validRefresh.includes(Number(r.refreshSec) as LiveRefreshIntervalSec)
    ? (Number(r.refreshSec) as LiveRefreshIntervalSec)
    : 60;
  const singleTabTfRaw = typeof r.singleTabTf === 'string' ? r.singleTabTf.toUpperCase() : 'AUTO';
  const singleTabTf: 'AUTO' | Timeframe =
    singleTabTfRaw === 'AUTO' || (ALL_TIMEFRAMES as string[]).includes(singleTabTfRaw)
      ? (singleTabTfRaw as 'AUTO' | Timeframe)
      : 'AUTO';
  const tzOffsetMinutes =
    typeof r.tzOffsetMinutes === 'number' && Number.isFinite(r.tzOffsetMinutes)
      ? Math.max(-720, Math.min(840, Math.round(r.tzOffsetMinutes)))
      : 0;
  const multiTabNames: Partial<Record<LiveTimeframe, string>> = {};
  if (r.multiTabNames && typeof r.multiTabNames === 'object') {
    const m = r.multiTabNames as Record<string, unknown>;
    for (const tf of ALL_LIVE_TIMEFRAMES) {
      if (typeof m[tf] === 'string') {
        multiTabNames[tf] = m[tf].trim().slice(0, 60);
      }
    }
  } else {
    Object.assign(multiTabNames, DEFAULT_LIVE_FEED_CONFIG.multiTabNames);
  }
  return {
    sourceType,
    appsScriptUrl: typeof r.appsScriptUrl === 'string' ? r.appsScriptUrl.trim().slice(0, 400) : '',
    sheetIdOrUrl: typeof r.sheetIdOrUrl === 'string' ? r.sheetIdOrUrl.trim().slice(0, 400) : '',
    tabMode,
    singleTabName: typeof r.singleTabName === 'string' ? r.singleTabName.trim().slice(0, 60) : 'M5',
    singleTabTf,
    multiTabNames,
    tzOffsetMinutes,
    refreshSec,
    symbol:
      typeof r.symbol === 'string' && r.symbol.trim()
        ? r.symbol.trim().toUpperCase().slice(0, 20)
        : 'XAUUSD',
  };
}

export function loadLiveFeedConfig(): LiveFeedConfig | null {
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveLiveFeedConfig(cfg: LiveFeedConfig): void {
  try {
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(sanitizeConfig(cfg)));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLiveFeedConfig(): void {
  try {
    window.localStorage.removeItem(CONFIG_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(encoded.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes ONLY non-secret feed connection info into a shareable `?live=...` payload
 * so the user can open the same live monitor link on mobile in one tap.
 */
export function encodeShareableLiveConfig(cfg: LiveFeedConfig): string {
  const clean = sanitizeConfig(cfg);
  return toBase64Url(JSON.stringify(clean));
}

export function decodeShareableLiveConfig(encoded: string): LiveFeedConfig | null {
  if (!encoded || encoded.length > 4000) return null;
  try {
    const json = fromBase64Url(encoded);
    const parsed = sanitizeConfig(JSON.parse(json));
    if (validateLiveFeedConfig(parsed) !== null) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function decodeShareableLiveConfigFromUrl(): {
  config: LiveFeedConfig;
  mobileHint: boolean;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('live');
    if (!raw) return null;
    const config = decodeShareableLiveConfig(raw);
    if (!config) return null;
    const mobileHint = params.get('view') === 'mobile';
    return { config, mobileHint };
  } catch {
    return null;
  }
}

export function buildMobileMonitorShareUrl(cfg: LiveFeedConfig): string {
  const encoded = encodeShareableLiveConfig(cfg);
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?live=${encodeURIComponent(encoded)}&view=mobile`;
}

/**
 * Resamples daily (or any finer) candles into exact Monday 00:00 UTC weekly (1W) OHLC bars.
 */
export function resampleWeeklyCandles(bars: Candle[]): Candle[] {
  if (bars.length === 0) return [];
  let isSorted = true;
  for (let i = 1; i < bars.length; i++) {
    if (bars[i].time < bars[i - 1].time) {
      isSorted = false;
      break;
    }
  }
  const ordered = isSorted ? bars : [...bars].sort((a, b) => a.time - b.time);
  const out: Candle[] = [];
  let curWeek = -1;
  let cur: Candle | null = null;

  for (let i = 0; i < ordered.length; i++) {
    const c = ordered[i];
    const d = new Date(c.time * 1000);
    const dow = d.getUTCDay(); // 0=Sun..6=Sat
    const diffToMon = (dow + 6) % 7;
    const weekStart = Math.floor(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diffToMon) / 1000
    );
    if (weekStart !== curWeek || !cur) {
      if (cur) out.push(cur);
      curWeek = weekStart;
      cur = {
        time: weekStart,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        tickVolume: c.tickVolume ?? 0,
        spread: c.spread,
      };
    } else {
      if (c.high > cur.high) cur.high = c.high;
      if (c.low < cur.low) cur.low = c.low;
      cur.close = c.close;
      cur.tickVolume = (cur.tickVolume ?? 0) + (c.tickVolume ?? 0);
    }
  }
  if (cur) out.push(cur);
  return out;
}

function normalizeLiveTfKey(key: string): LiveTimeframe | null {
  const u = key.trim().toUpperCase();
  if (u === 'W1' || u === '1W' || u === 'WEEKLY' || u === 'WEEK') return 'W1';
  if (u === 'D1' || u === '1D' || u === 'DAILY' || u === 'DAY') return 'D1';
  if (u === 'H4' || u === '4H' || u === '240') return 'H4';
  if (u === 'H1' || u === '1H' || u === '60') return 'H1';
  if (u === 'M15' || u === '15M' || u === '15') return 'M15';
  if (u === 'M5' || u === '5M' || u === '5') return 'M5';
  if (u === 'M1' || u === '1M' || u === '1') return 'M1';
  return null;
}

function inferLiveTimeframe(hintName: string, candles: Candle[]): LiveTimeframe {
  const upper = hintName.toUpperCase();
  if (/(^|[_\-\s])(W1|1W|WEEKLY)([_\-\s.]|$)/.test(upper)) return 'W1';
  if (candles.length >= 3) {
    const diffs: number[] = [];
    for (let i = 1; i < Math.min(candles.length, 30); i++) {
      const d = candles[i].time - candles[i - 1].time;
      if (d > 0) diffs.push(d);
    }
    if (diffs.length > 0) {
      diffs.sort((a, b) => a - b);
      const med = diffs[Math.floor(diffs.length / 2)];
      if (med >= 4 * 86400) return 'W1';
    }
  }
  return inferTimeframe(hintName, candles);
}

function parseFlexibleTimeValue(val: unknown, dateFallback: unknown, tzOffsetMinutes: number): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) {
    if (val > 1e12) return Math.floor(val / 1000);
    if (val > 1e9) return Math.floor(val);
    return null;
  }
  const primary = typeof val === 'string' ? val.trim() : '';
  const secondary = typeof dateFallback === 'string' ? dateFallback.trim() : '';
  if (!primary && !secondary) return null;

  // Handle Google Sheets ISO Date string or standard timestamp
  if (primary && !secondary) {
    if (/^\d{10,13}$/.test(primary)) {
      const n = Number(primary);
      return primary.length >= 13 ? Math.floor(n / 1000) : Math.floor(n);
    }
    if (/([Zz]|[+-]\d{2}:?\d{2})$/.test(primary) && primary.includes('T')) {
      const ms = Date.parse(primary);
      return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
    }
  }

  // Reuse robust parser via single CSV row trick
  const csvRow = secondary && primary
    ? `${secondary},${primary},1,1,1,1`
    : `${primary || secondary},1,1,1,1`;
  const parsed = parseMt5CsvText(csvRow, 'M5.csv', 'M5', tzOffsetMinutes);
  return parsed.candles[0]?.time ?? null;
}

function parseNum(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const cleaned = v.replace(/,/g, '').trim();
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseJsonRowsToCandles(rows: unknown[], tzOffsetMinutes: number): Candle[] {
  if (rows.length === 0) return [];
  const first = rows[0];

  // Case 1: Array of arrays (e.g. from Google Sheets getValues())
  if (Array.isArray(first)) {
    const lines = rows
      .filter((r): r is unknown[] => Array.isArray(r) && r.length >= 5)
      .map((r) =>
        r
          .map((cell) => {
            if (cell === null || cell === undefined) return '';
            const s = String(cell).replace(/"/g, '');
            return s.includes(',') ? `"${s}"` : s;
          })
          .join(',')
      );
    if (lines.length === 0) return [];
    return parseMt5CsvText(lines.join('\n'), 'M5.csv', 'M5', tzOffsetMinutes).candles;
  }

  // Case 2: Array of objects
  const dedup = new Map<number, Candle>();
  for (const item of rows) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const raw = item as Record<string, unknown>;
    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      obj[k.trim().toLowerCase().replace(/[<>\s_-]/g, '')] = v;
    }

    const timeVal = obj.datetime ?? obj.timestamp ?? obj.time ?? obj.t;
    const dateVal = obj.date ?? obj.d;
    const hasBothDateTime = dateVal !== undefined && obj.time !== undefined && obj.datetime === undefined;
    const timeSec = hasBothDateTime
      ? parseFlexibleTimeValue(obj.time, dateVal, tzOffsetMinutes)
      : parseFlexibleTimeValue(timeVal ?? dateVal, undefined, tzOffsetMinutes);
    if (timeSec === null) continue;

    const o = parseNum(obj.open ?? obj.o);
    const h = parseNum(obj.high ?? obj.h);
    const l = parseNum(obj.low ?? obj.l);
    const c = parseNum(obj.close ?? obj.c);
    if (o === null || h === null || l === null || c === null) continue;
    if (h < l || o <= 0 || c <= 0) continue;

    const tickVolume = parseNum(obj.tickvol ?? obj.tickvolume ?? obj.volume ?? obj.vol ?? obj.v) ?? undefined;
    const spread = parseNum(obj.spread) ?? undefined;

    dedup.set(timeSec, { time: timeSec, open: o, high: h, low: l, close: c, tickVolume, spread });
  }

  const out = Array.from(dedup.values());
  out.sort((a, b) => a.time - b.time);
  return out;
}

/**
 * Parses OHLC data from either JSON (array of objects, array of arrays, or multi-TF object)
 * or CSV/TSV text (reusing the existing MT5 CSV parser).
 */
export function parseFlexibleOhlcPayload(
  text: string,
  hintName: string,
  explicitTf?: LiveTimeframe,
  tzOffsetMinutes = 0
): { byTf: Partial<Record<LiveTimeframe, Candle[]>>; detectedLabel: string } {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return { byTf: {}, detectedLabel: 'Empty' };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const json = JSON.parse(trimmed) as unknown;
      if (Array.isArray(json)) {
        const candles = parseJsonRowsToCandles(json, tzOffsetMinutes);
        if (candles.length === 0) return { byTf: {}, detectedLabel: 'JSON (0 rows)' };
        const tf = explicitTf ?? inferLiveTimeframe(hintName, candles);
        return { byTf: { [tf]: candles }, detectedLabel: `JSON ${LIVE_TF_LABELS[tf]}` };
      }
      if (json && typeof json === 'object') {
        const obj = json as Record<string, unknown>;
        // Wrapper object: { data: [...], candles: [...], rows: [...] }
        const wrappedArr = obj.candles ?? obj.data ?? obj.rows ?? obj.bars;
        if (Array.isArray(wrappedArr)) {
          const candles = parseJsonRowsToCandles(wrappedArr, tzOffsetMinutes);
          const metaTf = typeof obj.timeframe === 'string' ? normalizeLiveTfKey(obj.timeframe) : null;
          const tf = explicitTf ?? metaTf ?? inferLiveTimeframe(hintName, candles);
          return candles.length > 0
            ? { byTf: { [tf]: candles }, detectedLabel: `JSON ${LIVE_TF_LABELS[tf]}` }
            : { byTf: {}, detectedLabel: 'JSON (0 rows)' };
        }
        // Multi-timeframe map: { M1: [...], M5: [...], D1: [...] }
        const sourceMap =
          obj.timeframes && typeof obj.timeframes === 'object'
            ? (obj.timeframes as Record<string, unknown>)
            : obj;
        const byTf: Partial<Record<LiveTimeframe, Candle[]>> = {};
        const found: string[] = [];
        for (const [k, v] of Object.entries(sourceMap)) {
          const tf = normalizeLiveTfKey(k);
          if (!tf || !Array.isArray(v)) continue;
          const candles = parseJsonRowsToCandles(v, tzOffsetMinutes);
          if (candles.length > 0) {
            byTf[tf] = candles;
            found.push(LIVE_TF_LABELS[tf]);
          }
        }
        if (found.length > 0) {
          return { byTf, detectedLabel: `JSON (${found.join(', ')})` };
        }
      }
    } catch {
      // Fall through to CSV parser
    }
  }

  // CSV / TSV fallback
  const hintExplicit = explicitTf && explicitTf !== 'W1' ? explicitTf : undefined;
  const csvRes = parseMt5CsvText(trimmed, hintName, hintExplicit, tzOffsetMinutes);
  if (csvRes.candles.length === 0) {
    return { byTf: {}, detectedLabel: 'CSV (0 rows)' };
  }
  const tf = explicitTf ?? inferLiveTimeframe(hintName, csvRes.candles);
  return { byTf: { [tf]: csvRes.candles }, detectedLabel: `CSV ${LIVE_TF_LABELS[tf]}` };
}

function capCandlesForRam(bars: Candle[], tf: LiveTimeframe, isMobileLite: boolean): Candle[] {
  const cap = isMobileLite ? MOBILE_BAR_CAP[tf] : DESKTOP_BAR_CAP[tf];
  if (bars.length <= cap) return bars;
  return bars.slice(bars.length - cap);
}

async function fetchUrlViaProxyOrDirect(url: string, signal?: AbortSignal): Promise<string> {
  // Prefer same-origin server proxy to avoid browser CORS blocks on script.google.com / docs.google.com
  try {
    const proxyRes = await fetch('/api/live/fetch-sheet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      cache: 'no-store',
      signal,
    });
    const ct = proxyRes.headers.get('content-type') ?? '';
    const isJson = ct.toLowerCase().includes('application/json');
    if (proxyRes.ok && isJson) {
      const data = (await proxyRes.json()) as { text?: string };
      if (typeof data.text === 'string') return data.text;
    } else if (!proxyRes.ok && isJson && proxyRes.status !== 404) {
      let errMsg = `Feed error (${proxyRes.status})`;
      try {
        const errBody = (await proxyRes.json()) as { error?: string };
        if (errBody.error) errMsg = errBody.error;
      } catch {
        // Ignore parse failure
      }
      throw new Error(errMsg);
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
    if (
      err instanceof Error &&
      (err.message.includes('Sheet') ||
        err.message.includes('Google') ||
        err.message.includes('private') ||
        err.message.includes('4 MB') ||
        err.message.includes('timeout'))
    ) {
      throw err;
    }
  }

  // Fallback: direct browser fetch (works for public Google Sheets CSV or CORS-enabled Apps Script)
  try {
    const directRes = await fetch(url, { cache: 'no-store', signal });
    if (!directRes.ok) {
      throw new Error(`Feed fetch fail (${directRes.status}). Public share setting check karo.`);
    }
    return directRes.text();
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
    throw new Error(
      'Feed fetch nahi ho paya. Agar Netlify par deploy kiya hai to sirf dist/ nahi balki poora project (netlify.toml + netlify/functions) deploy karo aur Sheet ko "Anyone with the link (Viewer)" set karo.'
    );
  }
}

export interface LiveFetchResult {
  byTf: Record<LiveTimeframe, Candle[]>;
  derivedFrom: Partial<Record<LiveTimeframe, LiveTimeframe>>;
  fetchedAtIso: string;
  warnings: string[];
  totalBarsInRam: number;
}

/**
 * Merges raw candles across timeframes, auto-derives missing higher TFs up to 1W
 * (exact OHLC, zero fabricated lower TFs), and applies RAM caps.
 */
export function buildLiveTimeframesFromRaw(
  rawPartial: Partial<Record<LiveTimeframe, Candle[]>>,
  isMobileLite: boolean
): {
  byTf: Record<LiveTimeframe, Candle[]>;
  derivedFrom: Partial<Record<LiveTimeframe, LiveTimeframe>>;
  totalBarsInRam: number;
} {
  const rawBase: Record<Timeframe, Candle[]> = {
    D1: [],
    H4: [],
    H1: [],
    M15: [],
    M5: [],
    M1: [],
  };
  const rawStats: TimeframeStats[] = [];

  for (const tf of ALL_TIMEFRAMES) {
    const bars = rawPartial[tf] ?? [];
    // Keep slightly larger input on M1/M5 before deriving higher TFs, then cap each TF after derivation
    const preCap = isMobileLite ? 1800 : 3600;
    const trimmed = bars.length > preCap ? bars.slice(bars.length - preCap) : bars;
    rawBase[tf] = trimmed;
    rawStats.push({
      timeframe: tf,
      count: trimmed.length,
      firstTime: trimmed[0]?.time ?? null,
      lastTime: trimmed[trimmed.length - 1]?.time ?? null,
      source: trimmed.length > 0 ? 'mt5' : 'empty',
    });
  }

  const { effectiveByTf, derivedFromByTf } = buildEffectiveTimeframes(rawBase, rawStats);
  const byTf = createEmptyLiveCandles();
  const derivedFrom: Partial<Record<LiveTimeframe, LiveTimeframe>> = { ...derivedFromByTf };

  for (const tf of ALL_TIMEFRAMES) {
    byTf[tf] = capCandlesForRam(effectiveByTf[tf], tf, isMobileLite);
  }

  // Weekly (W1): direct W1 wins; otherwise derive from D1 (or finest available TF)
  const directW1 = rawPartial.W1 ?? [];
  if (directW1.length > 0) {
    byTf.W1 = capCandlesForRam(directW1, 'W1', isMobileLite);
  } else if (effectiveByTf.D1.length > 0) {
    byTf.W1 = capCandlesForRam(resampleWeeklyCandles(effectiveByTf.D1), 'W1', isMobileLite);
    derivedFrom.W1 = derivedFromByTf.D1 ?? 'D1';
  } else {
    const finest = TF_ORDER_FINE_TO_COARSE.find((tf) => effectiveByTf[tf].length > 0);
    if (finest) {
      byTf.W1 = capCandlesForRam(resampleWeeklyCandles(effectiveByTf[finest]), 'W1', isMobileLite);
      derivedFrom.W1 = finest;
    }
  }

  let totalBarsInRam = 0;
  for (const tf of ALL_LIVE_TIMEFRAMES) {
    totalBarsInRam += byTf[tf].length;
  }

  return { byTf, derivedFrom, totalBarsInRam };
}

export async function fetchLiveCandlesOnce(
  cfg: LiveFeedConfig,
  isMobileLite: boolean,
  signal?: AbortSignal
): Promise<LiveFetchResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('OFFLINE');
  }

  const validationErr = validateLiveFeedConfig(cfg);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const rawPartial: Partial<Record<LiveTimeframe, Candle[]>> = {};
  const warnings: string[] = [];
  const sheetId = cfg.sourceType === 'GOOGLE_SHEET' ? extractGoogleSheetId(cfg.sheetIdOrUrl)! : '';
  const limitHint = isMobileLite ? 900 : 1800;

  if (cfg.tabMode === 'SINGLE') {
    const tab = cfg.singleTabName.trim();
    const url =
      cfg.sourceType === 'APPS_SCRIPT'
        ? buildAppsScriptUrl(cfg.appsScriptUrl, tab || undefined, limitHint)
        : buildGoogleSheetCsvUrl(sheetId, tab || undefined);
    const text = await fetchUrlViaProxyOrDirect(url, signal);
    const explicitTf = cfg.singleTabTf === 'AUTO' ? undefined : cfg.singleTabTf;
    const parsed = parseFlexibleOhlcPayload(text, tab || 'Sheet1', explicitTf, cfg.tzOffsetMinutes);
    Object.assign(rawPartial, parsed.byTf);
    if (Object.keys(rawPartial).length === 0) {
      throw new Error(
        `Tab "${tab || 'default'}" me valid OHLC candle rows nahi mili. Columns: Date/Time, Open, High, Low, Close check karo.`
      );
    }
  } else {
    const entries = ALL_LIVE_TIMEFRAMES.map((tf) => ({
      tf,
      tab: (cfg.multiTabNames[tf] ?? '').trim(),
    })).filter((e) => e.tab.length > 0);

    if (entries.length === 0) {
      throw new Error('Multi-tab mode me kam se kam ek timeframe tab name (jaise M5 ya D1) bharo.');
    }

    const results = await Promise.allSettled(
      entries.map(async ({ tf, tab }) => {
        const url =
          cfg.sourceType === 'APPS_SCRIPT'
            ? buildAppsScriptUrl(cfg.appsScriptUrl, tab, limitHint)
            : buildGoogleSheetCsvUrl(sheetId, tab);
        const text = await fetchUrlViaProxyOrDirect(url, signal);
        const parsed = parseFlexibleOhlcPayload(text, tab, tf, cfg.tzOffsetMinutes);
        return { tf, tab, bars: parsed.byTf[tf] ?? [] };
      })
    );

    let anySuccess = false;
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      const { tf, tab } = entries[i];
      if (r.status === 'fulfilled') {
        if (r.value.bars.length > 0) {
          rawPartial[tf] = r.value.bars;
          anySuccess = true;
        } else {
          warnings.push(`${LIVE_TF_LABELS[tf]} ("${tab}") khali mila.`);
        }
      } else {
        warnings.push(`${LIVE_TF_LABELS[tf]} ("${tab}") fail: ${r.reason instanceof Error ? r.reason.message : 'Error'}`);
      }
    }

    if (!anySuccess) {
      throw new Error(warnings[0] ?? 'Kisi bhi configured tab se OHLC data load nahi hua.');
    }
  }

  const built = buildLiveTimeframesFromRaw(rawPartial, isMobileLite);
  return {
    ...built,
    fetchedAtIso: new Date().toISOString(),
    warnings,
  };
}

export const FREE_APPS_SCRIPT_TEMPLATE = `// Google Sheet -> Extensions -> Apps Script me paste karo
// Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone
function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var params = (e && e.parameter) ? e.parameter : {};
  var limit = Math.min(2000, Math.max(50, Number(params.limit || 1200)));
  var requested = params.sheet ? String(params.sheet).trim() : '';

  if (requested) {
    var sh = ss.getSheetByName(requested);
    if (!sh) {
      return jsonOut({ error: 'Tab not found: ' + requested });
    }
    return jsonOut({ timeframe: requested, rows: readLastRows(sh, limit) });
  }

  // Bina ?sheet= ke saare matching TF tabs (W1, D1, H4, H1, M15, M5, M1) bhejega
  var tfTabs = ['W1', 'D1', 'H4', 'H1', 'M15', 'M5', 'M1'];
  var out = {};
  var found = 0;
  for (var i = 0; i < tfTabs.length; i++) {
    var s = ss.getSheetByName(tfTabs[i]);
    if (s && s.getLastRow() > 1) {
      out[tfTabs[i]] = readLastRows(s, limit);
      found++;
    }
  }
  if (found === 0) {
    var first = ss.getSheets()[0];
    return jsonOut({ rows: first ? readLastRows(first, limit) : [] });
  }
  return jsonOut({ timeframes: out });
}

function readLastRows(sheet, limit) {
  var lastRow = sheet.getLastRow();
  var lastCol = Math.min(10, sheet.getLastColumn());
  if (lastRow < 2 || lastCol < 5) return [];
  var header = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var startRow = Math.max(2, lastRow - limit + 1);
  var body = sheet.getRange(startRow, 1, lastRow - startRow + 1, lastCol).getDisplayValues();
  return [header].concat(body);
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;
