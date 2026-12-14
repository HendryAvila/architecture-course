---
name: system-design-3d-course-author
description: Crea módulos profundos de Diseño de Sistemas y Arquitectura de Software con simulaciones 3D en React Three Fiber (R3F), aplicando Cognitive Load Theory (Sweller), Multimedia Learning (Mayer), Predict-Observe-Explain, fuentes primarias verificables y reglas r3f-best-practices.
---

# System Design 3D Course Author Skill

Usa esta skill cuando añadas nuevos módulos, laboratorios 3D o auditorías de agentes IA a este curso personal.

## 1. Principios Pedagógicos Obligatorios (Backward Design + CLT/CTML)
1. **Define primero el criterio de maestría** (Taxonomía de Bloom: Analizar / Evaluar) antes de redactar teoría.
2. **Pre-training + Segmenting**: Divide cada módulo en 5 fases:
   - `foundations`: Modelo mental, vocabulario clave (con errores comunes) y fórmulas matemáticas (KaTeX).
   - `lab3d`: Simulación interactiva 3D + retos **Predice → Observa → Explica (POE)**.
   - `deepdive`: Análisis técnico profundo, matriz de trade-offs, código real de producción y casos reales verificables.
   - `audit`: Escenario realista **"Audita al Agente IA"** con fallos sutiles + distractores verosímiles (no todos los ítems son fallos reales).
   - `quiz`: Evaluación de transferencia (cálculo / diagnóstico) + tarjetas para repetición espaciada **SM-2**.
3. **Fuentes 100% verificables**: Cada afirmación técnica de producción debe enlazarse a un `sourceId` real registrado en `src/data/sources.ts` (papers, RFCs, libros o engineering blogs reales). Jamás inventes URLs ni métricas.

## 2. Reglas de Visualización 3D (`r3f-best-practices` + Mayer Coherence)
1. **Nunca llamar `setState` dentro de `useFrame`**: muta únicamente `useRef` (posiciones, escalas, colores de materiales o `InstancedMesh` matrices) a 60fps.
2. **Delta acotado**: usa `const dt = Math.min(delta, 0.05)` para evitar saltos cuando la pestaña vuelve de segundo plano.
3. **Telemetría desacoplada**: expón métricas a React con `setInterval` cada 200–300ms leyendo refs mutables.
4. **Coherence & Signaling**: elimina geometría decorativa sin significado. Usa la paleta semántica estándar del curso:
   - `#10b981` (Esmeralda): Éxito / 200 OK / Quorum / Core limpio
   - `#06b6d4` (Cian): Flujo de datos / Tokens / Replicación / Eventos
   - `#f59e0b` (Ámbar): Saturación / Cola / Candidate / Lag
   - `#ef4444` (Coral): Error 429 / Partición / Dual-write fallido / Anti-patrón
   - `#8b5cf6` (Violeta): Control / Consenso / ACL / Proyección
5. **Controles de ritmo (Pacing)**: incluye pausa, reinicio y controles directos de variables críticas del modelo matemático.
