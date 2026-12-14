import { CourseNote, FlashcardSpec, ModulePhase, NoteCategory } from '../types/course';
import { COURSE_MODULES } from '../data/modules';

export const NOTE_CATEGORY_META: Record<
  NoteCategory,
  { label: string; short: string; toneClass: string; placeholder: string }
> = {
  insight: {
    label: 'Insight / Resumen Propio (Feynman)',
    short: 'Insight',
    toneClass: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
    placeholder:
      'Explica el concepto con tus propias palabras como si se lo enseñaras a un compañero en 3 frases...',
  },
  'work-application': {
    label: 'Aplicación a mi Trabajo',
    short: 'Trabajo',
    toneClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    placeholder:
      '¿Qué servicio, base de datos o flujo actual de tu empresa se beneficia de esto y qué riesgo concreto mitiga?',
  },
  'ai-audit-rule': {
    label: 'Regla para Auditar Agentes IA',
    short: 'Regla IA',
    toneClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    placeholder:
      'Ej: "Nunca aprobar middleware Redis sin script Lua atómico ni política fail-open/fail-closed explícita."',
  },
  'lab-observation': {
    label: 'Hallazgo de Simulación 3D',
    short: 'Lab 3D',
    toneClass: 'border-violet-500/40 bg-violet-500/15 text-violet-300',
    placeholder:
      'Anota qué parámetros probaste en el Lab 3D y qué comportamiento contra-intuitivo observaste...',
  },
  question: {
    label: 'Duda / Investigar Después',
    short: 'Duda',
    toneClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    placeholder:
      'Anota la pregunta abierta, edge case o benchmark que quieres profundizar más adelante...',
  },
};

export const PHASE_LABELS_ES: Record<ModulePhase, string> = {
  foundations: '1. Fundamentos & Fórmulas',
  lab3d: '2. Laboratorio 3D & POE',
  deepdive: '3. Profundización & Escenarios',
  audit: '4. Audita al Agente IA',
  quiz: '5. Prueba Active Recall',
};

export function createNoteId(): string {
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Promotes a personal architectural note into a real SuperMemo-2 Active Recall Flashcard
 * linked back to its exact origin module and phase.
 */
export function buildFlashcardFromNote(note: CourseNote, customQuestion?: string): FlashcardSpec {
  const defaultFront =
    note.category === 'ai-audit-rule'
      ? `[Regla IA] ¿Qué debes auditar respecto a: "${note.title}"?`
      : note.category === 'work-application'
        ? `[Aplicación Real] ¿Cómo aplicar "${note.title}" en arquitectura de producción?`
        : `[Tu Nota] Explica y fundamenta: "${note.title}"`;

  return {
    id: `fc-note-${note.id}`,
    moduleId: note.moduleId,
    front: customQuestion?.trim() || defaultFront,
    back: note.content,
    whyItMatters: `Nota personal vinculada a ${PHASE_LABELS_ES[note.phase]}${note.anchorLabel ? ` · ${note.anchorLabel}` : ''}.`,
    tags: Array.from(new Set(['nota-personal', note.category, ...note.tags])),
    sourceNoteId: note.id,
    sourcePhase: note.phase,
  };
}

/**
 * Exports all personal notes grouped cleanly by module as an Obsidian/Notion-ready Markdown Playbook.
 */
export function exportNotesToMarkdown(notes: CourseNote[]): string {
  const header = [
    '# Cuaderno Personal de Arquitectura & Diseño de Sistemas',
    `> Exportado el ${new Date().toISOString().slice(0, 10)} · Total de notas: ${notes.length}`,
    '',
  ];

  if (notes.length === 0) {
    return [...header, '_Aún no hay notas registradas._'].join('\n');
  }

  const sections: string[] = [...header];

  // Dedicated AI Audit Rules Playbook summary at top if any exist
  const aiRules = notes.filter((n) => n.category === 'ai-audit-rule');
  if (aiRules.length > 0) {
    sections.push('## Checklist Personal para Auditar Agentes IA', '');
    for (const rule of aiRules) {
      const mod = COURSE_MODULES.find((m) => m.id === rule.moduleId);
      sections.push(
        `- **${rule.title}** *(Módulo 0${mod?.number ?? '?'} · ${PHASE_LABELS_ES[rule.phase]})*: ${rule.content.replace(/\n+/g, ' ')}`
      );
    }
    sections.push('');
  }

  // Grouped by module
  for (const mod of COURSE_MODULES) {
    const modNotes = notes.filter((n) => n.moduleId === mod.id);
    if (modNotes.length === 0) continue;
    sections.push(`## Módulo ${String(mod.number).padStart(2, '0')}: ${mod.title}`, '');
    for (const n of modNotes) {
      const meta = NOTE_CATEGORY_META[n.category];
      const dateStr = new Date(n.updatedAt).toISOString().slice(0, 10);
      sections.push(`### ${n.pinned ? '📌 ' : ''}${n.title}`);
      sections.push(
        `- **Tipo:** ${meta.label} | **Fase:** ${PHASE_LABELS_ES[n.phase]}${n.anchorLabel ? ` | **Contexto:** ${n.anchorLabel}` : ''} | **Fecha:** ${dateStr}`
      );
      if (n.tags.length > 0) {
        sections.push(`- **Tags:** ${n.tags.map((t) => `\`#${t}\``).join(' ')}`);
      }
      sections.push('', n.content, '');
    }
  }

  return sections.join('\n');
}
