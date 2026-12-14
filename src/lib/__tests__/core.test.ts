import { describe, expect, it } from 'vitest';
import {
  binomialCoefficient,
  cellBlastRadiusRatio,
  consistentHashKeyRemapRatio,
  cpuCostPerRps,
  effectiveCacheLatencyMs,
  estimatedInstanceCpuPct,
  isStrongQuorum,
  littlesLawConcurrency,
  queueLatencyMultiplier,
  raftMajority,
  requiredInstancesForPeak,
  safeRateLimitPerInstance,
  slidingWindowCounterEstimate,
  tailLatencyAmplificationProb,
  universalScalabilityLaw,
  uslPeakNodes,
} from '../formulas';
import { createInitialSm2State, isCardDue, reviewSm2Card } from '../sm2';
import { buildFlashcardFromNote, exportNotesToMarkdown } from '../notes';
import { COURSE_MODULES, ALL_FLASHCARDS } from '../../data/modules';
import { VERIFIED_SOURCES } from '../../data/sources';
import { THEME_LIST } from '../../context/ThemeContext';
import { CourseNote } from '../../types/course';

describe('System Design Mathematical Models', () => {
  it('computes Neil Gunther Universal Scalability Law and retrograde peak N*', () => {
    expect(universalScalabilityLaw(8, 0, 0)).toBeCloseTo(8, 5);
    expect(uslPeakNodes(0.05, 0)).toBeNull();
    expect(uslPeakNodes(0.05, 0.04)).toBe(4);
    expect(universalScalabilityLaw(8, 0.05, 0.04)).toBeLessThan(
      universalScalabilityLaw(4, 0.05, 0.04)
    );
  });

  it('computes Little’s Law concurrency accurately', () => {
    expect(littlesLawConcurrency(2000, 0.05)).toBeCloseTo(100, 5);
    expect(littlesLawConcurrency(2000, 0.5)).toBeCloseTo(1000, 5);
  });

  it('computes Sliding Window Counter estimate (Cloudflare pattern)', () => {
    expect(slidingWindowCounterEstimate(84, 35, 0.25)).toBeCloseTo(98, 5);
  });

  it('computes effective cache latency across hit rates', () => {
    expect(effectiveCacheLatencyMs(0.98, 1, 40)).toBeCloseTo(1.78, 5);
    expect(effectiveCacheLatencyMs(0.9, 1, 40)).toBeCloseTo(4.9, 5);
  });

  it('validates Dynamo quorums W + R > N and Raft majority', () => {
    expect(isStrongQuorum(5, 2, 2)).toBe(false);
    expect(isStrongQuorum(5, 3, 3)).toBe(true);
    expect(isStrongQuorum(3, 1, 2)).toBe(false);
    expect(isStrongQuorum(3, 2, 2)).toBe(true);
    expect(raftMajority(3)).toBe(2);
    expect(raftMajority(4)).toBe(3);
    expect(raftMajority(5)).toBe(3);
  });

  it('computes Shuffle Sharding C(N,k), Consistent Hashing, Tail Amplification & Cell Blast Radius', () => {
    expect(binomialCoefficient(8, 2)).toBe(28);
    expect(binomialCoefficient(16, 2)).toBe(120);
    expect(consistentHashKeyRemapRatio(5)).toBeCloseTo(0.2, 5);
    // Dean & Barroso: N=100, p=0.01 => 1 - 0.99^100 ≈ 0.63397
    expect(tailLatencyAmplificationProb(100, 0.01)).toBeCloseTo(0.63397, 4);
    expect(cellBlastRadiusRatio(4)).toBeCloseTo(0.25, 5);
  });

  it('computes War Room CPU cost, safe 60% per-instance rate limit, required instances & M/M/1 knee', () => {
    // Deep Dive #4 example: 300 req/s @ 48% CPU, 8% base -> c_req = 40/300 = 0.1333%, R_inst(60%, S=0.90) = 351
    const cReq = cpuCostPerRps(48, 8, 300);
    expect(cReq).toBeCloseTo(40 / 300, 5);
    expect(safeRateLimitPerInstance(300, 48, 60, 8, 0.9)).toBe(351);
    expect(requiredInstancesForPeak(3200, 351)).toBe(10);

    // Quiz #4 example: 200 req/s @ 45% CPU, 5% base -> c_req = 0.2%, R_inst(60%, S=0.90) = 247, peak 2400 -> 10 pods
    expect(cpuCostPerRps(45, 5, 200)).toBeCloseTo(0.2, 5);
    expect(safeRateLimitPerInstance(200, 45, 60, 5, 0.9)).toBe(247);
    expect(requiredInstancesForPeak(2400, 247)).toBe(10);

    // Linear zone <= 70%, non-linear GC/contention knee > 70%
    expect(estimatedInstanceCpuPct(300, 8, 40 / 300)).toBeCloseTo(48, 4);
    expect(estimatedInstanceCpuPct(525, 8, 40 / 300)).toBeGreaterThan(78);

    // M/M/1 latency multiplier 1 / (1 - rho)
    expect(queueLatencyMultiplier(0.6)).toBeCloseTo(2.5, 4);
    expect(queueLatencyMultiplier(0.9)).toBeCloseTo(10, 4);
  });
});

describe('SM-2 Spaced Repetition Engine', () => {
  it('advances intervals with differentiated initial steps and exponential growth', () => {
    const t0 = 1_700_000_000_000;
    const init = createInitialSm2State('card-1', t0);
    expect(isCardDue(init, t0)).toBe(true);

    expect(reviewSm2Card(init, 1, t0).intervalDays).toBe(0);
    expect(reviewSm2Card(init, 3, t0).intervalDays).toBe(1);
    expect(reviewSm2Card(init, 5, t0).intervalDays).toBe(4);

    const r1 = reviewSm2Card(init, 4, t0);
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(2);
    expect(isCardDue(r1, t0 + 1000)).toBe(false);

    const r2 = reviewSm2Card(r1, 4, t0);
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(6);

    const r3 = reviewSm2Card(r2, 5, t0);
    expect(r3.repetitions).toBe(3);
    expect(r3.intervalDays).toBeGreaterThanOrEqual(15);
  });

  it('resets repetitions on lapse and enforces easeFactor >= 1.3', () => {
    let card = createInitialSm2State('card-2', 0);
    for (let i = 0; i < 8; i++) {
      card = reviewSm2Card(card, 1, i * 1000);
    }
    expect(card.repetitions).toBe(0);
    expect(card.intervalDays).toBe(0);
    expect(card.easeFactor).toBeGreaterThanOrEqual(1.3);
  });
});

describe('Synchronized Notes Vault & SM-2 Promotion Bridge', () => {
  const sampleNote: CourseNote = {
    id: 'note-test-1',
    title: 'Usar lock_timeout en migraciones Postgres',
    content: 'Siempre configurar SET lock_timeout = "2s" antes de ALTER TABLE para evitar Lock Queues.',
    category: 'ai-audit-rule',
    moduleId: 'migration-cells',
    phase: 'deepdive',
    anchorLabel: 'Escenario Lock Queue',
    tags: ['postgres', 'ddl'],
    pinned: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  };

  it('promotes a personal note to a traceable SM-2 flashcard linked to module and phase', () => {
    const fc = buildFlashcardFromNote(sampleNote);
    expect(fc.id).toBe('fc-note-note-test-1');
    expect(fc.moduleId).toBe('migration-cells');
    expect(fc.sourceNoteId).toBe('note-test-1');
    expect(fc.sourcePhase).toBe('deepdive');
    expect(fc.back).toContain('lock_timeout');
    expect(fc.tags).toContain('nota-personal');
    expect(fc.tags).toContain('ai-audit-rule');
  });

  it('exports notes to structured Markdown including dedicated AI Audit Playbook section', () => {
    const md = exportNotesToMarkdown([sampleNote]);
    expect(md).toContain('# Cuaderno Personal de Arquitectura');
    expect(md).toContain('## Checklist Personal para Auditar Agentes IA');
    expect(md).toContain('Módulo 10:');
    expect(md).toContain('Usar lock_timeout en migraciones Postgres');
  });
});

describe('Curriculum, Official Docs & Theme System Integrity', () => {
  it('provides 5 distinct themes including Light Soft and Claro with valid 3D tokens', () => {
    expect(THEME_LIST).toHaveLength(5);
    const ids = THEME_LIST.map((t) => t.id);
    expect(ids).toContain('light-soft');
    expect(ids).toContain('light-crisp');
    expect(ids).toContain('nord-slate');
    for (const t of THEME_LIST) {
      expect(t.scene3d.canvasBg).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('contains 10 expert modules with visual blueprints, production scenarios, official docs & valid verified URLs', () => {
    expect(COURSE_MODULES).toHaveLength(10);
    const ids = new Set<string>();
    const labs = new Set<string>();

    for (const mod of COURSE_MODULES) {
      expect(ids.has(mod.id)).toBe(false);
      expect(labs.has(mod.labId)).toBe(false);
      ids.add(mod.id);
      labs.add(mod.labId);

      // Expert enrichments present on EVERY module
      expect(mod.visualBlueprints?.length ?? 0, `Missing visualBlueprints in ${mod.id}`).toBeGreaterThanOrEqual(1);
      expect(mod.productionScenarios?.length ?? 0, `Missing productionScenarios in ${mod.id}`).toBeGreaterThanOrEqual(2);
      expect(mod.officialDocParams?.length ?? 0, `Missing officialDocParams in ${mod.id}`).toBeGreaterThanOrEqual(2);

      // Every cited source exists and has a valid HTTP/HTTPS URL
      for (const sid of mod.sourceIds) {
        const src = VERIFIED_SOURCES[sid];
        expect(src, `Missing source ${sid} in ${mod.id}`).toBeDefined();
        expect(src.url).toMatch(/^https?:\/\//);
      }

      for (const rc of mod.realWorldCases) {
        expect(VERIFIED_SOURCES[rc.sourceId], `Missing case source ${rc.sourceId}`).toBeDefined();
      }
      for (const sc of mod.productionScenarios ?? []) {
        expect(VERIFIED_SOURCES[sc.sourceId], `Missing scenario source ${sc.sourceId}`).toBeDefined();
      }
      for (const dp of mod.officialDocParams ?? []) {
        expect(VERIFIED_SOURCES[dp.sourceId], `Missing officialDocParam source ${dp.sourceId}`).toBeDefined();
      }

      expect(mod.poeChallenges.length).toBeGreaterThanOrEqual(2);
      for (const poe of mod.poeChallenges) {
        expect(poe.correctIndex).toBeGreaterThanOrEqual(0);
        expect(poe.correctIndex).toBeLessThan(poe.options.length);
      }

      expect(mod.quiz.length).toBeGreaterThanOrEqual(3);
      for (const q of mod.quiz) {
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(q.options.length);
        if (q.sourceId) expect(VERIFIED_SOURCES[q.sourceId]).toBeDefined();
      }

      const realFlaws = mod.agentAudit.flaws.filter((f) => f.isRealFlaw);
      const distractors = mod.agentAudit.flaws.filter((f) => !f.isRealFlaw);
      expect(realFlaws.length).toBeGreaterThanOrEqual(3);
      expect(distractors.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('has 31 unique core flashcards across the 10 modules', () => {
    const cardIds = new Set(ALL_FLASHCARDS.map((c) => c.id));
    expect(cardIds.size).toBe(ALL_FLASHCARDS.length);
    expect(ALL_FLASHCARDS.length).toBe(31);
  });

  it('provides accessible plain-Spanish guides, worked examples & mental shortcuts for 100% of formulas', () => {
    const allFormulas = COURSE_MODULES.flatMap((m) => m.formulas);
    expect(allFormulas.length).toBe(23);
    for (const f of allFormulas) {
      expect(f.plainReading?.length ?? 0, `Missing plainReading for ${f.id}`).toBeGreaterThan(40);
      expect(f.intuitionParts?.length ?? 0, `Missing intuitionParts for ${f.id}`).toBeGreaterThanOrEqual(1);
      expect(f.workedExample?.steps.length ?? 0, `Missing workedExample steps for ${f.id}`).toBeGreaterThanOrEqual(2);
      expect(f.workedExample?.conclusion.length ?? 0, `Missing conclusion for ${f.id}`).toBeGreaterThan(20);
      expect(f.mentalShortcut?.length ?? 0, `Missing mentalShortcut for ${f.id}`).toBeGreaterThan(20);
    }
  });
});
