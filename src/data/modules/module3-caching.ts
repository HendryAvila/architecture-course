import { CourseModule } from '../../types/course';

export const module3Caching: CourseModule = {
  id: 'caching-stampede',
  number: 3,
  slug: 'caching-stampede',
  title: 'Estrategias de Caché, Jerarquías & Stampede Protection',
  subtitle: 'Cache-Aside vs Write-Through, Leases de Meta, Singleflight, Bloom Filters y cómo un 4% de caída en Hit Rate multiplica por 5× la carga en DB.',
  pillar: 'data',
  level: 'Sistemas de Datos',
  estimatedMinutes: 55,
  labId: 'caching-stampede',
  accentHex: '#10b981',
  bloomObjectives: [
    'Calcular el impacto no lineal del cache hit ratio sobre la latencia efectiva y la carga real en la base de datos.',
    'Prevenir y mitigar Cache Stampede (Thundering Herd), Cache Penetration y Cache Avalanche mediante Singleflight, TTL Jitter, XFetch y Bloom Filters.',
    'Analizar condiciones de carrera de stale-set en Cache-Aside y explicar cómo el patrón Leases (Meta/Facebook Memcache) las resuelve.',
    'Auditar implementaciones de caché generadas por agentes IA detectando TTLs sincronizados, valores ilimitados y escrituras fuera de orden.',
  ],
  hookQuestion:
    'Si tu caché tiene un hit rate de 99% y baja "solo" al 95%, ¿por qué la carga sobre tu base de datos PostgreSQL NO sube un 4%, sino que se multiplica por 5× (500%)?',
  mentalModel: [
    'La caché no es una base de datos barata: es un atajo probabilístico cuya eficacia obedece distribuciones de ley de potencia (Zipf: el 20% de las claves recibe el 80%+ del tráfico). Si operas con un 99% hit rate, solo el 1% de las lecturas golpea la DB. Al caer al 95%, el miss rate sube del 1% al 5% — ¡5 veces más tráfico instantáneo contra el recurso más lento del sistema!',
    'Casi todos los incidentes graves de caché ocurren en el momento del fallo (miss) o la invalidación: cuando una hot key expira y 500 peticiones simultáneas atraviesan la caché hacia la DB (Stampede), o cuando dos escrituras concurrentes actualizan DB y caché en orden inverso dejando datos obsoletos durante horas.',
    'Una arquitectura madura protege la caché en capas (L1 en proceso para hot keys extremas → L2 Redis distribuido → DB) y siempre combina TTL con Jitter + Coalescing (Singleflight) + Invalidación deliberada.',
  ],
  vocabulary: [
    {
      term: 'Cache Stampede (Thundering Herd)',
      definition:
        'Avalancha simultánea de cientos de peticiones a la base de datos cuando una clave muy popular (hot key) expira o es evictada.',
      pitfall:
        'Un TTL uniforme sin jitter (ej. 3600s al cargar el catálogo al inicio) garantiza que miles de claves expiren en el mismo segundo.',
    },
    {
      term: 'Singleflight / Request Coalescing',
      definition:
        'Patrón que agrupa peticiones concurrentes para la misma clave en una sola consulta a la DB y comparte el resultado con todos los llamadores en espera.',
      pitfall:
        'Sin timeout en la llamada líder del singleflight, una consulta colgada puede bloquear a todos los llamadores coalescidos.',
    },
    {
      term: 'Cache Penetration',
      definition:
        'Tráfico malicioso o erróneo solicitando continuamente IDs que NO existen ni en caché ni en DB, causando 100% de cache misses directos a la base de datos.',
      pitfall:
        'Se mitiga con Negative Caching (cachear el "NOT_FOUND" con TTL corto, ej. 30–60s) y/o un Bloom Filter delante de la capa de lectura.',
    },
    {
      term: 'Memcache Leases (Meta NSDI 2013)',
      definition:
        'Token de 64 bits que el servidor de caché entrega a un cliente en un miss; si ocurre una invalidación (delete) antes del set, el token se invalida y el set obsoleto es rechazado.',
      pitfall:
        'En Cache-Aside ingenuo (DB update + cache delete), un lector lento puede leer datos viejos antes del update y escribirlos en caché después del delete, envenenando la caché hasta que venza el TTL.',
    },
  ],
  formulas: [
    {
      id: 'effective-cache-latency',
      name: 'Latencia Efectiva y Amplificación de Misses',
      latex: 'T_{\\text{eff}} = h \\cdot T_{\\text{cache}} + (1 - h) \\cdot T_{\\text{db}}, \\quad \\lambda_{\\text{db}} = (1 - h) \\cdot \\lambda_{\\text{total}}',
      meaning:
        'La latencia promedio combina hits rápidos y misses lentos; la carga real sobre la base de datos es estrictamente proporcional al miss rate (1 - h).',
      variables: [
        { symbol: 'h', description: 'Hit ratio (0 a 1, ej. 0.99 = 99%).' },
        { symbol: 'T_cache', description: 'Latencia de lectura en caché (ej. 1 ms).' },
        { symbol: 'T_db', description: 'Latencia de lectura en DB (ej. 50 ms).' },
        { symbol: '\\lambda_db', description: 'Consultas por segundo que realmente golpean la base de datos.' },
      ],
      insight:
        'Con λ = 20.000 req/s: al 99% hit rate, la DB recibe 200 QPS (cómodo). Al 95% hit rate, la DB recibe 1.000 QPS (5×) y T_eff pasa de 1.49ms a 3.45ms... hasta que la DB entra en cola y T_db se dispara a 500ms!',
    },
    {
      id: 'xfetch-formula',
      name: 'Probabilistic Early Expiration (Algoritmo XFetch)',
      latex: 't_{\\text{now}} - \\Delta \\cdot \\beta \\cdot \\ln(\\text{rand}(0, 1)) \\ge t_{\\text{expiry}}',
      meaning:
        'Permite que un lector recompute proactivamente una clave ANTES de que expire con probabilidad creciente conforme se acerca el vencimiento y mayor es el costo de cómputo Δ.',
      variables: [
        { symbol: '\\Delta', description: 'Tiempo que tomó recomputar el valor en el último miss.' },
        { symbol: '\\beta', description: 'Factor de agresividad (> 1 recomputa antes; típico = 1.0).' },
        { symbol: 't_{expiry}', description: 'Timestamp de expiración lógica de la clave.' },
      ],
      insight:
        'Evita locks distribuidos pesados: al acercarse al TTL, estadísticamente 1 lector refresca el valor mientras los demás siguen sirviendo el valor caliente sin espera.',
    },
  ],
  poeChallenges: [
    {
      id: 'poe-cache-1',
      title: 'Anatomía de un Cache Stampede sobre una Hot Key',
      setup:
        'En el laboratorio 3D de caché, mantén "Singleflight + Jitter" DESACTIVADO, configura Hit Rate alto (92%) y pulsa "Expirar Hot Key (Stampede!)".',
      predictQuestion:
        '¿Qué sucede en la capa de Base de Datos durante los 2 segundos siguientes a la expiración de la clave caliente?',
      options: [
        'Solo 1 petición va a la DB y las demás esperan automáticamente en Redis.',
        'Decenas de peticiones concurrentes fallan simultáneamente en L2 y saturan la DB en paralelo (picos rojos + sobrecarga térmica), recomputando la misma query una y otra vez.',
        'Redis devuelve automáticamente el valor expirado para siempre.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Pulsa "Expirar Hot Key (Stampede!)" sin protección y observa el tsunami de paquetes rojos cruzar L2 hacia la DB (haciendo disparar la temperatura/carga de la DB). Luego activa "Singleflight + Jitter" y repite el botón.',
      explanation:
        'Sin coalescing (Singleflight / Leases), cada worker que ve un miss en la hot key lanza su propia consulta SQL idéntica. Con Singleflight, solo 1 paquete líder cruza a la DB mientras el resto espera en L2 y recibe la respuesta compartida.',
    },
    {
      id: 'poe-cache-2',
      title: 'Riesgo oculto de Write-Behind (Write-Back)',
      setup:
        'Cambia la estrategia del laboratorio 3D a "Write-Behind" y observa la latencia de escritura frente a "Write-Through"; luego simula un fallo del nodo L2.',
      predictQuestion:
        '¿Cuál es el trade-off central de Write-Behind (escribir primero en caché, confirmar al cliente y volcar asíncronamente a DB)?',
      options: [
        'Ofrece consistencia fuerte ACID sin latencia de escritura.',
        'Minimiza latencia de escritura y agrupa writes (batching), pero cualquier caída del nodo de caché antes del flush provoca PÉRDIDA definitiva de datos ya confirmados al cliente.',
        'Impide leer datos recién escritos desde la caché.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Alterna entre Cache-Aside, Write-Through y Write-Behind en el visor 3D observando las rutas de escritura cian/ámbar y la ventana de datos "dirty" pendientes de flush.',
      explanation:
        'Write-Behind solo es aceptable para datos donde perder los últimos segundos es tolerable (ej. contadores de vistas, métricas no financieras) o cuando la caché cuenta con replicación síncrona y WAL duradero.',
    },
  ],
  deepDiveSections: [
    {
      title: '1. La Race Condition clásica de Cache-Aside y los Leases de Facebook',
      paragraphs: [
        'Incluso cuando sigues la regla clásica de "actualizar primero la DB y luego INVALIDAR (delete) la caché" (en vez de hacer cache.set después de DB update), todavía existe una condición de carrera sutil bajo alta concurrencia:',
        'Imagina este orden exacto: (1) Lector A sufre cache miss y lee v1 desde DB; (2) Escritor B actualiza DB a v2 y ejecuta DELETE key en Redis; (3) Lector A (retrasado por GC o red) finalmente ejecuta SET key = v1 en Redis. Resultado: la caché queda congelada con el valor viejo v1 hasta que expire el TTL.',
        'En el paper "Scaling Memcache at Facebook" (NSDI 2013), Meta resolvió dos problemas de un golpe mediante Leases: al ocurrir un miss, Memcache emite un token único (lease). Si un DELETE llega antes del SET de A, el lease se invalida y el SET obsoleto de A se descarta silenciosamente. Además, Memcache limita la frecuencia de emisión de leases por clave (cada 10ms) para frenar el thundering herd.',
      ],
    },
    {
      title: '2. Políticas de Evicción modernas: por qué LRU puro no basta',
      paragraphs: [
        'LRU (Least Recently Used) parece ideal, pero falla ante "scans" únicos: si un proceso batch recorre 10 millones de registros una sola vez, LRU expulsa tus claves verdaderamente calientes contaminando toda la caché.',
        'LFU (Least Frequently Used) retiene claves históricamente populares aunque ya hayan pasado de moda. Las cachés modernas de alto rendimiento (como Caffeine en JVM o Redis LFU con decay) usan W-TinyLFU (combinando un pequeño filtro LRU de admisión con un Count-Min Sketch probabilístico de frecuencia con decaimiento temporal) o S3-FIFO, logrando mayores hit ratios con mínima sobrecarga de memoria.',
      ],
      bulletPoints: [
        'Hot Key extrema: si una sola clave en Redis recibe 150.000 req/s (ej. perfil de celebridad), satura el único shard/hilo dueño de esa clave. Solución: caché L1 local de TTL ultracorto (1–5s) en los nodos de API o replicación con sufijo aleatorio key#0..key#N.',
        'Siempre pon maxmemory + política de evicción explícita (allkeys-lru o allkeys-lfu) en Redis para evitar errores OOM en producción.',
      ],
    },
  ],
  tradeoffMatrix: {
    title: 'Patrones de Lectura y Escritura en Caché',
    rows: [
      {
        option: 'Cache-Aside (Lazy Loading)',
        mechanism: 'App lee caché; en miss lee DB y rellena caché. En write: escribe DB y borra clave.',
        strengths: 'Solo cachea lo que realmente se lee; resiliente si la caché cae (degrada a DB).',
        weaknesses: 'Penalización de miss inicial; posible ventana breve de stale data bajo concurrencia extrema.',
        whenToUse: 'Caso general para el 85% de workloads read-heavy (catálogos, perfiles, feeds).',
      },
      {
        option: 'Write-Through',
        mechanism: 'Cada escritura pasa por la capa de caché y actualiza síncronamente caché + DB.',
        strengths: 'Caché siempre fresca tras escrituras; lecturas inmediatas consistentes.',
        weaknesses: 'Mayor latencia en writes; llena la RAM con datos escritos que tal vez nunca se lean.',
        whenToUse: 'Datos críticos que se leen inmediatamente después de escribirse con baja tolerancia a staleness.',
      },
      {
        option: 'Write-Behind (Write-Back)',
        mechanism: 'Escribe en caché, responde OK y sincroniza en lote (async) hacia DB.',
        strengths: 'Escrituras ultrarrápidas y absorción/coalescing de picos de escritura.',
        weaknesses: 'Riesgo de pérdida de datos si el nodo de caché cae antes de volcar a DB.',
        whenToUse: 'Contadores de vistas, telemetría, likes, sesiones efímeras (nunca saldos bancarios).',
      },
      {
        option: 'L1 Local + L2 Distribuida',
        mechanism: 'Caché en RAM local (TTL 2–10s) delante de Redis compartido.',
        strengths: 'Latencia en nanosegundos, elimina cuellos de botella de red y hot keys en Redis.',
        weaknesses: 'Inconsistencia temporal entre réplicas (requiere Pub/Sub de invalidación o TTL muy corto).',
        whenToUse: 'Configuraciones globales, feature flags, claves ultra-calientes (Zipf extremo).',
      },
    ],
  },
  codeExamples: [
    {
      title: 'Singleflight + Negative Caching + TTL Jitter (TypeScript Producción)',
      language: 'typescript',
      caption: 'Coalesce peticiones concurrentes en vuelo, protege contra Cache Penetration y evita expiraciones sincronizadas.',
      code: `const NOT_FOUND_SENTINEL = '__NULL__';
const inflight = new Map<string, Promise<Product | null>>();

function jitteredTtl(baseSeconds: number, spreadRatio = 0.2): number {
  const delta = baseSeconds * spreadRatio;
  return Math.round(baseSeconds + (Math.random() * 2 - 1) * delta);
}

export async function getProductCached(id: string): Promise<Product | null> {
  const key = \`product:v2:\${id}\`;
  const cached = await redis.get(key);
  if (cached !== null) {
    return cached === NOT_FOUND_SENTINEL ? null : JSON.parse(cached);
  }

  // Singleflight: una sola promesa activa por clave dentro del proceso
  let promise = inflight.get(key);
  if (!promise) {
    promise = (async () => {
      try {
        const product = await db.products.findById(id);
        if (!product) {
          // Negative caching corto para frenar Cache Penetration
          await redis.set(key, NOT_FOUND_SENTINEL, 'EX', jitteredTtl(45));
          return null;
        }
        await redis.set(key, JSON.stringify(product), 'EX', jitteredTtl(300));
        return product;
      } finally {
        inflight.delete(key);
      }
    })();
    inflight.set(key, promise);
  }
  return promise;
}`,
    },
  ],
  realWorldCases: [
    {
      company: 'Meta / Facebook',
      title: 'Scaling Memcache at Facebook (NSDI 2013)',
      context: 'Miles de millones de lecturas por segundo respaldando el grafo social donde las lecturas superan 100:1 a las escrituras.',
      problem: 'Los miss storms en claves populares (thundering herd), las escrituras obsoletas (stale sets) y las fallas de nodos de caché amenazaban con derrumbar los shards de MySQL.',
      architectureSolution:
        'Introdujeron Leases (tokens de 64 bits para prevenir stale sets y limitar misses simultáneos), Gutter pools (nodos de respaldo ante fallos de servidores de caché para no saturar MySQL) e invalidación regional coordinada vía Mcrouter y tailing del binlog de MySQL.',
      verifiedImpact:
        'Redujo el pico de queries hacia MySQL durante miss storms de 17.000/s a ~1.300/s en sus benchmarks de producción publicados.',
      sourceId: 'facebook-memcache',
    },
  ],
  agentAudit: {
    id: 'audit-caching',
    title: 'Audita al Agente IA: Capa de Caché Redis para Catálogo de Productos',
    context:
      'Un agente implementó caché en Redis para el endpoint GET /products/:id y PUT /products/:id de un marketplace con 40.000 req/s.',
    agentPrompt: 'Agrega caché en Redis para acelerar lecturas de productos y mantenerla actualizada al editar.',
    proposalLanguage: 'typescript',
    agentProposalCode: `// Al arrancar el servicio: precargar 50.000 productos con TTL fijo
async function warmCache() {
  const all = await db.query('SELECT * FROM products LIMIT 50000');
  for (const p of all) {
    await redis.set(\`product:\${p.id}\`, JSON.stringify(p), 'EX', 3600);
  }
}

export async function getProduct(id: string) {
  const hit = await redis.get(\`product:\${id}\`);
  if (hit) return JSON.parse(hit);
  const p = await db.findProduct(id);
  if (p) await redis.set(\`product:\${id}\`, JSON.stringify(p), 'EX', 3600);
  return p;
}

export async function updateProduct(id: string, data: ProductPatch) {
  const updated = await db.updateProduct(id, data);
  await redis.set(\`product:\${id}\`, JSON.stringify(updated), 'EX', 3600);
  return updated;
}`,
    flaws: [
      {
        id: 'ca-flaw-avalanche',
        label: 'Cache Avalanche programada: warmCache() fija exactamente EX 3600 sin jitter para 50.000 claves a la vez',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Exactamente una hora después del despliegue, las 50.000 claves expirarán simultáneamente disparando una avalancha de misses contra la base de datos. Debe agregarse TTL jitter (±15–25%).',
      },
      {
        id: 'ca-flaw-stale-race',
        label: 'updateProduct hace cache.set() en vez de invalidación (delete), exponiendo a escrituras concurrentes fuera de orden',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Si Tx1 actualiza DB (precio=10) y Tx2 actualiza DB (precio=20), pero la llamada redis.set de Tx1 llega después de Tx2 por latencia de red, Redis queda con precio=10 mientras la DB tiene 20 durante 1 hora entera. Borrar la clave (o versionarla con timestamps/Lua) evita sobreescrituras ciegas.',
      },
      {
        id: 'ca-flaw-penetration-stampede',
        label: 'Sin Negative Caching ni Singleflight: vulnerable a Cache Penetration (IDs inexistentes) y Stampede en hot keys',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Si un bot o bug solicita millones de IDs inexistentes, getProduct nunca guarda un sentinel en Redis y el 100% golpea la DB. Además, sin singleflight/mutex, expirar un producto viral causa thundering herd.',
      },
      {
        id: 'ca-flaw-unbounded-warm',
        label: 'warmCache() ejecuta 50.000 comandos secuenciales en loop al arrancar (bloquea startup / sin pipeline ni versionado de clave)',
        severity: 'medium',
        isRealFlaw: true,
        explanation:
          '50.000 awaits secuenciales a Redis retrasan el readiness probe de cada nuevo pod (rompiendo auto-scaling) y usar clave sin versión (product:id) provoca fallos de deserialización si el esquema JSON cambia en un rolling deploy.',
      },
      {
        id: 'ca-distractor-json',
        label: 'JSON.stringify está prohibido en Redis porque Redis solo acepta números enteros',
        severity: 'medium',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor): Los strings de Redis son binary-safe hasta 512MB y almacenar JSON serializado (o MessagePack/Protobuf) es una práctica estándar completamente válida.',
      },
    ],
    referenceArchitecture:
      'Eliminar el warmup secuencial bloqueante, versionar claves (product:v2:{id}), aplicar TTL con jitter + Singleflight + Negative Caching para misses nulos, e invalidar (DEL) tras commit en DB (o usar actualización condicional por versión/updated_at en Lua).',
    referenceCode: `export async function updateProduct(id: string, data: ProductPatch) {
  const updated = await db.updateProduct(id, data);
  // Invalidación explícita (y versionado de esquema) para evitar cache.set fuera de orden
  await redis.del(\`product:v2:\${id}\`);
  return updated;
}`,
    staffTakeaway:
      'Al revisar cualquier código con caché, haz siempre estas 4 preguntas: (1) ¿Tiene TTL jitter? (2) ¿Qué pasa si piden 10.000 IDs que no existen? (3) ¿Qué ocurre si dos updates concurrentes corren a la vez? (4) ¿La clave incluye versión de esquema?',
  },
  quiz: [
    {
      id: 'q-ca-1',
      bloomLevel: 'Aplicar',
      prompt:
        'Un sistema atiende 10.000 req/s con Redis (T_cache = 1ms) delante de PostgreSQL (T_db = 40ms). Si el hit rate cae del 98% al 90%, ¿cuál es el nuevo tráfico que golpea a PostgreSQL y la nueva latencia promedio teórica?',
      options: [
        'De 200 QPS a 1.000 QPS (5× más carga en DB); T_eff sube de 1.78ms a 4.9ms (asumiendo DB aún no saturada).',
        'De 200 QPS a 280 QPS (8% más carga en DB); T_eff casi no cambia.',
        'De 9.800 QPS a 9.000 QPS en DB.',
        'La carga en DB baja porque hay menos hits.',
      ],
      correctIndex: 0,
      explanation:
        'Miss rate sube de 2% (0.02 × 10.000 = 200 QPS) a 10% (0.10 × 10.000 = 1.000 QPS → 5×). T_eff(0.98) = 0.98×1 + 0.02×40 = 1.78ms; T_eff(0.90) = 0.90×1 + 0.10×40 = 4.9ms (y en la práctica mucho peor si 1.000 QPS satura la DB).',
      sourceId: 'kleppmann-ddia',
    },
    {
      id: 'q-ca-2',
      bloomLevel: 'Analizar',
      prompt:
        'En el paper "Scaling Memcache at Facebook", ¿qué doble problema resuelven los Leases (tokens de 64 bits emitidos en un cache miss)?',
      options: [
        'Compresión de payloads y encriptación TLS.',
        'Previenen stale sets por carreras entre lectores lentos y escritores (invalidación), y frenan el thundering herd limitando cuántos clientes recomputan la misma clave.',
        'Reemplazan la necesidad de índices B-Tree en MySQL.',
        'Garantizan durabilidad en disco ante cortes de electricidad.',
      ],
      correctIndex: 1,
      explanation:
        'Un DELETE invalida el lease activo impidiendo que un lector rezagado escriba un valor obsoleto; además Memcache solo entrega un nuevo lease por clave cada cierto intervalo (ej. 10ms), coalesciendo el thundering herd.',
      sourceId: 'facebook-memcache',
    },
    {
      id: 'q-ca-3',
      bloomLevel: 'Evaluar',
      prompt:
        'Un atacante lanza 50.000 req/s consultando /users/{random_uuid} con UUIDs aleatorios que nunca han existido. Tu caché Redis tiene 99% libre, pero PostgreSQL cae al 100% CPU. ¿Qué patrón detiene el ataque en la frontera de caché?',
      options: [
        'Aumentar la RAM de Redis de 16GB a 128GB.',
        'Cambiar de LRU a LFU.',
        'Combinar un Bloom Filter (para descartar IDs jamás creados en O(1)) y/o Negative Caching con TTL corto + Rate Limiting.',
        'Activar Write-Through.',
      ],
      correctIndex: 2,
      explanation:
        'Es un ataque clásico de Cache Penetration: si las claves no existen, el caché nunca acierta. Un Bloom Filter alimentado con IDs válidos (sin falsos negativos) descarta UUIDs inexistentes en memoria antes de tocar la DB.',
      sourceId: 'kleppmann-ddia',
    },
  ],
  flashcards: [
    {
      id: 'fc-ca-1',
      moduleId: 'caching-stampede',
      front: '¿Por qué pasar de 99% a 95% de hit rate es tan peligroso para la base de datos?',
      back: 'Porque la carga en DB depende del miss rate (1 - h). Pasar de 1% a 5% de misses multiplica instantáneamente por 5× el tráfico hacia la base de datos.',
      whyItMatters: 'Pequeñas caídas en hit ratio suelen desencadenar fallos en cascada en bases de datos dimensionadas para el caso estable.',
      tags: ['cache', 'latencia', 'matematicas'],
    },
    {
      id: 'fc-ca-2',
      moduleId: 'caching-stampede',
      front: 'Distingue Cache Stampede, Cache Penetration y Cache Avalanche y sus defensas principales.',
      back: 'Stampede: 1 hot key expira y cientos golpean DB → Singleflight/Leases/XFetch. Penetration: consultas a claves inexistentes → Bloom Filter + Negative Caching. Avalanche: muchas claves expiran a la vez o cae el nodo → TTL Jitter + Gutter/Circuit Breaker.',
      whyItMatters: 'Son los tres modos de fallo reales de cualquier capa de caché en producción.',
      tags: ['cache', 'resiliencia'],
    },
    {
      id: 'fc-ca-3',
      moduleId: 'caching-stampede',
      front: '¿Por qué Meta introdujo Leases en Memcached (NSDI 2013)?',
      back: 'Para evitar que un lector lento escriba un valor obsoleto tras una invalidación (stale set) y para throttling de misses concurrentes sobre la misma clave (thundering herd).',
      whyItMatters: 'Demuestra que incluso "DB update + cache delete" tiene una carrera sutil bajo concurrencia real.',
      tags: ['meta', 'memcache', 'concurrencia'],
    },
  ],
  sourceIds: ['facebook-memcache', 'kleppmann-ddia', 'google-sre-book'],
};
