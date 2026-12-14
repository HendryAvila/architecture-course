import { CourseModule } from '../../types/course';

export const module5ConsensusResilience: CourseModule = {
  id: 'consensus-resilience',
  number: 5,
  slug: 'consensus-resilience',
  title: 'Sistemas Distribuidos, Consenso (Raft), CAP/PACELC & Resiliencia',
  subtitle: 'Elección de líder y prevención de split-brain en Raft, teorema PACELC, Exponential Backoff con Full Jitter, Circuit Breakers y Fencing Tokens.',
  pillar: 'resilience',
  level: 'Distribución & Resiliencia',
  estimatedMinutes: 65,
  labId: 'consensus-resilience',
  accentHex: '#8b5cf6',
  bloomObjectives: [
    'Refutar la interpretación ingenua de CAP ("elige 2 de 3") aplicando el marco completo PACELC en operación normal y bajo partición.',
    'Trazar paso a paso una elección de líder y replicación de log en Raft, explicando por qué un quórum mayoritario impide split-brain.',
    'Diseñar clientes resilientes combinando Timeouts acotados, Exponential Backoff + Full Jitter, Retry Budgets, Circuit Breakers y Claves de Idempotencia.',
    'Identificar fallos letales de resiliencia en código generado por agentes IA (retry storms, falta de timeouts y locks distribuidos inseguros sin fencing tokens).',
  ],
  hookQuestion:
    'Si un servidor tiene un lock distribuido en Redis con TTL de 10 segundos y sufre una pausa de Garbage Collection de 15 segundos justo antes de escribir en la base de datos, ¿por qué el lock NO protegió contra la corrupción de datos?',
  mentalModel: [
    'En una sola computadora, un fallo suele ser binario (funciona o se apaga). En un sistema distribuido el estado habitual es el fallo parcial: la red pierde paquetes, un switch parte el clúster en dos, un proceso se congela 12 segundos por GC y el reloj NTP salta hacia atrás.',
    'Algoritmos de consenso como Raft (usado en etcd, Kubernetes, CockroachDB, Consul) resuelven el acuerdo distribuido exigiendo mayoría estricta (floor(N/2)+1) en cada elección y cada commit de log: dos subgrupos particionados jamás pueden formar mayoría simultáneamente.',
    'La resiliencia operativa exige no amplificar los fallos. Un servicio lento multiplicado por reintentos ciegos de 50 clientes se convierte en una Tormenta de Reintentos (Retry Storm) — un fallo metaestable que mantiene caído el sistema incluso después de que el problema original desapareció.',
  ],
  vocabulary: [
    {
      term: 'Teorema PACELC (Daniel Abadi, 2012)',
      definition:
        'Extensión de CAP: si hay Partición (P), eliges entre Disponibilidad (A) y Consistencia (C); si NO hay partición (E = Else), eliges entre Latencia (L) y Consistencia (C).',
      pitfall:
        'Decir "mi sistema elige CA y sacrifica P": en cualquier red real las particiones ocurren inevitablemente, por lo que P no es opcional.',
    },
    {
      term: 'Split-Brain',
      definition:
        'Escenario catastrófico en el que dos nodos creen simultáneamente ser el líder/primario y aceptan escrituras divergentes que corrompen los datos.',
      pitfall:
        'Un clúster de 2 nodos no puede tolerar particiones sin split-brain ni perder disponibilidad; los clústeres de consenso siempre usan números impares (3 o 5 nodos).',
    },
    {
      term: 'Fencing Token (Kleppmann / DDIA)',
      definition:
        'Número estrictamente creciente que entrega el servicio de locks/consenso cada vez que otorga un lock; el almacén de destino rechaza escrituras con tokens menores al último visto.',
      pitfall:
        'Un lock simple con SETNX + TTL en Redis NO garantiza exclusión mutua segura si el poseedor sufre pausas largas de red o GC.',
    },
    {
      term: 'Full Jitter (AWS Builders Library)',
      definition:
        'Aleatorizar el tiempo de espera entre 0 y el techo exponencial: sleep = random(0, min(cap, base * 2^attempt)).',
      pitfall:
        'El backoff exponencial SIN jitter hace que miles de clientes fallidos vuelvan a golpear todos a la vez exactamente a los 1s, 2s, 4s y 8s.',
    },
  ],
  formulas: [
    {
      id: 'raft-quorum-formula',
      name: 'Quórum de Mayoría y Tolerancia a Fallos en Raft',
      latex: 'Q = \\left\\lfloor \\frac{N}{2} \\right\\rfloor + 1, \\quad F_{\\max} = \\left\\lfloor \\frac{N - 1}{2} \\right\\rfloor',
      meaning:
        'Número mínimo de nodos necesarios para elegir líder o confirmar entradas en el log, y máximo número de nodos caídos tolerados.',
      variables: [
        { symbol: 'N', description: 'Número total de nodos del clúster de consenso (típico 3, 5 o 7).' },
        { symbol: 'Q', description: 'Quórum de mayoría estricta (para N=5 → Q=3).' },
        { symbol: 'F_{max}', description: 'Nodos caídos tolerables manteniendo consenso (N=3 → 1; N=5 → 2).' },
      ],
      insight:
        'Nota por qué N=4 NO tolera más fallos que N=3 (ambos tienen F_max = 1, pero N=4 necesita Q=3 nodos vivos en vez de 2 y tiene más probabilidad de fallo). ¡Usa siempre N impar!',
    },
    {
      id: 'full-jitter-formula',
      name: 'Exponential Backoff con Full Jitter (AWS)',
      latex: 't_{\\text{wait}} = \\text{random}\\Big(0,\\; \\min\\big(T_{\\text{cap}},\\; T_{\\text{base}} \\cdot 2^{\\text{attempt}}\\big)\\Big)',
      meaning:
        'Dispersa uniformemente los reintentos dentro de la ventana exponencial para evitar oleadas sincronizadas sobre un servicio degradado.',
      variables: [
        { symbol: 'T_{base}', description: 'Espera inicial base (ej. 100ms).' },
        { symbol: 'T_{cap}', description: 'Techo máximo de espera (ej. 5.000ms).' },
        { symbol: '\\text{attempt}', description: 'Número de reintento actual (0, 1, 2...).' },
      ],
      insight:
        'En simulaciones de Marc Brooker (AWS), Full Jitter reduce drásticamente el trabajo total y los choques concurrentes frente a backoff exponencial puro sin jitter.',
    },
  ],
  poeChallenges: [
    {
      id: 'poe-cons-1',
      title: 'Partición de Red 3 vs 2 en un Clúster Raft de 5 Nodos',
      setup:
        'En el laboratorio 3D de Raft, verifica que existe un Líder Esmeralda con 5 nodos sanos; luego activa "Partición de Red (3 vs 2)" aislando al líder actual en la partición minoritaria de 2 nodos.',
      predictQuestion:
        'Si un cliente envía un comando de escritura al líder antiguo (atrapado en el grupo de 2 nodos) y otro cliente escribe en el grupo de 3 nodos, ¿qué ocurre?',
      options: [
        'Ambos grupos confirman sus escrituras provocando dos historias distintas (split-brain).',
        'El grupo de 3 nodos elige un nuevo líder en un Term superior y confirma escrituras; el líder viejo en el grupo de 2 nodos NO puede reunir quórum (2 < 3) y jamás confirma escrituras, evitando split-brain.',
        'El clúster completo se detiene hasta que un humano reinicie los 5 nodos.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Pulsa "Partición 3 vs 2" en el simulador 3D (aparecerá la barrera roja dividiendo el pentágono) y pulsa "Enviar Escritura". Observa el quórum 3/5 eligiendo nuevo Term y el grupo 2/5 bloqueado sin commit.',
      explanation:
        'Esa es la belleza del diseño de Raft (Ongaro & Ousterhout, 2014): al exigir mayoría estricta (3 de 5) tanto para ganar elecciones como para confirmar entradas, es matemáticamente imposible tener dos líderes capaces de hacer commit en el mismo Term.',
    },
    {
      id: 'poe-cons-2',
      title: 'Tormenta de Reintentos (Retry Storm) vs Circuit Breaker',
      setup:
        'Activa el modo "Resiliencia: Retry Storm vs Circuit Breaker" en el laboratorio 3D y simula degradación en el servicio downstream (70% de errores).',
      predictQuestion:
        'Si cada petición fallida dispara 4 reintentos inmediatos sin Circuit Breaker, ¿qué le sucede al servicio downstream ya sobrecargado?',
      options: [
        'Se recupera más rápido porque recibe más oportunidades de responder.',
        'Su carga entrante se multiplica hasta 5× (amplificación de reintentos), impidiéndole recuperarse incluso si el tráfico de usuarios vuelve a niveles normales.',
        'Los reintentos no consumen CPU en el servidor downstream.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Observa el tráfico amplificado en rojo con "Sin Circuit Breaker" y luego activa el Circuit Breaker (Closed → Open → Half-Open) para ver cómo falla rápido (fail-fast) permitiendo al downstream drenar y sanar.',
      explanation:
        'En cascadas de microservicios (A → B → C), si cada capa reintenta 3 veces, un fallo en C multiplica el tráfico 3 × 3 × 3 = 27×! El Circuit Breaker + Retry Budgets (máx 10% del tráfico total en reintentos) corta la amplificación.',
    },
  ],
  deepDiveSections: [
    {
      title: '1. Cómo funciona Raft sin misticismo (USENIX ATC 2014)',
      paragraphs: [
        'Raft descompone el consenso en tres subproblemas comprensibles: (1) Elección de Líder, (2) Replicación de Log y (3) Seguridad. Cada nodo está siempre en uno de tres estados: Follower, Candidate o Leader, y mantiene un contador monotónico llamado Term (mandato).',
        'En operación normal, el Líder envía AppendEntries (heartbeats) periódicamente. Si un Follower no recibe heartbeat antes de su election timeout aleatorizado (ej. 150–300ms — la aleatorización evita votos empatados infinitos), incrementa su Term, pasa a Candidate, vota por sí mismo y solicita votos (RequestVote). Si consigue mayoría (floor(N/2)+1), se convierte en Líder.',
        'Para replicar un comando: el cliente escribe al Líder → el Líder añade la entrada a su log local (sin confirmar aún) y envía AppendEntries a los Followers → cuando una mayoría confirma haber persistido la entrada en su log, el Líder la marca como Committed, la aplica a su máquina de estados y responde OK al cliente.',
      ],
    },
    {
      title: '2. PACELC en la práctica: clasificando bases de datos reales',
      paragraphs: [
        'Daniel Abadi demostró que CAP deja fuera el 99.9% del tiempo (cuando NO hay partición de red). Con PACELC puedes evaluar cualquier base de datos con dos preguntas concretas:',
      ],
      bulletPoints: [
        'PC/EC (ej. Spanner, CockroachDB, etcd, ZooKeeper, PostgreSQL síncrono): Ante partición sacrifica disponibilidad en minoría (CP); en operación normal sacrifica latencia para replicar con consistencia fuerte (EC).',
        'PA/EL (ej. Cassandra/ScyllaDB con CL=ONE, DynamoDB eventual): Ante partición permanece disponible aceptando lecturas/escrituras potencialmente divergentes (PA); en operación normal prioriza latencia mínima sobre consistencia inmediata (EL).',
        'PC/EL (ej. PNUTS / algunos modos semi-síncronos): Consistente en partición o liderazgo estricto, pero sirve lecturas locales rápidas en operación normal.',
      ],
    },
    {
      title: '3. Patrones de Resiliencia obligatorios en toda llamada de red',
      paragraphs: [
        'Regla de oro de Google SRE y AWS Builders Library: toda llamada de red saliente debe tener (1) Timeout estricto de conexión + lectura (nunca infinito!), (2) Idempotency-Key en operaciones mutables si hay reintentos (especialmente pagos/órdenes), (3) Exponential Backoff con Full Jitter y máximo de 2–3 intentos dentro de un Retry Budget global, (4) Circuit Breaker (Closed → Open → Half-Open) para fallar rápido y (5) Bulkheads (pools aislados por dependencia para que un servicio secundario lento no agote los threads del checkout).',
      ],
    },
  ],
  tradeoffMatrix: {
    title: 'Mecanismos de Resiliencia y sus Límites',
    rows: [
      {
        option: 'Timeouts Acotados',
        mechanism: 'Cancela llamadas tras un umbral basado en p99 real (no 60s arbitrarios).',
        strengths: 'Evita fugas de threads/sockets por dependencias colgadas.',
        weaknesses: 'Un timeout demasiado corto puede abortar trabajo válido y disparar reintentos innecesarios.',
        whenToUse: 'SIEMPRE en 100% de clientes HTTP, gRPC, DB y colas.',
      },
      {
        option: 'Backoff + Full Jitter + Retry Budget',
        mechanism: 'Espera exponencial aleatorizada y techo global de reintentos (ej. <= 10% RPS).',
        strengths: 'Absorbe fallos transitorios breves sin provocar Retry Storms.',
        weaknesses: 'Solo seguro si la operación remota es IDEMPOTENTE (de lo contrario duplica cobros/órdenes!).',
        whenToUse: 'Solo en errores transitorios (429, 503, timeouts de conexión) con idempotencia garantizada.',
      },
      {
        option: 'Circuit Breaker',
        mechanism: 'Abre el circuito tras umbral de errores (fallo rápido) y prueba recuperación en Half-Open.',
        strengths: 'Protege al cliente y da respiro al servidor degradado para recuperarse.',
        weaknesses: 'Requiere fallback útil (caché obsoleta, degradación controlada) y calibración cuidadosa.',
        whenToUse: 'Llamadas síncronas a dependencias críticas externas o microservicios downstream.',
      },
      {
        option: 'Bulkhead (Mamparo)',
        mechanism: 'Semáforos o connection/thread pools separados por cada dependencia.',
        strengths: 'Aísla fallos: si el servicio de recomendaciones se cuelga, el checkout sigue sano.',
        weaknesses: 'Reduce el aprovechamiento compartido de memoria/conexiones en tiempo de paz.',
        whenToUse: 'Servicios que orquestan múltiples dependencias de distinta criticidad.',
      },
    ],
  },
  codeExamples: [
    {
      title: 'Cliente HTTP Resiliente: Timeout + Idempotency Key + Full Jitter (TypeScript)',
      language: 'typescript',
      caption: 'Reintenta únicamente fallos transitorios con Idempotency-Key estable, timeout por intento y Full Jitter.',
      code: `export async function chargeWithResilience(
  payload: ChargeInput,
  idempotencyKey: string,
  maxAttempts = 3
): Promise<ChargeResponse> {
  const baseMs = 120;
  const capMs = 2000;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500); // Timeout estricto 1.5s

    try {
      const res = await fetch('https://payments.internal/v1/charges', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey, // Seguro ante reintentos tras timeout
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) return (await res.json()) as ChargeResponse;

      // NO reintentar errores 4xx del cliente (excepto 429 Too Many Requests)
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt === maxAttempts - 1) {
        throw new Error(\`Payment failed with HTTP \${res.status}\`);
      }
    } catch (err) {
      if (attempt === maxAttempts - 1) throw err;
    } finally {
      clearTimeout(timer);
    }

    // AWS Full Jitter: random(0, min(cap, base * 2^attempt))
    const maxWait = Math.min(capMs, baseMs * 2 ** attempt);
    const sleepMs = Math.floor(Math.random() * maxWait);
    await new Promise((r) => setTimeout(r, sleepMs));
  }
  throw new Error('Unreachable');
}`,
    },
  ],
  realWorldCases: [
    {
      company: 'AWS (Amazon Builders Library)',
      title: 'Previniendo Fallos Metaestables con Timeouts, Backoff y Full Jitter',
      context: 'Servicios internos y externos de AWS con flotas masivas de clientes llamando simultáneamente a planos de control y almacenamiento.',
      problem: 'Los reintentos inmediatos o con backoff exponencial puro sin aleatorización sincronizaban a miles de clientes en oleadas que mantenían colapsados los servidores tras una perturbación breve.',
      architectureSolution:
        'Estandarizaron Full Jitter, Retry Budgets (Token Bucket de reintentos que bloquea reintentos si superan un porcentaje bajo del tráfico), timeouts estrictos y reintentos únicamente en una sola capa del stack (evitando amplificación multiplicativa entre capas).',
      verifiedImpact:
        'Eliminó ciclos de contención sincronizada y redujo drásticamente el tiempo de recuperación tras incidentes transitorios.',
      sourceId: 'aws-timeouts-retries',
    },
    {
      company: 'etcd / Kubernetes Control Plane',
      title: 'Consenso Raft para el Estado del Clúster sin Split-Brain',
      context: 'Kubernetes necesita un almacén fuertemente consistente para decidir qué pod corre en qué nodo y quién posee locks de controlador.',
      problem: 'Si dos controladores creen ser líderes durante una partición de red, lanzan pods duplicados y corrompen el estado del clúster.',
      architectureSolution:
        'etcd implementa Raft con clústeres impares (3 o 5 nodos), entregando revisiones monotónicas (mod_revision) que actúan como Fencing Tokens para escrituras condicionales seguras.',
      verifiedImpact:
        'Base de confiabilidad de la gran mayoría de clústeres Kubernetes en producción mundial.',
      sourceId: 'raft-paper',
    },
  ],
  agentAudit: {
    id: 'audit-consensus-resilience',
    title: 'Audita al Agente IA: Cliente de Cobros + Lock Distribuido en Redis',
    context:
      'Un agente generó código para procesar renovaciones de suscripciones asegurando "no cobrar dos veces" y "reintentar ante fallos de la pasarela".',
    agentPrompt: 'Crea un worker que tome un lock en Redis y cobre la suscripción con reintentos.',
    proposalLanguage: 'typescript',
    agentProposalCode: `export async function renewSubscription(subId: string, amountCents: number) {
  // Lock distribuido con SETNX + TTL de 10s
  const acquired = await redis.set(\`lock:sub:\${subId}\`, '1', 'EX', 10, 'NX');
  if (!acquired) return;

  try {
    for (let i = 0; i < 6; i++) {
      try {
        // Llamada al proveedor de pagos sin timeout ni Idempotency-Key
        const res = await fetch('https://gateway.example/charge', {
          method: 'POST',
          body: JSON.stringify({ subId, amountCents }),
        });
        if (res.ok) break;
      } catch {}
      await sleep(200); // Reintento fijo cada 200ms incluso en HTTP 400
    }
    await db.markRenewed(subId);
  } finally {
    await redis.del(\`lock:sub:\${subId}\`);
  }
}`,
    flaws: [
      {
        id: 'cr-flaw-no-idempotency',
        label: 'Reintentar POST /charge sin Idempotency-Key puede cobrar al cliente hasta 6 veces tras timeouts o respuestas perdidas',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Si la pasarela procesó el cobro pero la respuesta TCP se perdió, el loop reintentará y generará múltiples cargos reales. Toda mutación financiera con reintentos exige una Idempotency-Key determinista (ej. renew:{subId}:{billingPeriod}).',
      },
      {
        id: 'cr-flaw-unsafe-lock',
        label: 'Lock Redis sin dueño/token ni Fencing Token: si el proceso tarda >10s (pausa GC o red lenta), otro worker toma el lock y el finally del primero borra el lock del segundo!',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Dos bugs simultáneos graves: (1) redis.del() incondicional borra un lock que ya pertenece a otro worker (debe validarse token dueño vía Lua); (2) Redis lock con TTL solo sirve para eficiencia, no para correctitud financiera: necesitas restricción UNIQUE / fencing token / estado transaccional en la propia DB.',
      },
      {
        id: 'cr-flaw-retry-storm',
        label: 'Sin timeout en fetch(), 6 reintentos con espera fija de 200ms (sin backoff/jitter) y reintentando incluso errores 4xx permanentes',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Una pasarela colgada bloqueará workers indefinidamente sin AbortSignal.timeout(). Reintentar cada 200ms sin jitter provoca Retry Storms y reintentar 402/400 (tarjeta rechazada) malgasta recursos sin posibilidad de éxito.',
      },
      {
        id: 'cr-flaw-swallow-error',
        label: 'Si los 6 intentos fallan, el loop termina silenciosamente y ejecuta db.markRenewed(subId) marcando como pagado un cobro fallido!',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Bug lógico clásico en código generado por agentes: tras agotar los 6 intentos sin éxito (res.ok nunca fue true), el flujo sale del bucle y ejecuta db.markRenewed(subId) regalando la suscripción.',
      },
      {
        id: 'cr-distractor-fetch',
        label: 'Usar fetch() nativo en Node.js no soporta llamadas HTTPS en producción',
        severity: 'medium',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor): Node.js moderno soporta fetch() nativo sobre HTTPS (Undici) con AbortSignal.timeout() sin problema.',
      },
    ],
    referenceArchitecture:
      'Usar restricción de unicidad en DB (billing_period_id) + estado PENDING/CHARGED como fuente de verdad de exclusión (en lugar de depender de Redis TTL para correctitud), pasar Idempotency-Key determinista a la pasarela, aplicar AbortSignal.timeout() + Full Jitter solo en 429/5xx + Circuit Breaker, y jamás avanzar a markRenewed si no se confirmó el cobro.',
    referenceCode: `// Clave idempotente determinista por periodo de facturación + unique constraint en DB
const idempotencyKey = \`renew:\${subId}:\${billingPeriod}\`;
const claimed = await db.tryClaimRenewal(subId, billingPeriod); // INSERT ... ON CONFLICT DO NOTHING
if (!claimed) return;

const charge = await chargeWithResilience({ subId, amountCents }, idempotencyKey); // lanza excepción si falla
await db.markRenewed(subId, billingPeriod, charge.id);`,
    staffTakeaway:
      'Nunca confíes en un lock con TTL en Redis como única barrera de correctitud financiera (Kleppmann lo demostró con el caso de pausas GC). Ancla la unicidad en la base de datos o usa Fencing Tokens, y revisa SIEMPRE qué sucede cuando un bucle de reintentos termina sin éxito.',
  },
  quiz: [
    {
      id: 'q-cr-1',
      bloomLevel: 'Aplicar',
      prompt:
        'Un equipo propone desplegar un clúster Raft de 4 nodos (en vez de 3) para "tener mayor tolerancia a fallos". ¿Qué ocurre realmente?',
      options: [
        'Tolera 2 nodos caídos en vez de 1.',
        'Sigue tolerando exactamente 1 nodo caído (Q=3 de 4), pero AUMENTA la latencia de quórum y la probabilidad de fallo simultáneo respecto a 3 nodos.',
        'Permite dividir el clúster en 2 mitades activas de 2 nodos cada una.',
        'Duplica la velocidad de escritura en el líder.',
      ],
      correctIndex: 1,
      explanation:
        'Para N=4, mayoría es floor(4/2)+1 = 3, por lo que F_max = 4 - 3 = 1 fallo tolerable — exactamente igual que N=3 (Q=2, F_max=1), pero con más nodos susceptibles de fallar y mayor costo de replicación.',
      sourceId: 'raft-paper',
    },
    {
      id: 'q-cr-2',
      bloomLevel: 'Analizar',
      prompt:
        'Según el teorema PACELC de Daniel Abadi, ¿qué captura la parte "ELC" que el teorema CAP original omitía?',
      options: [
        'La encriptación de enlaces durante una partición.',
        'Que incluso en operación normal (Else, sin partición de red), existe un trade-off inevitable entre Latencia (L) y Consistencia (C) debido al costo de replicación síncrona.',
        'Que los balanceadores L7 no pueden sufrir particiones.',
        'Que las bases SQL nunca sufren particiones de red.',
      ],
      correctIndex: 1,
      explanation:
        'CAP solo habla del instante de una partición (P). PACELC demuestra que en el día a día sin fallos (E), replicar de forma fuerte cuesta latencia (EC) mientras que responder desde una réplica local reduce latencia a costa de consistencia (EL).',
      sourceId: 'abadi-pacelc',
    },
    {
      id: 'q-cr-3',
      bloomLevel: 'Evaluar',
      prompt:
        '¿Por qué Kleppmann argumenta en DDIA que un algoritmo de lock distribuido basado en tiempo/TTL (como SETNX o Redlock sin fencing) NO garantiza exclusión mutua ante pausas de proceso?',
      options: [
        'Porque Redis no tiene comando EXPIRE.',
        'Porque un cliente puede pausarse por GC justo después de obtener el lock, el lock expira y se otorga a un Cliente 2, y al despertar el Cliente 1 escribe corrompiendo el estado del Cliente 2. Se requiere un Fencing Token monotónico validado por el recurso de almacenamiento.',
        'Porque los locks solo existen en lenguajes compilados como Rust.',
        'Porque TCP reordena todos los bytes dentro de un mismo stream.',
      ],
      correctIndex: 1,
      explanation:
        'Un lock basado en reloj de pared no puede detener a un cliente pausado que cree seguir teniendo el lock. Solo cuando el almacenamiento destino rechaza tokens menores al último visto (Fencing Token) se garantiza exclusión segura.',
      sourceId: 'kleppmann-ddia',
    },
  ],
  flashcards: [
    {
      id: 'fc-cr-1',
      moduleId: 'consensus-resilience',
      front: '¿Por qué los clústeres de consenso (Raft/etcd/ZooKeeper) siempre se despliegan con número IMPAR de nodos (3, 5, 7)?',
      back: 'Un nodo adicional par (ej. pasar de 3 a 4) incrementa el quórum de 2 a 3 sin aumentar la tolerancia a fallos (F_max sigue siendo 1), empeorando disponibilidad y latencia.',
      whyItMatters: 'Regla práctica inmediata al revisar infraestructura en Terraform/Kubernetes.',
      tags: ['raft', 'consenso', 'quorum'],
    },
    {
      id: 'fc-cr-2',
      moduleId: 'consensus-resilience',
      front: '¿Qué dice el teorema PACELC (Abadi, 2012) y por qué supera a CAP?',
      back: 'If Partition (P) → trade-off Availability (A) vs Consistency (C); Else (E, operación normal) → trade-off Latency (L) vs Consistency (C). CAP ignoraba el trade-off diario cuando la red está sana.',
      whyItMatters: 'Permite explicar por qué CockroachDB/Spanner (PC/EC) tienen mayor latencia de escritura que DynamoDB eventual (PA/EL).',
      tags: ['pacelc', 'cap', 'distribuidos'],
    },
    {
      id: 'fc-cr-3',
      moduleId: 'consensus-resilience',
      front: '¿Qué es un Fencing Token y qué problema resuelve en locks distribuidos?',
      back: 'Es un número estrictamente creciente emitido al conceder cada lock. El servidor de almacenamiento rechaza cualquier escritura que llegue con un token menor al ya procesado, bloqueando clientes que despertaron tras una pausa de GC.',
      whyItMatters: 'Un lock con TTL en Redis por sí solo NO previene corrupción por clientes zombies.',
      tags: ['locks', 'fencing-tokens', 'ddia'],
    },
  ],
  sourceIds: ['raft-paper', 'abadi-pacelc', 'aws-timeouts-retries', 'fowler-circuit-breaker', 'kleppmann-ddia', 'google-sre-book'],
};
