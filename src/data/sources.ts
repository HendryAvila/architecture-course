import { VerifiedSource } from '../types/course';

/**
 * Catálogo de fuentes primarias verificables (papers revisados por pares, libros
 * fundacionales, RFCs del IETF y artículos de ingeniería de producción).
 * Ninguna URL o referencia ha sido inventada.
 */
export const VERIFIED_SOURCES: Record<string, VerifiedSource> = {
  'kleppmann-ddia': {
    id: 'kleppmann-ddia',
    title: 'Designing Data-Intensive Applications (DDIA)',
    authors: 'Martin Kleppmann',
    year: 2017,
    type: 'book',
    organization: "O'Reilly Media",
    url: 'https://dataintensive.net/',
    summary:
      'Referencia moderna definitiva sobre motores de almacenamiento (B-Tree, LSM), replicación, particionamiento, transacciones, fallos distribuidos, consenso y procesamiento de streams.',
    keyTakeaway:
      'No existe una base de datos ni arquitectura mágica; cada sistema elige un punto específico en el espacio de trade-offs entre latencia, consistencia, throughput y tolerancia a fallos.',
  },
  'stripe-rate-limiters': {
    id: 'stripe-rate-limiters',
    title: 'Scaling your API with rate limiters',
    authors: 'Paul Tarjan (Stripe Engineering)',
    year: 2017,
    type: 'engineering-blog',
    organization: 'Stripe',
    url: 'https://stripe.com/blog/rate-limiters',
    summary:
      'Detalla cómo Stripe opera cuatro tipos complementarios de rate limiters en producción con Redis y scripts atómicos: Request Rate Limiter, Concurrent Requests Limiter, Fleet Usage Load Shedder y Worker Utilization Load Shedder.',
    keyTakeaway:
      'Un solo rate limiter por IP no basta en sistemas financieros: necesitas proteger concurrencia activa, reservar capacidad para tráfico crítico y descartar carga de forma gradual.',
  },
  'cloudflare-rate-limiting': {
    id: 'cloudflare-rate-limiting',
    title: 'How we built rate limiting capable of scaling to millions of domains',
    authors: 'Cloudflare Engineering',
    year: 2017,
    type: 'engineering-blog',
    organization: 'Cloudflare',
    url: 'https://blog.cloudflare.com/how-we-built-rate-limiting-capable-of-scaling-to-millions-of-domains/',
    summary:
      'Explica el diseño de Sliding Window Counter en el edge global de Cloudflare, equilibrando precisión frente a picos de frontera con huella mínima de memoria.',
    keyTakeaway:
      'Sliding Window Counter aproxima una ventana deslizante exacta usando únicamente dos contadores (ventana previa y actual), reduciendo drásticamente RAM frente a Sliding Window Log.',
  },
  'rfc-6585': {
    id: 'rfc-6585',
    title: 'RFC 6585: Additional HTTP Status Codes (429 Too Many Requests)',
    authors: 'M. Nottingham, R. Fielding (IETF)',
    year: 2012,
    type: 'rfc',
    organization: 'IETF',
    url: 'https://datatracker.ietf.org/doc/html/rfc6585',
    summary:
      'Estándar oficial de HTTP que define el código de estado 429 Too Many Requests junto con la semántica de la cabecera Retry-After para comunicar backpressure explícito al cliente.',
    keyTakeaway:
      'Rechazar con 429 + Retry-After permite a los clientes cooperativos aplicar backoff en lugar de empeorar la saturación reintentando de inmediato.',
  },
  'aws-load-shedding': {
    id: 'aws-load-shedding',
    title: 'Using load shedding to avoid overload',
    authors: 'David Yanacek (AWS Principal Engineer)',
    year: 2019,
    type: 'guide',
    organization: 'Amazon Builders Library',
    url: 'https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/',
    summary:
      'Guía práctica de AWS sobre cómo detectar saturación real (por colas y tiempos de espera) y descartar trabajo excedente priorizando tráfico crítico antes de colapsar el servicio.',
    keyTakeaway:
      'Sin load shedding, un servidor sobrecargado desperdicia CPU procesando requests cuyo cliente ya hizo timeout (goodput cae a cero).',
  },
  'aws-shuffle-sharding': {
    id: 'aws-shuffle-sharding',
    title: 'Workload isolation using shuffle-sharding',
    authors: 'Colm MacCárthaigh (AWS Senior Principal Engineer)',
    year: 2019,
    type: 'guide',
    organization: 'Amazon Builders Library',
    url: 'https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/',
    summary:
      'Demuestra cómo asignar combinaciones únicas de k nodos entre N (shuffle sharding) reduce exponencialmente el radio de explosión (blast radius) frente a poison pills o clientes ruidosos.',
    keyTakeaway:
      'Con apenas 8 workers y shards virtuales de 2 workers existen C(8,2)=28 combinaciones distintas, aislando fallos mucho mejor que particiones fijas.',
  },
  'aws-timeouts-retries': {
    id: 'aws-timeouts-retries',
    title: 'Timeouts, retries, and backoff with jitter',
    authors: 'Marc Brooker (AWS Senior Principal Engineer)',
    year: 2019,
    type: 'guide',
    organization: 'Amazon Builders Library',
    url: 'https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/',
    summary:
      'Análisis matemático y práctico de por qué los reintentos sin jitter ni presupuestos (retry budgets) crean tormentas de reintentos y fallos metaestables.',
    keyTakeaway:
      'Nunca agregues reintentos sin Full Jitter, timeouts estrictos y límite global de reintentos; de lo contrario multiplicas la carga exactamente cuando el downstream está herido.',
  },
  'karger-consistent-hashing': {
    id: 'karger-consistent-hashing',
    title: 'Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web',
    authors: 'David Karger, Eric Lehman, Tom Leighton, et al. (MIT)',
    year: 1997,
    type: 'paper',
    organization: 'ACM STOC / MIT',
    url: 'https://dspace.mit.edu/handle/1721.1/24294',
    summary:
      'Paper fundacional que introduce el anillo de hashing consistente y demuestra que añadir o retirar un nodo solo reasigna en promedio K/N llaves.',
    keyTakeaway:
      'Usar hash(key) % N provoca cascadas masivas de invalidación al escalar; Consistent Hashing + Virtual Nodes mantiene distribución equilibrada y remapeo mínimo.',
  },
  'google-maglev': {
    id: 'google-maglev',
    title: 'Maglev: A Fast and Reliable Software Network Load Balancer',
    authors: 'Daniel E. Eisenbud, Cheng Yi, Carlo Contavalli, et al. (Google)',
    year: 2016,
    type: 'paper',
    organization: 'USENIX NSDI 2016 / Google',
    url: 'https://static.googleusercontent.com/media/research.google.com/en//pubs/archive/44824.pdf',
    summary:
      'Presenta el balanceador L4 por software de Google usando ECMP y Maglev Hashing para lograr tablas de búsqueda extremadamente rápidas con mínima disrupción de conexiones TCP.',
    keyTakeaway:
      'El balanceo moderno a hiperescala reemplaza hardware monolítico por balanceadores L4 por software con tablas de hashing consistentes y stateless.',
  },
  'gunther-usl': {
    id: 'gunther-usl',
    title: 'A General Theory of Computational Scalability Based on Rational Functions (Universal Scalability Law)',
    authors: 'Neil J. Gunther',
    year: 2008,
    type: 'paper',
    organization: 'arXiv / Performance Dynamics',
    url: 'https://arxiv.org/abs/0808.1431',
    summary:
      'Extiende la Ley de Amdahl añadiendo el término cuadrático de coherencia (kappa) para modelar por qué los sistemas distribuidos sufren rendimiento retrógrado al superar cierto número de nodos.',
    keyTakeaway:
      'Añadir más instancias NO siempre aumenta el throughput: si los nodos deben sincronizar estado compartido (kappa > 0), escalar más allá de N* degrada activamente el rendimiento.',
  },
  'facebook-memcache': {
    id: 'facebook-memcache',
    title: 'Scaling Memcache at Facebook',
    authors: 'Rajesh Nishtala, Hans Fugal, Steven Grimm, et al. (Meta/Facebook)',
    year: 2013,
    type: 'paper',
    organization: 'USENIX NSDI 2013',
    url: 'https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170.pdf',
    summary:
      'Describe cómo Facebook escaló Memcached a miles de millones de peticiones/segundo introduciendo Leases (para mitigar thundering herd y stale sets), pools dedicados y Gutter pools.',
    keyTakeaway:
      'El patrón Cache-Aside ingenuo falla en producción por stale sets concurrentes y stampedes; mecanismos como Leases/Singleflight son obligatorios bajo alta concurrencia.',
  },
  'discord-trillions': {
    id: 'discord-trillions',
    title: 'How Discord Stores Trillions of Messages',
    authors: 'Bo Ingram (Discord Engineering)',
    year: 2023,
    type: 'engineering-blog',
    organization: 'Discord',
    url: 'https://discord.com/blog/how-discord-stores-trillions-of-messages',
    summary:
      'Caso de estudio real de migración de 177 nodos de Cassandra a 72 nodos de ScyllaDB (C++) y creación de Data Services en Rust con request coalescing para eliminar latencias de cola y pausas GC.',
    keyTakeaway:
      'Entender los internals del motor (LSM compaction, pausas de JVM GC, hot partitions) y coalescer peticiones idénticas en vuelo puede reducir p99 de >100ms a ~15ms y cortar hardware a menos de la mitad.',
  },
  'raft-paper': {
    id: 'raft-paper',
    title: 'In Search of an Understandable Consensus Algorithm (Raft)',
    authors: 'Diego Ongaro, John Ousterhout (Stanford University)',
    year: 2014,
    type: 'paper',
    organization: 'USENIX ATC 2014',
    url: 'https://raft.github.io/raft.pdf',
    summary:
      'Define el algoritmo de consenso Raft (base de etcd, CockroachDB, TiKV, Consul) separando Elección de Líder, Replicación de Log y Seguridad mediante quorums de mayoría.',
    keyTakeaway:
      'Un clúster de consenso nunca compromete escrituras sin mayoría (floor(N/2)+1); por eso los clústeres impares (3 o 5 nodos) previenen split-brain ante particiones de red.',
  },
  'abadi-pacelc': {
    id: 'abadi-pacelc',
    title: 'Consistency Tradeoffs in Modern Distributed Database System Design: CAP is Only Part of the Story (PACELC)',
    authors: 'Daniel J. Abadi (Yale / UMD)',
    year: 2012,
    type: 'paper',
    organization: 'IEEE Computer',
    url: 'http://www.cs.umd.edu/~abadi/papers/abadi-pacelc.pdf',
    summary:
      'Formaliza que CAP solo describe qué ocurre durante una partición (P→A o C), ignorando el trade-off cotidiano cuando NO hay partición (E→Latencia vs Consistencia).',
    keyTakeaway:
      'Incluso sin fallos de red, replicar síncronamente para consistencia fuerte cuesta latencia en cada escritura (PC/EC vs PA/EL).',
  },
  'kreps-kafka': {
    id: 'kreps-kafka',
    title: 'Kafka: a Distributed Messaging System for Log Processing',
    authors: 'Jay Kreps, Neha Narkhede, Jun Rao (LinkedIn)',
    year: 2011,
    type: 'paper',
    organization: 'NetDB 2011 / LinkedIn',
    url: 'https://www.odbms.org/wp-content/uploads/2013/11/2011-06-Kafka-The-Leading-Open-Source-Project-For-Log-Processing.pdf',
    summary:
      'Paper original que presenta el diseño de Kafka como commit log distribuido particionado con I/O secuencial, page cache del SO, zero-copy (sendfile) y offsets gestionados por el consumidor.',
    keyTakeaway:
      'Un commit log distribuido desacopla productores de múltiples consumidores independientes y habilita replay histórico, a diferencia de una cola destructiva tradicional.',
  },
  'garcia-molina-sagas': {
    id: 'garcia-molina-sagas',
    title: 'Sagas (Technical Report CS-TR-070-87)',
    authors: 'Hector Garcia-Molina, Kenneth Salem (Princeton University)',
    year: 1987,
    type: 'paper',
    organization: 'Princeton University / ACM SIGMOD',
    url: 'https://www.cs.princeton.edu/research/techreports/tr-070-87',
    summary:
      'Introduce las Sagas como secuencias de transacciones locales cortas donde cada paso tiene una transacción compensatoria para deshacer efectos semánticos sin bloquear recursos con 2PC.',
    keyTakeaway:
      'Las Sagas evitan bloqueos distribuidos (2PC) pero sacrifican aislamiento (I de ACID), exigiendo diseño explícito de compensaciones e idempotencia.',
  },
  'helland-life-beyond-tx': {
    id: 'helland-life-beyond-tx',
    title: 'Life beyond Distributed Transactions: an Apostate’s Opinion',
    authors: 'Pat Helland',
    year: 2007,
    type: 'paper',
    organization: 'CIDR 2007',
    url: 'https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf',
    summary:
      'Argumenta que las transacciones distribuidas ACID (2PC) no escalan a través de entidades independientes; en su lugar, las entidades mantienen consistencia local y coordinan vía mensajes idempotentes e incertidumbre explícita.',
    keyTakeaway:
      'A escala distribuida, los límites de consistencia atómica coinciden con entidades/agregados individuales; todo lo que cruza esa frontera es asíncrono y requiere idempotencia.',
  },
  'richardson-outbox': {
    id: 'richardson-outbox',
    title: 'Pattern: Transactional Outbox',
    authors: 'Chris Richardson',
    year: 2018,
    type: 'guide',
    organization: 'Microservices.io',
    url: 'https://microservices.io/patterns/data/transactional-outbox.html',
    summary:
      'Documenta la solución canónica al problema del Dual-Write: guardar el estado de negocio y el evento en la misma transacción ACID local mediante una tabla Outbox leída por un Relay/CDC.',
    keyTakeaway:
      'Si tu código hace db.save() y luego broker.publish() en llamadas separadas, en producción eventualmente perderás eventos o publicarás fantasmas.',
  },
  'evans-ddd': {
    id: 'evans-ddd',
    title: 'Domain-Driven Design Reference: Definitions and Pattern Summaries',
    authors: 'Eric Evans',
    year: 2015,
    type: 'book',
    organization: 'Domain Language',
    url: 'https://www.domainlanguage.com/ddd/reference/',
    summary:
      'Compendio oficial del autor de DDD (2003) con las definiciones precisas de Ubiquitous Language, Bounded Context, Context Map, Anti-Corruption Layer, Entity, Value Object y Aggregate.',
    keyTakeaway:
      'DDD no consiste en crear carpetas llamadas /entities y /repositories; consiste en alinear fronteras del software con el lenguaje y las invariantes reales del negocio.',
  },
  'cockburn-hexagonal': {
    id: 'cockburn-hexagonal',
    title: 'Hexagonal Architecture (Ports and Adapters)',
    authors: 'Alistair Cockburn',
    year: 2005,
    type: 'guide',
    organization: 'Alistair Cockburn',
    url: 'https://alistair.cockburn.us/hexagonal-architecture/',
    summary:
      'Artículo original que propone aislar el núcleo de aplicación detrás de Puertos (interfaces del dominio) conectados a tecnología externa mediante Adaptadores intercambiables.',
    keyTakeaway:
      'El dominio debe ser testable en memoria sin levantar HTTP, PostgreSQL ni Kafka; la infraestructura depende del dominio, nunca al revés.',
  },
  'fowler-bounded-context': {
    id: 'fowler-bounded-context',
    title: 'Bounded Context',
    authors: 'Martin Fowler',
    year: 2014,
    type: 'guide',
    organization: 'martinfowler.com',
    url: 'https://martinfowler.com/bliki/BoundedContext.html',
    summary:
      'Explica por qué los modelos unificados globales colapsan en organizaciones grandes y cómo delimitar contextos explícitos donde cada término posee un significado inequívoco.',
    keyTakeaway:
      'Duplicar conceptos con modelos distintos entre contextos (p. ej. Producto en Catálogo vs Producto en Envíos) reduce el acoplamiento destructivo.',
  },
  'fowler-circuit-breaker': {
    id: 'fowler-circuit-breaker',
    title: 'Circuit Breaker',
    authors: 'Martin Fowler',
    year: 2014,
    type: 'guide',
    organization: 'martinfowler.com',
    url: 'https://martinfowler.com/bliki/CircuitBreaker.html',
    summary:
      'Describe la máquina de estados Closed / Open / Half-Open para aislar dependencias degradadas, fallar rápido y prevenir agotamiento de threads y fallos en cascada.',
    keyTakeaway:
      'Fallar rápido en milisegundos con degradación controlada protege toda la plataforma mejor que esperar 30 segundos a un timeout seguro.',
  },
  'fowler-cqrs': {
    id: 'fowler-cqrs',
    title: 'CQRS (Command Query Responsibility Segregation)',
    authors: 'Martin Fowler',
    year: 2011,
    type: 'guide',
    organization: 'martinfowler.com',
    url: 'https://martinfowler.com/bliki/CQRS.html',
    summary:
      'Analiza cuándo separar modelos de escritura y lectura aporta claridad o escalabilidad asimétrica, y advierte explícitamente contra aplicarlo de forma global por defecto.',
    keyTakeaway:
      'CQRS es una herramienta quirúrgica para Bounded Contexts con alta asimetría lectura/escritura o lógica compleja, no un estándar obligatorio para CRUDs simples.',
  },
  'fowler-event-sourcing': {
    id: 'fowler-event-sourcing',
    title: 'Event Sourcing',
    authors: 'Martin Fowler',
    year: 2005,
    type: 'guide',
    organization: 'martinfowler.com',
    url: 'https://martinfowler.com/eaaDev/EventSourcing.html',
    summary:
      'Define el patrón de persistir cada cambio de estado como una secuencia inmutable de eventos en lugar de sobreescribir el estado actual, permitiendo reconstrucción temporal y auditoría.',
    keyTakeaway:
      'Event Sourcing otorga trazabilidad perfecta, pero introduce complejidad permanente en versionado de esquemas, snapshots y proyecciones eventuales.',
  },
  'fowler-monolith-first': {
    id: 'fowler-monolith-first',
    title: 'MonolithFirst',
    authors: 'Martin Fowler',
    year: 2015,
    type: 'guide',
    organization: 'martinfowler.com',
    url: 'https://martinfowler.com/bliki/MonolithFirst.html',
    summary:
      'Expone evidencia empírica de que casi todos los casos exitosos de microservicios comenzaron como un monolito que se dividió una vez comprendidas las fronteras reales del dominio.',
    keyTakeaway:
      'Elegir fronteras de microservicios prematuramente congela errores de modelado detrás de llamadas de red costosas de refactorizar.',
  },
  'conway-1968': {
    id: 'conway-1968',
    title: 'How Do Committees Invent? (Conway’s Law)',
    authors: 'Melvin E. Conway',
    year: 1968,
    type: 'paper',
    organization: 'Datamation',
    url: 'https://www.melconway.com/Home/Conway_files/committees.pdf',
    summary:
      'Paper original que establece que las organizaciones diseñan sistemas cuyas estructuras son copias de sus estructuras de comunicación interna.',
    keyTakeaway:
      'Los microservicios son principalmente una solución a la escalabilidad organizacional (múltiples equipos autónomos), no solo a la escalabilidad computacional.',
  },
  'google-sre-book': {
    id: 'google-sre-book',
    title: 'Site Reliability Engineering: How Google Runs Production Systems',
    authors: 'Betsy Beyer, Chris Jones, Jennifer Petoff, Niall Richard Murphy (Google)',
    year: 2016,
    type: 'book',
    organization: "Google / O'Reilly (Edición gratuita oficial)",
    url: 'https://sre.google/sre-book/table-of-contents/',
    summary:
      'Referencia operativa sobre SLIs, SLOs, Error Budgets, manejo de sobrecarga, cascading failures, monitoreo y operación confiable de sistemas distribuidos.',
    keyTakeaway:
      '100% de disponibilidad es casi siempre el objetivo incorrecto; los Error Budgets alinean velocidad de innovación con confiabilidad medible.',
  },
};

export const VERIFIED_SOURCE_LIST: VerifiedSource[] = Object.values(VERIFIED_SOURCES);
