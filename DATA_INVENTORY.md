# DATA_INVENTORY.md

**Audit Source:** Preserved from Claude Data Audit (2026-12-12) — `DATA_INVENTORY_fd0d73f1.md`, `DATA_QUALITY_REPORT_a59642d4.md`, `MULTI_TIMEFRAME_SYNC_REPORT_b4d6d02d.md`, `DATA_DICTIONARY_a9dd58af.md`.  
**Workspace Binary Status:** **CSV files NOT YET uploaded to Google AI Studio workspace.** Only audit metadata and SHA-256 verification hashes were migrated. Re-upload or import into the PWA via the CSV importer will be required during the build phase.

---

## 1. Audited Historical XAUUSD CSV Datasets (Broker: IC Markets, MT5 Export)

| TF | File Name | Rows | First Candle (Server Time) | Last Candle (Server Time) | Original Size (Bytes) | SHA-256 Checksum | Audit Status | Workspace Presence |
|---|---|---|---|---|---|---|---|---|
| **D1** | `XAUUSDDaily.csv` | 965 | `2023-03-20` | `2026-12-11` | 124,988 | `3eb1181c0d9025cf27613c32c7e19ef2ef80df404e91ce2f599b1d9bda027464` | Audited, passed with notes | Pending upload |
| **H4** | `XAUUSDH4.csv` | 5,784 | `2023-03-20 12:00` | `2026-12-11 20:00` | 808,844 | `79678ae2c2b8e15fe5880f606b0b7d885ed0207bc007a519fe5cc805dd666b16` | Audited, passed | Pending upload |
| **H1** | `XAUUSDH1.csv` | 22,109 | `2023-03-20 14:00` | `2026-12-11 23:00` | 3,062,666 | `6109dc53a08b3b14c80d00e4967ea192ddc866073f40e449ca4d5f2ad689c41c` | Audited, passed | Pending upload |
| **M15** | `XAUUSDM15.csv` | 88,380 | `2023-03-20 14:30` | `2026-12-11 23:45` | 12,151,866 | `e6f6b469ddd391de0e260fc93ae4b89d6cbce0f214bf74f0623fa94d19817f8f` | Audited, passed with notes | Pending upload |
| **M5** | `XAUUSDM5.csv` | 100,063 | `2025-07-16 23:55` | `2026-12-11 23:55` | 13,687,440 | `9957afe9b71053f1922e4219f2004467760b5dab19caed1958bba1118aea1bc7` | Valid overlap; **short history (re-export recommended)** | Pending upload |
| **M1** | `XAUUSDM1.csv` | 45,896 | `2026-10-27 11:30` | `2026-12-11 23:56` | 6,257,722 | `1d32e1974dd1ae56bec0d5afe99a57a8c3c48d7a8f86e96223a250a6334e4296` | Valid overlap; **very short history (34 trading days)** | Pending upload |

**Derived Timeframe Availability:**
- **M30:** Can be rebuilt accurately from `M15` starting `2023-03-20` (for L03/L04 30m context mapping & HTF OB refinement).

---

## 2. File Schema & Data Dictionary

- **Encoding / Format:** UTF-16, CRLF line endings, comma-separated, **no header row**, strictly 7 columns per row.
- **Timestamp Basis:** Candle open time in broker server time. Day boundary = `00:00` server time. Inferred New York-close server (`NY + 7h`: `GMT+2` winter / `GMT+3` summer) — not broker-confirmed.

| Col | Field | Format | Certainty |
|---|---|---|---|
| 1 | Timestamp / Date | `YYYY.MM.DD` (D1) or `YYYY.MM.DD HH:MM` (H4, H1, M15, M5, M1) | Confirmed |
| 2 | Open | Float, 5 decimal places | Confirmed via OHLC checks |
| 3 | High | Float, 5 decimal places | Confirmed via OHLC checks |
| 4 | Low | Float, 5 decimal places | Confirmed via OHLC checks |
| 5 | Close | Float, 5 decimal places | Confirmed via OHLC checks |
| 6 | Tick Volume | Integer (`40,989` to `1,691,913` on D1) | Assumed (no header) |
| 7 | Spread / Real Volume | Always `0` | Unknown / unusable |

---

## 3. Multi-Timeframe Synchronization Verification (0 Mismatches)

- **D1 vs H4:** 965 / 965 trading days matched with **0 OHLC mismatches**, **0 volume mismatches**, **0 unpaired dates**.
- **H1 vs H4 / D1:** Rebuilds all 5,784 H4 and 965 D1 candles with **0 OHLC or volume mismatches**. Note: H4 `00:00` bar contains only `01:00–03:00` (due to `00:00` daily market break).
- **M15 vs H1 / H4 / D1:** Rebuilds all 22,109 H1, 5,784 H4, and 965 D1 candles with **0 OHLC or volume mismatches**.
- **M5 vs Parent TFs:** **0 mismatches** for every complete parent candle after `2025-07-16 23:55` (first parent partial only because M5 begins mid-bar).
- **M1 vs All Parent TFs:** **0 OHLC or volume mismatches** across every complete M5, M15, H1, H4, and D1 candle from `2026-10-27 11:30` onward.

---

## 4. Data Quality Findings & Preserved Anomalies (Never Fabricated/Altered)

- **D1 Coverage by Year:**
  - `2023` (from Mar 20): 203 bars | Low `1810.43` | High `2143.85` | Median vol `78,660`
  - `2024`: 259 bars | Low `1984.26` | High `2790.10` | Median vol `166,663`
  - `2025`: 258 bars | Low `2614.79` | High `4549.86` | Median vol `172,072`
  - `2026` (to Dec 11): 245 bars | Low `3426.24` | High `5598.38` | Median vol `247,095`
- **Missing Weekdays (10 official holiday closures):** `2023-04-07`, `2023-12-25`, `2024-01-01`, `2024-03-29`, `2024-12-25`, `2025-01-01`, `2025-04-18`, `2025-12-25`, `2026-01-01`, `2026-04-03`.
- **Normal Trading Day Structure:**
  - `H4`: 6 bars (`00, 04, 08, 12, 16, 20`); 4 short days (`2023-03-20` partial start + 3 US holidays).
  - `H1`: 23 bars (`01:00–23:00`, no `00:00` bar); 32 holiday early closes + partial start day (`2023-03-20 14:00`).
  - `M15`: 92 bars (`01:00–23:45`); 5 missing candles preserved unfilled (`2023-04-03 01:00`, `2023-08-15 08:15`, `2023-08-24 20:15/20:30/20:45`); 1 flat holiday candle (`2026-11-26 21:30`, vol 1).
  - `M5`: 4 missing candles preserved unfilled (`2025-11-28 10:05–10:20`); 2 flat candles (`2025-11-28 10:55`, `2026-11-26 21:30`).
  - `M1`: Full days `01:02` to `23:58` (sometimes `23:56`); 0 internal gaps; 1 flat candle.
- **Flagged Extreme Volatility / Gaps (Kept Unchanged):**
  - `2023-05-04`: Open = High (`2071.72`, +1.63% non-Monday gap in `01:00` bar).
  - `2023-12-04`: Wide range (`2143.85 / 2020.15`, high in `01:00` bar).
  - `2026-01-29` to `2026-02-02`: Wide ranges including `-9.04%` close on `2026-01-30`.
  - `2026-09` onward: Tick volume jumps ~3x (Aug median ~207k → Sep ~689k → Dec ~1.07M).

---

## 5. Scenario Coverage Windows by Timeframe
- **1m-resolution drills (e.g., L02 1H→1m, L05 1m entry):** Only from `2026-10-27` (`767` complete 1H bars).
- **5m-resolution drills (e.g., L03 5m mapping, L04 30m→5m refine, L05 5m entry):** Only from `2025-07-16` (`8,344` complete 1H bars).
- **15m / 30m / H1 / H4 / D1 drills:** Full 3.7-year window from `2023-03-20` (`22,109` complete 1H bars; `965` D1 bars).

---

## 6. Future CSV Expansion Architecture (Part 10 Requirements)
When additional CSV files are imported later:
1. Validate encoding (UTF-16 / UTF-8), column count, ascending timestamps, and `Low <= Open,Close <= High`.
2. Compute SHA-256 hash and store raw import metadata separately from normalized IndexedDB candle chunks.
3. Deduplicate on `(symbol, timeframe, openTimestamp)` — reject silent overwrites of mismatched OHLC bars unless user explicitly approves.
4. Re-run parent-child MTF sync verification across newly overlapping ranges.
5. Incrementally extend scenario indexes without resetting or corrupting existing mastery/mistake records.
