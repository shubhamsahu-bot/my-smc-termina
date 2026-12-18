export const MT5_AUTOSYNC_EXPORTER_FILENAME = 'SMC_AutoSync_Exporter.mq5';

export const MT5_AUTOSYNC_EXPORTER_CODE = `//+------------------------------------------------------------------+
//|                                        SMC_AutoSync_Exporter.mq5 |
//|     Institutional SMC Muscle Memory Training System - Local Sync |
//|   Exports XAUUSD (D1, H4, H1, M15, M5, M1) to MQL5/Files/SMC_Sync|
//|         100% Local & Safe — Zero Broker Password Required        |
//+------------------------------------------------------------------+
#property copyright "Institutional SMC Training System"
#property version   "1.00"
#property strict

input string   InpSymbol       = "XAUUSD";    // Broker Symbol (e.g. XAUUSD, XAUUSDm, GOLD)
input string   InpExportFolder = "SMC_Sync";  // Output folder inside MQL5/Files/
input int      InpBarsD1       = 1500;        // Max D1 bars to export
input int      InpBarsH4       = 3000;        // Max H4 bars to export
input int      InpBarsH1       = 6000;        // Max H1 bars to export
input int      InpBarsM15      = 12000;       // Max M15 bars to export
input int      InpBarsM5       = 25000;       // Max M5 bars to export
input int      InpBarsM1       = 40000;       // Max M1 bars to export
input int      InpTimerMinutes = 15;          // Auto-export interval when attached as EA

ENUM_TIMEFRAMES g_tfs[6]    = { PERIOD_D1, PERIOD_H4, PERIOD_H1, PERIOD_M15, PERIOD_M5, PERIOD_M1 };
string          g_names[6]  = { "D1",      "H4",      "H1",      "M15",      "M5",      "M1"      };

//+------------------------------------------------------------------+
int OnInit()
{
   SymbolSelect(InpSymbol, true);
   ExportAllTimeframes();
   EventSetTimer(MathMax(1, InpTimerMinutes) * 60);
   Print("SMC_AutoSync_Exporter initialized. Auto-syncing every ", InpTimerMinutes, " min to MQL5\\\\Files\\\\", InpExportFolder);
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

void OnTimer()
{
   ExportAllTimeframes();
}

void OnTick()
{
   // Lightweight: actual export runs on init & timer to avoid tick overhead
}

//+------------------------------------------------------------------+
void ExportAllTimeframes()
{
   int limits[6];
   limits[0] = InpBarsD1;
   limits[1] = InpBarsH4;
   limits[2] = InpBarsH1;
   limits[3] = InpBarsM15;
   limits[4] = InpBarsM5;
   limits[5] = InpBarsM1;

   int totalExported = 0;

   for(int i = 0; i < 6; i++)
   {
      int count = ExportSingleTimeframe(InpSymbol, g_tfs[i], g_names[i], limits[i]);
      if(count > 0) totalExported += count;
   }

   WriteSyncManifest(totalExported);
}

//+------------------------------------------------------------------+
int ExportSingleTimeframe(string sym, ENUM_TIMEFRAMES tf, string tfLabel, int maxBars)
{
   MqlRates rates[];
   ArraySetAsSeries(rates, false); // Oldest -> Newest chronological order

   // Shift=1 excludes currently forming live bar to maintain strict zero-lookahead closed OHLC
   int copied = CopyRates(sym, tf, 1, maxBars, rates);
   if(copied <= 0)
   {
      Print("SMC_AutoSync Warning: CopyRates failed for ", sym, " ", tfLabel, " err=", GetLastError());
      return 0;
   }

   string relPath = InpExportFolder + "\\\\" + sym + "_" + tfLabel + ".csv";
   int handle = FileOpen(relPath, FILE_WRITE | FILE_CSV | FILE_ANSI, '\\t');
   if(handle == INVALID_HANDLE)
   {
      Print("SMC_AutoSync Error: Cannot open ", relPath, " err=", GetLastError());
      return 0;
   }

   // Standard IC Markets / MT5 Header Format
   FileWrite(handle, "<DATE>", "<TIME>", "<OPEN>", "<HIGH>", "<LOW>", "<CLOSE>", "<TICKVOL>", "<VOL>", "<SPREAD>");

   int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
   if(digits <= 0) digits = 2;

   for(int i = 0; i < copied; i++)
   {
      string dStr = TimeToString(rates[i].time, TIME_DATE);
      string tStr = TimeToString(rates[i].time, TIME_SECONDS);
      FileWrite(
         handle,
         dStr,
         tStr,
         DoubleToString(rates[i].open, digits),
         DoubleToString(rates[i].high, digits),
         DoubleToString(rates[i].low, digits),
         DoubleToString(rates[i].close, digits),
         IntegerToString(rates[i].tick_volume),
         IntegerToString(rates[i].real_volume),
         IntegerToString(rates[i].spread)
      );
   }

   FileClose(handle);
   return copied;
}

//+------------------------------------------------------------------+
void WriteSyncManifest(int totalBars)
{
   string relPath = InpExportFolder + "\\\\sync_manifest.json";
   int handle = FileOpen(relPath, FILE_WRITE | FILE_TXT | FILE_ANSI);
   if(handle == INVALID_HANDLE) return;

   string json = StringFormat(
      "{\\"symbol\\":\\"%s\\",\\"exportedUtc\\":\\"%s\\",\\"totalClosedBars\\":%d,\\"timeframes\\":[\\"D1\\",\\"H4\\",\\"H1\\",\\"M15\\",\\"M5\\",\\"M1\\"]}",
      InpSymbol,
      TimeToString(TimeGMT(), TIME_DATE | TIME_SECONDS),
      totalBars
   );
   FileWriteString(handle, json);
   FileClose(handle);
}
//+------------------------------------------------------------------+
`;

export function downloadMq5Script(): void {
  const blob = new Blob([MT5_AUTOSYNC_EXPORTER_CODE], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = MT5_AUTOSYNC_EXPORTER_FILENAME;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
