import { CourseModule } from '../../types/course';

export const module2Scaling: CourseModule = {
  id: 'scaling-hashing',
  number: 2,
  slug: 'scaling-hashing',
  title: 'Escalado de Instancias, Load Balancing & Consistent Hashing',
  subtitle: 'Por qué añadir servidores puede empeorar el rendimiento (USL), balanceo L4/L7, P2C y aislamiento con Shuffle Sharding.',
  pillar: 'scalability',
  level: 'Fundamentos Sólidos',
  estimatedMinutes: 60,
  labId: 'scaling-hashing',
  accentHex: '#3b82f6',
  bloomObjectives: [
    'Aplicar la Ley de Little y la Universal Scalability Law (USL) para predecir cuándo escalar horizontalmente produce rendimiento retrógrado.',
    'Comparar algoritmos de balanceo de carga (Round Robin, Least Connections, Power of Two Choices) y capas L4 vs L7.',
    'Explicar cómo Consistent Hashing con Virtual Nodes limita la migración de claves a K/N y equilibra la carga estadística.',
    'Detectar errores de diseño en servicios "supuestamente stateless" propuestos por agentes IA (sesiones en RAM, cron jobs duplicados, saturación de connection pools).',
  ],
  hookQuestion:
    'Duplicas tus servidores de aplicación de 8 a 16 durante un pico de tráfico y el throughput total BAJA en vez de subir. ¿Qué fenómeno matemático lo explica?',
  mentalModel: [
    'Escalar horizontalmente (añadir instancias) solo funciona de forma lineal si tus nodos son verdaderamente independientes (shared-nothing). En el instante en que compiten por un recurso compartido (contención σ: locks de DB, connection pool) o deben coordinarse entre sí (coherencia κ: invalidación de caché, consenso, locks distribuidos), la ganancia se aplana y luego se vuelve NEGATIVA.',
    'Un Load Balancer no es solo un repartidor equitativo: es el plano de control que absorbe fallos de nodos, decide qué instancia tiene menos cola real (Least Connections / P2C) y evita el efecto manada (herd behavior).',
    'Cuando las instancias o particiones mantienen afinidad de datos (cachés distribuidas, shards, conexiones persistentes), usar hash(key) % N destruye casi toda la asignación al escalar. Consistent Hashing + Virtual Nodes convierte el escalado en un cambio localizado de tamaño 1/N.',
  ],
  vocabulary: [
    {
      term: 'Universal Scalability Law (USL)',
      definition:
        'Modelo de Neil Gunther que cuantifica la capacidad relativa C(N) en función de la contención (σ, serialización) y la coherencia (κ, comunicación entre nodos).',
      pitfall:
        'Creer en la Ley de Amdahl ingenua ("en el peor caso se estanca"): en sistemas distribuidos con κ > 0, añadir nodos hace CAER el throughput absoluto.',
    },
    {
      term: 'Power of Two Choices (P2C)',
      definition:
        'Estrategia de balanceo (usada en Envoy, NGINX, Linkerd) que elige 2 nodos al azar y enruta la petición al que tenga menos conexiones activas.',
      pitfall:
        'Least Connections global en múltiples load balancers independientes provoca herd behavior (todos envían tráfico a la misma instancia recién iniciada); P2C elimina esa sincronización con O(1).',
    },
    {
      term: 'Virtual Nodes (vnodes)',
      definition:
        'Múltiples puntos (ej. 100–200 hashes) por cada servidor físico en el anillo de Consistent Hashing.',
      pitfall:
        'Sin vnodes, con pocos servidores el anillo queda muy desbalanceado (un nodo puede recibir 3× más tráfico) y al caer un nodo toda su carga golpea a un único vecino.',
    },
    {
      term: 'Shuffle Sharding',
      definition:
        'Técnica de AWS donde a cada tenant se le asigna un subconjunto aleatorio de k nodos entre N totales (C(N,k) combinaciones), aislando el radio de explosión.',
      pitfall:
        'En un pool plano compartido, una petición malformada (poison pill) de un solo cliente puede tumbar todas las instancias y afectar al 100% de los usuarios.',
    },
  ],
  formulas: [
    {
      id: 'gunther-usl-formula',
      name: 'Universal Scalability Law (Neil Gunther)',
      latex: 'C(N) = \\frac{N}{1 + \\sigma(N - 1) + \\kappa N(N - 1)}, \\quad N^* = \\left\\lfloor \\sqrt{\\frac{1 - \\sigma}{\\kappa}} \\right\\rfloor',
      meaning:
        'Calcula la aceleración efectiva con N nodos y el punto óptimo N* a partir del cual añadir más nodos reduce la capacidad total.',
      variables: [
        { symbol: 'N', description: 'Número de instancias o núcleos en paralelo.' },
        { symbol: '\\sigma', description: 'Coeficiente de contención (fracción serializada: locks, colas en DB).' },
        { symbol: '\\kappa', description: 'Coeficiente de coherencia (costo cuadrático de sincronizar estado entre pares de nodos).' },
        { symbol: 'N^*', description: 'Número máximo útil de nodos antes del rendimiento retrógrado.' },
      ],
      insight:
        'Incluso con una coherencia aparentemente diminuta de κ = 0.01 (1%) y σ = 0.05, el pico máximo ocurre en N* = floor(sqrt(0.95/0.01)) = 9 nodos. ¡El nodo 10 ya empeora el sistema!',
    },
    {
      id: 'littles-law',
      name: 'Ley de Little (Dimensionamiento de Concurrencia)',
      latex: 'L = \\lambda \\cdot W',
      meaning:
        'El número promedio de peticiones simultáneas dentro del sistema (L) es igual a la tasa de llegada (λ) multiplicada por el tiempo medio de residencia (W).',
      variables: [
        { symbol: 'L', description: 'Concurrencia promedio en vuelo (threads, sockets o conexiones activas requeridas).' },
        { symbol: '\\lambda', description: 'Throughput de llegada (req/s).' },
        { symbol: 'W', description: 'Latencia promedio extremo a extremo (segundos).' },
      ],
      insight:
        'Si recibes 2.000 req/s y tu latencia sube de 50ms a 500ms por una query lenta, la concurrencia necesaria salta de 100 a 1.000 conexiones activas instantáneamente, agotando pools de DB/threads.',
    },
    {
      id: 'shuffle-sharding-comb',
      name: 'Aislamiento Combinatorio de Shuffle Sharding',
      latex: '\\text{Shards Virtuales} = \\binom{N}{k} = \\frac{N!}{k!(N - k)!}',
      meaning:
        'Con N instancias y k=2 asignadas por cliente, la probabilidad de que otro cliente comparta exactamente el mismo par de instancias es 1 / C(N,k).',
      variables: [
        { symbol: 'N', description: 'Total de workers físicos en el clúster.' },
        { symbol: 'k', description: 'Workers asignados a cada tenant (normalmente 2 para redundancia).' },
      ],
      insight:
        'Con 16 nodos y k=2 existen C(16,2) = 120 shards virtuales. Un cliente malicioso que tumbe sus 2 nodos solo deja sin servicio total a 1/120 (<0.83%) de los demás clientes (el resto conmuta a su segundo nodo sano).',
    },
  ],
  poeChallenges: [
    {
      id: 'poe-scale-1',
      title: 'Rendimiento retrógrado en el simulador USL 3D',
      setup:
        'En el modo "Clúster + Load Balancer" del laboratorio 3D, sube el deslizador de Coherencia (κ) a 0.04 (simulando coordinación fuerte o locks distribuidos) y aumenta las instancias de 2 hasta 8.',
      predictQuestion:
        '¿Qué sucederá con el Throughput Efectivo (C(N)) al pasar de 5 a 8 instancias con κ = 0.04?',
      options: [
        'Seguirá creciendo aunque un poco más lento (rendimientos decrecientes positivos).',
        'Alcanzará un pico alrededor de 4–5 nodos y luego CAERÁ visiblemente al añadir los nodos 6, 7 y 8 por sobrecarga de sincronización.',
        'Se duplicará linealmente porque el Load Balancer reparte el tráfico por igual.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Ajusta κ = 0.04, σ = 0.05 en el laboratorio 3D y aumenta las instancias de 1 a 8. Observa los arcos violetas de sincronización cruzada (O(N²)) multiplicarse entre servidores y la curva de Throughput caer tras N*.',
      explanation:
        'Con σ = 0.05 y κ = 0.04, N* = floor(sqrt(0.95 / 0.04)) = 4 nodos. Más allá de 4 nodos, el término cuadrático κ·N(N-1) domina sobre el numerador N: los servidores pasan más tiempo coordinándose que sirviendo clientes.',
    },
    {
      id: 'poe-scale-2',
      title: 'Virtual Nodes en Consistent Hashing al caer un servidor',
      setup:
        'Cambia el laboratorio 3D a la vista "Anillo de Consistent Hashing", fija 4 servidores con Virtual Nodes = 1 y observa el reparto de claves; luego sube Virtual Nodes a 6 y pulsa "Retirar Servidor".',
      predictQuestion:
        '¿Cómo cambia el impacto de perder 1 servidor cuando pasas de hash(key)%N a Consistent Hashing con múltiples Virtual Nodes?',
      options: [
        'En hash(key)%N solo se mueven 25% de las llaves; en Consistent Hashing se mueven el 75%.',
        'En Consistent Hashing solo se reasignan ~1/N (~25%) de las llaves, y con Virtual Nodes esa carga se reparte suavemente entre TODOS los servidores sobrevivientes en lugar de golpear a un solo vecino.',
        'Los Virtual Nodes eliminan por completo la necesidad de mover cualquier clave.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Alterna entre "Modulo hash % N" y "Consistent Hashing + vnodes" en el visor 3D, añade o elimina un nodo y compara el porcentaje exacto de llaves remapeadas en la telemetría.',
      explanation:
        'Karger et al. (1997) demostraron que Consistent Hashing limita la reasignación a O(K/N). Sin vnodes, todo el segmento del nodo caído recae en un solo sucesor (riesgo de fallo en cascada); los vnodes dispersan ese segmento entre los demás nodos.',
    },
  ],
  deepDiveSections: [
    {
      title: '1. Load Balancing L4 vs L7 y el enfoque moderno (Google Maglev)',
      paragraphs: [
        'Un balanceador de Capa 4 (L4, transporte TCP/UDP) enruta paquetes mirando únicamente la tupla (IP origen, puerto origen, IP destino, puerto destino) sin descifrar TLS ni parsear HTTP. Esto permite millones de paquetes por segundo con latencia de microsegundos. En Google Maglev (NSDI 2016), múltiples balanceadores L4 por software detrás de BGP ECMP utilizan una tabla de hashing consistente idéntica (Maglev hashing) para que, incluso si cambia el balanceador que recibe el paquete, la conexión TCP aterrice en el mismo backend.',
        'Un balanceador de Capa 7 (L7, aplicación: Envoy, NGINX, AWS ALB) termina TLS, inspecciona rutas HTTP, cabeceras, gRPC streams y cookies. Permite enrutamiento inteligente (/payments -> cluster A), reintentos selectivos, compresión y rate limiting, a cambio de mayor CPU y latencia. En producción suele combinarse L4 (borde de red) delante de una flota escalable de proxies L7.',
      ],
    },
    {
      title: '2. Auto-Scaling real: por qué escalar solo por CPU falla',
      paragraphs: [
        'Configurar un Horizontal Pod Autoscaler (HPA) con "CPU > 75%" parece intuitivo, pero falla estrepitosamente en servicios I/O-bound (APIs que llaman a bases de datos o APIs externas): el servicio puede estar completamente saturado en su pool de threads o conexiones con apenas 25% de CPU. Por el contrario, una máquina JVM o Node.js en arranque (cold start / JIT warmup) puede disparar picos falsos de CPU.',
        'Las métricas confiables de auto-scaling miden saturación real del trabajo: Request Concurrency (Ley de Little), profundidad de cola (SQS/Kafka consumer lag) o latencia en cola. Además, debes diseñar warmup/readiness probes, cooldowns asimétricos (scale-out rápido, scale-in lento para evitar flapping) y recordar que duplicar pods de app NO escala una base de datos primaria saturada — ¡de hecho puede tumbarla por tormenta de conexiones!',
      ],
      bulletPoints: [
        'Connection Pooling externo (PgBouncer / RDS Proxy): imprescindible cuando pasas de 4 a 60 instancias de app frente a PostgreSQL.',
        'Statelessness verdadero: sesiones en almacén externo (Redis) o tokens firmados (JWT con estrategia de revocación), archivos en Object Storage (S3), tareas programadas en un scheduler distribuido o con leader election (nunca cron dentro de cada pod sin lock).',
      ],
    },
  ],
  tradeoffMatrix: {
    title: 'Comparativa de Algoritmos de Balanceo de Carga',
    rows: [
      {
        option: 'Round Robin / Weighted RR',
        mechanism: 'Rotación secuencial (opcionalmente ponderada por capacidad).',
        strengths: 'O(1), sin estado por conexión, trivial de razonar.',
        weaknesses: 'Ignora la duración heterogénea de las peticiones; un nodo lento sigue recibiendo tráfico igual.',
        whenToUse: 'Microservicios homogéneos con peticiones rápidas de latencia uniforme.',
      },
      {
        option: 'Least Connections',
        mechanism: 'Envía la petición al nodo con menos conexiones activas.',
        strengths: 'Se adapta automáticamente a peticiones lentas y nodos degradados.',
        weaknesses: 'En múltiples LBs descentralizados puede causar herd behavior hacia un nodo recién arrancado.',
        whenToUse: 'WebSockets, gRPC streaming o cargas con gran varianza de latencia.',
      },
      {
        option: 'Power of Two Choices (P2C)',
        mechanism: 'Muestrea 2 nodos aleatorios y escoge el de menor carga/latencia EWMA.',
        strengths: 'Casi tan óptimo como Least Connections global, O(1), inmune al herd behavior descentralizado.',
        weaknesses: 'Requiere mantener métricas locales ligeras de conexiones o latencia por backend.',
        whenToUse: 'Estándar de facto en service meshes y proxies L7 modernos (Envoy, Linkerd).',
      },
      {
        option: 'Consistent Hashing (Maglev / Ring)',
        mechanism: 'Mapea clave (user_id, ruta, IP) a un nodo determinista en un anillo/tabla.',
        strengths: 'Maximiza afinidad de caché L1 local y reduce remapeo a ~1/N al escalar.',
        weaknesses: 'Vulnerable a hot keys (celebrity problem) si no se combina con replicación/salting.',
        whenToUse: 'Cachés distribuidas, proxies de caché, servidores stateful o de WebSockets.',
      },
    ],
  },
  codeExamples: [
    {
      title: 'Consistent Hashing con Virtual Nodes (Implementación limpia en TypeScript)',
      language: 'typescript',
      caption: 'Usa búsqueda binaria O(log(N·V)) sobre el anillo ordenado y virtual nodes para garantizar varianza baja de carga.',
      code: `import { createHash } from 'node:crypto';

export class ConsistentHashRing {
  private ring: { hash: number; nodeId: string }[] = [];
  private readonly vnodes: number;

  constructor(vnodes = 150) {
    this.vnodes = vnodes;
  }

  private hash32(input: string): number {
    const digest = createHash('sha256').update(input).digest();
    return digest.readUInt32BE(0);
  }

  addNode(nodeId: string): void {
    for (let i = 0; i < this.vnodes; i++) {
      this.ring.push({ hash: this.hash32(\`\${nodeId}#vnode-\${i}\`), nodeId });
    }
    this.ring.sort((a, b) => a.hash - b.hash);
  }

  removeNode(nodeId: string): void {
    this.ring = this.ring.filter((entry) => entry.nodeId !== nodeId);
  }

  getNode(key: string): string | null {
    if (this.ring.length === 0) return null;
    const h = this.hash32(key);
    let lo = 0;
    let hi = this.ring.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.ring[mid].hash < h) lo = mid + 1;
      else hi = mid;
    }
    return this.ring[lo % this.ring.length].nodeId;
  }
}`,
    },
  ],
  realWorldCases: [
    {
      company: 'Google',
      title: 'Maglev: Balanceador L4 por software a escala global',
      context: 'Google necesitaba reemplazar balanceadores de hardware costosos que se volvían cuellos de botella al crecer el tráfico global.',
      problem: 'Los balanceadores por software en servidores commodity debían tolerar fallos sin romper millones de conexiones TCP activas cuando cambia el conjunto de backends.',
      architectureSolution:
        'Combinaron ECMP en routers + múltiples nodos Maglev con kernel bypass y "Maglev Hashing" (una tabla de lookup de tamaño primo que proporciona hashing consistente rápido con mínima disrupción).',
      verifiedImpact:
        'Un solo servidor Linux commodity con Maglev procesa más de 10 millones de paquetes por segundo con conmutación consistente sin estado compartido.',
      sourceId: 'google-maglev',
    },
    {
      company: 'AWS (Route 53 / Servicios Core)',
      title: 'Shuffle Sharding para contener el blast radius',
      context: 'Servicios multi-tenant donde un cliente puede enviar consultas patológicas o picos extremos.',
      problem: 'Aislar cada cliente con hardware dedicado es inviable económicamente, pero compartir un pool plano expone a todos los clientes al mismo fallo.',
      architectureSolution:
        'Asignan a cada cliente un subconjunto aleatorio k de los N workers (p. ej. 2 de 8 o 4 de 64), de modo que dos clientes rara vez comparten el mismo conjunto exacto de nodos.',
      verifiedImpact:
        'Reduce drásticamente la probabilidad de impacto compartido (de 1/4 con partición tradicional a 1/28 con N=8, k=2, y menos de 0.0002% a escalas mayores).',
      sourceId: 'aws-shuffle-sharding',
    },
  ],
  agentAudit: {
    id: 'audit-scaling',
    title: 'Audita al Agente IA: Plan de Escalado Horizontal para API E-Commerce',
    context:
      'Un agente refactorizó el backend monolítico de un e-commerce para escalar automáticamente de 2 a 20 réplicas en Kubernetes durante Black Friday.',
    agentPrompt: 'Prepara el servicio Express y el manifest HPA para escalar horizontalmente de 2 a 20 réplicas.',
    proposalLanguage: 'typescript',
    agentProposalCode: `// app.ts (generado por el agente)
app.use(session({ secret: process.env.SECRET!, resave: false, saveUninitialized: false })); // MemoryStore por defecto
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 50 });

// Enviar recordatorios de carrito abandonado cada 5 min
cron.schedule('*/5 * * * *', async () => {
  await sendAbandonedCartEmails(pool);
});

// hpa.yaml (resumen):
// minReplicas: 2, maxReplicas: 20, targetCPUUtilizationPercentage: 80
// (PostgreSQL RDS max_connections = 300, sin PgBouncer)`,
    flaws: [
      {
        id: 'sc-flaw-memory-session',
        label: 'Sesiones en MemoryStore local: cada petición en otra réplica deslogueará al usuario (no es stateless)',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Sin un almacén compartido (Redis) o tokens stateless, las 20 réplicas no comparten sesiones. Los usuarios perderán su carrito y autenticación aleatoriamente entre peticiones.',
      },
      {
        id: 'sc-flaw-pool-exhaustion',
        label: 'Tormenta de conexiones DB: 20 réplicas × 50 conexiones = 1.000 > max_connections (300) de PostgreSQL',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Al escalar a partir de la réplica 7, PostgreSQL empezará a rechazar conexiones con "too many clients already", tumbando toda la tienda justo en el pico de ventas. Falta PgBouncer/RDS Proxy y reducir pool por réplica.',
      },
      {
        id: 'sc-flaw-dup-cron',
        label: 'cron.schedule embebido en cada pod enviará hasta 20 emails duplicados por cada carrito abandonado',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Al escalar horizontalmente, cada réplica ejecuta su propio cron simultáneamente. Las tareas programadas deben ejecutarse como Kubernetes CronJob separado o coordinarse mediante distributed lock / transactional job queue.',
      },
      {
        id: 'sc-flaw-cpu-metric',
        label: 'Escalar únicamente por CPU al 80% en una API I/O-bound puede no disparar el escalado a tiempo (o dispararlo tarde)',
        severity: 'medium',
        isRealFlaw: true,
        explanation:
          'Una API Node.js que espera queries SQL suele saturar su pool de conexiones o latencia de cola mucho antes de llegar al 80% de CPU. Conviene escalar por concurrencia de requests / latencia / queue depth.',
      },
      {
        id: 'sc-distractor-k8s',
        label: 'Kubernetes no permite ejecutar más de 10 réplicas de Node.js sin reescribir la app en Go',
        severity: 'medium',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor): El lenguaje no impide escalar horizontalmente en Kubernetes; el problema aquí es el estado acoplado y el límite de conexiones en PostgreSQL.',
      },
    ],
    referenceArchitecture:
      'Extraer sesiones a Redis, desplegar PgBouncer en modo transaction pooling (reduciendo pool local a max: 10), mover el envío de emails a un CronJob dedicado con idempotencia por carrito, y configurar HPA por métricas de concurrencia/latencia con readiness probes y PodDisruptionBudget.',
    referenceCode: `// 1. Sesiones externalizadas en Redis (stateless app)
app.use(session({ store: new RedisStore({ client: redisClient }), secret: process.env.SECRET!, resave: false, saveUninitialized: false }));

// 2. Pool pequeño detrás de PgBouncer (transaction pooling)
const pool = new Pool({ connectionString: process.env.PGBOUNCER_URL, max: 10, idleTimeoutMillis: 15_000 });

// 3. CronJob desacoplado (no dentro del proceso HTTP) + lock/estado idempotente en DB
// SELECT id FROM carts WHERE status='ABANDONED' AND reminder_sent_at IS NULL FOR UPDATE SKIP LOCKED LIMIT 100`,
    staffTakeaway:
      'Antes de aprobar cualquier PR de "auto-scaling", calcula N_max × pool_size contra el límite real de la base de datos y audita cualquier estado en RAM (cachés locales, sesiones, cron jobs, uploads en /tmp).',
  },
  quiz: [
    {
      id: 'q-sc-1',
      bloomLevel: 'Aplicar',
      prompt:
        'Un sistema distribuido tiene coeficiente de contención σ = 0.04 y coeficiente de coherencia κ = 0.01 (por sincronización de estado entre nodos). Según la Universal Scalability Law, ¿aproximadamente en qué número de nodos N* alcanza su capacidad máxima antes de empezar a degradarse?',
      options: [
        'Nunca se degrada; crece asintóticamente hasta 1/0.04 = 25×.',
        'Alrededor de N* = 9 nodos (floor(sqrt((1 - 0.04) / 0.01)) = 9).',
        'Alrededor de N* = 96 nodos.',
        'En N* = 2 nodos.',
      ],
      correctIndex: 1,
      explanation:
        'Aplicando N* = floor(sqrt((1 - σ)/κ)) = floor(sqrt(0.96 / 0.01)) = floor(sqrt(96)) = 9 nodos. Por encima de 9 nodos el costo de coherencia O(N²) hace caer el throughput total.',
      sourceId: 'gunther-usl',
    },
    {
      id: 'q-sc-2',
      bloomLevel: 'Analizar',
      prompt:
        'Tienes 10 nodos de caché asignados con hash(key) % 10. Al añadir el nodo 11 para absorber tráfico, la base de datos primaria colapsa de inmediato. ¿Por qué?',
      options: [
        'Porque el operador módulo solo funciona con potencias de 2.',
        'Porque cambiar el divisor de 10 a 11 invalida aproximadamente el ~91% de las claves mapeadas (cache miss storm masivo contra la DB).',
        'Porque el nodo 11 absorbe el 100% del tráfico mientras los otros 10 quedan vacíos.',
        'Porque TCP no permite cambiar el número de destinos dinámicamente.',
      ],
      correctIndex: 1,
      explanation:
        'Con hash(key) % N, cambiar N de 10 a 11 cambia el destino de casi todas las claves (~10/11 ≈ 91%). Con Consistent Hashing solo migran ~1/11 (~9%) de las claves.',
      sourceId: 'karger-consistent-hashing',
    },
    {
      id: 'q-sc-3',
      bloomLevel: 'Evaluar',
      prompt:
        '¿Por qué proxies distribuidos como Envoy prefieren Power of Two Choices (P2C) sobre Least Connections determinista global?',
      options: [
        'Porque P2C no requiere mantener sockets TCP abiertos.',
        'Porque evita el "herd behavior" (manada) donde múltiples proxies independientes envían simultáneamente todo el tráfico al mismo servidor con menor cuenta, logrando excelente balanceo en O(1).',
        'Porque P2C garantiza orden estricto FIFO entre todos los clientes.',
        'Porque Least Connections solo funciona en capa L4.',
      ],
      correctIndex: 1,
      explanation:
        'En balanceo descentralizado con múltiples proxies L7 sin estado compartido, elegir siempre el mínimo global hace que todos los proxies inunden simultáneamente al nodo recién arrancado. Muestrear 2 nodos al azar y elegir el menos cargado reduce exponencialmente la cola máxima en O(1).',
      sourceId: 'google-maglev',
    },
  ],
  flashcards: [
    {
      id: 'fc-sc-1',
      moduleId: 'scaling-hashing',
      front: '¿Qué diferencia a la Universal Scalability Law (USL) de la Ley de Amdahl?',
      back: 'Amdahl solo modela contención serial (σ), prediciendo saturación plana. La USL añade el término cuadrático de coherencia entre nodos (κ·N(N-1)), explicando el rendimiento retrógrado al sobre-escalar.',
      whyItMatters: 'Evita desperdiciar presupuesto y empeorar latencias añadiendo réplicas a sistemas con alta coordinación compartida.',
      tags: ['escalabilidad', 'usl', 'matematicas'],
    },
    {
      id: 'fc-sc-2',
      moduleId: 'scaling-hashing',
      front: '¿Qué dos problemas resuelven los Virtual Nodes (vnodes) en Consistent Hashing?',
      back: '(1) Reducen la varianza de distribución de claves entre nodos físicos; (2) cuando un nodo cae, su carga se redistribuye entre muchos nodos en lugar de saturar a un único vecino.',
      whyItMatters: 'Es el núcleo del particionamiento en Dynamo, Cassandra, ScyllaDB y cachés distribuidas.',
      tags: ['consistent-hashing', 'particionamiento'],
    },
    {
      id: 'fc-sc-3',
      moduleId: 'scaling-hashing',
      front: 'Según la Ley de Little (L = λ·W), ¿qué pasa con la concurrencia en vuelo si tu DB se vuelve 5× más lenta bajo el mismo tráfico?',
      back: 'La concurrencia activa L se multiplica por 5× de inmediato, agotando threads, sockets y connection pools aunque el tráfico entrante λ no haya aumentado.',
      whyItMatters: 'Explica por qué las ralentizaciones de downstream disparan caídas por agotamiento de pools.',
      tags: ['ley-de-little', 'performance'],
    },
  ],
  sourceIds: ['gunther-usl', 'karger-consistent-hashing', 'google-maglev', 'aws-shuffle-sharding'],
};
