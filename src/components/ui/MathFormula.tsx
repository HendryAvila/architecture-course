import React, { useMemo } from 'react';
import katex from 'katex';

interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  inline?: boolean;
  className?: string;
}

/**
 * Normalizes shorthand multi-letter subscripts like C_prev or \lambda_db
 * so KaTeX renders clean upright subscripts instead of splitting letters.
 */
export function normalizeLatexSymbol(raw: string): string {
  return raw
    .replace(/_([a-zA-Z]{2,})(?![a-zA-Z0-9}])/g, '_{\\text{$1}}')
    .replace(/^At\\text\{-\}Least\\text\{-\}Once$/, '\\text{At-Least-Once}')
    .replace(/^Idempotent\\;Consumer$/, '\\text{Idempotent Consumer}');
}

export const MathFormula: React.FC<MathFormulaProps> = ({
  latex,
  displayMode = true,
  inline = false,
  className = '',
}) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: inline ? false : displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex, displayMode, inline]);

  if (inline) {
    return (
      <span
        className={className}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
