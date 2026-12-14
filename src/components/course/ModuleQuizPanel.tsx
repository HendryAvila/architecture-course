import React, { useState } from 'react';
import {
  Brain,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { FlashcardSpec, QuizQuestion } from '../../types/course';
import { VERIFIED_SOURCES } from '../../data/sources';

interface ModuleQuizPanelProps {
  questions: QuizQuestion[];
  flashcards: FlashcardSpec[];
  savedAnswers?: Record<string, number>;
  enrolledCardIds: Set<string>;
  onSaveQuiz: (score: number, total: number, answered: Record<string, number>) => void;
  onEnrollFlashcards: (cardIds: string[]) => void;
}

export const ModuleQuizPanel: React.FC<ModuleQuizPanelProps> = ({
  questions,
  flashcards,
  savedAnswers = {},
  enrolledCardIds,
  onSaveQuiz,
  onEnrollFlashcards,
}) => {
  const [answers, setAnswers] = useState<Record<string, number>>(savedAnswers);
  const [submitted, setSubmitted] = useState<boolean>(
    Object.keys(savedAnswers).length === questions.length && questions.length > 0
  );

  const allAnswered = questions.every((q) => answers[q.id] !== undefined);
  const score = questions.reduce(
    (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
    0
  );
  const allEnrolled = flashcards.every((c) => enrolledCardIds.has(c.id));

  const handleSubmit = () => {
    setSubmitted(true);
    onSaveQuiz(score, questions.length, answers);
  };

  const handleRetry = () => {
    setAnswers({});
    setSubmitted(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <Brain className="h-4 w-4" />
            <span>Prueba de Refuerzo · Active Recall (Taxonomía de Bloom)</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Preguntas situacionales y de cálculo diseñadas como <em>desirable difficulties</em> para verificar comprensión transferible, no memorización superficial.
          </p>
        </div>
        {submitted && (
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-sm font-bold text-emerald-300">
              Nota: {score} / {questions.length}
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Repetir
            </button>
          </div>
        )}
      </div>

      {/* Questions */}
      <div className="space-y-4">
        {questions.map((q, idx) => {
          const picked = answers[q.id];
          const source = q.sourceId ? VERIFIED_SOURCES[q.sourceId] : undefined;

          return (
            <div
              key={q.id}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-5"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-slate-400">Pregunta {idx + 1}</span>
                <span className="rounded border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] uppercase text-violet-300">
                  Bloom: {q.bloomLevel}
                </span>
              </div>
              <p className="text-sm font-medium leading-relaxed text-white">{q.prompt}</p>

              <div className="mt-4 space-y-2">
                {q.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  let cls =
                    'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-600';
                  if (submitted) {
                    if (optIdx === q.correctIndex) {
                      cls = 'border-emerald-500/60 bg-emerald-500/15 text-emerald-100';
                    } else if (isPicked && optIdx !== q.correctIndex) {
                      cls = 'border-rose-500/60 bg-rose-500/15 text-rose-100';
                    }
                  } else if (isPicked) {
                    cls = 'border-cyan-400/70 bg-cyan-500/15 text-cyan-100';
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs transition ${cls}`}
                    >
                      <span className="mt-0.5 font-mono text-[11px] opacity-75">
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      <span className="leading-relaxed">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {submitted && (
                <div
                  className={`mt-4 rounded-lg border p-3.5 text-xs leading-relaxed ${
                    picked === q.correctIndex
                      ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-100'
                      : 'border-rose-500/40 bg-rose-950/25 text-rose-100'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5 font-semibold">
                    {picked === q.correctIndex ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span>Correcto</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4 text-rose-400" />
                        <span>Respuesta correcta: {String.fromCharCode(65 + q.correctIndex)}</span>
                      </>
                    )}
                  </div>
                  <p className="text-slate-200">{q.explanation}</p>
                  {source && (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-cyan-300 hover:underline"
                    >
                      Fuente verificable: {source.title} ({source.year})
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!submitted && (
        <button
          type="button"
          disabled={!allAnswered}
          onClick={handleSubmit}
          className="w-full rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-4 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {allAnswered
            ? 'Evaluar Prueba y Registrar Dominio'
            : `Responde todas las preguntas (${Object.keys(answers).length}/${questions.length})`}
        </button>
      )}

      {/* Spaced Repetition SM-2 Enrollment Box */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-violet-500/30 bg-violet-950/20 p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
            <Sparkles className="h-4 w-4" />
            <span>Retención a Largo Plazo · Algoritmo SM-2</span>
          </div>
          <p className="mt-1 text-xs text-slate-300">
            Este módulo contiene <strong>{flashcards.length} tarjetas de Active Recall</strong> para consolidar fórmulas, trade-offs y detección de fallos en tu mazo de repetición espaciada.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onEnrollFlashcards(flashcards.map((f) => f.id))}
          disabled={allEnrolled}
          className="rounded-lg border border-violet-400/50 bg-violet-500/20 px-4 py-2 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/30 disabled:border-emerald-500/40 disabled:bg-emerald-500/15 disabled:text-emerald-300"
        >
          {allEnrolled
            ? '✓ Tarjetas activas en tu mazo SM-2'
            : `+ Añadir ${flashcards.length} tarjetas al Repaso SM-2`}
        </button>
      </div>
    </div>
  );
};
