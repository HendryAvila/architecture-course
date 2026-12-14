import { CourseModule } from '../../types/course';

export const module6EventDriven: CourseModule = {
  id: 'event-driven-outbox',
  number: 6,
  slug: 'event-driven-outbox',
  title: 'Arquitectura Orientada a Eventos, Transactional Outbox & Sagas',
  subtitle: 'Commit Logs (Kafka) vs Colas, eliminación del fallo Dual-Write con Outbox + CDC, consumidores idempotentes y transacciones distribuidas con Sagas.',
  pillar: 'events',
  level: 'Distribución & Resiliencia',
  estimatedMinutes: 60,
  labId: 'event-driven-outbox',
  accentHex: '#ec4899',
  bloomObjectives: [
    'Diferenciar colas tradicionales (RabbitMQ/SQS) de commit logs distribuidos particionados (Apache Kafka) en términos de orden, replay y escalado de consumidores.',
    'Identificar y eliminar el anti-patrón Dual-Write mediante Transactional Outbox + CDC (Debezium) o Polling Publisher.',
    'Diseñar consumidores idempotentes (Inbox Pattern) bajo entrega At-Least-Once y manejar mensajes venenosos (Poison Pills) con Dead Letter Queues.',
    'Comparar Sagas por Coreografía frente a Orquestación y mitigar anomalías de falta de aislamiento (ACD) con bloqueos semánticos y compensaciones idempotentes.',
  ],
  hookQuestion:
    'Tu código hace `await db.insert(order)` y en la línea siguiente `await kafka.publish("order.created")`. Si el proceso muere o Kafka hace timeout justo entre esas dos líneas, ¿cómo se desincroniza tu negocio silenciosamente?',
  mentalModel: [
    'Dos sistemas independientes (PostgreSQL y Kafka/RabbitMQ) NO comparten una transacción ACID mágica. Cualquier código que escriba en la base de datos y luego publique un evento en un broker sufre el problema del Dual-Write: tarde o temprano el crash sucederá exactamente en medio, dejando órdenes sin cobrar o eventos publicados de órdenes que hicieron rollback.',
    'El patrón Transactional Outbox reduce dos escrituras distribuidas a UNA sola transacción ACID local: guardas el pedido y el registro del evento en una tabla `outbox` de la MISMA base de datos. Un proceso separado (CDC leyendo el WAL o Polling Relay) publica el evento al broker garantizando entrega At-Least-Once.',
    'Al cruzar fronteras de servicio, el protocolo Two-Phase Commit (2PC) bloquea recursos y colapsa la disponibilidad (Pat Helland, 2007). Las Sagas (Garcia-Molina, 1987) sustituyen 2PC por transacciones locales encadenadas + transacciones compensatorias — pero exigen diseñar para duplicados, desorden y estados intermedios visibles.',
  ],
  vocabulary: [
    {
      term: 'Dual-Write Problem',
      definition:
        'Fallo de atomicidad al intentar actualizar dos sistemas distintos (ej. DB + Message Broker, o DB + Elasticsearch) en llamadas separadas sin coordinación atómica.',
      pitfall:
        'Poner `kafka.publish()` dentro de una transacción SQL tampoco lo resuelve: si el commit SQL falla tras publicar en Kafka, el evento fantasma ya viajó a otros servicios!',
    },
    {
      term: 'Transactional Outbox + CDC',
      definition:
        'Insertar el evento en una tabla `outbox` dentro de la misma transacción SQL que la entidad de negocio, y capturar los inserts desde el WAL (p. ej. Debezium) para publicarlos en Kafka.',
      pitfall:
        'Como el relay puede fallar después de publicar en Kafka y antes de marcar como enviado, el consumidor SIEMPRE debe ser idempotente (entrega At-Least-Once).',
    },
    {
      term: 'Consumer Group & Partition Key (Kafka)',
      definition:
        'Kafka garantiza orden estricto SOLO dentro de una misma partición. Usar `order_id` o `account_id` como partition key garantiza que eventos de la misma entidad se procesen en orden.',
      pitfall:
        'Añadir más instancias de consumidor que particiones deja consumidores ociosos; elegir una partition key nula (round-robin) rompe el orden causal (ej. procesar OrderCancelled antes que OrderCreated).',
    },
    {
      term: 'Patrón Saga (Coreografía vs Orquestación)',
      definition:
        'Secuencia de transacciones locales donde cada paso fallido dispara transacciones compensatorias inversas en los pasos previos.',
      pitfall:
        'Una Saga NO tiene aislamiento (I de ACID): otro usuario puede ver un pedido en estado intermedio o gastar saldo temporalmente reservado si no usas estados semánticos (PENDING / RESERVED).',
    },
  ],
  formulas: [
    {
      id: 'effective-once-equation',
      name: 'Semántica "Effectively-Once" en Sistemas Distribuidos',
      latex: '\\text{Effectively-Once} \\equiv \\text{At-Least-Once Delivery} + \\text{Idempotent Consumer}',
      meaning:
        'En redes no confiables, la entrega exactamente una vez a nivel de red es imposible; la equivalencia práctica se logra reintentando hasta confirmar (at-least-once) y deduplicando en el receptor (idempotencia).',
      variables: [
        { symbol: 'At\\text{-}Least\\text{-}Once', description: 'Garantizado por Outbox + retries del productor/consumidor.' },
        { symbol: 'Idempotent\\;Consumer', description: 'Tabla `processed_events(event_id PRIMARY KEY)` verificada dentro de la misma transacción local del consumidor.' },
      ],
      insight:
        'Desconfía si alguien te dice "Kafka tiene Exactly-Once, así que mis consumidores no necesitan ser idempotentes": Kafka EOS solo cubre flujos Kafka → Kafka, NO efectos secundarios hacia PostgreSQL, emails o APIs HTTP externas.',
    },
    {
      id: 'kafka-parallelism-bound',
      name: 'Límite de Paralelismo en un Kafka Consumer Group',
      latex: 'C_{\\text{activos}} \\le P_{\\text{particiones}}',
      meaning:
        'Cada partición de un topic es asignada como máximo a un único consumidor dentro del mismo Consumer Group para preservar el orden de offsets.',
      variables: [
        { symbol: 'P_{particiones}', description: 'Número de particiones del topic.' },
        { symbol: 'C_{activos}', description: 'Consumidores simultáneos trabajando activamente dentro de un grupo.' },
      ],
      insight:
        'Si creas un topic con 4 particiones y escalas tu microservicio consumidor a 12 pods por pico de tráfico, 8 pods estarán haciendo absolutamente nada!',
    },
  ],
  poeChallenges: [
    {
      id: 'poe-ev-1',
      title: 'Dual-Write vs Transactional Outbox ante un Crash en Vuelo',
      setup:
        'En el laboratorio 3D de Arquitectura Orientada a Eventos, selecciona el modo "Dual-Write (Inseguro)" y pulsa "Simular Crash tras DB Commit".',
      predictQuestion:
        '¿Qué queda guardado en la Base de Datos de Órdenes frente a lo que ven el Broker Kafka y el Servicio de Inventario?',
      options: [
        'PostgreSQL hace rollback automático porque Kafka no recibió el mensaje.',
        'La orden queda confirmada permanentemente en PostgreSQL, pero el evento JAMÁS llega a Kafka ni a Inventario/Pagos (inconsistencia silenciosa permanente).',
        'Kafka detecta el crash y consulta automáticamente la tabla orders.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Ejecuta "Crash tras DB Commit" en modo Dual-Write y observa el paquete desintegrarse en rojo antes del broker dejando la DB en verde y los consumidores sin enterarse. Luego cambia a "Transactional Outbox" y repite exactamente el mismo crash.',
      explanation:
        'Con Transactional Outbox, tanto la orden como el registro de evento se confirman atómicamente en la misma transacción local. Cuando el servicio se recupera, el CDC/Relay lee el registro pendiente del Outbox y entrega el evento a Kafka sin pérdida.',
    },
    {
      id: 'poe-ev-2',
      title: 'Compensación en Cascada dentro de una Saga',
      setup:
        'En el laboratorio 3D activa "Transactional Outbox" y pulsa "Flujo Saga con Fallo en Pago".',
      predictQuestion:
        'Si el Servicio de Órdenes creó el pedido y el Servicio de Inventario ya reservó el stock, pero el Servicio de Pagos rechaza la tarjeta, ¿cómo restaura consistencia la Saga?',
      options: [
        'Ejecuta un ROLLBACK SQL distribuido en las bases de datos de los tres servicios.',
        'Publica eventos/comandos de compensación semántica en orden inverso (Liberar Inventario → Cancelar Pedido) mediante nuevas transacciones locales.',
        'Borra físicamente la tabla de pedidos.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Pulsa "Fallo en Pago → Compensación Saga" en el visor 3D y sigue los paquetes ámbar/rojo viajando en dirección inversa desde Pagos hacia Inventario y Órdenes restaurando los estados.',
      explanation:
        'En una Saga las transacciones previas ya fueron confirmadas (committed), por lo que no existe rollback de motor SQL: solo existen transacciones compensatorias semánticas que además deben diseñarse para ser reintentables e idempotentes (nunca pueden fallar permanentemente).',
    },
  ],
  deepDiveSections: [
    {
      title: '1. Commit Log Distribuido (Kafka) vs Cola de Mensajes (RabbitMQ / SQS)',
      paragraphs: [
        'En una cola clásica (RabbitMQ / AWS SQS), cuando un consumidor procesa y confirma (ACK) un mensaje, el broker lo elimina. Es excelente para colas de trabajos (work queues), reintentos individuales y enrutamiento complejo por exchanges, pero no permite que un nuevo servicio de analítica o auditoría "rebobine" el historial de los últimos 7 días.',
        'Apache Kafka (Jay Kreps et al., NetDB 2011) modela los topics como un commit log distribuido append-only particionado en disco aprovechando I/O secuencial, la page cache del kernel Linux y zero-copy (sendfile). Cada Consumer Group mantiene únicamente su puntero de offset por partición: múltiples equipos independientes (Facturación, Analítica, Búsqueda) consumen el mismo stream a su propio ritmo e incluso pueden re-procesar eventos históricos.',
      ],
    },
    {
      title: '2. El Patrón Inbox (Consumidor Idempotente) y Dead Letter Queues',
      paragraphs: [
        'Dado que Transactional Outbox entrega al menos una vez (At-Least-Once), el consumidor recibirá mensajes duplicados durante rebalances de Kafka, timeouts o reinicios del relay. Si tu consumidor ejecuta `UPDATE accounts SET balance = balance - $1` sin deduplicación, un mensaje repetido cobrará dos veces!',
        'La solución robusta es el Patrón Inbox: dentro de la MISMA transacción ACID en la base de datos del consumidor, insertas `event_id` en una tabla `processed_events` con `PRIMARY KEY (event_id)` (o `ON CONFLICT DO NOTHING` verificando filas afectadas) y aplicas el cambio de estado. Si el `event_id` ya existe, descartas el duplicado de inmediato.',
      ],
      bulletPoints: [
        'Poison Pills: un mensaje malformado que siempre provoca excepción en el consumidor puede congelar una partición entera de Kafka en un loop infinito de reintentos. Tras N reintentos con backoff, envía el mensaje a un Dead Letter Topic (DLQ) con metadatos del error y dispara una alerta operativa.',
        'Coreografía vs Orquestación en Sagas: Coreografía (servicios reaccionando a eventos) funciona bien con 2–3 pasos simples, pero con 5+ servicios se vuelve un "pinball distribuido" imposible de depurar. Para flujos críticos multi-paso (checkout, onboarding bancario), prefiere un Orquestador de Saga explícito (máquina de estados o Temporal.io) con trazabilidad clara.',
      ],
    },
  ],
  tradeoffMatrix: {
    title: 'Saga por Coreografía vs Orquestación vs 2PC',
    rows: [
      {
        option: 'Two-Phase Commit (2PC / XA)',
        mechanism: 'Coordinador bloquea recursos en fase Prepare y luego envía Commit/Abort.',
        strengths: 'Atomicidad e aislamiento ACID fuerte entre participantes.',
        weaknesses: 'Protocolo bloqueante (si el coordinador cae, locks quedan retenidos), latencia alta, mal soporte en servicios heterogéneos/APIs externas.',
        whenToUse: 'Solo dentro de un motor distribuido diseñado para ello (CockroachDB/Spanner), casi nunca entre microservicios heterogéneos.',
      },
      {
        option: 'Saga por Coreografía',
        mechanism: 'Cada servicio escucha eventos del anterior y emite el siguiente evento o compensación.',
        strengths: 'Sin punto central adicional; bajo acoplamiento para flujos muy cortos (2–3 servicios).',
        weaknesses: 'Flujo global implícito difícil de rastrear; alto riesgo de dependencias cíclicas al crecer.',
        whenToUse: 'Flujos sencillos de 2–3 pasos con poca lógica condicional.',
      },
      {
        option: 'Saga por Orquestación',
        mechanism: 'Un Orquestador explícito (state machine / Temporal) emite comandos y gestiona compensaciones.',
        strengths: 'Flujo legible en un solo lugar, fácil monitoreo, reintentos y compensaciones predecibles.',
        weaknesses: 'Riesgo de concentrar demasiada lógica de dominio en el orquestador ("god orchestrator").',
        whenToUse: 'Flujos complejos de negocio (4+ pasos: checkout, pagos, provisión de infraestructura).',
      },
    ],
  },
  codeExamples: [
    {
      title: 'Transactional Outbox (Productor) + Inbox Idempotente (Consumidor) en SQL',
      language: 'sql',
      caption: 'Elimina el Dual-Write en el emisor y garantiza procesamiento Effectively-Once en el receptor.',
      code: `-- PRODUCTOR: 1 sola transacción ACID local (sin Dual-Write)
BEGIN;
  INSERT INTO orders (id, customer_id, total_cents, status)
  VALUES ($1, $2, $3, 'PENDING_PAYMENT');

  INSERT INTO outbox_events (id, aggregate_id, event_type, payload, created_at)
  VALUES ($4, $1, 'OrderCreated', $5::jsonb, NOW());
COMMIT;
-- Debezium (CDC) lee el WAL de outbox_events y publica en Kafka usando aggregate_id como Partition Key.

-- CONSUMIDOR (Inbox Pattern): Idempotencia atómica en el receptor
BEGIN;
  INSERT INTO processed_events (event_id, processed_at)
  VALUES ($event_id, NOW())
  ON CONFLICT (event_id) DO NOTHING;

  -- Solo si el INSERT anterior insertó 1 fila (no era duplicado):
  UPDATE inventory
  SET reserved = reserved + $qty, available = available - $qty
  WHERE sku = $sku AND available >= $qty;
COMMIT;`,
    },
  ],
  realWorldCases: [
    {
      company: 'LinkedIn (Creadores de Apache Kafka)',
      title: 'Commit Log Distribuido para Desacoplar Streams de Datos a Gran Escala',
      context: 'LinkedIn necesitaba mover miles de millones de eventos diarios de actividad y métricas hacia múltiples sistemas consumidores (búsqueda, grafo social, Hadoop, monitoreo).',
      problem: 'Las colas tradicionales y conexiones punto-a-punto creaban una malla O(N²) frágil y no permitían que consumidores offline y en tiempo real leyeran los mismos datos sin duplicar pipelines.',
      architectureSolution:
        'Crearon Kafka como commit log particionado en disco con consumo pull-based, offsets en el consumidor, zero-copy I/O y retención configurable.',
      verifiedImpact:
        'Transformó el estándar de la industria para arquitecturas event-driven y streaming de alta velocidad.',
      sourceId: 'kreps-kafka',
    },
  ],
  agentAudit: {
    id: 'audit-event-driven',
    title: 'Audita al Agente IA: Checkout Event-Driven con Kafka',
    context:
      'Un agente implementó el servicio de creación de órdenes y el consumidor de billetera (wallet) para un sistema de compras.',
    agentPrompt: 'Guarda la orden en Postgres, publica OrderCreated en Kafka y crea el consumidor que descuenta el saldo.',
    proposalLanguage: 'typescript',
    agentProposalCode: `// Producer (Order Service)
export async function createOrder(dto: CreateOrderDto) {
  const order = await db.orders.create({ data: { ...dto, status: 'CONFIRMED' } });
  // Publica directo al broker sin clave de partición
  await kafkaProducer.send({
    topic: 'orders',
    messages: [{ value: JSON.stringify({ type: 'OrderCreated', order }) }],
  });
  return order;
}

// Consumer (Wallet Service)
consumer.run({
  eachMessage: async ({ message }) => {
    const { order } = JSON.parse(message.value!.toString());
    // Descuenta directamente el saldo sin verificar duplicados ni DLQ
    await walletDb.query(
      'UPDATE wallets SET balance = balance - $1 WHERE user_id = $2',
      [order.totalCents, order.userId]
    );
  },
});`,
    flaws: [
      {
        id: 'ev-flaw-dual-write',
        label: 'Problema de Dual-Write: db.orders.create() y kafkaProducer.send() no son atómicos (un crash o fallo de red pierde el evento permanentemente)',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Si Kafka está temporalmente inalcanzable o el pod muere tras el INSERT, la orden queda en estado CONFIRMED pero Wallet Service jamás descuenta el saldo. Debe usarse Transactional Outbox.',
      },
      {
        id: 'ev-flaw-non-idempotent',
        label: 'Consumidor NO idempotente: un reintento o rebalance de Kafka ejecutará balance = balance - total dos o más veces!',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Bajo entrega At-Least-Once, los mensajes duplicados son inevitables. Descontar saldo sin verificar `event_id` en una tabla Inbox/processed_events dentro de la misma transacción provocará cobros duplicados.',
      },
      {
        id: 'ev-flaw-no-partition-key',
        label: 'Sin Partition Key (`key: order.userId` o `order.id`): eventos relacionados del mismo pedido/usuario caerán en distintas particiones perdiendo el orden causal',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Sin clave de partición, OrderCancelled puede procesarse antes que OrderCreated en otra partición. Usar aggregate/user ID como key garantiza orden estricto por entidad.',
      },
      {
        id: 'ev-flaw-status-confirmed',
        label: 'La orden nace como CONFIRMED antes de cobrar el saldo (anomalía de Saga sin estado semántico PENDING + falta de verificación balance >= total y DLQ)',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Una Saga requiere un estado intermedio semántico (PENDING_PAYMENT) hasta confirmar el cobro, validación atómica de saldo suficiente (o compensación OrderRejected) y manejo de Poison Pills hacia una DLQ.',
      },
      {
        id: 'ev-distractor-json',
        label: 'Kafka no puede transportar payloads JSON, únicamente funciona con XML',
        severity: 'medium',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor): Kafka transporta bytes opacos (JSON, Avro, Protobuf). En producción suele recomendarse Schema Registry (Avro/Protobuf/JSON Schema) para evolución segura, pero JSON funciona técnicamente sin problema.',
      },
    ],
    referenceArchitecture:
      'Guardar orden en estado PENDING_PAYMENT + evento en tabla outbox dentro de la misma transacción SQL; publicar a Kafka vía CDC/Relay con `key = order.userId` y `eventId` UUID; en Wallet Service usar tabla `processed_events` en la misma transacción junto con `WHERE balance >= $1` y emitir evento PaymentSucceeded / PaymentFailed para cerrar o compensar la Saga.',
    referenceCode: `// Consumidor Wallet idempotente + validación atómica + evento de resultado de Saga
await walletDb.transaction(async (tx) => {
  const inserted = await tx.query(
    'INSERT INTO processed_events(event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id',
    [event.id]
  );
  if (inserted.rowCount === 0) return; // Duplicado seguro

  const debited = await tx.query(
    'UPDATE wallets SET balance = balance - $1 WHERE user_id = $2 AND balance >= $1 RETURNING id',
    [event.totalCents, event.userId]
  );
  const nextType = debited.rowCount === 1 ? 'PaymentSucceeded' : 'PaymentInsufficientFunds';
  await tx.insertOutbox({ aggregateId: event.orderId, type: nextType });
});`,
    staffTakeaway:
      'Cada vez que veas `await db.save(...)` seguido de `await broker.publish(...)` en código de un agente IA, detén el PR de inmediato: exige Transactional Outbox en el productor e Inbox idempotente + Partition Key en el consumidor.',
  },
  quiz: [
    {
      id: 'q-ev-1',
      bloomLevel: 'Analizar',
      prompt:
        'Un desarrollador intenta "arreglar" un Dual-Write poniendo `await kafka.publish()` DENTRO del bloque `BEGIN ... COMMIT` de PostgreSQL antes del `COMMIT`. ¿Por qué sigue roto?',
      options: [
        'Porque PostgreSQL no permite llamadas de red mientras existe una transacción abierta.',
        'Porque si el COMMIT en PostgreSQL falla (por deadlock, constraint o crash) después de que kafka.publish() tuvo éxito, ya publicaste un evento fantasma de un dato que nunca existió en DB — además mantienes locks SQL retenidos durante latencia de red!',
        'Porque Kafka rechaza mensajes enviados durante transacciones SQL.',
        'No está roto; esa es exactamente la definición de Transactional Outbox.',
      ],
      correctIndex: 1,
      explanation:
        'Llamar a un broker externo dentro de una transacción SQL tiene doble veneno: (1) si el commit falla tras publicar, emites eventos falsos irreversibles; (2) mantienes conexiones y locks de PostgreSQL retenidos mientras esperas I/O de red hacia Kafka.',
      sourceId: 'richardson-outbox',
    },
    {
      id: 'q-ev-2',
      bloomLevel: 'Aplicar',
      prompt:
        'Tienes un topic de Kafka `payments` con 6 particiones y un Consumer Group con 10 réplicas del servicio de facturación. ¿Cuántas réplicas procesan mensajes activamente?',
      options: [
        'Las 10 réplicas se reparten equitativamente los mensajes de las 6 particiones.',
        'Exactamente 6 réplicas procesan 1 partición cada una; las otras 4 quedan completamente inactivas (standby) hasta que alguna falle o se aumenten particiones.',
        'Solo 1 réplica (el líder del Consumer Group) procesa todas las particiones.',
        'Kafka lanza un error fatal si consumidores > particiones.',
      ],
      correctIndex: 1,
      explanation:
        'Para preservar el orden estricto de offsets dentro de cada partición, Kafka asigna cada partición a lo sumo a un consumidor del mismo Consumer Group (C_activos <= P).',
      sourceId: 'kreps-kafka',
    },
    {
      id: 'q-ev-3',
      bloomLevel: 'Evaluar',
      prompt:
        'En una Saga de reserva de viajes (Vuelo → Hotel → Pago), ¿qué propiedad ACID se sacrifica deliberadamente respecto a una transacción monolítica clásica y cómo se mitiga?',
      options: [
        'Se sacrifica Durabilidad (D); se mitiga usando RAM volátil.',
        'Se sacrifica Aislamiento (I): otras transacciones pueden observar estados intermedios antes de completar o compensar la Saga. Se mitiga con bloqueos semánticos (estados PENDING/RESERVED) y transacciones pivot.',
        'Se sacrifica Atomicidad local en cada base de datos.',
        'Las Sagas preservan ACID completo incluyendo aislamiento Serializable global.',
      ],
      correctIndex: 1,
      explanation:
        'Como demostraron Garcia-Molina y Salem (1987) y Chris Richardson, las Sagas ofrecen ACD (Atomicidad eventual vía compensaciones, Consistencia eventual, Durabilidad local) pero NO Aislamiento (I), requiriendo contramedidas de dominio como Semantic Locks.',
      sourceId: 'garcia-molina-sagas',
    },
  ],
  flashcards: [
    {
      id: 'fc-ev-1',
      moduleId: 'event-driven-outbox',
      front: '¿Cómo resuelve el patrón Transactional Outbox el problema del Dual-Write?',
      back: 'Escribe la entidad de negocio y el evento en una tabla `outbox` dentro de la MISMA transacción ACID local. Un relay separado (CDC leyendo el WAL o poller) lee `outbox` y publica al broker con entrega at-least-once.',
      whyItMatters: 'Es el patrón estándar para garantizar consistencia entre base de datos y broker sin 2PC.',
      tags: ['outbox', 'dual-write', 'cdc'],
    },
    {
      id: 'fc-ev-2',
      moduleId: 'event-driven-outbox',
      front: '¿Cómo se implementa un consumidor idempotente seguro (Inbox Pattern)?',
      back: 'Insertando el `event_id` en una tabla `processed_events` con PRIMARY KEY (ON CONFLICT DO NOTHING) dentro de la MISMA transacción ACID que aplica la mutación de negocio.',
      whyItMatters: 'Sin esto, cualquier rebalanceo o reintento duplica cobros, descuentos de stock o envíos.',
      tags: ['idempotencia', 'inbox', 'kafka'],
    },
    {
      id: 'fc-ev-3',
      moduleId: 'event-driven-outbox',
      front: '¿Cuándo debes preferir Orquestación sobre Coreografía al diseñar una Saga?',
      back: 'Cuando el flujo supera 3 pasos, tiene ramificaciones/compensaciones complejas o requiere visibilidad operativa clara en un punto central, evitando el acoplamiento implícito ("pinball de eventos").',
      whyItMatters: 'La coreografía excesiva es una de las mayores fuentes de deuda operativa en microservicios.',
      tags: ['sagas', 'orquestacion', 'eventos'],
    },
  ],
  sourceIds: ['kreps-kafka', 'richardson-outbox', 'garcia-molina-sagas', 'helland-life-beyond-tx'],
};
