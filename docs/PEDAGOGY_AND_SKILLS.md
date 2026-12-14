# Investigación Pedagógica, Ciencia Cognitiva y Skills para Cursos 3D

Este documento resume la investigación aplicada para diseñar este curso personal de **Diseño de Sistemas y Arquitectura de Software**, combinando ciencia del aprendizaje verificable, diseño visual 3D de baja carga cognitiva y las mejores *Agent Skills* open-source disponibles para crear cursos y visualizaciones WebGL/Three.js.

---

## 1. Técnicas de Aprendizaje Aplicadas (Evidencia Científica)

### A. Teoría de la Carga Cognitiva (John Sweller) y Aprendizaje Multimedia (Richard Mayer)
En temas de alta complejidad intrínseca como sistemas distribuidos o Domain-Driven Design, el fracaso didáctico suele provenir de saturar la memoria de trabajo con **carga cognitiva extrínseca**. Por ello cada módulo aplica:

1. **Pre-training Principle**: Antes de manipular la simulación 3D o leer código complejo, la fase *1. Fundamentos* presenta el modelo mental, vocabulario clave y fórmulas esenciales.
2. **Segmenting Principle**: Ningún módulo es un muro infinito de texto. Cada unidad se segmenta en 5 etapas cognitivas controladas por el estudiante: *Fundamentos → Lab 3D → Profundización & Casos Reales → Audita al Agente IA → Prueba & Repaso SM-2*.
3. **Coherence Principle**: Se eliminan adornos distractores ("seductive details") en la escena 3D y la UI. Todo objeto en pantalla (color, altura, flujo de partículas, pulso) codifica una variable real del sistema.
4. **Signaling & Spatial Contiguity**: La telemetría, los controles y los retos interactivos conviven directamente junto al canvas 3D, con una paleta semántica unificada en los 8 laboratorios:
   - **Esmeralda (`#10b981`)**: Éxito / HTTP 200 / Quorum válido / Dominio limpio.
   - **Cian (`#06b6d4`)**: Flujo de datos / Tokens / Replicación / Eventos.
   - **Ámbar (`#f59e0b`)**: Saturación / Cola / Candidate / Retraso eventual.
   - **Rojo/Coral (`#ef4444`)**: Rechazo 429 / Partición / Dual-write fallido / Anti-patrón.
   - **Violeta (`#8b5cf6`)**: Capa de control / Consenso / Anti-Corruption Layer / Proyecciones.

### B. Explorable Explanations (Bret Victor & Bartosz Ciechanowski)
Las representaciones enlazadas (*linked representations*) permiten manipular variables del sistema (tasa de llegada $\lambda$, coherencia $\kappa$ en USL, quorums $W/R$, fallos de red) y ver simultáneamente el efecto espacial en 3D y las métricas matemáticas en tiempo real.

### C. Predict → Observe → Explain (POE)
El aprendizaje pasivo con animaciones 3D genera *ilusión de competencia*. Cada laboratorio incluye experimentos **POE**: primero predices qué ocurrirá bajo un escenario adverso (p. ej. un pico en frontera de Fixed Window o partición de 2 nodos en Raft), luego ejecutas el escenario en el simulador 3D para contrastar tu modelo mental con la realidad física/matemática, y finalmente consolidas la explicación.

### D. Active Recall, Desirable Difficulties & Spaced Repetition (SM-2)
- **Pruebas de transferencia (Bloom: Aplicar / Analizar / Evaluar)**: Preguntas situacionales y de cálculo en lugar de memorización trivial.
- **Auditoría de Agentes IA ("Audita al Agente IA")**: Práctica deliberada para el objetivo laboral clave — detectar defectos arquitectónicos recurrentes que producen los agentes de código (race conditions TOCTOU, dual-write sin Outbox, retry storms sin jitter, DDD anémico, sobre-ingeniería de microservicios).
- **Motor SM-2 integrado (`src/lib/sm2.ts`)**: Algoritmo de repetición espaciada (Piotr Wozniak) persistido localmente para vencer la curva del olvido con intervalos crecientes y factor de facilidad adaptable.

---

## 2. Mejores Agent Skills Open-Source Investigadas para Cursos y Visuales 3D

Durante la investigación se identificaron los ecosistemas de *Agent Skills* (`SKILL.md`) más sólidos para expandir cursos técnicos y escenas Three.js/R3F de alto rendimiento:

### Skills para Visualizaciones 3D (Three.js & React Three Fiber)
1. **`emalorenzo/three-agent-skills`** (`r3f-best-practices` y `three-best-practices`):
   - Más de 70 reglas para React Three Fiber + Drei y 120 reglas para Three.js.
   - Reglas críticas aplicadas directamente en este repositorio:
     - **Jamás llamar `setState` dentro de `useFrame`**: toda animación 60fps muta `useRef` directamente en GPU/Three.js.
     - **Independencia de framerate**: uso estricto de `delta` acotado (`Math.min(delta, 0.05)`).
     - **Telemetría desacoplada**: actualización de paneles React mediante `setInterval` o muestreo controlado (~4–5 Hz), sin re-renderizar el árbol React por frame.
     - **Instanciación y limpieza de memoria**: pools de meshes / geometrías compartidas y `ErrorBoundary` WebGL.
   - Instalación referencial: `npx skills add emalorenzo/three-agent-skills --skill r3f-best-practices`
2. **`full-stack-skills/threejs-skills`** / **`CloudAI-X/threejs-skills`**:
   - Suite modular de 18 skills modernas para APIs actuales de Three.js (geometrías, iluminación, raycasting interactivo, timelines de animación y materiales modernos).
   - Instalación referencial: `npx skills add full-stack-skills/threejs-skills`

### Skills para Diseño Instruccional y Creación de Cursos
3. **`GarethManning/education-agent-skills`**:
   - Biblioteca con más de 165 skills pedagógicas basadas en evidencia (Backward Design / UbD, Taxonomía de Bloom, alineación de evaluaciones y planificación curricular).
4. **`full-stack-skills/teaching-skills`**:
   - Skills modulares (`course-designer`, evaluación y generación de recursos didácticos).
5. **`narosemena/master-instructional-design`**:
   - Marcos ADDIE/SAM, principios de aprendizaje adulto (andragogía) y los Nueve Eventos de Instrucción de Gagné.
6. **`minicoursegenerator/skills-for-course-creators`**:
   - Flujos prácticos de autoría interactiva y evaluación orientada a escenarios reales.

---

## 3. Cómo Extender Este Curso en el Futuro

Cada módulo es declarativo en `src/data/modules/` siguiendo el contrato estricto `CourseModule` en `src/types/course.ts`, vinculado a su escena 3D en `src/components/labs/` y sus fuentes verificadas en `src/data/sources.ts`. Para añadir un Módulo 9 (p. ej., *Seguridad & Zero-Trust* o *ML Systems Design*), basta con añadir las fuentes verificadas, el archivo de módulo y el componente 3D siguiendo las reglas de `r3f-best-practices`.
