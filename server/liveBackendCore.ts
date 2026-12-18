import { GoogleGenAI } from '@google/genai';

// Strict HTTPS allowlist for Google Sheets & Google Apps Script feeds (no arbitrary URL fetching)
const ALLOWED_SHEET_HOSTS = new Set<string>([
  'docs.google.com',
  'sheets.googleapis.com',
  'script.google.com',
  'script.googleusercontent.com',
]);

const MAX_REDIRECT_HOPS = 5;
const FETCH_TIMEOUT_MS = 12_000;
const MAX_FEED_BYTES = 4 * 1024 * 1024; // 4 MB cap

// Lightweight per-IP rate limiter for AI monitor calls (protects free-tier quota)
const AI_WINDOW_MS = 10 * 60 * 1000;
const AI_MAX_REQUESTS_PER_WINDOW = 20;
const aiRateBuckets = new Map<string, number[]>();

// Shared lazy Gemini client (never reads or exposes key to client bundle)
let sharedAiClient: GoogleGenAI | null = null;
let sharedAiKeySnapshot = '';

export function getConfiguredApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!raw || raw === 'MY_GEMINI_API_KEY') return null;
  return raw;
}

function getGeminiClient(): GoogleGenAI | null {
  const key = getConfiguredApiKey();
  if (!key) return null;
  if (!sharedAiClient || sharedAiKeySnapshot !== key) {
    sharedAiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
    sharedAiKeySnapshot = key;
  }
  return sharedAiClient;
}

export function getHealthPayload(): { ok: true; aiConfigured: boolean; model: string } {
  return {
    ok: true,
    aiConfigured: getConfiguredApiKey() !== null,
    model: 'gemini-4-hydrogen',
  };
}

export function validateAllowedGoogleUrl(rawUrl: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== '443') return null;
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_SHEET_HOSTS.has(host)) return null;
  return parsed;
}

async function readResponseWithCap(res: globalThis.Response, maxBytes: number): Promise<string> {
  const contentLenHeader = res.headers.get('content-length');
  if (contentLenHeader) {
    const declared = Number(contentLenHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error('FEED_TOO_LARGE');
    }
  }
  if (!res.body) {
    return '';
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          throw new Error('FEED_TOO_LARGE');
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8').decode(merged);
}

async function fetchAllowedGoogleFeed(initialUrl: URL): Promise<{
  status: number;
  contentType: string;
  body: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    let currentUrl = initialUrl;
    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      const upstream = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          Accept: 'application/json, text/csv, text/plain;q=0.9, */*;q=0.5',
          'User-Agent': 'SMC-Live-Monitor/1.0',
        },
      });

      if (upstream.status >= 300 && upstream.status < 400) {
        const location = upstream.headers.get('location');
        if (!location) {
          throw new Error('INVALID_REDIRECT');
        }
        let nextParsed: URL;
        try {
          nextParsed = new URL(location, currentUrl);
        } catch {
          throw new Error('INVALID_REDIRECT');
        }
        const validated = validateAllowedGoogleUrl(nextParsed.toString());
        if (!validated) {
          if (nextParsed.hostname.toLowerCase() === 'accounts.google.com') {
            throw new Error('SHEET_REQUIRES_LOGIN');
          }
          throw new Error('REDIRECT_HOST_BLOCKED');
        }
        currentUrl = validated;
        continue;
      }

      const contentType = upstream.headers.get('content-type') ?? 'text/plain; charset=utf-8';
      const body = await readResponseWithCap(upstream, MAX_FEED_BYTES);
      return { status: upstream.status, contentType, body };
    }
    throw new Error('TOO_MANY_REDIRECTS');
  } finally {
    clearTimeout(timer);
  }
}

export interface CoreJsonResult {
  status: number;
  headers?: Record<string, string>;
  body: Record<string, unknown>;
}

export async function handleFetchSheetRequest(rawUrl: unknown): Promise<CoreJsonResult> {
  const urlStr = typeof rawUrl === 'string' ? rawUrl : '';
  const validated = validateAllowedGoogleUrl(urlStr);
  if (!validated) {
    return {
      status: 400,
      body: {
        error:
          'Sirf HTTPS Google Sheets ya Google Apps Script URL allowed hai (docs.google.com / script.google.com).',
      },
    };
  }

  try {
    const result = await fetchAllowedGoogleFeed(validated);
    if (result.status < 200 || result.status >= 300) {
      return {
        status: 502,
        body: {
          error: `Google feed ne status ${result.status} bheja. Check karo ki Sheet "Anyone with the link: Viewer" ya Apps Script "Anyone" par deployed hai.`,
        },
      };
    }
    const trimmedHead = result.body.slice(0, 260).toLowerCase();
    if (trimmedHead.includes('<!doctype html') && trimmedHead.includes('accounts.google')) {
      return {
        status: 403,
        body: {
          error:
            'Ye Sheet/Script private hai. Google Sheet me Share -> "Anyone with the link (Viewer)" ya Apps Script me "Who has access: Anyone" set karo.',
        },
      };
    }
    return {
      status: 200,
      body: {
        contentType: result.contentType,
        text: result.body,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'UNKNOWN';
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        status: 504,
        body: { error: 'Google feed timeout (12s). Internet ya Apps Script response time check karo.' },
      };
    }
    if (msg === 'FEED_TOO_LARGE') {
      return {
        status: 413,
        body: {
          error: 'Sheet response 4 MB se bada hai. Apps Script me last 1000-1500 rows limit lagao.',
        },
      };
    }
    if (msg === 'SHEET_REQUIRES_LOGIN') {
      return {
        status: 403,
        body: {
          error:
            'Sheet/Script login maang raha hai. Access ko "Anyone with the link (Viewer)" / "Anyone" karo.',
        },
      };
    }
    if (msg === 'REDIRECT_HOST_BLOCKED' || msg === 'INVALID_REDIRECT' || msg === 'TOO_MANY_REDIRECTS') {
      return {
        status: 400,
        body: { error: 'Feed redirect block hua. Valid Google Sheets ya Apps Script Web App URL check karo.' },
      };
    }
    return {
      status: 502,
      body: { error: 'Google feed fetch nahi ho paya. URL aur internet connection check karo.' },
    };
  }
}

function checkAiRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = aiRateBuckets.get(ip) ?? [];
  const recent = existing.filter((ts) => now - ts < AI_WINDOW_MS);
  if (recent.length >= AI_MAX_REQUESTS_PER_WINDOW) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((AI_WINDOW_MS - (now - oldest)) / 1000));
    aiRateBuckets.set(ip, recent);
    return { allowed: false, retryAfterSec };
  }
  recent.push(now);
  aiRateBuckets.set(ip, recent);
  if (aiRateBuckets.size > 500) {
    for (const [key, list] of aiRateBuckets.entries()) {
      if (list.every((ts) => now - ts >= AI_WINDOW_MS)) {
        aiRateBuckets.delete(key);
      }
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function clampNum(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Number(value.toFixed(4));
  }
  return null;
}

function clampStringList(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (out.length >= maxItems) break;
    const s = clampStr(item, maxLen);
    if (s) out.push(s);
  }
  return out;
}

function extractHttpStatus(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const rec = err as Record<string, unknown>;
  const direct = rec.status ?? rec.statusCode ?? rec.code;
  if (typeof direct === 'number' && direct >= 100 && direct <= 599) return direct;
  if (rec.error && typeof rec.error === 'object') {
    const nested = (rec.error as Record<string, unknown>).code;
    if (typeof nested === 'number' && nested >= 100 && nested <= 599) return nested;
  }
  return null;
}

interface AiMonitorPayload {
  symbol: string;
  currentPrice: number | null;
  entryTf: string;
  signal: string;
  setupTier: string;
  alignedDirection: string;
  session: string;
  inKillzone: boolean;
  primeToolSignal: string;
  entryPrice: number | null;
  slPrice: number | null;
  tp1: number | null;
  tp2: number | null;
  tp3: number | null;
  rrTp3: number | null;
  tfBias: Record<string, string>;
  reasons: string[];
  traps: string[];
  nearbyPois: string[];
}

function sanitizeAiPayload(raw: unknown): AiMonitorPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const symbol = clampStr(body.symbol, 24, 'XAUUSD');
  const signal = clampStr(body.signal, 12, 'WAIT');
  if (signal !== 'BUY' && signal !== 'SELL' && signal !== 'WAIT') return null;

  const tfBiasRaw =
    body.tfBias && typeof body.tfBias === 'object' ? (body.tfBias as Record<string, unknown>) : {};
  const tfBias: Record<string, string> = {};
  for (const tf of ['W1', 'D1', 'H4', 'H1', 'M15', 'M5', 'M1']) {
    tfBias[tf] = clampStr(tfBiasRaw[tf], 24, 'N/A');
  }

  return {
    symbol,
    currentPrice: clampNum(body.currentPrice),
    entryTf: clampStr(body.entryTf, 8, 'M5'),
    signal,
    setupTier: clampStr(body.setupTier, 8, 'WAIT'),
    alignedDirection: clampStr(body.alignedDirection, 16, 'NEUTRAL'),
    session: clampStr(body.session, 32, 'OFF_SESSION'),
    inKillzone: Boolean(body.inKillzone),
    primeToolSignal: clampStr(body.primeToolSignal, 32, 'NEUTRAL'),
    entryPrice: clampNum(body.entryPrice),
    slPrice: clampNum(body.slPrice),
    tp1: clampNum(body.tp1),
    tp2: clampNum(body.tp2),
    tp3: clampNum(body.tp3),
    rrTp3: clampNum(body.rrTp3),
    tfBias,
    reasons: clampStringList(body.reasons, 8, 180),
    traps: clampStringList(body.traps, 8, 180),
    nearbyPois: clampStringList(body.nearbyPois, 10, 140),
  };
}

const AI_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    verdict: {
      type: 'string',
      enum: ['STRONG', 'CAUTION', 'WAIT', 'TRAP'],
    },
    summaryHinglish: {
      type: 'string',
    },
    riskChecks: {
      type: 'array',
      items: { type: 'string' },
    },
    actionNoteHinglish: {
      type: 'string',
    },
  },
  required: ['verdict', 'summaryHinglish', 'riskChecks', 'actionNoteHinglish'],
};

const AI_SYSTEM_INSTRUCTION = [
  'You are a strict Smart Money Concepts (SMC) Lecture 01-12 second-opinion chart reviewer.',
  'Follow these non-negotiable rules: HH/LL confirm only after IDM sweep; HL/LH confirm after BOS; CHoCH and BOS require strict candle body close; respect HTF (1W/1D/4H/1H) top-down bias; avoid off-session trades, inside-day chop, and Prime Tool 01 buyer/seller traps; prefer 1:3+ RR to opposing liquidity (ERL).',
  'Write concise, plain Hinglish (no markdown bold ** or bullets). Keep summaryHinglish to 2-3 short sentences, riskChecks to 2-4 crisp checks, and actionNoteHinglish to 1 clear educational sentence.',
  'Never invent prices that were not given in the snapshot. This is educational rule verification, not financial advice.',
].join(' ');

export async function handleAiAnalyzeRequest(
  rawBody: unknown,
  clientIp: string,
  timeoutMs = 24_000
): Promise<CoreJsonResult> {
  const limit = checkAiRateLimit(clientIp || 'unknown');
  if (!limit.allowed) {
    return {
      status: 429,
      headers: { 'Retry-After': String(limit.retryAfterSec) },
      body: { error: `Free-tier AI rate limit: ${limit.retryAfterSec}s baad dobara try karo.` },
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        error:
          'AI monitor server par configured nahi hai. Netlify -> Site configuration -> Environment variables (ya AI Studio Settings > Secrets) me GEMINI_API_KEY set karo.',
      },
    };
  }

  const payload = sanitizeAiPayload(rawBody);
  if (!payload) {
    return { status: 400, body: { error: 'Invalid SMC snapshot payload.' } };
  }

  const promptText = [
    `Symbol: ${payload.symbol} | Live Price: ${payload.currentPrice ?? 'N/A'} | Entry TF: ${payload.entryTf}`,
    `Engine Verdict: ${payload.signal} (Tier: ${payload.setupTier}) | HTF Alignment: ${payload.alignedDirection}`,
    `Session: ${payload.session} | In Killzone: ${payload.inKillzone ? 'YES' : 'NO'} | Prime Tool 01: ${payload.primeToolSignal}`,
    `Timeframe Bias -> 1W:${payload.tfBias.W1}, 1D:${payload.tfBias.D1}, 4H:${payload.tfBias.H4}, 1H:${payload.tfBias.H1}, 15M:${payload.tfBias.M15}, 5M:${payload.tfBias.M5}, 1M:${payload.tfBias.M1}`,
    `Levels -> Entry:${payload.entryPrice ?? 'N/A'}, SL:${payload.slPrice ?? 'N/A'}, TP1:${payload.tp1 ?? 'N/A'}, TP2:${payload.tp2 ?? 'N/A'}, TP3:${payload.tp3 ?? 'N/A'}, RR:${payload.rrTp3 ?? 'N/A'}`,
    `Confirmed Reasons: ${payload.reasons.length > 0 ? payload.reasons.join(' | ') : 'None'}`,
    `Active Traps/Warnings: ${payload.traps.length > 0 ? payload.traps.join(' | ') : 'None'}`,
    `Nearest POIs/Levels: ${payload.nearbyPois.length > 0 ? payload.nearbyPois.join(' | ') : 'None'}`,
    'Review strictly against SMC Lecture 01-12 rules and return the required JSON.',
  ].join('\n');

  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const interactionPromise = ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: promptText,
      system_instruction: AI_SYSTEM_INSTRUCTION,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: AI_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('AI_TIMEOUT')), timeoutMs);
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]);
    const rawText = (interaction.output_text ?? '').trim();
    if (!rawText) {
      return { status: 502, body: { error: 'Gemini ne empty response bheja. Dobara try karo.' } };
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      return { status: 502, body: { error: 'Gemini response parse nahi ho paya. Dobara try karo.' } };
    }

    const verdictRaw = clampStr(parsed.verdict, 12, 'WAIT').toUpperCase();
    const verdict =
      verdictRaw === 'STRONG' || verdictRaw === 'CAUTION' || verdictRaw === 'WAIT' || verdictRaw === 'TRAP'
        ? verdictRaw
        : 'WAIT';

    return {
      status: 200,
      body: {
        verdict,
        summaryHinglish: clampStr(parsed.summaryHinglish, 600, 'Rule review complete.'),
        riskChecks: clampStringList(parsed.riskChecks, 5, 220),
        actionNoteHinglish: clampStr(parsed.actionNoteHinglish, 320, 'HTF confirmation ka wait karo.'),
        model: 'gemini-4-hydrogen',
        checkedAtIso: new Date().toISOString(),
      },
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'AI_TIMEOUT') {
      return {
        status: 504,
        body: { error: 'AI response slow tha (timeout). Thodi der baad AI Check dobara dabao.' },
      };
    }
    const status = extractHttpStatus(err);
    if (status === 429) {
      return {
        status: 429,
        body: { error: 'Gemini free-tier quota limit hit hui. Thodi der baad dobara try karo.' },
      };
    }
    if (status === 400 || status === 401 || status === 403) {
      return {
        status,
        body: {
          error:
            'Gemini API request reject hui. Hosting environment variables me apna API key check karo.',
        },
      };
    }
    return {
      status: 502,
      body: { error: 'Gemini AI monitor call fail hui. Thodi der baad dobara try karo.' },
    };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}
