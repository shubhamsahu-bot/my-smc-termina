import React, { useMemo, useState } from 'react';
import { BookOpen, Download, FileText, Search } from 'lucide-react';
import {
  LECTURE_METADATA,
  MASTER_RULEBOOK_RAW,
  type CurriculumSnapshot,
} from '../data/curriculumStore';
import {
  LECTURE_HINGLISH_GUIDES,
  buildHinglishRuleExplainer,
} from '../data/hinglishRuleHelper';

interface ConceptVaultViewProps {
  curriculum: CurriculumSnapshot;
}

type VaultTab =
  | 'LECTURE_GUIDES'
  | 'PDF_HANDBOOK'
  | 'RULES_A'
  | 'DIAGRAMS'
  | 'WALKTHROUGHS'
  | 'MISTAKES'
  | 'RULEBOOK_DOC'
  | 'CATEGORY_C';

const SCHEMATIC_DIAGRAMS = [
  {
    id: 'mother_inside',
    lecture: 'L03',
    title: 'Mother Candle & Inside Bar Exclusion Rule',
    caption:
      'Mother Candle ke High aur Low ke andar banne wali har candle Inside Bar hoti hai. Isko pullback, IDM ya BOS mapping me bilkul count nahi karna hai (L03-I01).',
    svg: (
      <svg viewBox="0 0 360 150" className="w-full h-36 bg-slate-50 rounded border border-slate-200">
        <line x1="20" y1="25" x2="340" y2="25" stroke="#D97706" strokeDasharray="5 4" strokeWidth="1" />
        <line x1="20" y1="125" x2="340" y2="125" stroke="#D97706" strokeDasharray="5 4" strokeWidth="1" />
        <text x="26" y="19" fill="#B45309" fontSize="9" fontFamily="JetBrains Mono">Mother High</text>
        <text x="26" y="139" fill="#B45309" fontSize="9" fontFamily="JetBrains Mono">Mother Low</text>
        <line x1="85" y1="25" x2="85" y2="125" stroke="#089981" strokeWidth="2" />
        <rect x="73" y="42" width="24" height="68" fill="#089981" rx="2" />
        <text x="58" y="142" fill="#0F172A" fontSize="9" fontWeight="600">Mother</text>
        <line x1="140" y1="45" x2="140" y2="105" stroke="#94A3B8" strokeWidth="2" />
        <rect x="131" y="55" width="18" height="36" fill="#CBD5E1" rx="2" />
        <line x1="185" y1="38" x2="185" y2="112" stroke="#94A3B8" strokeWidth="2" />
        <rect x="176" y="48" width="18" height="44" fill="#CBD5E1" rx="2" />
        <text x="122" y="142" fill="#475569" fontSize="9">Inside (Skip)</text>
        <line x1="265" y1="12" x2="265" y2="92" stroke="#2563EB" strokeWidth="2" />
        <rect x="253" y="18" width="24" height="58" fill="#2563EB" rx="2" />
        <text x="232" y="142" fill="#1D4ED8" fontSize="9" fontWeight="600">Valid Break</text>
      </svg>
    ),
  },
  {
    id: 'sweep_vs_bos',
    lecture: 'L04 / L05',
    title: 'Wick Sweep (Stop Hunt) vs Body-Close BOS',
    caption:
      'Agar sirf Wick level ke bahar nikle aur Body wapas andar close ho, to wo sirf Liquidity Sweep hai, BOS nahi! Asli BOS ke liye Body Close level ke bahar zaroori hai.',
    svg: (
      <svg viewBox="0 0 360 150" className="w-full h-36 bg-slate-50 rounded border border-slate-200">
        <line x1="20" y1="55" x2="340" y2="55" stroke="#64748B" strokeDasharray="4 4" strokeWidth="1.2" />
        <text x="24" y="48" fill="#475569" fontSize="9" fontFamily="JetBrains Mono">Confirmed Swing High / PDH</text>
        <line x1="105" y1="22" x2="105" y2="118" stroke="#D97706" strokeWidth="2" />
        <rect x="93" y="64" width="24" height="42" fill="#F23645" rx="2" />
        <text x="58" y="138" fill="#B45309" fontSize="9" fontWeight="600">Wick Only = SWEEP</text>
        <line x1="255" y1="16" x2="255" y2="108" stroke="#089981" strokeWidth="2" />
        <rect x="243" y="26" width="24" height="62" fill="#089981" rx="2" />
        <text x="206" y="138" fill="#047857" fontSize="9" fontWeight="600">Body Close = Valid BOS</text>
      </svg>
    ),
  },
  {
    id: 'idm_ob_fvg',
    lecture: 'L03 / L06',
    title: 'Nearest Left IDM Sweep → Untapped OB + FVG Entry',
    caption:
      'Nearest Left IDM sweep hone se pehle kabhi entry mat lo. Jaise hi price IDM sweep karke neeche ke Untapped OB/FVG PoI ko tap kare, wahan se institutional expansion aata hai.',
    svg: (
      <svg viewBox="0 0 360 150" className="w-full h-36 bg-slate-50 rounded border border-slate-200">
        <rect x="20" y="102" width="320" height="24" fill="rgba(8,153,129,0.12)" stroke="#089981" strokeWidth="1" />
        <text x="26" y="117" fill="#065F46" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">Untapped OB + FVG PoI</text>
        <line x1="115" y1="72" x2="245" y2="72" stroke="#D97706" strokeDasharray="4 3" strokeWidth="1.3" />
        <text x="122" y="66" fill="#B45309" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">Nearest Left IDM</text>
        <polyline points="35,112 95,46 130,72 185,28 228,108 315,20" fill="none" stroke="#0F172A" strokeWidth="2" />
        <circle cx="228" cy="108" r="4" fill="#089981" />
        <text x="236" y="100" fill="#047857" fontSize="9" fontWeight="600">IDM Sweep ke baad Entry</text>
      </svg>
    ),
  },
  {
    id: 'breaker_block',
    lecture: 'L07',
    title: 'Failed OB → Institutional Breaker Block Flip',
    caption:
      'Jab strong displacement kisi Bullish OB ko seedha neeche tod kar Body Close de de, to wahi fail hua OB upar retest par Bearish Breaker Block ban kar SELL reaction deta hai.',
    svg: (
      <svg viewBox="0 0 360 150" className="w-full h-36 bg-slate-50 rounded border border-slate-200">
        <rect x="25" y="54" width="310" height="24" fill="rgba(242,54,69,0.12)" stroke="#F23645" strokeWidth="1" />
        <text x="32" y="69" fill="#9F1239" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">Failed Bull OB → Bearish Breaker Block</text>
        <polyline points="30,115 95,64 135,34 190,122 245,66 320,136" fill="none" stroke="#0F172A" strokeWidth="2" />
        <circle cx="245" cy="66" r="4" fill="#F23645" />
        <text x="252" y="50" fill="#BE123C" fontSize="9" fontWeight="600">Retest SELL</text>
      </svg>
    ),
  },
  {
    id: 'dealing_range_ote',
    lecture: 'L07 / L10',
    title: 'Dealing Range Fibo 50% Equilibrium & OTE (62%–79%)',
    caption:
      'Bullish Bias me sirf Discount (<50% Eq, best OTE 62%–79%) me BUY aur Bearish Bias me sirf Premium (>50% Eq) me SELL. Galat side entry retail trap hai.',
    svg: (
      <svg viewBox="0 0 360 150" className="w-full h-36 bg-slate-50 rounded border border-slate-200">
        <rect x="30" y="15" width="300" height="58" fill="rgba(242,54,69,0.08)" />
        <rect x="30" y="73" width="300" height="60" fill="rgba(8,153,129,0.08)" />
        <rect x="30" y="92" width="300" height="24" fill="rgba(37,99,235,0.12)" stroke="#2563EB" strokeDasharray="3 3" />
        <line x1="30" y1="73" x2="330" y2="73" stroke="#D97706" strokeWidth="1.5" />
        <text x="38" y="34" fill="#BE123C" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">PREMIUM (&gt;50%) — Sirf SELL</text>
        <text x="38" y="69" fill="#B45309" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">Fibo 50% EQUILIBRIUM</text>
        <text x="38" y="107" fill="#1D4ED8" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">OTE ZONE (62% – 79% DISCOUNT)</text>
        <text x="38" y="129" fill="#047857" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">DISCOUNT (&lt;50%) — Sirf BUY</text>
      </svg>
    ),
  },
  {
    id: 'fractal_mtf',
    lecture: 'L11',
    title: 'Fractal MTF Sync (HTF PoI → LTF CHoCH Sniper Entry)',
    caption:
      'HTF (D1/H4/H1) Untapped PoI me price aate hi blind entry mat lo — LTF (M15/M5/M1) par ja kar Sweep + Body-Close CHoCH + LTF PoI retest ka wait karo.',
    svg: (
      <svg viewBox="0 0 360 150" className="w-full h-36 bg-slate-50 rounded border border-slate-200">
        <rect x="18" y="88" width="324" height="44" fill="rgba(37,99,235,0.08)" stroke="#2563EB" strokeDasharray="4 3" />
        <text x="26" y="125" fill="#1D4ED8" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">HTF (H1/H4) Untapped Demand PoI</text>
        <polyline points="26,28 85,108 118,86 146,116 196,64 226,96 318,22" fill="none" stroke="#0F172A" strokeWidth="2" />
        <line x1="108" y1="86" x2="210" y2="86" stroke="#7C3AED" strokeWidth="1.5" />
        <text x="155" y="80" fill="#6D28D9" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">LTF CHoCH ↑</text>
        <circle cx="226" cy="96" r="4" fill="#089981" />
        <text x="234" y="104" fill="#047857" fontSize="9" fontWeight="600">LTF PoI BUY</text>
      </svg>
    ),
  },
  {
    id: 'l12_delta_table',
    lecture: 'L12 (03:00)',
    title: 'Candle Delta Formula (Ask/Buy − Bid/Sell = Net Delta)',
    caption:
      'Lecture 12 Whiteboard (03:00): Har price level par Aggressive Buy (Ask) aur Aggressive Sell (Bid) ka difference Delta hota hai. Total 1,900 - 2,300 = -400 Net Negative Delta.',
    svg: (
      <svg viewBox="0 0 360 150" className="w-full h-36 bg-slate-50 rounded border border-slate-200">
        <text x="20" y="24" fill="#475569" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">PRICE</text>
        <text x="85" y="24" fill="#047857" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">ASK/BUY</text>
        <text x="165" y="24" fill="#BE123C" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">BID/SELL</text>
        <text x="255" y="24" fill="#1D4ED8" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">LEVEL DELTA</text>
        <line x1="16" y1="31" x2="344" y2="31" stroke="#CBD5E1" />
        <text x="20" y="50" fill="#0F172A" fontSize="10" fontFamily="JetBrains Mono">4301       800         300          +500</text>
        <text x="20" y="70" fill="#0F172A" fontSize="10" fontFamily="JetBrains Mono">4300       600         400          +200</text>
        <text x="20" y="90" fill="#0F172A" fontSize="10" fontFamily="JetBrains Mono">4299       300         700          -400</text>
        <text x="20" y="110" fill="#0F172A" fontSize="10" fontFamily="JetBrains Mono">4298       200         900          -700</text>
        <line x1="16" y1="120" x2="344" y2="120" stroke="#94A3B8" />
        <text x="20" y="138" fill="#B45309" fontSize="10" fontFamily="JetBrains Mono" fontWeight="600">Candle Delta = 1900 - 2300 = -400 (Bearish)</text>
      </svg>
    ),
  },
  {
    id: 'l12_pattern_5a',
    lecture: 'L12 (1:33:00 · E71)',
    title: 'GUARDEER PRIME Tool 01 — Pattern 5A Buyer Trap',
    caption:
      'Top panel (Cumulative Price Pressure) purane high ke upar fake break karta hai, par Bottom panel (Candle-Direction Balance) strict Lower High hold karta hai → DO NOT BUY (WAIT)!',
    svg: (
      <svg viewBox="0 0 360 150" className="w-full h-36 bg-slate-50 rounded border border-slate-200">
        <line x1="15" y1="76" x2="345" y2="76" stroke="#CBD5E1" strokeWidth="1" />
        <text x="18" y="16" fill="#475569" fontSize="9" fontWeight="600">Top: Price Pressure (Fake Break High)</text>
        <line x1="80" y1="36" x2="320" y2="36" stroke="#94A3B8" strokeDasharray="3 3" />
        <polyline points="25,62 95,36 175,58 260,22 330,66" fill="none" stroke="#2563EB" strokeWidth="2" />
        <circle cx="260" cy="22" r="3.5" fill="#D97706" />
        <text x="268" y="25" fill="#B45309" fontSize="8.5" fontWeight="600">Fake Break!</text>
        <text x="18" y="92" fill="#475569" fontSize="9" fontWeight="600">Bottom: Candle-Direction Balance (Strict LH)</text>
        <line x1="80" y1="104" x2="320" y2="104" stroke="#94A3B8" strokeDasharray="3 3" />
        <polyline points="25,138 95,104 175,134 260,118 330,142" fill="none" stroke="#F23645" strokeWidth="2" />
        <circle cx="260" cy="118" r="3.5" fill="#F23645" />
        <text x="268" y="121" fill="#BE123C" fontSize="8.5" fontWeight="600">Strict LH → TRAP</text>
      </svg>
    ),
  },
];

export const ConceptVaultView: React.FC<ConceptVaultViewProps> = ({ curriculum }) => {
  const [tab, setTab] = useState<VaultTab>('LECTURE_GUIDES');
  const [search, setSearch] = useState('');
  const [lectureFilter, setLectureFilter] = useState('ALL');

  const query = search.trim().toLowerCase();

  const filteredRulesA = useMemo(() => {
    return curriculum.rulesCategoryA.filter((r) => {
      if (lectureFilter !== 'ALL' && r.lecture !== lectureFilter) return false;
      if (!query) return true;
      return (
        r.id.toLowerCase().includes(query) ||
        r.section.toLowerCase().includes(query) ||
        r.summary.toLowerCase().includes(query) ||
        buildHinglishRuleExplainer(r).toLowerCase().includes(query)
      );
    });
  }, [curriculum.rulesCategoryA, lectureFilter, query]);

  const filteredWalkthroughs = useMemo(() => {
    return curriculum.walkthroughs.filter((w) => {
      if (lectureFilter !== 'ALL' && w.lecture !== lectureFilter) return false;
      if (!query) return true;
      return w.name.toLowerCase().includes(query) || w.sequence.toLowerCase().includes(query);
    });
  }, [curriculum.walkthroughs, lectureFilter, query]);

  const filteredMistakes = useMemo(() => {
    return curriculum.mistakeCatalog.filter((m) => {
      if (lectureFilter !== 'ALL' && m.lecture !== lectureFilter) return false;
      if (!query) return true;
      return m.id.toLowerCase().includes(query) || m.mistake.toLowerCase().includes(query);
    });
  }, [curriculum.mistakeCatalog, lectureFilter, query]);

  const filteredCatC = useMemo(() => {
    return curriculum.categoryCProposals.filter((c) => {
      if (lectureFilter !== 'ALL' && c.lecture !== lectureFilter) return false;
      if (!query) return true;
      return (
        c.id.toLowerCase().includes(query) ||
        c.question.toLowerCase().includes(query) ||
        c.proposal.toLowerCase().includes(query)
      );
    });
  }, [curriculum.categoryCProposals, lectureFilter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Built-In 12-Lecture Concept & Diagram Vault
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Poora SMC course ek jagah — Saral Hinglish Lecture Notes, 8 Schematic Candle Diagrams, {curriculum.rulesCategoryA.length} Category A Rules, {curriculum.walkthroughs.length} Chart Walkthroughs, aur {curriculum.mistakeCatalog.length} Retail Traps.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs font-mono tabular-nums text-slate-500">
            L01–L12 100% Verified · Zero Omission
          </div>
          <a
            href="/SMC_Lectures_01_to_12_Master_Handbook_Saral_Hindi.pdf"
            download="SMC_Lectures_01_to_12_Master_Handbook_Saral_Hindi.pdf"
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors shadow-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Master PDF (L01–L12)</span>
          </a>
        </div>
      </div>

      {/* Vault Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['LECTURE_GUIDES', '12 Lectures Summary (Hinglish)'],
            ['PDF_HANDBOOK', 'Master PDF Handbook (L01–L12)'],
            ['DIAGRAMS', `Schematic Diagrams (${SCHEMATIC_DIAGRAMS.length})`],
            ['RULES_A', `Category A Rules (${curriculum.rulesCategoryA.length})`],
            ['WALKTHROUGHS', `Speaker Walkthroughs (${curriculum.walkthroughs.length})`],
            ['MISTAKES', `Retail Trap List (${curriculum.mistakeCatalog.length})`],
            ['RULEBOOK_DOC', 'MASTER_RULEBOOK.md'],
            ['CATEGORY_C', `Category C Reference Only (${curriculum.categoryCProposals.length})`],
          ] as Array<[VaultTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === id
                ? id === 'CATEGORY_C'
                  ? 'bg-amber-600 text-white'
                  : 'bg-blue-600 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Search & Lecture Filter */}
      {tab !== 'DIAGRAMS' && tab !== 'RULEBOOK_DOC' && tab !== 'LECTURE_GUIDES' && tab !== 'PDF_HANDBOOK' && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rule ID ya topic search karo (jaise L03-I01, IDM, Sweep, OB, FVG, Killzone, Delta)..."
              className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <select
            value={lectureFilter}
            onChange={(e) => setLectureFilter(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">Saare Lectures (L01–L12)</option>
            {LECTURE_METADATA.map((l) => (
              <option key={l.code} value={l.code}>
                {l.code} — {l.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* TAB 0: 12-Lecture Saral Hinglish Master Guide */}
      {tab === 'LECTURE_GUIDES' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {LECTURE_HINGLISH_GUIDES.map((g) => (
            <div
              key={g.code}
              className="rounded-lg border border-slate-200 bg-white p-4 space-y-2 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">{g.titleHinglish}</span>
                <span className="font-mono text-blue-700 font-semibold shrink-0">{g.code}</span>
              </div>
              <p className="text-xs font-medium text-emerald-700 leading-relaxed">
                Golden Rule: {g.coreMantra}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {g.keyRuleSummaryHinglish}
              </p>
              <div className="pt-1 text-[11px] font-mono text-slate-500">
                {g.stepInRoutine}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 0B: Master PDF Handbook Reader (L01–L12) */}
      {tab === 'PDF_HANDBOOK' && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FileText className="h-4 w-4 text-emerald-600" />
                <span>Institutional SMC Master Handbook (L01–L12 · Saral Hindi)</span>
              </div>
              <p className="text-xs text-slate-600">
                52 Pages · {curriculum.rulesCategoryA.length} Verified Category A Rules · 71 Corrected Screenshot/Audio Errata (E01–E71) · 14 TradingView Light-Mode Charts.
              </p>
            </div>
            <a
              href="/SMC_Lectures_01_to_12_Master_Handbook_Saral_Hindi.pdf"
              download="SMC_Lectures_01_to_12_Master_Handbook_Saral_Hindi.pdf"
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>PDF Download Karo</span>
            </a>
          </div>
          <iframe
            src="/SMC_Lectures_01_to_12_Master_Handbook_Saral_Hindi.pdf"
            title="Institutional SMC Master Handbook (L01-L12)"
            className="w-full h-[760px] rounded border border-slate-200 bg-slate-50"
          />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <span>
              Agar mobile browser me preview na dikhe to upar ya yahan se PDF download karke offline padh sakte ho.
            </span>
            <a
              href="/SMC_Lectures_01_to_12_Master_Handbook_Saral_Hindi.pdf"
              download="SMC_Lectures_01_to_12_Master_Handbook_Saral_Hindi.pdf"
              className="font-semibold text-blue-700 hover:underline shrink-0"
            >
              Direct Download (.pdf)
            </a>
          </div>
        </div>
      )}

      {/* TAB 1: Interactive SVG Schematic Candle Diagrams */}
      {tab === 'DIAGRAMS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SCHEMATIC_DIAGRAMS.map((d) => (
            <div
              key={d.id}
              className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 shadow-xs"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">{d.title}</span>
                <span className="font-mono text-blue-700 font-semibold">{d.lecture}</span>
              </div>
              {d.svg}
              <p className="text-xs text-slate-700 leading-relaxed">{d.caption}</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: Verified Category A Rules */}
      {tab === 'RULES_A' && (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white shadow-xs">
          {filteredRulesA.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Koi matching Category A rule nahi mila. Dusra keyword try karo.
            </div>
          ) : (
            filteredRulesA.map((rule) => (
              <div key={rule.id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-blue-700">{rule.id}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-medium text-slate-800">{rule.section}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-emerald-700 font-medium">Category A Verified</span>
                  </div>
                  {rule.audioTimestamp && (
                    <span className="font-mono tabular-nums text-slate-500">
                      Audio {rule.audioTimestamp}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-medium text-slate-900 leading-relaxed">
                  {buildHinglishRuleExplainer(rule)}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Exact Rule Note: {rule.summary}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: Speaker Chart Walkthroughs */}
      {tab === 'WALKTHROUGHS' && (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white shadow-xs">
          {filteredWalkthroughs.map((w, idx) => (
            <div key={`${w.lecture}_${idx}`} className="p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-blue-700">{w.lecture}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-900">{w.name}</span>
                </div>
                {w.audioTimestamp && (
                  <span className="font-mono tabular-nums text-slate-500">{w.audioTimestamp}</span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{w.sequence}</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: Retail Trap Catalog */}
      {tab === 'MISTAKES' && (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white shadow-xs">
          {filteredMistakes.map((m) => (
            <div key={m.id} className="p-4 space-y-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono font-semibold text-rose-600">{m.id}</span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="font-mono text-slate-600">{m.lecture}</span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="font-mono text-slate-500">{m.ruleIds.join(', ')}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-800">
                Retail Galti: {m.mistake}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: Full Raw MASTER_RULEBOOK.md Viewer */}
      {tab === 'RULEBOOK_DOC' && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <BookOpen className="h-4 w-4 text-blue-600" />
              <span>MASTER_RULEBOOK.md (Auto-Ingested Locked Course File)</span>
            </div>
            <span className="font-mono tabular-nums">
              {MASTER_RULEBOOK_RAW.length.toLocaleString()} chars
            </span>
          </div>
          <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800 bg-slate-50 p-3 rounded border border-slate-200">
            {MASTER_RULEBOOK_RAW}
          </pre>
        </div>
      )}

      {/* TAB 6: Isolated Category C Reference Tab */}
      {tab === 'CATEGORY_C' && (
        <div className="space-y-3">
          <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            Sirf Optional Reference — Category C (Web/Book Extras aur G0, G1–G54 engine proposals) ko alag rakha gaya hai. Grading aur Q&A me sirf 100% Verified Category A Instructor Rules hi chalte hain.
          </div>
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white shadow-xs">
            {filteredCatC.map((c) => (
              <div key={c.id} className="p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-amber-700">{c.id}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-mono text-slate-600">{c.lecture}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-medium text-slate-900">{c.question}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{c.proposal}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
