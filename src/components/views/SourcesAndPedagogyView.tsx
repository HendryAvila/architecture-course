import React, { useState } from 'react';
import {
  BookMarked,
  ExternalLink,
  GraduationCap,
  Wrench,
  Search,
} from 'lucide-react';
import { VERIFIED_SOURCE_LIST } from '../../data/sources';
import { VerifiedSource } from '../../types/course';

type SourceFilter = 'all' | VerifiedSource['type'];

const TYPE_LABELS: Record<SourceFilter, string> = {
  all: 'Todas',
  'official-docs': 'Documentación Oficial',
  paper: 'Papers Académicos',
  book: 'Libros Clásicos',
  'engineering-blog': 'Blogs de Producción',
  guide: 'Guías / Patrones',
  rfc: 'RFCs & W3C',
};

const RESEARCHED_SKILLS = [
  {
    repo: 'emalorenzo/three-agent-skills',
    category: '3D WebGL / React Three Fiber',
    summary:
      '70+ reglas de rendimiento para R3F + Drei y 120+ reglas para Three.js (prohíbe setState en useFrame, exige delta acotado, InstancedMesh/pooling y gestión de memoria). Aplicada directamente en los 8 laboratorios 3D de este curso.',
    install: 'npx skills add emalorenzo/three-agent-skills --skill r3f-best-practices',
  },
  {
    repo: 'full-stack-skills/threejs-skills (CloudAI-X)',
    category: '3D Interactivo / Three.js Moderno',
    summary:
      'Suite modular de 18 skills enfocadas en APIs modernas de Three.js (geometrías, iluminación, raycasting para interacción educativa, animaciones matemáticas y materiales).',
    install: 'npx skills add full-stack-skills/threejs-skills',
  },
  {
    repo: 'GarethManning/education-agent-skills',
    category: 'Diseño Instruccional & Pedagogía',
    summary:
      'Biblioteca de 165+ skills pedagógicas basadas en evidencia: Backward Design (UbD), Taxonomía de Bloom, alineación de evaluaciones y progresión curricular.',
    install: 'GitHub: GarethManning/education-agent-skills',
  },
  {
    repo: 'full-stack-skills/teaching-skills & narosemena/master-instructional-design',
    category: 'Creación de Cursos (ADDIE / SAM / Gagné)',
    summary:
      'Estructuras replicables para diseñar objetivos medibles, secuencias de micro-unidades y escenarios de evaluación auténtica para ingenieros adultos.',
    install: 'npx skills add full-stack-skills/teaching-skills --skill course-designer',
  },
  {
    repo: 'skills/system-design-3d-course-author/SKILL.md (Incluida en este repo)',
    category: 'Skill Local Personalizada',
    summary:
      'Skill sintetizada e instalada dentro de este propio repositorio para que puedas extender este curso con nuevos módulos (p. ej. Seguridad Zero-Trust o ML Systems) manteniendo el mismo estándar 3D y pedagógico.',
    install: './skills/system-design-3d-course-author/SKILL.md',
  },
];

const LEARNING_SCIENCE = [
  {
    title: 'Teoría de la Carga Cognitiva (Sweller) & Aprendizaje Multimedia (Mayer)',
    detail:
      'Minimizamos carga extrínseca (Coherence Principle: sin adornos distractores), gestionamos carga esencial con Pre-training + Segmenting en 5 fases, y usamos Spatial Contiguity (telemetría y etiquetas pegadas a los nodos 3D).',
  },
  {
    title: 'Explorable Explanations (Bret Victor & Bartosz Ciechanowski)',
    detail:
      'Representaciones enlazadas: manipular λ, κ (USL), quorums W/R o inyectar particiones en el simulador 3D actualiza simultáneamente la geometría, el flujo de paquetes y las fórmulas matemáticas.',
  },
  {
    title: 'Predict → Observe → Explain (POE)',
    detail:
      'Evita la ilusión de competencia de las animaciones pasivas: primero predices el resultado en cada experimento POE, luego lo verificas manipulando la simulación 3D y corriges tu modelo mental.',
  },
  {
    title: 'Active Recall + Desirable Difficulties + Spaced Repetition (SM-2)',
    detail:
      'Evaluaciones situacionales/cuantitativas, auditorías con distractores realistas ("Audita al Agente IA") y algoritmo SuperMemo-2 persistido para consolidación a largo plazo.',
  },
];

export const SourcesAndPedagogyView: React.FC = () => {
  const [filter, setFilter] = useState<SourceFilter>('all');
  const [query, setQuery] = useState('');

  const filtered = VERIFIED_SOURCE_LIST.filter((s) => {
    const matchesType = filter === 'all' || s.type === filter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      s.title.toLowerCase().includes(q) ||
      s.authors.toLowerCase().includes(q) ||
      s.organization.toLowerCase().includes(q) ||
      s.summary.toLowerCase().includes(q);
    return matchesType && matchesQuery;
  });

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-16">
      {/* Learning Science & Skills Section */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
          <GraduationCap className="h-4 w-4" />
          <span>Ciencia Cognitiva Aplicada al Diseño del Curso</span>
        </div>
        <h1 className="mt-1.5 text-2xl font-bold text-white">
          Metodología de Aprendizaje, Agent Skills & Bibliografía Verificable
        </h1>
        <p className="mt-1.5 text-sm text-slate-300">
          Cada decisión visual y pedagógica de esta plataforma se apoya en investigación en ciencias del aprendizaje, reglas verificadas para Three.js/R3F y fuentes primarias de ingeniería.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {LEARNING_SCIENCE.map((ls) => (
            <div
              key={ls.title}
              className="rounded-xl border border-slate-800 bg-slate-950/65 p-4"
            >
              <h3 className="text-sm font-semibold text-cyan-200">{ls.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{ls.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Open-Source Agent Skills Researched */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-400">
          <Wrench className="h-4 w-4" />
          <span>Mejores Agent Skills Investigadas para Cursos & Visuales 3D</span>
        </div>
        <div className="mt-4 space-y-3">
          {RESEARCHED_SKILLS.map((sk) => (
            <div
              key={sk.repo}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-mono text-sm font-semibold text-white">{sk.repo}</h3>
                <span className="rounded border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] text-violet-300">
                  {sk.category}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{sk.summary}</p>
              <div className="mt-2.5 rounded border border-slate-800 bg-[#060a14] px-3 py-1.5 font-mono text-[11px] text-cyan-300">
                {sk.install}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Verifiable Primary Sources Catalog */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-white">
              <BookMarked className="h-5 w-5 text-emerald-400" />
              Catálogo de Fuentes Primarias Verificables ({VERIFIED_SOURCE_LIST.length})
            </h2>
            <p className="text-xs text-slate-400">
              Papers originales, RFCs, libros y engineering blogs verificados que fundamentan cada módulo.
            </p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar autor, empresa o tema..."
              className="rounded-lg border border-slate-700 bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(TYPE_LABELS) as SourceFilter[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`rounded-lg border px-3 py-1 text-xs font-medium ${
                filter === k
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              {TYPE_LABELS[k]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filtered.map((src) => (
            <div
              key={src.id}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/75 p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono uppercase text-slate-300">
                    {src.type} · {src.year}
                  </span>
                  <span className="text-slate-400">{src.organization}</span>
                </div>
                <h3 className="mt-2 text-sm font-bold text-white">{src.title}</h3>
                <div className="mt-0.5 text-xs text-cyan-300/90">{src.authors}</div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">{src.summary}</p>
              </div>
              <div className="mt-3 space-y-2 border-t border-slate-800/80 pt-3">
                <div className="text-[11px] leading-relaxed text-emerald-200/90">
                  <strong className="text-emerald-400">Clave arquitectónica: </strong>
                  {src.keyTakeaway}
                </div>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-sky-300 hover:underline"
                >
                  Abrir fuente original <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
