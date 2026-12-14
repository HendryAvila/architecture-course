import { OfficialDocParam, ProductionScenario, VisualBlueprint } from '../../types/course';

export interface ModuleExpertEnrichment {
  extraSourceIds: string[];
  visualBlueprints: VisualBlueprint[];
  productionScenarios: ProductionScenario[];
  officialDocParams: OfficialDocParam[];
}

export const EXPERT_ENRICHMENTS_1_4: Record<string, ModuleExpertEnrichment> = {
  'rate-limiting': {
    extraSourceIds: ['redis-lua-docs', 'envoy-circuit-breaking', 'google-sre-cascading'],
    visualBlueprints: [
      {
        id: 'bp-rl-defense-layers',
        title: 'Arquitectura Multi-Capa de Admisión y Load Shedding (Edge → Gateway → Worker)',
        caption: 'Cómo las plataformas a hiperescala combinan límites locales rápidos, cuotas globales en Redis y descarte adaptativo en el backend.',
        layout: 'pipeline',
        nodes: [
          {
            id: 'edge',
            label: 'Edge / CDN (L4+L7)',
            sublabel: 'Cloudflare / WAF',
            tone: 'cyan',
            detail:
              'Absorbe floods DDoS volumétricos y aplica Sliding Window Counter por IP/ASN en memoria local del PoP (<1ms) antes de que el tráfico llegue al origen.',
          },
          {
            id: 'gateway',
            label: 'API Gateway (Envoy)',
            sublabel: 'Token Bucket + Concurrencia',
            tone: 'violet',
            detail:
              'Aplica cuotas por tenant_id/API key ejecutando Lua EVALSHA en Redis Cluster con hash tag {tenant_id}. Si Redis supera 20ms de timeout, aplica política fail-open con límite local conservador.',
          },
          {
            id: 'redis',
            label: 'Redis Cluster (Lua)',
            sublabel: 'EVALSHA + TIME atómico',
            tone: 'amber',
            detail:
              'Fuente de verdad distribuida sub-milisegundo. Todas las claves de un script Lua deben declararse en KEYS[] y caer en el mismo hash slot ({tenant}) para funcionar en Redis Cluster.',
          },
          {
            id: 'shedder',
            label: 'Backend Load Shedder',
            sublabel: 'Prioridad + CoDel / Little',
            tone: 'emerald',
            detail:
              'Mide profundidad real de cola y concurrencia en vuelo. Cuando supera el umbral, rechaza tráfico Tier-3 (analytics/reportes) con 429/503 preservando el 100% de capacidad para Tier-1 (pagos).',
          },
        ],
        edges: [
          { from: 'edge', to: 'gateway', label: 'Tráfico filtrado', tone: 'cyan' },
          { from: 'gateway', to: 'redis', label: 'EVALSHA <2ms', tone: 'amber' },
          { from: 'redis', to: 'shedder', label: 'Admitido + Prioridad', tone: 'emerald' },
        ],
        keyTakeaway:
          'Nunca pongas toda tu protección en un solo lugar: el Edge para volumen bruto, Gateway+Redis para equidad por tenant y el Backend para Load Shedding por saturación real.',
      },
      {
        id: 'bp-rl-war-room-playbook',
        title: 'Playbook Visual de War Room: Detener la Espiral de Muerte (Cap 60% CPU → Escalar N)',
        caption: 'Secuencia exacta de 4 pasos que separa una degradación parcial controlada de una caída global de 100%.',
        layout: 'pipeline',
        nodes: [
          {
            id: 'spike',
            label: '1. Pico 2.5× Detectado',
            sublabel: 'CPU > 85% · Riesgo OOM/Liveness',
            tone: 'rose',
            detail:
              'Un pico súbito empuja a las instancias por encima del codo M/M/1 (70%). Si muere 1 instancia, las N-1 restantes heredan su carga y mueren en dominó en <30s.',
          },
          {
            id: 'cap-inst',
            label: '2. Fijar R_inst al 60% CPU (<5s)',
            sublabel: 'Rate Limit local por pod + 429',
            tone: 'amber',
            detail:
              'Calculas R_inst = λ_inst · (60 - U_base)/(U_obs - U_base) · 0.90 y lo aplicas inmediatamente en el sidecar/middleware de cada instancia. El excedente recibe 429, pero TODAS las instancias sobreviven al 60% CPU sirviendo 200 OK rápidos.',
          },
          {
            id: 'scale-out',
            label: '3. Escalar N → N_req (+N+1)',
            sublabel: 'HPA / Escala manual (45–90s warmup)',
            tone: 'cyan',
            detail:
              'Mientras las instancias protegidas atienden el tráfico base sin morir, levantas N_req = ceil(λ_pico / R_inst) + margen N+1. Los pods nuevos arrancan en calma y pasan Readiness.',
          },
          {
            id: 'recover',
            label: '4. Capacidad Global Restaurada',
            sublabel: 'N_req × R_inst >= λ_pico · 0% 429',
            tone: 'emerald',
            detail:
              'Como el límite está fijado POR INSTANCIA (R_inst), al duplicar pods tu capacidad global se duplica automáticamente, los 429 caen a 0% y el clúster opera estable bajo el 60% CPU.',
          },
        ],
        edges: [
          { from: 'spike', to: 'cap-inst', label: 'Acción inmediata', tone: 'rose' },
          { from: 'cap-inst', to: 'scale-out', label: 'Hemorragia detenida', tone: 'amber' },
          { from: 'scale-out', to: 'recover', label: 'Pods Ready', tone: 'emerald' },
        ],
        keyTakeaway:
          'Poner el Rate Limit POR INSTANCIA (protegiendo el 60% CPU) resuelve dos problemas a la vez: frena la muerte en cascada al instante Y escala linealmente tu techo global cada vez que entra un pod nuevo.',
      },
    ],
    productionScenarios: [
      {
        id: 'sc-rl-global-cluster',
        title: 'Escenario 1: Rate Limiter en Redis Cluster con 40.000 req/s y una Hot Key corporativa',
        difficulty: 'Staff',
        trafficProfile: '40.000 req/s globales · 1 cliente enterprise genera 18.000 req/s sobre la misma API Key',
        symptomOrGoal:
          'Un único shard de Redis alcanza 100% CPU por la hot key del cliente enterprise, subiendo la latencia de evaluación de 0.8ms a 65ms para todos los demás tenants en ese mismo hash slot.',
        stepByStepTrace: [
          '1. Todas las 30 instancias de API Gateway llaman EVALSHA contra el mismo slot de Redis en cada request (18.000 round-trips/s hacia un solo núcleo Redis).',
          '2. El hilo único de ese shard Redis se satura y encola comandos de otros 2.000 tenants que comparten el mismo slot.',
          '3. Se introduce Local Quota Batching (Token Leasing): cada instancia pide a Redis bloques de 50 tokens de golpe cada ~100ms, consumiéndolos en RAM local en nanosegundos.',
          '4. El tráfico a Redis por esa hot key cae 50× (de 18.000/s a 360/s) manteniendo precisión global dentro de un margen acotado de ±(N_instancias × batch).',
        ],
        quantitativeBreakdown:
          'Reducción de carga Redis: 18.000 ops/s ÷ 50 tokens/lote = 360 ops/s (ahorro del 98% de CPU en Redis). Error máximo acotado en ráfaga: 30 instancias × 50 = 1.500 tokens (~83ms de tráfico de ese tenant).',
        expertSolution:
          'Usar Rate Limiting jerárquico (Local Token Bucket alimentado por bloques desde Redis Lua) + Envoy Local Rate Limit como segunda barrera en memoria por pod.',
        sourceId: 'redis-lua-docs',
      },
      {
        id: 'sc-rl-cost-based',
        title: 'Escenario 2: Cost-Based Rate Limiting en API GraphQL / LLM',
        difficulty: 'Principal',
        trafficProfile: '100 req/min por tenant · algunas queries cuestan 1ms y otras (joins profundos / 4K tokens LLM) cuestan 3.500ms',
        symptomOrGoal:
          'Contar "1 request = 1 token" permite que un usuario envíe 100 queries complejas por minuto agotando el clúster mientras usuarios con queries livianas sufren timeouts.',
        stepByStepTrace: [
          '1. Antes de ejecutar la consulta, un analizador estático calcula un costo estimado C (p. ej. profundidad AST GraphQL o tokens estimados del prompt).',
          '2. El Token Bucket descuenta C tokens atómicamente en Lua (en vez de 1) y devuelve RateLimit-Remaining en unidades de costo.',
          '3. Al finalizar la ejecución real (ej. tokens reales generados por el LLM), se reconcilia la diferencia (devolver o descontar saldo remanente) y se combina con un Concurrent Requests Limiter.',
        ],
        quantitativeBreakdown:
          'Si un worker soporta 2.000 unidades de costo/seg y cada tenant tiene r = 100 unidades/s (B = 500), una query pesada de costo 250 consume media cubeta inmediatamente, frenando abuso sin bloquear 250 queries ligeras de costo 1.',
        expertSolution:
          'Combinar Token Bucket ponderado por costo (`cost = ARGV[3]`) con Envoy `max_requests` y limitador de concurrencia simultánea estilo Stripe.',
        sourceId: 'stripe-rate-limiters',
      },
      {
        id: 'sc-rl-war-room-cpu60',
        title: 'Escenario 3 (War Room): Pico de 3.200 req/s matando instancias — cálculo de R_inst al 60% CPU',
        difficulty: 'Staff',
        trafficProfile: 'Estado normal: N = 6 instancias, 1.800 req/s totales (300 req/s/inst), CPU = 48% (CPU base = 8%) · Pico súbito: 3.200 req/s',
        symptomOrGoal:
          'A las 14:05 el tráfico salta a 3.200 req/s (533 req/s por instancia). 2 pods mueren por OOM/Liveness Probe; los 4 sobrevivientes reciben 800 req/s cada uno y toda la API cae al 0% de disponibilidad.',
        stepByStepTrace: [
          '1. Se toma la telemetría previa al colapso (zona lineal sana): 300 req/s/inst producían 48% CPU con 8% base → costo marginal c_req = (48 - 8) / 300 = 0.1333% CPU por req/s.',
          '2. Se calcula el límite máximo por instancia para no cruzar 60% CPU (antes del trigger HPA): CPU útil = 60 - 8 = 52% → techo teórico = 52 / 0.1333 = 390 req/s/inst.',
          '3. Aplicando margen de seguridad S = 0.90 (por skew de balanceo y GC): R_inst = floor(390 × 0.90) = 351 req/s por instancia.',
          '4. Acción 1 (t=0s): se activa local rate limit de 350 req/s/inst en Envoy/middleware. Las 6 instancias quedan estables al ~55% CPU sirviendo 2.100 req/s con HTTP 200 rápidos y rechazando 1.100 req/s con 429 (0 muertes más!).',
          '5. Acción 2 (t=30–90s): se calcula N_req = ceil(3.200 / 350) = 10 instancias (se escala a 12 para margen N+2). Al entrar las 12 instancias en Ready, 12 × 350 = 4.200 req/s de capacidad segura → los 429 caen a 0%!',
        ],
        quantitativeBreakdown:
          'Sin R_inst: 0% éxito (caída total en cascada en 25s). Con R_inst=350 + escalado a 12 pods: 66% éxito inmediato durante el primer minuto y 100% éxito sostenido bajo 55% CPU tras el warmup.',
        expertSolution:
          'Configurar permanentemente un Rate Limit local por instancia calibrado al 60–65% CPU (Envoy `local_ratelimit` o Load Shedder en proceso) + HPA al 60% CPU + eliminar Liveness Probes dependientes de CPU/DB.',
        sourceId: 'google-sre-cascading',
      },
    ],
    officialDocParams: [
      {
        system: 'Redis Lua (Official Docs)',
        parameter: 'EVALSHA + KEYS[] con {hash_tag}',
        recommended: 'Declarar toda clave en KEYS[] y usar {tenant_id} en Redis Cluster',
        whyItMatters:
          'Redis Cluster exige que todas las claves tocadas por un script Lua vivan en el mismo hash slot (0–16383); usar EVALSHA evita reenviar el texto del script en cada petición.',
        sourceId: 'redis-lua-docs',
      },
      {
        system: 'Envoy Proxy (Official Docs)',
        parameter: 'circuit_breakers.thresholds.max_pending_requests',
        recommended: 'Acotar estrictamente según Ley de Little (ej. 2× concurrencia pico sana)',
        whyItMatters:
          'Evita colas infinitas en el proxy cuando el upstream se vuelve lento, ejecutando Load Shedding inmediato con HTTP 503/429.',
        sourceId: 'envoy-circuit-breaking',
      },
      {
        system: 'IETF RFC 6585',
        parameter: 'HTTP 429 + Retry-After',
        recommended: 'Incluir Retry-After en segundos y RateLimit-Reset',
        whyItMatters:
          'Comunica explícitamente backpressure a SDKs cooperativos para diferenciar cuota agotada de caída del servicio (503).',
        sourceId: 'rfc-6585',
      },
      {
        system: 'Google SRE Book (Cap. 22)',
        parameter: 'Per-Instance Rate Limit / Load Shedding al ~60% CPU',
        recommended: 'Calibrar R_inst con factor S=0.90 + Liveness Probes independientes de carga',
        whyItMatters:
          'Rompe la Espiral de la Muerte evitando que 1 pod caído derrumbe a los N-1 sobrevivientes antes de que el auto-scaling complete el warmup.',
        sourceId: 'google-sre-cascading',
      },
    ],
  },

  'scaling-hashing': {
    extraSourceIds: ['k8s-hpa-docs', 'k8s-pdb-docs'],
    visualBlueprints: [
      {
        id: 'bp-scale-k8s-shutdown',
        title: 'Ciclo de Vida Seguro en Kubernetes: Escala, PgBouncer y Graceful Shutdown Sin 502s',
        caption: 'Por qué los despliegues y el auto-scaling producen errores HTTP 502 si no sincronizas kube-proxy, preStop y connection pooling.',
        layout: 'pipeline',
        nodes: [
          {
            id: 'ingress',
            label: 'L4/L7 Ingress + kube-proxy',
            sublabel: 'Actualización asíncrona endpoints',
            tone: 'cyan',
            detail:
              'Al terminar un pod, Kubernetes elimina su IP de EndpointSlices EN PARALELO a enviar SIGTERM al contenedor. Durante 1–5s todavía pueden llegar requests al pod saliente.',
          },
          {
            id: 'prestop',
            label: 'Pod preStop: sleep 5',
            sublabel: 'Drenaje antes de SIGTERM',
            tone: 'violet',
            detail:
              'Un lifecycle preStop de 5s da tiempo a kube-proxy/ALB para sacar el pod de rotación mientras sigue sirviendo peticiones en vuelo antes de cerrar el socket HTTP.',
          },
          {
            id: 'pgbouncer',
            label: 'PgBouncer (Transaction Pool)',
            sublabel: '200 pods → 60 conexiones DB',
            tone: 'emerald',
            detail:
              'Multiplexa miles de conexiones ligeras de pods efímeros hacia un pool compacto y fijo en PostgreSQL (evitando agotar max_connections ni memoria RAM por backend process).',
          },
          {
            id: 'pdb',
            label: 'HPA Behavior + PDB',
            sublabel: 'scaleDown 300s · minAvailable 80%',
            tone: 'amber',
            detail:
              'Estabiliza el scale-in evitando flapping y garantiza con PodDisruptionBudget que un upgrade de nodos nunca tumbe suficientes réplicas como para saturar el clúster.',
          },
        ],
        edges: [
          { from: 'ingress', to: 'prestop', label: 'Tráfico en vuelo', tone: 'cyan' },
          { from: 'prestop', to: 'pgbouncer', label: 'Queries drenadas', tone: 'emerald' },
          { from: 'pgbouncer', to: 'pdb', label: 'Protección operativa', tone: 'amber' },
        ],
        keyTakeaway:
          'Escalar de 4 a 80 pods de forma confiable exige resolver tanto el pico (PgBouncer + métricas de concurrencia) como el descenso y apagado (preStop + PDB + stabilizationWindow).',
      },
    ],
    productionScenarios: [
      {
        id: 'sc-scale-k8s-502',
        title: 'Escenario 1: Tormenta de errores HTTP 502 cada vez que el HPA reduce réplicas o despliegas',
        difficulty: 'Staff',
        trafficProfile: '3.500 req/s · 25 pods Node.js/Go en Kubernetes · despliegues 10 veces/día',
        symptomOrGoal:
          'Cada despliegue o scale-down produce 40–150 errores 502 Bad Gateway aunque el código nuevo no tiene bugs.',
        stepByStepTrace: [
          '1. Kubernetes marca el pod como Terminating y simultáneamente notifica al API Server (para actualizar iptables/Envoy) y envía SIGTERM al proceso.',
          '2. El proceso Node.js cierra inmediatamente el servidor HTTP en 20ms, pero Envoy/AWS ALB tarda ~2 segundos en sacar esa IP del target group.',
          '3. Durante esos 2 segundos, cientos de peticiones nuevas golpean el puerto cerrado y reciben Connection Refused → 502.',
          '4. Solución oficial: añadir `preStop: { exec: { command: ["sh", "-c", "sleep 5"] } }`, dejar de aceptar keep-alive tras SIGTERM (`server.close()`), esperar requests en vuelo y configurar `terminationGracePeriodSeconds: 45`.',
        ],
        quantitativeBreakdown:
          '3.500 req/s ÷ 25 pods = 140 req/s por pod. Una ventana desincronizada de apenas 1.5s genera 210 peticiones golpeando un pod cerrado en cada rotación.',
        expertSolution:
          'Sincronizar readinessProbe + preStop sleep (5–10s) + manejo explícito de SIGTERM + PodDisruptionBudget (`maxUnavailable: 1`).',
        sourceId: 'k8s-pdb-docs',
      },
      {
        id: 'sc-scale-shuffle',
        title: 'Escenario 2: Aislamiento de Blast Radius con Shuffle Sharding ante un Poison Pill',
        difficulty: 'Principal',
        trafficProfile: '500 clientes SaaS multi-tenant compartiendo 12 workers',
        symptomOrGoal:
          'Un cliente envía una query patológica que provoca OOM crash en el worker que la procesa; al reintentar el cliente contra el Load Balancer plano, tumba los 12 workers en 90 segundos afectando a los 500 clientes.',
        stepByStepTrace: [
          '1. Con un pool plano (Round Robin), 12 reintentos del cliente patológico tocan los 12 workers.',
          '2. Con particionamiento fijo en 6 shards de 2 workers, el fallo afecta al 16.7% (83 clientes).',
          '3. Con Shuffle Sharding (k=2 workers asignados por hash determinista entre N=12), existen C(12,2) = 66 combinaciones distintas.',
          '4. El cliente patológico solo puede tumbar sus 2 workers; solo 1/66 (~1.5% = ~7 clientes) comparte exactamente el mismo par, mientras el 98.5% restante conmuta a su segundo worker sano!',
        ],
        quantitativeBreakdown:
          'C(12,2) = 66 shards virtuales con el MISMO hardware de 12 nodos (0% costo extra de servidores, reducción de impacto >10× frente a shards fijos y >65× frente a pool plano).',
        expertSolution:
          'Implementar Shuffle Sharding en el enrutador L7 (Route 53 / AWS Builders Library pattern) combinado con detección de OOM y cuarentena automática.',
        sourceId: 'aws-shuffle-sharding',
      },
    ],
    officialDocParams: [
      {
        system: 'Kubernetes HPA (Official Docs)',
        parameter: 'behavior.scaleDown.stabilizationWindowSeconds',
        recommended: '300 (5 min) para scaleDown · 0–30s para scaleUp',
        whyItMatters:
          'Previene thrashing (escalar arriba y abajo cada minuto) protegiendo cachés L1 calientes y evitando cold starts innecesarios.',
        sourceId: 'k8s-hpa-docs',
      },
      {
        system: 'Kubernetes PDB (Official Docs)',
        parameter: 'spec.minAvailable / spec.maxUnavailable',
        recommended: 'maxUnavailable: 1 (o minAvailable: 80% en flotas grandes)',
        whyItMatters:
          'Impide que drenados de nodos o mantenimientos de clúster evacuen demasiados pods simultáneamente.',
        sourceId: 'k8s-pdb-docs',
      },
      {
        system: 'PgBouncer + PostgreSQL',
        parameter: 'pool_mode = transaction',
        recommended: 'max_client_conn = 5000 · default_pool_size = 20–40 por DB',
        whyItMatters:
          'Permite escalar pods de aplicación libremente sin multiplicar procesos OS de PostgreSQL ni contención de locks (mantiene σ bajo en USL).',
        sourceId: 'gunther-usl',
      },
    ],
  },

  'caching-stampede': {
    extraSourceIds: ['redis-eviction-docs', 'rfc-5861'],
    visualBlueprints: [
      {
        id: 'bp-cache-swr-layers',
        title: 'Flujo Completo Anti-Stampede: CDN (RFC 5861) → L1 Local → Bloom → L2 Redis + Singleflight',
        caption: 'Cómo encadenar capas de memoria y directivas HTTP para que un producto viral no derribe jamás la base de datos.',
        layout: 'pipeline',
        nodes: [
          {
            id: 'cdn',
            label: 'CDN Edge (RFC 5861)',
            sublabel: 'stale-while-revalidate=60',
            tone: 'emerald',
            detail:
              'Sirve la respuesta cacheada en <15ms incluso cuando expiró max-age, disparando una única revalidación en segundo plano al origen (y stale-if-error=86400 si el origen cae).',
          },
          {
            id: 'l1',
            label: 'L1 In-Process (W-TinyLFU)',
            sublabel: 'TTL 3–5s · Hot Keys',
            tone: 'cyan',
            detail:
              'Absorbe claves Zipf extremas (ej. home o celebridad) en nanosegundos sin cruzar la red hacia Redis, eliminando hot-shard bottlenecks.',
          },
          {
            id: 'bloom',
            label: 'Bloom Filter + Singleflight',
            sublabel: '0 misses falsos · 1 líder',
            tone: 'violet',
            detail:
              'Descarta IDs inexistentes (Cache Penetration) en O(1) y agrupa peticiones concurrentes por clave en una sola promesa en vuelo hacia L2/DB.',
          },
          {
            id: 'redis-l2',
            label: 'Redis L2 (allkeys-lfu)',
            sublabel: 'TTL + Jitter ±20% + Version',
            tone: 'amber',
            detail:
              'Almacena valores serializados con prefijo de versión (v2:{id}), TTL aleatorizado contra avalanchas y política allkeys-lfu para proteger objetos frecuentes de scans puntuales.',
          },
        ],
        edges: [
          { from: 'cdn', to: 'l1', label: 'Miss / Revalidate', tone: 'cyan' },
          { from: 'l1', to: 'bloom', label: 'L1 Miss', tone: 'violet' },
          { from: 'bloom', to: 'redis-l2', label: '1 request coalesced', tone: 'amber' },
        ],
        keyTakeaway:
          'Cada capa resuelve un modo de fallo distinto: RFC 5861 oculta latencia de refresco, L1 absorbe hot keys, Bloom detiene penetración y Singleflight+Jitter previenen stampedes.',
      },
    ],
    productionScenarios: [
      {
        id: 'sc-cache-oom-bigkey',
        title: 'Escenario 1: Redis entra en OOM y latencia de 400ms por BigKeys y política noeviction',
        difficulty: 'Staff',
        trafficProfile: '16GB RAM Redis · 60.000 ops/s · equipo guarda un JSON de catálogo completo de 12MB en 1 clave',
        symptomOrGoal:
          'Al llegar a 16GB, las escrituras de sesión fallan con `OOM command not allowed` y cada lectura de la clave de 12MB congela el hilo único de Redis durante varios milisegundos.',
        stepByStepTrace: [
          '1. Redis venía con `maxmemory-policy noeviction` por defecto: al llenar memoria rechaza todo SET/INCR.',
          '2. Además, una clave BigKey de 12MB leída 80 veces/seg consume ~960 MB/s de ancho de banda de red y bloquea el event loop serializando/borrando memoria (DEL bloqueante en vez de UNLINK).',
          '3. Diagnóstico: `redis-cli --bigkeys` + `MEMORY USAGE key`.',
          '4. Corrección: separar Redis de Sesiones/Rate-Limiting (persistente/crítico) del Redis de Caché (`maxmemory-policy allkeys-lfu`), dividir la BigKey en entradas granulares (<50KB) con compresión Zstd/LZ4 y usar `UNLINK` asíncrono.',
        ],
        quantitativeBreakdown:
          'Una clave de 12MB a 80 req/s = 960 MB/s (~7.7 Gbps) saturando la NIC de un nodo Redis estándar y bloqueando ~500 comandos vecinos en cola.',
        expertSolution:
          'Aislar cachés evictables (`allkeys-lfu`) de almacenes de estado, imponer límite de tamaño de payload (<100KB) y usar `UNLINK` + `lazyfree-lazy-eviction yes`.',
        sourceId: 'redis-eviction-docs',
      },
      {
        id: 'sc-cache-swr',
        title: 'Escenario 2: Mantener 100% disponibilidad de catálogo durante caída de PostgreSQL con RFC 5861',
        difficulty: 'Senior',
        trafficProfile: '12.000 req/s de lectura en ficha de producto · failover de PostgreSQL dura 35 segundos',
        symptomOrGoal:
          'Durante el failover de 35s del primario SQL, cualquier cache miss devuelve error 500 a miles de compradores.',
        stepByStepTrace: [
          '1. En respuestas públicas de catálogo, se emite `Cache-Control: public, max-age=60, stale-while-revalidate=300, stale-if-error=3600`.',
          '2. Cuando el primario SQL entra en failover, el CDN y la caché de aplicación detectan el error 5xx del origen y siguen sirviendo la última versión válida (`stale-if-error`) con 200 OK.',
          '3. Al recuperarse PostgreSQL tras 35s, la revalidación en segundo plano actualiza las claves gradualmente gracias al TTL jitter sin provocar estampida.',
        ],
        quantitativeBreakdown:
          'Con 12.000 req/s y 35s de failover, sin `stale-if-error` se pierden hasta ~420.000 impresiones de producto; con RFC 5861 el impacto visible para el usuario cae cerca del 0%.',
        expertSolution:
          'Adoptar cabeceras RFC 5861 (`stale-while-revalidate` + `stale-if-error`) en Edge/CDN y caché secundaria de respaldo (Gutter pool / fallback stale) en la app.',
        sourceId: 'rfc-5861',
      },
    ],
    officialDocParams: [
      {
        system: 'Redis Eviction (Official Docs)',
        parameter: 'maxmemory-policy = allkeys-lfu',
        recommended: 'allkeys-lfu (con lfu-decay-time=1) para cachés generales',
        whyItMatters:
          'Protege las claves realmente calientes frente a scans masivos únicos mejor que LRU clásico, y evita caídas por OOM (noeviction).',
        sourceId: 'redis-eviction-docs',
      },
      {
        system: 'Redis Memory (Official Docs)',
        parameter: 'lazyfree-lazy-eviction = yes / UNLINK',
        recommended: 'Activado siempre en producción',
        whyItMatters:
          'Libera memoria de claves expiradas o evictadas en un hilo de fondo, evitando picos de latencia p99 en el hilo principal de Redis.',
        sourceId: 'redis-eviction-docs',
      },
      {
        system: 'IETF RFC 5861',
        parameter: 'stale-while-revalidate & stale-if-error',
        recommended: 'max-age=60, stale-while-revalidate=300, stale-if-error=3600',
        whyItMatters:
          'Desacopla la latencia del usuario de los tiempos de recomputación y blinda lecturas ante caídas breves del origen.',
        sourceId: 'rfc-5861',
      },
    ],
  },

  'storage-replication': {
    extraSourceIds: ['postgres-isolation-docs', 'postgres-vacuum-docs'],
    visualBlueprints: [
      {
        id: 'bp-db-mvcc-wal',
        title: 'Anatomía Interna de PostgreSQL: MVCC, Shared Buffers, WAL & Autovacuum',
        caption: 'Por qué un UPDATE en PostgreSQL nunca sobreescribe in-place (crea una nueva tupla) y cómo afecta índices, aislamiento y Vacuum.',
        layout: 'layered',
        nodes: [
          {
            id: 'tx',
            label: 'Capa 1: Transacción + Snapshot MVCC (xmin / xmax)',
            sublabel: 'Read Committed vs Repeatable Read vs Serializable (SSI)',
            tone: 'cyan',
            detail:
              'Cada fila guarda xmin (TXID creadora) y xmax (TXID que la borró/actualizó). Los lectores nunca bloquean escritores ni viceversa; en Read Committed cada query ve un nuevo snapshot, mientras Repeatable Read fija el snapshot al inicio de la transacción.',
          },
          {
            id: 'wal',
            label: 'Capa 2: WAL (Write-Ahead Log) + fsync',
            sublabel: 'Durabilidad secuencial + Streaming Replication',
            tone: 'emerald',
            detail:
              'Antes de confirmar COMMIT, el cambio se persiste secuencialmente en el WAL. Las réplicas Hot Standby consumen este mismo stream WAL para replicar cambios (asíncrono o synchronous_commit).',
          },
          {
            id: 'heap',
            label: 'Capa 3: Heap Pages (8KB) + B-Tree Indexes + HOT Updates',
            sublabel: 'Tuplas vivas + Tuplas muertas (dead tuples)',
            tone: 'amber',
            detail:
              'Un UPDATE inserta una versión nueva de la fila. Si no modifica columnas indexadas y hay espacio en la misma página (fillfactor < 100%), PostgreSQL aplica HOT (Heap-Only Tuple) evitando actualizar todos los índices!',
          },
          {
            id: 'vacuum',
            label: 'Capa 4: Autovacuum & Visibility Map',
            sublabel: 'Reclama espacio + habilita Index-Only Scans + evita TXID wraparound',
            tone: 'violet',
            detail:
              'Limpia tuplas muertas que ya ningún snapshot necesita, actualiza el Visibility Map (requisito para que un Covering Index no tenga que ir al Heap!) y congela XIDs antiguos.',
          },
        ],
        edges: [
          { from: 'tx', to: 'wal', label: 'Registro secuencial antes de COMMIT', tone: 'emerald' },
          { from: 'wal', to: 'heap', label: 'Checkpoint diferido a disco', tone: 'amber' },
          { from: 'heap', to: 'vacuum', label: 'Recolección asíncrona de bloat', tone: 'violet' },
        ],
        keyTakeaway:
          'Entender MVCC + Autovacuum explica el 80% de los problemas de degradación progresiva en PostgreSQL bajo cargas con muchos UPDATEs.',
      },
    ],
    productionScenarios: [
      {
        id: 'sc-db-write-skew',
        title: 'Escenario 1: Write Skew silencioso en guardias médicas / reservas bajo Repeatable Read',
        difficulty: 'Principal',
        trafficProfile: 'Regla de negocio: siempre debe quedar al menos 1 médico de guardia en el turno',
        symptomOrGoal:
          'Dos médicos pulsan "Solicitar descanso" en el mismo milisegundo. Incluso bajo `REPEATABLE READ` (Snapshot Isolation), ¡ambos consiguen salirse y el hospital queda con 0 médicos!',
        stepByStepTrace: [
          '1. Tx A y Tx B inician snapshot simultáneamente: ambas ven 2 médicos activos (`SELECT COUNT(*) FROM on_call WHERE shift=1` → 2).',
          '2. Tx A ejecuta `UPDATE on_call SET active=false WHERE doctor_id=1` y hace COMMIT.',
          '3. Tx B ejecuta `UPDATE on_call SET active=false WHERE doctor_id=2` y hace COMMIT.',
          '4. Como modificaron FILAS DISTINTAS, Snapshot Isolation (Repeatable Read) NO detecta conflicto de escritura-escritura → ¡invariante rota (Write Skew)!',
        ],
        quantitativeBreakdown:
          'Anomalía clásica documentada en PostgreSQL Official Docs (Cap. 13.2) y DDIA Cap. 7: ocurre siempre que dos transacciones leen una precondición compartida y escriben objetos disjuntos.',
        expertSolution:
          'Bloquear explícitamente el conjunto padre (`SELECT ... FROM shifts WHERE id=1 FOR UPDATE` — materializing conflicts) O ejecutar la transacción con `ISOLATION LEVEL SERIALIZABLE` (SSI en PostgreSQL) con lógica de reintento ante error SQLSTATE `40001`.',
        sourceId: 'postgres-isolation-docs',
      },
      {
        id: 'sc-db-vacuum-bloat',
        title: 'Escenario 2: Tabla de 500MB en PostgreSQL crece a 40GB y las queries pasan de 2ms a 800ms',
        difficulty: 'Staff',
        trafficProfile: 'Tabla `job_queue` / `sessions` con 4.000 UPDATEs/segundo y una transacción analítica olvidada abierta durante 6 horas',
        symptomOrGoal:
          'La tabla tiene solo 200.000 filas vivas pero ocupa 40GB en disco; las búsquedas por índice se degradan 400×.',
        stepByStepTrace: [
          '1. Una conexión BI/reporting dejó una transacción `IDLE IN TRANSACTION` abierta durante 6 horas.',
          '2. Por reglas de MVCC, Autovacuum NO puede reclamar ninguna tupla muerta creada después de esa transacción vieja.',
          '3. 4.000 UPDATE/s × 21.600s = 86 millones de tuplas muertas acumuladas (table & index bloat masivo).',
          '4. Solución: fijar `idle_in_transaction_session_timeout = 60s`, ajustar `autovacuum_vacuum_scale_factor = 0.02` en tablas calientes, configurar `fillfactor = 80` para habilitar HOT updates y usar `pg_repack` sin bloqueo.',
        ],
        quantitativeBreakdown:
          '86M tuplas muertas × ~450 bytes promedio ≈ 38.7 GB de espacio fantasma escaneado en cada query antes de encontrar filas vivas.',
        expertSolution:
          'Imponer `idle_in_transaction_session_timeout`, afinar Autovacuum por tabla caliente, monitorear `n_dead_tup` y jamás correr queries BI de horas contra el primario OLTP.',
        sourceId: 'postgres-vacuum-docs',
      },
    ],
    officialDocParams: [
      {
        system: 'PostgreSQL (Official Docs)',
        parameter: 'idle_in_transaction_session_timeout',
        recommended: '30s – 60s en servidores OLTP',
        whyItMatters:
          'Mata transacciones abandonadas que bloquean Autovacuum y retienen locks/snapshots indefinidamente.',
        sourceId: 'postgres-vacuum-docs',
      },
      {
        system: 'PostgreSQL (Official Docs)',
        parameter: 'ISOLATION LEVEL SERIALIZABLE / SELECT FOR UPDATE',
        recommended: 'Usar FOR UPDATE o SSI en invariantes multi-fila (saldos, cupos, guardias)',
        whyItMatters:
          'Read Committed (default) y Repeatable Read no previenen Write Skew entre filas distintas; SSI detecta ciclos de lectura-escritura y devuelve SQLSTATE 40001 para reintento seguro.',
        sourceId: 'postgres-isolation-docs',
      },
      {
        system: 'PostgreSQL (Official Docs)',
        parameter: 'autovacuum_vacuum_scale_factor (por tabla)',
        recommended: '0.01 – 0.05 en tablas grandes (>10M filas) en vez del default 0.20',
        whyItMatters:
          'El default 20% espera a acumular 20 millones de filas muertas en una tabla de 100M antes de limpiar, causando picos masivos de I/O y bloat.',
        sourceId: 'postgres-vacuum-docs',
      },
    ],
  },
};
