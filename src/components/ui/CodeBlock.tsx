import React, { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';

interface CodeBlockProps {
  title?: string;
  language: string;
  caption?: string;
  code: string;
  tone?: 'default' | 'danger' | 'success';
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
  title,
  language,
  caption,
  code,
  tone = 'default',
}) => {
  const [copied, setCopied] = useState(false);

  const borderClass =
    tone === 'danger'
      ? 'border-rose-500/40'
      : tone === 'success'
        ? 'border-emerald-500/40'
        : 'border-slate-800';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  return (
    <div className={`code-block-terminal overflow-hidden rounded-xl border ${borderClass} bg-[#0b1120]`}>
      <div className="code-block-header flex items-center justify-between border-b border-slate-800/90 bg-slate-900/80 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 text-cyan-400" />
          {title && <span className="code-block-title text-xs font-semibold text-slate-200">{title}</span>}
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-400">
            {language}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] text-slate-300 transition hover:text-white"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
      {caption && (
        <div className="code-block-caption border-t border-slate-800/80 bg-slate-900/40 px-4 py-2 text-xs text-slate-400">
          {caption}
        </div>
      )}
    </div>
  );
};
