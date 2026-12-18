export type Timeframe = 'D1' | 'H4' | 'H1' | 'M15' | 'M5' | 'M1';

export const ALL_TIMEFRAMES: Timeframe[] = ['D1', 'H4', 'H1', 'M15', 'M5', 'M1'];

export interface Candle {
  /** Unix timestamp in seconds (UTC) */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  tickVolume?: number;
  spread?: number;
}

export interface StoredCandle extends Candle {
  timeframe: Timeframe;
  source: 'mt5' | 'sample';
}

export interface TimeframeStats {
  timeframe: Timeframe;
  count: number;
  firstTime: number | null;
  lastTime: number | null;
  source: 'mt5' | 'sample' | 'empty';
}

export interface RuleEntry {
  id: string;
  lecture: string;
  section: string;
  category: string;
  graded: boolean;
  summary: string;
  audioTimestamp?: string | null;
  pdfPage?: number | string | null;
  topicId?: string;
  corrections?: string[];
  proposals?: string[];
}

export interface CategoryCProposal {
  id: string;
  lecture: string;
  question: string;
  proposal: string;
  approved: boolean;
}

export interface TopicEntry {
  id: string;
  lectureIntroduced: string;
  cumulativeLecturesActive: string[];
  name: string;
  prerequisites: string[];
  ruleIds: string[];
  primaryTimeframes: string[];
  targetLevels: number;
  indexedHistoricalLevels: number;
  verificationStatus: string;
}

export interface CuratedDistractor {
  text: string;
  whyWrong: string;
}

export interface CuratedQuestion {
  id: string;
  lecture: string;
  ruleIds: string[];
  topicId: string;
  cumulative: boolean;
  prompt: string;
  correctOption: string;
  distractors: CuratedDistractor[];
}

export interface ScenarioBlueprint {
  id: string;
  lecture: string;
  name: string;
  timeframes: string[];
  initialView: string;
  steps: string;
  questionTriggers: string[];
  reveal: string;
  grading: string;
}

export interface SpeakerWalkthrough {
  lecture: string;
  name: string;
  sequence: string;
  audioTimestamp?: string | null;
  visualScreenshots?: string[];
  pdfPage?: string | number | null;
}

export interface MistakePattern {
  id: string;
  lecture: string;
  ruleIds: string[];
  mistake: string;
}

export interface CustomLectureModule {
  lectureCode: string; // e.g. L13
  title: string;
  importedAt: string;
  topics: TopicEntry[];
  rules: RuleEntry[];
  questions: CuratedQuestion[];
  mistakes?: MistakePattern[];
}

export type MasteryAngleId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface SituationalOption {
  id: string;
  text: string;
  isCorrect: boolean;
  whyWrongOrRight: string;
}

export type DrawingToolType =
  | 'NONE'
  | 'HLINE'
  | 'FIBO_50'
  | 'OB_BOX'
  | 'FVG_BOX'
  | 'LONG_POS'
  | 'SHORT_POS'
  | 'IDM_MARK'
  | 'BOS_MARK'
  | 'CHOCH_MARK'
  | 'SWEEP_MARK';

export type MappingDirection = 'AUTO' | 'BULL' | 'BEAR';

export type MappingSkillCategory =
  | 'IDM'
  | 'BOS'
  | 'CHOCH'
  | 'SWEEP'
  | 'OB_BULL'
  | 'OB_BEAR'
  | 'FVG_BULL'
  | 'FVG_BEAR'
  | 'FIBO_50'
  | 'POSITION_BOX'
  | 'BIAS';

export interface MappingSkillStat {
  correct: number;
  wrongAttempts: number;
  failedAfter5: number;
  lastUpdatedIso: string | null;
}

export interface MappingWeaknessRecord {
  id: string;
  timestampIso: string;
  mode: 'SPEAKER' | 'SELF';
  timeframe: Timeframe;
  candleTime: number;
  category: MappingSkillCategory;
  ruleName: string;
  userLabel: string;
  expectedLabel: string;
  expectedPrice: number;
  expectedTop?: number;
  expectedBottom?: number;
  attemptsUsed: number;
  noteHinglish: string;
  resolved: boolean;
}

export interface ChartDrawing {
  id: string;
  tool: DrawingToolType;
  price: number;
  price2?: number;
  tpPrice?: number;
  time?: number;
  endTime?: number;
  rrRatio?: number;
  direction?: 'BULL' | 'BEAR';
  isValid?: boolean;
  isSuggestedGhost?: boolean;
  label: string;
  color: string;
}

export interface CandleStoryPoint {
  step: 1 | 2 | 3;
  time: number;
  price: number;
  position: 'aboveBar' | 'belowBar';
  title: string;
  detailHinglish: string;
}

export interface SpeakerAutoDrawStep {
  stepNo: 1 | 2 | 3 | 4 | 5 | 6;
  key: 'KILLZONE_PDH_PDL' | 'FIBO_50_OTE' | 'IDM_PULLBACK' | 'SWEEP_BOS_CHOCH' | 'OB_FVG_POI' | 'L12_POSITION';
  label: string;
  commentaryHinglish: string;
}

export interface SeenScenarioRecord {
  key: string; // `${topicId}::${candleTimestamp}::${patternHash}`
  topicId: string;
  candleTimestamp: number;
  patternHash: string;
  timeframe: Timeframe;
  answeredAtIso: string;
}

export interface RuleDetailSummary {
  id: string;
  lecture: string;
  section: string;
  summary: string;
  hinglish: string;
  audioTimestamp?: string | null;
}

export interface SituationalQuestion {
  scenarioId: string;
  patternHash: string;
  levelNumber: number;
  indexInDeck?: number;
  totalInDeck?: number;
  isTheoryOnly?: boolean;
  topicId: string;
  topicName: string;
  lecture: string;
  angle: MasteryAngleId;
  angleLabel: string;
  timeframe: Timeframe;
  candleTimestamp: number;
  candleIndex: number;
  prompt: string;
  options: SituationalOption[];
  ruleIds: string[];
  ruleDetails?: RuleDetailSummary[];
  ruleLessonHinglish?: string;
  audioTimestamp?: string | null;
  curatedQuestionId?: string;
  karanExplanation: string;
  candleStory: CandleStoryPoint[];
  autoDrawSteps: SpeakerAutoDrawStep[];
  requiredTool?: DrawingToolType;
  pinpointTarget?: {
    tool: DrawingToolType;
    targetPrice: number;
    tolerance: number;
    label: string;
    hintHinglish: string;
  } | null;
  triggerType: 'KILLZONE' | 'SWEEP' | 'STRUCTURE' | 'POI_TAP' | 'DELTA_DIVERGENCE' | 'MANAGEMENT' | 'GRAND_SYNTHESIS';
  isRetest?: boolean;
  originalMistakeId?: string;
}

export interface TopicMasteryState {
  topicId: string;
  completedLevels: number;
  correctCount: number;
  wrongCount: number;
  consecutiveCleanPasses: number;
  mastered: boolean;
  lastPlayedIso: string | null;
  angleStats: Record<MasteryAngleId, { correct: number; total: number }>;
}

export interface MistakeLogRecord {
  recordId: string;
  timestampIso: string;
  lecture: string;
  topicId: string;
  ruleIds: string[];
  angle: MasteryAngleId;
  timeframe: Timeframe;
  candleTimestamp: number;
  prompt: string;
  selectedOption: string;
  correctOption: string;
  karanExplanation: string;
  /** In-session re-queue offset counter (3-5 levels later) */
  inSessionDueIn: number;
  /** Spaced repetition interval in days: 1 -> 3 -> 7 -> 21 */
  intervalDays: number;
  nextReviewIso: string;
  consecutiveCorrectOnReview: number;
  resolved: boolean;
}

export interface PreTradeChecklist {
  validKillzone: boolean;
  htfBiasAndUntappedPoi: boolean;
  liquiditySweepConfirmed: boolean;
  bodyCloseChoch: boolean;
  l12DeltaConfluence: boolean;
  slOutsidePoiMin3R: boolean;
}

export interface SimulatedTrade {
  id: string;
  openedAtIso: string;
  closedAtIso?: string;
  candleTime: number;
  timeframe: Timeframe;
  direction: 'LONG' | 'SHORT';
  orderType: 'MARKET' | 'LIMIT';
  status: 'PENDING' | 'OPEN' | 'CLOSED';
  entryPrice: number;
  stopLoss: number;
  initialStopLoss: number;
  tp1: number;
  tp2: number;
  tp3: number;
  accountBalanceAtEntry: number;
  riskPercent: number;
  riskDollars: number;
  lotSize: number;
  remainingFraction: number; // 1.0 -> 0.5 after TP1 partial
  realizedR: number;
  realizedPnlDollars: number;
  tp1Hit: boolean;
  tp2Hit: boolean;
  tp3Hit: boolean;
  breakevenActive: boolean;
  trailingSlActive: boolean;
  ambiguousCandleFlag: boolean;
  ambiguousCandleTime?: number;
  greedPenaltyApplied: boolean;
  greedPenaltyReason?: string;
  checklistSnapshot: PreTradeChecklist;
  exitReason?: string;
}

export interface DailyDisciplineState {
  sessionDate: string; // YYYY-MM-DD (simulated or calendar)
  realizedR: number;
  consecutiveLosses: number;
  cooldownUntilMs: number | null;
  greedPenaltiesCount: number;
  dailyTargetLocked: boolean;
}

export interface UserProgressState {
  accountBalance: number;
  propFirmAccountSize: number;
  defaultRiskPercent: number;
  unlockedLectureIndex: number; // 1..13 (13 = Grand Synthesis unlocked)
  grandSynthesisUnlocked: boolean;
  totalQuestionsAnswered: number;
  totalCorrect: number;
  currentStreak: number;
  bestStreak: number;
  topics: Record<string, TopicMasteryState>;
  discipline: DailyDisciplineState;
  scenarioTimestamps: Record<string, number[]>;
  masteredRuleIds?: string[];
  masteredCuratedIds?: string[];
  completedPracticeLevels?: number[];
  signalStats?: {
    totalSignals: number;
    correctSignals: number;
    trapsAvoided: number;
    netSignalR: number;
  };
  /** Per-skill live mapping accuracy & 5-strike counts (Speaker & Self Practice) */
  mappingStats?: Partial<Record<MappingSkillCategory, MappingSkillStat>>;
  /** Chronological log of 5-strike missed chart mappings for focused weak-area drills */
  mappingMistakes?: MappingWeaknessRecord[];
}

export interface ProgressBackupPayload {
  schemaVersion: string;
  exportedAtIso: string;
  note: string;
  USER_PROGRESS: UserProgressState;
  MISTAKE_DATABASE: MistakeLogRecord[];
  TRADING_JOURNAL: SimulatedTrade[];
  WEAKNESS_HEATMAP: Record<string, { wrong: number; total: number; accuracy: number }>;
  SCENARIO_TIMESTAMPS: Record<string, number[]>;
  CUSTOM_LECTURES: CustomLectureModule[];
}
