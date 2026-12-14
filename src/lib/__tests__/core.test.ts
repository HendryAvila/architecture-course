import { describe, expect, it } from 'vitest';
import {
  binomialCoefficient,
  consistentHashKeyRemapRatio,
  effectiveCacheLatencyMs,
  isStrongQuorum,
  littlesLawConcurrency,
  raftMajority,
  slidingWindowCounterEstimate,
  universalScalabilityLaw,
  uslPeakNodes,
} from '../formulas';
import { createInitialSm2State, isCardDue, reviewSm2Card } from '../sm2';
import { COURSE_MODULES, ALL_FLASHCARDS } from '../../data/modules';
import { VERIFIED_SOURCES } from '../../data/sources';

describe('System Design Mathematical Models', () => {
  it('computes Neil Gunther Universal Scalability Law and retrograde peak N*', () => {
    // Pure linear when sigma=0, kappa=0
    expect(universalScalabilityLaw(8, 0, 0)).toBeCloseTo(8, 5);
    expect(uslPeakNodes(0.05, 0)).toBeNull();

    // Retrograde scalability when kappa > 0: sigma=0.05, kappa=0.04 => N* = floor(sqrt(0.95/0.04)) = 4
    expect(uslPeakNodes(0.05, 0.04)).toBe(4);
    const c4 = universalScalabilityLaw(4, 0.05, 0.04);
    const c8 = universalScalabilityLaw(8, 0.05, 0.04);
    expect(c8).toBeLessThan(c4); // Adding nodes 5..8 degrades capacity!
  });

  it('computes Little’s Law concurrency accurately', () => {
    expect(littlesLawConcurrency(2000, 0.05)).toBeCloseTo(100, 5);
    expect(littlesLawConcurrency(2000, 0.5)).toBeCloseTo(1000, 5);
  });

  it('computes Sliding Window Counter estimate (Cloudflare pattern)', () => {
    // Prev=84, Curr=35, elapsed=0.25 => 84*0.75 + 35 = 98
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

  it('computes Shuffle Sharding C(N,k) and Consistent Hashing remap ratio', () => {
    expect(binomialCoefficient(8, 2)).toBe(28);
    expect(binomialCoefficient(16, 2)).toBe(120);
    expect(consistentHashKeyRemapRatio(5)).toBeCloseTo(0.2, 5);
  });
});

describe('SM-2 Spaced Repetition Engine', () => {
  it('advances intervals with differentiated initial steps and exponential growth', () => {
    const t0 = 1_700_000_000_000;
    const init = createInitialSm2State('card-1', t0);
    expect(isCardDue(init, t0)).toBe(true);

    // First encounter differentiated intervals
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

describe('Curriculum & Verifiable Sources Integrity', () => {
  it('contains 8 complete modules with unique IDs, labs and valid verified source references', () => {
    expect(COURSE_MODULES).toHaveLength(8);
    const ids = new Set<string>();
    const labs = new Set<string>();

    for (const mod of COURSE_MODULES) {
      expect(ids.has(mod.id)).toBe(false);
      expect(labs.has(mod.labId)).toBe(false);
      ids.add(mod.id);
      labs.add(mod.labId);

      // Every cited source exists and has a valid HTTP/HTTPS URL
      expect(mod.sourceIds.length).toBeGreaterThanOrEqual(2);
      for (const sid of mod.sourceIds) {
        const src = VERIFIED_SOURCES[sid];
        expect(src, `Missing source ${sid} in ${mod.id}`).toBeDefined();
        expect(src.url).toMatch(/^https?:\/\//);
      }

      for (const rc of mod.realWorldCases) {
        expect(VERIFIED_SOURCES[rc.sourceId], `Missing case source ${rc.sourceId}`).toBeDefined();
      }

      // Every POE challenge and Quiz question has valid answer bounds
      expect(mod.poeChallenges.length).toBeGreaterThanOrEqual(2);
      for (const poe of mod.poeChallenges) {
        expect(poe.correctIndex).toBeGreaterThanOrEqual(0);
        expect(poe.correctIndex).toBeLessThan(poe.options.length);
      }

      expect(mod.quiz.length).toBeGreaterThanOrEqual(3);
      for (const q of mod.quiz) {
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(q.options.length);
        if (q.sourceId) {
          expect(VERIFIED_SOURCES[q.sourceId]).toBeDefined();
        }
      }

      // Every Agent Audit has real flaws AND at least 1 distractor for rigorous discrimination
      const realFlaws = mod.agentAudit.flaws.filter((f) => f.isRealFlaw);
      const distractors = mod.agentAudit.flaws.filter((f) => !f.isRealFlaw);
      expect(realFlaws.length).toBeGreaterThanOrEqual(3);
      expect(distractors.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('has unique flashcard IDs across all modules', () => {
    const cardIds = new Set(ALL_FLASHCARDS.map((c) => c.id));
    expect(cardIds.size).toBe(ALL_FLASHCARDS.length);
    expect(ALL_FLASHCARDS.length).toBe(24);
  });
});
