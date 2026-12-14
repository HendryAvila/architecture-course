# Arquitectura & Diseño de Sistemas 3D — Track Experto / Principal

Plataforma interactiva personal para dominar **Diseño de Sistemas, Sistemas Distribuidos, Observabilidad, Migraciones Sin Downtime y Domain-Driven Design**, desarrollando criterio técnico profundo para producción y auditoría de agentes de IA.

**Demo en vivo (GitHub Pages):** https://hendryavila.github.io/architecture-course/

## Qué incluye esta plataforma

- **10 Módulos de Nivel Experto + 10 Laboratorios 3D Interactivos (WebGL / React Three Fiber)**:
  1. **Rate Limiting, Throttling & Load Shedding** — Token Bucket, Sliding Window Counter, Fixed Window (bug 2×), Redis Lua Cluster (`EVALSHA`), Envoy limits, RFC 6585, Stripe & Cloudflare.
  2. **Escalado de Instancias, Load Balancing & Consistent Hashing** — Ley de Little, Universal Scalability Law ($N^*$), Maglev, P2C, Shuffle Sharding, Kubernetes HPA/PDB, Graceful Shutdown (`preStop`) y PgBouncer.
  3. **Estrategias de Caché, Jerarquías & Stampede Protection** — Cache-Aside/Write-Through/Write-Behind, Singleflight, TTL Jitter, XFetch, Bloom Filters, Redis `allkeys-lfu`, RFC 5861 (`stale-while-revalidate`) y Meta Memcache Leases.
  4. **Motores de Almacenamiento, Replicación & Sharding** — B+Trees vs LSM-Trees, Quorums $W+R>N$, PostgreSQL MVCC / Isolation Levels (`Write Skew`, `SSI`) / Autovacuum y caso Discord (Cassandra → ScyllaDB).
  5. **Sistemas Distribuidos, Consenso (Raft), CAP/PACELC & Resiliencia** — Clúster Raft de 5 nodos con particiones 3 vs 2, PACELC, Envoy Retry Budgets & Outlier Detection, Full Jitter, Circuit Breakers y Fencing Tokens.
  6. **Arquitectura Orientada a Eventos, Transactional Outbox & Sagas** — Kafka `acks=all + min.insync.replicas=2 + CooperativeStickyAssignor`, Debezium Outbox Event Router SMT, Inbox idempotente, Poison Pills/DLQ y Sagas.
  7. **Domain-Driven Design (DDD) & Arquitectura Hexagonal** — Event Storming, Bounded Contexts, Context Mapping + Anti-Corruption Layer (ACL), Value Objects, Aggregates + Optimistic Locking y Ports & Adapters.
  8. **Macro-Arquitectura, Monolito Modular vs Microservicios, CQRS & Criterio frente a Agentes IA** — Ley de Conway, Monolito Distribuido, CQRS selectivo, Google SRE Error Budgets, Fitness Functions y el framework **S.C.A.L.E.-D**.
  9. **Observabilidad Profunda, Tail Latency & Ingeniería de Performance** — *The Tail at Scale* (Dean & Barroso 2013), Fan-Out Amplification & Hedged Requests, OpenTelemetry W3C `traceparent` en HTTP y Kafka, Tail-Based Sampling y prevención de Cardinality Explosion.
  10. **Migraciones Sin Downtime, Cell-Based Architecture & Seguridad API** — Strangler Fig + Shadow Traffic, Expand-and-Contract en PostgreSQL (`lock_timeout`, `CONCURRENTLY`, `NOT VALID`), Arquitectura Celular (AWS) y OWASP API Top 10 (BOLA/IDOR, SSRF).

- **Contenido enriquecido basado en documentación oficial**:
  - **10 Diagramas Visuales Interactivos** (planos de arquitectura clickeables por componente)
  - **20 Escenarios Reales de Producción Paso a Paso** con métricas, cálculos y soluciones de nivel Staff/Principal
  - **Tablas de Parámetros de Documentación Oficial** (PostgreSQL, Redis, Envoy, Kafka, Debezium, Kubernetes, OpenTelemetry, W3C, AWS, OWASP, IETF RFCs)
  - **43 Fuentes Primarias Verificables** indexadas con filtros

- **Sistema de Notas Sincronizado (Knowledge Vault)**:
  - Panel contextual de notas dentro de cada clase (`Alt+N`) vinculado automáticamente al **módulo y fase exactos**.
  - Plantillas rápidas (Feynman, Aplicación a mi trabajo, Regla de Auditoría IA).
  - **Sincronización real**:
    - Las notas de tipo **Regla IA** alimentan automáticamente tu **Playbook Personal** en la Arena *Audita al Agente IA*.
    - Cualquier nota puede convertirse en **1 clic en tarjeta SM-2** para repasarla con repetición espaciada junto a las 30 tarjetas del curso.
    - Salto bidireccional directo desde el Cuaderno o desde SM-2 hacia el módulo y fase exactos de origen.
    - Exportación completa del cuaderno a **Markdown (`.md`)** listo para Obsidian/Notion + respaldo JSON integral.

- **5 Temas Visuales (UI + Escenas 3D sincronizadas)**:
  - **Observatorio Oscuro**, **Medianoche OLED**, **Nórdico Suave (Nord)**, **Light Soft (Papel Cálido)** y **Claro Editorial**.

## Ejecutar localmente

```bash
npm install
npm run dev
```

## Verificación

```bash
npm run typecheck
npm test
npm run build
```
