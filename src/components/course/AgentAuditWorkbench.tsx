import React, { useState } from 'react';
import {
  Bot,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Award,
  RotateCcw,
} from 'lucide-react';
import { AgentAuditScenario } from '../../types/course';
import { CodeBlock } from '../ui/CodeBlock';

interface AgentAuditWorkbenchProps {
  scenario: AgentAuditScenario;
  savedState?: { score: number; totalReal: number; selectedIds: string[]; submitted: boolean };
  onSubmitAudit: (result: {
    score: number;
    totalReal: number;
    selectedIds: string[];
    submitted: boolean;
  }) => void;
}

const SEVERITY_BADGE: Record<string, string> = {
  critical: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
  high: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
  medium: 'border-sky-500/50 bg-sky-500/15 text-sky-300',
};

export const AgentAuditWorkbench: React.FC<AgentAuditWorkbenchProps> = ({
  scenario,
  savedState,
  onSubmitAudit,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(savedState?.selectedIds ?? []);
  const [submitted, setSubmitted] = useState<boolean>(savedState?.submitted ?? false);

  const realFlaws = scenario.flaws.filter((f) => f.isRealFlaw);

  const toggleFlaw = (id: string) => {
    if (submitted) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const evaluate = () => {
    let correctReal = 0;
    let falsePositives = 0;
    for (const flaw of scenario.flaws) {
      const picked = selectedIds.includes(flaw.id);
      if (flaw.isRealFlaw && picked) correctReal += 1;
      if (!flaw.isRealFlaw && picked) falsePositives += 1;
    }
    const netScore = Math.max(0, correctReal - falsePositives);
    setSubmitted(true);
    onSubmitAudit({
      score: netScore,
      totalReal: realFlaws.length,
      selectedIds,
      submitted: true,
    });
  };

  const reset = () => {
    setSelectedIds([]);
    setSubmitted(false);
  };

  const truePositives = realFlaws.filter((f) => selectedIds.includes(f.id)).length;
  const falsePositives = scenario.flaws.filter(
    (f) => !f.isRealFlaw && selectedIds.includes(f.id)
  ).length;

  return (
    <div className="space-y-6">
      {/* Header banner */}
      <div className="rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-950/30 via-slate-900/90 to-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <Bot className="h-4 w-4" />
            <span>Laboratorio de Criterio Arquitectónico · Audita al Agente IA</span>
          </div>
          {submitted && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" /> Reintentar auditoría
            </button>
          )}
        </div>
        <h3 className="mt-2 text-lg font-bold text-white">{scenario.title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{scenario.context}</p>
        <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-400">
          <strong className="font-mono text-cyan-300">Prompt dado al agente:</strong> “{scenario.agentPrompt}”
        </div>
      </div>

      {/* Proposal Code / Architecture */}
      <CodeBlock
        title="Propuesta generada por el Agente IA (Inspecciona línea por línea)"
        language={scenario.proposalLanguage}
        code={scenario.agentProposalCode}
        tone="danger"
        caption="Atención: el código compila y parece limpio a primera vista. Busca fallos de concurrencia, resiliencia, escalabilidad, consistencia o fronteras de dominio."
      />

      {/* Interactive Defect Checklist (Includes distractors!) */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              Selecciona TODOS los fallos arquitectónicos reales ({realFlaws.length} fallos reales · ¡cuidado con los distractores falsos!)
            </h4>
            <p className="mt-0.5 text-xs text-slate-400">
              Un buen revisor no solo detecta errores reales: también descarta falsas alarmas técnicas.
            </p>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 font-mono text-xs text-slate-300">
            Seleccionados: {selectedIds.length}
          </span>
        </div>

        <div className="space-y-2.5">
          {scenario.flaws.map((flaw) => {
            const checked = selectedIds.includes(flaw.id);
            let cardClass = checked
              ? 'border-cyan-400/60 bg-cyan-500/10'
              : 'border-slate-800 bg-slate-950/60 hover:border-slate-700';

            if (submitted) {
              if (flaw.isRealFlaw && checked) {
                cardClass = 'border-emerald-500/60 bg-emerald-950/30';
              } else if (flaw.isRealFlaw && !checked) {
                cardClass = 'border-amber-500/60 bg-amber-950/30';
              } else if (!flaw.isRealFlaw && checked) {
                cardClass = 'border-rose-500/60 bg-rose-950/30';
              } else {
                cardClass = 'border-slate-800 bg-slate-950/40 opacity-85';
              }
            }

            return (
              <div key={flaw.id} className={`rounded-lg border p-3.5 transition ${cardClass}`}>
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={submitted}
                    onChange={() => toggleFlaw(flaw.id)}
                    className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-900 accent-cyan-400"
                  />
                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-slate-100">{flaw.label}</span>
                      {submitted && (
                        <>
                          {flaw.isRealFlaw ? (
                            <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${SEVERITY_BADGE[flaw.severity]}`}>
                              Fallo Real · {flaw.severity}
                            </span>
                          ) : (
                            <span className="rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                              Distractor (Falso Positivo)
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {submitted && (
                      <div className="flex items-start gap-2 pt-1 text-xs leading-relaxed text-slate-300">
                        {flaw.isRealFlaw && checked ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        ) : flaw.isRealFlaw && !checked ? (
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                        ) : !flaw.isRealFlaw && checked ? (
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                        ) : (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                        )}
                        <span>{flaw.explanation}</span>
                      </div>
                    )}
                  </div>
                </label>
              </div>
            );
          })}
        </div>

        {!submitted && (
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={evaluate}
            className="mt-4 w-full rounded-lg border border-amber-400/50 bg-amber-500/20 px-4 py-2.5 text-sm font-semibold text-amber-100 transition hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Enviar Auditoría Arquitectónica y Ver Diagnóstico de Referencia
          </button>
        )}
      </div>

      {/* Reference Architecture unlocked after submitting */}
      {submitted && (
        <div className="space-y-4 rounded-xl border border-emerald-500/40 bg-emerald-950/15 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-300">
              <Award className="h-5 w-5" />
              <h4 className="text-base font-bold text-white">
                Resultado: {truePositives}/{realFlaws.length} fallos reales detectados
                {falsePositives > 0 ? ` · ${falsePositives} falsa(s) alarma(s)` : ' · ¡0 falsas alarmas!'}
              </h4>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/30 bg-slate-950/70 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Arquitectura Corregida de Referencia
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
              {scenario.referenceArchitecture}
            </p>
          </div>

          <CodeBlock
            title="Implementación Corregida (Nivel Producción)"
            language={scenario.proposalLanguage}
            code={scenario.referenceCode}
            tone="success"
          />

          <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/20 p-3.5 text-xs leading-relaxed text-cyan-100">
            <strong className="font-semibold text-cyan-300">Heurística Staff para revisar Agentes IA: </strong>
            {scenario.staffTakeaway}
          </div>
        </div>
      )}
    </div>
  );
};
