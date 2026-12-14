import { CourseProgress, ModulePhase, Sm2CardState } from '../types/course';
import { createInitialSm2State } from './sm2';

const STORAGE_KEY = 'sysdesign_mastery_3d_progress_v1';

export function createEmptyProgress(defaultModuleId = 'rate-limiting'): CourseProgress {
  return {
    completedPhases: {},
    quizScores: {},
    auditScores: {},
    poeCompleted: {},
    sm2Deck: {},
    notes: [],
    customFlashcards: [],
    lastVisitedModuleId: defaultModuleId,
    streakDays: 1,
    lastActiveDate: new Date().toISOString().slice(0, 10),
  };
}

export function loadProgress(defaultModuleId = 'rate-limiting'): CourseProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProgress(defaultModuleId);
    const parsed = JSON.parse(raw) as Partial<CourseProgress>;
    const today = new Date().toISOString().slice(0, 10);
    let streakDays = parsed.streakDays ?? 1;
    if (parsed.lastActiveDate && parsed.lastActiveDate !== today) {
      const prev = new Date(parsed.lastActiveDate + 'T00:00:00Z').getTime();
      const curr = new Date(today + 'T00:00:00Z').getTime();
      const diffDays = Math.round((curr - prev) / (24 * 60 * 60 * 1000));
      if (diffDays === 1) {
        streakDays += 1;
      } else if (diffDays > 1) {
        streakDays = 1;
      }
    }
    return {
      completedPhases: parsed.completedPhases ?? {},
      quizScores: parsed.quizScores ?? {},
      auditScores: parsed.auditScores ?? {},
      poeCompleted: parsed.poeCompleted ?? {},
      sm2Deck: parsed.sm2Deck ?? {},
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      customFlashcards: Array.isArray(parsed.customFlashcards) ? parsed.customFlashcards : [],
      lastVisitedModuleId: parsed.lastVisitedModuleId ?? defaultModuleId,
      streakDays,
      lastActiveDate: today,
    };
  } catch {
    return createEmptyProgress(defaultModuleId);
  }
}

export function saveProgress(progress: CourseProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function markPhaseCompleted(
  progress: CourseProgress,
  moduleId: string,
  phase: ModulePhase
): CourseProgress {
  const existing = progress.completedPhases[moduleId] ?? [];
  if (existing.includes(phase)) return progress;
  return {
    ...progress,
    completedPhases: {
      ...progress.completedPhases,
      [moduleId]: [...existing, phase],
    },
  };
}

export function enrollCardsInDeck(
  progress: CourseProgress,
  cardIds: string[]
): CourseProgress {
  const nextDeck: Record<string, Sm2CardState> = { ...progress.sm2Deck };
  let changed = false;
  for (const id of cardIds) {
    if (!nextDeck[id]) {
      nextDeck[id] = createInitialSm2State(id);
      changed = true;
    }
  }
  if (!changed) return progress;
  return { ...progress, sm2Deck: nextDeck };
}
