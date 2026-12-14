import { CourseModule } from '../../types/course';

export const module7DddHexagonal: CourseModule = {
  id: 'ddd-hexagonal',
  number: 7,
  slug: 'ddd-hexagonal',
  title: 'Domain-Driven Design (DDD) & Arquitectura Hexagonal',
  subtitle: 'Diseño estratégico (Bounded Contexts, Context Mapping, ACL), diseño táctico (Aggregates, Value Objects) y aislamiento real con Ports & Adapters.',
  pillar: 'ddd',
  level: 'Arquitectura & DDD',
  estimatedMinutes: 65,
  labId: 'ddd-hexagonal',
  accentHex: '#14b8a6',
  bloomObjectives: [
    'Clasificar subdominios en Core, Supporting y Generic para asignar inversión técnica y evitar sobre-ingeniería donde no existe ventaja competitiva.',
    'Delimitar Bounded Contexts y diseñar relaciones explícitas de Context Mapping (especialmente Anti-Corruption Layer) para impedir que un modelo legacy contamine el dominio.',
    'Aplicar las reglas de diseño táctico de Agregados (Eric Evans / Vaughn Vernon) distinguiendo Entities, Value Objects, Aggregate Roots e invariantes transaccionales.',
    'Desenmascarar "DDD Theater" generado por agentes IA: modelos anémicos, agregados gigantes, acoplamiento al ORM dentro del dominio y fugas entre Bounded Contexts.',
  ],
  hookQuestion:
    'Un agente crea carpetas `/domain/entities`, `/application`, `/infrastructure` y `/repositories` en tu proyecto... pero sus entidades son solo structs con getters/setters y decoradores de ORM mientras toda la lógica vive en un `OrderService` de 900 líneas. ¿Eso es DDD o teatro de carpetas?',
  mentalModel: [
    'Domain-Driven Design (Eric Evans, 2003) NO es un estándar de carpetas: es una disciplina para combatir la complejidad del negocio cuando el software crece. El 80% de su valor reside en el Diseño Estratégico — descubrir fronteras limpias (Bounded Contexts) donde un mismo término tiene un significado preciso e inequívoco.',
    'Dentro de un Bounded Context, un Aggregate Root es el guardián atómico de las invariantes del negocio (reglas que SIEMPRE deben ser verdad tras cada operación, ej. "una factura confirmada no puede superar su límite de crédito ni tener total negativo"). Si permites mutar sus propiedades desde fuera sin validación, destruyes el dominio.',
    'La Arquitectura Hexagonal (Ports & Adapters — Alistair Cockburn, 2005) complementa a DDD invirtiendo la dirección de dependencias: el Core Domain NO importa Prisma, TypeORM, Express ni Kafka. Define Puertos (interfaces) y los Adaptadores externos traducen HTTP/SQL/Legacy hacia el lenguaje del dominio.',
  ],
  vocabulary: [
    {
      term: 'Bounded Context',
      definition:
        'Frontera explícita (lingüística, de código y de datos) dentro de la cual un modelo de dominio particular aplica con coherencia absoluta.',
      pitfall:
        'Forzar una sola tabla/clase `Product` o `Customer` gigante compartida por Ventas, Inventario, Facturación y Envíos crea una "Big Ball of Mud" imposible de cambiar sin romper otros equipos.',
    },
    {
      term: 'Anti-Corruption Layer (ACL)',
      definition:
        'Capa traductora explícita en la frontera de tu Bounded Context que convierte modelos externos ruidosos o legacy (ERP, SAP, API de terceros) a tu Lenguaje Ubicuo limpio.',
      pitfall:
        'Sin ACL, los nombres crípticos, códigos nulos y bugs de un sistema externo se filtran por todo tu código de negocio haciendo imposible reemplazarlo después.',
    },
    {
      term: 'Aggregate & Aggregate Root',
      definition:
        'Clúster de objetos de dominio tratados como una unidad única de consistencia transaccional. Solo se accede y modifica a través de su Aggregate Root.',
      pitfall:
        'Crear Agregados gigantes (ej. `Customer` conteniendo arrays de todos sus `Orders`, `Invoices` y `Payments`) genera contención de locks, carga masiva en memoria y acoplamiento severo.',
    },
    {
      term: 'Anemic Domain Model (Anti-patrón)',
      definition:
        'Entidades vacías con solo datos/propiedades públicas mientras toda la lógica de validación y negocio vive dispersa en clases `*Service` procedurales.',
      pitfall:
        'Es el fallo #1 de los agentes IA cuando piden "Clean Architecture / DDD": replican el esqueleto de directorios pero dejan todas las invariantes desprotegidas.',
    },
  ],
  formulas: [
    {
      id: 'vernon-aggregate-rules',
      name: 'Las 4 Reglas de Diseño Efectivo de Agregados (Vaughn Vernon / Evans)',
      latex: '1\\;\\text{Transacción ACID} = 1\\;\\text{Aggregate} \\quad\\land\\quad \\text{Cross-Aggregate} \\Rightarrow \\text{Ref por ID} + \\text{Domain Events}',
      meaning:
        'Cada transacción local modifica un único Aggregate para mantener los límites de consistencia pequeños y sin contención; la coordinación entre múltiples Aggregates ocurre de forma eventual mediante eventos de dominio.',
      variables: [
        { symbol: '1\\;\\text{Aggregate}', description: 'Frontera estricta de invariantes reales que deben ser consistentes de inmediato.' },
        { symbol: '\\text{Ref por ID}', description: 'Un Aggregate referencia a otro únicamente por su identificador tipado (ej. CustomerId), nunca cargando el grafo completo de objetos.' },
        { symbol: '\\text{Domain Events}', description: 'Hechos en pasado (OrderPlaced) que notifican a otros Aggregates o Bounded Contexts (apoyados en Transactional Outbox).' },
      ],
      insight:
        'Observa cómo se conecta con los Módulos 4 y 6: el Aggregate Root de DDD coincide exactamente con la unidad atómica de Pat Helland ("Life Beyond Distributed Transactions") y el límite de partición/Outbox.',
    },
    {
      id: 'dependency-rule-hex',
      name: 'Regla de Dependencia Hexagonal (Ports & Adapters)',
      latex: '\\text{Adapters (HTTP / SQL / Kafka)} \\longrightarrow \\text{Ports (Interfaces)} \\longleftarrow \\text{Application} \\longrightarrow \\text{Core Domain}',
      meaning:
        'Las flechas de importación en código fuente SIEMPRE apuntan hacia el núcleo de dominio. El dominio tiene cero dependencias de frameworks o bases de datos.',
      variables: [
        { symbol: '\\text{Driving Adapters}', description: 'Adaptadores primarios que invocan casos de uso (REST, GraphQL, CLI, Workers).' },
        { symbol: '\\text{Driven Adapters}', description: 'Adaptadores secundarios que implementan puertos de salida (Repositorios Postgres, Pasarelas HTTP, ACLs).' },
      ],
      insight:
        'Prueba ácida inmediata: si puedes borrar Express y PostgreSQL y ejecutar el 100% de tus tests de reglas de negocio en <50ms en memoria pura, tu arquitectura hexagonal es real.',
    },
  ],
  poeChallenges: [
    {
      id: 'poe-ddd-1',
      title: 'Onda de choque ante cambio externo: Hexagonal + ACL vs Big Ball of Mud',
      setup:
        'En el laboratorio 3D de DDD & Hexagonal, activa primero el modo "Big Ball of Mud (Acoplamiento Total)" y pulsa "Simular Cambio Rompedor en ERP Legacy / ORM".',
      predictQuestion:
        'Cuando el esquema de un sistema Legacy o un ORM cambia drásticamente, ¿qué partes del sistema se ven obligadas a reescribirse en cada arquitectura?',
      options: [
        'En ambos casos hay que reescribir el núcleo de dominio por completo.',
        'En Big Ball of Mud la onda de choque roja infecta los 3 dominios (Pedidos, Facturación, Logística) directamente; en Hexagonal + ACL el impacto es absorbido y traducido exclusivamente en la frontera del Adaptador/ACL sin tocar el núcleo.',
        'La Arquitectura Hexagonal impide comunicarse con sistemas Legacy.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Ejecuta "Simular Cambio en Legacy/ORM" en modo Big Ball of Mud viendo las líneas de acoplamiento directo iluminarse en rojo hacia todos los núcleos; luego cambia a "Hexagonal + Bounded Contexts + ACL" y dispara el mismo cambio.',
      explanation:
        'Una Anti-Corruption Layer (ACL) + Ports & Adapters aísla la tasa de cambio externa de tus invariantes de negocio: el costo del cambio queda confinado a un único adaptador testeable.',
    },
    {
      id: 'poe-ddd-2',
      title: '¿Cuándo dividir en 2 Bounded Contexts frente a compartir 1 modelo?',
      setup:
        'Observa en la vista 3D los 3 contextos: Catálogo, Facturación y Logística, y haz clic/inspecciona cómo cada uno modela el concepto "Producto".',
      predictQuestion:
        'En Catálogo, "Producto" tiene fotos, SEO y reseñas; en Logística tiene peso, dimensiones y código de almacén; en Facturación tiene código fiscal y tasa de IVA. ¿Cuál es el enfoque DDD correcto?',
      options: [
        'Crear una sola mega-entidad `Product` con 85 columnas y un Shared Kernel para que todos los servicios lean y escriban la misma tabla.',
        'Modelar un concepto `Product` pequeño y específico dentro de cada Bounded Context (CatalogItem, ShippableParcel, TaxableLineItem) vinculado por SKU/ID y sincronizado vía eventos o contratos explícitos.',
        'Eliminar el concepto Producto y usar solo mapas JSON genéricos sin tipos.',
      ],
      correctIndex: 1,
      observeInstruction:
        'Inspecciona las 3 islas hexagonales en el laboratorio 3D y observa los flujos de eventos publicados (Published Language) viajando entre contextos en lugar de accesos cruzados a bases de datos ajenas.',
      explanation:
        'Como explica Martin Fowler en BoundedContext, duplicar los pocos atributos necesarios en modelos independientes rompe el acoplamiento letal entre equipos y permite que Catálogo, Facturación y Logística evolucionen a ritmos distintos.',
    },
  ],
  deepDiveSections: [
    {
      title: '1. Diseño Estratégico primero: no apliques DDD táctico a todo',
      paragraphs: [
        'Uno de los errores más costosos de la industria (y muy común en agentes IA entusiastas) es aplicar Aggregates, CQRS, Value Objects y Arquitectura Hexagonal completa a un subdominio Generic (como un CRUD simple de autenticación o envío de emails). Eric Evans y Vaughn Vernon son tajantes: distingue tus subdominios:',
      ],
      bulletPoints: [
        'Core Domain (tu ventaja competitiva, ej. motor de pricing dinámico, motor de riesgo crediticio, algoritmo de matching): aquí inviertes tus mejores ingenieros, Lenguaje Ubicuo profundo, Aggregates ricos y tests exhaustivos.',
        'Supporting Subdomain (necesario para el negocio pero no diferenciador, ej. gestión interna de catálogos): arquitectura limpia y modular, sin complejidad innecesaria.',
        'Generic Subdomain (problemas resueltos universalmente: autenticación, pagos, facturación básica, email): ¡COMPRA o usa SaaS/librerías probadas y protégelo detrás de una Anti-Corruption Layer!',
      ],
    },
    {
      title: '2. Value Objects vs Entities: eliminando "Primitive Obsession"',
      paragraphs: [
        'Cuando usas `number` para dinero (`price: number`) o `string` para email, divisa o estado de pedido, dispersas las validaciones (`if (price < 0)`, `if (currency !== other.currency)`) por docenas de controladores y servicios — tarde o temprano un endpoint olvida validar y suma dólares con euros.',
        'Un Value Object (`Money`, `EmailAddress`, `Sku`, `DateRange`) es inmutable, se compara por sus valores (no por ID) y valida sus invariantes en el constructor (haciendo estados inválidos irrepresentables por el compilador). Una Entity (`Order`, `Subscription`) tiene identidad continua a lo largo del tiempo aunque cambien sus atributos, y expone métodos con intención de negocio (`order.confirmPayment(...)`, `order.cancel(reason)`) en lugar de setters ciegos (`order.setStatus("CANCELLED")`).',
      ],
    },
  ],
  tradeoffMatrix: {
    title: 'Patrones de Context Mapping entre Bounded Contexts (Eric Evans)',
    rows: [
      {
        option: 'Anti-Corruption Layer (ACL)',
        mechanism: 'Traductor defensivo en el lado downstream que protege el dominio limpio.',
        strengths: 'Aislamiento máximo frente a sistemas legacy o externos caóticos.',
        weaknesses: 'Código adicional de mapeo y mantenimiento en la frontera.',
        whenToUse: 'Al integrarte con un ERP legacy, APIs de terceros o un monolito heredado.',
      },
      {
        option: 'Open Host Service + Published Language',
        mechanism: 'El upstream expone una API/esquema público estable y versionado (OpenAPI/AsyncAPI).',
        strengths: 'Escala limpiamente cuando muchos equipos consumen el mismo contexto.',
        weaknesses: 'Exige disciplina estricta de versionado retrocompatible.',
        whenToUse: 'Servicios internos de plataforma consumidos por 3+ contextos.',
      },
      {
        option: 'Customer-Supplier',
        mechanism: 'El equipo upstream planifica entregas considerando necesidades del downstream.',
        strengths: 'Buena alineación dentro de una misma empresa con buena comunicación.',
        weaknesses: 'Requiere coordinación organizacional continua entre sprints.',
        whenToUse: 'Dos equipos hermanos con dependencia evolutiva cercana.',
      },
      {
        option: 'Shared Kernel',
        mechanism: 'Subconjunto pequeño de código/esquema compartido y mantenido conjuntamente.',
        strengths: 'Evita duplicación de conceptos matemáticos o financieros idénticos.',
        weaknesses: 'Alto acoplamiento de despliegues; cualquier cambio requiere consenso de ambos equipos.',
        whenToUse: 'Solo para núcleos minúsculos y muy estables (ej. librería de `Money` o `TenantId`), nunca para tablas de negocio enteras.',
      },
    ],
  },
  codeExamples: [
    {
      title: 'Modelo Rico (Value Object + Aggregate Root) sin dependencias de ORM/HTTP',
      language: 'typescript',
      caption: 'Las invariantes se protegen dentro del propio dominio; es imposible construir dinero negativo o cancelar un pedido ya enviado.',
      code: `// Value Object inmutable: imposibilita sumar monedas distintas o montos negativos
export class Money {
  private constructor(
    public readonly cents: number,
    public readonly currency: 'USD' | 'EUR' | 'ARS'
  ) {}

  static of(cents: number, currency: 'USD' | 'EUR' | 'ARS'): Money {
    if (!Number.isInteger(cents) || cents < 0) {
      throw new Error('Money cents must be a non-negative integer');
    }
    return new Money(cents, currency);
  }

  add(other: Money): Money {
    if (this.currency !== other.currency) {
      throw new Error(\`Currency mismatch: \${this.currency} vs \${other.currency}\`);
    }
    return Money.of(this.cents + other.cents, this.currency);
  }
}

// Aggregate Root protegiendo sus invariantes y emitiendo Domain Events
export class Order {
  private domainEvents: DomainEvent[] = [];

  private constructor(
    public readonly id: string,
    public readonly customerId: string, // Referencia por ID a otro Aggregate!
    private status: 'DRAFT' | 'PAID' | 'SHIPPED' | 'CANCELLED',
    private total: Money
  ) {}

  cancel(reason: string): void {
    if (this.status === 'SHIPPED') {
      throw new DomainRuleError('Cannot cancel an order that has already shipped');
    }
    if (this.status === 'CANCELLED') return; // Idempotente
    this.status = 'CANCELLED';
    this.domainEvents.push({ type: 'OrderCancelled', orderId: this.id, reason });
  }

  pullEvents(): DomainEvent[] {
    const events = [...this.domainEvents];
    this.domainEvents = [];
    return events;
  }
}`,
    },
  ],
  realWorldCases: [
    {
      company: 'Principios de Eric Evans & Alistair Cockburn',
      title: 'Separación de Bounded Contexts en E-Commerce y Banca Real',
      context: 'Sistemas empresariales que crecieron años sobre una sola base de datos monolítica compartida donde cada cambio de columna rompía 4 departamentos.',
      problem: 'Un único modelo `Order` / `Customer` acumuló más de 100 campos contradictorios, lógica condicional anidada por país/canal y tests que tardaban horas porque requerían levantar toda la base de datos y servicios externos.',
      architectureSolution:
        'Aplicaron Event Storming para delimitar Bounded Contexts por lenguaje real de negocio, aislaron el Core Domain detrás de Ports & Adapters y colocaron Anti-Corruption Layers frente a los sistemas legacy.',
      verifiedImpact:
        'Suites de tests de dominio en memoria corriendo en milisegundos, menor acoplamiento entre equipos y despliegues independientes sin regresiones cruzadas.',
      sourceId: 'evans-ddd',
    },
  ],
  agentAudit: {
    id: 'audit-ddd-hexagonal',
    title: 'Audita al Agente IA: "Arquitectura DDD + Hexagonal" en un Módulo de Facturación',
    context:
      'Le pediste a un agente implementar el Bounded Context de Facturación (`Billing`) aplicando DDD y Arquitectura Hexagonal.',
    agentPrompt: 'Crea la entidad Invoice y el caso de uso IssueInvoice usando DDD y Hexagonal Architecture.',
    proposalLanguage: 'typescript',
    agentProposalCode: `// src/domain/entities/Invoice.ts
import { Entity, Column, ManyToOne } from 'typeorm';
import { OrderTable } from '../../orders/infrastructure/OrderTable'; // Tabla interna de otro contexto!
import { StripeClient } from 'stripe';

@Entity('invoices')
export class Invoice {
  @Column() id!: string;
  @Column() status!: string; // 'draft' | 'issued' | 'paid'
  @Column() amount!: number; // float en dólares (ej. 19.99)
  @ManyToOne(() => OrderTable) order!: OrderTable; // Grafo acoplado a otro contexto
  public stripe = new StripeClient(process.env.STRIPE_KEY!);
}

// src/application/IssueInvoiceService.ts
export class IssueInvoiceService {
  async execute(invoice: Invoice, req: Express.Request) {
    invoice.status = 'issued'; // Mutación directa sin validar invariantes!
    await invoice.stripe.invoices.create({ amount: invoice.amount * 100 });
    await invoiceRepo.save(invoice);
  }
}`,
    flaws: [
      {
        id: 'ddd-flaw-orm-sdk-in-domain',
        label: 'Violación grave de Arquitectura Hexagonal: la entidad de dominio importa TypeORM, Stripe SDK y depende de Express.Request en la capa de aplicación',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'El dominio está totalmente acoplado a infraestructura (TypeORM, Stripe, Express). Es imposible testear reglas de facturación sin levantar mocks de SDKs externos y ORM.',
      },
      {
        id: 'ddd-flaw-cross-context-join',
        label: 'Fuga entre Bounded Contexts: `Billing` importa directamente `OrderTable` de la infraestructura del contexto `Orders` en lugar de referenciar `orderId` o usar un contrato/ACL',
        severity: 'critical',
        isRealFlaw: true,
        explanation:
          'Acoplar directamente las tablas internas de `Orders` destruye la autonomía del Bounded Context: cualquier refactor en `Orders` rompe `Billing`. Debe referenciarse solo `orderId` (y los datos fiscales capturados al emitir).',
      },
      {
        id: 'ddd-flaw-anemic-float',
        label: 'Modelo Anémico + Primitive Obsession: `invoice.status = "issued"` muta estado sin invariantes y `amount: number` en float introduce errores de redondeo IEEE-754',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Sin método `invoice.issue()` no se impide emitir una factura vacía, negativa o ya cancelada; usar floats para dinero causa errores como `0.1 + 0.2 = 0.30000000000000004`. Debe usarse Value Object `Money` en centavos enteros + divisa.',
      },
      {
        id: 'ddd-flaw-external-before-save',
        label: 'Llamada a Stripe antes de persistir sin Puerto (PaymentGatewayPort) ni idempotencia/Outbox: si invoiceRepo.save() falla, se creó una factura real en Stripe que no existe en tu DB',
        severity: 'high',
        isRealFlaw: true,
        explanation:
          'Mezcla el Dual-Write con infraestructura concreta dentro del caso de uso. La integración con Stripe debe salir vía Puerto + Adaptador con Idempotency-Key y coordinación segura.',
      },
      {
        id: 'ddd-distractor-ts',
        label: 'TypeScript no permite implementar DDD porque carece de herencia múltiple de clases',
        severity: 'medium',
        isRealFlaw: false,
        explanation:
          'FALSO (Distractor): DDD se basa en composición, encapsulación e interfaces (puertos), no en herencia múltiple; TypeScript es excelente para modelar Value Objects, tipos discriminados y Aggregates.',
      },
    ],
    referenceArchitecture:
      'Separar `Invoice` puro en dominio (con `Money` en centavos, `orderId: OrderId`, y método `invoice.issue()` que valida invariantes y emite `InvoiceIssued`), definir puertos `InvoiceRepository` y `ExternalBillingPort` sin tipos de Express/TypeORM/Stripe, e implementar los adaptadores TypeORM + Stripe ACL en `infrastructure/`.',
    referenceCode: `// Dominio puro (0 imports de frameworks)
export class Invoice {
  issue(issuedAt: Date): void {
    if (this.status !== 'DRAFT') throw new DomainError('Only DRAFT invoices can be issued');
    if (this.total.cents <= 0) throw new DomainError('Invoice total must be > 0');
    this.status = 'ISSUED';
    this.issuedAt = issuedAt;
    this.recordEvent(new InvoiceIssued(this.id, this.orderId, this.total));
  }
}

// Puerto de salida (en domain/ports)
export interface InvoiceRepository {
  findById(id: InvoiceId): Promise<Invoice | null>;
  saveWithOutbox(invoice: Invoice): Promise<void>;
}`,
    staffTakeaway:
      'Cuando un agente te entregue código "Hexagonal / DDD", revisa inmediatamente los `import` arriba de cada archivo en `domain/`: si ves un ORM, `axios`, `stripe`, `express` o una tabla de otro módulo, rechaza el PR.',
  },
  quiz: [
    {
      id: 'q-ddd-1',
      bloomLevel: 'Evaluar',
      prompt:
        'Tu empresa construye un sistema logístico propio (Core Domain) que debe integrarse con un ERP contable legacy de 1998 cuyos endpoints usan códigos crípticos (`TR_09_X`) y esquemas inconsistentes. ¿Qué patrón de Context Mapping aplica?',
      options: [
        'Shared Kernel para que ambos sistemas usen las mismas clases.',
        'Conformist para copiar exactamente los nombres `TR_09_X` en tu nuevo dominio.',
        'Anti-Corruption Layer (ACL) en la frontera de tu contexto para traducir los modelos del ERP legacy a tu Lenguaje Ubicuo limpio.',
        'Fusionar ambas bases de datos en una sola tabla.',
      ],
      correctIndex: 2,
      explanation:
        'La Anti-Corruption Layer (Eric Evans) protege la integridad conceptual de tu Core Domain aislando toda la traducción y peculiaridades del sistema legacy en un adaptador dedicado.',
      sourceId: 'evans-ddd',
    },
    {
      id: 'q-ddd-2',
      bloomLevel: 'Analizar',
      prompt:
        'Según las reglas de Aggregates de Eric Evans y Vaughn Vernon, ¿por qué un `Order` Aggregate NO debería contener un objeto en memoria completo del `Customer` Aggregate (y modificar ambos en una sola transacción)?',
      options: [
        'Porque las bases de datos SQL no soportan claves foráneas.',
        'Porque crea Aggregates sobredimensionados que causan contención de bloqueos transaccionales, sobre-carga de memoria y violan el límite de consistencia (1 transacción = 1 Aggregate; referencias externas por ID).',
        'Porque los Value Objects no pueden tener IDs.',
        'Porque Hexagonal Architecture prohíbe tener más de un Aggregate por aplicación.',
      ],
      correctIndex: 1,
      explanation:
        'Mantener los Aggregates pequeños y referenciar otros Aggregates solo por ID reduce conflictos de concurrencia optimista/pesimista y prepara el dominio para escalar (incluso a microservicios futuros sin reescribir lógica).',
      sourceId: 'evans-ddd',
    },
    {
      id: 'q-ddd-3',
      bloomLevel: 'Comprender',
      prompt:
        'En Arquitectura Hexagonal (Alistair Cockburn), ¿cuál es la diferencia entre un Driving Adapter y un Driven Adapter?',
      options: [
        'Driving Adapter (primario) inicia la interacción hacia la aplicación (HTTP controller, CLI, consumer); Driven Adapter (secundario) implementa un puerto que la aplicación invoca hacia afuera (PostgreSQL repo, email, payment gateway).',
        'Driving Adapter siempre usa SQL y Driven Adapter siempre usa NoSQL.',
        'Son sinónimos de microservicio y monolito.',
        'Driven Adapter ejecuta las reglas de negocio en el navegador.',
      ],
      correctIndex: 0,
      explanation:
        'Alistair Cockburn distingue el lado izquierdo/primario (actores que conducen la app) del lado derecho/secundario (recursos conducidos por la app), ambos desacoplados del núcleo mediante Puertos.',
      sourceId: 'cockburn-hexagonal',
    },
  ],
  flashcards: [
    {
      id: 'fc-ddd-1',
      moduleId: 'ddd-hexagonal',
      front: '¿Cuál es la diferencia fundamental entre Entity y Value Object en DDD?',
      back: 'Entity tiene identidad continua a lo largo del tiempo (igualdad por ID) y ciclo de vida mutable controlado. Value Object no tiene ID, es inmutable, se compara por sus valores estructurales y valida sus invariantes al construirse (ej. Money, Email).',
      whyItMatters: 'Los Value Objects eliminan Primitive Obsession y concentran validaciones repetidas en un solo lugar seguro.',
      tags: ['ddd', 'tactico', 'value-object'],
    },
    {
      id: 'fc-ddd-2',
      moduleId: 'ddd-hexagonal',
      front: '¿Qué es el anti-patrón Anemic Domain Model y por qué los agentes IA caen tanto en él?',
      back: 'Ocurre cuando las entidades son solo contenedores pasivos de datos con propiedades públicas y toda la lógica vive en servicios procedurales, rompiendo encapsulación e invariantes. Los agentes suelen generarlo al imitar esqueletos CRUD/ORM genéricos.',
      whyItMatters: 'Detectarlo te da criterio inmediato para elevar la calidad del código generado por IA.',
      tags: ['ddd', 'anti-patron', 'auditoria-ia'],
    },
    {
      id: 'fc-ddd-3',
      moduleId: 'ddd-hexagonal',
      front: '¿Cómo decides si invertir esfuerzo de DDD completo en un módulo?',
      back: 'Clasificando el subdominio: Core Domain → inversión máxima y modelado profundo; Supporting → diseño limpio moderado; Generic → comprar/SaaS/librería + Anti-Corruption Layer.',
      whyItMatters: 'Evita desperdiciar meses sobre-ingenierizando módulos commodity.',
      tags: ['ddd', 'estrategico'],
    },
  ],
  sourceIds: ['evans-ddd', 'cockburn-hexagonal', 'fowler-bounded-context'],
};
