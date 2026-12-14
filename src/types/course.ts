export type ModulePhase = 'foundations' | 'lab3d' | 'deepdive' | 'audit' | 'quiz';

export type LabId =
  | 'rate-limiting'
  | 'scaling-hashing'
  | 'caching-stampede'
  | 'storage-replication'
  | 'consensus-resilience'
  | 'event-driven-outbox'
  | 'ddd-hexagonal'
  | 'macro-arch-cqrs';

export type PillarId =
  | 'traffic'
  | 'scalability'
  | 'data'
  | 'resilience'
  | 'events'
  | 'ddd'
  | 'ai-judgment';

export interface VerifiedSource {
  id: string;
  title: string;
  authors: string;
  year: number;
  type: 'book' | 'paper' | 'engineering-blog' | 'rfc' | 'guide';
  organization: string;
  url: string;
  summary: string;
  keyTakeaway: string;
}

export interface FormulaSpec {
  id: string;
  name: string;
  latex: string;
  meaning: string;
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
}

export interface CourseModule {
  id: string;
  number: number;
  slug: string;
  title: string;
  subtitle: string;
  pillar: PillarId;
  level: 'Fundamentos Sólidos' | 'Sistemas de Datos' | 'Distribución & Resiliencia' | 'Arquitectura & DDD';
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
  completedPhases: Record<string, ModulePhase[]>; // moduleId -> completed phases
  quizScores: Record<string, { score: number; total: number; bestScore: number; answered: Record<string, number> }>;
  auditScores: Record<string, { score: number; totalReal: number; selectedIds: string[]; submitted: boolean }>;
  poeCompleted: Record<string, boolean>; // poeId -> done
  sm2Deck: Record<string, Sm2CardState>;
  lastVisitedModuleId: string;
  streakDays: number;
  lastActiveDate: string | null;
}
