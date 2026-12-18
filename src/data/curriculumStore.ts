import ruleIndexRaw from '../../LECTURE_RULE_INDEX.json';
import topicDbRaw from '../../TOPIC_DATABASE.json';
import scenarioDbRaw from '../../SCENARIO_DATABASE.json';
import questionDbRaw from '../../QUESTION_DATABASE.json';
import mistakeDbRaw from '../../MISTAKE_DATABASE.json';
import masterRulebookMd from '../../MASTER_RULEBOOK.md?raw';

import type {
  CategoryCProposal,
  CuratedQuestion,
  CustomLectureModule,
  MistakePattern,
  RuleEntry,
  ScenarioBlueprint,
  SpeakerWalkthrough,
  TopicEntry,
} from '../types/trading';

export interface LectureMeta {
  code: string;
  number: number;
  title: string;
  status: string;
  screenshotsCount: number;
  summaryFocus: string;
}

export const LECTURE_METADATA: LectureMeta[] = [
  {
    code: 'L01',
    number: 1,
    title: 'SMC Foundation & Institutional Liquidity',
    status: '100% VERIFIED',
    screenshotsCount: 7,
    summaryFocus: 'Big Players vs Retail, Sideways Order-Filling, Liquidity Origin',
  },
  {
    code: 'L02',
    number: 2,
    title: 'Fractal Nature & Origin Zones (TF Anatomy)',
    status: '100% VERIFIED',
    screenshotsCount: 9,
    summaryFocus: '1H = 60×1m Candle Inside Wick Range, Origin Zones vs Retail W/M',
  },
  {
    code: 'L03',
    number: 3,
    title: 'Valid Pullbacks, Inside Bars, IDM, BOS & CHoCH',
    status: '100% VERIFIED',
    screenshotsCount: 14,
    summaryFocus: 'Mother Candle Rule, Valid Pullbacks, Nearest Left IDM, Body-Close BOS/CHoCH',
  },
  {
    code: 'L04',
    number: 4,
    title: 'FVG, Order Block, Single-Candle Order Flow & Search Zone',
    status: '100% VERIFIED',
    screenshotsCount: 13,
    summaryFocus: 'Decisional & Extreme OB/FVG, Inducement Trap Shifts, OB Shifting Rule',
  },
  {
    code: 'L05',
    number: 5,
    title: 'External & Internal Liquidity Engineering (PDH/PDL, EQH/EQL)',
    status: '100% VERIFIED',
    screenshotsCount: 19,
    summaryFocus: 'PDH/PDL, EQH/EQL, Trendline & Structural Liquidity, Sweep-First Rule',
  },
  {
    code: 'L06',
    number: 6,
    title: '5 Valid PoIs, HTF/LTF Alignment, Entry Module & Bonus VI',
    status: '100% VERIFIED',
    screenshotsCount: 27,
    summaryFocus: '5-Condition PoI Filter, Fake Trap vs True Displacement, ERL/IRL & Volume Imbalance',
  },
  {
    code: 'L07',
    number: 7,
    title: 'Fibo 50%, Advanced OB (50% MT), Breaker, Mitigation, Rejection & Reclaim',
    status: '100% VERIFIED',
    screenshotsCount: 49,
    summaryFocus: 'Contiguous OB & 50% MT Gate, Breaker vs Mitigation, Wick RB, Reclaimed OB',
  },
  {
    code: 'L08',
    number: 8,
    title: '3-Candle Swings, BPR, STH/STL & ITH/ITL Hierarchy',
    status: '100% VERIFIED',
    screenshotsCount: 36,
    summaryFocus: '3-Candle Pivots (No Inside Bar), Balanced Price Range, Protected ITH/ITL vs STH/STL',
  },
  {
    code: 'L09',
    number: 9,
    title: 'Daily Bias, OLHC/OHLC, Dealing Range & Pro vs Counter Targets',
    status: '100% VERIFIED',
    screenshotsCount: 22,
    summaryFocus: 'OLHC/OHLC Open-Price Rule, PDH/PDL Grab Bias, Dealing Range + Backing Support',
  },
  {
    code: 'L10',
    number: 10,
    title: "3 B's Framework, Killzones (NY Time), 3:30–8, CBDR & OTE (0.618–0.705–0.79)",
    status: '100% VERIFIED',
    screenshotsCount: 20,
    summaryFocus: 'Asian/London/NY/LC Killzones, Asian H/L CBDR Sweep, OTE & 0.5 Eq Override, Judas Swing',
  },
  {
    code: 'L11',
    number: 11,
    title: 'Dual Fractal Time-Cycle, ERL/IRL & Explosive Spike Catching',
    status: '100% VERIFIED',
    screenshotsCount: 32,
    summaryFocus: 'HTF->Mid->LTF 3-Tier Matrix, ITH/ITL Bias-Health, ERL/IRL Sweep, Slow Inducement',
  },
  {
    code: 'L12',
    number: 12,
    title: 'Order Flow Delta, GUARDEER PRIME Tool 01 & 5 Trap Patterns',
    status: '100% VERIFIED',
    screenshotsCount: 16,
    summaryFocus: 'Fort Control vs Attack, OHLC Price Pressure + Direction Balance, Patterns 1–5',
  },
];

// Extract all 74 speaker walkthroughs across L01..L12 without omission
function extractAllWalkthroughs(): SpeakerWalkthrough[] {
  const result: SpeakerWalkthrough[] = [];
  const raw = scenarioDbRaw as Record<string, unknown>;
  for (let i = 1; i <= 12; i++) {
    const code = `L${String(i).padStart(2, '0')}`;
    const key = `speakerWalkthroughs${code}`;
    const arr = raw[key];
    if (Array.isArray(arr)) {
      for (const item of arr as Array<Record<string, unknown>>) {
        result.push({
          lecture: code,
          name: String(item.name ?? ''),
          sequence: String(item.sequence ?? ''),
          audioTimestamp: (item.audioTimestamp as string | null) ?? null,
          visualScreenshots: Array.isArray(item.visualScreenshots)
            ? (item.visualScreenshots as string[])
            : undefined,
          pdfPage: (item.pdfPage as string | number | null) ?? null,
        });
      }
    }
  }
  return result;
}

const BASE_RULES: RuleEntry[] = (ruleIndexRaw.rules as unknown as RuleEntry[]) ?? [];
const BASE_CATEGORY_C: CategoryCProposal[] =
  (ruleIndexRaw.pendingEngineProposalsCategoryC as unknown as CategoryCProposal[]) ?? [];
const BASE_TOPICS: TopicEntry[] = (topicDbRaw.topics as unknown as TopicEntry[]) ?? [];
const BASE_SCENARIOS: ScenarioBlueprint[] =
  (scenarioDbRaw.scenarioBlueprints as unknown as ScenarioBlueprint[]) ?? [];
const BASE_WALKTHROUGHS: SpeakerWalkthrough[] = extractAllWalkthroughs();
const BASE_QUESTIONS: CuratedQuestion[] =
  (questionDbRaw.questions as unknown as CuratedQuestion[]) ?? [];
const BASE_MISTAKES: MistakePattern[] =
  (mistakeDbRaw.instructorMistakeCatalog as unknown as MistakePattern[]) ?? [];

export const MASTER_RULEBOOK_RAW = masterRulebookMd;

export const GRAND_SYNTHESIS_TOPIC: TopicEntry = {
  id: 'T99_GRAND_SYNTHESIS_SAB_KUCH_EK_SAATH',
  lectureIntroduced: 'GRAND',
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
  ],
  name: 'Sab Kuch Ek Saath — 12-Lecture Grand Synthesis Engine',
  prerequisites: BASE_TOPICS.map((t) => t.id),
  ruleIds: ['L03-R35', 'L03-R26', 'L05-Q04', 'L06-P01', 'L09-D02', 'L10-K01', 'L11-F01', 'L12-T06'],
  primaryTimeframes: ['D1', 'H4', 'H1', 'M15', 'M5', 'M1'],
  targetLevels: BASE_QUESTIONS.length,
  indexedHistoricalLevels: BASE_QUESTIONS.length,
  verificationStatus: '100_PERCENT_VERIFIED_FULL_COURSE_SYNTHESIS',
};

export interface CurriculumSnapshot {
  rulesCategoryA: RuleEntry[];
  rulesAll: RuleEntry[];
  categoryCProposals: CategoryCProposal[];
  topics: TopicEntry[];
  scenarios: ScenarioBlueprint[];
  walkthroughs: SpeakerWalkthrough[];
  curatedQuestions: CuratedQuestion[];
  mistakeCatalog: MistakePattern[];
  customModules: CustomLectureModule[];
  ruleById: Map<string, RuleEntry>;
  topicById: Map<string, TopicEntry>;
}

export function buildCurriculumSnapshot(customModules: CustomLectureModule[] = []): CurriculumSnapshot {
  const rulesAll = [...BASE_RULES];
  const topics = [...BASE_TOPICS];
  const curatedQuestions = [...BASE_QUESTIONS];
  const mistakeCatalog = [...BASE_MISTAKES];

  for (const mod of customModules) {
    if (Array.isArray(mod.rules)) rulesAll.push(...mod.rules);
    if (Array.isArray(mod.topics)) topics.push(...mod.topics);
    if (Array.isArray(mod.questions)) curatedQuestions.push(...mod.questions);
    if (Array.isArray(mod.mistakes)) mistakeCatalog.push(...mod.mistakes);
  }

  // Strictly enforce Category A in grading & scenario logic
  const rulesCategoryA = rulesAll.filter((r) => r.category === 'A' && r.graded !== false);

  const ruleById = new Map<string, RuleEntry>();
  for (const r of rulesAll) {
    ruleById.set(r.id, r);
  }

  const topicById = new Map<string, TopicEntry>();
  for (const t of topics) {
    topicById.set(t.id, t);
  }
  topicById.set(GRAND_SYNTHESIS_TOPIC.id, GRAND_SYNTHESIS_TOPIC);

  return {
    rulesCategoryA,
    rulesAll,
    categoryCProposals: BASE_CATEGORY_C,
    topics,
    scenarios: BASE_SCENARIOS,
    walkthroughs: BASE_WALKTHROUGHS,
    curatedQuestions,
    mistakeCatalog,
    customModules,
    ruleById,
    topicById,
  };
}

export function getLectureNumericOrder(code: string): number {
  if (code === 'GRAND') return 13;
  const match = /^L(\d+)/i.exec(code);
  return match ? parseInt(match[1], 10) : 13;
}
