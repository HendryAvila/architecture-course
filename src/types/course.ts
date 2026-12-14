export type ModulePhase = 'foundations' | 'lab3d' | 'deepdive' | 'audit' | 'quiz';

export type LabId =
  | 'rate-limiting'
  | 'scaling-hashing'
  | 'caching-stampede'
  | 'storage-replication'
  | 'consensus-resilience'
  | 'event-driven-outbox'
  | 'ddd-hexagonal'
  | 'macro-arch-cqrs'
  | 'observability-tail'
  | 'migration-cells';

export type PillarId =
  | 'traffic'
  | 'scalability'
  | 'data'
  | 'resilience'
  | 'events'
  | 'ddd'
  | 'ai-judgment'
  | 'observability'
  | 'operations';

export interface VerifiedSource {
  id: string;
  title: string;
  authors: string;
  year: number;
  type: 'book' | 'paper' | 'engineering-blog' | 'rfc' | 'guide' | 'official-docs';
  organization: string;
  url: string;
  summary: string;
  keyTakeaway: string;
}

export interface FormulaWorkedExample {
  scenario: string;
  steps: {
    label: string;
    calculation: string;
    takeaway?: string;
  }[];
  conclusion: string;
}

export interface FormulaIntuitionPart {
  piece: string;
  role: string;
}

export interface FormulaSpec {
  id: string;
  name: string;
  latex: string;
  meaning: string;
  plainReading?: string;
  intuitionParts?: FormulaIntuitionPart[];
  workedExample?: FormulaWorkedExample;
  mentalShortcut?: string;
  variables: { symbol: string; description: string }[];
  insight: string;
}

export interface VocabularyTerm {
  term: string;
  definition: string;
  pitfall: string;
}

export interface PoeChallenge {
  id: string;
  title: string;
  setup: string;
  predictQuestion: string;
  options: string[];
  correctIndex: number;
  observeInstruction: string;
  explanation: string;
}

export interface TradeoffRow {
  option: string;
  mechanism: string;
  strengths: string;
  weaknesses: string;
  whenToUse: string;
}

export interface CodeExample {
  title: string;
  language: string;
  caption: string;
  code: string;
}

export interface RealWorldCase {
  company: string;
  title: string;
  context: string;
  problem: string;
  architectureSolution: string;
  verifiedImpact: string;
  sourceId: string;
}

export interface ProductionScenario {
  id: string;
  title: string;
  difficulty: 'Senior' | 'Staff' | 'Principal';
  trafficProfile: string;
  symptomOrGoal: string;
  stepByStepTrace: string[];
  quantitativeBreakdown: string;
  expertSolution: string;
  sourceId: string;
}

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  tone: 'cyan' | 'emerald' | 'amber' | 'rose' | 'violet' | 'slate';
  detail: string;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label: string;
  dashed?: boolean;
  tone?: 'cyan' | 'emerald' | 'amber' | 'rose' | 'violet';
}

export interface VisualBlueprint {
  id: string;
  title: string;
  caption: string;
  layout: 'pipeline' | 'layered' | 'fanout';
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  keyTakeaway: string;
}

export interface OfficialDocParam {
  system: string;
  parameter: string;
  recommended: string;
  whyItMatters: string;
  sourceId: string;
}

export interface AgentAuditFlaw {
  id: string;
  label: string;
  severity: 'critical' | 'high' | 'medium';
  isRealFlaw: boolean;
  explanation: string;
}

export interface AgentAuditScenario {
  id: string;
  title: string;
  context: string;
  agentPrompt: string;
  agentProposalCode: string;
  proposalLanguage: string;
  flaws: AgentAuditFlaw[];
  referenceArchitecture: string;
  referenceCode: string;
  staffTakeaway: string;
}

export interface QuizQuestion {
  id: string;
  bloomLevel: 'Comprender' | 'Aplicar' | 'Analizar' | 'Evaluar';
  prompt: string;
  scenario?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceId?: string;
}

export interface FlashcardSpec {
  id: string;
  moduleId: string;
  front: string;
  back: string;
  whyItMatters: string;
  tags: string[];
  sourceNoteId?: string; // Set when promoted from a user's personal note
  sourcePhase?: ModulePhase;
}

export type NoteCategory =
  | 'insight'
  | 'work-application'
  | 'ai-audit-rule'
  | 'question'
  | 'lab-observation';

export interface CourseNote {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  moduleId: string;
  phase: ModulePhase;
  anchorLabel?: string;
  tags: string[];
  pinned: boolean;
  promotedCardId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CourseModule {
  id: string;
  number: number;
  slug: string;
  title: string;
  subtitle: string;
  pillar: PillarId;
  level:
    | 'Fundamentos Sólidos'
    | 'Sistemas de Datos'
    | 'Distribución & Resiliencia'
    | 'Arquitectura & DDD'
    | 'Nivel Principal / Staff';
  estimatedMinutes: number;
  labId: LabId;
  accentHex: string;
  bloomObjectives: string[];
  hookQuestion: string;
  mentalModel: string[];
  vocabulary: VocabularyTerm[];
  formulas: FormulaSpec[];
  poeChallenges: PoeChallenge[];
  deepDiveSections: {
    title: string;
    paragraphs: string[];
    bulletPoints?: string[];
  }[];
  visualBlueprints?: VisualBlueprint[];
  productionScenarios?: ProductionScenario[];
  officialDocParams?: OfficialDocParam[];
  tradeoffMatrix: {
    title: string;
    rows: TradeoffRow[];
  };
  codeExamples: CodeExample[];
  realWorldCases: RealWorldCase[];
  agentAudit: AgentAuditScenario;
  quiz: QuizQuestion[];
  flashcards: FlashcardSpec[];
  sourceIds: string[];
}

export interface Sm2CardState {
  cardId: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: number; // epoch ms
  lastReviewedAt: number | null;
}

export interface CourseProgress {
  completedPhases: Record<string, ModulePhase[]>;
  quizScores: Record<
    string,
    { score: number; total: number; bestScore: number; answered: Record<string, number> }
  >;
  auditScores: Record<
    string,
    { score: number; totalReal: number; selectedIds: string[]; submitted: boolean }
  >;
  poeCompleted: Record<string, boolean>;
  sm2Deck: Record<string, Sm2CardState>;
  notes: CourseNote[];
  customFlashcards: FlashcardSpec[];
  lastVisitedModuleId: string;
  streakDays: number;
  lastActiveDate: string | null;
}
