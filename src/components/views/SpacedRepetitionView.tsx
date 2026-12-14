import React, { useMemo, useState } from 'react';
import { Brain, CheckCircle2, Eye, Sparkles, Clock, StickyNote, ArrowUpRight } from 'lucide-react';
import { ALL_FLASHCARDS, COURSE_MODULES } from '../../data/modules';
import { CourseProgress, ModulePhase } from '../../types/course';
import { formatIntervalEs, isCardDue, reviewSm2Card, Sm2Quality } from '../../lib/sm2';

interface SpacedRepetitionViewProps {
  progress: CourseProgress;
  onReviewCard: (cardId: string, quality: Sm2Quality) => void;
  onEnrollAllCards: () => void;
  onJumpToModulePhase: (moduleId: string, phase: ModulePhase) => void;
}

export const SpacedRepetitionView: React.FC<SpacedRepetitionViewProps> = ({
  progress,
  onReviewCard,
  onEnrollAllCards,
  onJumpToModulePhase,
}) => {
  const [showBack, setShowBack] = useState(false);

  const combinedCatalog = useMemo(
    () => [...progress.customFlashcards, ...ALL_FLASHCARDS],
    [progress.customFlashcards]
  );

  const deckEntries = useMemo(() => {
    const now = Date.now();
    return combinedCatalog
      .filter((fc) => Boolean(progress.sm2Deck[fc.id]))
      .map((fc) => {
        const state = progress.sm2Deck[fc.id];
        return {
          card: fc,
          state,
          due: isCardDue(state, now),
          moduleTitle: COURSE_MODULES.find((m) => m.id === fc.moduleId)?.title ?? fc.moduleId,
        };
      });
  }, [combinedCatalog, progress.sm2Deck]);

  const dueQueue = deckEntries.filter((e) => e.due);
  const current = dueQueue[0];

  const handleRate = (q: Sm2Quality) => {
    if (!current) return;
    onReviewCard(current.card.id, q);
    setShowBack(false);
  };

  const previewInterval = (q: Sm2Quality): string => {
    if (!current) return '';
    const next = reviewSm2Card(current.state, q);
    return formatIntervalEs(next.intervalDays);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-400">
            <Brain className="h-4 w-4" />
            <span>Repetición Espaciada · Algoritmo SuperMemo-2 (SM-2)</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold text-white">
            Arena de Retención a Largo Plazo (Active Recall)
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Combina las {ALL_FLASHCARDS.length} tarjetas del currículo con tus <strong>propias notas personales convertidas a SM-2</strong> ({progress.customFlashcards.length}). Cada tarjeta calcula su intervalo óptimo (Factor EF).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {deckEntries.length < combinedCatalog.length && (
            <button
              type="button"
              onClick={onEnrollAllCards}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/50 bg-violet-500/20 px-3.5 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-500/30"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Activar todas ({combinedCatalog.length})
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
          <div className="text-[11px] uppercase text-slate-400">Pendientes Hoy</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-300">{dueQueue.length}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
          <div className="text-[11px] uppercase text-slate-400">Activas en Mazo</div>
          <div className="mt-1 font-mono text-2xl font-bold text-cyan-300">
            {deckEntries.length} / {combinedCatalog.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
          <div className="text-[11px] uppercase text-slate-400">Consolidadas (≥ 6d)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-300">
            {deckEntries.filter((e) => e.state.intervalDays >= 6).length}
          </div>
        </div>
      </div>

      {/* Active Study Card */}
      {deckEntries.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center">
          <Brain className="mx-auto h-10 w-10 text-violet-400" />
          <h2 className="mt-3 text-lg font-semibold text-white">Tu mazo SM-2 aún está vacío</h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
            Puedes activar las {combinedCatalog.length} tarjetas técnicas del curso ahora mismo, o convertir tus propias notas desde cualquier módulo.
          </p>
          <button
            type="button"
            onClick={onEnrollAllCards}
            className="mt-5 rounded-xl border border-violet-400/50 bg-violet-500/20 px-5 py-2.5 text-sm font-semibold text-violet-100 hover:bg-violet-500/30"
          >
            Activar las {combinedCatalog.length} tarjetas del curso
          </button>
        </div>
      ) : !current ? (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/15 p-10 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
          <h2 className="mt-3 text-lg font-semibold text-white">
            ¡Sesión SM-2 completada por hoy!
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Todas tus tarjetas activas están agendadas en su intervalo óptimo para consolidación en memoria a largo plazo.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-700/90 bg-slate-900/90 p-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                {current.moduleTitle}
              </span>
              {current.card.sourceNoteId && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                  <StickyNote className="h-3 w-3" /> Nota Personal
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-slate-400">
                Rep: {current.state.repetitions} · EF: {current.state.easeFactor.toFixed(2)}
              </span>
              <button
                type="button"
                onClick={() =>
                  onJumpToModulePhase(current.card.moduleId, current.card.sourcePhase ?? 'deepdive')
                }
                className="inline-flex items-center gap-0.5 rounded border border-slate-700 px-2 py-0.5 font-mono text-[10px] text-cyan-300 hover:border-cyan-500/50"
              >
                Ir a clase <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="mt-6 min-h-[110px]">
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Recupera desde memoria:
            </div>
            <h2 className="mt-2 text-xl font-semibold leading-snug text-white">
              {current.card.front}
            </h2>
          </div>

          {!showBack ? (
            <button
              type="button"
              onClick={() => setShowBack(true)}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/20 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/30"
            >
              <Eye className="h-4 w-4" />
              Mostrar Respuesta Técnica
            </button>
          ) : (
            <div className="mt-6 space-y-5 border-t border-slate-800 pt-5">
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                  Respuesta de Referencia
                </div>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-100">
                  {current.card.back}
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-xs text-slate-300">
                <strong className="text-cyan-300">Por qué importa en producción: </strong>
                {current.card.whyItMatters}
              </div>

              <div>
                <div className="mb-2 text-center text-xs text-slate-400">
                  ¿Qué tan fácil fue recuperarlo? (SM-2 calculará el próximo repaso)
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {(
                    [
                      [1, 'Otra vez', 'border-rose-500/50 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'],
                      [3, 'Difícil', 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'],
                      [4, 'Bien', 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'],
                      [5, 'Fácil', 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'],
                    ] as [Sm2Quality, string, string][]
                  ).map(([q, label, cls]) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleRate(q)}
                      className={`rounded-xl border px-3 py-2.5 text-center transition ${cls}`}
                    >
                      <div className="text-xs font-bold">{label}</div>
                      <div className="mt-0.5 font-mono text-[10px] opacity-80">
                        Próximo: {previewInterval(q)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Deck Schedule Overview */}
      {deckEntries.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Clock className="h-4 w-4 text-slate-400" />
            Estado del Mazo ({deckEntries.length} tarjetas)
          </h3>
          <div className="mt-3 divide-y divide-slate-800/80 text-xs">
            {deckEntries.map(({ card, state, due }) => (
              <div key={card.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex items-center gap-1.5 truncate text-slate-300">
                  {card.sourceNoteId && <StickyNote className="h-3 w-3 shrink-0 text-amber-400" />}
                  <span className="truncate">{card.front}</span>
                </span>
                <span
                  className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] ${
                    due
                      ? 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
                      : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {due ? 'Vence hoy' : `En ${formatIntervalEs(state.intervalDays)}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
