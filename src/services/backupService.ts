import type {
  CustomLectureModule,
  MistakeLogRecord,
  ProgressBackupPayload,
  SimulatedTrade,
  UserProgressState,
} from '../types/trading';

export function buildWeaknessHeatmap(
  progress: UserProgressState,
  mistakes: MistakeLogRecord[]
): Record<string, { wrong: number; total: number; accuracy: number }> {
  const map: Record<string, { wrong: number; total: number; accuracy: number }> = {};

  for (const [topicId, st] of Object.entries(progress.topics)) {
    const total = st.correctCount + st.wrongCount;
    map[topicId] = {
      wrong: st.wrongCount,
      total,
      accuracy: total > 0 ? Math.round((st.correctCount / total) * 100) : 100,
    };
  }

  for (const m of mistakes) {
    if (!map[m.topicId]) {
      map[m.topicId] = { wrong: 1, total: 1, accuracy: 0 };
    }
  }

  return map;
}

export function createProgressBackupPayload(
  progress: UserProgressState,
  mistakes: MistakeLogRecord[],
  trades: SimulatedTrade[],
  customLectures: CustomLectureModule[]
): ProgressBackupPayload {
  return {
    schemaVersion: '1.0.0',
    exportedAtIso: new Date().toISOString(),
    note: 'Lightweight SMC metadata backup only (zero raw OHLC candle arrays). Safe to import on any device.',
    USER_PROGRESS: progress,
    MISTAKE_DATABASE: mistakes,
    TRADING_JOURNAL: trades,
    WEAKNESS_HEATMAP: buildWeaknessHeatmap(progress, mistakes),
    SCENARIO_TIMESTAMPS: progress.scenarioTimestamps,
    CUSTOM_LECTURES: customLectures,
  };
}

export function downloadProgressBackupJson(payload: ProgressBackupPayload): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `smc_progress_backup_${dateTag}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateProgressBackupJson(raw: unknown): ProgressBackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid JSON backup file.');
  }
  const obj = raw as Record<string, unknown>;
  if (!obj.USER_PROGRESS || !Array.isArray(obj.MISTAKE_DATABASE) || !Array.isArray(obj.TRADING_JOURNAL)) {
    throw new Error('Backup JSON is missing required USER_PROGRESS, MISTAKE_DATABASE, or TRADING_JOURNAL fields.');
  }
  return obj as unknown as ProgressBackupPayload;
}
