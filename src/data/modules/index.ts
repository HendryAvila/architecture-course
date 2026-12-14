import { CourseModule, FlashcardSpec } from '../../types/course';
import { module1RateLimiting } from './module1-rate-limiting';
import { module2Scaling } from './module2-scaling';
import { module3Caching } from './module3-caching';
import { module4Storage } from './module4-storage';
import { module5ConsensusResilience } from './module5-consensus-resilience';
import { module6EventDriven } from './module6-event-driven';
import { module7DddHexagonal } from './module7-ddd-hexagonal';
import { module8MacroArchAi } from './module8-macro-arch-ai';
import { module9ObservabilityTail } from './module9-observability-tail';
import { module10MigrationCells } from './module10-migration-cells';
import { EXPERT_ENRICHMENTS_1_4 } from './expert-enrichments-1-4';
import { EXPERT_ENRICHMENTS_5_8 } from './expert-enrichments-5-8';
import { FORMULA_GUIDES } from './formula-guides';

const ENRICHMENT_MAP = {
  ...EXPERT_ENRICHMENTS_1_4,
  ...EXPERT_ENRICHMENTS_5_8,
};

function withFormulaGuides(mod: CourseModule): CourseModule {
  return {
    ...mod,
    formulas: mod.formulas.map((f) => {
      const guide = FORMULA_GUIDES[f.id];
      return guide ? { ...f, ...guide } : f;
    }),
  };
}

function withExpertEnrichment(mod: CourseModule): CourseModule {
  const withGuides = withFormulaGuides(mod);
  const enrich = ENRICHMENT_MAP[withGuides.id];
  if (!enrich) return withGuides;
  return {
    ...withGuides,
    sourceIds: Array.from(new Set([...withGuides.sourceIds, ...enrich.extraSourceIds])),
    visualBlueprints: [...(withGuides.visualBlueprints ?? []), ...enrich.visualBlueprints],
    productionScenarios: [...(withGuides.productionScenarios ?? []), ...enrich.productionScenarios],
    officialDocParams: [...(withGuides.officialDocParams ?? []), ...enrich.officialDocParams],
  };
}

export const COURSE_MODULES: CourseModule[] = [
  withExpertEnrichment(module1RateLimiting),
  withExpertEnrichment(module2Scaling),
  withExpertEnrichment(module3Caching),
  withExpertEnrichment(module4Storage),
  withExpertEnrichment(module5ConsensusResilience),
  withExpertEnrichment(module6EventDriven),
  withExpertEnrichment(module7DddHexagonal),
  withExpertEnrichment(module8MacroArchAi),
  withExpertEnrichment(module9ObservabilityTail),
  withExpertEnrichment(module10MigrationCells),
];

export const ALL_FLASHCARDS: FlashcardSpec[] = COURSE_MODULES.flatMap((m) => m.flashcards);

export function getModuleById(id: string): CourseModule {
  return COURSE_MODULES.find((m) => m.id === id) ?? COURSE_MODULES[0];
}
