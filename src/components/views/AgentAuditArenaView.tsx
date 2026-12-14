import React, { useState } from 'react';
import { Bot, CheckCircle2, ShieldCheck, StickyNote, ArrowUpRight } from 'lucide-react';
import { COURSE_MODULES } from '../../data/modules';
import { CourseProgress, ModulePhase } from '../../types/course';
import { AgentAuditWorkbench } from '../course/AgentAuditWorkbench';
import { PHASE_LABELS_ES } from '../../lib/notes';

interface AgentAuditArenaViewProps {
  progress: CourseProgress;
  onSubmitAudit: (
    moduleId: string,
    result: { score: number; totalReal: number; selectedIds: string[]; submitted: boolean }
  ) => void;
  onJumpToModulePhase: (moduleId: string, phase: ModulePhase) => void;
}

const SCALED_CHECKLIST = [
  {
    letter: 'S',
    name: 'Simplicity & Team Fit (Ley de Conway)',
    check:
      '¿La topología (Monolito Modular vs Microservicios) se justifica por equipo y volumen real, o es sobre-ingeniería?',
  },
  {
    letter: 'C',
    name: 'Consistency & Data Ownership',
    check:
      '¿Hay Dual-Writes (DB + Broker)? ¿Se respeta Read-Your-Writes en réplicas? ¿Cada contexto es dueño único de sus tablas?',
  },
  {
    letter: 'A',
    name: 'Availability, Limits & Failure Modes',
    check:
      '¿Existen Timeouts estrictos, Idempotency-Keys, Full Jitter, Rate Limiters atómicos (Lua), Circuit Breakers y DLQs?',
  },
  {
    letter: 'L',
    name: 'Load, Latency & Bottlenecks (USL + Little)',
    check:
      '¿N_max × pool_size cabe en PostgreSQL? ¿Hay TTL Jitter/Singleflight, Keyset Pagination y cero bloqueos globales (κ)?',
  },
  {
    letter: 'E',
    name: 'Encapsulation & Boundaries (DDD + Hexagonal)',
    check:
      '¿El dominio protege invariantes o es anémico? ¿Hay cero imports de ORM/HTTP en domain/? ¿Existen Fitness Functions en CI?',
  },
  {
    letter: 'D',
    name: 'Diagnostics, Security & Zero-Downtime',
    check:
      '¿Tiene W3C traceparent, baja cardinalidad, lock_timeout en migraciones SQL, defensa BOLA/SSRF y ADRs?',
  },
];

export const AgentAuditArenaView: React.FC<AgentAuditArenaViewProps> = ({
  progress,
  onSubmitAudit,
  onJumpToModulePhase,
}) => {
  const [selectedModId, setSelectedModId] = useState(COURSE_MODULES[0].id);
  const activeModule = COURSE_MODULES.find((m) => m.id === selectedModId) ?? COURSE_MODULES[0];
  const personalAiRules = progress.notes.filter((n) => n.category === 'ai-audit-rule');

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      {/* Header */}
      <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-950/25 via-slate-900 to-slate-900 p-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
          <Bot className="h-4 w-4" />
          <span>Entrenamiento Especializado · Criterio frente a Agentes IA</span>
        </div>
        <h1 className="mt-1.5 text-2xl font-bold text-white">
          Arena de Auditoría Arquitectónica ({COURSE_MODULES.length} Casos Reales)
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
          Los agentes de código generan implementaciones sintácticamente impecables que fallan silenciosamente bajo concurrencia, red real, migraciones SQL o seguridad API. Entrena aquí detectando los defectos reales y descartando falsas alarmas.
        </p>

        {/* S.C.A.L.E.-D Checklist */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {SCALED_CHECKLIST.map((item) => (
            <div
              key={item.letter}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/20 font-mono text-xs font-bold text-amber-300">
                  {item.letter}
                </span>
                <span className="text-xs font-semibold text-white">{item.name}</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{item.check}</p>
            </div>
          ))}
        </div>

        {/* Synchronized Personal AI Audit Rules Playbook from User's Notes! */}
        {personalAiRules.length > 0 && (
          <div className="mt-5 rounded-xl border border-cyan-500/35 bg-cyan-950/20 p-4">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              <StickyNote className="h-3.5 w-3.5" />
              <span>
                Tu Playbook Personal de Auditoría IA ({personalAiRules.length}{' '}
                {personalAiRules.length === 1 ? 'regla sincronizada' : 'reglas sincronizadas'} desde tus Notas)
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {personalAiRules.map((rule) => {
                const mod = COURSE_MODULES.find((m) => m.id === rule.moduleId);
                return (
                  <div
                    key={rule.id}
                    className="flex flex-col justify-between rounded-lg border border-slate-800 bg-slate-950/75 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">{rule.title}</div>
                      <p className="mt-1 whitespace-pre-line text-[11px] text-slate-300">
                        {rule.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJumpToModulePhase(rule.moduleId, rule.phase)}
                      className="mt-2 inline-flex items-center gap-1 self-start font-mono text-[10px] text-cyan-300 hover:underline"
                    >
                      Origen: M{String(mod?.number ?? 1).padStart(2, '0')} · {PHASE_LABELS_ES[rule.phase]}
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Case Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {COURSE_MODULES.map((m) => {
          const audit = progress.auditScores[m.id];
          const active = m.id === activeModule.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedModId(m.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                  : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
              }`}
            >
              <span className="font-mono text-[10px] opacity-75">
                {String(m.number).padStart(2, '0')}
              </span>
              <span className="max-w-[160px] truncate">{m.title.split(',')[0]}</span>
              {audit?.submitted ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-slate-500" />
              )}
            </button>
          );
        })}
      </div>

      <AgentAuditWorkbench
        key={activeModule.agentAudit.id}
        scenario={activeModule.agentAudit}
        savedState={progress.auditScores[activeModule.id]}
        onSubmitAudit={(res) => onSubmitAudit(activeModule.id, res)}
      />
    </div>
  );
};
