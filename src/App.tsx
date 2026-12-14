import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Brain,
  Bot,
  BookMarked,
  StickyNote,
  Menu,
  X,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import { COURSE_MODULES, ALL_FLASHCARDS, getModuleById } from './data/modules';
import { VERIFIED_SOURCE_LIST } from './data/sources';
import { CourseNote, CourseProgress, ModulePhase } from './types/course';
import {
  enrollCardsInDeck,
  loadProgress,
  markPhaseCompleted,
  saveProgress,
} from './lib/storage';
import { createInitialSm2State, isCardDue, reviewSm2Card, Sm2Quality } from './lib/sm2';
import { buildFlashcardFromNote } from './lib/notes';
import { DashboardView } from './components/views/DashboardView';
import { ModuleView } from './components/course/ModuleView';
import { SpacedRepetitionView } from './components/views/SpacedRepetitionView';
import { AgentAuditArenaView } from './components/views/AgentAuditArenaView';
import { NotesVaultView } from './components/views/NotesVaultView';
import { SourcesAndPedagogyView } from './components/views/SourcesAndPedagogyView';
import { ThemeSwitcher } from './components/ui/ThemeSwitcher';

type AppView = 'dashboard' | 'module' | 'sm2' | 'audits' | 'notes' | 'sources';

export const App: React.FC = () => {
  const [progress, setProgress] = useState<CourseProgress>(() => loadProgress('rate-limiting'));
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [activeModuleId, setActiveModuleId] = useState<string>(
    progress.lastVisitedModuleId || 'rate-limiting'
  );
  const [targetPhase, setTargetPhase] = useState<ModulePhase>('foundations');
  const [phaseJumpKey, setPhaseJumpKey] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const activeModule = getModuleById(activeModuleId);
  const activeModIdx = COURSE_MODULES.findIndex((m) => m.id === activeModule.id);

  const dueCount = Object.values(progress.sm2Deck).filter((c) => isCardDue(c)).length;

  const handleSelectModule = (moduleId: string, phase: ModulePhase = 'foundations') => {
    setActiveModuleId(moduleId);
    setTargetPhase(phase);
    setPhaseJumpKey((k) => k + 1);
    setActiveView('module');
    setSidebarOpen(false);
    setProgress((prev) => ({ ...prev, lastVisitedModuleId: moduleId }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompletePhase = (moduleId: string, phase: ModulePhase) => {
    setProgress((prev) => markPhaseCompleted(prev, moduleId, phase));
  };

  const handleCompletePoe = (poeId: string) => {
    setProgress((prev) => ({
      ...prev,
      poeCompleted: { ...prev.poeCompleted, [poeId]: true },
    }));
  };

  const handleSubmitAudit = (
    moduleId: string,
    result: { score: number; totalReal: number; selectedIds: string[]; submitted: boolean }
  ) => {
    setProgress((prev) => ({
      ...prev,
      auditScores: { ...prev.auditScores, [moduleId]: result },
    }));
  };

  const handleSaveQuiz = (
    moduleId: string,
    score: number,
    total: number,
    answered: Record<string, number>
  ) => {
    setProgress((prev) => {
      const prevBest = prev.quizScores[moduleId]?.bestScore ?? 0;
      return {
        ...prev,
        quizScores: {
          ...prev.quizScores,
          [moduleId]: { score, total, bestScore: Math.max(prevBest, score), answered },
        },
      };
    });
  };

  const handleEnrollFlashcards = (cardIds: string[]) => {
    setProgress((prev) => enrollCardsInDeck(prev, cardIds));
  };

  const handleReviewCard = (cardId: string, quality: Sm2Quality) => {
    setProgress((prev) => {
      const existing = prev.sm2Deck[cardId] ?? createInitialSm2State(cardId);
      const updated = reviewSm2Card(existing, quality);
      return {
        ...prev,
        sm2Deck: { ...prev.sm2Deck, [cardId]: updated },
      };
    });
  };

  // Synchronized Notes Handlers
  const handleSaveNote = (note: CourseNote) => {
    setProgress((prev) => {
      const exists = prev.notes.some((n) => n.id === note.id);
      const nextNotes = exists
        ? prev.notes.map((n) => (n.id === note.id ? note : n))
        : [note, ...prev.notes];

      // If this note was already promoted to SM-2, keep the flashcard back in sync!
      const nextCustomCards = note.promotedCardId
        ? prev.customFlashcards.map((c) =>
            c.id === note.promotedCardId ? buildFlashcardFromNote(note) : c
          )
        : prev.customFlashcards;

      return { ...prev, notes: nextNotes, customFlashcards: nextCustomCards };
    });
  };

  const handleDeleteNote = (noteId: string) => {
    setProgress((prev) => {
      const target = prev.notes.find((n) => n.id === noteId);
      const nextNotes = prev.notes.filter((n) => n.id !== noteId);
      let nextCustom = prev.customFlashcards;
      let nextDeck = prev.sm2Deck;
      if (target?.promotedCardId) {
        nextCustom = prev.customFlashcards.filter((c) => c.id !== target.promotedCardId);
        const cloned = { ...prev.sm2Deck };
        delete cloned[target.promotedCardId];
        nextDeck = cloned;
      }
      return { ...prev, notes: nextNotes, customFlashcards: nextCustom, sm2Deck: nextDeck };
    });
  };

  const handleTogglePinNote = (noteId: string) => {
    setProgress((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === noteId ? { ...n, pinned: !n.pinned } : n)),
    }));
  };

  const handlePromoteNoteToSm2 = (note: CourseNote) => {
    const card = buildFlashcardFromNote(note);
    setProgress((prev) => {
      const alreadyCustom = prev.customFlashcards.some((c) => c.id === card.id);
      const nextCustom = alreadyCustom
        ? prev.customFlashcards
        : [card, ...prev.customFlashcards];
      const nextNotes = prev.notes.map((n) =>
        n.id === note.id ? { ...n, promotedCardId: card.id } : n
      );
      const nextDeck = prev.sm2Deck[card.id]
        ? prev.sm2Deck
        : { ...prev.sm2Deck, [card.id]: createInitialSm2State(card.id) };

      return {
        ...prev,
        notes: nextNotes,
        customFlashcards: nextCustom,
        sm2Deck: nextDeck,
      };
    });
  };

  const handleGoNextModule = () => {
    if (activeModIdx >= 0 && activeModIdx < COURSE_MODULES.length - 1) {
      handleSelectModule(COURSE_MODULES[activeModIdx + 1].id, 'foundations');
    }
  };

  const allEnrollableIds = [
    ...progress.customFlashcards.map((c) => c.id),
    ...ALL_FLASHCARDS.map((f) => f.id),
  ];

  return (
    <div className="bg-observatory-grid flex min-h-screen bg-[#080c15] text-slate-100">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Observatory Navigation Rail */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-800/90 bg-[#070b13]/95 backdrop-blur-md transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-4">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/50 bg-cyan-500/15 text-cyan-300">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display text-sm font-bold leading-tight text-white">
                SysDesign 3D
              </div>
              <div className="font-mono text-[10px] text-slate-400">
                Track Experto · 10 Labs 3D
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {/* Core Views */}
          <div className="space-y-1">
            {(
              [
                ['dashboard', 'Panel de Maestría', LayoutDashboard, null],
                ['notes', 'Cuaderno & Notas', StickyNote, String(progress.notes.length)],
                ['audits', 'Audita al Agente IA', Bot, String(COURSE_MODULES.length)],
                ['sm2', 'Repaso Espaciado SM-2', Brain, dueCount > 0 ? String(dueCount) : null],
                ['sources', 'Docs & Pedagogía', BookMarked, String(VERIFIED_SOURCE_LIST.length)],
              ] as const
            ).map(([id, label, Icon, badge]) => {
              const active = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNavigate(id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition ${
                    active
                      ? 'border border-cyan-400/40 bg-cyan-500/15 text-cyan-100'
                      : 'border border-transparent text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={`h-4 w-4 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                    {label}
                  </span>
                  {badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                        id === 'sm2'
                          ? 'bg-amber-500/20 text-amber-300'
                          : id === 'notes' && progress.notes.length > 0
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 10 Curriculum Modules */}
          <div>
            <div className="mb-2 px-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Módulos ({COURSE_MODULES.length} Labs 3D)
            </div>
            <div className="space-y-1">
              {COURSE_MODULES.map((m) => {
                const active = activeView === 'module' && activeModuleId === m.id;
                const doneCount = progress.completedPhases[m.id]?.length ?? 0;
                const noteCount = progress.notes.filter((n) => n.moduleId === m.id).length;
                const fullDone = doneCount === 5;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectModule(m.id)}
                    className={`group flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition ${
                      active
                        ? 'border-cyan-400/40 bg-slate-900 text-white'
                        : 'border-transparent text-slate-400 hover:bg-slate-900/70 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[10px] font-bold"
                      style={{
                        backgroundColor: active ? `${m.accentHex}33` : 'rgba(148,163,184,0.14)',
                        color: active ? m.accentHex : '#94a3b8',
                      }}
                    >
                      {m.number}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium">{m.title}</div>
                      <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] text-slate-500">
                        <span>
                          {doneCount}/5{noteCount > 0 ? ` · ${noteCount}✎` : ''}
                        </span>
                        {fullDone && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* 5-Theme Switcher Docked in Sidebar */}
        <div className="border-t border-slate-800/90 px-3.5 py-3">
          <ThemeSwitcher compact />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-800 bg-[#080c15]/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <Menu className="h-4 w-4" /> Menú
          </button>
          <span className="font-display text-sm font-bold text-white">SysDesign 3D</span>
          <button
            type="button"
            onClick={() => handleNavigate('notes')}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 font-mono text-[11px] text-cyan-200"
          >
            Notas: {progress.notes.length}
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          {activeView === 'dashboard' && (
            <DashboardView
              progress={progress}
              onSelectModule={handleSelectModule}
              onNavigate={handleNavigate}
              onImportProgress={(imported) => setProgress(imported)}
              onEnrollAllCards={() => handleEnrollFlashcards(allEnrollableIds)}
            />
          )}

          {activeView === 'module' && (
            <ModuleView
              module={activeModule}
              initialPhase={targetPhase}
              phaseJumpKey={phaseJumpKey}
              progress={progress}
              hasNextModule={activeModIdx < COURSE_MODULES.length - 1}
              onCompletePhase={handleCompletePhase}
              onCompletePoe={handleCompletePoe}
              onSubmitAudit={handleSubmitAudit}
              onSaveQuiz={handleSaveQuiz}
              onEnrollFlashcards={handleEnrollFlashcards}
              onSaveNote={handleSaveNote}
              onDeleteNote={handleDeleteNote}
              onTogglePinNote={handleTogglePinNote}
              onPromoteNoteToSm2={handlePromoteNoteToSm2}
              onOpenFullVault={() => handleNavigate('notes')}
              onGoNextModule={handleGoNextModule}
            />
          )}

          {activeView === 'notes' && (
            <NotesVaultView
              notes={progress.notes}
              onSaveNote={handleSaveNote}
              onDeleteNote={handleDeleteNote}
              onTogglePin={handleTogglePinNote}
              onPromoteToSm2={handlePromoteNoteToSm2}
              onJumpToModulePhase={(modId, ph) => handleSelectModule(modId, ph)}
            />
          )}

          {activeView === 'sm2' && (
            <SpacedRepetitionView
              progress={progress}
              onReviewCard={handleReviewCard}
              onEnrollAllCards={() => handleEnrollFlashcards(allEnrollableIds)}
              onJumpToModulePhase={(modId, ph) => handleSelectModule(modId, ph)}
            />
          )}

          {activeView === 'audits' && (
            <AgentAuditArenaView
              progress={progress}
              onSubmitAudit={handleSubmitAudit}
              onJumpToModulePhase={(modId, ph) => handleSelectModule(modId, ph)}
            />
          )}

          {activeView === 'sources' && <SourcesAndPedagogyView />}
        </main>
      </div>
    </div>
  );
};

export default App;
