import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  FileCode2,
  FolderSync,
  PlusCircle,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ALL_TIMEFRAMES,
  type CustomLectureModule,
  type Timeframe,
  type TimeframeStats,
} from '../types/trading';
import { parseMt5CsvText } from '../services/mt5CsvParser';
import {
  clearAllSampleCandles,
  clearCandlesForTimeframe,
  getCandlesForTimeframe,
  upsertCandlesIncremental,
} from '../services/idbStorage';
import {
  MT5_AUTOSYNC_EXPORTER_CODE,
  MT5_AUTOSYNC_EXPORTER_FILENAME,
  downloadMq5Script,
} from '../services/mt5ExporterScript';
import { CSV_TIMEZONE_PRESETS, toIstShortLabel } from '../utils/istTime';
import { StorageCleanupPanel } from './StorageCleanupPanel';

interface DataSyncHubViewProps {
  tfStats: TimeframeStats[];
  derivedFromByTf?: Partial<Record<Timeframe, Timeframe>>;
  onCandlesUpdated: () => Promise<void>;
  onAfterOfflineStorageClear?: (cleared: {
    candles: boolean;
    trades: boolean;
    mistakes: boolean;
    progress: boolean;
  }) => Promise<void>;
  onLoadSampleData?: () => Promise<void>;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => Promise<string>;
  onImportCustomLecture: (mod: CustomLectureModule) => Promise<void>;
  customModules: CustomLectureModule[];
}

type CsvManagerTab = 'VAULT' | 'MQ5_SCRIPT' | 'BACKUP_PLUGIN';

function fmtDateIst(ts: number | null): string {
  if (!ts) return '—';
  return toIstShortLabel(ts);
}

export const DataSyncHubView: React.FC<DataSyncHubViewProps> = ({
  tfStats,
  derivedFromByTf = {},
  onCandlesUpdated,
  onAfterOfflineStorageClear,
  onLoadSampleData,
  onExportBackup,
  onImportBackupFile,
  onImportCustomLecture,
  customModules,
}) => {
  const [activeTab, setActiveTab] = useState<CsvManagerTab>('VAULT');
  const [showMq5Modal, setShowMq5Modal] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedMq5, setCopiedMq5] = useState(false);
  const [uploadTimeframe, setUploadTimeframe] = useState<'AUTO' | Timeframe>('AUTO');
  const [sourceOffsetMinutes, setSourceOffsetMinutes] = useState<number>(0);

  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const lectureInputRef = useRef<HTMLInputElement | null>(null);

  const hasSampleData = tfStats.some((s) => s.source === 'sample');

  const ingestFileList = async (files: Array<{ name: string; text: string }>) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const summaries: string[] = [];
      const explicitTf = uploadTimeframe === 'AUTO' ? undefined : uploadTimeframe;
      for (const f of files) {
        if (!f.name.toLowerCase().endsWith('.csv') && !f.name.toLowerCase().endsWith('.txt')) {
          continue;
        }
        const parsed = parseMt5CsvText(
          f.text,
          f.name,
          files.length === 1 ? explicitTf : undefined,
          sourceOffsetMinutes
        );
        if (parsed.candles.length === 0) continue;
        const res = await upsertCandlesIncremental(parsed.timeframe, parsed.candles, 'mt5');
        summaries.push(
          `${parsed.timeframe}: +${res.insertedOrUpdated.toLocaleString()} bars (${res.totalForTimeframe.toLocaleString()} total, ${parsed.skippedRows} skipped)`
        );
      }
      if (summaries.length === 0) {
        setErrorMsg(
          'CSV me valid OHLC rows nahi mili. <DATE> <TIME> <OPEN> <HIGH> <LOW> <CLOSE> ya TradingView time,open,high,low,close format check karo.'
        );
      } else {
        await onCandlesUpdated();
        const tzLabel =
          CSV_TIMEZONE_PRESETS.find((p) => p.offsetMinutes === sourceOffsetMinutes)?.shortLabel ??
          'UTC';
        setStatusMsg(
          `CSV upload safal (${tzLabel} → IST auto-converted, progress safe) — ${summaries.join(' · ')}`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'CSV file padhne me error aaya.');
    } finally {
      setBusy(false);
    }
  };

  const handleClearSample = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const cleared = await clearAllSampleCandles();
      await onCandlesUpdated();
      setStatusMsg(
        cleared > 0
          ? `${cleared} sample timeframe hata diye gaye. Ab sirf aapka CSV dikhega.`
          : 'Koi sample data nahi mila.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleClearTf = async (tf: Timeframe) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await clearCandlesForTimeframe(tf);
      await onCandlesUpdated();
      setStatusMsg(`${tf} ke saare candles clear ho gaye.`);
    } finally {
      setBusy(false);
    }
  };

  const handleSyncMt5Folder = async () => {
    const picker = (
      window as unknown as {
        showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
      }
    ).showDirectoryPicker;

    if (!picker) {
      csvInputRef.current?.click();
      return;
    }

    try {
      const dirHandle = await picker();
      const loaded: Array<{ name: string; text: string }> = [];
      for await (const [, handle] of (
        dirHandle as unknown as {
          entries: () => AsyncIterable<[string, FileSystemHandle]>;
        }
      ).entries()) {
        if (handle.kind === 'file' && handle.name.toLowerCase().endsWith('.csv')) {
          const file = await (handle as FileSystemFileHandle).getFile();
          const text = await file.text();
          loaded.push({ name: file.name, text });
        }
      }
      if (loaded.length === 0) {
        setErrorMsg(
          'Is folder me koi .csv file nahi mili. Pehle MT5 me SMC_AutoSync_Exporter.mq5 chalao.'
        );
        return;
      }
      await ingestFileList(loaded);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorMsg(err instanceof Error ? err.message : 'Folder sync fail ho gaya.');
      }
    }
  };

  const handleManualCsvChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const loaded: Array<{ name: string; text: string }> = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      loaded.push({ name: f.name, text: await f.text() });
    }
    e.target.value = '';
    await ingestFileList(loaded);
  };

  const handleCopyMq5 = async () => {
    await navigator.clipboard.writeText(MT5_AUTOSYNC_EXPORTER_CODE);
    setCopiedMq5(true);
    setStatusMsg('SMC_AutoSync_Exporter.mq5 clipboard me copy ho gaya — ab MetaEditor me paste karo.');
    setTimeout(() => setCopiedMq5(false), 2200);
  };

  const handleExportTimeframeCsv = async (tf: Timeframe) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const bars = await getCandlesForTimeframe(tf);
      if (bars.length === 0) {
        setErrorMsg(`${tf} timeframe me export karne ke liye koi candle nahi hai.`);
        return;
      }
      const lines = ['<DATE>\t<TIME>\t<OPEN>\t<HIGH>\t<LOW>\t<CLOSE>\t<TICKVOL>'];
      for (const b of bars) {
        const d = new Date(b.time * 1000).toISOString();
        const dateStr = d.slice(0, 10).replace(/-/g, '.');
        const timeStr = d.slice(11, 19);
        lines.push(`${dateStr}\t${timeStr}\t${b.open}\t${b.high}\t${b.low}\t${b.close}\t${b.tickVolume ?? 100}`);
      }
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `XAUUSD_${tf}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusMsg(`XAUUSD_${tf}.csv (${bars.length.toLocaleString()} bars) export ho gaya — Mobile par seedha CSV Upload kar sakte ho!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'CSV export fail hua.');
    } finally {
      setBusy(false);
    }
  };

  const handleBackupImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    e.target.value = '';
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const msg = await onImportBackupFile(f);
      setStatusMsg(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Backup JSON file galat hai.');
    }
  };

  const handleCustomLectureImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    e.target.value = '';
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await f.text();
      const parsed = JSON.parse(text) as CustomLectureModule;
      if (!parsed.lectureCode || !Array.isArray(parsed.topics) || !Array.isArray(parsed.rules)) {
        throw new Error('JSON me lectureCode, topics[], aur rules[] hona zaroori hai.');
      }
      parsed.importedAt = new Date().toISOString();
      await onImportCustomLecture(parsed);
      const qCount = Array.isArray(parsed.questions) ? parsed.questions.length : 0;
      setStatusMsg(
        `${parsed.lectureCode} (${parsed.title ?? 'Naya Lecture'}) import ho gaya — ${parsed.topics.length} topics, ${parsed.rules.length} rules aur ${qCount} sawal add ho gaye!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lecture JSON import fail ho gaya.');
    }
  };

  const downloadSampleLectureJson = () => {
    const template: CustomLectureModule = {
      lectureCode: 'L13',
      title: 'Advanced Order Flow CVD & Absorption (Custom Template)',
      importedAt: new Date().toISOString(),
      topics: [
        {
          id: 'T45_CUSTOM_CVD_ABSORPTION',
          lectureIntroduced: 'L13',
          cumulativeLecturesActive: [
            'L01',
            'L02',
            'L03',
            'L04',
            'L05',
            'L06',
            'L07',
            'L08',
            'L09',
            'L10',
            'L11',
            'L12',
            'L13',
          ],
          name: 'Custom Module: Limit Absorption & CVD Divergence',
          prerequisites: ['T44_ORDER_FLOW_EXECUTION_SMC_CONFLUENCE_AND_DATA_BOUNDARY'],
          ruleIds: ['L13-A01'],
          primaryTimeframes: ['H1', 'M15', 'M5'],
          targetLevels: 1,
          indexedHistoricalLevels: 1,
          verificationStatus: 'USER_IMPORTED_CUSTOM_MODULE',
        },
      ],
      rules: [
        {
          id: 'L13-A01',
          lecture: 'L13',
          section: 'Absorption Verification',
          category: 'A',
          graded: true,
          summary:
            'HTF Bearish PoI par strong buying ke baad bhi price upar na jaye to ye Passive Limit Absorption hai.',
          topicId: 'T45_CUSTOM_CVD_ABSORPTION',
        },
      ],
      questions: [
        {
          id: 'L13-Q01',
          lecture: 'L13',
          ruleIds: ['L13-A01'],
          topicId: 'T45_CUSTOM_CVD_ABSORPTION',
          cumulative: true,
          prompt:
            'HTF Bearish PoI par tez BUY pressure ke baad bhi price upar break nahi kar pa raha — ye kya dikhata hai?',
          correctOption:
            'Passive institutional limit sell absorption — breakout buyers trap ho rahe hain',
          distractors: [
            {
              text: 'Pakka bullish breakout — turant BUY karo',
              whyWrong: 'Absorption par price rukta hai, breakout nahi deta.',
            },
            {
              text: 'Market band hai',
              whyWrong: 'Live volume absorb ho raha hai.',
            },
            {
              text: 'Sirf RSI signal hai',
              whyWrong: 'Indicators institutional orderflow nahi batate.',
            },
          ],
        },
      ],
    };
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lecture_13_module_template.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header + Always-Ready Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            CSV Manager, MT5 Auto-Sync & Progress Backup
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            6 XAUUSD timeframes offline IndexedDB me save hote hain (zero duplicate, progress safe) · Safe local <code className="font-mono text-slate-800">.mq5</code> script · 1-Click JSON Progress Backup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleSyncMt5Folder}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
          >
            <FolderSync className="h-3.5 w-3.5" />
            {busy ? 'Sync Ho Raha Hai...' : 'Sync Latest MT5 Data'}
          </button>
          <button
            type="button"
            onClick={() => setShowMq5Modal(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            SMC_AutoSync_Exporter.mq5
          </button>
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Progress (.json)
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Progress (.json)
          </button>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,.txt"
        multiple
        className="hidden"
        onChange={handleManualCsvChange}
      />
      <input
        ref={backupInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleBackupImport}
      />
      <input
        ref={lectureInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleCustomLectureImport}
      />

      {statusMsg && (
        <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          {errorMsg}
        </div>
      )}

      {/* CSV Manager Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2 text-xs">
        {(
          [
            ['VAULT', '1. IndexedDB CSV Vault (6 Timeframes)'],
            ['MQ5_SCRIPT', '2. SMC_AutoSync_Exporter.mq5 Script'],
            ['BACKUP_PLUGIN', '3. Export/Import Progress (.json) & Lecture 13+'],
          ] as Array<[CsvManagerTab, string]>
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => setActiveTab(tabId)}
            className={`rounded-md px-3.5 py-2 font-medium transition-colors whitespace-nowrap ${
              activeTab === tabId
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: IndexedDB 6-Timeframe Vault */}
      {activeTab === 'VAULT' && (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Apna CSV Upload &amp; Local Vault (IST UTC+5:30 Display)
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={uploadTimeframe}
                onChange={(e) => setUploadTimeframe(e.target.value as 'AUTO' | Timeframe)}
                aria-label="CSV Timeframe"
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800"
              >
                <option value="AUTO">TF: Auto-Detect</option>
                {ALL_TIMEFRAMES.map((tf) => (
                  <option key={tf} value={tf}>
                    TF: {tf}
                  </option>
                ))}
              </select>
              <select
                value={sourceOffsetMinutes}
                onChange={(e) => setSourceOffsetMinutes(Number(e.target.value))}
                aria-label="CSV Source Timezone"
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
              >
                {CSV_TIMEZONE_PRESETS.map((p) => (
                  <option key={p.offsetMinutes} value={p.offsetMinutes}>
                    CSV Time: {p.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => csvInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload CSV File
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSyncMt5Folder}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
              >
                <FolderSync className="h-3.5 w-3.5" />
                Sync MT5 Folder
              </button>
              {hasSampleData && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleClearSample()}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Sample Hatao
                </button>
              )}
              {!hasSampleData && onLoadSampleData && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onLoadSampleData();
                      setStatusMsg('Optional Demo Sample data load ho gaya. Jab chaho apna CSV upload karke replace kar sakte ho.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
                >
                  Demo Sample Load Karo
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Timeframe</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Stored Bars</th>
                  <th className="py-2.5 px-4 font-semibold">Date Range (IST · UTC+5:30)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Source &amp; Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {tfStats.map((st) => {
                  const derivedFrom = derivedFromByTf[st.timeframe];
                  return (
                  <tr key={st.timeframe}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">XAUUSD {st.timeframe}</td>
                    <td className="py-2.5 px-4 text-right text-slate-800">{st.count.toLocaleString()}</td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {fmtDateIst(st.firstTime)} → {fmtDateIst(st.lastTime)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-sans">
                      <div className="inline-flex items-center justify-end gap-2">
                        {derivedFrom ? (
                          <span className="text-blue-700 font-medium">
                            Auto from {derivedFrom} (100% OHLC)
                          </span>
                        ) : st.source === 'mt5' ? (
                          <span className="text-emerald-700 font-semibold">Aapka Real CSV</span>
                        ) : st.source === 'sample' ? (
                          <span className="text-amber-700 font-medium">Demo Sample Data</span>
                        ) : (
                          <span className="text-slate-400">Khali (CSV Upload Karo)</span>
                        )}
                        {st.count > 0 && !derivedFrom && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleExportTimeframeCsv(st.timeframe)}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                              title="Is timeframe ka CSV download karo"
                            >
                              Export
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleClearTf(st.timeframe)}
                              className="rounded border border-rose-200 bg-white px-2 py-0.5 text-[10px] font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                              title="Is timeframe ka data hatao"
                            >
                              Clear
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 leading-relaxed space-y-1">
            <div>
              <strong className="text-slate-900">100% Offline &amp; Multi-Year CSV Ready:</strong> Kitne bhi saal ka MT5 CSV (<code className="font-mono text-slate-800">D1, H4, H1, M15, M5, M1</code>) ek baar upload karo — IndexedDB + PWA cache se bina internet ke bhi poora Terminal aur Mode B Date Replay chalega.
            </div>
            <div>
              <strong className="text-slate-900">PC ↔ Mobile Sync (Zero Login Needed):</strong> PC par <strong className="text-slate-900">Export Progress (.json)</strong> aur zarurat ho to <strong className="text-slate-900">CSV Export</strong> download karke Mobile browser me import kar lo — progress, demo balance, aur historical dates dono devices par match ho jayenge.
            </div>
          </div>
          <div className="p-4 border-t border-slate-200 bg-slate-50/40">
            <StorageCleanupPanel
              tfStats={tfStats}
              onAfterClear={async (cleared) => {
                if (onAfterOfflineStorageClear) {
                  await onAfterOfflineStorageClear(cleared);
                } else {
                  await onCandlesUpdated();
                }
              }}
            />
          </div>
        </div>
      )}

      {/* TAB 2: Companion MQL5 Auto-Sync Exporter Script */}
      {activeTab === 'MQ5_SCRIPT' && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FileCode2 className="h-4 w-4 text-emerald-700" />
                <span>{MT5_AUTOSYNC_EXPORTER_FILENAME} (100% Local & Safe)</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Koi broker password ya API key nahi lagta! Ye script aapke local MetaTrader 5 ke andar chal kar 6 closed-bar CSV files (<code className="font-mono text-slate-800">MQL5/Files/SMC_Sync/</code>) auto-export karta hai.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={downloadMq5Script}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#089981] px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Download .mq5
              </button>
              <button
                type="button"
                onClick={handleCopyMq5}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
              >
                {copiedMq5 ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedMq5 ? 'Copy Ho Gaya' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={() => setShowMq5Modal(true)}
                className="rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                Full Modal View
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded border border-slate-200 bg-slate-50 p-3">
              <div className="font-mono font-semibold text-blue-700">Step 1</div>
              <div className="mt-1 text-slate-700">
                Upar se <strong className="text-slate-900">Download .mq5</strong> karo aur MT5 me <span className="font-mono">MQL5/Experts/</span> folder me rakho.
              </div>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 p-3">
              <div className="font-mono font-semibold text-blue-700">Step 2</div>
              <div className="mt-1 text-slate-700">
                MetaEditor khol kar <strong className="text-slate-900">Compile (F7)</strong> dabao — zero errors ke saath ready ho jayega.
              </div>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 p-3">
              <div className="font-mono font-semibold text-blue-700">Step 3</div>
              <div className="mt-1 text-slate-700">
                MT5 me XAUUSD chart par attach karo — ye har 15 min me <span className="font-mono">MQL5/Files/SMC_Sync/</span> update karega.
              </div>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 p-3">
              <div className="font-mono font-semibold text-emerald-700">Step 4</div>
              <div className="mt-1 text-slate-700">
                Yahan <strong className="text-slate-900">Sync Latest MT5 Data</strong> dabao aur <span className="font-mono">SMC_Sync</span> folder choose karo!
              </div>
            </div>
          </div>

          <pre className="max-h-[420px] overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3.5 font-mono text-[11px] leading-relaxed text-slate-800">
            {MT5_AUTOSYNC_EXPORTER_CODE}
          </pre>
        </div>
      )}

      {/* TAB 3: Progress Backup (.json) + Future Lecture Module Plug-In */}
      {activeTab === 'BACKUP_PLUGIN' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">
              1-Click Export / Import Progress (.json)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Is backup me sirf aapka lightweight learning metadata (<code className="font-mono text-slate-800">USER_PROGRESS</code>, <code className="font-mono text-slate-800">MISTAKE_DATABASE</code>, <code className="font-mono text-slate-800">TRADING_JOURNAL</code>, <code className="font-mono text-slate-800">WEAKNESS_HEATMAP</code>, <code className="font-mono text-slate-800">SCENARIO_TIMESTAMPS</code>) save hota hai — heavy raw OHLC candles kabhi export nahi hote.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Export Progress (.json)
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Progress (.json)
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Future Video / Lecture 13+ 1-Click Plug-In
              </h3>
              <span className="font-mono text-xs text-slate-500">
                {customModules.length} imported
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Naya Lecture 13+ JSON rulebook bina code badle 1 click me add karo — uske saare rules aur curated sawal turant Study &amp; Quiz aur Concept Vault me add ho jayenge.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => lectureInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Import New Lecture Module (JSON)
              </button>
              <button
                type="button"
                onClick={downloadSampleLectureJson}
                className="rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                L13 Template Download
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Modal for SMC_AutoSync_Exporter.mq5 Script */}
      {showMq5Modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="SMC_AutoSync_Exporter.mq5 Script Modal"
        >
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <FileCode2 className="h-4 w-4 text-emerald-700" />
                  <span>{MT5_AUTOSYNC_EXPORTER_FILENAME}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  Local MT5 Auto-Exporter (XAUUSD D1/H4/H1/M15/M5/M1 → MQL5/Files/SMC_Sync/) · Zero Broker Password.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={downloadMq5Script}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#089981] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download .mq5
                </button>
                <button
                  type="button"
                  onClick={handleCopyMq5}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                >
                  {copiedMq5 ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedMq5 ? 'Copy Ho Gaya' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMq5Modal(false)}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                  aria-label="Modal band karo"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 bg-slate-50">
              <pre className="font-mono text-[11px] leading-relaxed text-slate-800">
                {MT5_AUTOSYNC_EXPORTER_CODE}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
              <span>
                MT5 me chalane ke baad <strong className="text-slate-900">Sync Latest MT5 Data</strong> dabao aur <span className="font-mono text-slate-800">SMC_Sync</span> folder choose karo.
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowMq5Modal(false);
                  void handleSyncMt5Folder();
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <FolderSync className="h-3.5 w-3.5" />
                Sync Latest MT5 Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
