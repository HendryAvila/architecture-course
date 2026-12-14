import { CourseModule } from '../../types/course';

export const module1RateLimiting: CourseModule = {
  id: 'rate-limiting',
  number: 1,
  slug: 'rate-limiting',
  title: 'Rate Limiting, Throttling & Load Shedding',
  subtitle: 'Control de admisión, algoritmos en tiempo real y protección contra fallos en cascada en el borde.',
  pillar: 'traffic',
  level: 'Fundamentos Sólidos',
  estimatedMinutes: 55,
  labId: 'rate-limiting',
  accentHex: '#06b6d4',
  bloomObjectives: [
    'Diferenciar mecánicamente Token Bucket, Leaky Bucket, Fixed Window, Sliding Window Log y Sliding Window Counter en términos de ráfagas, memoria y precisión.',
    'Detectar y eliminar condiciones de carrera TOCTOU en rate limiters distribuidos usando scripts Lua atómicos en Redis o GCRA.',
    'Distinguir cuándo aplicar Rate Limiting (protección por cliente/cuota) frente a Load Shedding (protección por saturación global del servidor).',
    'Auditar middlewares de control de tráfico generados por agentes IA verificando atomicidad, política fail-open/fail-closed y cabeceras RFC 6585.',
  ],
  hookQuestion:
    'Si configuras un límite de 100 req/min con Fixed Window, ¿cómo puede un cliente legítimo o malicioso enviarte 200 peticiones en 2 segundos sin violar una sola regla?',
  mentalModel: [
    'Un Rate Limiter no es un "firewall decorativo": es la válvula de presión que impide que un único cliente ruidoso (noisy neighbor), un bug de reintento o un ataque agoten los recursos finitos del sistema (sockets, CPU, connection pool de DB).',
    'Todo algoritmo de rate limiting negocia tres variables: (1) tolerancia a ráfagas legítimas (burstiness), (2) precisión temporal en los bordes de ventana y (3) costo de memoria y sincronización en clústeres distribuidos.',
    'Cuando el sistema completo se acerca a su límite físico (saturación de colas o workers), el Rate Limiting por cliente ya no basta: debes activar Load Shedding para descartar tráfico de baja prioridad antes de que el goodput colapse a cero.',
  ],
  vocabulary: [
    {
      term: 'Token Bucket',
      definition:
        'Cubeta de capacidad B que se recarga a tasa constante r tokens/s. Cada petición consume 1 token; si está vacía, se rechaza con HTTP 429.',
      pitfall:
        'Elegir una capacidad B demasiado grande permite ráfagas iniciales que saturan la base de datos aunque el promedio r sea seguro.',
    },
    {
      term: 'Boundary Burst (Problema del 2×)',
      definition:
        'Fallo clásico de Fixed Window Counter: enviar N peticiones al segundo 59 y otras N al segundo 60 entrega 2N peticiones en 2 segundos.',
      pitfall:
        'Muchos agentes IA generan Fixed Window con INCR + EXPIRE porque son 5 líneas de código, dejando expuesto el backend a picos del doble de capacidad.',
    },
    {
      term: 'GCRA (Generic Cell Rate Algorithm)',
      definition:
        'Algoritmo equivalente a Leaky/Token Bucket que almacena un único timestamp teórico de llegada (TAT) por clave en lugar de contadores o listas.',
      pitfall:
        'Requiere relojes monotónicos confiables en el nodo ejecutor (p. ej. el propio servidor Redis en un script Lua) para evitar drift entre instancias de API.',
    },
    {
      term: 'Load Shedding',
      definition:
        'Descarte deliberado de peticiones excedentes basado en la salud/saturación real del servidor (profundidad de cola, latencia, concurrencia), priorizando tráfico crítico.',
      pitfall:
        'Confundirlo con Rate Limiting por usuario: si 10.000 usuarios legítimos envían 1 req/s cada uno, ninguno viola su cuota, pero el backend igual colapsa sin Load Shedding.',
    },
  ],
  formulas: [
    {
      id: 'sliding-window-counter',
      name: 'Estimación Sliding Window Counter (Cloudflare / Stripe)',
      latex: 'C_{\\text{est}} = C_{\\text{prev}} \\cdot \\left(1 - \\frac{t_{\\text{elapsed}}}{W}\\right) + C_{\\text{curr}}',
      meaning:
        'Estima el número de peticiones en la última ventana móvil de duración W ponderando el contador de la ventana anterior por la fracción que aún se solapa.',
      variables: [
        { symbol: 'C_prev', description: 'Total de peticiones registradas en la ventana fija inmediatamente anterior.' },
        { symbol: 'C_curr', description: 'Peticiones acumuladas en la ventana fija actual.' },
        { symbol: 't_elapsed', description: 'Tiempo transcurrido dentro de la ventana actual (0 <= t_elapsed < W).' },
        { symbol: 'W', description: 'Duración total de la ventana (ej. 60 segundos).' },
      ],
      insight:
        'Consume O(1) de memoria (solo 2 enteros por clave) frente a O(N) de Sliding Window Log, con un error empírico mínimo reportado por Cloudflare en producción (<0.003% de falsos positivos/negativos en sus pruebas).',
    },
    {
      id: 'utilization-rho',
      name: 'Factor de Utilización y Estabilidad de Cola',
      latex: '\\rho = \\frac{\\lambda}{r}, \\quad \\text{Estable si } \\rho < 1',
      meaning:
        'Relación entre la tasa de llegada de peticiones (lambda) y la tasa de reposición/procesamiento (r).',
      variables: [
        { symbol: '\\lambda', description: 'Tasa de llegada entrante (req/s).' },
        { symbol: 'r', description: 'Tasa sostenible de reposición de tokens o servicio (req/s).' },
        { symbol: '\\rho', description: 'Utilización. Si rho > 1 durante más de B/(lambda - r) segundos, la cubeta se vacía.' },
      ],
      insight:
        'Si B=10 tokens, r=5 req/s y llega tráfico sostenido de lambda=10 req/s, la cubeta se agota exactamente en 10/(10-5) = 2 segundos; a partir de ahí el 50% de las peticiones reciben 429.',
    },
  ],
  poeChallenges: [
    {
      id: 'poe-rl-1',
      title: 'El ataque de frontera del 2× en Fixed Window',
      setup:
        'Selecciona el algoritmo "Fixed Window" en el laboratorio 3D con límite de 8 req/ventana y dispara una Ráfaga justo antes de que la ventana reinicie.',
      predictQuestion:
        '¿Qué ocurrirá con el tráfico que llega al backend si el cliente envía 8 peticiones al final de la ventana t y 8 inmediatamente al comenzar la ventana t+1?',
      options: [
        'El algoritmo bloquea las segundas 8 peticiones porque detecta que ocurrieron dentro de los últimos 60 segundos.',
        'Las 16 peticiones pasan al backend en una fracción mínima de tiempo, duplicando la carga real permitida.',
        'Las peticiones se encolan y salen suavizadas a ritmo constante.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Cambia el selector a "Fixed Window", observa el marcador de progreso de ventana y pulsa "Inyectar Ráfaga (Burst)" justo al 85% y de nuevo tras el reinicio. Luego repite el experimento en "Sliding Window Counter".',
      explanation:
        'Fixed Window solo reinicia un contador discreto en los límites del minuto/ventana. No tiene memoria de la ventana anterior; por eso permite hasta 2× el límite en el cruce de frontera. Sliding Window Counter pondera C_prev para bloquear ese pico.',
    },
    {
      id: 'poe-rl-2',
      title: 'Capacidad de ráfaga (B) vs tasa sostenida (r) en Token Bucket',
      setup:
        'En modo "Token Bucket", fija Refill Rate (r) = 3 tokens/s, Capacidad (B) = 12 y Tráfico entrante (λ) = 7 req/s.',
      predictQuestion:
        'Durante los primeros segundos (con la cubeta llena), ¿cómo se comportan las respuestas HTTP 200 vs 429?',
      options: [
        'Se rechaza inmediatamente el 57% del tráfico desde el segundo cero.',
        'Todas pasan como HTTP 200 inicialmente mientras se drena la reserva B; al agotarse (~3s), solo pasa la tasa r=3 req/s y el excedente recibe 429.',
        'La cubeta se detiene y bloquea el 100% del tráfico durante un cooldown completo.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Configura r=3, B=12 y λ=7 en el simulador 3D. Observa el cilindro de tokens vaciarse y el punto exacto donde los paquetes empiezan a desviarse en rojo (429).',
      explanation:
        'Esa es precisamente la ventaja y el riesgo de Token Bucket: absorbe ráfagas cortas (bursts) gracias a la reserva B sin penalizar al usuario, pero converge estrictamente a la tasa r en régimen sostenido.',
    },
  ],
  deepDiveSections: [
    {
      title: '1. Condiciones de carrera en Rate Limiting Distribuido (El fallo silencioso)',
      paragraphs: [
        'En un entorno con múltiples instancias stateless de API detrás de un Load Balancer, el estado del rate limiter no puede vivir en la memoria local de cada nodo (salvo estrategias aproximadas con gossip o sticky routing). El patrón estándar centraliza contadores en Redis o Memcached.',
        'El error #1 que cometen tanto ingenieros junior como agentes de IA es implementar el chequeo en dos viajes de red separados: primero GET key, validar en la aplicación si count < limit, y luego enviar INCR key. Bajo concurrencia real (por ejemplo 50 peticiones simultáneas del mismo API key llegando a distintas instancias), decenas de peticiones leen count = 99 antes de que ninguna ejecute INCR, permitiendo superar drásticamente el límite.',
      ],
      bulletPoints: [
        'Solución 1 — Redis Lua Scripts (EVALSHA): Redis ejecuta scripts Lua de forma monohilo y completamente atómica. La lectura, el cálculo de refill por timestamp del propio servidor Redis y la actualización suceden sin interleaving.',
        'Solución 2 — GCRA / redis-cell: Almacena un único timestamp TAT (Theoretical Arrival Time) por clave, reduciendo memoria y evitando mantener dos contadores o arrays de timestamps.',
        'Política ante caída de Redis (Fail-Open vs Fail-Closed): Para una API de catálogo o login normal suele preferirse Fail-Open (dejar pasar con fallback local en memoria para no tirar el negocio si Redis reinicia). Para endpoints críticos de costos/seguridad (SMS OTP, transferencia bancaria) debe ser Fail-Closed o cuota local estricta.',
      ],
    },
    {
      title: '2. Más allá de "peticiones por segundo": las 4 capas de Stripe',
      paragraphs: [
        'En su célebre artículo de ingeniería ("Scaling your API with rate limiters"), Stripe explicó que limitar solo req/s por usuario es insuficiente. Un cliente puede enviar solo 5 peticiones por segundo, pero si cada una consulta un reporte pesado de 20 segundos, consumirá 100 workers concurrentes (Ley de Little: L = 5 × 20 = 100) y tumbará la flota.',
        'Por eso en sistemas de producción maduros se combinan limitadores por tasa con limitadores de concurrencia activa (usando Redis Sorted Sets o semáforos con TTL de seguridad) y Load Shedding por prioridad (reservar un % de la flota solo para tráfico de misión crítica como cobros POST /charges frente a consultas GET /reports).',
      ],
    },
    {
      title: '3. Semántica HTTP correcta (RFC 6585) y dimensiones de clave',
      paragraphs: [
        'Rechazar con HTTP 500 o 503 confunde a los clientes y dispara reintentos agresivos que agravan la congestión. El estándar RFC 6585 establece 429 Too Many Requests junto con Retry-After y cabeceras informativas (RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset).',
        'Además, limitar solo por dirección IP rompe a clientes corporativos o redes móviles detrás de NAT compartido (CGNAT). Diseña claves compuestas según contexto: api_key / tenant_id para tráfico autenticado, IP + fingerprint o ruta para tráfico anónimo, y límites diferenciados por costo de endpoint (cost-based rate limiting en GraphQL o APIs de LLM por tokens).',
      ],
    },
  ],
  tradeoffMatrix: {
    title: 'Matriz de Trade-Offs: Algoritmos de Rate Limiting',
    rows: [
      {
        option: 'Token Bucket',
        mechanism: 'Cubeta con capacidad B y relleno continuo a tasa r.',
        strengths: 'O(1) memoria, permite ráfagas cortas legítimas, fácil de expresar en Lua/Redis.',
        weaknesses: 'Requiere calibrar dos parámetros (B y r); una ráfaga grande puede golpear al downstream.',
        whenToUse: 'APIs públicas y gateways (Stripe, AWS API Gateway) donde las ráfagas breves son esperables.',
      },
      {
        option: 'Leaky Bucket (Queue / Meter)',
        mechanism: 'Cola FIFO que drena a tasa estrictamente constante r.',
        strengths: 'Salida perfectamente suavizada; protege backends frágiles con throughput fijo.',
        weaknesses: 'Añade latencia de cola bajo ráfagas; peticiones viejas pueden quedarse obsoletas esperando.',
        whenToUse: 'Integraciones con terceros estrictos, sistemas de webhooks salientes o tráfico de red.',
      },
      {
        option: 'Fixed Window Counter',
        mechanism: 'Contador por bloque de tiempo discreto (ej. minuto actual).',
        strengths: 'Trivial de implementar y muy eficiente en memoria (1 entero).',
        weaknesses: 'Vulnerable al pico del 2× en los bordes de la ventana.',
        whenToUse: 'Cuotas blandas de largo plazo (p. ej. 10.000 req/día) donde picos breves no importan.',
      },
      {
        option: 'Sliding Window Log',
        mechanism: 'Almacena cada timestamp en un Redis ZSET y purga los < now - W.',
        strengths: 'Precisión exacta sin problema de frontera.',
        weaknesses: 'Memoria O(N) por cliente (costoso si el límite es 10.000 req/min); incluso peticiones rechazadas consumen trabajo.',
        whenToUse: 'Endpoints de muy bajo volumen pero altísima criticidad (ej. 5 intentos OTP/hora).',
      },
      {
        option: 'Sliding Window Counter',
        mechanism: 'Promedio ponderado de ventana anterior y actual según solapamiento.',
        strengths: 'O(1) memoria (2 contadores) y suaviza casi completamente el boundary burst.',
        weaknesses: 'Aproximación: asume distribución uniforme en la ventana previa.',
        whenToUse: 'Edge/CDN de altísima escala (Cloudflare) y APIs de alto throughput.',
      },
    ],
  },
  codeExamples: [
    {
      title: 'Token Bucket Atómico en Redis con Script Lua (Sin Race Conditions)',
      language: 'lua',
      caption: 'Usa el reloj interno de Redis (TIME) para evitar clock skew entre instancias de API y ejecuta lectura + escritura atómicamente.',
      code: `-- KEYS[1] = bucket key (e.g. "rl:tb:tenant_42:charges")
-- ARGV[1] = capacity (B), ARGV[2] = refill_rate (tokens/sec), ARGV[3] = cost (default 1)
local now_parts = redis.call('TIME')
local now = tonumber(now_parts[1]) + (tonumber(now_parts[2]) / 1000000)

local capacity = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local cost = tonumber(ARGV[3])

local state = redis.call('HMGET', KEYS[1], 'tokens', 'last_refill')
local tokens = tonumber(state[1])
local last_refill = tonumber(state[2])

if not tokens then
  tokens = capacity
  last_refill = now
else
  local elapsed = math.max(0, now - last_refill)
  tokens = math.min(capacity, tokens + elapsed * rate)
  last_refill = now
end

local allowed = 0
local retry_after = 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
else
  retry_after = (cost - tokens) / rate
end

-- TTL suficiente para limpiar claves inactivas cuando la cubeta ya estaría llena
local ttl = math.ceil((capacity / rate) * 2)
redis.call('HMSET', KEYS[1], 'tokens', tokens, 'last_refill', last_refill)
redis.call('EXPIRE', KEYS[1], math.max(ttl, 60))

return { allowed, tokens, retry_after }`,
    },
  ],
  realWorldCases: [
    {
      company: 'Stripe',
      title: 'Defensa en profundidad con 4 tipos de Rate Limiters y Load Shedders',
      context: 'API financiera global procesando miles de pagos por segundo donde una caída impacta directamente los ingresos de millones de comercios.',
      problem: 'Un límite simple de req/s no protegía contra peticiones lentas concurrentes ni evitaba que llamadas GET secundarias ahogaran el pool de workers para cobros críticos.',
      architectureSolution:
        'Implementaron 4 mecanismos coordinados: Request Rate Limiter (Token Bucket en Redis), Concurrent Requests Limiter (semáforos en Redis por cliente), Fleet Usage Load Shedder (reserva un % fijo de workers solo para tráfico crítico) y Worker Utilization Load Shedder.',
      verifiedImpact:
        'Permite degradar tráfico no crítico en milisegundos durante incidentes manteniendo los pagos críticos operativos.',
      sourceId: 'stripe-rate-limiters',
    },
    {
      company: 'Cloudflare',
      title: 'Sliding Window Counter en el borde para millones de dominios',
      context: 'Protección L7 distribuida en cientos de centros de datos globales frente a ataques volumétricos y scrapers.',
      problem: 'Fixed Window sufría picos del 2× en fronteras; Sliding Window Log requería demasiada memoria RAM por IP/regla a escala de millones de dominios.',
      architectureSolution:
        'Adoptaron Sliding Window Counter ponderando la ventana previa y actual, sincronizando contadores en el borde con mínima sobrecarga de memoria y latencia.',
      verifiedImpact:
        'Redujo el uso de memoria a O(1) por clave manteniendo una tasa de discrepancia mínima (<0.003% en sus mediciones publicadas) frente a una ventana deslizante exacta.',
      sourceId: 'cloudflare-rate-limiting',
    },
  ],
  agentAudit: {
    id: 'audit-rate-limiting',
    title: 'Audita al Agente IA: Middleware de Rate Limiting para API de Pagos',
    context:
      'Le pediste a un agente de código: "Agrega un rate limiter con Redis para proteger el endpoint POST /v1/payments en nuestro clúster de 12 instancias Node.js (límite 100 req/min por tenant)."',
    agentPrompt: 'Implementa rate limiting distribuido con Redis para POST /v1/payments (100 req/min por tenant).',
    proposalLanguage: 'typescript',
    agentProposalCode: `export async function paymentRateLimiter(req: Request, res: Response, next: NextFunction) {
  const key = \`rl:\${req.ip}\`;
  const current = Number((await redis.get(key)) ?? 0);

  if (current >= 100) {
    return res.status(503).json({ error: 'Rate limit exceeded' });
  }

  await redis.incr(key);
  if (current === 0) {
    await redis.expire(key, 60);
  }
  return next();
}`,
    flaws: [
      {
        id: 'rl-flaw-toctou',
        label: 'Condición de carrera TOCTOU (GET seguido de INCR no atómico) entre las 12 instancias',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Múltiples peticiones concurrentes leerán el mismo valor de redis.get(key) antes de que se ejecute redis.incr(key), dejando pasar ráfagas muy por encima de 100. Además, si el proceso cae entre INCR y EXPIRE, la clave queda sin TTL para siempre.',
      },
      {
        id: 'rl-flaw-key-ip',
        label: 'Clave por req.ip en lugar de tenantId: viola el requisito y penaliza usuarios tras NAT compartido',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'El requisito explícito era limitar por tenant en una API autenticada de pagos. Usar req.ip bloquea a clientes corporativos legítimos bajo una misma IP de salida y permite evadir el límite rotando IPs.',
      },
      {
        id: 'rl-flaw-boundary',
        label: 'Fixed Window vulnerable al Boundary Burst (200 peticiones en 2 segundos al cambiar de minuto)',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Al usar un contador fijo de 60s, un cliente puede enviar 100 pagos en el segundo 59 y 100 más en el segundo 60. Para pagos conviene Token Bucket / GCRA o Sliding Window Counter.',
      },
      {
        id: 'rl-flaw-http503',
        label: 'Devuelve HTTP 503 sin Retry-After en lugar de HTTP 429 (RFC 6585) y no maneja caídas de Redis',
        severity: 'medium',
        isRealFlaw: true,
        explanation:
          '503 indica indisponibilidad del servicio y provoca reintentos agresivos de clientes/gateways. Debe devolver 429 Too Many Requests con Retry-After, y envolver la llamada a Redis en try/catch con política explícita (fail-open con fallback local o fail-closed).',
      },
      {
        id: 'rl-distractor-async',
        label: 'Usar async/await en Express bloquea el event loop de Node.js impidiendo servir otras peticiones',
        severity: 'medium',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor): async/await con I/O de red (Redis) no bloquea el event loop de Node.js; libera el hilo mientras espera la respuesta de red.',
      },
      {
        id: 'rl-distractor-redis',
        label: 'Redis no es adecuado para rate limiting porque es monohilo y requiere PostgreSQL con locks SERIALIZABLE',
        severity: 'high',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor): Justamente el modelo monohilo en memoria de Redis con Lua scripts es el estándar de la industria (Stripe, Cloudflare, GitHub) porque ofrece latencia sub-milisegundo y atomicidad sin contención de disco SQL.',
      },
    ],
    referenceArchitecture:
      'Usar clave por tenantId + ruta, ejecutar Token Bucket o Sliding Window Counter mediante script Lua (EVALSHA) en Redis usando el reloj de Redis, responder HTTP 429 con Retry-After y RateLimit-*, y definir manejo explícito de fallos de Redis con timeout corto (p. ej. 20ms) + fallback local.',
    referenceCode: `export async function paymentRateLimiter(req: AuthRequest, res: Response, next: NextFunction) {
  const tenantId = req.auth?.tenantId;
  if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

  const key = \`rl:tb:payments:\${tenantId}\`;
  try {
    // Ejecuta script Lua Token Bucket atómico (B=20 burst, r=100/60 req/s)
    const [allowed, remaining, retryAfter] = await redis.evalsha(
      TOKEN_BUCKET_SHA, 1, key, 20, (100 / 60).toFixed(4), 1
    );
    res.setHeader('RateLimit-Limit', '100');
    res.setHeader('RateLimit-Remaining', Math.floor(remaining).toString());

    if (allowed !== 1) {
      res.setHeader('Retry-After', Math.ceil(retryAfter).toString());
      return res.status(429).json({ error: 'Too Many Requests' });
    }
    return next();
  } catch (err) {
    // Política explícita documentada: fallback local conservador + alerta SRE
    metrics.increment('ratelimiter.redis_error');
    return localFallbackLimiter.allow(tenantId) ? next() : res.status(429).end();
  }
}`,
    staffTakeaway:
      'Cuando un agente genera código con Redis (rate limiters, locks, cuotas), busca inmediatamente patrones "leer-decidir-escribir" fuera de Lua y comprueba qué ocurre si Redis tarda 5 segundos o se cae.',
  },
  quiz: [
    {
      id: 'q-rl-1',
      bloomLevel: 'Aplicar',
      prompt:
        'Usas Sliding Window Counter con límite de 100 req/min. En el minuto anterior hubo 84 peticiones y llevas 15 segundos del minuto actual (25% transcurrido) con 35 peticiones nuevas. ¿Debe permitirse la siguiente petición?',
      options: [
        'Sí, porque 35 es mucho menor que 100.',
        'No, porque la estimación ponderada es 84 × 0.75 + 35 = 98; al sumar la nueva petición (99) aún cabe, así que SÍ se permite (99 <= 100).',
        'No, porque 84 + 35 = 119 supera el límite de 100.',
        'No, porque 84 × 0.25 + 35 = 56, pero el algoritmo redondea al doble.',
      ],
      correctIndex: 1,
      explanation:
        'Aplicando C_est = C_prev × (1 - t/W) + C_curr = 84 × (1 - 0.25) + 35 = 63 + 35 = 98. Con la nueva petición llegaría a 99 <= 100, por lo que todavía es admitida (y las 2 siguientes agotarían el cupo).',
      sourceId: 'cloudflare-rate-limiting',
    },
    {
      id: 'q-rl-2',
      bloomLevel: 'Analizar',
      prompt:
        'Tu servicio API tiene un límite de 20 req/s por usuario. Durante un evento de ventas, 5.000 usuarios legítimos envían 1 req/s cada uno (ninguno viola su límite), pero la latencia p99 sube de 40ms a 12s y el throughput útil cae casi a cero. ¿Qué mecanismo faltó?',
      options: [
        'Cambiar de Token Bucket a Sliding Window Log para ser más exacto por usuario.',
        'Load Shedding basado en saturación/concurrencia global (y colas acotadas) con priorización de tráfico crítico.',
        'Aumentar el timeout del Load Balancer a 60 segundos para dar tiempo a que terminen.',
        'Cambiar el código HTTP de 429 a 502.',
      ],
      correctIndex: 1,
      explanation:
        'El Rate Limiting por cliente no protege contra carga agregada de miles de clientes legítimos. Como documenta AWS Builders Library, necesitas Load Shedding y colas acotadas (LIFO/CoDel o prioridad) para no malgastar CPU procesando peticiones cuyo cliente ya abortó.',
      sourceId: 'aws-load-shedding',
    },
    {
      id: 'q-rl-3',
      bloomLevel: 'Evaluar',
      prompt:
        'Un equipo propone limitar llamadas a un endpoint de generación de reportes pesados (15s de CPU por petición) con un Token Bucket de 10 req/min por tenant. ¿Cuál es el riesgo principal que Stripe destacó para este tipo de cargas?',
      options: [
        'Token Bucket no funciona con Redis.',
        'Un tenant puede lanzar las 10 peticiones simultáneamente al segundo 0, acaparando 10 workers durante 15 segundos seguidos; falta un Concurrent Requests Limiter.',
        'HTTP 429 no está soportado para endpoints POST.',
        'Los scripts Lua no soportan números decimales.',
      ],
      correctIndex: 1,
      explanation:
        'Las tasas por minuto no controlan el pico de concurrencia simultánea cuando las peticiones son lentas. Por la Ley de Little, 10 peticiones lentas en paralelo bloquean workers preciosos; por eso Stripe combina Request Rate Limiter con Concurrent Requests Limiter.',
      sourceId: 'stripe-rate-limiters',
    },
  ],
  flashcards: [
    {
      id: 'fc-rl-1',
      moduleId: 'rate-limiting',
      front: '¿Cuál es el defecto fundamental de Fixed Window Counter y cómo lo resuelve Sliding Window Counter en O(1) memoria?',
      back: 'Fixed Window permite hasta 2× el límite en la frontera entre dos ventanas. Sliding Window Counter calcula C_est = C_prev·(1 - t/W) + C_curr usando solo 2 contadores.',
      whyItMatters: 'Es el patrón usado por Cloudflare a escala de millones de dominios sin pagar el coste de memoria O(N) de Sliding Window Log.',
      tags: ['rate-limiting', 'algoritmos'],
    },
    {
      id: 'fc-rl-2',
      moduleId: 'rate-limiting',
      front: '¿Por qué es peligroso hacer redis.get() + if + redis.incr() en un rate limiter distribuido?',
      back: 'Produce una race condition TOCTOU (Time-Of-Check to Time-Of-Use): múltiples instancias leen el mismo contador simultáneamente y permiten ráfagas muy superiores al límite. Debe ejecutarse atómicamente vía Lua script (EVALSHA).',
      whyItMatters: 'Es uno de los errores más frecuentes en código generado por agentes IA.',
      tags: ['redis', 'concurrencia', 'auditoria-ia'],
    },
    {
      id: 'fc-rl-3',
      moduleId: 'rate-limiting',
      front: '¿Cuál es la diferencia esencial entre Rate Limiting y Load Shedding?',
      back: 'Rate Limiting impone cuotas por identidad (tenant/IP/API key) para equidad y abuso; Load Shedding descarta tráfico según la saturación real del servidor (cola/CPU/concurrencia) para evitar colapso global y preservar tráfico crítico.',
      whyItMatters: 'Miles de usuarios cumpliendo su cuota individual aún pueden tumbar tu clúster sin Load Shedding.',
      tags: ['resiliencia', 'aws', 'stripe'],
    },
  ],
  sourceIds: ['stripe-rate-limiters', 'cloudflare-rate-limiting', 'rfc-6585', 'aws-load-shedding'],
};
