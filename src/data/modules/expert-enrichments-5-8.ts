import { ModuleExpertEnrichment } from './expert-enrichments-1-4';

export const EXPERT_ENRICHMENTS_5_8: Record<string, ModuleExpertEnrichment> = {
  'consensus-resilience': {
    extraSourceIds: ['envoy-circuit-breaking', 'dean-tail-at-scale'],
    visualBlueprints: [
      {
        id: 'bp-resilience-pipeline',
        title: 'Cadena de Resiliencia Outbound: Bulkhead → Circuit Breaker → Budgeted Retry + Full Jitter',
        caption: 'El orden exacto en que deben componerse los patrones de resiliencia en un cliente RPC/HTTP de producción.',
        layout: 'pipeline',
        nodes: [
          {
            id: 'bulkhead',
            label: '1. Bulkhead (Pool Aislado)',
            sublabel: 'Semáforo por dependencia',
            tone: 'cyan',
            detail:
              'Asigna máximo K conexiones/threads concurrentes a este downstream (p. ej. 40). Si el servicio de envíos se congela, jamás roba threads al servicio de pagos.',
          },
          {
            id: 'cb',
            label: '2. Circuit Breaker (Envoy)',
            sublabel: 'Closed → Open → Half-Open',
            tone: 'violet',
            detail:
              'Evalúa tasa de errores/concurrencia en ventana deslizante. Al abrirse, rechaza en <0.5ms disparando fallback controlado y permitiendo al downstream drenar colas.',
          },
          {
            id: 'retry',
            label: '3. Retry Budget + Full Jitter',
            sublabel: 'Máx 10% tráfico · Idempotency-Key',
            tone: 'amber',
            detail:
              'Solo reintenta fallos transitorios (429/503/connect timeout) si hay presupuesto global de reintentos y la operación lleva Idempotency-Key determinista.',
          },
          {
            id: 'timeout',
            label: '4. Per-Attempt + Overall Deadline',
            sublabel: 'Deadline Propagation (gRPC)',
            tone: 'emerald',
            detail:
              'Cada intento tiene timeout corto (ej. 800ms) dentro de un deadline global del usuario (ej. 2.5s) propagado en cabeceras para no ejecutar trabajo ya expirado.',
          },
        ],
        edges: [
          { from: 'bulkhead', to: 'cb', label: 'Aislamiento OK', tone: 'cyan' },
          { from: 'cb', to: 'retry', label: 'Circuito cerrado', tone: 'violet' },
          { from: 'retry', to: 'timeout', label: 'Intento acotado', tone: 'emerald' },
        ],
        keyTakeaway:
          'El orden importa: el Timeout acota cada intento individual, el Retry envuelve al Timeout con Deadline global, el Circuit Breaker protege al Downstream de los reintentos y el Bulkhead protege a tu propio servicio.',
      },
    ],
    productionScenarios: [
      {
        id: 'sc-cons-metastable',
        title: 'Escenario 1: Fallo Metaestable — la caída se soluciona pero el sistema sigue muerto 2 horas',
        difficulty: 'Principal',
        trafficProfile: '4 capas de microservicios (Gateway → Orders → Pricing → Inventory) · 3 reintentos por capa',
        symptomOrGoal:
          'Una pausa GC de 4 segundos en Inventory dispara timeouts; aunque Inventory ya está sano a los 5 segundos, el sitio entero permanece caído hasta que un SRE corta el tráfico manualmente.',
        stepByStepTrace: [
          '1. Inventory tarda 4s → Pricing agota timeout y reintenta 3 veces (3× tráfico).',
          '2. Orders tarda >2s esperando los reintentos de Pricing y reintenta 3 veces (3 × 3 = 9× tráfico!).',
          '3. Gateway reintenta 3 veces (3 × 3 × 3 = 27× tráfico multiplicativo sobre Inventory!).',
          '4. Incluso con el tráfico real de usuarios intacto, Inventory recibe 27× carga sostenida y no puede vaciar sus colas jamás (estado metaestable).',
        ],
        quantitativeBreakdown:
          'Amplificación en cascada con L capas y R intentos por capa: factor = R^L. Con L=3 y R=3 → 27× carga (2700%).',
        expertSolution:
          'Reintentar SOLO en una capa (típicamente en el borde o el llamador inmediato, devolviendo HTTP 503 con header `x-no-retry`), activar Retry Budgets de Envoy (`budget_percent: 20`, `min_retry_concurrency: 3`) y Propagación de Deadlines.',
        sourceId: 'envoy-circuit-breaking',
      },
      {
        id: 'sc-cons-split-brain-fencing',
        title: 'Escenario 2: Corrupción silenciosa por GC Pause con Lock distribuido y solución con Fencing Token',
        difficulty: 'Staff',
        trafficProfile: 'Workers que procesan liquidaciones financieras escribiendo en almacenamiento compartido',
        symptomOrGoal:
          'Worker 1 toma lock (TTL 15s), sufre pausa Stop-The-World GC de 20s; Worker 2 toma el nuevo lock y escribe versión válida; Worker 1 despierta y sobreescribe los datos de Worker 2.',
        stepByStepTrace: [
          '1. El servicio de consenso (etcd/ZooKeeper) entrega Token #33 al Worker 1 cuando concede el lock.',
          '2. Worker 1 se congela 20s → su sesión expira → el servicio de consenso entrega Token #34 al Worker 2.',
          '3. Worker 2 escribe al almacén enviando `fencing_token = 34`; el almacén verifica `34 > last_token` y guarda `last_token = 34`.',
          '4. Worker 1 despierta y envía escritura con `fencing_token = 33`; el almacén ve `33 < 34` y RECHAZA la mutación obsoleta (HTTP 409 / Conditional Write failed).',
        ],
        quantitativeBreakdown:
          'Cero dependencia de relojes de pared (NTP drift) ni suposiciones de latencia de red: la seguridad queda demostrada por orden monotónico en el recurso final.',
        expertSolution:
          'Usar revisiones monotónicas de etcd/PostgreSQL (`WHERE version = $expected` o `WHERE fencing_token < $new_token`) en lugar de confiar en TTLs de Redis para correctitud.',
        sourceId: 'kleppmann-ddia',
      },
    ],
    officialDocParams: [
      {
        system: 'Envoy Proxy (Official Docs)',
        parameter: 'retry_budget.budget_percent & min_retry_concurrency',
        recommended: 'budget_percent: 10–20% · min_retry_concurrency: 3',
        whyItMatters:
          'Limita dinámicamente los reintentos como fracción de las peticiones activas, deteniendo Retry Storms automáticamente bajo incidentes.',
        sourceId: 'envoy-circuit-breaking',
      },
      {
        system: 'Envoy Proxy (Official Docs)',
        parameter: 'outlier_detection (consecutive_5xx + max_ejection_percent)',
        recommended: 'consecutive_5xx: 5 · max_ejection_percent: 50',
        whyItMatters:
          'Expulsa temporalmente instancias enfermas (grey failures) sin expulsar más del 50% de la flota para evitar colapso por sobrecarga en sobrevivientes.',
        sourceId: 'envoy-circuit-breaking',
      },
      {
        system: 'AWS Builders Library',
        parameter: 'Full Jitter + Deadline Propagation',
        recommended: 'random(0, min(cap, base * 2^attempt)) con deadline máximo total',
        whyItMatters:
          'Desincroniza oleadas de reintentos y aborta llamadas cuyo cliente superior ya expiró.',
        sourceId: 'aws-timeouts-retries',
      },
    ],
  },

  'event-driven-outbox': {
    extraSourceIds: ['kafka-design-docs', 'debezium-outbox-docs'],
    visualBlueprints: [
      {
        id: 'bp-ev-debezium-outbox',
        title: 'Pipeline End-to-End Sin Pérdida de Datos: Postgres Outbox → Debezium CDC → Kafka ISR → Inbox',
        caption: 'Configuración verificada de producción combinando Outbox Event Router SMT, durabilidad Kafka ISR e idempotencia en el consumidor.',
        layout: 'pipeline',
        nodes: [
          {
            id: 'pg-outbox',
            label: 'PostgreSQL ACID Tx',
            sublabel: 'orders + outbox_events',
            tone: 'cyan',
            detail:
              'La app guarda el pedido y el evento en la misma transacción. Incluso puede hacer DELETE inmediato de la fila outbox en la misma transacción porque el INSERT ya quedó escrito en el WAL lógico (pgoutput)!',
          },
          {
            id: 'debezium',
            label: 'Debezium Outbox SMT',
            sublabel: 'Lee WAL · Enruta por aggregate',
            tone: 'violet',
            detail:
              'El plugin oficial Outbox Event Router lee el WAL con latencia de milisegundos, asigna `aggregateid` como Kafka Partition Key (preservando orden causal por entidad) y publica el payload limpio.',
          },
          {
            id: 'kafka-isr',
            label: 'Kafka Broker (ISR)',
            sublabel: 'acks=all · min.insync=2 · RF=3',
            tone: 'amber',
            detail:
              'Con replication.factor=3, min.insync.replicas=2, acks=all y unclean.leader.election=false, ningún evento confirmado se pierde aunque muera el broker líder instantáneamente.',
          },
          {
            id: 'inbox',
            label: 'Consumidor Inbox + DLQ',
            sublabel: 'ON CONFLICT DO NOTHING',
            tone: 'emerald',
            detail:
              'Verifica `event_id` en `processed_events` dentro de la misma transacción local del consumidor. Si un payload falla repetidamente (Poison Pill), lo envía al Dead Letter Topic sin bloquear la partición.',
          },
        ],
        edges: [
          { from: 'pg-outbox', to: 'debezium', label: 'WAL Logical Stream', tone: 'violet' },
          { from: 'debezium', to: 'kafka-isr', label: 'key=aggregateId', tone: 'amber' },
          { from: 'kafka-isr', to: 'inbox', label: 'At-least-once + Commit', tone: 'emerald' },
        ],
        keyTakeaway:
          'Sin `acks=all + min.insync.replicas=2` en Kafka y sin Inbox idempotente en el consumidor, incluso un Transactional Outbox perfecto puede perder o duplicar efectos financieros.',
      },
    ],
    productionScenarios: [
      {
        id: 'sc-ev-kafka-dataloss',
        title: 'Escenario 1: Eventos "confirmados" desaparecen en Kafka durante un reinicio de broker',
        difficulty: 'Staff',
        trafficProfile: 'Clúster Kafka de 3 brokers · topic `payments` con defaults sin auditar',
        symptomOrGoal:
          'Durante un fallo de disco en Broker #1, 340 eventos de pago que el productor recibió como "ACK OK" desaparecen permanentemente del log.',
        stepByStepTrace: [
          '1. El productor usaba `acks=1` (confirma en cuanto el líder escribe en su page cache en RAM, antes de replicar a seguidores).',
          '2. El Broker #1 cayó antes de replicar esos 340 mensajes a Broker #2 y #3.',
          '3. Broker #2 fue promovido a líder sin esos 340 eventos (y si `unclean.leader.election.enable=true`, incluso un seguidor muy desfasado puede truncar el log!).',
          '4. Solución oficial Kafka Docs: `acks=all`, `enable.idempotence=true`, `replication.factor=3`, `min.insync.replicas=2`, `unclean.leader.election.enable=false`.',
        ],
        quantitativeBreakdown:
          'Con RF=3 y min.insync.replicas=2 toleras 1 broker caído con durabilidad garantizada; si caen 2 brokers simultáneamente, el productor recibe `NotEnoughReplicasException` en vez de mentir confirmando datos volátiles.',
        expertSolution:
          'Aplicar el cuarteto de durabilidad oficial de Apache Kafka (`acks=all`, `RF=3`, `min.insync.replicas=2`, `unclean.leader.election=false`) + `enable.idempotence=true`.',
        sourceId: 'kafka-design-docs',
      },
      {
        id: 'sc-ev-poison-pill',
        title: 'Escenario 2: Un solo mensaje JSON malformado detiene el procesamiento de 500.000 pedidos',
        difficulty: 'Senior',
        trafficProfile: 'Topic `orders` con 12 particiones · Consumer Group con auto-commit desactivado y reintento infinito',
        symptomOrGoal:
          'El consumer lag de la Partición #4 crece sin parar durante 3 horas mientras los otros 11 consumidores siguen normales.',
        stepByStepTrace: [
          '1. Un cambio retro-incompatible en un productor envió un campo `totalCents: null` en la Partición #4.',
          '2. El consumidor lanza `TypeError`, no hace commit del offset y vuelve a leer exactamente el mismo offset una y otra vez (infinite crash loop).',
          '3. Además, si el consumidor tarda más que `max.poll.interval.ms` (default 5 min) procesando un lote, Kafka lo expulsa del grupo causando rebalanceo constante ("rebalance storm").',
          '4. Solución: validar esquemas con Schema Registry (modo BACKWARD/FULL), acotar reintentos en errores no-transitorios y desviar Poison Pills a un Dead Letter Topic (`orders.dlq`) con headers de traza y error.',
        ],
        quantitativeBreakdown:
          '1 partición bloqueada en un topic de 12 particiones paraliza el 8.3% de TODOS los usuarios cuyos IDs hashean a esa partición.',
        expertSolution:
          'Separar errores transitorios (backoff + retry topic) de errores de deserialización/regla (envío inmediato a DLQ + alerta) y usar `CooperativeStickyAssignor` para minimizar pausas de rebalanceo.',
        sourceId: 'kafka-design-docs',
      },
    ],
    officialDocParams: [
      {
        system: 'Apache Kafka (Official Docs)',
        parameter: 'acks=all + min.insync.replicas=2 + RF=3',
        recommended: 'Obligatorio en topics financieros/críticos + unclean.leader.election.enable=false',
        whyItMatters:
          'Garantiza que ningún mensaje confirmado al productor se pierda ante el fallo inmediato del broker líder.',
        sourceId: 'kafka-design-docs',
      },
      {
        system: 'Apache Kafka (Official Docs)',
        parameter: 'enable.idempotence=true + partition.assignment.strategy',
        recommended: 'enable.idempotence=true · CooperativeStickyAssignor',
        whyItMatters:
          'Evita duplicados/reordenamiento por reintentos de red del productor y realiza rebalanceos incrementales sin "stop-the-world" en todo el Consumer Group.',
        sourceId: 'kafka-design-docs',
      },
      {
        system: 'Debezium (Official Docs)',
        parameter: 'transforms.outbox.type = io.debezium.transforms.outbox.EventRouter',
        recommended: 'Usar WAL lógico (pgoutput) + columna aggregateid como Kafka key',
        whyItMatters:
          'Captura eventos atómicos del WAL sin hacer SELECT polling contra la tabla outbox y mantiene orden estricto por agregado.',
        sourceId: 'debezium-outbox-docs',
      },
    ],
  },

  'ddd-hexagonal': {
    extraSourceIds: ['fowler-strangler-fig', 'postgres-isolation-docs'],
    visualBlueprints: [
      {
        id: 'bp-ddd-hex-flow',
        title: 'Flujo de Dependencias en Arquitectura Hexagonal Real + Bounded Contexts',
        caption: 'Observa cómo las flechas de dependencia (imports en código) apuntan SIEMPRE hacia el núcleo puro del dominio.',
        layout: 'pipeline',
        nodes: [
          {
            id: 'driving',
            label: 'Driving Adapters (Entrada)',
            sublabel: 'HTTP REST · gRPC · Kafka Consumer',
            tone: 'slate',
            detail:
              'Validan formato externo (Zod/DTOs), extraen auth/trace headers y convierten la petición en un Command tipado para invocar un Caso de Uso. Cero lógica de negocio aquí.',
          },
          {
            id: 'app',
            label: 'Application Layer (Use Cases)',
            sublabel: 'Orquesta Tx + Puertos',
            tone: 'cyan',
            detail:
              'Carga el Aggregate vía Repository Port, invoca métodos con intención de dominio (`order.confirm()`), persiste junto al Outbox dentro de la transacción y coordina puertos.',
          },
          {
            id: 'domain',
            label: 'Core Domain (0 Frameworks)',
            sublabel: 'Aggregate Roots · Value Objects · Ports',
            tone: 'emerald',
            detail:
              'Núcleo puro testeable en <20ms sin DB ni HTTP. Protege todas las invariantes (Money, OrderStatus, DomainRules) y define las INTERFACES (Puertos) que necesita del exterior.',
          },
          {
            id: 'driven',
            label: 'Driven Adapters + ACL (Salida)',
            sublabel: 'Postgres Repo · Stripe ACL · ERP ACL',
            tone: 'violet',
            detail:
              'Implementan los Puertos definidos por el dominio. Traducen entre tablas SQL/ORM o APIs externas caóticas (ERP legacy) y el Lenguaje Ubicuo limpio.',
          },
        ],
        edges: [
          { from: 'driving', to: 'app', label: 'Invoca Command', tone: 'cyan' },
          { from: 'app', to: 'domain', label: 'Ejecuta Invariantes', tone: 'emerald' },
          { from: 'driven', to: 'domain', label: 'Implementa Puertos (DIP)', dashed: true, tone: 'violet' },
        ],
        keyTakeaway:
          'Si el Core Domain importa siquiera 1 archivo de Prisma/TypeORM/Express/Stripe, no tienes Arquitectura Hexagonal: tienes un monolito acoplado disfrazado con carpetas.',
      },
    ],
    productionScenarios: [
      {
        id: 'sc-ddd-event-storming',
        title: 'Escenario 1: Descubrir fronteras reales con Event Storming antes de cortar servicios',
        difficulty: 'Staff',
        trafficProfile: 'Empresa fintech con 4 equipos discutiendo por una mega-tabla `users_accounts_kyc` de 110 columnas',
        symptomOrGoal:
          'Cada equipo bloquea a los otros 3 en migraciones SQL y el código tiene 18 `if (user.type === ...)` imposibles de mantener.',
        stepByStepTrace: [
          '1. Se realiza un taller de Event Storming con negocio + ingeniería mapeando Domain Events en pasado (`ApplicantRegistered`, `KycVerified`, `AccountOpened`, `TransferSettled`).',
          '2. Se detecta que la palabra "Cliente" cambia completamente de significado y ciclo de vida en 3 contextos: Onboarding/KYC, Core Ledger (cuentas/movimientos) y CRM/Marketing.',
          '3. Se clasifican subdominios: Core Ledger = Core Domain (DDD táctico rico + invariantes ACID estrictas); KYC = Supporting con ACL hacia proveedor externo; CRM = Generic (comprar SaaS).',
          '4. Se separan en 3 Bounded Contexts dentro de un Monolito Modular con esquemas SQL propios comunicados por Domain Events.',
        ],
        quantitativeBreakdown:
          'Reduce dependencias cruzadas de código de O(N²) entre 4 equipos a contratos explícitos de 4 eventos versionados, acelerando despliegues independientes sin crear aún 10 microservicios.',
        expertSolution:
          'Usar Event Storming + clasificación Core/Supporting/Generic para trazar Bounded Contexts por lenguaje e invariantes, nunca por tablas CRUD.',
        sourceId: 'evans-ddd',
      },
      {
        id: 'sc-ddd-optimistic-concurrency',
        title: 'Escenario 2: Proteger invariantes de un Aggregate Root bajo concurrencia real (Optimistic Locking)',
        difficulty: 'Senior',
        trafficProfile: 'Dos peticiones simultáneas intentan cancelar y confirmar el mismo `Order` Aggregate',
        symptomOrGoal:
          'El código del dominio valida correctamente las reglas en memoria, pero dos instancias leen la versión 3 simultáneamente y la segunda pisa los cambios de la primera (Lost Update).',
        stepByStepTrace: [
          '1. Instancia A carga `Order(id=42, version=3, status=PENDING)` y llama `order.confirmPayment()` (version → 4).',
          '2. Instancia B carga simultáneamente `Order(id=42, version=3, status=PENDING)` y llama `order.cancel()` (version → 4).',
          '3. El Repository Adapter ejecuta `UPDATE orders SET status=$1, version=version+1 WHERE id=$2 AND version=$3` (WHERE version = 3).',
          '4. A logra `rowCount = 1`; B obtiene `rowCount = 0` → lanza `ConcurrencyConflictError` (HTTP 409) impidiendo cancelar una orden recién pagada!',
        ],
        quantitativeBreakdown:
          '1 columna entera `version` en el Aggregate Root elimina Lost Updates sin retener bloqueos pesimistas largos entre llamadas.',
        expertSolution:
          'Incorporar versión optimista (`version`) en todo Aggregate Root validada en la cláusula `WHERE` del Driven Repository Adapter.',
        sourceId: 'postgres-isolation-docs',
      },
    ],
    officialDocParams: [
      {
        system: 'DDD Reference (Eric Evans)',
        parameter: 'Aggregate Boundary + Optimistic Version',
        recommended: '1 Transacción ACID = 1 Aggregate · Referencias cruzadas solo por ID tipado',
        whyItMatters:
          'Evita grafos gigantes, deadlocks de base de datos y permite extraer un Bounded Context a microservicio sin reescribir transacciones.',
        sourceId: 'evans-ddd',
      },
      {
        system: 'Hexagonal Architecture (Cockburn)',
        parameter: 'Dependency Inversion Principle (Ports in Domain)',
        recommended: 'Cero dependencias de frameworks/ORMs en `domain/` verificadas en CI',
        whyItMatters:
          'Permite testear el 100% de las reglas de negocio en memoria en milisegundos y reemplazar infraestructura sin tocar el negocio.',
        sourceId: 'cockburn-hexagonal',
      },
    ],
  },

  'macro-arch-cqrs': {
    extraSourceIds: ['otel-context-docs', 'fowler-strangler-fig'],
    visualBlueprints: [
      {
        id: 'bp-macro-decision-tree',
        title: 'Árbol de Decisión de Macro-Arquitectura: Monolito Modular → Extracción Selectiva → CQRS',
        caption: 'Cómo evolucionar arquitectura basándote en evidencia (equipo, latencia, aislamiento) en lugar de modas.',
        layout: 'layered',
        nodes: [
          {
            id: 'stage1',
            label: 'Etapa 1 (Default): Monolito Modular + Bounded Contexts + Fitness Functions',
            sublabel: 'Equipos de 3–25 devs · 1 despliegue · Esquemas Postgres separados',
            tone: 'emerald',
            detail:
              'Empiezas con fronteras lógicas estrictas (dependency-cruiser / ArchUnit en CI), comunicación in-process en nanosegundos y cero impuesto operativo de red distribuida.',
          },
          {
            id: 'stage2',
            label: 'Etapa 2 (Asimetría Lectura/Escritura): CQRS Quirúrgico en 1 Bounded Context',
            sublabel: 'Solo donde lecturas >> escrituras (50:1+) o búsquedas complejas',
            tone: 'cyan',
            detail:
              'Mantienes escritura transaccional ACID en PostgreSQL y proyectas vía Outbox/CDC hacia vistas materializadas o Elasticsearch solo para el módulo que lo necesita.',
          },
          {
            id: 'stage3',
            label: 'Etapa 3 (Escala Organizacional o Aislamiento): Extracción a Microservicio Autónomo',
            sublabel: 'Cuando >30 devs chocan en deploys o un módulo requiere PCI/GPU/Rust propio',
            tone: 'violet',
            detail:
              'Como el módulo ya tiene esquema separado y API pública clara, extraerlo a su propio despliegue + DB propia + eventos resulta predecible y sin trauma.',
          },
        ],
        edges: [
          { from: 'stage1', to: 'stage2', label: 'Evidencia de cuello de botella de lectura', tone: 'cyan' },
          { from: 'stage2', to: 'stage3', label: 'Evidencia de fricción organizacional o aislamiento', tone: 'violet' },
        ],
        keyTakeaway:
          'La madurez arquitectónica no consiste en empezar con 15 microservicios, sino en construir fronteras internas tan limpias que te den la OPCIÓN de extraer servicios solo cuando los números lo justifiquen.',
      },
    ],
    productionScenarios: [
      {
        id: 'sc-macro-adr-governance',
        title: 'Escenario 1: Gobernar a 4 agentes IA + 8 ingenieros sin degradación arquitectónica',
        difficulty: 'Principal',
        trafficProfile: 'Monorepo TypeScript con 5 Bounded Contexts donde agentes IA abren 30 PRs/semana',
        symptomOrGoal:
          'Tras 2 meses usando agentes de código, los agentes importan repositorios internos de otros módulos, duplican clientes HTTP sin timeout y meten lógica de negocio en controladores.',
        stepByStepTrace: [
          '1. Se institucionalizan ADRs cortos (Architecture Decision Records) en `docs/adr/` que los agentes leen como contexto obligatorio.',
          '2. Se añaden Fitness Functions automáticas en CI (`dependency-cruiser` + reglas ESLint custom) que fallan el build si `domain/` importa ORM/HTTP o si un módulo importa internals de otro.',
          '3. Se agrega un gate de revisión usando el checklist S.C.A.L.E.-D y una librería interna única `httpClient` con timeouts, Full Jitter y OpenTelemetry preconfigurados.',
          '4. Resultado: la velocidad de los agentes se mantiene alta, pero las regresiones arquitectónicas caen a cero porque el CI hace cumplir las fronteras.',
        ],
        quantitativeBreakdown:
          'Reglas en prompts decaen conforme crece el contexto; las Fitness Functions en CI tienen cumplimiento determinista del 100% en cada commit.',
        expertSolution:
          'Combinar "Paved Roads" (clientes resilientes compartidos) + ADRs concisos + Fitness Functions ejecutables en CI + revisión humana enfocada en S.C.A.L.E.-D.',
        sourceId: 'fowler-monolith-first',
      },
      {
        id: 'sc-macro-cqrs-projection',
        title: 'Escenario 2: CQRS bien aplicado para un Dashboard Analítico sin tumbar el Checkout',
        difficulty: 'Staff',
        trafficProfile: '3.000 writes/s en Checkout + 250 queries/s de reportes con 6 JOINs y agregaciones sobre 80M filas',
        symptomOrGoal:
          'Los reportes pesados de vendedores saturan CPU e I/O de PostgreSQL bloqueando el Checkout principal.',
        stepByStepTrace: [
          '1. El Write Model (Checkout) permanece normalizado, rápido y ACID en PostgreSQL.',
          '2. Cada orden confirmada escribe en `outbox_events` → Debezium publica a Kafka → un Proyector CQRS actualiza tablas desnormalizadas pre-agregadas (ClickHouse o Read Postgres dedicado).',
          '3. La UI del dashboard indica explícitamente "Actualizado hace <2s" manejando con transparencia la consistencia eventual.',
          '4. El Checkout recupera latencia p99 de 18ms estable mientras los dashboards responden en <40ms.',
        ],
        quantitativeBreakdown:
          'Desacopla por completo los IOPS analíticos del hot path transaccional reduciendo la carga CPU del primario OLTP en >65%.',
        expertSolution:
          'Aplicar CQRS selectivamente (sin necesidad de Event Sourcing total!) usando Outbox/CDC hacia un Read Store especializado.',
        sourceId: 'fowler-cqrs',
      },
    ],
    officialDocParams: [
      {
        system: 'Google SRE (Official Book)',
        parameter: 'Error Budget Policy (1 - SLO)',
        recommended: 'SLO 99.9% = 43.2 min/mes · 99.95% = 21.6 min/mes',
        whyItMatters:
          'Fija un criterio objetivo para decidir cuándo frenar features y priorizar deuda de confiabilidad o migraciones.',
        sourceId: 'google-sre-book',
      },
      {
        system: 'Martin Fowler (CQRS / MonolithFirst)',
        parameter: 'Scoped CQRS & Modular Boundaries',
        recommended: 'Aplicar CQRS únicamente en Bounded Contexts con alta asimetría comprobada',
        whyItMatters:
          'Evita pagar el impuesto permanente de consistencia eventual y sincronización de proyecciones donde un índice SQL estándar basta.',
        sourceId: 'fowler-cqrs',
      },
    ],
  },
};
