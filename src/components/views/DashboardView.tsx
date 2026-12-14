import React, { useRef } from 'react';
import {
  ArrowRight,
  Brain,
  Bot,
  Box,
  CheckCircle2,
  Download,
  Upload,
  BookMarked,
  Flame,
  Sparkles,
} from 'lucide-react';
import { COURSE_MODULES, ALL_FLASHCARDS } from '../../data/modules';
import { CourseProgress } from '../../types/course';
import { isCardDue } from '../../lib/sm2';

interface DashboardViewProps {
  progress: CourseProgress;
  onSelectModule: (moduleId: string) => void;
  onNavigate: (view: 'dashboard' | 'module' | 'sm2' | 'audits' | 'sources') => void;
  onImportProgress: (data: CourseProgress) => void;
  onEnrollAllCards: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  progress,
  onSelectModule,
  onNavigate,
  onImportProgress,
  onEnrollAllCards,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const totalPhases = COURSE_MODULES.length * 5;
  const completedPhases = COURSE_MODULES.reduce(
    (sum, m) => sum + (progress.completedPhases[m.id]?.length ?? 0),
    0
  );
  const overallPct = Math.round((completedPhases / totalPhases) * 100);

  const quizzesCompleted = Object.keys(progress.quizScores).length;
  const auditsCompleted = Object.values(progress.auditScores).filter((a) => a.submitted).length;

  const enrolledCards = Object.values(progress.sm2Deck);
  const dueCardsCount = enrolledCards.filter((c) => isCardDue(c)).length;

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `system-design-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as CourseProgress;
        if (parsed && typeof parsed === 'object' && parsed.completedPhases) {
          onImportProgress(parsed);
        }
      } catch {
        // Invalid JSON ignored safely
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-16">
      {/* Hero Observatory Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0e172a] via-[#0a101f] to-[#070b14] p-6 sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Observatorio de Maestría · Diseño de Sistemas & Arquitectura 3D</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Desarrolla criterio arquitectónico real frente a producción y agentes IA
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              8 módulos profundos desde <strong>Rate Limiting</strong> y <strong>Escalado (USL)</strong> hasta <strong>Consenso Raft</strong>, <strong>Transactional Outbox</strong> y <strong>Domain-Driven Design</strong>. Cada unidad combina simuladores 3D WebGL, experimentos <em>Predice→Observa→Explica</em>, fuentes primarias verificables, auditorías de código generado por IA y repaso espaciado SM-2.
            </p>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onSelectModule(progress.lastVisitedModuleId || 'rate-limiting')}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/60 bg-cyan-500/20 px-4 py-2.5 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/30"
              >
                Continuar aprendiendo
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('audits')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-sm font-medium text-amber-200 transition hover:bg-amber-500/25"
              >
                <Bot className="h-4 w-4" />
                Arena: Audita al Agente IA
              </button>
              <button
                type="button"
                onClick={() => onNavigate('sm2')}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-400/40 bg-violet-500/15 px-4 py-2.5 text-sm font-medium text-violet-200 transition hover:bg-violet-500/25"
              >
                <Brain className="h-4 w-4" />
                Repaso SM-2 ({dueCardsCount} pendientes)
              </button>
            </div>
          </div>

          {/* Progress Ring / Stats Card */}
          <div className="grid shrink-0 grid-cols-2 gap-3 sm:w-72">
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
              <div className="text-[11px] uppercase tracking-wide text-slate-400">Avance Global</div>
              <div className="mt-1 font-mono text-2xl font-bold text-cyan-300">{overallPct}%</div>
              <div className="mt-1 text-[11px] text-slate-400">
                {completedPhases}/{totalPhases} fases
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
              <div className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-400">
                <Flame className="h-3.5 w-3.5 text-amber-400" /> Racha
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-300">
                {progress.streakDays}d
              </div>
              <div className="mt-1 text-[11px] text-slate-400">Constancia activa</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
              <div className="text-[11px] uppercase tracking-wide text-slate-400">Auditorías IA</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-300">
                {auditsCompleted}/8
              </div>
              <div className="mt-1 text-[11px] text-slate-400">PRs revisados</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
              <div className="text-[11px] uppercase tracking-wide text-slate-400">Pruebas</div>
              <div className="mt-1 font-mono text-2xl font-bold text-violet-300">
                {quizzesCompleted}/8
              </div>
              <div className="mt-1 text-[11px] text-slate-400">Active Recall</div>
            </div>
          </div>
        </div>
      </section>

      {/* SM-2 Quick Callout if empty or due */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/70 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-violet-500/40 bg-violet-500/15 text-violet-300">
            <Brain className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-white">
              Mazo de Repetición Espaciada SM-2 ({enrolledCards.length}/{ALL_FLASHCARDS.length} tarjetas activas)
            </div>
            <p className="text-xs text-slate-400">
              {enrolledCards.length === 0
                ? 'Activa todas las tarjetas ahora o ve añadiéndolas al finalizar cada módulo para vencer la curva del olvido.'
                : dueCardsCount > 0
                  ? `Tienes ${dueCardsCount} tarjetas listas para repasar hoy.`
                  : '¡Estás al día! Todas tus tarjetas están programadas para futuros intervalos óptimos.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {enrolledCards.length < ALL_FLASHCARDS.length && (
            <button
              type="button"
              onClick={onEnrollAllCards}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-400/50"
            >
              Activar las {ALL_FLASHCARDS.length} tarjetas
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('sm2')}
            className="rounded-lg border border-violet-400/50 bg-violet-500/20 px-3.5 py-1.5 text-xs font-semibold text-violet-100 hover:bg-violet-500/30"
          >
            Ir a Repaso SM-2
          </button>
        </div>
      </section>

      {/* 8-Module Curriculum Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-white">Ruta Curricular Completa (8 Módulos + 8 Labs 3D)</h2>
            <p className="text-xs text-slate-400">
              Currículo en espiral: cada módulo construye sobre los anteriores hasta culminar en DDD, Macro-Arquitectura y el framework S.C.A.L.E.-D.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500/50 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" /> Respaldar JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500/50 hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" /> Importar JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {COURSE_MODULES.map((m) => {
            const doneCount = progress.completedPhases[m.id]?.length ?? 0;
            const pct = Math.round((doneCount / 5) * 100);
            const quiz = progress.quizScores[m.id];
            const audit = progress.auditScores[m.id];

            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectModule(m.id)}
                className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/75 p-5 text-left transition hover:border-cyan-500/50 hover:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded px-2 py-0.5 font-mono text-[11px] font-bold"
                        style={{
                          backgroundColor: `${m.accentHex}22`,
                          color: m.accentHex,
                        }}
                      >
                        0{m.number}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">{m.level}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-cyan-400">
                      <Box className="h-3 w-3" /> Lab 3D
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-base font-bold text-white group-hover:text-cyan-200">
                    {m.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{m.subtitle}</p>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-slate-800/80 pt-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-3 text-slate-400">
                      <span>{m.sourceIds.length} fuentes</span>
                      {audit?.submitted && (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> Audit {audit.score}/{audit.totalReal}
                        </span>
                      )}
                      {quiz && (
                        <span className="inline-flex items-center gap-1 text-violet-300">
                          Quiz {quiz.bestScore}/{quiz.total}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-slate-300">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: m.accentHex }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom Pedagogy & Verifiable Sources Shortcut */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex items-center gap-3">
          <BookMarked className="h-5 w-5 text-cyan-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">
              Fuentes Primarias Verificables, Ciencia Cognitiva y Agent Skills
            </h3>
            <p className="text-xs text-slate-400">
              Explora los 26 papers/RFCs/libros verificados y las open-source Agent Skills (Three.js/R3F e Instructional Design) usadas para construir este curso.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('sources')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-white"
        >
          Ver Fuentes & Metodología
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </section>
    </div>
  );
};
