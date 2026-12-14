import { FormulaIntuitionPart, FormulaWorkedExample } from '../../types/course';

export interface FormulaGuide {
  plainReading: string;
  intuitionParts: FormulaIntuitionPart[];
  workedExample: FormulaWorkedExample;
  mentalShortcut: string;
}

/**
 * Accessible, concrete, engineering-grade explanations for ALL 23 formulas across Modules 1–10.
 * Translates dense algebraic notation into plain Spanish technical intuition, piece-by-piece anatomy,
 * real production worked examples, and quick mental rules for War Rooms & Architecture Reviews.
 */
export const FORMULA_GUIDES: Record<string, FormulaGuide> = {
  // ========================== MODULE 1: RATE LIMITING ==========================
  'sliding-window-counter': {
    plainReading:
      'En lugar de guardar cada timestamp de los últimos 60 segundos en memoria, tomas las peticiones del minuto actual y les sumas solo el porcentaje del minuto anterior que todavía cae dentro de "los últimos 60 segundos".',
    intuitionParts: [
      {
        piece: '1 - \\frac{t_{\\text{elapsed}}}{W}',
        role: 'Porcentaje del minuto anterior que aún se solapa con tus últimos 60 s (si llevas 15 s del minuto actual, el 75% del minuto pasado aún cuenta).',
      },
      {
        piece: 'C_{\\text{prev}} \\cdot (\\dots)',
        role: 'Parte proporcional del tráfico del minuto anterior que "heredas" para bloquear ráfagas en el cambio de minuto.',
      },
      {
        piece: '+\\, C_{\\text{curr}}',
        role: 'Todas las peticiones que ya han entrado en el minuto en curso.',
      },
    ],
    workedExample: {
      scenario: 'Tu API tiene un límite de 100 req/min. En el minuto anterior (12:00) el cliente hizo 84 req. Ahora son las 12:01:15 (llevamos 15 s) y ya envió 35 req.',
      steps: [
        {
          label: '1. ¿Cuánto del minuto anterior sigue vivo en "los últimos 60 s"?',
          calculation: '1 - (15 s / 60 s) = 1 - 0.25 = 0.75 (75%)',
          takeaway: '45 segundos del minuto pasado siguen dentro de tu ventana móvil.',
        },
        {
          label: '2. Pondera el tráfico del minuto anterior',
          calculation: '84 req × 0.75 = 63 req',
        },
        {
          label: '3. Súmale lo que ya entró en el minuto actual',
          calculation: '63 + 35 = 98 req estimadas',
          takeaway: 'Con Fixed Window habría contado solo 35 y dejado pasar 65 más (¡149 en 75 s!).',
        },
      ],
      conclusion: 'Solo le quedan 2 peticiones permitidas antes de recibir HTTP 429 — evitando el pico del 2× gastando solo 2 enteros en Redis.',
    },
    mentalShortcut:
      'A los 15 s cuenta 75% del minuto pasado; a los 30 s cuenta la mitad (50%); a los 45 s cuenta 25%. Suma el minuto actual y listo.',
  },

  'utilization-rho': {
    plainReading:
      'Divide "cuántas peticiones entran por segundo" entre "cuántas puedes rellenar/atender por segundo". Si el resultado es menor que 1, vas sobrado; si es mayor que 1, tu cubeta tiene fecha exacta de agotamiento.',
    intuitionParts: [
      {
        piece: '\\lambda / r',
        role: 'Razón entre demanda entrante y capacidad sostenible. ρ = 0.8 significa 80% de tu capacidad; ρ = 1.5 significa que llega 50% más de lo que puedes procesar.',
      },
      {
        piece: 'B / (\\lambda - r)',
        role: 'Segundos exactos que aguanta la reserva de ráfaga (B) antes de vaciarse cuando entra más de lo que rellenas (λ − r es la velocidad de vaciado neto).',
      },
    ],
    workedExample: {
      scenario: 'Configuras un Token Bucket con reserva B = 100 tokens y recarga r = 50 req/s. De repente un cliente envía λ = 75 req/s sostenidos.',
      steps: [
        {
          label: '1. Calcula la utilización ρ',
          calculation: 'ρ = 75 / 50 = 1.50 (150% de capacidad)',
          takeaway: 'Como ρ > 1, el sistema es inestable: pierdes 25 tokens netos cada segundo.',
        },
        {
          label: '2. ¿Cuántos segundos absorbe la cubeta antes del primer 429?',
          calculation: '100 tokens / (75 − 50) = 100 / 25 = 4 segundos',
        },
        {
          label: '3. ¿Qué pasa a partir del segundo 4?',
          calculation: 'Pasan 50 req/s (67%) y se rechazan 25 req/s (33% HTTP 429)',
        },
      ],
      conclusion: 'La reserva B solo te compra 4 segundos de cortesía; en régimen sostenido siempre manda la tasa r.',
    },
    mentalShortcut:
      'Si ρ > 1, resta (entrante − tasa) = fuga neta por segundo. Divide tu burst B entre esa fuga y sabes en cuántos segundos empiezan los 429.',
  },

  'cpu-based-rate-limit': {
    plainReading:
      'Regla de tres de ingeniería quitando primero el CPU en reposo: averiguas cuánto % de CPU te cuesta cada 1 req/s en condiciones sanas, calculas cuántos req/s caben hasta el 60% y aplicas un 10% de margen de seguridad.',
    intuitionParts: [
      {
        piece: 'U_{\\text{obs}} - U_{\\text{base}}',
        role: 'CPU realmente atribuible al tráfico (descontando lo que gasta el contenedor encendido sin recibir ni una petición).',
      },
      {
        piece: 'c_{\\text{req}} = \\frac{U_{\\text{obs}} - U_{\\text{base}}}{\\lambda_{\\text{inst}}}',
        role: 'Precio unitario en % de CPU por cada 1 req/s que atiende una instancia.',
      },
      {
        piece: '\\cdot\\, S',
        role: 'Colchón del 10–15% (S = 0.85–0.90) para absorber desbalanceo del Load Balancer, GC y endpoints ligeramente más caros.',
      },
    ],
    workedExample: {
      scenario: 'En Grafana ves 6 pods recibiendo 1.800 req/s al 48% CPU (en reposo consumen 8%). Quieres un Rate Limit por instancia que no pase del 60% CPU y saber cuántos pods necesitas para un pico de 3.200 req/s.',
      steps: [
        {
          label: '1. Tráfico por pod y costo unitario de CPU',
          calculation: 'λ_inst = 1.800 / 6 = 300 req/s  →  c_req = (48% − 8%) / 300 = 0.1333% CPU por req/s',
        },
        {
          label: '2. Capacidad hasta 60% CPU (52% útil sobre 8% base) con margen S = 0.90',
          calculation: 'Teórico: 52 / 0.1333 = 390 req/s  →  Seguro: 390 × 0.90 = 351 req/s por instancia',
          takeaway: 'Con 351 req/s cada pod operará alrededor de ~55% CPU, sano bajo el gatillo HPA del 60%.',
        },
        {
          label: '3. Instancias necesarias para absorber el pico de 3.200 req/s',
          calculation: 'ceil(3.200 / 351) = 10 instancias (+2 de respaldo N+1 = 12 pods)',
        },
      ],
      conclusion: 'En el War Room fijas primero R_inst = 350 req/s por instancia (<5 s) para frenar muertes en cascada y luego escalas la flota a 10–12 pods.',
    },
    mentalShortcut:
      'Quita 8% de CPU base, haz regla de tres hacia 60% y multiplica por 0.9. Ejemplo rápido: 300 r/s al 48% → 300 × (52/40) × 0.9 ≈ 350 r/s.',
  },

  'mm1-cpu-knee': {
    plainReading:
      'El tiempo de espera en cola NO sube proporcionalmente al CPU: se divide entre el "espacio libre que te queda" (1 − ρ). Cuando tu espacio libre pasa de 40% (al 60% CPU) a solo 10% (al 90% CPU), la cola se multiplica por 4× de golpe.',
    intuitionParts: [
      {
        piece: '1 - \\rho',
        role: 'Headroom o margen libre de CPU. Al 60% te queda 0.40 libre; al 90% solo 0.10; al 95% apenas 0.05.',
      },
      {
        piece: '\\frac{1}{1 - \\rho}',
        role: 'Factor de amplificación de latencia: dividir entre un número diminuto (0.05) dispara el resultado al infinito (20×).',
      },
    ],
    workedExample: {
      scenario: 'Un endpoint tarda 20 ms de CPU pura cuando el servidor está tranquilo. Observa cómo crece la latencia total según el uso de CPU:',
      steps: [
        {
          label: '1. Al 50% de CPU (espacio libre = 0.50)',
          calculation: '1 / 0.50 = 2.0×  →  latencia ~40 ms',
        },
        {
          label: '2. Al 60% de CPU — Techo operativo HPA (libre = 0.40)',
          calculation: '1 / 0.40 = 2.5×  →  latencia ~50 ms (estable y predecible)',
        },
        {
          label: '3. Al 90% y 95% de CPU (libre = 0.10 y 0.05)',
          calculation: '90%: 1 / 0.10 = 10× (~200 ms)  |  95%: 1 / 0.05 = 20× (~400 ms)',
          takeaway: 'Subir solo 5 puntos de 90% a 95% DUPLICA la latencia y dispara timeouts en cascada.',
        },
      ],
      conclusion: 'Por eso el 60–65% es la zona dulce de operación: tienes suficiente uso para no desperdiciar dinero y suficiente espacio libre para no caer por el precipicio exponencial.',
    },
    mentalShortcut:
      'Divide 100 entre el "% de CPU libre": 40% libre → 2.5×; 20% libre → 5×; 10% libre → 10×; 5% libre → 20×.',
  },

  // ========================== MODULE 2: SCALING & HASHING ==========================
  'gunther-usl-formula': {
    plainReading:
      'El numerador (N) es lo que desearías ganar al añadir servidores; el denominador es el "impuesto" que pagas: filas en recursos compartidos (σ) + costo de coordinar todos contra todos (κ). Como la coordinación crece al cuadrado (N×N), tarde o temprano añadir otro servidor te hace MÁS LENTO.',
    intuitionParts: [
      {
        piece: 'N',
        role: 'Aceleración ideal lineal: si tienes 10 servidores sin fricción, esperarías 10× throughput.',
      },
      {
        piece: '\\sigma(N - 1)',
        role: 'Impuesto de contención (locks, DB primaria, colas). Aplana la curva (como la Ley de Amdahl), pero nunca la hace bajar.',
      },
      {
        piece: '\\kappa N(N - 1)',
        role: 'Impuesto de coherencia (sincronizar cachés, gossip, locks distribuidos entre pares). Crece cuadráticamente y provoca la caída retrógrada.',
      },
    ],
    workedExample: {
      scenario: 'Un servicio stateful tiene 5% de contención en DB (σ = 0.05) y solo 1% de sobrecosto de sincronización entre nodos (κ = 0.01). Comparas desplegar 9 nodos vs 20 nodos:',
      steps: [
        {
          label: '1. Encuentra el techo útil N* antes de degradar',
          calculation: 'N* = floor(√((1 − 0.05) / 0.01)) = floor(√95) = 9 nodos',
        },
        {
          label: '2. Capacidad real con N = 9 nodos',
          calculation: 'Denominador = 1 + 0.05(8) + 0.01(9×8) = 1 + 0.40 + 0.72 = 2.12  →  C(9) = 9 / 2.12 = 4.25×',
        },
        {
          label: '3. Capacidad real si escalas a N = 20 nodos',
          calculation: 'Denominador = 1 + 0.05(19) + 0.01(20×19) = 1 + 0.95 + 3.80 = 5.75  →  C(20) = 20 / 5.75 = 3.48×',
          takeaway: 'Pagas más del doble de infraestructura (20 vs 9) para obtener 18% MENOS throughput.',
        },
      ],
      conclusion: 'Antes de duplicar servidores en un sistema que ya no escala, elimina el término κ (estado compartido/sincronización entre nodos) volviéndolo stateless o particionado (shared-nothing).',
    },
    mentalShortcut:
      'Para estimar el techo N* en la cabeza: haz √(1 / κ). Si κ = 1% (0.01) → techo ~10 nodos; si κ = 0.25% (0.0025) → techo ~20 nodos.',
  },

  'littles-law': {
    plainReading:
      'Cuántas peticiones están "vivas dentro de tu servidor al mismo tiempo" es simplemente: cuántas llegan por segundo × cuántos segundos tarda cada una en salir. Si la latencia se multiplica por 10, tus conexiones abiertas se multiplican por 10 aunque el tráfico no haya subido.',
    intuitionParts: [
      {
        piece: '\\lambda',
        role: 'Ritmo de entrada (req/s): cuánta gente entra por la puerta cada segundo.',
      },
      {
        piece: 'W',
        role: 'Tiempo de estancia en SEGUNDOS (¡cuidado: 50 ms = 0.05 s!): cuánto tarda cada petición dentro.',
      },
      {
        piece: 'L',
        role: 'Concurrencia activa: cuántos hilos, sockets o conexiones de DB están ocupados simultáneamente.',
      },
    ],
    workedExample: {
      scenario: 'Tu API recibe λ = 2.000 req/s constantes y tiene un pool de 250 conexiones. Un lock en Postgres sube la latencia promedio de 50 ms a 500 ms.',
      steps: [
        {
          label: '1. Concurrencia en operación normal (W = 50 ms = 0.05 s)',
          calculation: 'L = 2.000 × 0.05 = 100 peticiones en vuelo simultáneas',
          takeaway: 'Cabe sobrado dentro del pool de 250 conexiones.',
        },
        {
          label: '2. Concurrencia cuando Postgres se vuelve lento (W = 500 ms = 0.5 s)',
          calculation: 'L = 2.000 × 0.50 = 1.000 peticiones en vuelo simultáneas',
          takeaway: 'El tráfico NO subió, pero ahora necesitas 4× más conexiones de las que existen.',
        },
      ],
      conclusion: 'Un pico de latencia aguas abajo se convierte instantáneamente en agotamiento de threads y RAM aguas arriba — por eso los timeouts estrictos son obligatorios.',
    },
    mentalShortcut:
      'Convierte ms a segundos moviendo el punto 3 lugares (200 ms = 0.2 s) y multiplica por tus req/s: ese es el mínimo de threads/conexiones activas que debes soportar.',
  },

  'shuffle-sharding-comb': {
    plainReading:
      'Olvídate de los factoriales (!): esta fórmula solo cuenta cuántas "parejas" (o tríos) distintos de servidores puedes armar con tu flota. Al asignar a cada cliente una pareja única al azar, un cliente tóxico casi nunca coincide en los DOS servidores con otro.',
    intuitionParts: [
      {
        piece: '\\binom{N}{k}',
        role: 'Número de combinaciones distintas de k servidores elegidos de un total de N (para k=2 es simplemente N×(N−1)/2).',
      },
      {
        piece: '1 / \\binom{N}{k}',
        role: 'Fracción de clientes que comparten exactamente el mismo par de servidores y quedarían 100% caídos por un "noisy neighbor".',
      },
    ],
    workedExample: {
      scenario: 'Tienes N = 16 servidores y das k = 2 servidores a cada tenant. Un tenant envía una query tóxica que tumba sus 2 servidores.',
      steps: [
        {
          label: '1. Calcula cuántas parejas únicas existen (sin usar factoriales)',
          calculation: 'Para k = 2: N × (N − 1) / 2 = 16 × 15 / 2 = 120 shards virtuales',
        },
        {
          label: '2. Calcula el radio de impacto total vs sharding tradicional',
          calculation: 'Sharding clásico (8 shards de 2): 1/8 = 12.5% afectados  |  Shuffle Sharding: 1/120 = 0.83%',
          takeaway: 'Los demás clientes que compartían solo 1 de los 2 nodos siguen vivos conmutando a su otro nodo sano.',
        },
      ],
      conclusion: 'Con los mismos 16 servidores y sin pagar hardware extra, reduces el blast radius total en 15×.',
    },
    mentalShortcut:
      'Para k = 2 servidores por tenant, haz N × (N − 1) / 2. Con 8 nodos = 28 pares; con 16 nodos = 120 pares; con 32 nodos = 496 pares.',
  },

  // ========================== MODULE 3: CACHING ==========================
  'effective-cache-latency': {
    plainReading:
      'Es un promedio ponderado: el porcentaje de aciertos paga el costo barato de Redis, y el porcentaje de fallos (1 − h) paga el costo caro de la DB. Pero lo peligroso no es el promedio de latencia, sino que bajar el hit rate de 99% a 95% MULTIPLICA POR 5× el tráfico que golpea tu base de datos.',
    intuitionParts: [
      {
        piece: 'h \\cdot T_{\\text{cache}}',
        role: 'Contribución de los aciertos rápidos (ej. 99% × 1 ms ≈ 1 ms).',
      },
      {
        piece: '(1 - h) \\cdot T_{\\text{db}}',
        role: 'Contribución de los misses lentos. Aunque (1 − h) parezca pequeño, T_db suele ser 50–100× más grande.',
      },
      {
        piece: '(1 - h) \\cdot \\lambda_{\\text{total}}',
        role: 'QPS reales que llegan a tu base de datos. Fíjate siempre en el MISS RATE (1 − h), no solo en el hit rate.',
      },
    ],
    workedExample: {
      scenario: 'Tu catálogo recibe λ = 20.000 req/s. Redis tarda 1 ms y Postgres 50 ms. Un deploy borra parte de la caché y el hit rate baja de 99% a 95%.',
      steps: [
        {
          label: '1. Estado sano (99% hit → 1% miss)',
          calculation: 'T_eff = 0.99(1) + 0.01(50) = 1.49 ms  |  Carga DB = 0.01 × 20.000 = 200 QPS',
        },
        {
          label: '2. Estado degradado (95% hit → 5% miss)',
          calculation: 'T_eff = 0.95(1) + 0.05(50) = 3.45 ms  |  Carga DB = 0.05 × 20.000 = 1.000 QPS',
          takeaway: 'Bajar "solo 4%" el hit rate quintuplicó (5×) la carga en Postgres.',
        },
      ],
      conclusion: 'En dashboards de caché, alerta sobre el MISS RATE (subió de 1% a 5% = 5×), porque mirar "99% → 95%" engaña al ojo humano.',
    },
    mentalShortcut:
      'Compara siempre el miss rate (100% − hit%): pasar de 99% a 98% duplica la carga en DB; de 99% a 95% la multiplica por 5×; de 99% a 90% por 10×.',
  },

  'xfetch-formula': {
    plainReading:
      '¿Por qué hay un "-ln(rand)" tan intimidante? Porque rand está entre 0 y 1, así que ln(rand) es siempre negativo y con el menos delante da un número positivo al azar (casi siempre pequeño, rara vez grande). En español llano, pregunta: "¿Lo que falta para que expire la clave ya es menor que el tiempo de recalcularla × un dado aleatorio?". Si sí, ese único lector la refresca por adelantado.',
    intuitionParts: [
      {
        piece: '-\\ln(\\text{rand}(0,1))',
        role: 'Dado exponencial positivo: ~63% de las veces vale < 1, ~5% de las veces vale ≥ 3 y ~1% vale ≥ 4.6. Hace que la probabilidad crezca suavemente al acercarse al vencimiento.',
      },
      {
        piece: '\\Delta \\cdot \\beta',
        role: 'Ventana de anticipación proporcional al costo real de recalcular (Δ). Si una query tarda 2 s en DB, empieza a refrescar antes que una que tarda 20 ms.',
      },
      {
        piece: 't_{\\text{expiry}} - t_{\\text{now}}',
        role: 'TTL restante: cuando queda mucho tiempo casi nadie dispara el refresh; cuando faltan pocos segundos, exactamente ~1 lector gana el sorteo y actualiza la caché.',
      },
    ],
    workedExample: {
      scenario: 'Una clave popular vence en 3.0 s. Recalcularla en DB tarda Δ = 1.0 s (β = 1.0). Llegan 50 peticiones por segundo.',
      steps: [
        {
          label: '1. Lector A saca un número común rand = 0.50',
          calculation: '-ln(0.50) = 0.69  →  margen = 1.0 × 0.69 = 0.69 s < 3.0 s restantes',
          takeaway: 'NO recalcula: responde al instante con la caché caliente.',
        },
        {
          label: '2. Lector B saca rand = 0.04 (ocurre en ~4% de los lectores)',
          calculation: '-ln(0.04) = 3.22  →  margen = 1.0 × 3.22 = 3.22 s ≥ 3.0 s restantes',
          takeaway: '¡SÍ dispara refresh proactivo! Recalcula el nuevo valor y renueva el TTL.',
        },
        {
          label: '3. Resultado para los otros 49 lectores',
          calculation: 'Siguen recibiendo hits en 1 ms mientras Lector B refresca en segundo plano',
        },
      ],
      conclusion: 'Eliminas el Cache Stampede (Thundering Herd) sin mantener locks distribuidos complejos en Redis.',
    },
    mentalShortcut:
      'Piénsalo como una "rifa de renovación anticipada": cuanto más cara es la query (Δ) y menos TTL queda, más boletos se reparten para que 1 lector renueve antes de que expire.',
  },

  // ========================== MODULE 4: STORAGE & REPLICATION ==========================
  'quorum-inequality': {
    plainReading:
      'Si tienes N cuadernos y escribes en W de ellos, y luego lees de R de ellos, la única forma de asegurar que al menos UNO de los cuadernos que lees tenga la nota más reciente es que W + R sea mayor que N (principio del palomar).',
    intuitionParts: [
      {
        piece: 'W + R > N',
        role: 'Garantiza intersección obligatoria entre el grupo que escribió y el grupo que leyó.',
      },
      {
        piece: '(W + R) - N',
        role: 'Cantidad mínima exacta de nodos actualizados garantizados en esa intersección.',
      },
    ],
    workedExample: {
      scenario: 'Clúster Cassandra/Dynamo con N = 3 réplicas (A, B, C). Comparas (W=1, R=1) frente a (W=2, R=2):',
      steps: [
        {
          label: '1. Configuración débil (W = 1, R = 1)',
          calculation: '1 + 1 = 2 (NO es > 3) → 0 nodos de solapamiento garantizado',
          takeaway: 'Puedes escribir en A y leer de B → devuelves un dato viejo sin saberlo.',
        },
        {
          label: '2. Quorum estricto (W = 2, R = 2)',
          calculation: '2 + 2 = 4 > 3 → solapamiento mínimo de 4 − 3 = 1 nodo actualizado',
          takeaway: 'Escribes en {A, B}. Cualquier pareja que leas ({A,B}, {A,C} o {B,C}) contiene al menos 1 nodo con la última versión, y aún toleras 1 nodo caído.',
        },
      ],
      conclusion: 'Ajustando W y R eliges si priorizas velocidad de escritura (W=1, R=3), velocidad de lectura (W=3, R=1) o equilibrio tolerante a fallos (W=2, R=2).',
    },
    mentalShortcut:
      'Suma W + R y resta N: si el resultado es ≥ 1, tus lecturas y escrituras se cruzan obligatoriamente en al menos ese número de nodos.',
  },

  'btree-depth': {
    plainReading:
      'El logaritmo en base B solo responde una pregunta muy concreta: "¿cuántas veces tengo que multiplicar B por sí mismo para alcanzar N filas?". Como cada página de disco apunta a ~500 páginas hijas, con solo 3 o 4 multiplicaciones cubres cientos de millones de registros.',
    intuitionParts: [
      {
        piece: 'B',
        role: 'Punteros/claves que caben en 1 página de disco de 8–16 KB (típico ~500 en PostgreSQL/InnoDB).',
      },
      {
        piece: '\\log_B(N_{\\text{keys}})',
        role: 'Número de saltos de página desde la raíz hasta tu fila. Crece lentísimo incluso si la tabla se multiplica por 100×.',
      },
    ],
    workedExample: {
      scenario: 'Tienes una tabla de transacciones en PostgreSQL con N = 500 millones de filas y B = 500 claves por página de índice.',
      steps: [
        {
          label: '1. Nivel 1 (raíz en RAM) y Nivel 2 (en RAM)',
          calculation: '1 salto → 500  |  2 saltos → 500² = 250.000 páginas',
        },
        {
          label: '2. Nivel 3 y Nivel 4 (hojas)',
          calculation: '3 saltos → 500³ = 125 millones  |  4 saltos → 500⁴ = 62.500 millones de filas',
          takeaway: '500 millones cabe cómodo en 4 niveles (los primeros 2–3 viven siempre en RAM).',
        },
      ],
      conclusion: 'Buscar 1 fila indexada entre 500 millones exige apenas 1–2 lecturas reales a SSD (~1 ms), mientras que un OFFSET 1000000 o un Full Table Scan recorre millones de entradas.',
    },
    mentalShortcut:
      'Regla de potencias de 500: 2 niveles = 250K filas; 3 niveles = 125M filas; 4 niveles = 62B filas. Casi cualquier B-Tree de producción tiene altura 3 o 4.',
  },

  // ========================== MODULE 5: CONSENSUS & RESILIENCE ==========================
  'raft-quorum-formula': {
    plainReading:
      'Para que nunca haya dos líderes creyendo que mandan a la vez (split-brain), cualquier decisión necesita "más de la mitad" de los nodos (Q). Por eso los clústeres de consenso SIEMPRE usan números impares (3, 5, 7): pasar de 3 a 4 nodos no te da tolerancia a ningún fallo adicional.',
    intuitionParts: [
      {
        piece: '\\lfloor N/2 \\rfloor + 1',
        role: 'Mayoría estricta: dos particiones de red JAMÁS pueden juntar mayoría al mismo tiempo.',
      },
      {
        piece: '\\lfloor (N-1)/2 \\rfloor',
        role: 'Máximo de nodos que pueden caer simultáneamente sin congelar el clúster.',
      },
    ],
    workedExample: {
      scenario: 'Vas a desplegar etcd o Kafka KRaft y dudas entre 3, 4 o 5 nodos:',
      steps: [
        {
          label: '1. Clúster de N = 3 nodos',
          calculation: 'Quórum Q = ⌊3/2⌋ + 1 = 2  |  Tolera F_max = ⌊2/2⌋ = 1 caída',
        },
        {
          label: '2. Trampa del número par (N = 4 nodos)',
          calculation: 'Quórum Q = ⌊4/2⌋ + 1 = 3  |  Tolera F_max = ⌊3/2⌋ = 1 caída',
          takeaway: '¡Pagas 1 servidor extra y sigues tolerando solo 1 caída, pero con más probabilidad de que alguno falle!',
        },
        {
          label: '3. Clúster de N = 5 nodos (estándar producción crítica)',
          calculation: 'Quórum Q = ⌊5/2⌋ + 1 = 3  |  Tolera F_max = ⌊4/2⌋ = 2 caídas',
          takeaway: 'Permite bajar 1 nodo por mantenimiento y sobrevivir aún a la caída inesperada de otro.',
        },
      ],
      conclusion: 'Usa siempre N impar: 3 para entornos estándar y 5 para sistemas críticos donde necesites mantenimiento sin riesgo.',
    },
    mentalShortcut:
      '3 nodos toleran 1 fallo; 5 toleran 2; 7 toleran 3. Números pares (4, 6) solo agregan costo y riesgo sin mejorar tolerancia.',
  },

  'full-jitter-formula': {
    plainReading:
      'En cada reintento duplicas el techo máximo de espera (100 ms, 200 ms, 400 ms, 800 ms...) sin pasar de un límite máximo (T_cap), pero en vez de esperar todos ese tiempo exacto, cada cliente elige un instante al azar entre 0 y ese techo para no golpear en manada.',
    intuitionParts: [
      {
        piece: 'T_{\\text{base}} \\cdot 2^{\\text{attempt}}',
        role: 'Crecimiento exponencial: se duplica en cada fallo (×1, ×2, ×4, ×8, ×16) para darle aire al servidor caído.',
      },
      {
        piece: '\\min(T_{\\text{cap}}, \\dots)',
        role: 'Techo máximo para evitar esperas absurdas de varios minutos tras muchos intentos.',
      },
      {
        piece: '\\text{random}(0, \\dots)',
        role: 'Full Jitter: desincroniza a miles de clientes que fallaron al mismo milisegundo.',
      },
    ],
    workedExample: {
      scenario: '1.000 clientes reciben 503 a la vez. Backoff configurado con T_base = 100 ms y T_cap = 5.000 ms.',
      steps: [
        {
          label: '1. Reintento 0 (2⁰ = 1) y Reintento 3 (2³ = 8)',
          calculation: 'Intento 0: random(0, 100 ms)  |  Intento 3: random(0, 800 ms)',
          takeaway: 'Los 1.000 reintentos se reparten suavemente a lo largo de 800 ms en lugar de formar un martillazo sincronizado.',
        },
        {
          label: '2. Reintento 6 (2⁶ = 64)',
          calculation: '100 × 64 = 6.400 ms → min(5.000, 6.400) = 5.000 ms → random(0, 5.000 ms)',
        },
      ],
      conclusion: 'Combinando backoff exponencial + Full Jitter + Retry Budget evitas convertir una caída breve en una tormenta de reintentos interminable.',
    },
    mentalShortcut:
      'Duplica el tope en cada intento hasta tu techo (ej. 5 s) y tira un dado uniforme desde 0 hasta ese tope. Jamás hagas backoff sin jitter.',
  },

  // ========================== MODULE 6: EVENT-DRIVEN ==========================
  'effective-once-equation': {
    plainReading:
      'No es una ecuación algebraica sino una equivalencia de arquitectura: como ninguna red puede prometer entregar un mensaje exactamente 1 vez sin perderlo o duplicarlo, consigues el mismo resultado asegurando que "llegue al menos 1 vez" y haciendo que procesar el mismo ID dos veces no tenga efecto.',
    intuitionParts: [
      {
        piece: '\\text{At-Least-Once}',
        role: 'Si se corta la red antes del ACK, el broker/outbox reenvía el mensaje (nunca se pierde, pero puede llegar duplicado).',
      },
      {
        piece: '\\text{Idempotent Consumer}',
        role: 'Deduplica con un PRIMARY KEY (event_id) en la misma transacción local del negocio para ignorar copias repetidas.',
      },
    ],
    workedExample: {
      scenario: 'Tu servicio de cobros recibe el evento evt_994 ("cobrar $50"). La red cae justo después de guardar en Postgres y antes de enviar ACK a Kafka.',
      steps: [
        {
          label: '1. Entrega #1 (exitosa en DB, ACK perdido)',
          calculation: 'BEGIN → INSERT processed_events(evt_994) + UPDATE balance − 50 → COMMIT → [corte de red]',
        },
        {
          label: '2. Entrega #2 (Kafka reenvía evt_994 por timeout)',
          calculation: 'BEGIN → INSERT processed_events(evt_994) → UNIQUE VIOLATION → no descuenta saldo → ACK',
        },
      ],
      conclusion: 'Aunque el mensaje viajó 2 veces por la red, el cliente fue cobrado exactamente 1 vez.',
    },
    mentalShortcut:
      'Asume siempre que TODO evento llegará al menos 2 veces. Tu defensa real es INSERT event_id UNIQUE dentro de la misma transacción DB.',
  },

  'kafka-parallelism-bound': {
    plainReading:
      'En Kafka, una partición es como una fila única de caja de supermercado para mantener el orden: nunca puede haber dos cajeros (consumidores del mismo grupo) cobrando la misma fila al mismo tiempo. Si tienes 4 filas y contratas 12 cajeros, 8 se quedan mirando sin hacer nada.',
    intuitionParts: [
      {
        piece: 'P_{\\text{particiones}}',
        role: 'Techo duro de paralelismo del topic: máximo de hilos/pods que pueden leer a la vez dentro de un mismo Consumer Group.',
      },
      {
        piece: 'C_{\\text{activos}}',
        role: 'Instancias del consumidor trabajando de verdad. Todo pod que exceda P queda en estado idle.',
      },
    ],
    workedExample: {
      scenario: 'Tu topic orders.created tiene P = 4 particiones. En un pico de tráfico tu HPA escala el microservicio consumidor de 4 a 12 pods.',
      steps: [
        {
          label: '1. Asignación del Consumer Group por Kafka',
          calculation: 'Pods 1–4 reciben 1 partición cada uno (P0, P1, P2, P3)',
        },
        {
          label: '2. Pods excedentes (5 al 12)',
          calculation: '12 − 4 = 8 pods con 0 particiones asignadas (0% trabajo útil)',
          takeaway: 'El consumer lag NO baja aunque hayas triplicado el costo de cómputo.',
        },
      ],
      conclusion: 'Dimensiona P pensando en tu máximo paralelismo futuro (ej. 12, 24 o 32 particiones) antes de salir a producción, porque aumentar P luego cambia el hash de claves.',
    },
    mentalShortcut:
      'Máximo de pods útiles en un Consumer Group = número de particiones del topic. Jamás configures HPA maxReplicas > P sin saberlo.',
  },

  // ========================== MODULE 7: DDD & HEXAGONAL ==========================
  'vernon-aggregate-rules': {
    plainReading:
      'No metas medio sistema dentro de una sola transacción SQL: cada transacción ACID debe proteger solo las reglas inseparables de UN Aggregate, y coordinarse con otros Aggregates guardando únicamente su ID y publicando eventos.',
    intuitionParts: [
      {
        piece: '1\\;\\text{Transacción} = 1\\;\\text{Aggregate}',
        role: 'Mantiene locks pequeños y evita deadlocks distribuidos cuando hay alta concurrencia.',
      },
      {
        piece: '\\text{Ref por ID} + \\text{Events}',
        role: 'Desacopla modelos: Order guarda customerId (UUID), no el objeto Customer completo, y notifica a Inventory vía evento.',
      },
    ],
    workedExample: {
      scenario: 'Al confirmar una compra (Order) hay que descontar inventario (Inventory) y sumar puntos de lealtad (Loyalty).',
      steps: [
        {
          label: '1. Enfoque acoplado (antipatrón)',
          calculation: '1 transacción bloquea filas de Order + 20 productos en Inventory + tabla Loyalty → deadlocks en picos',
        },
        {
          label: '2. Regla de Vernon (1 Aggregate por transacción)',
          calculation: 'Tx 1: guarda Order + evento OrderPlaced (Outbox) → Tx 2: Inventory descuenta → Tx 3: Loyalty suma puntos',
          takeaway: 'Cada módulo escala y falla de manera aislada sin bloquear el checkout.',
        },
      ],
      conclusion: 'Pregunta siempre en diseño: "¿Esta regla de negocio NECESITA consistencia inmediata al milisegundo o tolera 200 ms eventuales?". Si tolera 200 ms, separa los Aggregates.',
    },
    mentalShortcut:
      'Si tu transacción toca 3 tablas de dominios distintos al mismo tiempo, casi seguro estás mezclando Aggregates que deberían comunicarse por ID + evento.',
  },

  'dependency-rule-hex': {
    plainReading:
      'Las flechas indican "quién importa a quién" en tu código: el mundo exterior (HTTP, SQL, Kafka, SDKs) depende de tus interfaces (Ports) y de tu dominio, NUNCA al revés. Tu lógica de negocio no debe saber si corres en Express, NestJS, Postgres o Mongo.',
    intuitionParts: [
      {
        piece: '\\text{Adapters} \\to \\text{Ports}',
        role: 'Los detalles técnicos implementan interfaces definidas por tu negocio (inversión de dependencias).',
      },
      {
        piece: '\\text{Core Domain}',
        role: 'Entidades y reglas puras en el centro con 0 imports de frameworks, ORMs o librerías HTTP.',
      },
    ],
    workedExample: {
      scenario: 'Negocio decide cambiar la pasarela de pagos de Stripe a Adyen y migrar el ORM de Prisma a SQL nativo.',
      steps: [
        {
          label: '1. Revisas tu núcleo de aplicación (PlaceOrderUseCase)',
          calculation: 'Solo importa la interfaz PaymentPort y OrderRepository — 0 imports de stripe o @prisma/client',
        },
        {
          label: '2. Implementas el cambio',
          calculation: 'Creas AdyenAdapter implementando PaymentPort → git diff en dominio = 0 líneas cambiadas',
        },
      ],
      conclusion: 'La prueba ácida es simple: si puedes correr el 100% de tus reglas de negocio en tests unitarios en memoria (<50 ms) sin levantar Docker ni Postgres, tu hexagonal es real.',
    },
    mentalShortcut:
      'Mira la parte superior de tus archivos de dominio: si ves un `import` de Express, Prisma, Mongoose o Axios, rompiste la regla hexagonal.',
  },

  // ========================== MODULE 8: MACRO-ARCH & AI ==========================
  'compound-availability': {
    plainReading:
      'Cada vez que encadenas microservicios de forma síncrona (A llama a B, B llama a C...), las probabilidades de éxito se MULTIPLICAN. Multiplicar números menores a 1 siempre encoge el resultado: una cadena de 10 servicios de "99.9%" termina fallando 10 veces más que cada uno por separado.',
    intuitionParts: [
      {
        piece: 'A_i',
        role: 'Disponibilidad individual en decimal (99.9% = 0.999, es decir 0.1% de fallo).',
      },
      {
        piece: 'A^k',
        role: 'Multiplicar A por sí mismo k veces. Para números muy cercanos a 1, el % de caída se multiplica aproximadamente por k.',
      },
    ],
    workedExample: {
      scenario: 'Una petición de checkout necesita llamar síncronamente a k = 10 microservicios en cadena. Cada equipo cumple un excelente SLO de 99.9% (43.2 min de caída/mes).',
      steps: [
        {
          label: '1. Multiplica la disponibilidad de los 10 saltos',
          calculation: 'A_total = 0.999¹⁰ = 0.99004 → 99.0% de disponibilidad real',
        },
        {
          label: '2. Traduce ese porcentaje a minutos caídos en un mes (43.200 min)',
          calculation: '(1 − 0.99004) × 43.200 min ≈ 430 minutos caídos al mes (7 h 10 min)',
          takeaway: 'Pasaste de 43 minutos caídos por servicio a más de 7 horas caídas para el usuario final.',
        },
      ],
      conclusion: 'Antes de trocear un monolito en 10 microservicios con llamadas síncronas encadenadas, cuenta los saltos críticos: usa comunicación asíncrona, replicación local o un monolito modular.',
    },
    mentalShortcut:
      'Atajo instantáneo: multiplica el % de error de 1 servicio por la cantidad de saltos k. Ej.: 10 servicios × 0.1% de fallo ≈ 1.0% de fallo total (99.0%).',
  },

  'error-budget-sre': {
    plainReading:
      'El Error Budget es simplemente "lo que falta para llegar a 100%" en tu objetivo de confiabilidad (SLO). No busca cero fallos (que sería carísimo e impediría lanzar código), sino darte un presupuesto medible de riesgo para innovar con control.',
    intuitionParts: [
      {
        piece: '1 - \\text{SLO}',
        role: 'Fracción máxima de minutos caídos o peticiones con error permitidas en tu ventana (ej. 30 días).',
      },
    ],
    workedExample: {
      scenario: 'Tu API tiene un SLO de 99.95% en 30 días (43.200 minutos) y recibe 10 millones de peticiones al mes.',
      steps: [
        {
          label: '1. Calcula el porcentaje de Error Budget',
          calculation: '1 − 0.9995 = 0.0005 (0.05%)',
        },
        {
          label: '2. Convierte el presupuesto a minutos y peticiones',
          calculation: 'Tiempo: 43.200 × 0.0005 = 21.6 min/mes  |  Requests: 10M × 0.0005 = 5.000 errores/mes',
          takeaway: 'Si un incidente el día 4 quema 18 min, ya consumiste el 83% del presupuesto mensual.',
        },
      ],
      conclusion: 'Cuando el Error Budget llega a 0, el equipo pausa features riesgosas y prioriza resiliencia y deuda operativa sin discusiones políticas.',
    },
    mentalShortcut:
      'En 30 días: 99% = 7.2 horas; 99.9% = 43 min; 99.95% = 21.6 min; 99.99% = 4.3 min. Cada "nueve" extra divide tu margen por 10.',
  },

  // ========================== MODULE 9: OBSERVABILITY & TAIL LATENCY ==========================
  'tail-amplification': {
    plainReading:
      'Para saber la probabilidad de que "al menos UNO de tus N servidores salga lento", dale la vuelta: calcula primero la probabilidad de que TODOS salgan rápidos ((1 − p)^N) y réstalo de 100%. Con muchos llamados en paralelo, basta 1% de lentitud individual para arruinar la mayoría de pantallas.',
    intuitionParts: [
      {
        piece: '1 - p_{\\text{cola}}',
        role: 'Probabilidad de que 1 servidor responda rápido (si p99 es lento, el 99% = 0.99 responde rápido).',
      },
      {
        piece: '(1 - p_{\\text{cola}})^N',
        role: 'Probabilidad de que los N servidores consultados en paralelo respondan TODOS rápido al mismo tiempo.',
      },
      {
        piece: '1 - (\\dots)',
        role: 'El complemento: la probabilidad de que al menos uno se atrase y haga esperar al usuario completo.',
      },
    ],
    workedExample: {
      scenario: 'Una búsqueda consulta N = 100 shards en paralelo y espera a que todos terminen. Cada shard responde rápido el 99% de las veces (p_cola = 1% = 0.01).',
      steps: [
        {
          label: '1. Probabilidad de que los 100 shards sean TODOS rápidos a la vez',
          calculation: '0.99¹⁰⁰ = 0.366 (solo 36.6% de las veces)',
        },
        {
          label: '2. Probabilidad de que AL MENOS UNO sea lento',
          calculation: '1 − 0.366 = 0.634 → 63.4% de los usuarios reciben una respuesta lenta',
          takeaway: 'Aunque cada servidor individual presume de "99% rápido", 6 de cada 10 usuarios sufren latencia de cola.',
        },
      ],
      conclusion: 'En arquitecturas con fan-out alto, optimizar la mediana (p50) ya no sirve: debes atacar p99/p99.9 con Hedged Requests, timeouts agresivos y respuestas parciales.',
    },
    mentalShortcut:
      'Regla de oro de 1%: con N=10 llamadas paralelas ~10% son lentas; con N=50 ~40% son lentas; con N=100 ~63% son lentas.',
  },

  'hedged-overhead': {
    plainReading:
      'Si lanzas una copia de respaldo en cuanto pasa el tiempo del percentil p95, el 95% de tus peticiones ya terminó antes de ese umbral y jamás genera tráfico extra. Pagas solo ~5% de carga adicional a cambio de recortar drásticamente las esperas extremas (p99.9).',
    intuitionParts: [
      {
        piece: 'T_{\\text{hedge}} = p_{95}',
        role: 'Temporizador de espera antes de mandar la petición espejo a otra réplica sana.',
      },
      {
        piece: '\\approx 5\\%',
        role: 'Porcentaje máximo de peticiones que cruzan p95 y realmente disparan una copia extra.',
      },
    ],
    workedExample: {
      scenario: 'Un servicio de lectura recibe 1.000 req/s con p50 = 4 ms, p95 = 10 ms y p99.9 = 1.800 ms (por pausas de GC ocasionales).',
      steps: [
        {
          label: '1. Fijas el hedge tras esperar p95 (10 ms)',
          calculation: '950 req/s terminan antes de 10 ms (0 copias)  |  Solo 50 req/s lanzan una copia',
        },
        {
          label: '2. Balance costo vs beneficio',
          calculation: 'Carga extra: +50 req/s (+5%)  |  Latencia p99.9: baja de 1.800 ms a ~74 ms (24× más rápida)',
        },
      ],
      conclusion: 'Aplica Hedging SOLO a operaciones idempotentes (lecturas GET) y con circuit-breaker para desactivarlo si el clúster entero está saturado.',
    },
    mentalShortcut:
      'Hedge en p95 cuesta ~5% de CPU extra; hedge en p99 cuesta ~1% de CPU extra. Nunca hagas hedge en t = 0 (duplicaría tu tráfico 100%).',
  },

  // ========================== MODULE 10: MIGRATIONS & CELLS ==========================
  'cell-blast-radius': {
    plainReading:
      'Divide a tus clientes en C compartimentos estancos (como los compartimentos de un submarino). Si un despliegue o fallo catastrófico inunda una celda, el daño máximo queda físicamente acotado a 1/C del negocio.',
    intuitionParts: [
      {
        piece: '1 / C',
        role: 'Porcentaje máximo de clientes expuestos si una celda entera muere por completo.',
      },
    ],
    workedExample: {
      scenario: 'Plataforma SaaS con 80.000 clientes dividida en C = 8 celdas independientes (10.000 clientes por celda) con despliegues por olas.',
      steps: [
        {
          label: '1. Calcula el blast radius máximo por celda',
          calculation: '1 / 8 = 12.5% (10.000 clientes) vs 100% (80.000) sin celdas',
        },
        {
          label: '2. Despliegue por olas (Celda Canary → Ola 1 → Ola 2)',
          calculation: 'Un bug mortal se detecta en la primera celda y frena el rollout → 70.000 clientes (87.5%) ni se enteran',
        },
      ],
      conclusion: 'El secreto real de las celdas es la "independencia compartida cero": cada celda tiene su propia DB, colas y despliegue para que nada cruce paredes.',
    },
    mentalShortcut:
      'Divide 100% entre tu número de celdas C: 4 celdas = 25% máx.; 8 celdas = 12.5%; 20 celdas = 5%.',
  },

  'rpo-rto-tradeoff': {
    plainReading:
      'RPO responde "¿cuántos minutos de datos puedo perder?" y depende de qué tan atrasada va tu réplica. RTO responde "¿cuántos minutos estaré caído?" y es la suma real de 3 relojes: cuánto tardas en darte cuenta + cuánto tarda en subir el respaldo + cuánto tarda el tráfico en redirigirse.',
    intuitionParts: [
      {
        piece: '\\text{RPO} \\ge \\text{Lag}',
        role: 'Si tu réplica en otra región lleva 15 s de retraso asíncrono, ante una caída súbita puedes perder al menos los últimos 15 s.',
      },
      {
        piece: 'T_{\\text{det}} + T_{\\text{prom}} + T_{\\text{DNS}}',
        role: 'Suma de tiempos reales de recuperación: detección de alerta + promoción de DB/app + propagación de DNS/routing.',
      },
    ],
    workedExample: {
      scenario: 'Failover entre us-east-1 y us-west-2 con réplica asíncrona (lag = 15 s), alerta en 60 s, promoción de réplica en 120 s y TTL DNS de 60 s.',
      steps: [
        {
          label: '1. Pérdida máxima de datos (RPO)',
          calculation: 'RPO ≥ 15 segundos de transacciones aún no replicadas a la otra región',
        },
        {
          label: '2. Tiempo real de caída total (RTO)',
          calculation: 'RTO = 60 s (detección) + 120 s (promoción) + 60 s (DNS) = 240 s (4 minutos)',
          takeaway: 'Si tu DNS tiene TTL = 300 s, aunque promuevas la DB en 10 s, tu RTO real sigue siendo >5 minutos.',
        },
      ],
      conclusion: 'Antes de prometer "RPO = 0 y RTO = 0" al negocio, suma los 3 relojes del RTO y recuerda que RPO = 0 multi-región suma 40–120 ms a cada escritura normal.',
    },
    mentalShortcut:
      'RPO = datos perdidos (manda el lag de replicación). RTO = tiempo caído (detectar + promover + mover DNS).',
  },
};
