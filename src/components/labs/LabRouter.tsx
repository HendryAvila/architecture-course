import React from 'react';
import { LabId } from '../../types/course';
import { RateLimiter3DLab } from './RateLimiter3DLab';
import { Scaling3DLab } from './Scaling3DLab';
import { Caching3DLab } from './Caching3DLab';
import { StorageReplication3DLab } from './StorageReplication3DLab';
import { ConsensusResilience3DLab } from './ConsensusResilience3DLab';
import { EventDriven3DLab } from './EventDriven3DLab';
import { DddHexagonal3DLab } from './DddHexagonal3DLab';
import { MacroArchCqrs3DLab } from './MacroArchCqrs3DLab';
import { ObservabilityTail3DLab } from './ObservabilityTail3DLab';
import { MigrationCells3DLab } from './MigrationCells3DLab';

export const LabRouter: React.FC<{ labId: LabId }> = ({ labId }) => {
  switch (labId) {
    case 'rate-limiting':
      return <RateLimiter3DLab />;
    case 'scaling-hashing':
      return <Scaling3DLab />;
    case 'caching-stampede':
      return <Caching3DLab />;
    case 'storage-replication':
      return <StorageReplication3DLab />;
    case 'consensus-resilience':
      return <ConsensusResilience3DLab />;
    case 'event-driven-outbox':
      return <EventDriven3DLab />;
    case 'ddd-hexagonal':
      return <DddHexagonal3DLab />;
    case 'macro-arch-cqrs':
      return <MacroArchCqrs3DLab />;
    case 'observability-tail':
      return <ObservabilityTail3DLab />;
    case 'migration-cells':
      return <MigrationCells3DLab />;
  }
};
