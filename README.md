# Arquitectura & Diseño de Sistemas 3D — Curso Personal de Maestría

Plataforma interactiva personal para dominar **Diseño de Sistemas, Sistemas Distribuidos y Arquitectura de Software (incluyendo Domain-Driven Design)** y desarrollar criterio técnico sólido para auditar propuestas y código generado por agentes de IA.

## Qué incluye este curso

- **8 Módulos Profundos con 8 Laboratorios 3D Interactivos (WebGL / React Three Fiber)**:
  1. **Rate Limiting, Throttling & Load Shedding** — Token Bucket, Sliding Window Counter, Fixed Window (bug del 2×), Redis Lua atómico, RFC 6585, Stripe & Cloudflare.
  2. **Escalado de Instancias, Load Balancing & Consistent Hashing** — Ley de Little, Universal Scalability Law (rendimiento retrógrado), L4/L7, Maglev, P2C, Shuffle Sharding y Anillo con Virtual Nodes.
  3. **Estrategias de Caché, Jerarquías & Stampede Protection** — Cache-Aside/Write-Through/Write-Behind, Singleflight, TTL Jitter, XFetch, Bloom Filters y Leases de Meta (NSDI 2013).
  4. **Motores de Almacenamiento, Replicación & Sharding** — B+Trees vs LSM-Trees (WAL, MemTable, SSTables, Compaction), Quorums $W+R>N$, anomalías de lag y caso real de Discord (Cassandra → ScyllaDB).
  5. **Sistemas Distribuidos, Consenso (Raft), CAP/PACELC & Resiliencia** — Clúster Raft de 5 nodos con particiones 3 vs 2 sin split-brain, PACELC, Full Jitter, Circuit Breakers y Fencing Tokens.
  6. **Arquitectura Orientada a Eventos, Transactional Outbox & Sagas** — Kafka Commit Log vs Colas, eliminación del Dual-Write con Outbox + CDC, Inbox idempotente y compensaciones Saga.
  7. **Domain-Driven Design (DDD) & Arquitectura Hexagonal** — Subdominios, Bounded Contexts, Context Mapping + Anti-Corruption Layer (ACL), Value Objects, Aggregates y Ports & Adapters.
  8. **Macro-Arquitectura, Monolito Modular vs Microservicios, CQRS & Criterio frente a Agentes IA** — Ley de Conway, Monolito Distribuido, CQRS/Event Sourcing, Google SRE SLOs y el framework **S.C.A.L.E.-D** + Fitness Functions.
- **Metodología respaldada por Ciencia Cognitiva** (ver [`docs/PEDAGOGY_AND_SKILLS.md`](./docs/PEDAGOGY_AND_SKILLS.md)):
  - Teoría de Carga Cognitiva (Sweller) & Aprendizaje Multimedia (Mayer)
  - Explorable Explanations + experimentos guiados **Predice → Observa → Explica (POE)**
  - **8 Auditorías "Audita al Agente IA"** con errores reales de producción y distractores verosímiles
  - **Pruebas Active Recall** (Bloom) + **Motor de Repetición Espaciada SM-2** con respaldo JSON
  - **26 Fuentes Primarias Verificables** (papers, RFCs, libros y engineering blogs reales)
- **Skill local reutilizable**: [`skills/system-design-3d-course-author/SKILL.md`](./skills/system-design-3d-course-author/SKILL.md) para añadir futuros módulos manteniendo el estándar pedagógico y las reglas `r3f-best-practices`.

## Ejecutar localmente

```bash
npm install
npm run dev
```

Abre la URL que muestra Vite (por defecto `http://localhost:5173`).

## Comandos de verificación

```bash
npm run typecheck   # Validación TypeScript estricta
npm test            # Pruebas unitarias (fórmulas, SM-2, integridad del currículo y fuentes)
npm run build       # Build de producción optimizado
```
