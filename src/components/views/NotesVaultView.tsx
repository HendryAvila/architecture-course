import React, { useMemo, useState } from 'react';
import {
  StickyNote,
  Search,
  Download,
  Pin,
  Sparkles,
  CheckCircle2,
  Trash2,
  ArrowUpRight,
  Bot,
  Plus,
} from 'lucide-react';
import { CourseNote, ModulePhase, NoteCategory } from '../../types/course';
import { COURSE_MODULES } from '../../data/modules';
import {
  createNoteId,
  exportNotesToMarkdown,
  NOTE_CATEGORY_META,
  PHASE_LABELS_ES,
} from '../../lib/notes';

interface NotesVaultViewProps {
  notes: CourseNote[];
  onSaveNote: (note: CourseNote) => void;
  onDeleteNote: (noteId: string) => void;
  onTogglePin: (noteId: string) => void;
  onPromoteToSm2: (note: CourseNote) => void;
  onJumpToModulePhase: (moduleId: string, phase: ModulePhase) => void;
}

export const NotesVaultView: React.FC<NotesVaultViewProps> = ({
  notes,
  onSaveNote,
  onDeleteNote,
  onTogglePin,
  onPromoteToSm2,
  onJumpToModulePhase,
}) => {
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<NoteCategory | 'all'>('all');
  const [pinnedOnly, setPinnedOnly] = useState(false);

  // Quick note composer right inside Vault
  const [showComposer, setShowComposer] = useState(false);
  const [newModId, setNewModId] = useState(COURSE_MODULES[0].id);
  const [newPhase, setNewPhase] = useState<ModulePhase>('deepdive');
  const [newCat, setNewCat] = useState<NoteCategory>('insight');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => (moduleFilter === 'all' ? true : n.moduleId === moduleFilter))
      .filter((n) => (catFilter === 'all' ? true : n.category === catFilter))
      .filter((n) => (!pinnedOnly ? true : n.pinned))
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)) ||
          (n.anchorLabel ?? '').toLowerCase().includes(q)
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [notes, query, moduleFilter, catFilter, pinnedOnly]);

  const aiRuleCount = notes.filter((n) => n.category === 'ai-audit-rule').length;
  const sm2Count = notes.filter((n) => Boolean(n.promotedCardId)).length;
  const workCount = notes.filter((n) => n.category === 'work-application').length;

  const handleExportMd = () => {
    const md = exportNotesToMarkdown(notes);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `playbook-arquitectura-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    const now = Date.now();
    onSaveNote({
      id: createNoteId(),
      title: newTitle.trim(),
      content: newContent.trim(),
      category: newCat,
      moduleId: newModId,
      phase: newPhase,
      tags: [],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    });
    setNewTitle('');
    setNewContent('');
    setShowComposer(false);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      {/* Header */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
              <StickyNote className="h-4 w-4" />
              <span>Knowledge Vault · Notas Sincronizadas con el Curso</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-bold text-white">
              Cuaderno Arquitectónico & Playbook Personal
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400">
              Cada nota queda enlazada al <strong>módulo y fase exactos</strong> donde la escribiste. Puedes saltar de vuelta al laboratorio o lección en 1 clic, convertir cualquier nota en <strong>tarjeta SM-2</strong> para repasarla con repetición espaciada, y tus notas de tipo <strong>Regla IA</strong> aparecen automáticamente en la Arena de Auditoría.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowComposer((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3.5 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
            >
              <Plus className="h-3.5 w-3.5" /> Nueva Nota
            </button>
            <button
              type="button"
              onClick={handleExportMd}
              disabled={notes.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" /> Exportar Markdown (.md)
            </button>
          </div>
        </div>

        {/* Vault Stats */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="text-[11px] uppercase text-slate-400">Total Notas</div>
            <div className="mt-0.5 font-mono text-2xl font-bold text-cyan-300">{notes.length}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="text-[11px] uppercase text-slate-400">En Mazo SM-2</div>
            <div className="mt-0.5 font-mono text-2xl font-bold text-violet-300">{sm2Count}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="flex items-center gap-1 text-[11px] uppercase text-slate-400">
              <Bot className="h-3 w-3 text-amber-400" /> Reglas Auditoría IA
            </div>
            <div className="mt-0.5 font-mono text-2xl font-bold text-amber-300">{aiRuleCount}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="text-[11px] uppercase text-slate-400">Aplicación Trabajo</div>
            <div className="mt-0.5 font-mono text-2xl font-bold text-emerald-300">{workCount}</div>
          </div>
        </div>
      </div>

      {/* Optional Quick Composer */}
      {showComposer && (
        <form
          onSubmit={handleQuickAdd}
          className="space-y-3 rounded-xl border border-cyan-500/40 bg-slate-900/85 p-5"
        >
          <div className="text-sm font-semibold text-white">Crear nota vinculada a un módulo y fase</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              value={newModId}
              onChange={(e) => setNewModId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-200"
            >
              {COURSE_MODULES.map((m) => (
                <option key={m.id} value={m.id}>
                  Módulo {String(m.number).padStart(2, '0')}: {m.title}
                </option>
              ))}
            </select>
            <select
              value={newPhase}
              onChange={(e) => setNewPhase(e.target.value as ModulePhase)}
              className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-200"
            >
              {(Object.keys(PHASE_LABELS_ES) as ModulePhase[]).map((ph) => (
                <option key={ph} value={ph}>
                  {PHASE_LABELS_ES[ph]}
                </option>
              ))}
            </select>
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as NoteCategory)}
              className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-200"
            >
              {(Object.keys(NOTE_CATEGORY_META) as NoteCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {NOTE_CATEGORY_META[cat].label}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Título de la nota..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100"
          />
          <textarea
            rows={3}
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder={NOTE_CATEGORY_META[newCat].placeholder}
            className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!newTitle.trim() || !newContent.trim()}
              className="rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-4 py-1.5 text-xs font-semibold text-cyan-100 disabled:opacity-40"
            >
              Guardar en Cuaderno
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar en tus notas, tags o anclas..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950/80 py-1.5 pl-8 pr-3 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-200"
        >
          <option value="all">Todos los módulos</option>
          {COURSE_MODULES.map((m) => (
            <option key={m.id} value={m.id}>
              Módulo {String(m.number).padStart(2, '0')}: {m.title.split(',')[0]}
            </option>
          ))}
        </select>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as NoteCategory | 'all')}
          className="rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-200"
        >
          <option value="all">Todos los tipos</option>
          {(Object.keys(NOTE_CATEGORY_META) as NoteCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {NOTE_CATEGORY_META[cat].short}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setPinnedOnly((p) => !p)}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ${
            pinnedOnly
              ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
              : 'border-slate-700 bg-slate-950/60 text-slate-400'
          }`}
        >
          <Pin className="h-3.5 w-3.5" /> Fijadas
        </button>
      </div>

      {/* Notes Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center">
          <StickyNote className="mx-auto h-9 w-9 text-cyan-400" />
          <h2 className="mt-3 text-base font-semibold text-white">
            {notes.length === 0 ? 'Tu Cuaderno Arquitectónico está listo' : 'Sin coincidencias con los filtros'}
          </h2>
          <p className="mx-auto mt-1 max-w-lg text-xs text-slate-400">
            Mientras estudies cualquier módulo o laboratorio 3D, pulsa el botón <strong>"Mis Notas"</strong> para capturar aprendizajes vinculados directamente a esa fase, promoverlos a tarjetas SM-2 y construir tu propio playbook de revisión.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((n) => {
            const mod = COURSE_MODULES.find((m) => m.id === n.moduleId);
            const meta = NOTE_CATEGORY_META[n.category];
            return (
              <div
                key={n.id}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  n.pinned
                    ? 'border-amber-500/45 bg-slate-900/90'
                    : 'border-slate-800 bg-slate-900/75'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${meta.toneClass}`}>
                      {meta.short}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onTogglePin(n.id)}
                        className={`rounded p-1 ${n.pinned ? 'text-amber-400' : 'text-slate-500 hover:text-slate-200'}`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        className="rounded p-1 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="mt-2.5 text-sm font-bold text-white">{n.title}</h3>
                  {n.anchorLabel && (
                    <div className="mt-0.5 font-mono text-[10px] text-cyan-400">
                      Ancla: {n.anchorLabel}
                    </div>
                  )}
                  <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                    {n.content}
                  </p>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-slate-800/80 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onJumpToModulePhase(n.moduleId, n.phase)}
                      className="inline-flex items-center gap-1 rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-[10px] font-medium text-cyan-200 hover:bg-cyan-500/20"
                    >
                      Ir a M{String(mod?.number ?? 1).padStart(2, '0')} · {PHASE_LABELS_ES[n.phase]}
                      <ArrowUpRight className="h-3 w-3" />
                    </button>

                    {n.promotedCardId ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Activa en SM-2
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPromoteToSm2(n)}
                        className="inline-flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 text-[10px] font-semibold text-violet-200 hover:bg-violet-500/25"
                      >
                        <Sparkles className="h-3 w-3" /> Enviar a SM-2
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
