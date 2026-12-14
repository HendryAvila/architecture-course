import { CourseModule } from '../../types/course';

export const module10MigrationCells: CourseModule = {
  id: 'migration-cells',
  number: 10,
  slug: 'migration-cells',
  title: 'Migraciones Sin Downtime, Cell-Based Architecture & Seguridad API',
  subtitle: 'Strangler Fig, Expand-and-Contract en SQL sin locks, Arquitectura Celular (AWS), Multi-Región (RPO/RTO) y OWASP API Top 10.',
  pillar: 'operations',
  level: 'Nivel Principal / Staff',
  estimatedMinutes: 70,
  labId: 'migration-cells',
  accentHex: '#f43f5e',
  bloomObjectives: [
    'Planificar migraciones de sistemas legacy y esquemas SQL en producción con cero downtime aplicando Strangler Fig y Parallel Change (Expand-and-Contract).',
    'Diseñar arquitecturas Cell-Based (AWS Well-Architected) que acotan el radio de explosión a 1/C mediante un Cell Router delgado y celdas sin estado compartido.',
    'Evaluar topologías Multi-Región (Active-Passive vs Active-Active) según objetivos cuantitativos de RPO, RTO y residencia de datos (GDPR).',
    'Detectar vulnerabilidades críticas de seguridad arquitectónica (OWASP API Top 10: BOLA/IDOR, SSRF, SQL migration locks y mal uso de JWT) en propuestas de agentes IA.',
  ],
  hookQuestion:
    'Un despliegue aparentemente rutinario ejecuta `ALTER TABLE orders ADD COLUMN tax_rate DECIMAL NOT NULL DEFAULT 0` o `CREATE INDEX` en una tabla de 120 millones de filas... y toda la plataforma se congela durante 14 minutos. ¿Por qué ocurrió y cómo se hace con 0ms de bloqueo?',
  mentalModel: [
    'Cambiar un motor mientras el avión está volando es la verdadera prueba de un arquitecto senior. Las reescrituras Big-Bang fallan porque intentan congelar el negocio durante meses; el patrón Strangler Fig intercepta tráfico en el borde y reemplaza capacidades de forma gradual con rollback instantáneo.',
    'En bases de datos en vivo siempre coexisten DOS versiones de código durante un rolling deploy (v1 y v2). Por eso el patrón Expand-and-Contract (Parallel Change) exige que cada cambio de esquema sea retro-compatible con la versión previa: primero Expand (columna nullable + dual-write + backfill por lotes + `CREATE INDEX CONCURRENTLY`), luego migrar lecturas, y en un despliegue posterior Contract.',
    'Cuando una plataforma alcanza gran escala, ningún firewall o test elimina el riesgo de un despliegue malo o un poison pill. La Arquitectura Celular (AWS) resuelve esto limitando el tamaño máximo de cada unidad independiente (Cell) detrás de un router ultra-simple: un fallo catastrófico solo afecta a 1/C de los clientes.',
  ],
  vocabulary: [
    {
      term: 'Strangler Fig Pattern (Martin Fowler)',
      definition:
        'Migración incremental donde un Proxy/Router intercepta peticiones frente al monolito legacy y desvía rutas o porcentajes de tráfico hacia nuevos Bounded Contexts progresivamente.',
      pitfall:
        'Dejar ambos sistemas escribiendo en la misma base de datos sin estrategia de sincronización/CDC crea una migración eterna ("Strangler a medias").',
    },
    {
      term: 'Expand-and-Contract (Parallel Change)',
      definition:
        'Evolución segura en 3 despliegues: (1) Expandir esquema compatible con v1 y v2; (2) Dual-write + Backfill por lotes + cambiar lecturas a v2; (3) Contraer eliminando columna/endpoint viejo.',
      pitfall:
        'Ejecutar `ALTER TABLE RENAME COLUMN` o `DROP COLUMN` en el mismo despliegue que cambia el código provoca errores SQL masivos en los pods v1 que siguen sirviendo tráfico.',
    },
    {
      term: 'Cell-Based Architecture (AWS)',
      definition:
        'Dividir la plataforma en C copias completas e independientes (Celdas: cada una con su propia app, caché y DB) sin compartir estado, detrás de un Cell Router stateless muy delgado.',
      pitfall:
        'Si el Cell Router se vuelve complejo (lógica de negocio, llamadas a DB compartida), destruye el aislamiento porque el propio router se convierte en punto único de fallo global.',
    },
    {
      term: 'BOLA / IDOR (OWASP API1:2023)',
      definition:
        'Broken Object Level Authorization: un usuario autenticado cambia `/api/invoices/1042` por `/api/invoices/1043` y accede a datos de otro cliente porque el servicio validó el JWT pero olvidó validar ownership del recurso.',
      pitfall:
        'Es consistentemente la vulnerabilidad #1 en APIs modernas y aparece con enorme frecuencia en endpoints CRUD generados rápidamente por agentes de código.',
    },
  ],
  formulas: [
    {
      id: 'cell-blast-radius',
      name: 'Acotamiento de Blast Radius en Arquitectura Celular (AWS)',
      latex: '\\text{Blast Radius}_{\\text{celda}} = \\frac{1}{C}, \\quad \\text{Disponibilidad Efectiva} \\uparrow',
      meaning:
        'Dividir una flota en C celdas totalmente independientes con despliegue escalonado (canary cell → wave 1 → wave 2) limita cualquier fallo catastrófico a 1/C de los tenants.',
      variables: [
        { symbol: 'C', description: 'Número total de celdas independientes (p. ej. C = 4, 8 o 16).' },
      ],
      insight:
        'Con 8 celdas y despliegues por olas (primero Celda Canary), un bug crítico en producción se detecta afectando <= 12.5% (o <1% si hay celda canary pequeña) sin jamás tumbar al 100% de la compañía.',
    },
    {
      id: 'rpo-rto-tradeoff',
      name: 'RPO (Pérdida Máxima de Datos) vs RTO (Tiempo Máximo de Recuperación)',
      latex: '\\text{RPO} \\ge \\text{Replication Lag}, \\quad \\text{RTO} = T_{\\text{detección}} + T_{\\text{promoción}} + T_{\\text{DNS/routing}}',
      meaning:
        'Define cuantitativamente el nivel de arquitectura Multi-Región necesaria (Backup/Restore vs Pilot Light vs Warm Standby vs Active-Active).',
      variables: [
        { symbol: 'RPO', description: 'Recovery Point Objective: cuántos segundos/minutos de datos puedes perder ante pérdida total de una región.' },
        { symbol: 'RTO', description: 'Recovery Time Objective: cuántos segundos/minutos puedes estar caído antes de recuperar servicio.' },
      ],
      insight:
        'Pasar de RPO=5min (réplica asíncrona cross-region) a RPO=0 (consenso síncrono multi-región) suma 40–120ms de latencia RTT a CADA escritura en tiempos de paz (PACELC!).',
    },
  ],
  poeChallenges: [
    {
      id: 'poe-mig-1',
      title: 'Aislamiento de Fallo Catastrófico: Arquitectura Celular vs Despliegue Global',
      setup:
        'En el laboratorio 3D de Migraciones & Celdas, selecciona "Cell-Based Architecture (4 Celdas)" y pulsa "Inyectar Bug / Poison Pill en Celda #2".',
      predictQuestion:
        'Si un despliegue roto o un ataque satura completamente la Celda #2 (su app y su DB), ¿qué ocurre con los clientes asignados a las Celdas #1, #3 y #4?',
      options: [
        'También caen en cascada porque comparten la base de datos primaria.',
        'Permanecen 100% operativos en verde (0 impacto), acotando el Blast Radius exactamente a 1/4 = 25% de los tenants gracias a que no existe estado compartido entre celdas.',
        'El Cell Router redirige el poison pill a las otras 3 celdas para compensar.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Inyecta el fallo en modo "Cell-Based (4 Celdas)" observando que solo la Celda #2 arde en rojo mientras las otras 3 siguen verdes; luego cambia a "Sin Celdas (Global)" para contrastar el impacto 100%.',
      explanation:
        'Un principio fundamental de AWS Well-Architected es NO evacuar automáticamente tráfico de una celda fallida si la causa es un poison pill (evitando propagar el veneno); la celda contiene el daño mientras el 75% de los clientes no nota nada.',
    },
    {
      id: 'poe-mig-2',
      title: 'Migración Strangler Fig con Shadow Traffic (Dark Launch) antes de cortar',
      setup:
        'Cambia el laboratorio 3D a "Strangler Fig Cutover", activa "Shadow Traffic (Verificación)" y mueve el deslizador de tráfico progresivamente de 0% → 25% → 100%.',
      predictQuestion:
        '¿Por qué los equipos expertos ejecutan primero Shadow Traffic (0% tráfico real al servicio nuevo, pero enviando copias asíncronas para comparar respuestas) antes de pasar al 10% real?',
      options: [
        'Para duplicar la factura de servidores antes de migrar.',
        'Para validar paridad funcional y rendimiento real bajo patrones de producción (edge cases, p99, memoria) con CERO riesgo para usuarios reales.',
        'Porque el proxy HTTP no soporta enrutar porcentajes sin Shadow Traffic.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Activa Shadow Traffic en el visor 3D con 0% cutover y observa las partículas violetas duplicándose hacia el nuevo Bounded Context mientras el usuario sigue recibiendo respuesta segura del Legacy.',
      explanation:
        'Shadow Traffic / Dark Launching descubre discrepancias de datos, bugs de serialización y cuellos de botella con tráfico real de producción antes de exponer a un solo cliente.',
    },
  ],
  deepDiveSections: [
    {
      title: '1. Migraciones SQL Sin Downtime en PostgreSQL (Expand-and-Contract real)',
      paragraphs: [
        'En PostgreSQL, muchos DDL adquieren un `ACCESS EXCLUSIVE LOCK` que bloquea TODAS las lecturas y escrituras de la tabla — e incluso peor, una cola de peticiones detrás de un DDL bloqueado congela el sitio completo en segundos.',
      ],
      bulletPoints: [
        'Fija siempre `SET lock_timeout = "2s"` y `SET statement_timeout = "10s"` en tus scripts de migración: es mil veces mejor que la migración aborte y reintente a que congele producción.',
        'Usa `CREATE INDEX CONCURRENTLY` (nunca `CREATE INDEX` a secas en tablas grandes).',
        'Para añadir una restricción `NOT NULL` o `FOREIGN KEY` en tablas grandes: crea primero `CHECK (col IS NOT NULL) NOT VALID` (lock instantáneo de milisegundos) y luego ejecuta `ALTER TABLE ... VALIDATE CONSTRAINT` (solo `SHARE UPDATE EXCLUSIVE`, permite lecturas y escrituras concurrentes!).',
        'Para renombrar o cambiar tipo de columna: Expand (crear columna nueva + dual-write en código + backfill en lotes de 1.000 filas con pausa) → cambiar lecturas → Contract (dejar de escribir columna vieja y borrarla días después).',
      ],
    },
    {
      title: '2. Seguridad Arquitectónica (OWASP API Top 10 & Zero-Trust)',
      paragraphs: [
        'La seguridad no es una capa cosmética que se añade al final con un WAF: es una propiedad estructural del diseño. Según OWASP API Security Top 10 (2023), los fallos más explotados en sistemas modernos son arquitectónicos:',
      ],
      bulletPoints: [
        'API1 BOLA/IDOR: toda consulta de repositorio debe incluir el scope de autorización (`WHERE id = $orderId AND tenant_id = $auth.tenantId` o Row-Level Security en PostgreSQL) en lugar de buscar solo por `id`.',
        'API7 SSRF (Server-Side Request Forgery): si tu servicio hace `fetch(userProvidedUrl)` (webhooks, importadores, previsualizaciones), un atacante puede consultar `http://169.254.169.254/latest/meta-data/` y robar credenciales IAM de AWS! Solución: lista blanca de dominios/IPs, resolver DNS y bloquear rangos RFC1918/link-local tras resolución, sin seguir redirects ciegamente.',
        'JWT & Sesiones: access tokens de vida corta (5–15 min) con algoritmo fijado explícitamente (`algorithms: ["RS256"]`, nunca confiar en header `alg`), refresh tokens rotatorios con detección de reúso, y mTLS entre servicios internos (Zero-Trust).',
      ],
    },
  ],
  visualBlueprints: [
    {
      id: 'bp-mig-expand-contract',
      title: 'Patrón Expand-and-Contract: 4 Despliegues Seguros para Evolucionar Esquemas SQL en Vivo',
      caption: 'Cómo migrar una columna crítica (`full_name` → `first_name` + `last_name`) en una tabla de 100M filas con 0ms de downtime.',
      layout: 'pipeline',
      nodes: [
        {
          id: 'p1',
          label: '1. EXPAND (DDL Seguro)',
          sublabel: 'Columnas NULL + lock_timeout=2s',
          tone: 'cyan',
          detail:
            'Agrega las nuevas columnas como NULLABLE (metadato instantáneo en Postgres) e índices con `CREATE INDEX CONCURRENTLY`. El código v1 en producción sigue operando sin enterarse.',
        },
        {
          id: 'p2',
          label: '2. DUAL-WRITE + BACKFILL',
          sublabel: 'Código v2 escribe ambas + Job lotes',
          tone: 'violet',
          detail:
            'Despliegas v2 escribiendo tanto en la columna vieja como en las nuevas. Luego corres un job idempotente en lotes de 1.000 filas (con pausas para no saturar WAL/Autovacuum) rellenando histórico.',
        },
        {
          id: 'p3',
          label: '3. VALIDATE + SWITCH READS',
          sublabel: 'NOT VALID → VALIDATE CONSTRAINT',
          tone: 'emerald',
          detail:
            'Validas integridad sin bloquear tráfico, verificas paridad con Shadow Reads y cambias las lecturas a las nuevas columnas (manteniendo rollback instantáneo por feature flag).',
        },
        {
          id: 'p4',
          label: '4. CONTRACT (Días después)',
          sublabel: 'Quitar código viejo → DROP COLUMN',
          tone: 'amber',
          detail:
            'Solo cuando 0 pods leen ni escriben la columna vieja (confirmado en métricas/logs) despliegas la eliminación de dual-write y posteriormente borras la columna obsoleta.',
        },
      ],
      edges: [
        { from: 'p1', to: 'p2', label: 'Compatible v1+v2', tone: 'cyan' },
        { from: 'p2', to: 'p3', label: '100% backfilled', tone: 'violet' },
        { from: 'p3', to: 'p4', label: 'Verificado en prod', tone: 'emerald' },
      ],
      keyTakeaway:
        'Durante un rolling deploy SIEMPRE conviven código viejo y código nuevo contra la misma base de datos: jamás mezcles cambios destructivos de esquema y código en un solo release.',
    },
  ],
  productionScenarios: [
    {
      id: 'sc-mig-lock-queue',
      title: 'Escenario 1: La "Lock Queue" de PostgreSQL — cómo un ALTER TABLE de 1ms tumba el sitio',
      difficulty: 'Principal',
      trafficProfile: '5.000 SELECT/s sobre tabla `orders` + 1 reporte lento corriendo durante 4 minutos',
      symptomOrGoal:
        'Ejecutas un `ALTER TABLE orders ADD COLUMN promo_code TEXT` que debería tomar 1 milisegundo... pero toda la aplicación se congela de inmediato devolviendo timeouts 504.',
      stepByStepTrace: [
        '1. El reporte lento mantiene un `ACCESS SHARE` lock sobre `orders` durante 4 minutos.',
        '2. Tu `ALTER TABLE` solicita un `ACCESS EXCLUSIVE` lock y queda EN ESPERA detrás del reporte.',
        '3. ¡Trampa mortal de PostgreSQL!: TODOS los nuevos `SELECT`/`INSERT` que llegan después del `ALTER TABLE` también quedan bloqueados EN COLA detrás del `ACCESS EXCLUSIVE` pendiente!',
        '4. En 3 segundos se agotan todas las conexiones del pool de toda la empresa. Solución: fijar SIEMPRE `SET lock_timeout = "2s"` + reintentos con backoff para que el `ALTER TABLE` ceda inmediatamente si hay algo largo corriendo.',
      ],
      quantitativeBreakdown:
        '5.000 req/s bloqueadas en cola agotan un pool de 300 conexiones en exactamente 60 milisegundos!',
      expertSolution:
        'Envolver cada migración DDL en `SET lock_timeout = "2s"` con bucle de reintentos y correr queries analíticas exclusivamente contra una réplica aislada.',
      sourceId: 'fowler-parallel-change',
    },
    {
      id: 'sc-mig-ssrf-bola',
      title: 'Escenario 2: Doble brecha crítica (BOLA + SSRF) en una API B2B generada por agente',
      difficulty: 'Staff',
      trafficProfile: 'SaaS B2B con webhooks configurables por cliente y descarga de facturas PDF',
      symptomOrGoal:
        'En una auditoría de seguridad, un pentester descarga facturas de otros clientes cambiando el ID numérico y logra leer las credenciales IAM de EC2 usando el endpoint de prueba de webhooks.',
      stepByStepTrace: [
        '1. `GET /api/invoices/:id` consultaba `SELECT * FROM invoices WHERE id = $1` sin filtrar `AND tenant_id = $auth.tenantId` (OWASP API1 BOLA).',
        '2. `POST /api/webhooks/test` hacía `fetch(req.body.url)` directamente, permitiendo pasar `http://169.254.169.254/latest/meta-data/iam/security-credentials/` (OWASP API7 SSRF).',
        '3. Corrección estructural: habilitar Row-Level Security (RLS) o `tenant_id` obligatorio en todos los puertos de repositorio + enrutar llamadas salientes de webhooks a través de un proxy egress aislado (Smokescreen/Envoy) que bloquea IPs privadas y metadatos cloud (además de exigir IMDSv2).',
      ],
      quantitativeBreakdown:
        'Una sola línea faltante (`AND tenant_id = $2`) expone el 100% de la base de clientes; un solo `fetch(url)` sin proxy egress expone toda la cuenta AWS.',
      expertSolution:
        'Forzar `tenantId` en el contrato tipado del Repository Port / Postgres RLS y aislar webhooks salientes en un egress proxy sin acceso a red interna ni IMDS.',
      sourceId: 'owasp-api-top10',
    },
  ],
  officialDocParams: [
    {
      system: 'AWS Well-Architected (Cell-Based)',
      parameter: 'Cell Size Cap + Thin Cell Router + Wave Deployment',
      recommended: 'Router sin lógica de negocio + despliegue progresivo (Canary Cell → 10% → 50% → 100%)',
      whyItMatters:
        'Limita el radio de explosión a 1/C y evita caídas globales ante bugs de configuración o despliegues defectuosos.',
      sourceId: 'aws-cell-based',
    },
    {
      system: 'PostgreSQL Online DDL',
      parameter: 'SET lock_timeout = "2s" + CREATE INDEX CONCURRENTLY + NOT VALID',
      recommended: 'Obligatorio en todo script de migración en tablas de producción',
      whyItMatters:
        'Previene la formación de Lock Queues que congelan el tráfico completo durante despliegues.',
      sourceId: 'fowler-parallel-change',
    },
    {
      system: 'OWASP API Security Top 10 (2023)',
      parameter: 'API1 BOLA & API7 SSRF Mitigations',
      recommended: 'Ownership obligatorio en query/RLS + Egress Proxy bloqueando RFC1918/169.254.169.254',
      whyItMatters:
        'Cierra los dos vectores de explotación más críticos y frecuentes en APIs cloud modernas.',
      sourceId: 'owasp-api-top10',
    },
  ],
  tradeoffMatrix: {
    title: 'Estrategias Multi-Región: RPO, RTO y Costo',
    rows: [
      {
        option: 'Warm Standby (Active-Passive)',
        mechanism: 'Región secundaria con réplica asíncrona caliente y app mínima lista para escalar.',
        strengths: 'Baja latencia de escritura en región primaria, costo moderado, sin conflictos multi-master.',
        weaknesses: 'RPO > 0 (segundos de lag) y RTO de minutos durante promoción y DNS failover.',
        whenToUse: 'La mayoría de SaaS B2B/e-commerce que necesitan DR serio sin la complejidad de Active-Active.',
      },
      {
        option: 'Active-Active por Geografía (Celdas Regionales)',
        mechanism: 'Cada región es dueña exclusiva de sus usuarios/tenants (data locality / GDPR).',
        strengths: 'Latencia mínima local, cumplimiento GDPR natural, sin conflictos de escritura cross-region.',
        weaknesses: 'Usuarios globales que viajan o colaboran entre regiones requieren enrutamiento al home-cell.',
        whenToUse: 'Plataformas globales multi-tenant (Slack, Shopify, AWS Cells).',
      },
      {
        option: 'Active-Active Global Compartido (Spanner/CockroachDB)',
        mechanism: 'Consenso distribuido cross-region (Paxos/Raft) sobre el mismo dataset.',
        strengths: 'RPO ≈ 0 y RTO en segundos ante caída de región completa.',
        weaknesses: 'Latencia física de luz (RTT 60–150ms) en cada escritura + alto costo operativo.',
        whenToUse: 'Ledgers globales o inventario único mundial donde RPO=0 justifica la latencia.',
      },
    ],
  },
  codeExamples: [
    {
      title: 'Migración PostgreSQL Zero-Downtime (Expand-and-Contract + lock_timeout)',
      language: 'sql',
      caption: 'Aplica restricción NOT NULL e índice sobre 100M filas sin bloquear tráfico de producción.',
      code: `-- Paso 1: Proteger contra Lock Queues siempre
SET lock_timeout = '2s';
SET statement_timeout = '30s';

-- Paso 2 (EXPAND): añadir columna nullable (metadato instantáneo)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency CHAR(3);

-- Paso 3: índice concurrente (NO bloquea lecturas ni escrituras)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_tenant_created
  ON orders (tenant_id, created_at DESC);

-- Paso 4: tras completar dual-write + backfill por lotes, validar NOT NULL sin lock largo:
ALTER TABLE orders
  ADD CONSTRAINT orders_currency_not_null CHECK (currency IS NOT NULL) NOT VALID;

-- Escanea la tabla permitiendo SELECT/INSERT/UPDATE concurrentes!
ALTER TABLE orders VALIDATE CONSTRAINT orders_currency_not_null;`,
    },
  ],
  realWorldCases: [
    {
      company: 'AWS (Well-Architected / Servicios Hyper-scale)',
      title: 'Cell-Based Architecture para Contener Fallos a Gran Escala',
      context: 'Servicios cloud masivos donde un solo bug de despliegue o saturación de plano de datos no puede permitirse afectar al 100% de los clientes.',
      problem: 'Los despliegues monolíticos globales compartían radio de explosión total; un error en una regla de enrutamiento o base de datos impactaba a toda la base de usuarios.',
      architectureSolution:
        'Adoptaron celdas de tamaño acotado con despliegue en olas (wave deployment) y un Cell Router minimalista sin dependencias mutables en el data plane.',
      verifiedImpact:
        'Aísla incidentes severos a una fracción acotada (1/C) y acelera la recuperación sin escalar complejidad cuadrática.',
      sourceId: 'aws-cell-based',
    },
  ],
  agentAudit: {
    id: 'audit-migration-cells-security',
    title: 'Audita al Agente IA: Migración SQL + Endpoint de Facturas & Webhooks',
    context:
      'Un agente preparó la migración SQL de la tabla `invoices` (80 millones de filas) y dos endpoints nuevos para un SaaS B2B.',
    agentPrompt: 'Renombra la columna total a amount_cents, crea un índice y agrega endpoints de lectura de factura y prueba de webhook.',
    proposalLanguage: 'sql',
    agentProposalCode: `-- migration_042.sql (generado por agente para deploy directo)
ALTER TABLE invoices RENAME COLUMN total TO amount_cents;
ALTER TABLE invoices ADD COLUMN tax_id TEXT NOT NULL DEFAULT 'PENDING';
CREATE INDEX idx_invoices_status ON invoices(status);

-- handler.ts (resumen generado por el agente):
-- GET /api/invoices/:id (auth middleware verifica JWT):
--   const inv = await db.query('SELECT * FROM invoices WHERE id = $1', [req.params.id]);
--   return res.json(inv);
-- POST /api/webhooks/test:
--   const r = await fetch(req.body.webhookUrl, { method: 'POST', body: '{"ping":true}' });
--   return res.json({ status: r.status, preview: await r.text() });`,
    flaws: [
      {
        id: 'mig-flaw-rename-downtime',
        label: 'Breaking Change en caliente: `RENAME COLUMN total TO amount_cents` romperá inmediatamente todos los pods v1 vivos durante el rolling deploy (falta Expand-and-Contract)',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Durante el despliegue existen réplicas v1 leyendo `total` y réplicas v2 leyendo `amount_cents`. Renombrar en 1 paso genera errores SQL 500 masivos. Debe usarse Expand-and-Contract.',
      },
      {
        id: 'mig-flaw-index-lock',
        label: '`CREATE INDEX` sin `CONCURRENTLY` y sin `lock_timeout`: bloqueará todas las escrituras en los 80M de filas durante minutos (riesgo de Lock Queue total)',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'En una tabla de 80 millones de filas, `CREATE INDEX` estándar retiene un SHARE lock bloqueando todo INSERT/UPDATE/DELETE hasta terminar de construir el índice. Debe usarse `CREATE INDEX CONCURRENTLY` y `SET lock_timeout = "2s"`.',
      },
      {
        id: 'mig-flaw-bola',
        label: 'Vulnerabilidad OWASP API1 (BOLA/IDOR): `GET /api/invoices/:id` no filtra por `tenant_id` del token autenticado permitiendo robar facturas de otras empresas',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Validar el JWT solo prueba autenticación, NO autorización sobre ese recurso. Debe exigirse `WHERE id = $1 AND tenant_id = $2` (o Postgres RLS).',
      },
      {
        id: 'mig-flaw-ssrf',
        label: 'Vulnerabilidad OWASP API7 (SSRF): `fetch(req.body.webhookUrl)` devolviendo `await r.text()` permite leer metadatos AWS (`169.254.169.254`) y servicios internos',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Además de exponer la red interna, devolver `await r.text()` convierte el endpoint en un SSRF no-ciego ideal para exfiltrar credenciales cloud. Exige egress proxy + bloqueo de IPs privadas + sin reflejar body remoto.',
      },
      {
        id: 'mig-distractor-pg-default',
        label: 'PostgreSQL 11+ siempre reescribe físicamente toda la tabla en disco al hacer `ADD COLUMN ... DEFAULT` constante',
        severity: 'medium',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor sutil de nivel Principal!): Desde PostgreSQL 11, añadir una columna con DEFAULT constante (no volátil) es una operación rápida de metadato sin reescribir la tabla — el peligro real aquí es la Lock Queue sin `lock_timeout`, el `RENAME COLUMN` destructivo y `CREATE INDEX` sin `CONCURRENTLY`!',
      },
    ],
    referenceArchitecture:
      'Usar Expand-and-Contract en múltiples despliegues (`ADD COLUMN amount_cents` + dual-write + backfill + switch reads + `DROP COLUMN` posterior), `SET lock_timeout = "2s"` + `CREATE INDEX CONCURRENTLY`, scoping obligatorio de `tenant_id` (BOLA defense) y egress proxy seguro sin reflejar respuestas remotas para webhooks.',
    referenceCode: `-- 1. Migración segura: lock_timeout + Expand + CONCURRENTLY
SET lock_timeout = '2s';
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS amount_cents BIGINT;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_invoices_tenant_status ON invoices(tenant_id, status);

-- 2. Query segura contra BOLA (ownership obligatorio)
SELECT id, amount_cents, status FROM invoices WHERE id = $1 AND tenant_id = $2;`,
    staffTakeaway:
      'En cada PR con migraciones SQL o endpoints externos aplica la tríada de oro: (1) ¿Sobrevive si v1 y v2 corren a la vez? (2) ¿Tiene `lock_timeout` + `CONCURRENTLY`? (3) ¿Valida `tenant_id` (BOLA) y bloquea IPs privadas (SSRF)?',
  },
  quiz: [
    {
      id: 'q-mig-1',
      bloomLevel: 'Aplicar',
      prompt:
        'Necesitas añadir un índice y una restricción `NOT NULL` en una tabla PostgreSQL de 60 millones de filas que recibe 2.000 escrituras/segundo sin causar downtime. ¿Qué secuencia es segura?',
      options: [
        'Ejecutar `CREATE INDEX` y `ALTER TABLE ... SET NOT NULL` en una sola transacción.',
        'Usar `SET lock_timeout = "2s"`, `CREATE INDEX CONCURRENTLY`, luego `ADD CONSTRAINT ... CHECK (col IS NOT NULL) NOT VALID` y finalmente `VALIDATE CONSTRAINT`.',
        'Renombrar la tabla y copiar los 60M de filas con un script en memoria.',
        'Detener Autovacuum y ejecutar `VACUUM FULL`.',
      ],
      correctIndex: 1,
      explanation:
        '`CREATE INDEX CONCURRENTLY` no bloquea escrituras, `NOT VALID` toma un lock de milisegundos y `VALIDATE CONSTRAINT` escanea con `SHARE UPDATE EXCLUSIVE` permitiendo lecturas y escrituras en paralelo.',
      sourceId: 'fowler-parallel-change',
    },
    {
      id: 'q-mig-2',
      bloomLevel: 'Analizar',
      prompt:
        'En una Arquitectura Celular (AWS Well-Architected) con 8 celdas independientes, ¿por qué el Cell Router debe mantenerse extremadamente simple y sin lógica compleja ni base de datos compartida?',
      options: [
        'Porque los routers HTTP no soportan JSON.',
        'Porque el Cell Router es el único componente compartido en el camino crítico de TODAS las celdas: si falla por complejidad o dependencia compartida, el blast radius vuelve a ser 100%.',
        'Porque AWS prohíbe usar más de 2 rutas en un router.',
        'Para evitar que las celdas usen HTTPS.',
      ],
      correctIndex: 1,
      explanation:
        'Todo componente compartido por encima de las celdas hereda un blast radius del 100%; por eso el Cell Router debe ser delgado, estático/determinista y casi inmutable.',
      sourceId: 'aws-cell-based',
    },
    {
      id: 'q-mig-3',
      bloomLevel: 'Evaluar',
      prompt:
        'Un servicio permite a clientes registrar una URL de webhook y ofrece un botón "Probar Webhook" que hace `fetch(url)` desde el backend. ¿Qué vulnerabilidad arquitectónica crítica de OWASP API Top 10 debes mitigar?',
      options: [
        'SQL Injection en Redis.',
        'SSRF (API7: Server-Side Request Forgery): un atacante puede apuntar a `169.254.169.254` o IPs internas RFC1918 para robar credenciales cloud o escanear servicios privados.',
        'Cross-Site Scripting (XSS) en PostgreSQL.',
        'Buffer Overflow en TLS 1.3.',
      ],
      correctIndex: 1,
      explanation:
        'Cualquier petición HTTP iniciada por el backend hacia URLs controladas por el usuario exige defensa anti-SSRF (proxy egress dedicado, resolución DNS verificada contra rangos privados/link-local e IMDSv2).',
      sourceId: 'owasp-api-top10',
    },
  ],
  flashcards: [
    {
      id: 'fc-mig-1',
      moduleId: 'migration-cells',
      front: '¿Por qué un `ALTER TABLE` de 1ms puede tumbar un PostgreSQL en producción y qué parámetro lo evita?',
      back: 'Si espera detrás de una query lenta para obtener `ACCESS EXCLUSIVE`, encola detrás suyo a TODOS los SELECT/INSERT nuevos (Lock Queue) agotando el pool en segundos. `SET lock_timeout = "2s"` aborta de inmediato en vez de congelar el sitio.',
      whyItMatters: 'Ha causado algunos de los incidentes de despliegue más famosos de la industria.',
      tags: ['postgresql', 'migraciones', 'zero-downtime'],
    },
    {
      id: 'fc-mig-2',
      moduleId: 'migration-cells',
      front: '¿Cuáles son las 3 fases de Expand-and-Contract (Parallel Change)?',
      back: '1) Expand: añadir columna/contrato retro-compatible; 2) Migrate: dual-write + backfill por lotes + migrar lecturas; 3) Contract: retirar dual-write y borrar esquema antiguo en un despliegue posterior.',
      whyItMatters: 'Permite rolling deploys con v1 y v2 conviviendo sin errores.',
      tags: ['migraciones', 'fowler', 'evolucion'],
    },
    {
      id: 'fc-mig-3',
      moduleId: 'migration-cells',
      front: '¿Qué es BOLA (OWASP API1) y cómo se previene estructuralmente en DDD/Hexagonal?',
      back: 'Broken Object Level Authorization: acceder a recursos ajenos cambiando el ID en la URL. Se previene exigiendo `tenantId`/`ownerId` en el contrato tipado de los Repository Ports y/o PostgreSQL Row-Level Security (RLS).',
      whyItMatters: 'Es la brecha #1 en APIs modernas y endpoints generados por agentes IA.',
      tags: ['seguridad', 'owasp', 'auditoria-ia'],
    },
  ],
  sourceIds: ['aws-cell-based', 'fowler-strangler-fig', 'fowler-parallel-change', 'owasp-api-top10'],
};
