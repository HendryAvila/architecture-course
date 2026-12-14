import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type ThemeId =
  | 'observatory-dark'
  | 'midnight-oled'
  | 'nord-slate'
  | 'light-soft'
  | 'light-crisp';

export interface Theme3DTokens {
  canvasBg: string;
  fogColor: string;
  gridCell: string;
  gridSection: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  dirIntensity: number;
}

export interface ThemeSpec {
  id: ThemeId;
  name: string;
  shortName: string;
  description: string;
  isLight: boolean;
  swatches: [string, string, string]; // bg, surface, accent
  scene3d: Theme3DTokens;
}

export const THEMES: Record<ThemeId, ThemeSpec> = {
  'observatory-dark': {
    id: 'observatory-dark',
    name: 'Observatorio Oscuro',
    shortName: 'Oscuro',
    description: 'Grafito profundo con acentos cian/esmeralda. Balance clásico para estudio técnico.',
    isLight: false,
    swatches: ['#080c15', '#0f172a', '#06b6d4'],
    scene3d: {
      canvasBg: '#060a14',
      fogColor: '#060a14',
      gridCell: '#132038',
      gridSection: '#1e3a5f',
      ambientIntensity: 0.75,
      hemiSky: '#dbeafe',
      hemiGround: '#1e293b',
      hemiIntensity: 1.35,
      dirIntensity: 1.35,
    },
  },
  'midnight-oled': {
    id: 'midnight-oled',
    name: 'Medianoche OLED',
    shortName: 'OLED',
    description: 'Negro profundo de alto contraste para pantallas OLED y sesiones nocturnas.',
    isLight: false,
    swatches: ['#020408', '#0a0f1a', '#22d3ee'],
    scene3d: {
      canvasBg: '#020408',
      fogColor: '#020408',
      gridCell: '#0f1a2e',
      gridSection: '#1d3557',
      ambientIntensity: 0.72,
      hemiSky: '#e0f2fe',
      hemiGround: '#0f172a',
      hemiIntensity: 1.3,
      dirIntensity: 1.4,
    },
  },
  'nord-slate': {
    id: 'nord-slate',
    name: 'Nórdico Suave',
    shortName: 'Nord',
    description: 'Oscuro atenuado de bajo deslumbramiento inspirado en paleta Polar Night.',
    isLight: false,
    swatches: ['#1d2330', '#262f40', '#88c0d0'],
    scene3d: {
      canvasBg: '#19202c',
      fogColor: '#19202c',
      gridCell: '#2b3648',
      gridSection: '#3d4d66',
      ambientIntensity: 0.85,
      hemiSky: '#eceff4',
      hemiGround: '#2e3440',
      hemiIntensity: 1.4,
      dirIntensity: 1.35,
    },
  },
  'light-soft': {
    id: 'light-soft',
    name: 'Light Soft (Papel Cálido)',
    shortName: 'Light Soft',
    description: 'Fondo marfil cálido sin reflejo blanco puro. Reduce fatiga visual en lectura larga.',
    isLight: true,
    swatches: ['#f4efe6', '#fcfaf5', '#0f766e'],
    scene3d: {
      canvasBg: '#ece5d8',
      fogColor: '#ece5d8',
      gridCell: '#d6ccb9',
      gridSection: '#b8aa91',
      ambientIntensity: 1.0,
      hemiSky: '#fffdf7',
      hemiGround: '#cbbca4',
      hemiIntensity: 1.55,
      dirIntensity: 1.45,
    },
  },
  'light-crisp': {
    id: 'light-crisp',
    name: 'Claro Editorial',
    shortName: 'Claro',
    description: 'Blanco limpio de alta nitidez estilo documentación técnica (Stripe / Ciechanowski).',
    isLight: true,
    swatches: ['#f1f5f9', '#ffffff', '#0284c7'],
    scene3d: {
      canvasBg: '#e8eef6',
      fogColor: '#e8eef6',
      gridCell: '#cbd5e1',
      gridSection: '#94a3b8',
      ambientIntensity: 1.05,
      hemiSky: '#ffffff',
      hemiGround: '#cbd5e1',
      hemiIntensity: 1.55,
      dirIntensity: 1.45,
    },
  },
};

export const THEME_LIST: ThemeSpec[] = Object.values(THEMES);

const THEME_STORAGE_KEY = 'sysdesign_mastery_theme_v1';

interface ThemeContextValue {
  themeId: ThemeId;
  theme: ThemeSpec;
  setThemeId: (id: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeId: 'observatory-dark',
  theme: THEMES['observatory-dark'],
  setThemeId: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeId, setThemeIdState] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
      if (saved && saved in THEMES) return saved;
    } catch {
      // ignore
    }
    return 'observatory-dark';
  });

  const theme = THEMES[themeId];

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = themeId;
    if (theme.isLight) {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeId);
    } catch {
      // ignore
    }
  }, [themeId, theme.isLight]);

  const value = useMemo(
    () => ({
      themeId,
      theme,
      setThemeId: (id: ThemeId) => setThemeIdState(id),
    }),
    [themeId, theme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
