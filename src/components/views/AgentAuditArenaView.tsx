import React, { useState } from 'react';
import { Bot, CheckCircle2, ShieldCheck } from 'lucide-react';
import { COURSE_MODULES } from '../../data/modules';
import { CourseProgress } from '../../types/course';
import { AgentAuditWorkbench } from '../course/AgentAuditWorkbench';

interface AgentAuditArenaViewProps {
  progress: CourseProgress;
  onSubmitAudit: (
    moduleId: string,
    result: { score: number; totalReal: number; selectedIds: string[]; submitted: boolean }
  ) => void;
}

const SCALED_CHECKLIST = [
  {
    letter: 'S',
    name: 'Simplicity & Team Fit (Ley de Conway)',
    check: '¿La topología (Monolito Modular vs Microservicios) se justifica por equipo y volumen real, o es sobre-ingeniería?',
  },
  {
    letter: 'C',
    name: 'Consistency & Data Ownership',
    check: '¿Hay Dual-Writes (DB + Broker)? ¿Se respeta Read-Your-Writes en réplicas? ¿Cada contexto es dueño único de sus tablas?',
  },
  {
    letter: 'A',
    name: 'Availability, Limits & Failure Modes',
    check: '¿Existen Timeouts estrictos, Idempotency-Keys, Full Jitter, Rate Limiters atómicos (Lua), Circuit Breakers y DLQs?',
  },
  {
    letter: 'L',
    name: 'Load, Latency & Bottlenecks (USL + Little)',
    check: '¿N_max × pool_size cabe en PostgreSQL? ¿Hay TTL Jitter/Singleflight, Keyset Pagination y cero bloqueos globales (κ)?',
  },
  {
    letter: 'E',
    name: 'Encapsulation & Boundaries (DDD + Hexagonal)',
    check: '¿El dominio protege invariantes o es anémico? ¿Hay cero imports de ORM/HTTP en domain/? ¿Existen Fitness Functions en CI?',
  },
  {
    letter: 'D',
    name: 'Diagnostics & Observability (Google SRE)',
    check: '¿Tiene trazas distribuidas (OpenTelemetry), métricas RED, SLOs/Error Budgets y ADRs documentando los trade-offs?',
  },
];

export const AgentAuditArenaView: React.FC<AgentAuditArenaViewProps> = ({
  progress,
  onSubmitAudit,
}) => {
  const [selectedModId, setSelectedModId] = useState(COURSE_MODULES[0].id);
  const activeModule = COURSE_MODULES.find((m) => m.id === selectedModId) ?? COURSE_MODULES[0];

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      {/* Header */}
      <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-950/25 via-slate-900 to-slate-900 p-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
          <Bot className="h-4 w-4" />
          <span>Entrenamiento Especializado · Criterio frente a Agentes IA</span>
        </div>
        <h1 className="mt-1.5 text-2xl font-bold text-white">
          Arena de Auditoría Arquitectónica (8 Casos Reales)
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
          Los agentes de código generan implementaciones sintácticamente impecables que fallan silenciosamente bajo concurrencia, red real o evolución de negocio. Entrena aquí detectando los defectos reales y descartando falsas alarmas.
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
              <span className="font-mono text-[10px] opacity-75">0{m.number}</span>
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
