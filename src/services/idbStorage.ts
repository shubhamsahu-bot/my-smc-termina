import type {
  Candle,
  CustomLectureModule,
  MistakeLogRecord,
  SeenScenarioRecord,
  SimulatedTrade,
  StoredCandle,
  Timeframe,
  TimeframeStats,
  UserProgressState,
} from '../types/trading';
import { ALL_TIMEFRAMES } from '../types/trading';

const DB_NAME = 'smc_institutional_terminal_v1';
const DB_VERSION = 2;

const STORE_CANDLES = 'candles';
const STORE_STATE = 'app_state';
const STORE_MISTAKES = 'mistakes';
const STORE_TRADES = 'trades';
const STORE_CUSTOM_LECTURES = 'custom_lectures';
const STORE_SCENARIO_HISTORY = 'scenario_history';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CANDLES)) {
        const store = db.createObjectStore(STORE_CANDLES, { keyPath: ['timeframe', 'time'] });
        store.createIndex('by_timeframe', 'timeframe', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_STATE)) {
        db.createObjectStore(STORE_STATE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_MISTAKES)) {
        db.createObjectStore(STORE_MISTAKES, { keyPath: 'recordId' });
      }
      if (!db.objectStoreNames.contains(STORE_TRADES)) {
        db.createObjectStore(STORE_TRADES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CUSTOM_LECTURES)) {
        db.createObjectStore(STORE_CUSTOM_LECTURES, { keyPath: 'lectureCode' });
      }
      if (!db.objectStoreNames.contains(STORE_SCENARIO_HISTORY)) {
        const scStore = db.createObjectStore(STORE_SCENARIO_HISTORY, { keyPath: 'key' });
        scStore.createIndex('by_topic', 'topicId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request error'));
  });
}

function txComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction error'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/**
 * Zero-duplicate incremental append for XAUUSD candles.
 * Never resets user progress, mistakes, or topic mastery.
 * If real MT5 data is imported for a timeframe that previously held sample data,
 * clears only the sample bars for that timeframe before inserting real MT5 bars.
 */
export async function upsertCandlesIncremental(
  timeframe: Timeframe,
  candles: Candle[],
  source: 'mt5' | 'sample'
): Promise<{ insertedOrUpdated: number; totalForTimeframe: number }> {
  const db = await openDb();

  if (source === 'mt5') {
    // Check if any existing records are sample bars; purge ONLY sample bars (never touch existing mt5 data)
    const existing = await getCandlesForTimeframe(timeframe);
    const sampleBars = existing.filter((c) => c.source === 'sample');
    if (sampleBars.length > 0) {
      const delTx = db.transaction(STORE_CANDLES, 'readwrite');
      const store = delTx.objectStore(STORE_CANDLES);
      for (const s of sampleBars) {
        store.delete([timeframe, s.time]);
      }
      await txComplete(delTx);
    }
  }

  // Batch writes in chunks of 2,500 so large multi-year M1/M5 CSVs stay snappy
  const BATCH = 2500;
  for (let i = 0; i < candles.length; i += BATCH) {
    const slice = candles.slice(i, i + BATCH);
    const tx = db.transaction(STORE_CANDLES, 'readwrite');
    const store = tx.objectStore(STORE_CANDLES);
    for (const c of slice) {
      const rec: StoredCandle = {
        ...c,
        timeframe,
        source,
      };
      store.put(rec);
    }
    await txComplete(tx);
  }

  const countTx = db.transaction(STORE_CANDLES, 'readonly');
  const totalForTimeframe = await reqToPromise(
    countTx.objectStore(STORE_CANDLES).index('by_timeframe').count(IDBKeyRange.only(timeframe))
  );

  return { insertedOrUpdated: candles.length, totalForTimeframe };
}

export async function getCandlesForTimeframe(timeframe: Timeframe): Promise<StoredCandle[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_CANDLES, 'readonly');
  const idx = tx.objectStore(STORE_CANDLES).index('by_timeframe');
  const rows = (await reqToPromise(idx.getAll(IDBKeyRange.only(timeframe)))) as StoredCandle[];
  rows.sort((a, b) => a.time - b.time);
  return rows;
}

export async function getAllTimeframeStats(): Promise<TimeframeStats[]> {
  const db = await openDb();
  const stats: TimeframeStats[] = [];

  for (const tf of ALL_TIMEFRAMES) {
    const tx = db.transaction(STORE_CANDLES, 'readonly');
    const idx = tx.objectStore(STORE_CANDLES).index('by_timeframe');
    const count = await reqToPromise(idx.count(IDBKeyRange.only(tf)));
    if (count === 0) {
      stats.push({ timeframe: tf, count: 0, firstTime: null, lastTime: null, source: 'empty' });
      continue;
    }

    const firstRec = await new Promise<StoredCandle | null>((resolve, reject) => {
      const cReq = idx.openCursor(IDBKeyRange.only(tf), 'next');
      cReq.onsuccess = () => resolve(cReq.result ? (cReq.result.value as StoredCandle) : null);
      cReq.onerror = () => reject(cReq.error);
    });
    const lastRec = await new Promise<StoredCandle | null>((resolve, reject) => {
      const cReq = idx.openCursor(IDBKeyRange.only(tf), 'prev');
      cReq.onsuccess = () => resolve(cReq.result ? (cReq.result.value as StoredCandle) : null);
      cReq.onerror = () => reject(cReq.error);
    });

    stats.push({
      timeframe: tf,
      count,
      firstTime: firstRec?.time ?? null,
      lastTime: lastRec?.time ?? null,
      source: lastRec?.source ?? 'sample',
    });
  }

  return stats;
}

export function createDefaultProgress(): UserProgressState {
  const today = new Date().toISOString().slice(0, 10);
  return {
    accountBalance: 100000,
    propFirmAccountSize: 100000,
    defaultRiskPercent: 1.0,
    unlockedLectureIndex: 12, // Allow exploring cumulative L01..L12 while tracking mastery strictly
    grandSynthesisUnlocked: true,
    totalQuestionsAnswered: 0,
    totalCorrect: 0,
    currentStreak: 0,
    bestStreak: 0,
    topics: {},
    discipline: {
      sessionDate: today,
      realizedR: 0,
      consecutiveLosses: 0,
      cooldownUntilMs: null,
      greedPenaltiesCount: 0,
      dailyTargetLocked: false,
    },
    scenarioTimestamps: {},
    completedPracticeLevels: [],
  };
}

export async function loadUserProgress(): Promise<UserProgressState> {
  const db = await openDb();
  const tx = db.transaction(STORE_STATE, 'readonly');
  const row = (await reqToPromise(tx.objectStore(STORE_STATE).get('USER_PROGRESS'))) as
    | { key: string; value: UserProgressState }
    | undefined;
  return row?.value ?? createDefaultProgress();
}

export async function saveUserProgress(progress: UserProgressState): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_STATE, 'readwrite');
  tx.objectStore(STORE_STATE).put({ key: 'USER_PROGRESS', value: progress });
  await txComplete(tx);
}

export async function loadMistakes(): Promise<MistakeLogRecord[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_MISTAKES, 'readonly');
  const rows = (await reqToPromise(tx.objectStore(STORE_MISTAKES).getAll())) as MistakeLogRecord[];
  rows.sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));
  return rows;
}

export async function saveMistake(record: MistakeLogRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_MISTAKES, 'readwrite');
  tx.objectStore(STORE_MISTAKES).put(record);
  await txComplete(tx);
}

export async function replaceAllMistakes(records: MistakeLogRecord[]): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_MISTAKES, 'readwrite');
  const store = tx.objectStore(STORE_MISTAKES);
  store.clear();
  for (const r of records) store.put(r);
  await txComplete(tx);
}

export async function loadTrades(): Promise<SimulatedTrade[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_TRADES, 'readonly');
  const rows = (await reqToPromise(tx.objectStore(STORE_TRADES).getAll())) as SimulatedTrade[];
  rows.sort((a, b) => b.openedAtIso.localeCompare(a.openedAtIso));
  return rows;
}

export async function saveTrade(trade: SimulatedTrade): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_TRADES, 'readwrite');
  tx.objectStore(STORE_TRADES).put(trade);
  await txComplete(tx);
}

export async function replaceAllTrades(trades: SimulatedTrade[]): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_TRADES, 'readwrite');
  const store = tx.objectStore(STORE_TRADES);
  store.clear();
  for (const t of trades) store.put(t);
  await txComplete(tx);
}

export async function loadCustomLectures(): Promise<CustomLectureModule[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_CUSTOM_LECTURES, 'readonly');
  return (await reqToPromise(
    tx.objectStore(STORE_CUSTOM_LECTURES).getAll()
  )) as CustomLectureModule[];
}

export async function saveCustomLecture(mod: CustomLectureModule): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_CUSTOM_LECTURES, 'readwrite');
  tx.objectStore(STORE_CUSTOM_LECTURES).put(mod);
  await txComplete(tx);
}

export function buildSeenScenarioKey(
  topicId: string,
  candleTimestamp: number,
  patternHash: string
): string {
  return `${topicId}::${candleTimestamp}::${patternHash}`;
}

export async function loadSeenScenarioKeys(): Promise<Set<string>> {
  const db = await openDb();
  const tx = db.transaction(STORE_SCENARIO_HISTORY, 'readonly');
  const keys = (await reqToPromise(tx.objectStore(STORE_SCENARIO_HISTORY).getAllKeys())) as string[];
  return new Set(keys);
}

export async function recordSeenScenario(rec: SeenScenarioRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_SCENARIO_HISTORY, 'readwrite');
  tx.objectStore(STORE_SCENARIO_HISTORY).put(rec);
  await txComplete(tx);
}

export async function clearSampleCandlesForTimeframe(timeframe: Timeframe): Promise<void> {
  const existing = await getCandlesForTimeframe(timeframe);
  if (existing.length === 0 || existing.some((c) => c.source === 'mt5')) return;
  const db = await openDb();
  const tx = db.transaction(STORE_CANDLES, 'readwrite');
  const idx = tx.objectStore(STORE_CANDLES).index('by_timeframe');
  const keys = await reqToPromise(idx.getAllKeys(IDBKeyRange.only(timeframe)));
  for (const k of keys) {
    tx.objectStore(STORE_CANDLES).delete(k);
  }
  await txComplete(tx);
}
export async function clearCandlesForTimeframe(timeframe: Timeframe): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_CANDLES, 'readwrite');
  const idx = tx.objectStore(STORE_CANDLES).index('by_timeframe');
  const keys = await reqToPromise(idx.getAllKeys(IDBKeyRange.only(timeframe)));
  for (const k of keys) {
    tx.objectStore(STORE_CANDLES).delete(k);
  }
  await txComplete(tx);
}

export async function clearAllSampleCandles(): Promise<number> {
  let clearedTimeframes = 0;
  for (const tf of ALL_TIMEFRAMES) {
    const existing = await getCandlesForTimeframe(tf);
    if (existing.length > 0 && existing.every((c) => c.source === 'sample')) {
      await clearCandlesForTimeframe(tf);
      clearedTimeframes += 1;
    }
  }
  return clearedTimeframes;
}

export async function clearAllCandles(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_CANDLES, 'readwrite');
  tx.objectStore(STORE_CANDLES).clear();
  await txComplete(tx);
}

export async function clearAllOfflineStorage(options: {
  candles: boolean;
  trades: boolean;
  mistakes: boolean;
  progress: boolean;
}): Promise<void> {
  const storesToClear: string[] = [];
  if (options.candles) storesToClear.push(STORE_CANDLES);
  if (options.trades) storesToClear.push(STORE_TRADES);
  if (options.mistakes) storesToClear.push(STORE_MISTAKES);
  if (options.progress) {
    storesToClear.push(STORE_STATE);
    storesToClear.push(STORE_SCENARIO_HISTORY);
  }
  if (storesToClear.length === 0) return;
  const db = await openDb();
  const tx = db.transaction(storesToClear, 'readwrite');
  for (const name of storesToClear) {
    tx.objectStore(name).clear();
  }
  await txComplete(tx);
}

export async function estimateBrowserStorage(): Promise<{ usageMb: number; quotaMb: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    const usage = typeof est.usage === 'number' ? est.usage : 0;
    const quota = typeof est.quota === 'number' ? est.quota : 0;
    return {
      usageMb: Number((usage / (1024 * 1024)).toFixed(2)),
      quotaMb: Number((quota / (1024 * 1024)).toFixed(0)),
    };
  } catch {
    return null;
  }
}

