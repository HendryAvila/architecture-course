import React from 'react';
import { Palette } from 'lucide-react';
import { THEME_LIST, useTheme } from '../../context/ThemeContext';

export const ThemeSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { themeId, setThemeId } = useTheme();

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        <Palette className="h-3.5 w-3.5 text-cyan-400" />
        <span>Tema Visual (UI + 3D)</span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {THEME_LIST.map((t) => {
          const active = t.id === themeId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setThemeId(t.id)}
              title={`${t.name}: ${t.description}`}
              aria-label={`Cambiar tema a ${t.name}`}
              className={`group flex flex-col items-center gap-1 rounded-lg border px-1 py-1.5 transition ${
                active
                  ? 'border-cyan-400 bg-cyan-500/15 ring-1 ring-cyan-400/40'
                  : 'border-slate-800 bg-slate-900/60 hover:border-slate-600'
              }`}
            >
              <span className="flex h-4 w-7 overflow-hidden rounded border border-slate-500/40">
                <span className="h-full w-1/2" style={{ backgroundColor: t.swatches[0] }} />
                <span className="h-full w-1/4" style={{ backgroundColor: t.swatches[1] }} />
                <span className="h-full w-1/4" style={{ backgroundColor: t.swatches[2] }} />
              </span>
              <span className="max-w-full truncate text-[9px] font-medium text-slate-300">
                {t.id === 'light-soft' ? 'Soft' : t.shortName}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
