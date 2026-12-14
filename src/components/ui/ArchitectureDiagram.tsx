import React, { useState } from 'react';
import { ArrowRight, Layers, Info } from 'lucide-react';
import { DiagramNode, VisualBlueprint } from '../../types/course';

const TONE_NODE_CLASSES: Record<DiagramNode['tone'], string> = {
  cyan: 'border-cyan-500/50 bg-cyan-500/10 text-cyan-200',
  emerald: 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200',
  amber: 'border-amber-500/50 bg-amber-500/10 text-amber-200',
  rose: 'border-rose-500/50 bg-rose-500/10 text-rose-200',
  violet: 'border-violet-500/50 bg-violet-500/10 text-violet-200',
  slate: 'border-slate-700 bg-slate-950/70 text-slate-200',
};

export const ArchitectureDiagram: React.FC<{ blueprint: VisualBlueprint }> = ({ blueprint }) => {
  const [selectedId, setSelectedId] = useState<string>(blueprint.nodes[0]?.id ?? '');
  const selected = blueprint.nodes.find((n) => n.id === selectedId) ?? blueprint.nodes[0];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
            <Layers className="h-3.5 w-3.5" />
            <span>Diagrama Visual Interactivo · Haz clic en cada componente</span>
          </div>
          <h3 className="mt-1 text-base font-semibold text-white">{blueprint.title}</h3>
          <p className="text-xs text-slate-400">{blueprint.caption}</p>
        </div>
      </div>

      {/* Interactive Node-Flow Architecture Grid */}
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800/90 bg-slate-950/60 p-4">
        <div
          className={
            blueprint.layout === 'layered'
              ? 'flex flex-col gap-2.5'
              : 'flex flex-wrap items-center justify-center gap-2.5'
          }
        >
          {blueprint.nodes.map((node, idx) => {
            const active = node.id === selected?.id;
            const outgoing = blueprint.edges.find((e) => e.from === node.id);

            return (
              <React.Fragment key={node.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(node.id)}
                  className={`relative rounded-xl border px-3.5 py-2.5 text-left transition ${
                    TONE_NODE_CLASSES[node.tone]
                  } ${active ? 'ring-2 ring-cyan-400/70' : 'opacity-90 hover:opacity-100'} ${
                    blueprint.layout === 'layered' ? 'w-full' : 'min-w-[140px] max-w-[195px]'
                  }`}
                >
                  <div className="font-mono text-xs font-bold">{node.label}</div>
                  {node.sublabel && (
                    <div className="mt-0.5 text-[10px] opacity-80">{node.sublabel}</div>
                  )}
                </button>

                {idx < blueprint.nodes.length - 1 && outgoing && blueprint.layout !== 'layered' && (
                  <div className="flex flex-col items-center px-1 text-center">
                    <span className="max-w-[96px] font-mono text-[9px] text-slate-400">
                      {outgoing.label}
                    </span>
                    <ArrowRight
                      className={`h-4 w-4 ${
                        outgoing.tone === 'rose'
                          ? 'text-rose-400'
                          : outgoing.tone === 'amber'
                            ? 'text-amber-400'
                            : outgoing.tone === 'emerald'
                              ? 'text-emerald-400'
                              : 'text-cyan-400'
                      }`}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Edge Legend when layered or extra cross-edges exist */}
        {blueprint.edges.length > 0 && blueprint.layout === 'layered' && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-800/80 pt-3">
            {blueprint.edges.map((e, idx) => (
              <span
                key={idx}
                className="rounded border border-slate-800 bg-slate-900/80 px-2 py-0.5 font-mono text-[10px] text-slate-300"
              >
                {e.from} → {e.to}: <strong className="text-cyan-300">{e.label}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Selected Node Deep Inspection Box */}
      {selected && (
        <div className="mt-3 rounded-lg border border-cyan-500/30 bg-cyan-950/20 p-3.5 text-xs leading-relaxed text-slate-200">
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-cyan-300">
            <Info className="h-3.5 w-3.5" />
            <span>Inspección: {selected.label}</span>
          </div>
          <p className="mt-1">{selected.detail}</p>
        </div>
      )}

      <div className="mt-3 rounded-lg border border-emerald-500/25 bg-emerald-950/15 px-3.5 py-2.5 text-xs text-emerald-100">
        <strong className="text-emerald-300">Clave del plano visual: </strong>
        {blueprint.keyTakeaway}
      </div>
    </div>
  );
};
