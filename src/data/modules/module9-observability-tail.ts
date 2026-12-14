import { CourseModule } from '../../types/course';

export const module9ObservabilityTail: CourseModule = {
  id: 'observability-tail',
  number: 9,
  slug: 'observability-tail',
  title: 'Observabilidad Profunda, Tail Latency & Ingeniería de Performance',
  subtitle: 'Amplificación de cola (The Tail at Scale), Hedged Requests, OpenTelemetry W3C TraceContext, Tail Sampling y explosión de cardinalidad.',
  pillar: 'observability',
  level: 'Nivel Principal / Staff',
  estimatedMinutes: 65,
  labId: 'observability-tail',
  accentHex: '#0ea5e9',
  bloomObjectives: [
    'Cuantificar cómo el fan-out paralelo amplifica la probabilidad de latencia de cola (p99) según Dean & Barroso (2013) y aplicar Hedged Requests para mitigarla.',
    'Instrumentar propagación de contexto distribuido conforme al estándar W3C Trace Context (traceparent) a través de HTTP, gRPC y cabeceras Kafka.',
    'Prevenir explosiones de cardinalidad en métricas (Prometheus/OTel) y elegir entre Head-based Sampling y Tail-based Sampling.',
    'Auditar instrumentaciones de observabilidad generadas por agentes IA detectando labels ilimitados (userId), pérdida de trace context en colas y métricas promediadas engañosas.',
  ],
  hookQuestion:
    'Si cada microservicio responde rápido el 99% del tiempo (solo 1% sufre latencia de cola), ¿por qué una pantalla que hace fan-out paralelo a 50 servicios es LENTA para casi el 40% de tus usuarios?',
  mentalModel: [
    'La latencia promedio (mean / p50) miente en sistemas distribuidos. Como demostraron Jeff Dean y Luiz André Barroso en "The Tail at Scale" (Google, 2013), cuando una petición de usuario espera a que respondan N sub-llamadas en paralelo, la latencia total es el MÁXIMO de las N respuestas: basta con que 1 solo servidor sufra una pausa GC, compactación de disco o congestión TCP para frenar toda la respuesta.',
    'La observabilidad real no es "poner console.log en todos lados": es correlacionar los 3 pilares — Métricas (detección rápida con RED: Rate, Errors, Duration), Trazas Distribuidas (W3C `traceparent` para localizar el span culpable en el camino crítico) y Logs Estructurados (con `trace_id` para explicar el detalle de negocio).',
    'Un fallo silencioso habitual al instrumentar sistemas es destruir la propia infraestructura de monitoreo: meter `user_id`, `order_id` o `url` sin normalizar como etiqueta (label) de una métrica Prometheus crea millones de series temporales (Cardinality Explosion) provocando OOM en tu sistema de alertas.',
  ],
  vocabulary: [
    {
      term: 'Tail Latency Amplification',
      definition:
        'Fenómeno probabilístico por el cual la probabilidad de sufrir un evento lento crece exponencialmente con el número de llamadas en paralelo (fan-out N): P(lento) = 1 - (1 - p)^N.',
      pitfall:
        'Optimizar la mediana (p50) de 12ms a 8ms mientras tu p99 está en 900ms deja una experiencia pésima en cualquier página con fan-out >= 15.',
    },
    {
      term: 'Hedged Requests (Dean & Barroso)',
      definition:
        'Enviar una petición espejo idempotente a una segunda réplica si la primera supera el umbral p95, tomando la primera respuesta que llegue y cancelando la otra.',
      pitfall:
        'Jamás aplicar Hedged Requests a operaciones NO idempotentes (ej. POST /charges) ni sin Retry/Hedge Budget (si todo el clúster está saturado, duplicar tráfico empeora la crisis).',
    },
    {
      term: 'W3C Trace Context (traceparent)',
      definition:
        'Cabecera estándar `traceparent: 00-<trace-id>-<parent-span-id>-<flags>` propagada en cada salto síncrono o mensaje de cola para unir todos los spans en un solo árbol causal.',
      pitfall:
        'Al publicar un evento en Kafka/SQS o disparar un worker en background, si no inyectas `traceparent` en los headers del mensaje, la traza queda partida en dos islas desconectadas.',
    },
    {
      term: 'Cardinality Explosion',
      definition:
        'Crecimiento descontrolado del número único de combinaciones de labels en series temporales (ej. `http_requests_total{user_id="..."}`), agotando la RAM del TSDB.',
      pitfall:
        'Los datos de alta cardinalidad (`user_id`, `request_id`, `order_id`) pertenecen a Logs Estructurados y atributos de Spans (Tracing), NUNCA a labels de métricas Prometheus.',
    },
  ],
  formulas: [
    {
      id: 'tail-amplification',
      name: 'Amplificación de Latencia de Cola en Fan-Out Paralelo (Dean & Barroso, 2013)',
      latex: 'P(\\text{respuesta lenta}) = 1 - (1 - p_{\\text{cola}})^{N}',
      meaning:
        'Probabilidad de que al menos uno de los N nodos consultados en paralelo caiga en su percentil lento p_cola.',
      variables: [
        { symbol: 'N', description: 'Número de llamadas independientes en paralelo (fan-out).' },
        { symbol: 'p_{cola}', description: 'Probabilidad de que 1 nodo individual responda lento (ej. 0.01 para p99).' },
      ],
      insight:
        'Con p_cola = 1% (0.01): para N=10 → 9.6% lentas; para N=50 → 39.5% lentas; para N=100 → 63.4% de TODAS las respuestas del usuario sufren latencia de cola!',
    },
    {
      id: 'hedged-overhead',
      name: 'Costo Acotado de Hedged Requests al Percentil p95',
      latex: '\\text{Carga Extra} \\approx 5\\% \\quad\\text{cuando } T_{\\text{hedge}} = p_{95}',
      meaning:
        'Esperar hasta el percentil p95 antes de lanzar la petición espejo solo dispara el respaldo en el 5% de los casos, pero reduce drásticamente el p99.9.',
      variables: [
        { symbol: 'T_{hedge}', description: 'Tiempo de espera antes de lanzar la copia a otra réplica sana.' },
      ],
      insight:
        'En el benchmark publicado de Google (Bigtable), hacer hedging tras esperar 10ms redujo el p99.9 de 1.800ms a 74ms añadiendo apenas ~2% de carga adicional.',
    },
  ],
  poeChallenges: [
    {
      id: 'poe-obs-1',
      title: 'La trampa del 99% rápido bajo Fan-Out N = 16',
      setup:
        'En el laboratorio 3D de Observabilidad, fija Fan-Out N = 16 nodos, probabilidad de cola individual p = 4% y mantén "Hedged Requests" DESACTIVADO.',
      predictQuestion:
        'Si cada hoja es rápida el 96% de las veces (solo 4% lentas), ¿qué porcentaje aproximado de respuestas agregadas del usuario sufrirá latencia lenta?',
      options: [
        'Alrededor del 4%, porque corren en paralelo.',
        'Cerca del 48% (1 - 0.96^16 ≈ 48%): ¡casi la mitad de los usuarios sufren latencia de cola!',
        'Menos del 1% porque se promedian las 16 respuestas.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Fija N=16 y p=4% en el simulador 3D y lanza oleadas de peticiones. Observa cómo basta un solo servidor rojo/lento para frenar la respuesta global, y luego activa "Hedged Requests" para ver las copias violetas cortar la cola.',
      explanation:
        'La latencia paralela NO es el promedio, es el MÁXIMO. Por la fórmula 1 - (1 - 0.04)^16 ≈ 0.48, casi 1 de cada 2 peticiones toca al menos un nodo en cola. Hedged Requests reduce p_efectivo a p^2 (0.04² = 0.16%) para un solo nodo!',
    },
    {
      id: 'poe-obs-2',
      title: 'Localizando el cuello de botella real en un Árbol de Spans OpenTelemetry',
      setup:
        'Cambia el laboratorio 3D a "Árbol 3D de Distributed Trace (OpenTelemetry)" y compara la duración total del Root Span frente a cada Child Span.',
      predictQuestion:
        'Si `API Gateway` tarda 620ms totales, `Auth` tarda 18ms, `Pricing` tarda 45ms en paralelo y `Orders → Postgres (N+1)` tarda 540ms en 12 queries secuenciales, ¿dónde debes invertir esfuerzo de optimización?',
      options: [
        'Optimizar `Auth` de 18ms a 2ms usando ensamblador.',
        'Eliminar el patrón N+1 en `Orders → Postgres` (el camino crítico que representa el 87% de la latencia total) convirtiendo 12 queries secuenciales en 1 query `WHERE id = ANY($1)`.',
        'Agregar caché a `Pricing` (no está en el camino crítico).',
      ],
      correctIndex: 1,
      observeInstruction:
        'Cambia a la vista 3D de Distributed Trace e inspecciona los bloques de spans escalonados en el eje temporal X: observa la escalera roja de N+1 dominando la duración total.',
      explanation:
        'El Distributed Tracing te muestra el camino crítico exacto (Critical Path Analysis): optimizar spans fuera del camino crítico produce 0ms de mejora visible para el usuario.',
    },
  ],
  deepDiveSections: [
    {
      title: '1. Propagación de Contexto W3C (HTTP + Kafka) y Tail-Based Sampling',
      paragraphs: [
        'El estándar W3C Trace Context define la cabecera `traceparent: 00-<32-hex-trace-id>-<16-hex-span-id>-01`. En llamadas HTTP/gRPC la librería OpenTelemetry la inyecta automáticamente, pero en sistemas orientados a eventos (Kafka/RabbitMQ/SQS) debes propagar explícitamente `propagation.inject(context.active(), headers)` al producir y `propagation.extract(ROOT_CONTEXT, headers)` al consumir.',
        'A gran escala (50.000 req/s), guardar el 100% de las trazas cuesta fortunas. El Head-Based Sampling decide al inicio (ej. guardar 1% al azar), arriesgándose a descartar el 99% de los errores raros y picos p99.9! El Tail-Based Sampling (en el OpenTelemetry Collector) retiene spans brevemente en memoria y decide al finalizar la traza: guarda el 100% de trazas con error 5xx o latencia > p99, y solo 0.5% de las trazas rápidas sanas.',
      ],
    },
    {
      title: '2. Métricas RED/USE, Histogramas y el peligro de Cardinality Explosion',
      paragraphs: [
        'Para servicios solicita siempre métricas RED (Rate, Errors, Duration en histogramas — nunca promedios pre-calculados que no se pueden agregar entre pods!). Para infraestructura usa USE (Utilization, Saturation, Errors).',
        'Regla de oro de métricas: el producto cartesiano de tus labels debe ser pequeño y acotado (p. ej. `route="/orders/:id"` normalizado, `status_class="5xx"`, `method="POST"`). Jamás pongas `req.path` sin normalizar (`/orders/834921`) ni `user_id` en un Counter/Histogram de Prometheus.',
      ],
    },
  ],
  visualBlueprints: [
    {
      id: 'bp-obs-otel-pipeline',
      title: 'Arquitectura de Observabilidad Moderna: OpenTelemetry SDK → Collector (Tail Sampling) → Backends',
      caption: 'Cómo recolectar trazas, métricas y logs correlacionados sin arruinar el presupuesto ni acoplar el código a un proveedor.',
      layout: 'pipeline',
      nodes: [
        {
          id: 'sdk',
          label: 'App + OTel SDK',
          sublabel: 'W3C traceparent + RED + JSON logs',
          tone: 'cyan',
          detail:
            'Instrumenta HTTP, DB y Kafka propagando `trace_id` tanto en spans como en cada línea de log JSON estructurado (correlación Logs ↔ Traces).',
        },
        {
          id: 'collector',
          label: 'OTel Collector Gateway',
          sublabel: 'Tail-Based Sampling + PII Scrub',
          tone: 'violet',
          detail:
            'Agrupa todos los spans del mismo `trace_id`, redacta datos sensibles (PII/tarjetas) y retiene el 100% de errores y picos p99 mientras muestrea el 1% del tráfico sano.',
        },
        {
          id: 'metrics',
          label: 'TSDB (Prometheus / Mimir)',
          sublabel: 'SLOs + Burn Rate Alerts',
          tone: 'emerald',
          detail:
            'Almacena histogramas nativos de baja cardinalidad para disparar alertas por consumo acelerado de Error Budget (Multi-Window Burn Rate de Google SRE) en vez de alertas ruidosas por CPU.',
        },
        {
          id: 'traces',
          label: 'Trace + Log Store',
          sublabel: 'Tempo / Jaeger / ClickHouse',
          tone: 'amber',
          detail:
            'Permite hacer clic desde un pico en la gráfica p99 (Exemplars!) directamente hacia la traza exacta y los logs de ese request lento.',
        },
      ],
      edges: [
        { from: 'sdk', to: 'collector', label: 'OTLP gRPC batch', tone: 'cyan' },
        { from: 'collector', to: 'metrics', label: 'Métricas baja cardinalidad', tone: 'emerald' },
        { from: 'collector', to: 'traces', label: '100% errores + p99', tone: 'amber' },
      ],
      keyTakeaway:
        'Unir Métricas (Exemplars) → Trazas (W3C traceparent) → Logs (trace_id) reduce el tiempo de diagnóstico (MTTR) de horas a minutos.',
    },
  ],
  productionScenarios: [
    {
      id: 'sc-obs-cardinality',
      title: 'Escenario 1: Prometheus cae por OOM 20 minutos después de un despliegue inocente',
      difficulty: 'Staff',
      trafficProfile: '15.000 req/s · 2 millones de usuarios activos · middleware nuevo registra métricas por ruta',
      symptomOrGoal:
        'El servidor Prometheus salta de 4GB a 64GB RAM y colapsa dejando a toda la empresa ciega sin alertas.',
      stepByStepTrace: [
        '1. El middleware registró `http_duration_seconds.observe({ path: req.originalUrl, tenant: req.userId }, ms)`.',
        '2. Con 2M de URLs/IDs únicos × 12 buckets de histograma = 24 millones de series temporales activas creadas en minutos!',
        '3. El índice invertido en RAM de Prometheus explota (OOMKilled) y las consultas Grafana hacen timeout.',
        '4. Corrección: reemplazar `req.originalUrl` por el patrón de ruta parametrizado (`req.route.path` → `/orders/:id`), eliminar `userId` de labels de métricas y mover `userId` exclusivamente a atributos de Span (OpenTelemetry) y Logs JSON.',
      ],
      quantitativeBreakdown:
        'Baja cardinalidad (30 rutas × 4 códigos × 12 buckets = 1.440 series) vs alta cardinalidad (2M IDs × 12 buckets = 24.000.000 series → factor 16.666× más memoria!).',
      expertSolution:
        'Normalizar siempre las rutas en labels de métricas, imponer límites de series en OTel Collector (`metric_limit`) y separar atributos de alta cardinalidad hacia Traces/Logs.',
      sourceId: 'otel-context-docs',
    },
    {
      id: 'sc-obs-hedged',
      title: 'Escenario 2: Recortar p99 de un buscador fan-out de 920ms a 85ms con Hedged Requests',
      difficulty: 'Principal',
      trafficProfile: 'Servicio de búsqueda consulta 24 shards en paralelo · cada shard tiene p50=25ms y p99=850ms',
      symptomOrGoal:
        'Casi el 22% de las búsquedas de usuarios tardan >850ms (`1 - 0.99^24 = 21.4%`) arruinando conversión.',
      stepByStepTrace: [
        '1. Como las búsquedas son estrictamente de solo lectura (idempotentes) y cada shard tiene 2 réplicas, se habilita Hedging con `T_hedge = 45ms` (el p95 de 1 shard).',
        '2. Si una réplica de shard no responde en 45ms (por pausa GC o compactación), el agregador envía la misma lectura a su réplica hermana.',
        '3. La probabilidad de que AMBAS réplicas independientes estén simultáneamente en su p99 cae de 1% a `0.01 × 0.01 = 0.01%` (100× menor!).',
        '4. Se agrega un Hedge Budget (máx 10% del tráfico) para auto-desactivarse si todo el clúster está saturado.',
      ],
      quantitativeBreakdown:
        'Sin hedging: `1 - 0.99^24 = 21.4%` lentas. Con hedging sobre 2 réplicas independientes: `1 - (1 - 0.0001)^24 = 0.24%` lentas (~90× reducción en eventos p99) por solo ~5% de CPU extra!',
      expertSolution:
        'Implementar Hedged Requests acotados por presupuesto en lecturas idempotentes de fan-out alto siguiendo Dean & Barroso (2013).',
      sourceId: 'dean-tail-at-scale',
    },
  ],
  officialDocParams: [
    {
      system: 'W3C Trace Context',
      parameter: 'Header `traceparent`',
      recommended: 'Formato `00-<trace-id-32hex>-<span-id-16hex>-01` en HTTP, gRPC y Kafka headers',
      whyItMatters:
        'Estándar abierto que evita romper trazas al cruzar API Gateways, microservicios en distintos lenguajes y brokers asíncronos.',
      sourceId: 'w3c-trace-context',
    },
    {
      system: 'OpenTelemetry Collector',
      parameter: 'processors.tail_sampling',
      recommended: 'Políticas: 100% status ERROR + 100% latency > p99 + 1% probabilístico sano',
      whyItMatters:
        'Conserva cada traza útil para depurar incidentes reduciendo ~95% el costo de almacenamiento de trazas.',
      sourceId: 'otel-context-docs',
    },
    {
      system: 'Google SRE Workbook',
      parameter: 'Multi-Window Multi-Burn-Rate Alerts',
      recommended: 'Alerta crítica si se quema 2% del Error Budget mensual en 1h (burn rate 14.4×) y 5m recientes',
      whyItMatters:
        'Dispara avisos rápidos ante incidentes reales sin fatiga de alertas por micro-picos transitorios de 10 segundos.',
      sourceId: 'google-sre-book',
    },
  ],
  tradeoffMatrix: {
    title: 'Head-Based Sampling vs Tail-Based Sampling en Distributed Tracing',
    rows: [
      {
        option: 'Head-Based Sampling (1–5%)',
        mechanism: 'Decide al recibir la petición en el borde si toda la traza se guarda o descarta.',
        strengths: 'Cero estado en colectores, mínimo uso de RAM y red, fácil de operar.',
        weaknesses: 'Descarta el 95–99% de los errores raros y picos p99.9 justo cuando más los necesitas.',
        whenToUse: 'Sistemas pequeños o primera fase de adopción de OpenTelemetry.',
      },
      {
        option: 'Tail-Based Sampling',
        mechanism: 'El Collector espera a que termine la traza y decide según error/latencia real.',
        strengths: 'Captura 100% de errores y latencias de cola manteniendo costos controlados.',
        weaknesses: 'Exige enrutamiento consistente por `trace_id` hacia los Collectors y buffer en RAM.',
        whenToUse: 'Producción madura con alto RPS donde los incidentes raros son críticos.',
      },
    ],
  },
  codeExamples: [
    {
      title: 'Propagación W3C TraceContext a través de Kafka + Logs Correlacionados (OpenTelemetry TS)',
      language: 'typescript',
      caption: 'Inyecta `traceparent` en los headers de Kafka al producir y lo extrae en el consumidor para mantener 1 sola traza distribuida.',
      code: `import { context, propagation, trace } from '@opentelemetry/api';

// PRODUCTOR: inyectar contexto W3C activo en los headers del mensaje Kafka
export async function publishOrderEvent(order: Order) {
  const headers: Record<string, string> = {};
  propagation.inject(context.active(), headers); // escribe "traceparent" y "tracestate"

  const spanCtx = trace.getActiveSpan()?.spanContext();
  logger.info({ msg: 'Publishing OrderCreated', orderId: order.id, trace_id: spanCtx?.traceId });

  await kafkaProducer.send({
    topic: 'orders',
    messages: [{ key: order.id, value: JSON.stringify(order), headers }],
  });
}

// CONSUMIDOR: extraer contexto W3C y ejecutar handler como Child Span
export async function handleKafkaMessage(rawHeaders: Record<string, string>, payload: Buffer) {
  const parentCtx = propagation.extract(context.active(), rawHeaders);
  return context.with(parentCtx, async () => {
    const tracer = trace.getTracer('wallet-consumer');
    return tracer.startActiveSpan('consume.OrderCreated', async (span) => {
      try {
        await processWalletDebit(JSON.parse(payload.toString()));
      } catch (err) {
        span.recordException(err as Error);
        throw err;
      } finally {
        span.end();
      }
    });
  });
}`,
    },
  ],
  realWorldCases: [
    {
      company: 'Google',
      title: 'The Tail at Scale: Hedged & Tied Requests en Búsqueda y Bigtable',
      context: 'Consultas distribuidas tocando cientos o miles de servidores leaf en paralelo dentro de centros de datos multi-tenant.',
      problem: 'Incluso con servidores altamente optimizados, eventos de fondo (GC, compactación, colas de red) causaban que un pequeño porcentaje de nodos disparara la latencia p99 global.',
      architectureSolution:
        'Introdujeron Hedged Requests (copia enviada al superar el p95) y Tied Requests (donde las dos réplicas conocen mutuamente su identidad y cancelan la copia perdedora en cuanto una empieza a ejecutarse).',
      verifiedImpact:
        'Redujo el percentil p99.9 de 1.800ms a 74ms en sus pruebas publicadas de Bigtable con apenas ~2% de carga adicional.',
      sourceId: 'dean-tail-at-scale',
    },
  ],
  agentAudit: {
    id: 'audit-observability-tail',
    title: 'Audita al Agente IA: Instrumentación de Métricas, Logs y Tracing de una API',
    context:
      'Un agente agregó observabilidad con Prometheus y OpenTelemetry a un servicio Express + Kafka de 10.000 req/s.',
    agentPrompt: 'Agrega métricas Prometheus, logs y trazas OpenTelemetry para monitorear latencia y errores.',
    proposalLanguage: 'typescript',
    agentProposalCode: `const httpDuration = new promClient.Gauge({
  name: 'http_request_duration_avg_ms',
  help: 'Average request duration',
  labelNames: ['url', 'userId', 'statusCode'], // <-- OJO
});

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    httpDuration.set({ url: req.originalUrl, userId: req.headers['x-user-id'] as string, statusCode: String(res.statusCode) }, ms);
    console.log(\`Request \${req.originalUrl} by \${req.headers['x-user-id']} took \${ms}ms body=\${JSON.stringify(req.body)}\`);
  });
  next();
});

// En el worker de Kafka: publica sin propagar headers de traza y usa Hedged Request en POST /payments!
async function chargePaymentHedged(req: PaymentReq) {
  return Promise.any([postCharge(req), delay(50).then(() => postCharge(req))]);
}`,
    flaws: [
      {
        id: 'obs-flaw-cardinality',
        label: 'Explosión de cardinalidad letal: usar `req.originalUrl` (con IDs dinámicos) y `userId` como labels de Prometheus provocará OOM en el TSDB',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Cada usuario y cada URL con UUID creará una serie temporal distinta en Prometheus. Las rutas deben normalizarse (`req.route.path`) y `userId` solo va en logs/spans, nunca en labels de métricas.',
      },
      {
        id: 'obs-flaw-gauge-not-histogram',
        label: 'Usa un `Gauge` sobreescribiendo el último valor en vez de un `Histogram`: imposibilita calcular p95/p99 reales entre instancias',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Un Gauge sobreescrito en cada request pierde el 99.9% de las muestras bajo carga y no permite calcular percentiles p95/p99 con `histogram_quantile`. Debe usarse `Histogram`.',
      },
      {
        id: 'obs-flaw-pii-unstructured',
        label: 'Logs en texto plano sin `trace_id` y volcando `req.body` completo (exposición de PII, contraseñas o tarjetas en logs)',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Loguear `req.body` filtra secretos/PII violando seguridad/compliance, y el texto plano sin `trace_id` impide correlacionar logs con trazas OpenTelemetry.',
      },
      {
        id: 'obs-flaw-hedged-non-idempotent',
        label: 'Aplica Hedged Request (`Promise.any`) a `POST /payments` sin Idempotency-Key: ¡cobrará DOBLE cada vez que el primer intento supere 50ms!',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Los Hedged Requests solo son seguros en lecturas idempotentes (o mutaciones con garantía estricta de Idempotency-Key y cancelación); hacer hedging ciego en cobros genera doble cargo masivo.',
      },
      {
        id: 'obs-distractor-otel',
        label: 'OpenTelemetry no soporta TypeScript/Node.js y solo funciona en aplicaciones Java',
        severity: 'medium',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor): OpenTelemetry cuenta con SDK oficial maduro para Node.js/TypeScript (`@opentelemetry/sdk-node`) con auto-instrumentación HTTP, Postgres y Kafka.',
      },
    ],
    referenceArchitecture:
      'Usar `Histogram` con labels de baja cardinalidad (`route`, `method`, `status_class`), logger JSON estructurado (Pino) inyectando `trace_id`/`span_id` con redacción estricta de PII, propagación W3C `traceparent` en HTTP y Kafka, y reservar Hedged Requests exclusivamente para lecturas idempotentes con presupuesto acotado.',
    referenceCode: `const httpDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP latency histogram',
  labelNames: ['method', 'route', 'status_class'], // Baja cardinalidad estricta!
  buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
});`,
    staffTakeaway:
      'En cada PR con métricas o logs revisa 3 cosas de inmediato: (1) Cardinalidad de labels, (2) Histograma vs promedio/Gauge, y (3) Cero PII en logs + presencia de `trace_id` W3C.',
  },
  quiz: [
    {
      id: 'q-obs-1',
      bloomLevel: 'Aplicar',
      prompt:
        'Un servicio realiza fan-out paralelo hacia 20 microservicios independientes. Cada uno tiene una probabilidad del 2% de caer en latencia de cola (>500ms). ¿Cuál es la probabilidad aproximada de que la respuesta al usuario supere 500ms?',
      options: [
        '2% (igual que un solo servicio).',
        '~33.2% (1 - 0.98^20 ≈ 0.332): 1 de cada 3 usuarios sufre latencia de cola.',
        '40% exactamente (20 × 2%).',
        '0.1% porque las llamadas son paralelas.',
      ],
      correctIndex: 1,
      explanation:
        'Por Dean & Barroso (2013): P(slow) = 1 - (1 - 0.02)^20 = 1 - 0.6676 ≈ 33.24%.',
      sourceId: 'dean-tail-at-scale',
    },
    {
      id: 'q-obs-2',
      bloomLevel: 'Analizar',
      prompt:
        '¿Por qué el Tail-Based Sampling en el OpenTelemetry Collector suele ser superior al Head-Based Sampling para depurar incidentes en producción de alto volumen?',
      options: [
        'Porque no requiere memoria en el Collector.',
        'Porque decide DESPUÉS de completarse la traza, permitiendo guardar el 100% de trazas con error 5xx o p99 alto mientras descarta el 99% de trazas sanas.',
        'Porque elimina la necesidad de propagar la cabecera `traceparent`.',
        'Porque convierte trazas en métricas Prometheus.',
      ],
      correctIndex: 1,
      explanation:
        'Head-Based Sampling al 1% tira a la basura el 99% de los errores raros antes de saber que fallaron; Tail-Based Sampling filtra inteligentemente por resultado real.',
      sourceId: 'otel-context-docs',
    },
    {
      id: 'q-obs-3',
      bloomLevel: 'Evaluar',
      prompt:
        '¿Qué combinación de almacenamiento de datos de observabilidad es arquitectónicamente correcta para `tenant_id` (500.000 clientes) y `route` (25 rutas)?',
      options: [
        'Poner ambos (`tenant_id` y `route`) como labels en todos los Histogramas de Prometheus.',
        'Poner `route` (baja cardinalidad) en Histogramas de Prometheus y `tenant_id` (alta cardinalidad) en atributos de Spans (Tracing) y Logs JSON estructurados.',
        'Eliminar `tenant_id` de todos los sistemas incluyendo logs.',
        'Guardar todo únicamente en archivos de texto sin formato.',
      ],
      correctIndex: 1,
      explanation:
        '500.000 valores de `tenant_id` multiplicados por rutas y buckets de histograma destruyen la RAM de Prometheus; en cambio, Spans y Logs indexados manejan alta cardinalidad de forma natural.',
      sourceId: 'otel-context-docs',
    },
  ],
  flashcards: [
    {
      id: 'fc-obs-1',
      moduleId: 'observability-tail',
      front: '¿Cuál es la fórmula de amplificación de Tail Latency en fan-out paralelo (Dean & Barroso, 2013)?',
      back: 'P(respuesta lenta) = 1 - (1 - p_cola)^N. Con p=1% y N=100 llamadas en paralelo, el 63.4% de las respuestas de usuario sufren latencia de cola.',
      whyItMatters: 'Explica por qué los promedios engañan y por qué reducir fan-out o aplicar Hedged Requests es vital.',
      tags: ['tail-latency', 'performance', 'google'],
    },
    {
      id: 'fc-obs-2',
      moduleId: 'observability-tail',
      front: '¿Por qué NUNCA debes poner `user_id` o URLs sin normalizar como labels en métricas Prometheus?',
      back: 'Provoca Cardinality Explosion: cada combinación única crea una nueva serie temporal en RAM (multiplicada por buckets del histograma), tumbando el servidor de métricas por OOM.',
      whyItMatters: 'Es el error de observabilidad más costoso y frecuente en despliegues modernos.',
      tags: ['prometheus', 'cardinalidad', 'auditoria-ia'],
    },
    {
      id: 'fc-obs-3',
      moduleId: 'observability-tail',
      front: '¿Cómo se evita romper trazas OpenTelemetry al publicar mensajes en Kafka o SQS?',
      back: 'Inyectando el contexto W3C (`traceparent`) en los headers del mensaje al producir (`propagation.inject`) y extrayéndolo en el consumidor (`propagation.extract`) antes de crear el Child Span.',
      whyItMatters: 'Sin esto pierdes trazabilidad exactamente en las fronteras asíncronas.',
      tags: ['opentelemetry', 'w3c', 'kafka'],
    },
  ],
  sourceIds: ['dean-tail-at-scale', 'otel-context-docs', 'w3c-trace-context', 'google-sre-book'],
};
