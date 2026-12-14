import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Box,
  Cpu,
  Bot,
  Brain,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  AlertCircle,
  Clock,
  Target,
  StickyNote,
  FileCode2,
  Flame,
  Pin,
} from 'lucide-react';
import { CourseModule, CourseNote, CourseProgress, ModulePhase } from '../../types/course';
import { VERIFIED_SOURCES } from '../../data/sources';
import { MathFormula } from '../ui/MathFormula';
import { CodeBlock } from '../ui/CodeBlock';
import { ArchitectureDiagram } from '../ui/ArchitectureDiagram';
import { LabRouter } from '../labs/LabRouter';
import { PoePanel } from './PoePanel';
import { AgentAuditWorkbench } from './AgentAuditWorkbench';
import { ModuleQuizPanel } from './ModuleQuizPanel';
import { ContextualNotesDrawer } from '../notes/ContextualNotesDrawer';
import { NOTE_CATEGORY_META, PHASE_LABELS_ES } from '../../lib/notes';

interface ModuleViewProps {
  module: CourseModule;
  initialPhase?: ModulePhase;
  phaseJumpKey?: number;
  progress: CourseProgress;
  hasNextModule: boolean;
  onCompletePhase: (moduleId: string, phase: ModulePhase) => void;
  onCompletePoe: (poeId: string) => void;
  onSubmitAudit: (
    moduleId: string,
    result: { score: number; totalReal: number; selectedIds: string[]; submitted: boolean }
  ) => void;
  onSaveQuiz: (
    moduleId: string,
    score: number,
    total: number,
    answered: Record<string, number>
  ) => void;
  onEnrollFlashcards: (cardIds: string[]) => void;
  onSaveNote: (note: CourseNote) => void;
  onDeleteNote: (noteId: string) => void;
  onTogglePinNote: (noteId: string) => void;
  onPromoteNoteToSm2: (note: CourseNote) => void;
  onOpenFullVault: () => void;
  onGoNextModule: () => void;
}

const PHASES: {
  id: ModulePhase;
  label: string;
  short: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'foundations', label: '1. Fundamentos & Fórmulas', short: '1. Fundamentos', icon: BookOpen },
  { id: 'lab3d', label: '2. Laboratorio 3D & POE', short: '2. Lab 3D', icon: Box },
  { id: 'deepdive', label: '3. Profundización & Escenarios', short: '3. Deep Dive', icon: Cpu },
  { id: 'audit', label: '4. Audita al Agente IA', short: '4. Audita IA', icon: Bot },
  { id: 'quiz', label: '5. Prueba Active Recall', short: '5. Prueba', icon: Brain },
];

export const ModuleView: React.FC<ModuleViewProps> = ({
  module,
  initialPhase = 'foundations',
  phaseJumpKey = 0,
  progress,
  hasNextModule,
  onCompletePhase,
  onCompletePoe,
  onSubmitAudit,
  onSaveQuiz,
  onEnrollFlashcards,
  onSaveNote,
  onDeleteNote,
  onTogglePinNote,
  onPromoteNoteToSm2,
  onOpenFullVault,
  onGoNextModule,
}) => {
  const [phase, setPhase] = useState<ModulePhase>(initialPhase);
  const [notesOpen, setNotesOpen] = useState(false);

  const completedPhases = progress.completedPhases[module.id] ?? [];
  const moduleNotes = progress.notes.filter((n) => n.moduleId === module.id);
  const phaseNotes = moduleNotes.filter((n) => n.phase === phase);

  // Sync phase when switching module or jumping from a linked note
  useEffect(() => {
    setPhase(initialPhase);
  }, [module.id, initialPhase, phaseJumpKey]);

  // Keyboard shortcut Alt+N to open contextual notes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNotesOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const currentIdx = PHASES.findIndex((p) => p.id === phase);
  const enrolledSet = new Set(Object.keys(progress.sm2Deck));

  const goNextPhase = () => {
    onCompletePhase(module.id, phase);
    if (currentIdx < PHASES.length - 1) {
      setPhase(PHASES[currentIdx + 1].id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      {/* Module Hero Header */}
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-[#0d1424] to-[#080d18] p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className="rounded-md border px-2 py-0.5 font-mono font-semibold"
            style={{
              borderColor: `${module.accentHex}66`,
              backgroundColor: `${module.accentHex}1f`,
              color: module.accentHex,
            }}
          >
            MÓDULO {String(module.number).padStart(2, '0')}
          </span>
          <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-slate-300">
            {module.level}
          </span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <Clock className="h-3.5 w-3.5" /> ~{module.estimatedMinutes} min
          </span>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNotesOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
              title="Abrir notas vinculadas a este módulo y fase (Alt+N)"
            >
              <StickyNote className="h-3.5 w-3.5" />
              Mis Notas ({moduleNotes.length})
            </button>
            <span className="font-mono text-xs text-slate-400">
              {completedPhases.length}/{PHASES.length}
            </span>
          </div>
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {module.title}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{module.subtitle}</p>

        {/* Hook Question */}
        <div className="mt-4 rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3.5 text-xs leading-relaxed text-cyan-100">
          <strong className="font-mono uppercase tracking-wider text-cyan-400">
            Pregunta detonante:{' '}
          </strong>
          {module.hookQuestion}
        </div>
      </div>

      {/* 5-Phase Segmented Navigation (Mayer Segmenting Principle) */}
      <div className="sticky top-0 z-20 -mx-2 rounded-xl border border-slate-800/90 bg-[#080c15]/95 p-1.5 backdrop-blur-md">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {PHASES.map((p) => {
            const Icon = p.icon;
            const active = phase === p.id;
            const done = completedPhases.includes(p.id);
            const noteCountHere = moduleNotes.filter((n) => n.phase === p.id).length;

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPhase(p.id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'border border-cyan-400/50 bg-cyan-500/15 text-white shadow-sm'
                    : 'border border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-cyan-400' : ''}`} />
                <span className="truncate">{p.short}</span>
                {noteCountHere > 0 && (
                  <span
                    className="rounded-full bg-cyan-500/20 px-1.5 font-mono text-[9px] text-cyan-300"
                    title={`${noteCountHere} nota(s) en esta fase`}
                  >
                    {noteCountHere}
                  </span>
                )}
                {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Contextual Notes Strip (shows your own notes for THIS phase right inside the lesson!) */}
      {phaseNotes.length > 0 && (
        <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              <StickyNote className="h-3.5 w-3.5" />
              <span>
                Tus Notas en {PHASE_LABELS_ES[phase]} ({phaseNotes.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNotesOpen(true)}
              className="text-xs font-medium text-cyan-300 hover:underline"
            >
              Gestionar / Añadir nota →
            </button>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {phaseNotes.slice(0, 4).map((n) => (
              <div
                key={n.id}
                className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-1.5">
                  {n.pinned && <Pin className="h-3 w-3 text-amber-400" />}
                  <span
                    className={`rounded border px-1 py-0.2 font-mono text-[9px] uppercase ${NOTE_CATEGORY_META[n.category].toneClass}`}
                  >
                    {NOTE_CATEGORY_META[n.category].short}
                  </span>
                  <span className="truncate font-semibold text-white">{n.title}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-300">{n.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PHASE 1: FOUNDATIONS & PRE-TRAINING */}
      {phase === 'foundations' && (
        <div className="space-y-6">
          {/* Bloom Objectives */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Target className="h-4 w-4 text-cyan-400" />
              Objetivos de Maestría (Backward Design · Bloom)
            </h2>
            <ul className="mt-3 space-y-2">
              {module.bloomObjectives.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-300">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Mental Model */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="text-base font-semibold text-white">
              Modelo Mental Base (Antes de tocar el simulador 3D)
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-300">
              {module.mentalModel.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </section>

          {/* Vocabulary Pre-Training Cards */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-white">
              Vocabulario de Precisión & Trampas Comunes (Pre-training)
            </h2>
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {module.vocabulary.map((v) => (
                <div
                  key={v.term}
                  className="rounded-xl border border-slate-800 bg-slate-900/75 p-4"
                >
                  <h3 className="font-mono text-sm font-semibold text-cyan-300">{v.term}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{v.definition}</p>
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-950/20 p-2.5 text-[11px] leading-relaxed text-amber-200/90">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span>
                      <strong>Trampa frecuente:</strong> {v.pitfall}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Quantitative Formulas */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-white">
              Ecuaciones y Cuantificación (Criterio con Números, no Intuición)
            </h2>
            <div className="space-y-4">
              {module.formulas.map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/80 p-5"
                >
                  <div className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                    {f.name}
                  </div>
                  <div className="my-3 rounded-lg border border-slate-800 bg-slate-950/80 px-4 py-3">
                    <MathFormula latex={f.latex} />
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">{f.meaning}</p>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {f.variables.map((vr) => (
                      <div
                        key={vr.symbol}
                        className="rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-xs text-slate-300"
                      >
                        <span className="mr-2 font-mono font-semibold text-cyan-300">
                          {vr.symbol}
                        </span>
                        <span>{vr.description}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 rounded-lg border border-emerald-500/25 bg-emerald-950/20 p-3 text-xs leading-relaxed text-emerald-100">
                    <strong className="text-emerald-300">Implicación práctica: </strong>
                    {f.insight}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* PHASE 2: INTERACTIVE 3D LAB + POE */}
      {phase === 'lab3d' && (
        <div className="space-y-8">
          <LabRouter labId={module.labId} />
          <PoePanel
            challenges={module.poeChallenges}
            completedMap={progress.poeCompleted}
            onCompletePoe={onCompletePoe}
          />
        </div>
      )}

      {/* PHASE 3: DEEP DIVE, VISUAL BLUEPRINTS, SCENARIOS, OFFICIAL DOCS & CASES */}
      {phase === 'deepdive' && (
        <div className="space-y-6">
          {/* Interactive Visual Architecture Blueprints */}
          {module.visualBlueprints && module.visualBlueprints.length > 0 && (
            <div className="space-y-4">
              {module.visualBlueprints.map((bp) => (
                <ArchitectureDiagram key={bp.id} blueprint={bp} />
              ))}
            </div>
          )}

          {module.deepDiveSections.map((sec) => (
            <section
              key={sec.title}
              className="rounded-xl border border-slate-800 bg-slate-900/75 p-5"
            >
              <h2 className="text-base font-semibold text-white">{sec.title}</h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-300">
                {sec.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              {sec.bulletPoints && (
                <ul className="mt-4 space-y-2.5 border-t border-slate-800/80 pt-4">
                  {sec.bulletPoints.map((bp, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-200"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      <span>{bp}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {/* Concrete Step-by-Step Production Scenarios (Staff / Principal Level) */}
          {module.productionScenarios && module.productionScenarios.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-400" />
                <h2 className="text-base font-semibold text-white">
                  Escenarios Reales de Producción Paso a Paso (Nivel Experto)
                </h2>
              </div>
              <div className="space-y-4">
                {module.productionScenarios.map((sc) => {
                  const src = VERIFIED_SOURCES[sc.sourceId];
                  return (
                    <div
                      key={sc.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/80 p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-amber-300">
                          Nivel: {sc.difficulty}
                        </span>
                        <span className="font-mono text-[11px] text-cyan-300">
                          {sc.trafficProfile}
                        </span>
                      </div>
                      <h3 className="mt-2 text-base font-bold text-white">{sc.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                        <strong className="text-rose-300">Síntoma / Reto: </strong>
                        {sc.symptomOrGoal}
                      </p>

                      <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/65 p-3.5">
                        <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Traza paso a paso del incidente / diseño
                        </div>
                        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-200">
                          {sc.stepByStepTrace.map((st, idx) => (
                            <li key={idx}>{st}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div className="rounded-lg border border-violet-500/30 bg-violet-950/20 p-3 text-xs leading-relaxed text-slate-200">
                          <strong className="text-violet-300">Cálculo cuantitativo: </strong>
                          {sc.quantitativeBreakdown}
                        </div>
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs leading-relaxed text-slate-200">
                          <strong className="text-emerald-300">Arquitectura experta: </strong>
                          {sc.expertSolution}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        {src && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-sky-300 hover:underline"
                          >
                            Doc oficial / Referencia: {src.title}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setNotesOpen(true)}
                          className="inline-flex items-center gap-1 rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-200 hover:bg-cyan-500/20"
                        >
                          <StickyNote className="h-3 w-3" /> Tomar nota de este escenario
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Official Documentation Production Parameters */}
          {module.officialDocParams && module.officialDocParams.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/75">
              <div className="flex items-center gap-2 border-b border-slate-800 px-5 py-3.5">
                <FileCode2 className="h-4 w-4 text-cyan-400" />
                <h2 className="text-base font-semibold text-white">
                  Parámetros Críticos de Documentación Oficial (Guía de Producción)
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-slate-950/70 font-mono text-[11px] uppercase text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Sistema / Estándar</th>
                      <th className="px-4 py-3">Parámetro Oficial</th>
                      <th className="px-4 py-3">Valor Recomendado</th>
                      <th className="px-4 py-3">Impacto en Producción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-slate-300">
                    {module.officialDocParams.map((p) => {
                      const src = VERIFIED_SOURCES[p.sourceId];
                      return (
                        <tr key={p.parameter} className="hover:bg-slate-800/20">
                          <td className="px-4 py-3 font-semibold text-cyan-300">
                            {src ? (
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 hover:underline"
                              >
                                {p.system} <ExternalLink className="h-3 w-3 shrink-0" />
                              </a>
                            ) : (
                              p.system
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-violet-300">
                            {p.parameter}
                          </td>
                          <td className="px-4 py-3 text-emerald-200">{p.recommended}</td>
                          <td className="px-4 py-3 leading-relaxed">{p.whyItMatters}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Tradeoff Matrix */}
          <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/75">
            <div className="border-b border-slate-800 px-5 py-3.5">
              <h2 className="text-base font-semibold text-white">
                {module.tradeoffMatrix.title}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-slate-950/70 font-mono text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Opción</th>
                    <th className="px-4 py-3">Mecanismo</th>
                    <th className="px-4 py-3">Fortalezas</th>
                    <th className="px-4 py-3">Debilidades / Riesgos</th>
                    <th className="px-4 py-3">Cuándo Elegir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-300">
                  {module.tradeoffMatrix.rows.map((row) => (
                    <tr key={row.option} className="hover:bg-slate-800/20">
                      <td className="px-4 py-3 font-semibold text-cyan-300">{row.option}</td>
                      <td className="px-4 py-3">{row.mechanism}</td>
                      <td className="px-4 py-3 text-emerald-200/90">{row.strengths}</td>
                      <td className="px-4 py-3 text-amber-200/90">{row.weaknesses}</td>
                      <td className="px-4 py-3 text-slate-200">{row.whenToUse}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Production Code Examples */}
          <div className="space-y-4">
            {module.codeExamples.map((ex) => (
              <CodeBlock
                key={ex.title}
                title={ex.title}
                language={ex.language}
                caption={ex.caption}
                code={ex.code}
              />
            ))}
          </div>

          {/* Real-World Verified Production Cases */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-white">
              Casos Reales de Producción (Fuentes Primarias Verificables)
            </h2>
            <div className="grid grid-cols-1 gap-4">
              {module.realWorldCases.map((rc) => {
                const src = VERIFIED_SOURCES[rc.sourceId];
                return (
                  <div
                    key={rc.title}
                    className="rounded-xl border border-slate-800 bg-slate-900/80 p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-300">
                        {rc.company}
                      </span>
                      {src && (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-sky-300 hover:underline"
                        >
                          {src.title} ({src.year}) <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-white">{rc.title}</h3>
                    <div className="mt-3 grid grid-cols-1 gap-3 text-xs leading-relaxed md:grid-cols-2">
                      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-slate-300">
                        <strong className="text-slate-100">Contexto y Problema: </strong>
                        {rc.context} {rc.problem}
                      </div>
                      <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/15 p-3 text-slate-200">
                        <strong className="text-emerald-300">Solución e Impacto Verificado: </strong>
                        {rc.architectureSolution}{' '}
                        <span className="text-emerald-200">{rc.verifiedImpact}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Module Sources List */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Referencias y documentación oficial de este módulo ({module.sourceIds.length})
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {module.sourceIds.map((sid) => {
                const src = VERIFIED_SOURCES[sid];
                if (!src) return null;
                return (
                  <a
                    key={sid}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-200"
                  >
                    <span>
                      {src.organization} ({src.year}): {src.title}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-cyan-400" />
                  </a>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* PHASE 4: AGENT AUDIT WORKBENCH */}
      {phase === 'audit' && (
        <AgentAuditWorkbench
          key={module.agentAudit.id}
          scenario={module.agentAudit}
          savedState={progress.auditScores[module.id]}
          onSubmitAudit={(res) => {
            onSubmitAudit(module.id, res);
            onCompletePhase(module.id, 'audit');
          }}
        />
      )}

      {/* PHASE 5: ACTIVE RECALL QUIZ + SM-2 ENROLL */}
      {phase === 'quiz' && (
        <ModuleQuizPanel
          key={module.id}
          questions={module.quiz}
          flashcards={module.flashcards}
          savedAnswers={progress.quizScores[module.id]?.answered}
          enrolledCardIds={enrolledSet}
          onSaveQuiz={(score, total, answered) => {
            onSaveQuiz(module.id, score, total, answered);
            onCompletePhase(module.id, 'quiz');
          }}
          onEnrollFlashcards={onEnrollFlashcards}
        />
      )}

      {/* Bottom Phase Continuation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
          <span>
            Fase {currentIdx + 1} de {PHASES.length}:{' '}
            <strong className="text-slate-200">{PHASES[currentIdx].label}</strong>
          </span>
          <button
            type="button"
            onClick={() => setNotesOpen(true)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950/70 px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-500/50"
          >
            <StickyNote className="h-3 w-3" /> Anotar aprendizaje (Alt+N)
          </button>
        </div>
        {currentIdx < PHASES.length - 1 ? (
          <button
            type="button"
            onClick={goNextPhase}
            className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/30"
          >
            Marcar fase y avanzar a {PHASES[currentIdx + 1].short}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : hasNextModule ? (
          <button
            type="button"
            onClick={() => {
              onCompletePhase(module.id, 'quiz');
              onGoNextModule();
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
          >
            Continuar al Módulo {String(module.number + 1).padStart(2, '0')}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300">
            ✓ Has completado el último módulo del Track Principal
          </span>
        )}
      </div>

      {/* Synchronized Contextual Notes Drawer */}
      <ContextualNotesDrawer
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        moduleId={module.id}
        moduleNumber={module.number}
        moduleTitle={module.title}
        currentPhase={phase}
        notes={progress.notes}
        onSaveNote={onSaveNote}
        onDeleteNote={onDeleteNote}
        onTogglePin={onTogglePinNote}
        onPromoteToSm2={onPromoteNoteToSm2}
        onJumpToPhase={(targetPhase) => {
          setPhase(targetPhase);
          setNotesOpen(false);
        }}
        onOpenFullVault={() => {
          setNotesOpen(false);
          onOpenFullVault();
        }}
      />
    </div>
  );
};
