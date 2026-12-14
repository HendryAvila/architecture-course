import React, { useState } from 'react';
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  Compass,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  Sparkles,
} from 'lucide-react';
import { FormulaSpec } from '../../types/course';
import { MathFormula, normalizeLatexSymbol } from '../ui/MathFormula';
import { CALCULATOR_SUPPORTED_IDS, FormulaMiniCalculator } from './FormulaMiniCalculator';

interface FormulaExplainerCardProps {
  formula: FormulaSpec;
}

export const FormulaExplainerCard: React.FC<FormulaExplainerCardProps> = ({ formula }) => {
  const [showCalc, setShowCalc] = useState(false);
  const [showSymbols, setShowSymbols] = useState(false);
  const hasCalc = CALCULATOR_SUPPORTED_IDS.has(formula.id);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      {/* Header + Interactive Calculator CTA */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-violet-300">
          {formula.name}
        </div>
        {hasCalc && (
          <button
            type="button"
            onClick={() => setShowCalc((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
              showCalc
                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            {showCalc ? 'Ocultar calculadora' : 'Probar con tus números'}
          </button>
        )}
      </div>

      {/* Formal KaTeX Equation */}
      <div className="my-3 rounded-lg border border-slate-800 bg-slate-950/80 px-4 py-3">
        <MathFormula latex={formula.latex} />
      </div>

      {/* 1. Plain-Spanish Engineering Translation ("Cómo leerla sin álgebra") */}
      {formula.plainReading ? (
        <div className="rounded-lg border border-sky-500/30 bg-sky-950/25 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
            <MessageSquareText className="h-3.5 w-3.5" />
            <span>Cómo leerla en lenguaje de ingeniería</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{formula.plainReading}</p>
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-slate-300">{formula.meaning}</p>
      )}

      {/* 2. Piece-by-piece Anatomy ("Qué hace cada bloque de la fórmula") */}
      {formula.intuitionParts && formula.intuitionParts.length > 0 && (
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-violet-400" />
            <span>Anatomía: qué hace cada parte</span>
          </div>
          <div
            className={`grid grid-cols-1 gap-2 ${
              formula.intuitionParts.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            {formula.intuitionParts.map((part, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-2.5 text-xs"
              >
                <div className="mb-1 inline-block rounded border border-cyan-500/30 bg-cyan-950/30 px-2 py-0.5 text-cyan-200">
                  <MathFormula latex={part.piece} inline />
                </div>
                <p className="leading-relaxed text-slate-300">{part.role}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Concrete Step-by-Step Real-World Worked Example */}
      {formula.workedExample && (
        <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/65 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <ListChecks className="h-3.5 w-3.5" />
            <span>Ejemplo real paso a paso</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
            {formula.workedExample.scenario}
          </p>

          <div className="mt-2.5 space-y-2">
            {formula.workedExample.steps.map((step, idx) => (
              <div
                key={idx}
                className="rounded-md border border-slate-800/90 bg-slate-900/75 px-3 py-2 text-xs"
              >
                <div className="font-medium text-slate-200">{step.label}</div>
                <div className="mt-1 font-mono text-[11px] font-semibold text-cyan-300">
                  {step.calculation}
                </div>
                {step.takeaway && (
                  <div className="mt-1 text-[11px] leading-relaxed text-slate-400">
                    → {step.takeaway}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-2.5 rounded-md border border-emerald-500/30 bg-emerald-950/25 px-3 py-2 text-xs leading-relaxed text-emerald-100">
            <strong className="text-emerald-300">Conclusión: </strong>
            {formula.workedExample.conclusion}
          </div>
        </div>
      )}

      {/* 4. Interactive Mini-Calculator Playground (expandable) */}
      {hasCalc && showCalc && (
        <div className="mt-3 rounded-lg border border-cyan-500/40 bg-slate-950/80 p-3.5">
          <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
            <Calculator className="h-3.5 w-3.5" />
            <span>Calculadora interactiva · Experimenta con tus propios números</span>
          </div>
          <FormulaMiniCalculator formulaId={formula.id} />
        </div>
      )}

      {/* 5. Mental Shortcut + Practical Insight + Collapsible Formal Variable Legend */}
      <div className="mt-3 space-y-2">
        {formula.mentalShortcut && (
          <div className="flex items-start gap-2 rounded-lg border border-violet-500/30 bg-violet-950/20 px-3 py-2.5 text-xs leading-relaxed text-violet-100">
            <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
            <span>
              <strong className="text-violet-300">Atajo mental (reunión / War Room): </strong>
              {formula.mentalShortcut}
            </span>
          </div>
        )}

        <div className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-950/20 px-3 py-2.5 text-xs leading-relaxed text-emerald-100">
          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            <strong className="text-emerald-300">Implicación práctica: </strong>
            {formula.insight}
          </span>
        </div>

        {/* Collapsible full symbol glossary with clean inline KaTeX rendering */}
        <div>
          <button
            type="button"
            onClick={() => setShowSymbols((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 transition hover:text-cyan-300"
          >
            {showSymbols ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {showSymbols
              ? 'Ocultar glosario formal de símbolos'
              : `Ver glosario de símbolos (${formula.variables.length})`}
          </button>

          {showSymbols && (
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {formula.variables.map((vr) => (
                <div
                  key={vr.symbol}
                  className="rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-xs text-slate-300"
                >
                  <span className="mr-2 inline-block font-semibold text-cyan-300">
                    <MathFormula latex={normalizeLatexSymbol(vr.symbol)} inline />
                  </span>
                  <span>{vr.description}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
