import React, { Component, ReactNode, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid } from '@react-three/drei';
import { Pause, Play, RotateCcw, Box, AlertTriangle } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface ErrorBoundaryProps {
  children: ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Error inicializando contexto WebGL' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full min-h-[380px] flex-col items-center justify-center gap-3 rounded-xl border border-amber-500/30 bg-slate-950/90 p-6 text-center">
          <AlertTriangle className="h-8 w-8 text-amber-400" />
          <p className="text-sm font-semibold text-slate-100">
            El navegador no pudo inicializar la vista 3D WebGL
          </p>
          <p className="max-w-md text-xs text-slate-400">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface TelemetryMetric {
  label: string;
  value: string;
  tone?: 'neutral' | 'emerald' | 'cyan' | 'amber' | 'red' | 'violet';
  hint?: string;
}

export interface LegendItem {
  color: string;
  label: string;
}

interface LabCanvasShellProps {
  title: string;
  subtitle: string;
  cameraPosition?: [number, number, number];
  cameraFov?: number;
  paused: boolean;
  onTogglePause: () => void;
  onReset?: () => void;
  telemetry: TelemetryMetric[];
  legend: LegendItem[];
  controls: ReactNode;
  children: ReactNode;
}

const TONE_CLASSES: Record<NonNullable<TelemetryMetric['tone']>, string> = {
  neutral: 'text-slate-100 border-slate-700/80',
  emerald: 'text-emerald-300 border-emerald-500/30',
  cyan: 'text-cyan-300 border-cyan-500/30',
  amber: 'text-amber-300 border-amber-500/30',
  red: 'text-rose-300 border-rose-500/40',
  violet: 'text-violet-300 border-violet-500/30',
};

export const LabCanvasShell: React.FC<LabCanvasShellProps> = ({
  title,
  subtitle,
  cameraPosition = [0, 6.2, 11.5],
  cameraFov = 42,
  paused,
  onTogglePause,
  onReset,
  telemetry,
  legend,
  controls,
  children,
}) => {
  const [cameraKey, setCameraKey] = useState(0);
  const { theme } = useTheme();
  const s3d = theme.scene3d;

  return (
    <div className="space-y-4">
      {/* Header + Controls Bar */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 backdrop-blur-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-cyan-400">
              <Box className="h-3.5 w-3.5" />
              <span>Simulador 3D Interactivo · Explorable Explanation</span>
            </div>
            <h3 className="mt-1 text-lg font-semibold text-white">{title}</h3>
            <p className="text-xs text-slate-400">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePause}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-white"
            >
              {paused ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5 text-amber-400" />}
              {paused ? 'Reanudar' : 'Pausar'}
            </button>
            <button
              type="button"
              onClick={() => {
                setCameraKey((k) => k + 1);
                onReset?.();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-white"
              title="Reiniciar simulación y cámara"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar
            </button>
          </div>
        </div>

        {/* Interactive Parameter Controls */}
        <div className="mt-4 border-t border-slate-800/90 pt-4">{controls}</div>
      </div>

      {/* Live Telemetry Strip (Spatial Contiguity directly over 3D scene) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {telemetry.map((metric) => (
          <div
            key={metric.label}
            className={`rounded-lg border bg-slate-900/80 px-3 py-2.5 ${TONE_CLASSES[metric.tone ?? 'neutral']}`}
          >
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
              {metric.label}
            </div>
            <div className="mt-0.5 font-mono text-base font-semibold">{metric.value}</div>
            {metric.hint && <div className="mt-0.5 text-[11px] text-slate-400">{metric.hint}</div>}
          </div>
        ))}
      </div>

      {/* 3D WebGL Observatory Stage */}
      <div
        className="relative h-[440px] w-full overflow-hidden rounded-xl border border-slate-800 shadow-2xl sm:h-[490px]"
        style={{ backgroundColor: s3d.canvasBg }}
      >
        <WebGLErrorBoundary>
          <Canvas
            key={cameraKey}
            shadows
            dpr={[1, 2]}
            camera={{ position: cameraPosition, fov: cameraFov, near: 0.1, far: 120 }}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
          >
            <color attach="background" args={[s3d.canvasBg]} />
            <fog attach="fog" args={[s3d.fogColor, 26, 56]} />
            <hemisphereLight args={[s3d.hemiSky, s3d.hemiGround, s3d.hemiIntensity]} />
            <ambientLight intensity={s3d.ambientIntensity} />
            <directionalLight position={[10, 16, 12]} intensity={s3d.dirIntensity} color="#f8fafc" />
            <directionalLight position={[-10, 9, 10]} intensity={0.8} color="#bae6fd" />
            <pointLight position={[0, 8, -9]} intensity={0.75} color="#818cf8" />

            <Grid
              position={[0, -2.15, 0]}
              args={[32, 32]}
              cellSize={1}
              cellThickness={0.5}
              cellColor={s3d.gridCell}
              sectionSize={4}
              sectionThickness={1}
              sectionColor={s3d.gridSection}
              fadeDistance={28}
              fadeStrength={1.2}
            />

            {children}

            <OrbitControls
              makeDefault
              enableDamping
              dampingFactor={0.07}
              minDistance={5}
              maxDistance={26}
              maxPolarAngle={Math.PI / 2 - 0.05}
            />
          </Canvas>
        </WebGLErrorBoundary>

        {/* Bottom HUD bar: flex layout guarantees zero overlap between legend and camera hint */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-end justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-800/90 bg-slate-950/88 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
            {legend.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.label}
              </span>
            ))}
          </div>

          <div className="hidden shrink-0 rounded-md border border-slate-800/80 bg-slate-950/88 px-2.5 py-1 text-[10px] font-mono text-slate-400 md:block">
            Arrastra: Orbitar · Rueda: Zoom · Click Der: Mover
          </div>
        </div>
      </div>
    </div>
  );
};
