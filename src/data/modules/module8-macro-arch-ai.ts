import { CourseModule } from '../../types/course';

export const module8MacroArchAi: CourseModule = {
  id: 'macro-arch-cqrs',
  number: 8,
  slug: 'macro-arch-cqrs',
  title: 'Macro-Arquitectura, Monolito Modular vs Microservicios, CQRS & Criterio frente a Agentes IA',
  subtitle: 'Ley de Conway, Monolito Distribuido, CQRS/Event Sourcing con rigor, SLOs y el Framework S.C.A.L.E.-D para auditar arquitecturas generadas por IA.',
  pillar: 'ai-judgment',
  level: 'Arquitectura & DDD',
  estimatedMinutes: 70,
  labId: 'macro-arch-cqrs',
  accentHex: '#a855f7',
  bloomObjectives: [
    'Decidir con rigor técnico y organizacional (Ley de Conway + MonolithFirst) cuándo construir un Monolito Modular frente a Microservicios, evitando el Monolito Distribuido.',
    'Evaluar con precisión cuándo CQRS y Event Sourcing resuelven un problema real y cuándo introducen complejidad operativa injustificada.',
    'Instrumentar arquitectura con Observabilidad (Logs, Métricas RED/USE, Distributed Tracing) y Error Budgets (Google SRE).',
    'Aplicar el framework sistemático S.C.A.L.E.-D + ADRs + Fitness Functions para auditar, corregir y gobernar arquitecturas diseñadas por agentes de IA.',
  ],
  hookQuestion:
    'Un equipo de 6 ingenieros crea 14 microservicios con Kafka y Event Sourcing el Día 1... pero todos comparten la misma base de datos y cada cambio exige desplegar 5 repositorios coordinados. ¿Qué construyeron realmente?',
  mentalModel: [
    'La arquitectura de software es la ciencia de los trade-offs irreversibles (o costosos de revertir). Ningún patrón es "bueno" en el vacío: Microservicios, Kafka, CQRS y Event Sourcing son multiplicadores de complejidad operativa que solo se pagan cuando resuelven un cuello de botella organizacional o técnico demostrado.',
    'La Ley de Conway (1968) demuestra que dividir un sistema en 15 microservicios cuando tienes un solo equipo de 5 personas NO produce autonomía: produce un Monolito Distribuido — pagas toda la latencia de red, fallos parciales y complejidad de despliegue de sistemas distribuidos, sin ninguna de sus ventajas.',
    'Para desarrollar criterio superior al de los agentes IA, recuerda sus 5 sesgos estructurales: (1) sobre-ingeniería por moda ("Resume-Driven Architecture"), (2) ceguera de camino feliz (happy-path bias), (3) dual-write silencioso, (4) DDD superficial de carpetas, y (5) ignorar tamaño del equipo, presupuestos y observabilidad.',
  ],
  vocabulary: [
    {
      term: 'Monolito Modular',
      definition:
        'Una única unidad de despliegue organizada internamente en Bounded Contexts estrictamente aislados (módulos con APIs públicas claras, esquemas de datos separados y fitness functions que bloquean imports cruzados).',
      pitfall:
        'Confundir "Monolito" con "Big Ball of Mud": un Monolito Modular bien disciplinado ofrece llamadas en nanosegundos, transacciones simples y permite extraer un microservicio más adelante si realmente hace falta.',
    },
    {
      term: 'Monolito Distribuido (Peor Anti-patrón)',
      definition:
        'Múltiples servicios desplegados por separado que están fuertemente acoplados (comparten tablas de DB, cadenas síncronas largas A→B→C→D o despliegues coordinados obligatorios).',
      pitfall:
        'Combina el acoplamiento del peor monolito con los fallos de red, latencia compuesta y pesadilla de depuración de los sistemas distribuidos.',
    },
    {
      term: 'CQRS (Command Query Responsibility Segregation)',
      definition:
        'Separación arquitectónica entre el modelo de escritura (Comandos: valida invariantes y muta estado) y el modelo de lectura (Queries: vistas/proyecciones optimizadas para lectura).',
      pitfall:
        'Aplicar CQRS + Event Sourcing globalmente a toda la app multiplica el boilerplate y añade eventual consistency donde un simple SELECT SQL con índice era instantáneo y fuertemente consistente.',
    },
    {
      term: 'ADR & Fitness Functions',
      definition:
        'Architecture Decision Records (documentan contexto, opciones descartadas y consecuencias) y pruebas automatizadas (ArchUnit, dependency-cruiser) que impiden que humanos o agentes IA violen fronteras arquitectónicas en CI.',
      pitfall:
        'Sin Fitness Functions automatizadas, los agentes IA erosionarán tus límites de Bounded Contexts en cuestión de semanas importando archivos internos de otros módulos.',
    },
  ],
  formulas: [
    {
      id: 'compound-availability',
      name: 'Disponibilidad Compuesta en Cadenas Síncronas de Microservicios',
      latex: 'A_{\\text{total}} = \\prod_{i=1}^{k} A_i = A^{k}',
      meaning:
        'Si una petición de usuario depende SÍNCRONAMENTE de k microservicios en cadena (A → B → C → D), las disponibilidades se multiplican (y las latencias p99 se suman!).',
      variables: [
        { symbol: 'A_i', description: 'Disponibilidad individual de cada servicio en la ruta crítica (ej. 99.9% = 0.999).' },
        { symbol: 'k', description: 'Número de saltos síncronos obligatorios para responder al usuario.' },
      ],
      insight:
        'Si cada microservicio tiene un excelente SLO de 99.9% (43 min de caída/mes), una cadena síncrona de 10 servicios cae a 0.999¹⁰ = 99.0% (¡más de 7 horas de caída al mes — 10× peor!).',
    },
    {
      id: 'error-budget-sre',
      name: 'Error Budget (Presupuesto de Error — Google SRE)',
      latex: '\\text{Error Budget} = 1 - \\text{SLO}',
      meaning:
        'Define cuantitativamente cuánto fallo o latencia fuera de objetivo puede tolerarse en una ventana (ej. 30 días) antes de frenar features para invertir en confiabilidad.',
      variables: [
        { symbol: 'SLO', description: 'Service Level Objective (ej. 99.95% de peticiones < 250ms sin errores 5xx).' },
        { symbol: 'SLI', description: 'Service Level Indicator: la métrica real medida en producción.' },
      ],
      insight:
        'Pasar de 99.9% a 99.99% (un "nueve" adicional) suele costar 5–10× más en complejidad arquitectónica (multi-región activo-activo, consenso, replicación compleja). Siempre pregunta al negocio qué SLO justifica el costo.',
    },
  ],
  poeChallenges: [
    {
      id: 'poe-macro-1',
      title: 'Explosión de Latencia y Fallo Compuesto en un Monolito Distribuido',
      setup:
        'En el laboratorio 3D de Macro-Arquitectura, fija tasa de fallo de red/nodo en 2% y compara "Monolito Modular" frente a "Monolito Distribuido (cadena síncrona + DB compartida)".',
      predictQuestion:
        'Al pasar de un Monolito Modular (llamadas in-process) a una cadena síncrona de 5 servicios con base de datos compartida, ¿qué le sucede al p99 y al Blast Radius cuando cae 1 servicio intermedio?',
      options: [
        'La latencia p99 baja porque cada servicio hace menos trabajo.',
        'La latencia p99 se multiplica por serialización + red en cada salto y el fallo de 1 solo servicio o de la DB compartida tumba el 100% del flujo (peor disponibilidad compuesta A^k).',
        'Compartir una sola base de datos entre microservicios elimina los problemas de red.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Alterna las 3 topologías 3D (Monolito Modular, Microservicios Bien Aislados, Monolito Distribuido) y pulsa "Inyectar Degradación en Servicio Intermedio" para comparar las ondas de fallo y latencia p99.',
      explanation:
        'Como advierte Martin Fowler (MonolithFirst), los microservicios solo aportan resiliencia si son autónomos (sin DB compartida, comunicación desacoplada y circuit breakers/fallbacks). De lo contrario obtienes un Monolito Distribuido.',
    },
    {
      id: 'poe-macro-2',
      title: 'CQRS: Escalado Asimétrico y Ventana de Consistencia Eventual',
      setup:
        'Cambia la vista 3D al modo "CQRS + Event Sourcing" y sube el deslizador de "Lag de Proyección (ms)" mientras envías Comandos de escritura y Queries de lectura.',
      predictQuestion:
        '¿Por qué el modelo de lectura (Read Store / Elasticsearch / Vista materializada) no refleja instantáneamente un Comando recién confirmado en el Write Store?',
      options: [
        'Porque el Event Store borra los comandos tras procesarlos.',
        'Porque las proyecciones de lectura se actualizan asíncronamente consumiendo el stream de eventos, introduciendo una ventana de Eventual Consistency que la UI/API debe manejar explícitamente.',
        'Porque CQRS impide usar bases de datos relacionales en el lado Write.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Envía varios comandos en la vista CQRS 3D observando los eventos violetas propagarse del Write Store hacia las múltiples proyecciones Read (SQL optimizado + Search Index) con retraso visible.',
      explanation:
        'CQRS brilla cuando el patrón de escritura (transaccional/invariantes) difiere radicalmente del de lectura (búsquedas complejas, dashboards, alto ratio 100:1), pero exige aceptar y diseñar para eventual consistency en el lado de lectura.',
    },
  ],
  deepDiveSections: [
    {
      title: '1. Monolito Modular vs Microservicios: la matriz decisoria real',
      paragraphs: [
        'Melvin Conway demostró en 1968 que las arquitecturas replican los canales de comunicación de las organizaciones. Cuando tienes 1–3 equipos (5–20 ingenieros), un Monolito Modular con Bounded Contexts estrictos (verificados con Fitness Functions en CI y esquemas lógicos separados en PostgreSQL) maximiza la velocidad de iteración, simplifica transacciones y elimina el impuesto operativo de redes distribuidas.',
        'Los microservicios se justifican cuando enfrentas al menos una de estas fuerzas reales: (1) Escala organizacional (decenas de ingenieros chocando en el mismo ciclo de despliegue), (2) Escala computacional radicalmente asimétrica (p. ej. un motor de procesamiento de video/GPU separado de la API CRUD), (3) Requisitos regulatorios o de aislamiento de fallos estrictos (PCI-DSS para pagos), o (4) Heterogeneidad tecnológica genuina (un servicio en Rust/C++ para baja latencia junto a servicios en TypeScript/Go).',
      ],
    },
    {
      title: '2. El Framework S.C.A.L.E.-D para Auditar Propuestas de Agentes IA',
      paragraphs: [
        'Los agentes de código son increíblemente rápidos escribiendo implementación, pero carecen de responsabilidad operativa en producción (nunca los despierta PagerDuty a las 3 AM). Usa este checklist sistemático de 6 dimensiones en cada arquitectura o PR importante generado por IA:',
      ],
      bulletPoints: [
        'S — Simplicity & Team Fit (Ley de Conway): ¿Esta arquitectura se justifica para el tamaño de nuestro equipo y nuestro volumen real (RPS/datos), o es sobre-ingeniería (microservicios/Kafka/ES sin necesidad)?',
        'C — Consistency & Data Ownership: ¿Hay Dual-Writes (DB + Broker)? ¿Qué ocurre con Read-Your-Writes en réplicas? ¿Hay dos servicios escribiendo la misma tabla? ¿Qué clave de sharding/índice usa?',
        'A — Availability, Limits & Failure Modes: ¿Dónde están los Timeouts, Rate Limiters atómicos, Idempotency-Keys, Full Jitter, Circuit Breakers y DLQs? ¿Qué pasa si Redis o la dependencia externa tardan 10 segundos o caen?',
        'L — Load, Latency & Bottlenecks (USL + Ley de Little): ¿Multiplicar pods agota el pool de conexiones de PostgreSQL? ¿Hay queries N+1, OFFSET profundos, Cache Stampedes o bloqueos globales (κ alto)?',
        'E — Encapsulation & Boundaries (DDD + Hexagonal): ¿Están las invariantes protegidas en el dominio o es un Anemic Domain Model? ¿Se filtran ORMs/SDKs dentro del núcleo? ¿Hay Fitness Functions que impidan imports cruzados?',
        'D — Diagnostics & Observability (Google SRE): ¿Tiene logs estructurados con correlation/trace IDs (OpenTelemetry), métricas RED (Rate, Errors, Duration) y un ADR explicando los trade-offs aceptados?',
      ],
    },
  ],
  tradeoffMatrix: {
    title: 'Estilos de Macro-Arquitectura: Comparativa Honesta',
    rows: [
      {
        option: 'Monolito Modular',
        mechanism: '1 binario/despliegue con Bounded Contexts aislados por módulos, interfaces y esquemas.',
        strengths: 'Latencia in-process (ns), debugging/refactoring sencillo, transacciones ACID fáciles, bajo costo operativo.',
        weaknesses: 'Requiere disciplina estricta (Fitness Functions) para no degradarse en Big Ball of Mud; despliegue compartido.',
        whenToUse: 'Opción por defecto (MonolithFirst) para startups y equipos pequeños/medianos (<25–40 devs).',
      },
      {
        option: 'Microservicios Autónomos',
        mechanism: 'Servicios independientes por Bounded Context con DB propia, contratos versionados y comunicación asíncrona/resiliente.',
        strengths: 'Autonomía de despliegue entre muchos equipos, escalado y stack independientes, aislamiento fuerte.',
        weaknesses: 'Alto costo en observabilidad distribuida, latencia de red, consistencia eventual (Outbox/Sagas) y DevOps.',
        whenToUse: 'Organizaciones grandes multi-equipo o componentes con perfiles extremos de escala/aislamiento.',
      },
      {
        option: 'CQRS + Event Sourcing',
        mechanism: 'Estado persistido como log inmutable de eventos + proyecciones de lectura separadas.',
        strengths: 'Auditoría perfecta, reconstrucción histórica (time-travel), escalado asimétrico lectura/escritura.',
        weaknesses: 'Versionado complejo de esquemas de eventos, cumplimiento GDPR (borrado), eventual consistency en UI, snapshots.',
        whenToUse: 'Dominios específicos con requerimiento legal/financiero de auditoría inmutable (ledgers, trading) — nunca global por defecto.',
      },
    ],
  },
  codeExamples: [
    {
      title: 'Fitness Function Automatizada (dependency-cruiser) + Plantilla ADR para Gobernar Agentes IA',
      language: 'javascript',
      caption: 'En lugar de confiar en prompts ("respeta Hexagonal"), impón fronteras verificables en CI que bloquean PRs de humanos o agentes IA.',
      code: `// .dependency-cruiser.cjs — Fitness Function ejecutable en CI
module.exports = {
  forbidden: [
    {
      name: 'domain-must-be-pure',
      severity: 'error',
      comment: 'Core Domain no puede importar infraestructura, frameworks ni ORMs.',
      from: { path: '^src/modules/[^/]+/domain' },
      to: { path: '(infrastructure|presentation|typeorm|prisma|express|stripe)' },
    },
    {
      name: 'no-cross-context-internal-imports',
      severity: 'error',
      comment: 'Los Bounded Contexts solo se comunican vía public-api.ts o Domain Events.',
      from: { path: '^src/modules/([^/]+)/' },
      to: {
        path: '^src/modules/(?!$1/)[^/]+/(?!public-api\\.ts$)',
      },
    },
  ],
};

/* ADR-004: Iniciar con Monolito Modular antes que Microservicios
 * Contexto: Equipo de 6 ingenieros, 120 RPS proyectados año 1, dominio aún en descubrimiento.
 * Decisión: Monolito Modular con 3 Bounded Contexts (Bookings, Billing, Catalog) y esquemas Postgres separados.
 * Consecuencias: Despliegue único rápido; extraemos Billing a servicio propio solo si supera 15 devs o PCI-DSS.
 */`,
    },
  ],
  realWorldCases: [
    {
      company: 'Martin Fowler & Industria (MonolithFirst / Consolidaciones)',
      title: 'El Costo Real de los Microservicios Prematuros',
      context: 'Múltiples casos documentados en la industria — desde la observación empírica de Martin Fowler (MonolithFirst) hasta reportes técnicos como el de Amazon Prime Video Audio/Video Monitoring (2023) donde consolidaron un pipeline distribuido serverless/microservicios en un servicio monolítico único.',
      problem: 'El paso excesivo de estado intermedio a través de red/almacenamiento entre componentes hiper-fragmentados disparó la latencia y los costos de infraestructura.',
      architectureSolution:
        'Mantuvieron la separación lógica interna en módulos claros, pero co-localizaron la ejecución dentro de un solo proceso eliminando la serialización/red innecesaria en el hot path.',
      verifiedImpact:
        'Confirmó la regla de ingeniería moderna: las fronteras lógicas (Bounded Contexts) son obligatorias desde el día 1, pero las fronteras físicas de red (microservicios) solo se introducen cuando el cuello de botella real las justifica.',
      sourceId: 'fowler-monolith-first',
    },
    {
      company: 'Google SRE',
      title: 'Gobierno Arquitectónico con SLIs, SLOs y Error Budgets',
      context: 'Equipos de producto quieren lanzar rápido; equipos de infraestructura quieren estabilidad perfecta.',
      problem: 'Sin objetivos cuantitativos de confiabilidad, los equipos discuten decisiones arquitectónicas por intuición o sobre-ingenierizan para un 100% inalcanzable.',
      architectureSolution:
        'Establecer SLOs medibles desde la experiencia del usuario (latencia y tasa de éxito) y Error Budgets compartidos que guían cuándo priorizar confiabilidad sobre nuevas features.',
      verifiedImpact:
        'Base de la ingeniería de confiabilidad moderna y criterio objetivo para evaluar propuestas técnicas.',
      sourceId: 'google-sre-book',
    },
  ],
  agentAudit: {
    id: 'audit-macro-arch-capstone',
    title: 'Auditoría Capstone: Propuesta Arquitectónica Completa de un Agente IA para SaaS B2B',
    context:
      'Una startup de 6 ingenieros construye un SaaS B2B de reservas médicas (proyección año 1: 80 req/s promedio, 400 req/s pico). Le pidieron a un agente IA diseñar la arquitectura inicial y propuso esto:',
    agentPrompt: 'Diseña una arquitectura escalable, moderna y enterprise-ready para nuestro SaaS de reservas.',
    proposalLanguage: 'yaml',
    agentProposalCode: `# Propuesta arquitectónica generada por Agente IA:
architecture: "Enterprise Microservices + Global Event Sourcing"
team_size: 6 engineers
services_day_1: 14 microservices (auth, users, patients, doctors, clinics, slots,
  bookings, notifications, billing, invoices, reviews, analytics, search, audit)
messaging: "Kafka 6-broker cluster + Debezium + Event Sourcing en los 14 servicios"
database: "1 única instancia PostgreSQL compartida por los 14 servicios para facilitar JOINs"
api_layer: "GraphQL Federation sobre llamadas HTTP síncronas encadenadas (6 saltos por reserva)"
resilience: "Kubernetes multi-región activo-activo desde el MVP (sin ADRs ni SLOs definidos)"`,
    flaws: [
      {
        id: 'ma-flaw-conway-overeng',
        label: 'Violación severa de Ley de Conway y MonolithFirst: 14 microservicios + multi-región activo-activo para 6 ingenieros y 80 RPS es sobre-ingeniería letal',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Con 6 ingenieros (>2 microservicios por persona!) el equipo pasará el 80% del tiempo operando Kubernetes, Kafka y despliegues en lugar de descubrir el dominio. Un Monolito Modular en 1 región con réplica/backups maneja 400 RPS sobradamente.',
      },
      {
        id: 'ma-flaw-distributed-monolith',
        label: 'Monolito Distribuido de manual: 14 microservicios compartiendo 1 sola base de datos para hacer JOINs + 6 saltos síncronos encadenados (disponibilidad A^6)',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Compartir base de datos acopla todos los esquemas y convierte a la DB en punto único de fallo; encadenar 6 saltos síncronos dispara el p99 y degrada la disponibilidad compuesta drásticamente.',
      },
      {
        id: 'ma-flaw-global-es',
        label: 'Event Sourcing global en los 14 servicios sin justificación: añade enorme complejidad en versionado, proyecciones y borrado GDPR (datos médicos)',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Event Sourcing tiene sentido quirúrgico en un ledger o trazabilidad clínica estricta si se diseña con crypto-shredding para privacidad/GDPR, jamás aplicado ciegamente a servicios CRUD como clinics, reviews o users.',
      },
      {
        id: 'ma-flaw-no-slo-adr',
        label: 'Sin SLOs, Error Budgets, Fitness Functions ni ADRs que justifiquen las decisiones frente a requisitos reales del negocio',
        severity: 'medium',
        isRealFlaw: true,
        explanation:
          'Una arquitectura profesional nace de atributos de calidad medibles (SLOs, latencia, cumplimiento médico, presupuesto del equipo), nunca de una lista de buzzwords.',
      },
      {
        id: 'ma-distractor-postgres',
        label: 'PostgreSQL no puede soportar 400 req/s pico y debe reemplazarse obligatoriamente por Cassandra desde el día 1',
        severity: 'high',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor): Un PostgreSQL bien indexado en hardware modesto maneja miles a decenas de miles de req/s sin sudar y ofrece transacciones ACID ideales para evitar doble reserva de turnos médicos!',
      },
    ],
    referenceArchitecture:
      'Construir un Monolito Modular con 4 Bounded Contexts bien aislados (Scheduling/Bookings [Core], Billing, ClinicalDirectory, Notifications) respaldados por PostgreSQL con esquemas separados por módulo + Fitness Functions (`dependency-cruiser`), Transactional Outbox para notificaciones asíncronas, Rate Limiting en el borde, Redis caché con jitter y OpenTelemetry + SLOs explícitos.',
    referenceCode: `# Arquitectura Recomendada (Monolito Modular Evolutivo — ADR-001)
deployment_unit: 1 Monolito Modular (2-4 réplicas stateless tras L7 LB + Rate Limiter)
bounded_contexts:
  - scheduling_core  # Core Domain: DDD rico (Slot, Booking Aggregate) + UNIQUE constraint anti doble-reserva
  - billing          # Integración Stripe detrás de Anti-Corruption Layer + Idempotency-Key
  - directory        # Supporting: doctores, clínicas (caché Redis con TTL jitter)
  - notifications    # Worker asíncrono alimentado por Transactional Outbox
governance:
  - Fitness functions en CI (prohibido cruzar fronteras internas de módulo)
  - SLO inicial: 99.9% disponibilidad, p95 < 200ms en POST /bookings
  - Regla de evolución: extraer un módulo a microservicio SOLO cuando escale equipo o aislamiento regulatorio.`,
    staffTakeaway:
      'Tu mayor superpoder frente a los agentes IA no es escribir código más rápido que ellos: es tener el criterio arquitectónico para simplificar lo sobre-ingenierizado y blindar los puntos invisibles de fallo en producción.',
  },
  quiz: [
    {
      id: 'q-ma-1',
      bloomLevel: 'Aplicar',
      prompt:
        'Un flujo de checkout llama síncronamente a 5 microservicios en serie (A → B → C → D → E), cada uno con una disponibilidad excelente de 99.9%. Si ninguno tiene fallback, ¿cuál es la disponibilidad compuesta aproximada del checkout?',
      options: [
        '99.9% (el mínimo del eslabón más débil).',
        '~99.5% (0.999⁵ ≈ 0.99501), multiplicando por 5× el tiempo total de indisponibilidad mensual.',
        '99.999% porque son 5 servidores independientes.',
        '95.0%.',
      ],
      correctIndex: 1,
      explanation:
        'En dependencia en serie, A_total = 0.999⁵ ≈ 0.99501 (99.5%). El downtime esperado sube de ~43 minutos/mes a ~3.6 horas/mes. Por eso hay que minimizar cadenas síncronas profundas y diseñar fallbacks o desacoplamiento asíncrono.',
      sourceId: 'google-sre-book',
    },
    {
      id: 'q-ma-2',
      bloomLevel: 'Evaluar',
      prompt:
        '¿Por qué Martin Fowler aconseja "MonolithFirst" y qué condición es INDISPENSABLE para que un monolito sea fácil de dividir en el futuro?',
      options: [
        'Porque los microservicios nunca funcionan en producción.',
        'Porque al inicio aún no conoces bien las fronteras reales del dominio; refactorizar dentro de un Monolito Modular (con Bounded Contexts estrictos y esquemas separados) es mucho más barato que mover fronteras a través de llamadas de red.',
        'Porque las bases de datos relacionales no funcionan con microservicios.',
        'Porque solo las empresas con más de 10.000 ingenieros usan microservicios.',
      ],
      correctIndex: 1,
      explanation:
        'Si cortas microservicios antes de entender el dominio, un límite equivocado provoca chattiness de red y refactorizaciones multi-repo costosísimas. Un Monolito Modular te permite ajustar Bounded Contexts a costo bajo.',
      sourceId: 'fowler-monolith-first',
    },
    {
      id: 'q-ma-3',
      bloomLevel: 'Analizar',
      prompt:
        '¿Cuándo es un ERROR aplicar CQRS + Event Sourcing en un sistema?',
      options: [
        'En un libro contable financiero con requisitos legales estrictos de auditoría histórica.',
        'Aplicarlo globalmente por defecto a todos los módulos CRUD simples de una aplicación, añadiendo eventual consistency, migraciones complejas de eventos y mayor carga cognitiva sin un problema real de asimetría o auditoría.',
        'En un Bounded Context con 500:1 lecturas/escrituras y búsquedas complejas en Elasticsearch.',
        'Cuando necesitas reconstruir proyecciones históricas ante nuevas reglas analíticas.',
      ],
      correctIndex: 1,
      explanation:
        'El propio Martin Fowler advierte explícitamente en su artículo de CQRS que debe aplicarse únicamente a Bounded Contexts específicos donde el beneficio supere su sustancial costo en complejidad.',
      sourceId: 'fowler-cqrs',
    },
  ],
  flashcards: [
    {
      id: 'fc-ma-1',
      moduleId: 'macro-arch-cqrs',
      front: '¿Qué define a un "Monolito Distribuido" y por qué es peor que un monolito tradicional?',
      back: 'Microservicios desplegados por separado pero fuertemente acoplados (DB compartida, cadenas síncronas largas o despliegues acoplados). Sufre toda la latencia y fallos parciales de la red sin ofrecer autonomía.',
      whyItMatters: 'Es el resultado más común de adoptar microservicios prematuramente sin delimitar Bounded Contexts.',
      tags: ['macro-arquitectura', 'microservicios', 'anti-patron'],
    },
    {
      id: 'fc-ma-2',
      moduleId: 'macro-arch-cqrs',
      front: 'Resume el checklist S.C.A.L.E.-D para auditar arquitecturas generadas por agentes IA.',
      back: 'Simplicity/Team Fit (Conway), Consistency/Data Ownership (sin dual-write), Availability/Resilience (timeouts/jitter/idempotencia), Load/Bottlenecks (USL/pools), Encapsulation (DDD/Hexagonal), Diagnostics (OTel/SLOs/ADRs).',
      whyItMatters: 'Convierte la revisión de propuestas de IA en un proceso sistemático y repetible de nivel Staff.',
      tags: ['auditoria-ia', 'framework', 'criterio'],
    },
    {
      id: 'fc-ma-3',
      moduleId: 'macro-arch-cqrs',
      front: '¿Qué papel juegan las Fitness Functions (ej. dependency-cruiser / ArchUnit) al trabajar con agentes IA?',
      back: 'Convierten las reglas arquitectónicas (dominio puro sin ORM, prohibido cruzar fronteras internas de Bounded Contexts) en pruebas automáticas que fallan en CI si un agente o humano las rompe.',
      whyItMatters: 'Los prompts se olvidan; las Fitness Functions en CI protegen la arquitectura permanentemente.',
      tags: ['fitness-functions', 'ddd', 'ci'],
    },
  ],
  sourceIds: ['fowler-monolith-first', 'fowler-cqrs', 'fowler-event-sourcing', 'conway-1968', 'google-sre-book'],
};
