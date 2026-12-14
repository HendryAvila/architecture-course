import React, { useState } from 'react';
import { Eye, Lightbulb, CheckCircle2, XCircle, FlaskConical } from 'lucide-react';
import { PoeChallenge } from '../../types/course';

interface PoePanelProps {
  challenges: PoeChallenge[];
  completedMap: Record<string, boolean>;
  onCompletePoe: (poeId: string) => void;
}

export const PoePanel: React.FC<PoePanelProps> = ({
  challenges,
  completedMap,
  onCompletePoe,
}) => {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 text-cyan-400" />
        <h3 className="text-base font-semibold text-white">
          Experimentos Guiados: Predice → Observa → Explica (POE)
        </h3>
      </div>
      <p className="text-xs text-slate-400">
        La evidencia en ciencia cognitiva (Mayer, Generative Activity Principle) muestra que comprometerte con una predicción <em>antes</em> de ejecutar el experimento 3D multiplica la retención y corrige modelos mentales falsos.
      </p>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {challenges.map((ch, idx) => {
          const picked = selected[ch.id];
          const isRevealed = Boolean(revealed[ch.id] || completedMap[ch.id]);
          const isCorrect = picked === ch.correctIndex;

          return (
            <div
              key={ch.id}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                      Experimento POE #{idx + 1}
                    </span>
                    <h4 className="mt-0.5 text-sm font-semibold text-white">{ch.title}</h4>
                  </div>
                  {completedMap[ch.id] && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Completado
                    </span>
                  )}
                </div>

                <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-2.5 text-xs text-slate-300">
                  <strong className="text-slate-100">Preparación:</strong> {ch.setup}
                </div>

                <p className="text-xs font-medium text-slate-100">
                  <span className="mr-1.5 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                    1. PREDICE
                  </span>
                  {ch.predictQuestion}
                </p>

                <div className="space-y-2">
                  {ch.options.map((opt, optIdx) => {
                    const active = picked === optIdx;
                    let cls =
                      'border-slate-700/80 bg-slate-950/50 text-slate-300 hover:border-slate-600';
                    if (isRevealed) {
                      if (optIdx === ch.correctIndex) {
                        cls = 'border-emerald-500/60 bg-emerald-500/15 text-emerald-100';
                      } else if (active && optIdx !== ch.correctIndex) {
                        cls = 'border-rose-500/60 bg-rose-500/15 text-rose-100';
                      }
                    } else if (active) {
                      cls = 'border-cyan-400/70 bg-cyan-500/15 text-cyan-100';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setSelected((prev) => ({ ...prev, [ch.id]: optIdx }))}
                        className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition ${cls}`}
                      >
                        <span className="mr-2 font-mono text-[10px] opacity-70">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 space-y-3 border-t border-slate-800/80 pt-3">
                <div className="flex items-start gap-2 text-xs text-sky-200/90">
                  <Eye className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                  <div>
                    <strong className="font-mono text-[10px] uppercase text-sky-400">
                      2. OBSERVA EN EL 3D:{' '}
                    </strong>
                    {ch.observeInstruction}
                  </div>
                </div>

                {!isRevealed ? (
                  <button
                    type="button"
                    disabled={picked === undefined}
                    onClick={() => {
                      setRevealed((prev) => ({ ...prev, [ch.id]: true }));
                      onCompletePoe(ch.id);
                    }}
                    className="w-full rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {picked === undefined
                      ? 'Elige primero tu predicción arriba'
                      : '3. Verificar Predicción y Ver Explicación'}
                  </button>
                ) : (
                  <div
                    className={`rounded-lg border p-3 text-xs ${
                      picked === undefined || isCorrect
                        ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-100'
                        : 'border-amber-500/40 bg-amber-950/30 text-amber-100'
                    }`}
                  >
                    <div className="mb-1 flex items-center gap-1.5 font-semibold">
                      {picked === undefined || isCorrect ? (
                        <>
                          <Lightbulb className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Explicación consolidada</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5 text-amber-400" />
                          <span>Ajuste de modelo mental (excelente punto de aprendizaje)</span>
                        </>
                      )}
                    </div>
                    <p className="leading-relaxed text-slate-200">{ch.explanation}</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
