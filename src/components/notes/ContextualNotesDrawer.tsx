import React, { useState } from 'react';
import {
  StickyNote,
  Plus,
  Pin,
  Trash2,
  Sparkles,
  CheckCircle2,
  X,
  ArrowUpRight,
  Edit3,
  BookOpen,
} from 'lucide-react';
import { CourseNote, ModulePhase, NoteCategory } from '../../types/course';
import {
  createNoteId,
  NOTE_CATEGORY_META,
  PHASE_LABELS_ES,
} from '../../lib/notes';

interface ContextualNotesDrawerProps {
  open: boolean;
  onClose: () => void;
  moduleId: string;
  moduleNumber: number;
  moduleTitle: string;
  currentPhase: ModulePhase;
  notes: CourseNote[];
  onSaveNote: (note: CourseNote) => void;
  onDeleteNote: (noteId: string) => void;
  onTogglePin: (noteId: string) => void;
  onPromoteToSm2: (note: CourseNote, customQuestion?: string) => void;
  onJumpToPhase: (phase: ModulePhase) => void;
  onOpenFullVault: () => void;
}

const TEMPLATES: { label: string; category: NoteCategory; title: string; body: string }[] = [
  {
    label: 'Plantilla Feynman',
    category: 'insight',
    title: 'Resumen con mis palabras: ',
    body: '• Mecanismo clave:\n• Trade-off que no debo olvidar:\n• Cuándo NO usarlo:',
  },
  {
    label: 'Aplicar a mi trabajo',
    category: 'work-application',
    title: 'Aplicar en mi proyecto: ',
    body: '• Servicio/tabla actual afectado:\n• Riesgo actual en producción:\n• Cambio concreto propuesto:',
  },
  {
    label: 'Regla Auditoría IA',
    category: 'ai-audit-rule',
    title: 'Revisar en PRs de agentes: ',
    body: '• Señal de alerta en código IA:\n• Qué falla en producción si pasa:\n• Corrección estándar obligatoria:',
  },
];

export const ContextualNotesDrawer: React.FC<ContextualNotesDrawerProps> = ({
  open,
  onClose,
  moduleId,
  moduleNumber,
  moduleTitle,
  currentPhase,
  notes,
  onSaveNote,
  onDeleteNote,
  onTogglePin,
  onPromoteToSm2,
  onJumpToPhase,
  onOpenFullVault,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<NoteCategory>('insight');
  const [anchorLabel, setAnchorLabel] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [filterPhaseOnly, setFilterPhaseOnly] = useState(false);

  if (!open) return null;

  const moduleNotes = notes
    .filter((n) => n.moduleId === moduleId)
    .filter((n) => (!filterPhaseOnly ? true : n.phase === currentPhase))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setCategory('insight');
    setAnchorLabel('');
    setTagsRaw('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const existing = editingId ? notes.find((n) => n.id === editingId) : undefined;
    const now = Date.now();
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
      .filter(Boolean);

    const note: CourseNote = {
      id: existing?.id ?? createNoteId(),
      title: title.trim(),
      content: content.trim(),
      category,
      moduleId,
      phase: existing?.phase ?? currentPhase,
      anchorLabel: anchorLabel.trim() || undefined,
      tags,
      pinned: existing?.pinned ?? false,
      promotedCardId: existing?.promotedCardId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    onSaveNote(note);
    resetForm();
  };

  const startEdit = (n: CourseNote) => {
    setEditingId(n.id);
    setTitle(n.title);
    setContent(n.content);
    setCategory(n.category);
    setAnchorLabel(n.anchorLabel ?? '');
    setTagsRaw(n.tags.join(', '));
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-800 bg-[#080c15] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
              <StickyNote className="h-3.5 w-3.5" />
              <span>Notas Vinculadas · Módulo {String(moduleNumber).padStart(2, '0')}</span>
            </div>
            <h2 className="mt-0.5 line-clamp-1 text-sm font-bold text-white">{moduleTitle}</h2>
            <p className="text-[11px] text-slate-400">
              Fase activa: <strong className="text-cyan-300">{PHASE_LABELS_ES[currentPhase]}</strong>
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenFullVault}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-500/50 hover:text-white"
              title="Abrir Cuaderno completo de todos los módulos"
            >
              <BookOpen className="h-3 w-3" /> Cuaderno
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de notas"
              className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Quick Editor */}
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">
                {editingId ? 'Editando nota vinculada' : 'Nueva nota sincronizada'}
              </span>
              <div className="flex flex-wrap gap-1">
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setCategory(tpl.category);
                      if (!title) setTitle(tpl.title);
                      if (!content) setContent(tpl.body);
                    }}
                    className="rounded border border-slate-700 bg-slate-950/70 px-2 py-0.5 text-[10px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category selector */}
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(NOTE_CATEGORY_META) as NoteCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                    category === cat
                      ? NOTE_CATEGORY_META[cat].toneClass
                      : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {NOTE_CATEGORY_META[cat].short}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título breve de la idea, regla o hallazgo..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />

            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={NOTE_CATEGORY_META[category].placeholder}
              className="w-full resize-y rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={anchorLabel}
                onChange={(e) => setAnchorLabel(e.target.value)}
                placeholder="Subtema / ancla (opcional)"
                className="rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-[11px] text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
              <input
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="Tags: redis, pagos, pr"
                className="rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-[11px] text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[10px] text-slate-400">
                {category === 'ai-audit-rule'
                  ? 'Se sincronizará en tu Playbook de la Arena IA.'
                  : 'Vinculada automáticamente a esta clase y fase.'}
              </span>
              <div className="flex items-center gap-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!title.trim() || !content.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3.5 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {editingId ? 'Actualizar' : 'Guardar Nota'}
                </button>
              </div>
            </div>
          </form>

          {/* Filter toggle */}
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Notas de este módulo ({moduleNotes.length})
            </h3>
            <button
              type="button"
              onClick={() => setFilterPhaseOnly((f) => !f)}
              className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                filterPhaseOnly
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400'
              }`}
            >
              {filterPhaseOnly ? 'Solo esta fase ✓' : 'Mostrando todo el módulo'}
            </button>
          </div>

          {/* Notes List */}
          {moduleNotes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-6 text-center text-xs text-slate-400">
              Aún no tienes notas en {filterPhaseOnly ? 'esta fase' : 'este módulo'}. Captura aquí tus conclusiones de producción o reglas para revisar agentes IA y conviértelas en tarjetas SM-2.
            </div>
          ) : (
            <div className="space-y-3">
              {moduleNotes.map((n) => {
                const meta = NOTE_CATEGORY_META[n.category];
                const samePhase = n.phase === currentPhase;
                return (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3.5 ${
                      n.pinned
                        ? 'border-amber-500/40 bg-slate-900/90'
                        : 'border-slate-800 bg-slate-900/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${meta.toneClass}`}>
                          {meta.short}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (!samePhase) onJumpToPhase(n.phase);
                          }}
                          className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-[9px] ${
                            samePhase
                              ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                              : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:text-cyan-300'
                          }`}
                          title={samePhase ? 'Creada en esta fase' : 'Ir a la fase donde creaste esta nota'}
                        >
                          {PHASE_LABELS_ES[n.phase]}
                          {!samePhase && <ArrowUpRight className="h-2.5 w-2.5" />}
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onTogglePin(n.id)}
                          className={`rounded p-1 ${n.pinned ? 'text-amber-400' : 'text-slate-500 hover:text-slate-200'}`}
                          title="Fijar nota"
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(n)}
                          className="rounded p-1 text-slate-500 hover:text-cyan-300"
                          title="Editar"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(n.id)}
                          className="rounded p-1 text-slate-500 hover:text-rose-400"
                          title="Eliminar"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <h4 className="mt-2 text-xs font-bold text-white">{n.title}</h4>
                    {n.anchorLabel && (
                      <div className="mt-0.5 font-mono text-[10px] text-cyan-400">
                        Ancla: {n.anchorLabel}
                      </div>
                    )}
                    <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {n.content}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                      <div className="flex flex-wrap gap-1">
                        {n.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded bg-slate-950/70 px-1.5 py-0.5 font-mono text-[9px] text-slate-400"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                      {n.promotedCardId ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" /> En mazo SM-2
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPromoteToSm2(n)}
                          className="inline-flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-1 text-[10px] font-semibold text-violet-200 hover:bg-violet-500/25"
                        >
                          <Sparkles className="h-3 w-3" /> Convertir a SM-2
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
