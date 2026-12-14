import { CourseModule, FlashcardSpec } from '../../types/course';
import { module1RateLimiting } from './module1-rate-limiting';
import { module2Scaling } from './module2-scaling';
import { module3Caching } from './module3-caching';
import { module4Storage } from './module4-storage';
import { module5ConsensusResilience } from './module5-consensus-resilience';
import { module6EventDriven } from './module6-event-driven';
import { module7DddHexagonal } from './module7-ddd-hexagonal';
import { module8MacroArchAi } from './module8-macro-arch-ai';

export const COURSE_MODULES: CourseModule[] = [
  module1RateLimiting,
  module2Scaling,
  module3Caching,
  module4Storage,
  module5ConsensusResilience,
  module6EventDriven,
  module7DddHexagonal,
  module8MacroArchAi,
];

export const ALL_FLASHCARDS: FlashcardSpec[] = COURSE_MODULES.flatMap((m) => m.flashcards);

export function getModuleById(id: string): CourseModule {
  return COURSE_MODULES.find((m) => m.id === id) ?? COURSE_MODULES[0];
}
