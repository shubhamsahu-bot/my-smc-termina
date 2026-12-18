# PROJECT_SPEC.md
# Realistic Institutional SMC Muscle Memory Training System

**Status:** Migrated from Claude to Google AI Studio (Knowledge Extraction Phase: **All 12 Lectures `L01–L12` Raw Transcripts Audited** [`L01–L10` PDFs complete; `L11–L12` PDFs pending at end]; sequential `L01–L12` visual screenshot audit starting at `L01`; Application Coding NOT started)  
**Source Preserved:** `public/assets/aistudio/PROJECT_SPEC_2c5915b6.md` + Master Migration Specification (2026-12-14, updated 2026-12-15)

---

## 1. Core Vision & Product Definition

An **offline-first, installable Progressive Web App (PWA)** functioning as a **realistic institutional trading terminal combined with an intelligent SMC instructor**. It teaches the complete 12-Lecture Smart Money Concepts (SMC) methodology through candle-by-candle historical chart practice on verified broker XAUUSD CSV datasets.

This is **not** a passive quiz app. Every drill, chart marking task, and manual trade decision is grounded in real historical price action and strictly separated, zero-omission extracted instructor rules.

---

## 2. Core Functional Pillars

### 2.1 Professional Multi-Timeframe Chart & Replay Engine
- Professional TradingView-style candlestick rendering with smooth zoom, scroll, pan, crosshair, and chart annotation/drawing tools (saved layouts).
- Multi-timeframe synchronized data (`D1`, `H4`, `H1`, `M15`, `M5`, `M1`, plus derived `30m` from `M15`).
- Strict **No-Lookahead Replay Rule**:
  - Only closed historical candles and the currently revealed portion of forming higher-timeframe candles are shown.
  - A forming HTF candle is dynamically aggregated exclusively from already-revealed LTF child candles.
  - Future candles and outcomes are never leaked.
- Controls: `Next Candle`, `Previous` (review only where permitted), `Play`, `Pause`, `Resume`, speed selectors (`1x`, `2x`, `5x`, `10x`), and persisted replay checkpoints.

### 2.2 Realistic Historical Trading Simulator
- Manual execution directly on the historical chart:
  - `BUY` and `SELL` (Market Orders & Pending Limit/Stop Orders).
  - Entry, Stop Loss (`SL`), and multiple Take Profit levels (`TP1`, `TP2`, `TP3`).
  - Position sizing, partial closing, breakeven move, and trailing stop.
  - Live and historical Risk:Reward (`R:R`) calculation and simulated P&L.
  - Configurable spread / trading cost model (required because raw CSVs lack Bid/Ask and spread = 0).
  - Full trade history, trading journal, MFE/MAE tracking, and performance statistics.
- **Intrabar SL/TP Ambiguity Rule (Category C — Technical Policy):**
  - If a single candle's OHLC range touches both SL and TP and no finer LTF child data exists inside that bar to resolve execution order, the engine **must flag the outcome as `AMBIGUOUS`** rather than inventing a win or loss.

### 2.3 Cumulative 12-Lecture Learning Architecture
- Strict cumulative layering:
  - `L02` active rules = `L01 + L02`
  - `L03` active rules = `L01 + L02 + L03`
  - `L04` active rules = `L01 + L02 + L03 + L04`
  - `L05` active rules = `L01 + L02 + L03 + L04 + L05`
  - `L06` active rules = `L01 + L02 + L03 + L04 + L05 + L06`
  - `L07` active rules = `L01 + L02 + L03 + L04 + L05 + L06 + L07`
  - `L08` active rules = `L01 + L02 + L03 + L04 + L05 + L06 + L07 + L08`
  - `L09` active rules = `L01 + L02 + L03 + L04 + L05 + L06 + L07 + L08 + L09`
  - `L10` active rules = `L01 + L02 + L03 + L04 + L05 + L06 + L07 + L08 + L09 + L10`
  - `L11` active rules = `L01 + L02 + L03 + L04 + L05 + L06 + L07 + L08 + L09 + L10 + L11`
  - `L12` active rules = `L01 + L02 + L03 + L04 + L05 + L06 + L07 + L08 + L09 + L10 + L11 + L12` *(Order Flow Series L01 combined with HTF SMC PoIs per `L12-E05`; CME tick/delta data boundary governed by `G54`)*
- Older concepts are continuously interwoven into newer replay scenarios and quizzes.
- **WAIT** is always a first-class valid trading decision; the system must never force a setup when no valid rule-based setup exists.

### 2.4 Level Architecture (Spec Update & Conflict Preserved)
- **Prior Claude Specification (`PROJECT_SPEC_2c5915b6.md`, `L02_6`, `L03_7`, `L04_5`, `L05_4`):** 12 Lectures × 1,000 levels per lecture (12,000 total).
- **Updated Master Specification (2026-12-14, Part 4):** **3,000 practice levels PER DISTINCT TOPIC** extracted across all 12 Lectures.
  - Final total level count will be calculated strictly from the verified distinct topics across all 12 Lectures (currently **45 provisional topics** across `L01–L12` → **135,000 provisional level slots**, pending final L11/L12 PDFs & L01–L12 visual screenshot audit; note `T42–T44` live CME Order Flow replay requires CME tick/delta CSV import per `G54`).
  - Five progressive difficulty tiers per topic:
    1. **Beginner:** Basic identification & single-rule checks.
    2. **Intermediate:** Multiple conditions, edge cases, and exceptions.
    3. **Advanced:** Internal structure, inside bars, and retail traps.
    4. **Expert:** Complex multi-timeframe alignment & HTF→LTF refinement.
    5. **Master:** Blind historical replay (hints disabled) & full manual trade execution.
  - **Anti-Inflation Policy:** The 3,000-level target is a design ceiling/target, **never** permission to generate fake or meaningless duplicate scenarios. Every level must map to a distinct verified historical market window or meaningful structural variation.

### 2.5 Contextual SMC Question Engine
- Triggered candle-by-candle at verified structural decision points:
  1. What is happening right now?
  2. What happened in the previous candles?
  3. Which structure is forming?
  4. Is this IDM, BOS, CHoCH, FVG, OB, OF, Sweep, or another verified concept?
  5. Has liquidity been taken?
  6. What is the next probable market event?
  7. What should the trader do now (`WAIT`, `BUY`, `SELL`)?
  8. Where is the valid Entry, SL, and TP?
- Four shuffled options where MCQ applies, plus direct chart-marking tasks (boxes/levels validated on both candle index and price bounds).
- Post-answer workflow: **Freeze chart → Explain correct answer → Show exact Rule ID + PDF Page + Transcript Timestamp → Explain why every other option is wrong → Resume replay only when user confirms.**

### 2.6 Master Memory, Mistake Tracking & Spaced Repetition
- Tracks every wrong answer, misunderstood concept, mis-marked chart point, invalid entry, and repeated error (`MISTAKE_DATABASE.json` schema + IndexedDB runtime store).
- Spaced repetition schedule (proposed in Claude docs, Category C): re-test after 3 questions in-session, then `1 / 3 / 7 / 14 / 30` days; wrong answer resets interval to 1 day.
- Mastery requires repeated error-free performance across distinct historical windows and multiple sessions (e.g., 5 consecutive correct across different windows over ≥2 separate days, plus 0 rule violations on Master drills).

### 2.7 Offline Storage & Future CSV Expansion Architecture
- Local-first storage via **IndexedDB** with chunked candle storage, raw immutable CSV archive separation from processed indexes, and JSON export/import backup & restore.
- Future CSV import pipeline must support:
  - Importing new XAUUSD or extended date-range CSVs (e.g., re-exported M5/M1 or 5–8 year history).
  - Format detection (UTF-16/UTF-8, headerless MT5/IC Markets format), OHLC integrity validation, duplicate candle detection, and multi-timeframe timestamp synchronization.
  - Incremental scenario index updates without overwriting existing verified historical data or erasing user mastery/progress.
  - Zero fabricated or gap-filled candles.

---

## 3. Epistemic & Zero-Omission Separation Policy (Part 8)

All knowledge stored in project documents and databases MUST explicitly separate three categories:
- **Category A — Directly Extracted Instructor Rules:** Verbatim/faithful rules from Lecture PDFs & Transcripts with exact `[h:mm:ss]` timestamps and `P<n>` page references. Audio overrides PDF when they conflict (tracked in Corrections Register).
- **Category B — Derived Explanations:** Pedagogical explanations, distractor rationales, and cross-lecture synthesis derived strictly from Category A rules.
- **Category C — Technical Implementation Decisions & Proposals:** Engineering thresholds (e.g., `G0`, `G1`–`G54`, 1H target replay rule, Equal High tolerance, Displacement ATR+FVG rule, Volume Imbalance formula, Advanced OB group/overlap, Mitigation/Breaker/Rejection/Reclaim thresholds, 3-Candle/ITH-ITL/STH-STL non-repainting classifier, BPR clean-overlap, Fractal HTF→LTF bridge, OLHC/OHLC & Direct-Expansion filter, Daily/Weekly Grab-vs-Continuation state machine, Gap vs Flat-Open OB indicator, Dealing Range dual-liquidity & `EQ 0.5` detector, HTF Backing Support tracker, Market Narrative/`3 B's`/ATH state machine, NY `UTC-4/UTC-5` DST Killzone converter, `3:30–8` Pre-Asian PoI & `1m` displacement detector, CBDR bias-only `STD-1..4` & Asian H/L invalidation engine, OTE `0.62/0.70/0.79` & `0.5` override + multi-Judas filter, Multi-TF Fractal Context & Pullback End-Point Validator, Bottom-Up Time-Cycle Spike & `H4/H1` Auto-Reset engine, `1H` MSS & Major `0/0.5/1` PD gate, `H1/H4` `ITH/ITL` vs `STH/STL` & `15m` Fake-ITH filter, Fractal `ERL`/`IRL` + Dead-PoI + Slow-Overlapping Inducement detector, Net Delta & Absorption detector, Dual-Series 5-Pattern Divergence engine, Order Flow Session/SMC-PoI/Opposing-Divergence Exit engine, strict CME vs MT5 OHLC non-fabrication boundary `G54`, intrabar ambiguity flags, spaced repetition intervals, level counts). Never silently mixed with Category A; non-approved proposals remain gated until explicit user approval.

---

## 4. Non-Negotiable Guardrails
1. **No Lookahead:** Future candles never leak into forming HTF bars or live decisions.
2. **No Invented Rules:** Concepts not yet taught in Lectures 01–N remain ungraded (`practice-only`) until taught.
3. **No Fabricated Market Data:** Missing candles remain missing and flagged; CME aggressive contract deltas are NEVER fabricated from plain MT5 OHLC CSVs (`E58`, `G54`).
4. **No Silent Overwrites:** Original files remain untouched in `public/assets/aistudio/`; conflicts between documents are preserved transparently.
5. **Sequential Visual Audit & Final PDF Gate:** Complete sequential `L01–L12` visual screenshot verification (1 lecture at a time, starting with `L01`) + final L11/L12 PDF cross-check; do not write app code until authorized.
