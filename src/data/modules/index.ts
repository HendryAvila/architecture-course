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

const ENRICHMENT_MAP = {
  ...EXPERT_ENRICHMENTS_1_4,
  ...EXPERT_ENRICHMENTS_5_8,
};

function withExpertEnrichment(mod: CourseModule): CourseModule {
  const enrich = ENRICHMENT_MAP[mod.id];
  if (!enrich) return mod;
  return {
    ...mod,
    sourceIds: Array.from(new Set([...mod.sourceIds, ...enrich.extraSourceIds])),
    visualBlueprints: [...(mod.visualBlueprints ?? []), ...enrich.visualBlueprints],
    productionScenarios: [...(mod.productionScenarios ?? []), ...enrich.productionScenarios],
    officialDocParams: [...(mod.officialDocParams ?? []), ...enrich.officialDocParams],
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
  module9ObservabilityTail,
  module10MigrationCells,
];

export const ALL_FLASHCARDS: FlashcardSpec[] = COURSE_MODULES.flatMap((m) => m.flashcards);

export function getModuleById(id: string): CourseModule {
  return COURSE_MODULES.find((m) => m.id === id) ?? COURSE_MODULES[0];
}
