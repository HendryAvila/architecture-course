import { Sm2CardState } from '../types/course';

/**
 * SuperMemo 2 (SM-2) Spaced Repetition Algorithm
 * Reference: Piotr Wozniak (1987/1990), "Optimization of learning"
 *
 * Quality scale used in our Active Recall UI:
 * 1 = Otra vez (Olvidado / fallo total)
 * 3 = Difícil (Recordado con esfuerzo significativo)
 * 4 = Bien (Recordado correctamente tras breve pausa)
 * 5 = Fácil (Dominio fluido e inmediato)
 */
export type Sm2Quality = 1 | 3 | 4 | 5;

const DAY_MS = 24 * 60 * 60 * 1000;

export function createInitialSm2State(cardId: string, now = Date.now()): Sm2CardState {
  return {
    cardId,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    nextReviewAt: now,
    lastReviewedAt: null,
  };
}

export function reviewSm2Card(
  prev: Sm2CardState,
  quality: Sm2Quality,
  now = Date.now()
): Sm2CardState {
  const q = Math.max(0, Math.min(5, quality));

  let repetitions = prev.repetitions;
  let intervalDays = prev.intervalDays;
  let easeFactor = prev.easeFactor;

  if (q < 3) {
    // Lapse: reset repetitions and re-queue for immediate same-session review
    repetitions = 0;
    intervalDays = 0;
  } else {
    if (repetitions === 0) {
      intervalDays = q === 5 ? 4 : q === 4 ? 2 : 1;
    } else if (repetitions === 1) {
      intervalDays = q === 5 ? 8 : 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitions += 1;
  }

  // Standard SM-2 ease factor update
  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) {
    easeFactor = 1.3;
  }
  easeFactor = Math.round(easeFactor * 100) / 100;

  return {
    cardId: prev.cardId,
    repetitions,
    intervalDays,
    easeFactor,
    lastReviewedAt: now,
    nextReviewAt: now + intervalDays * DAY_MS,
  };
}

export function isCardDue(card: Sm2CardState, now = Date.now()): boolean {
  return card.nextReviewAt <= now;
}

export function formatIntervalEs(days: number): string {
  if (days <= 0) return 'Hoy';
  if (days === 1) return '1 día';
  if (days < 30) return `${days} días`;
  const months = Math.round((days / 30) * 10) / 10;
  return months === 1 ? '1 mes' : `${months} meses`;
}
