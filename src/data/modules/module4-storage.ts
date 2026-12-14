import { CourseModule } from '../../types/course';

export const module4Storage: CourseModule = {
  id: 'storage-replication',
  number: 4,
  slug: 'storage-replication',
  title: 'Motores de Almacenamiento, Replicación & Sharding',
  subtitle: 'B-Trees vs LSM-Trees, WAL, Quorums (W+R>N), anomalías de replicación y lecciones reales de Discord migrando billones de mensajes.',
  pillar: 'data',
  level: 'Sistemas de Datos',
  estimatedMinutes: 65,
  labId: 'storage-replication',
  accentHex: '#f59e0b',
  bloomObjectives: [
    'Explicar internamente cómo funcionan B+Trees y LSM-Trees (MemTable, WAL, SSTables, Compaction, Bloom Filters) y sus trade-offs según la Conjetura RUM.',
    'Diseñar estrategias de replicación (Single-Leader, Multi-Leader, Leaderless) aplicando Quorums W+R>N y mitigando anomalías de replication lag.',
    'Elegir claves de sharding que eviten hot partitions (celebrity problem) y comprender el impacto de índices secundarios locales vs globales.',
    'Auditar diseños de bases de datos generados por agentes IA identificando sharding temporal defectuoso, lecturas obsoletas en réplicas y paginación OFFSET costosa.',
  ],
  hookQuestion:
    '¿Por qué Discord migró billones de mensajes desde 177 nodos de Cassandra a 72 nodos de ScyllaDB logrando reducir la latencia p99 de >100ms a ~15ms cuando ambos usan LSM-Trees?',
  mentalModel: [
    'Una base de datos no es una caja negra mágica: en su núcleo decide cómo traducir escrituras aleatorias y lecturas selectivas sobre discos y memoria. Los B+Trees (PostgreSQL, InnoDB) modifican páginas fijas in-place optimizando lecturas estables; los LSM-Trees (RocksDB, Cassandra, ScyllaDB) convierten escrituras aleatorias en I/O secuencial (WAL + MemTable → SSTables) a cambio de compactación en segundo plano.',
    'La replicación aporta durabilidad y escala de lectura, pero introduce el enemigo invisible: Replication Lag. Si escribes en el líder y lees de inmediato en una réplica asíncrona, tus propios usuarios verán desaparecer los datos que acaban de guardar.',
    'El sharding (particionamiento horizontal) es el último recurso para escalar escrituras y volumen más allá de un nodo, pero elegir mal la partition key (p. ej. timestamp o país dominante) concentra el 100% del tráfico en 1 solo shard destruyendo toda la inversión.',
  ],
  vocabulary: [
    {
      term: 'WAL (Write-Ahead Log)',
      definition:
        'Archivo secuencial append-only donde se registran mutaciones antes de modificar páginas B-Tree o confirmar escrituras en MemTable, garantizando durabilidad ante crashes.',
      pitfall:
        'Sin fsync adecuado o sin replicar el WAL, una caída eléctrica pierde transacciones confirmadas aunque ya estuvieran en memoria.',
    },
    {
      term: 'LSM-Tree & Compaction',
      definition:
        'Estructura que escribe primero en RAM (MemTable) + WAL y vuelca archivos inmutables ordenados (SSTables) a disco, fusionándolos periódicamente (Compaction) para eliminar duplicados y tombstones.',
      pitfall:
        'La compactación compite por I/O de disco y CPU con las lecturas en producción, causando picos de latencia p99 (tail latency) si no se dimensiona adecuadamente.',
    },
    {
      term: 'Read-Your-Writes Consistency',
      definition:
        'Garantía de que, tras modificar un recurso, el propio usuario verá inmediatamente su actualización en lecturas posteriores, aunque otros usuarios aún lean réplicas ligeramente rezagadas.',
      pitfall:
        'Enviar el GET inmediatamente posterior a un POST hacia una réplica de lectura asíncrona rompe esta garantía y provoca tickets de "guardé y no aparece".',
    },
    {
      term: 'Hot Partition / Skew',
      definition:
        'Desbalance extremo donde un shard recibe una fracción desproporcionada de lecturas/escrituras (ej. particionar por fecha actual o por un usuario celebridad).',
      pitfall:
        'Shardar por created_at garantiza que TODAS las inserciones del presente golpeen únicamente el último shard mientras los demás están ociosos.',
    },
  ],
  formulas: [
    {
      id: 'quorum-inequality',
      name: 'Condición de Quorum Estricto (Replicación Leaderless / Dynamo)',
      latex: 'W + R > N \\quad (1 \\le W, R \\le N)',
      meaning:
        'Garantiza que el conjunto de nodos que confirmaron la escritura (W) y el conjunto consultado en lectura (R) se solapan al menos en un nodo actualizado.',
      variables: [
        { symbol: 'N', description: 'Factor de replicación total (típico: 3 o 5).' },
        { symbol: 'W', description: 'Nodos que deben confirmar una escritura para considerarla exitosa.' },
        { symbol: 'R', description: 'Nodos consultados en cada lectura (se elige el valor con versión más reciente).' },
      ],
      insight:
        '¡Matiz crucial de DDIA (Kleppmann)! W+R>N por sí solo NO garantiza linearizability estricta si hay escrituras concurrentes, sloppy quorums o un nodo recién recuperado sin read-repair; es una condición necesaria pero hay edge cases sutiles.',
    },
    {
      id: 'btree-depth',
      name: 'Altura Logarítmica de un B+Tree',
      latex: 'h \\approx \\lceil \\log_{B}(N_{\\text{keys}}) \\rceil',
      meaning:
        'Con un factor de ramificación B típico de 500 claves por página de 4–16KB, un árbol de apenas 4 niveles indexa hasta 500⁴ = 62.500 millones de registros.',
      variables: [
        { symbol: 'B', description: 'Factor de ramificación (número de punteros por página de disco).' },
        { symbol: 'N_{keys}', description: 'Cantidad total de registros indexados.' },
        { symbol: 'h', description: 'Número máximo de saltos de página (los niveles superiores residen siempre en buffer pool RAM).' },
      ],
      insight:
        'Por eso una consulta indexada por B-Tree en PostgreSQL sobre 500 millones de filas sigue tardando milisegundos (1–2 lecturas de disco reales), mientras que un OFFSET 1000000 escanea y descarta un millón de entradas.',
    },
  ],
  poeChallenges: [
    {
      id: 'poe-db-1',
      title: '¿Cuándo se rompe la lectura fresca en Quorums (W + R <= N)?',
      setup:
        'Abre el laboratorio 3D en modo "Replicación & Quorums", fija N = 5 réplicas, W = 2, R = 2 (W+R = 4 <= 5) y pulsa "Escribir nueva versión + Leer".',
      predictQuestion:
        'Con N = 5, W = 2 y R = 2, ¿puede el cliente recibir una versión OBSOLETA inmediatamente después de que la escritura fue confirmada como exitosa?',
      options: [
        'No, porque al menos 2 nodos ya tienen la nueva versión.',
        'Sí: los 2 nodos consultados por R pueden ser completamente disjuntos de los 2 nodos escritos por W, devolviendo un Stale Read silencioso.',
        'No, el clúster rechaza la lectura con error HTTP 500.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Configura N=5, W=2, R=2 en el visor 3D y lanza varias operaciones Write+Read. Observa cómo los anillos verdes (W) y cian (R) no siempre se interceptan. Luego sube a W=3, R=3 (W+R=6 > 5) y verifica el solapamiento garantizado.',
      explanation:
        'Por el principio del palomar, solo cuando W + R > N se garantiza intersección no vacía entre el subconjunto de escritura y el de lectura. Con N=5, W=3, R=3 toleras 2 nodos caídos manteniendo solapamiento.',
    },
    {
      id: 'poe-db-2',
      title: 'LSM-Tree: Escritura rápida hoy, compactación mañana',
      setup:
        'Cambia el laboratorio 3D al modo "Motor LSM-Tree vs B-Tree", activa "Tráfico Write-Heavy" y observa cómo se llena la MemTable y se vuelcan SSTables L0 → L1 → L2.',
      predictQuestion:
        '¿Por qué un LSM-Tree absorbe ráfagas de escrituras aleatorias mucho más rápido que un B-Tree tradicional, y cuál es el precio que paga después?',
      options: [
        'Porque el LSM-Tree no escribe nada a disco hasta el cierre del servidor.',
        'Porque convierte escrituras aleatorias en append secuencial (WAL + MemTable en RAM), pagando después amplificación de I/O durante la Compaction y mayor trabajo de lectura entre múltiples SSTables (mitigado por Bloom Filters).',
        'Porque el LSM-Tree no soporta claves primarias.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Ejecuta escrituras rápidas en la vista LSM-Tree 3D y activa "Disparar Compactación" para observar cómo los bloques L0 se fusionan en capas L1/L2 más compactas eliminando claves duplicadas.',
      explanation:
        'Es el trade-off clásico de la Conjetura RUM: LSM-Trees maximizan Write Throughput secuencial a costa de Read Amplification (mitigada con Bloom Filters) y picos de I/O durante la compactación.',
    },
  ],
  deepDiveSections: [
    {
      title: '1. B+Trees vs LSM-Trees bajo el capó (DDIA Cap. 3)',
      paragraphs: [
        'En un B+Tree (PostgreSQL, MySQL InnoDB), el disco se divide en páginas de tamaño fijo (8KB en Postgres, 16KB en InnoDB). Actualizar una fila sobreescribe la página in-place y registra primero el cambio en el WAL para recuperación ante fallos. Si una página se llena, se divide (page split). Su fortaleza es la predictibilidad de lecturas y el bloqueo por rangos (transacciones ACID), pero sufre amplificación de escritura en cargas de inserciones aleatorias masivas (por ejemplo UUIDv4 aleatorios como clave primaria en InnoDB fragmentan páginas y destruyen el buffer pool; usa UUIDv7 o ULID ordenables por tiempo!).',
        'En un LSM-Tree (RocksDB, Cassandra, ScyllaDB, Pebble), toda mutación se añade secuencialmente al WAL y se ordena en una estructura en memoria (MemTable, p. ej. Red-Black Tree o SkipList). Al superar un umbral, se vuelca como archivo inmutable ordenado (SSTable) en nivel L0. Un hilo de fondo fusiona SSTables (Size-Tiered o Leveled Compaction). Para evitar buscar en todos los SSTables cuando una clave no existe, cada SSTable incluye un Bloom Filter en RAM.',
      ],
    },
    {
      title: '2. Replicación y las 3 garantías clave frente al Replication Lag',
      paragraphs: [
        'La replicación síncrona completa detiene toda escritura si una sola réplica falla o sufre latencia. Por ello, la gran mayoría de bases de datos en producción usan replicación asíncrona o semi-síncrona (1 réplica sync + N réplicas async). Esto genera replication lag (normalmente milisegundos, pero segundos o minutos durante picos).',
      ],
      bulletPoints: [
        'Read-Your-Writes: tras escribir, enrutar las lecturas del propio usuario al líder durante una ventana de tiempo (o pasar un LSN/timestamp mínimo y esperar a que la réplica alcance ese offset).',
        'Monotonic Reads: evitar que un usuario vea el tiempo "retroceder" al leer primero de una réplica fresca y luego de una rezagada. Solución: enrutar cada usuario consistentemente a la misma réplica (sticky replica).',
        'Consistent Prefix Reads: en bases shardeadas, garantizar que una respuesta no aparezca antes de la pregunta que la causó (causalidad).',
      ],
    },
    {
      title: '3. Sharding, Celebrity Problem e Índices Secundarios',
      paragraphs: [
        'Shardar por rango (ej. IDs 1–1M en Shard 1) facilita range queries pero genera hot spots si los IDs crecen con el tiempo. Shardar por hash distribuye escrituras uniformemente, pero destruye las consultas por rango (scatter-gather a todos los shards).',
        'Incluso con hash sharding, una clave ultra-popular (un canal gigante de Discord o un influencer) satura un único shard. La solución es compuestas de clave (p. ej. (channel_id, bucket_10_days) en Discord) o key salting (añadir sufijo aleatorio 0..K al escribir y leer de K particiones al consultar). Recuerda además evitar shardar prematuramente: un PostgreSQL moderno bien indexado y particionado localmente maneja terabytes y decenas de miles de TPS antes de necesitar sharding distribuido.',
      ],
    },
  ],
  tradeoffMatrix: {
    title: 'B+Tree vs LSM-Tree: Decisión de Motor de Almacenamiento',
    rows: [
      {
        option: 'B+Tree (PostgreSQL, MySQL InnoDB)',
        mechanism: 'Páginas mutables in-place + Buffer Pool + WAL.',
        strengths: 'Latencia de lectura predecible (sin compactación pesada), cada clave existe en 1 solo lugar (ideal para locks y ACID).',
        weaknesses: 'Mayor amplificación de escritura en inserts aleatorios; fragmentación de páginas con UUIDv4.',
        whenToUse: 'Sistemas OLTP generales, finanzas, e-commerce, cargas mixtas o read-heavy con joins/transacciones.',
      },
      {
        option: 'LSM-Tree (RocksDB, ScyllaDB, Cassandra)',
        mechanism: 'WAL + MemTable → SSTables inmutables + Bloom Filters + Compaction.',
        strengths: 'Throughput de escritura secuencial altísimo; mejor compresión en disco (sin huecos de páginas).',
        weaknesses: 'Picos de latencia p99 durante compactación; lecturas pueden tocar varios SSTables si hay misses.',
        whenToUse: 'Series temporales, mensajería masiva, telemetría, logs, cargas intensivas en escritura (write-heavy).',
      },
    ],
  },
  codeExamples: [
    {
      title: 'Keyset Pagination vs OFFSET (y Partition Key compuesta estilo Discord)',
      language: 'sql',
      caption: 'Evita OFFSET en tablas grandes (O(N)) y usa claves compuestas acotadas por bucket temporal para prevenir particiones ilimitadas.',
      code: `-- ANTI-PATRÓN: escanea y descarta 1.000.000 de filas cada vez
SELECT id, body, created_at FROM messages
WHERE channel_id = $1
ORDER BY id DESC
LIMIT 50 OFFSET 1000000;

-- PATRÓN PRODUCCIÓN: Keyset / Cursor Pagination usando el índice B-Tree en O(log N)
SELECT id, body, created_at FROM messages
WHERE channel_id = $1
  AND id < $2 -- último snowflake/UUIDv7 visto por el cliente
ORDER BY id DESC
LIMIT 50;

-- Clave de partición compuesta inspirada en Discord (channel_id + bucket temporal de 10 días)
-- Limita el tamaño máximo de cada partición evitando hot partitions infinitas
CREATE TABLE channel_messages (
  channel_id BIGINT,
  bucket INT,              -- floor(timestamp / 10_days)
  message_id BIGINT,       -- Snowflake ordenable por tiempo
  author_id BIGINT,
  content TEXT,
  PRIMARY KEY ((channel_id, bucket), message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);`,
    },
  ],
  realWorldCases: [
    {
      company: 'Discord',
      title: 'How Discord Stores Trillions of Messages (Cassandra → ScyllaDB + Rust Data Services)',
      context: 'Almacenamiento de billones de mensajes en canales con tamaños extremadamente desiguales (desde chats de 2 personas hasta servidores con cientos de miles de usuarios activos).',
      problem: 'Su clúster de 177 nodos Cassandra (JVM) sufría pausas impredecibles de Garbage Collector, compactaciones pesadas y "hot partitions" cuando miles de usuarios abrían simultáneamente el mismo canal gigante.',
      architectureSolution:
        'Migraron a 72 nodos de ScyllaDB (compatible con Cassandra pero escrito en C++ con arquitectura thread-per-core sin GC) e intercalaron Data Services en Rust que realizan Request Coalescing (si 1.000 usuarios piden los últimos mensajes del mismo canal al mismo milisegundo, solo se ejecuta 1 lectura contra ScyllaDB).',
      verifiedImpact:
        'Redujeron el clúster de 177 a 72 nodos, bajando la latencia p99 histórica de lectura de 40–125ms a ~15ms y de escritura de 5–70ms a ~5ms de forma estable.',
      sourceId: 'discord-trillions',
    },
  ],
  agentAudit: {
    id: 'audit-storage',
    title: 'Audita al Agente IA: Esquema Shardeado y Lecturas de Pedidos',
    context:
      'Un agente propuso la arquitectura de base de datos para escalar una tabla de pedidos (orders) con 500 millones de registros y alta frecuencia de creación.',
    agentPrompt: 'Diseña el sharding de orders, la lectura desde réplicas y la API paginada de historial.',
    proposalLanguage: 'typescript',
    agentProposalCode: `// 1. Estrategia de sharding propuesta por el agente:
// Shard 1: orders 2024, Shard 2: orders 2025, Shard 3: orders 2026 (range por created_at)
// Primary Key: id UUID (gen_random_uuid() -> UUIDv4)

// 2. Endpoint de creación y redirección inmediata al detalle:
export async function createOrder(req: Request, res: Response) {
  const order = await primaryDb.insertOrder(req.body);
  return res.status(201).json({ id: order.id });
}

export async function getOrder(req: Request, res: Response) {
  // Siempre envía todos los GET a la réplica asíncrona de lectura
  const order = await asyncReadReplica.findOrderById(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  return res.json(order);
}

// 3. Historial paginado:
// SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20 OFFSET $2`,
    flaws: [
      {
        id: 'db-flaw-hot-shard',
        label: 'Sharding por año (created_at) crea un Hot Partition absoluto: el 100% de las escrituras actuales golpea únicamente el último shard',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Los shards de años anteriores quedan prácticamente congelados mientras el shard del año en curso absorbe todo el tráfico de inserciones y actualizaciones recientes. Mejor shardar por hash(user_id) o tenant_id si las queries filtran por usuario.',
      },
      {
        id: 'db-flaw-read-your-writes',
        label: 'Violación de Read-Your-Writes: getOrder consulta la réplica asíncrona inmediatamente tras createOrder devolviendo 404 fantasmas',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Si el replication lag es de 150ms y el frontend redirige al usuario a /orders/{id} a los 20ms del POST, recibirá un 404 falso. Solución: leer del primario tras escritura propia (sticky session / ventana temporal), retornar el objeto completo en el POST o verificar LSN.',
      },
      {
        id: 'db-flaw-offset',
        label: 'Paginación con OFFSET degrada linealmente O(N) en páginas profundas y produce duplicados/saltos con nuevas inserciones',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'OFFSET obliga al motor a recorrer y descartar filas anteriores. Usa Keyset/Cursor pagination sobre (created_at, id) o UUIDv7.',
      },
      {
        id: 'db-flaw-uuidv4',
        label: 'UUIDv4 aleatorio como clave primaria B-Tree genera alta fragmentación de páginas y cache misses en el Buffer Pool',
        severity: 'medium',
        isRealFlaw: true,
        explanation:
          'Cada inserción UUIDv4 apunta a una página aleatoria del B-Tree causando page splits frecuentes y baja localidad. UUIDv7 (monotónico por tiempo) preserva la unicidad global con inserciones secuenciales eficientes.',
      },
      {
        id: 'db-distractor-replica',
        label: 'Las réplicas de lectura en PostgreSQL no pueden servir consultas SELECT mientras el primario recibe INSERTs',
        severity: 'medium',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor): Las Hot Standby replicas de PostgreSQL sirven lecturas concurrentemente mediante MVCC mientras aplican el stream WAL del primario.',
      },
    ],
    referenceArchitecture:
      'Si realmente se requiere sharding, particionar por hash(user_id) con PK UUIDv7 (manteniendo los pedidos de un usuario co-localizados), garantizar Read-Your-Writes enrutando lecturas post-write al primario o devolviendo el recurso en el 201, y reemplazar OFFSET por Cursor Pagination.',
    referenceCode: `// 1. Sharding co-localizado por user_id + UUIDv7 ordenable
// 2. Read-your-writes: si el usuario escribió hace < 5s (cookie/header LSN), leer del primario
export async function getOrder(req: AuthRequest, res: Response) {
  const mustReadPrimary = req.cookies?.lastWriteTs && Date.now() - Number(req.cookies.lastWriteTs) < 5000;
  const db = mustReadPrimary ? primaryDb : asyncReadReplica;
  const order = await db.findOrderById(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  return res.json(order);
}`,
    staffTakeaway:
      'Desconfía siempre de: (1) sharding por timestamp, (2) GET inmediato sobre read replica sin estrategia Read-Your-Writes, (3) OFFSET en tablas de millones de filas y (4) UUIDv4 en índices clustered B-Tree.',
  },
  quiz: [
    {
      id: 'q-db-1',
      bloomLevel: 'Aplicar',
      prompt:
        'Operas un almacén estilo Dynamo con N = 3 réplicas. Si el equipo elige W = 1 (para escrituras ultrarrápidas) y R = 2, ¿qué ocurre con la garantía de quorum?',
      options: [
        'Se cumple W + R > N (1 + 2 = 3 > 3), garantizando lecturas frescas.',
        'NO se cumple W + R > N (1 + 2 = 3, no es estrictamente mayor que 3); el lector puede consultar exactamente los 2 nodos que aún no recibieron la escritura, leyendo datos obsoletos.',
        'El sistema no puede aceptar ninguna escritura.',
        'Se convierte automáticamente en consenso Raft.',
      ],
      correctIndex: 1,
      explanation:
        'Para garantizar solapamiento en el conjunto de N=3 réplicas se requiere estrictamente W + R > 3 (p. ej. W=2, R=2 o W=1, R=3). Con W=1 y R=2, existe 1/3 de probabilidad de leer exactamente los 2 nodos desactualizados.',
      sourceId: 'kleppmann-ddia',
    },
    {
      id: 'q-db-2',
      bloomLevel: 'Analizar',
      prompt:
        '¿Por qué los motores basados en LSM-Tree incluyen un Bloom Filter asociado a cada SSTable en memoria?',
      options: [
        'Para ordenar alfabéticamente las filas antes de guardarlas.',
        'Para descartar en O(1) los SSTables que definitivamente NO contienen una clave buscada, evitando múltiples lecturas costosas a disco especialmente cuando la clave no existe.',
        'Para reemplazar por completo el Write-Ahead Log.',
        'Para ejecutar transacciones distribuidas 2PC.',
      ],
      correctIndex: 1,
      explanation:
        'En un LSM-Tree una clave inexistente obligaría a revisar MemTable y cada nivel de SSTables hasta el más antiguo. Un Bloom Filter garantiza cero falsos negativos: si dice "no está", se salta ese archivo sin tocar disco.',
      sourceId: 'kleppmann-ddia',
    },
    {
      id: 'q-db-3',
      bloomLevel: 'Evaluar',
      prompt:
        'En el caso verificado de Discord ("How Discord Stores Trillions of Messages"), ¿qué dos decisiones técnicas clave eliminaron los picos de latencia p99 de >100ms?',
      options: [
        'Cambiar a SQLite en un solo servidor y desactivar índices.',
        'Migrar de Cassandra (JVM con pausas de GC) a ScyllaDB (C++ thread-per-core) y añadir Data Services en Rust con Request Coalescing para hot partitions.',
        'Eliminar el particionamiento por bucket temporal y guardar todo el historial de cada canal en una única fila.',
        'Usar replicación síncrona global en 5 continentes.',
      ],
      correctIndex: 1,
      explanation:
        'Discord combinó la eliminación de pausas JVM GC (Cassandra → ScyllaDB) con Request Coalescing en Rust para evitar que miles de usuarios leyendo simultáneamente un canal viral saturaran la misma partición.',
      sourceId: 'discord-trillions',
    },
  ],
  flashcards: [
    {
      id: 'fc-db-1',
      moduleId: 'storage-replication',
      front: '¿Cuál es el trade-off principal entre un motor B+Tree y un LSM-Tree?',
      back: 'B+Tree ofrece lecturas predecibles y 1 única copia por clave (ideal para ACID/locks), pero mayor amplificación de escritura aleatoria. LSM-Tree ofrece escrituras secuenciales masivas y mejor compresión, a costa de compactación en segundo plano y mayor trabajo de lectura.',
      whyItMatters: 'Determina por qué PostgreSQL brilla en OLTP general y RocksDB/ScyllaDB brillan en ingesta write-heavy masiva.',
      tags: ['storage', 'btree', 'lsm'],
    },
    {
      id: 'fc-db-2',
      moduleId: 'storage-replication',
      front: '¿Por qué es un error grave shardar una tabla transaccional por created_at?',
      back: 'Porque todas las inserciones nuevas tienen el timestamp actual y golpean exclusivamente el último shard (Hot Partition), dejando los shards históricos inactivos para escrituras.',
      whyItMatters: 'Un error común en propuestas de sharding que anula todo el beneficio de escalar escrituras.',
      tags: ['sharding', 'hot-partition'],
    },
    {
      id: 'fc-db-3',
      moduleId: 'storage-replication',
      front: '¿Qué es Read-Your-Writes Consistency y cómo suele romperse en producción?',
      back: 'Garantiza que un usuario vea de inmediato sus propios cambios. Se rompe cuando el POST escribe al primario y el GET siguiente lee de una réplica asíncrona con replication lag.',
      whyItMatters: 'Causa bugs difíciles de reproducir en local (donde no hay lag) pero constantes bajo carga real.',
      tags: ['replicacion', 'consistencia'],
    },
  ],
  sourceIds: ['kleppmann-ddia', 'discord-trillions'],
};
