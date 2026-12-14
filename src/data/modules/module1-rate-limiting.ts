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
    'Calcular con rigor en un War Room el Rate Limit seguro por instancia según uso real de CPU (techo 60% antes de HPA) frente a cuántas instancias agregar para frenar una espiral de muerte en cascada.',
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
    {
      term: 'Death Spiral (Muerte en Cascada por Sobrecarga)',
      definition:
        'Efecto dominó donde 1 instancia saturada (>90% CPU) muere por OOM o Liveness Probe timeout; el Load Balancer reparte su tráfico entre las N-1 sobrevivientes, disparando su CPU y tumbando toda la flota en segundos.',
      pitfall:
        'En un War Room, intentar SOLO "agregar más instancias" sin acotar primero el Rate Limit por instancia pierde la carrera contra el cold-start (45–90s) mientras las instancias vivas mueren en cascada.',
    },
    {
      term: 'Techo Operativo de CPU (60% / Headroom HPA)',
      definition:
        'Umbral objetivo antes del "codo" no-lineal de saturación (65%–75% CPU) que deja margen para que el HPA escale nuevas instancias, absorba pausas GC y soporte la pérdida de 1–2 nodos sin colapsar.',
      pitfall:
        'Dimensionar un Rate Limit apuntando al 90%–95% de CPU es fatal: por teoría de colas (1/(1-ρ)), pasar del 60% al 90% multiplica por 4× el tiempo de espera en cola y dispara timeouts.',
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
    {
      id: 'cpu-based-rate-limit',
      name: 'Cálculo de War Room: Rate Limit por Instancia según CPU (Techo 60%) e Instancias Necesarias',
      latex: 'c_{\\text{req}} = \\frac{U_{\\text{obs}} - U_{\\text{base}}}{\\lambda_{\\text{inst}}}, \\quad R_{\\text{inst}} = \\left\\lfloor \\lambda_{\\text{inst}} \\cdot \\frac{U_{\\text{target}} - U_{\\text{base}}}{U_{\\text{obs}} - U_{\\text{base}}} \\cdot S \\right\\rfloor, \\quad N_{\\text{req}} = \\left\\lceil \\frac{\\lambda_{\\text{pico}}}{R_{\\text{inst}}} \\right\\rceil',
      meaning:
        'A partir de una medición real en zona saludable (CPU < 70%), calcula el costo marginal de CPU por req/s (c_req) y deriva el Rate Limit máximo por instancia (R_inst) para NO cruzar el 60% de CPU (antes de escalado HPA), más las instancias necesarias para un pico.',
      variables: [
        { symbol: '\\lambda_{inst}', description: 'Tráfico observado por instancia (λ_total / N_activas) en el instante de la medición.' },
        { symbol: 'U_{obs}', description: 'CPU promedio observada por instancia (ej. 48%). Ideal medir en zona lineal (<70%).' },
        { symbol: 'U_{base}', description: 'CPU en reposo / overhead del pod sin tráfico (OS, agente métricas, GC base: típico 5%–10%).' },
        { symbol: 'U_{target}', description: 'Límite objetivo de CPU por instancia (ej. 60% antes de disparar auto-scaling).' },
        { symbol: 'S', description: 'Factor de seguridad por desbalanceo de LB, GC y mezcla de endpoints (típico 0.85–0.90).' },
      ],
      insight:
        'Ejemplo real: si cada instancia atiende 300 req/s al 48% de CPU (con 8% base), el CPU útil es 40% → c_req = 40/300 = 0.133% CPU por req/s. Para techo de 60% (52% útil): R_inst = 300 × (52/40) = 390 req/s; con S=0.90 → 351 req/s por instancia. Para absorber un pico de 3.200 req/s sin pasar de 60% CPU necesitas ceil(3200 / 351) = 10 instancias!',
    },
    {
      id: 'mm1-cpu-knee',
      name: 'Curva de Colas M/M/1: Por qué 60% CPU es Sano y 90% Colapsa la Instancia',
      latex: 'W_{\\text{cola}} \\propto \\frac{1}{1 - \\rho} \\quad\\Longrightarrow\\quad \\rho=0.60 \\Rightarrow 2.5\\times, \\quad \\rho=0.90 \\Rightarrow 10\\times, \\quad \\rho=0.95 \\Rightarrow 20\\times',
      meaning:
        'La latencia por espera de CPU NO crece linealmente con el uso de CPU (ρ): a partir del ~70% entra en el codo exponencial donde los hilos se amontonan, la memoria sube (Ley de Little) y fallan los liveness probes.',
      variables: [
        { symbol: '\\rho', description: 'Utilización de CPU (0 a 1). Al 60% aún hay 40% de headroom para ráfagas y arranque de HPA.' },
      ],
      insight:
        'Mantener el Rate Limit por instancia acotado al ~60% de CPU deja margen suficiente para que el HPA detecte carga y levante nuevos pods ANTES de entrar en la espiral de muerte.',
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
    {
      id: 'poe-rl-3',
      title: 'War Room Real: ¿Agregar instancias primero o activar Rate Limit al 60% CPU primero?',
      setup:
        'En el Laboratorio 3D cambia a la pestaña "2. War Room 3D: CPU 60% & Muerte en Cascada" (4 instancias sanas, sin límite por instancia) y pulsa "Disparar Pico 2.5× (Incidente!)".',
      predictQuestion:
        'Cuando el tráfico salta de golpe a 2.600 req/s y las 4 instancias suben a >92% CPU empezando a morir una por una, ¿qué ocurre si SOLO pulsas "+ Agregar Instancias" sin activar el Rate Limit por instancia?',
      options: [
        'Las nuevas instancias arrancan en 0ms y resuelven la caída inmediatamente sin perder ningún pod.',
        'Mientras las nuevas instancias pasan por cold-start/warmup, las viejas mueren en cascada (Death Spiral) traspasando su carga a las sobrevivientes hasta provocar 100% de caída; en cambio, activar PRIMERO el Rate Limit seguro (60% CPU) frena la hemorragia al instante mientras escalan las nuevas.',
        'El Rate Limit por instancia aumenta el consumo de CPU al 100% y empeora el incidente.',
      ],
      correctIndex: 1,
      observeInstruction:
        'En el modo War Room 3D: primero prueba disparar el pico SIN rate limit viendo el efecto dominó rojo de pods muriendo aunque intentes agregar instancias; luego pulsa "Reiniciar Incidente", dispara el pico y aplica primero "🎯 Aplicar Límite Seguro 60% CPU" y después "+ Agregar Instancias".',
      explanation:
        'Principio fundamental de Google SRE (Cap. 22): el escalado de instancias tarda decenas de segundos (boot + JIT + readiness), mientras que la muerte en cascada toma segundos. El Rate Limit por instancia al 60% CPU estabiliza inmediatamente el goodput (HTTP 200 sanos + 429 controlados) comprando el tiempo necesario para que los nuevos pods entren en servicio.',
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
    {
      title: '4. Matemáticas de War Room: Rate Limit por Instancia según CPU (60%) vs Escalar Instancias',
      paragraphs: [
        'En incidentes reales de producción (War Rooms) suele surgir un debate tenso: "¿Agregamos más instancias o bajamos/activamos el Rate Limit por instancia?". La respuesta experta no es "uno u otro", sino entender la matemática exacta que conecta tráfico (λ), CPU por instancia y el ORDEN temporal correcto de ambas acciones.',
        'Paso 1 — Mide el costo marginal de CPU por req/s en zona lineal (CPU < 70%): nunca extrapoles desde una instancia ya saturada al 98% (ahí el GC y context-switching distorsionan la métrica). Si con 6 instancias recibiendo 1.800 req/s (λ_inst = 300 req/s c/u) la CPU está en 48% y en reposo sin tráfico consume 8% (U_base), entonces cada 1 req/s cuesta c_req = (48 - 8) / 300 = 0.133% CPU. Para no cruzar tu techo de 60% (52% de CPU útil disponible sobre el 8% base), el techo teórico es 52 / 0.133 = 390 req/s por instancia. Aplicando un factor de seguridad S = 0.90 (por skew del Load Balancer y variación entre endpoints), tu Rate Limit seguro por instancia es R_inst = 351 req/s.',
        'Paso 2 — ¿Por qué 60% y cómo rompe la Espiral de la Muerte?: Al 60% de CPU tienes 40% de margen para que el HPA escale nuevas réplicas sin entrar en el codo exponencial de latencia M/M/1 (1/(1-ρ)). Sin un límite local R_inst por instancia, cuando una sola instancia cruza >90% CPU y muere (por OOM o fallo de Liveness Probe), las N-1 sobrevivientes absorben su tráfico instantáneamente, cruzan también el 95% y mueren en efecto dominó más rápido de lo que el auto-scaler puede levantar pods nuevos.',
      ],
      bulletPoints: [
        'Regla de oro del War Room (Orden 1 → 2): (1) PRIMERO fija o reduce el Rate Limit por instancia a R_inst (techo 60% CPU) — efecto en <5 segundos, detiene la muerte de instancias devolviendo 429 controlados al excedente mientras el resto responde 200 OK rápido; (2) SEGUNDO escala instancias hasta N_req = ceil(λ_pico / R_inst) (+ 15–20% extra para tolerancia N+1).',
        'Trampa silenciosa del Liveness Probe: nunca configures un Liveness Probe que dependa de queries lentas o se bloquee bajo alta CPU; si Kubernetes mata una instancia solo por estar sobrecargada, dispara la Espiral de la Muerte. Usa Startup/Readiness probes limpios y Load Shedding local.',
        'Rate Limit por instancia vs Global: si el límite es por instancia (ej. Envoy local_ratelimit = 350 req/s en cada pod), escalar de 6 a 12 pods duplica automáticamente tu capacidad global de 2.100 a 4.200 req/s sin tener que recalibrar Redis en medio del incendio!',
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
    {
      id: 'q-rl-4',
      bloomLevel: 'Aplicar',
      prompt:
        'En un War Room observas que cada instancia atiende 200 req/s con 45% de CPU (y en reposo sin tráfico usa 5% de CPU base). Quieres fijar un Rate Limit por instancia para no superar el 60% de CPU (aplicando factor de seguridad S = 0.90) y necesitas absorber un pico total de 2.400 req/s. ¿Qué valores eliges?',
      options: [
        'R_inst ≈ 247 req/s por instancia y escalar al menos a N = 10 instancias (ceil(2400 / 247) = 10).',
        'R_inst = 600 req/s por instancia porque aún queda 55% de CPU libre, y bastan 4 instancias.',
        'R_inst = 200 req/s y bajar a 2 instancias para ahorrar CPU.',
        'Desactivar el rate limit y esperar a que el HPA escale cuando llegue al 95% de CPU.',
      ],
      correctIndex: 0,
      explanation:
        'Cálculo paso a paso: CPU útil observada = 45% - 5% = 40% para 200 req/s → costo marginal c_req = 40/200 = 0.20% CPU por req/s. CPU útil hasta 60% = 60% - 5% = 55% → techo teórico = 55 / 0.20 = 275 req/s. Con factor de seguridad S = 0.90 → R_inst = floor(275 × 0.90) = 247 req/s por instancia. Para 2.400 req/s: ceil(2400 / 247) = 10 instancias sanas.',
      sourceId: 'google-sre-cascading',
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
    {
      id: 'fc-rl-4',
      moduleId: 'rate-limiting',
      front: '¿Cómo calculas en un War Room el Rate Limit seguro por instancia (R_inst) para no cruzar 60% CPU y qué debes hacer primero cuando mueren pods?',
      back: '1) Fórmula: R_inst = floor(λ_inst · ((U_target - U_base) / (U_obs - U_base)) · S), con S≈0.90 y N_req = ceil(λ_pico / R_inst). 2) Orden en War Room: PRIMERO limitar R_inst por instancia para frenar la muerte en cascada (Death Spiral) en <5s; SEGUNDO escalar instancias hasta N_req mientras las vivas sobreviven.',
      whyItMatters: 'Evita que el efecto dominó mate tus pods más rápido de lo que el auto-scaler puede arrancar reemplazos.',
      tags: ['war-room', 'cpu', 'capacity-planning'],
    },
  ],
  sourceIds: ['stripe-rate-limiters', 'cloudflare-rate-limiting', 'rfc-6585', 'aws-load-shedding', 'google-sre-cascading'],
};
