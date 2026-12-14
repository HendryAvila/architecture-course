import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Flame, Grid2X2, GitBranch } from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';
import { cellBlastRadiusRatio } from '../../lib/formulas';

type MigMode = 'cells' | 'strangler';

interface CellSceneProps {
  cellBased: boolean;
  faultActive: boolean;
  paused: boolean;
}

const CellArchitectureScene: React.FC<CellSceneProps> = ({ cellBased, faultActive, paused }) => {
  const pktRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pktT = useRef(Array.from({ length: 16 }, (_, i) => i / 16));

  const cellCoords = useMemo<[number, number, number][]>(
    () => [
      [-4.6, -0.35, 1.2],
      [-1.55, -0.35, 1.2],
      [1.55, -0.35, 1.2],
      [4.6, -0.35, 1.2],
    ],
    []
  );

  useFrame((_, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    for (let i = 0; i < 16; i++) {
      const mesh = pktRefs.current[i];
      if (!mesh) continue;
      if (dt > 0) pktT.current[i] = (pktT.current[i] + dt * 0.55) % 1;
      const t = pktT.current[i];
      const cellIdx = i % 4;
      const target = cellCoords[cellIdx];
      const broken = faultActive && (!cellBased || cellIdx === 1);

      mesh.position.set(
        target[0] * t,
        2.3 - t * 2.4 + Math.sin(t * Math.PI) * 0.35,
        -2.2 + (target[2] + 2.2) * t
      );
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.color.set(broken ? '#ef4444' : '#10b981');
      mat.emissive.set(broken ? '#dc2626' : '#059669');
    }
  });

  return (
    <group>
      {/* Thin Stateless Cell Router */}
      <group position={[0, 2.35, -2.2]}>
        <RoundedBox args={[3.4, 0.72, 1.2]} radius={0.1}>
          <meshStandardMaterial color="#0284c7" emissive="#0369a1" emissiveIntensity={0.5} />
        </RoundedBox>
        <Label3D position={[0, 0.8, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-cyan-400/60 bg-slate-950/95 px-2.5 py-0.5 font-mono text-[10px] text-cyan-200">
            {cellBased ? 'Thin Cell Router (Stateless Hash)' : 'Load Balancer Global (Sin Celdas)'}
          </div>
        </Label3D>
      </group>

      {/* 4 Cells or 1 Shared Global Pool */}
      {cellCoords.map((pos, idx) => {
        const failed = faultActive && (!cellBased || idx === 1);
        return (
          <group key={idx}>
            <Line
              points={[
                [0, 1.95, -2.2],
                [pos[0], pos[1] + 1.0, pos[2]],
              ]}
              color={failed ? '#ef4444' : '#0891b2'}
              lineWidth={failed ? 2.2 : 1.5}
              dashed={!failed}
              dashSize={0.22}
              gapSize={0.16}
            />
            <group position={pos}>
              {/* Cell Enclosure Wall (only when cellBased) */}
              {cellBased && (
                <RoundedBox args={[2.15, 2.2, 2.15]} position={[0, 0.1, 0]} radius={0.12}>
                  <meshStandardMaterial
                    color={failed ? '#7f1d1d' : '#0f766e'}
                    transparent
                    opacity={0.18}
                  />
                </RoundedBox>
              )}
              {/* App Nodes inside cell */}
              <RoundedBox args={[1.35, 0.8, 1.1]} position={[0, 0.65, 0]} radius={0.08}>
                <meshStandardMaterial
                  color={failed ? '#991b1b' : '#334155'}
                  emissive={failed ? '#ef4444' : '#10b981'}
                  emissiveIntensity={failed ? 0.85 : 0.35}
                />
              </RoundedBox>
              {/* Dedicated Cell DB (only when cellBased) */}
              {cellBased && (
                <mesh position={[0, -0.45, 0]}>
                  <cylinderGeometry args={[0.58, 0.58, 0.72, 20]} />
                  <meshStandardMaterial
                    color={failed ? '#ef4444' : '#06b6d4'}
                    emissive={failed ? '#dc2626' : '#0891b2'}
                    emissiveIntensity={0.5}
                  />
                </mesh>
              )}
              <Label3D position={[0, 1.6, 0]} distanceFactor={15}>
                <div
                  className={`whitespace-nowrap rounded border px-2 py-0.5 text-center font-mono text-[9px] leading-tight ${
                    failed
                      ? 'border-rose-500/70 bg-rose-950/95 text-rose-200'
                      : 'border-emerald-500/50 bg-slate-950/95 text-emerald-200'
                  }`}
                >
                  <div className="font-semibold">{cellBased ? `Celda #${idx + 1}` : `App #${idx + 1}`}</div>
                  <div className="text-[8px] opacity-85">
                    {failed ? (cellBased ? 'CAÍDA · Aislada' : 'CAÍDA!') : '100% Sana'}
                  </div>
                </div>
              </Label3D>
            </group>
          </group>
        );
      })}

      {/* Shared Global DB when NOT cell-based */}
      {!cellBased && (
        <group position={[0, -1.35, 1.2]}>
          <mesh>
            <cylinderGeometry args={[2.2, 2.2, 0.75, 28]} />
            <meshStandardMaterial
              color={faultActive ? '#991b1b' : '#334155'}
              emissive={faultActive ? '#ef4444' : '#f59e0b'}
              emissiveIntensity={faultActive ? 0.9 : 0.35}
            />
          </mesh>
          <Label3D position={[0, -0.5, 2.5]} distanceFactor={14}>
            <div className="whitespace-nowrap rounded border border-rose-500/60 bg-rose-950/95 px-2.5 py-0.5 font-mono text-[10px] text-rose-200">
              DB Global Compartida (Blast Radius = 100%)
            </div>
          </Label3D>
        </group>
      )}

      {/* Animated Traffic */}
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            pktRefs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.85} />
        </mesh>
      ))}
    </group>
  );
};

interface StranglerSceneProps {
  cutoverPct: number;
  shadowMode: boolean;
  paused: boolean;
}

const StranglerFigScene: React.FC<StranglerSceneProps> = ({ cutoverPct, shadowMode, paused }) => {
  const pktRefs = useRef<(THREE.Mesh | null)[]>([]);
  const shadowRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pktT = useRef(Array.from({ length: 18 }, (_, i) => i / 18));

  useFrame((_, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    for (let i = 0; i < 18; i++) {
      const mesh = pktRefs.current[i];
      const sh = shadowRefs.current[i];
      if (!mesh) continue;
      if (dt > 0) pktT.current[i] = (pktT.current[i] + dt * 0.55) % 1;
      const t = pktT.current[i];
      const goModern = (i / 18) * 100 < cutoverPct;

      if (t < 0.4) {
        const u = t / 0.4;
        mesh.position.set(-5.4 + u * 4.8, 0.3, 0);
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.color.set('#38bdf8');
        mat.emissive.set('#0284c7');
        if (sh) sh.visible = false;
      } else {
        const u = (t - 0.4) / 0.6;
        const targetZ = goModern ? -2.2 : 2.2;
        mesh.position.set(-0.6 + u * 5.2, 0.3 + Math.sin(u * Math.PI) * 0.35, targetZ * u);
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.color.set(goModern ? '#10b981' : '#f59e0b');
        mat.emissive.set(goModern ? '#059669' : '#d97706');

        // Shadow dark-launch copy towards Modern Bounded Context when request still served by Legacy
        if (sh) {
          if (shadowMode && !goModern) {
            sh.visible = true;
            sh.position.set(-0.6 + u * 5.2, 0.95 + Math.sin(u * Math.PI) * 0.4, -2.2 * u);
          } else {
            sh.visible = false;
          }
        }
      }
    }
  });

  return (
    <group>
      <Line points={[[-5.2, 0.3, 0], [-0.6, 0.3, 0]]} color="#38bdf8" lineWidth={2} />
      <Line points={[[-0.4, 0.3, 0], [4.6, 0.3, 2.2]]} color="#f59e0b" lineWidth={1.8} dashed dashSize={0.25} gapSize={0.16} />
      <Line points={[[-0.4, 0.3, 0], [4.6, 0.3, -2.2]]} color="#10b981" lineWidth={2} />

      {/* Clients */}
      <group position={[-5.5, -0.2, 0]}>
        <RoundedBox args={[1.3, 2.0, 1.6]} radius={0.12}>
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </RoundedBox>
        <Label3D position={[0, 1.6, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-sky-500/40 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-sky-300">
            Tráfico Producción
          </div>
        </Label3D>
      </group>

      {/* Strangler Router Proxy */}
      <group position={[-0.6, 0.1, 0]}>
        <mesh>
          <octahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial color="#8b5cf6" emissive="#7c3aed" emissiveIntensity={0.75} />
        </mesh>
        <Label3D position={[0, 1.65, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-violet-500/50 bg-slate-950/95 px-2.5 py-0.5 font-mono text-[10px] text-violet-200">
            Strangler Proxy ({cutoverPct}% Nuevo)
          </div>
        </Label3D>
      </group>

      {/* Modern Bounded Context (Top-Right) */}
      <group position={[4.8, -0.1, -2.2]}>
        <RoundedBox args={[2.0, 1.8, 1.8]} radius={0.12}>
          <meshStandardMaterial color="#0f766e" emissive="#10b981" emissiveIntensity={0.45} />
        </RoundedBox>
        <Label3D position={[0, 1.55, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-emerald-500/50 bg-slate-950/95 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
            Nuevo Bounded Context ({cutoverPct}%)
          </div>
        </Label3D>
      </group>

      {/* Legacy Monolith (Bottom-Right) */}
      <group position={[4.8, -0.1, 2.2]}>
        <RoundedBox args={[2.2, 2.1, 2.0]} radius={0.08}>
          <meshStandardMaterial color="#475569" emissive="#d97706" emissiveIntensity={0.3} />
        </RoundedBox>
        <Label3D position={[0, 1.65, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-amber-500/50 bg-slate-950/95 px-2 py-0.5 font-mono text-[10px] text-amber-200">
            Monolito Legacy ({100 - cutoverPct}%)
          </div>
        </Label3D>
      </group>

      {Array.from({ length: 18 }).map((_, i) => (
        <React.Fragment key={i}>
          <mesh
            ref={(el) => {
              pktRefs.current[i] = el;
            }}
          >
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.85} />
          </mesh>
          <mesh
            ref={(el) => {
              shadowRefs.current[i] = el;
            }}
            visible={false}
          >
            <octahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial color="#a855f7" emissive="#7c3aed" emissiveIntensity={1} />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
};

export const MigrationCells3DLab: React.FC = () => {
  const [mode, setMode] = useState<MigMode>('cells');
  const [cellBased, setCellBased] = useState(true);
  const [faultActive, setFaultActive] = useState(false);
  const [cutoverPct, setCutoverPct] = useState(25);
  const [shadowMode, setShadowMode] = useState(true);
  const [paused, setPaused] = useState(false);

  const blastPct = faultActive ? (cellBased ? Math.round(cellBlastRadiusRatio(4) * 100) : 100) : 0;

  const telemetry: TelemetryMetric[] =
    mode === 'cells'
      ? [
          {
            label: 'Radio de Explosión Actual',
            value: `${blastPct}%`,
            tone: blastPct === 100 ? 'red' : blastPct > 0 ? 'amber' : 'emerald',
            hint: cellBased ? 'Techo máximo: 1/4 = 25%' : 'Sin aislamiento: hasta 100%!',
          },
          {
            label: 'Tenants Operativos',
            value: `${100 - blastPct}%`,
            tone: blastPct === 100 ? 'red' : 'emerald',
            hint: cellBased ? '3/4 Celdas intactas' : faultActive ? 'Caída global total' : 'Operación normal',
          },
          {
            label: 'Estado Compartido',
            value: cellBased ? '0% (Shared-Nothing)' : '100% DB Global',
            tone: cellBased ? 'cyan' : 'red',
            hint: cellBased ? 'DB + Caché por celda' : 'Punto único de fallo',
          },
          {
            label: 'Despliegue Seguro',
            value: cellBased ? 'Wave Rollout (Canary)' : 'Big-Bang Global',
            tone: cellBased ? 'violet' : 'amber',
            hint: 'Celda 1 → 2 → 3 → 4',
          },
        ]
      : [
          {
            label: 'Tráfico en Servicio Nuevo',
            value: `${cutoverPct}%`,
            tone: cutoverPct === 100 ? 'emerald' : 'cyan',
            hint: `Legacy sirve ${100 - cutoverPct}%`,
          },
          {
            label: 'Shadow Traffic (Dark Launch)',
            value: shadowMode ? 'ACTIVO' : 'OFF',
            tone: shadowMode ? 'violet' : 'neutral',
            hint: shadowMode ? 'Comparación silenciosa sin riesgo' : 'Sin verificación dual',
          },
          {
            label: 'Rollback Instantáneo',
            value: '< 5 seg (Router)',
            tone: 'emerald',
            hint: 'Bajar peso a 0% sin redeploy',
          },
          {
            label: 'Riesgo de Cutover',
            value: shadowMode ? 'BAJO (Verificado)' : 'MEDIO',
            tone: shadowMode ? 'emerald' : 'amber',
            hint: 'Strangler Fig incremental',
          },
        ];

  return (
    <LabCanvasShell
      title="Laboratorio 3D: Cell-Based Architecture (Blast Radius) & Strangler Fig Cutover"
      subtitle="Inyecta un fallo catastrófico en una celda para observar el aislamiento 1/C, o migra tráfico progresivamente con Shadow Verification."
      cameraPosition={mode === 'cells' ? [0, 6.8, 12.2] : [0, 6.2, 11.4]}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onReset={() => {
        setFaultActive(false);
        setCutoverPct(25);
      }}
      telemetry={telemetry}
      legend={
        mode === 'cells'
          ? [
              { color: '#10b981', label: 'Celda sana (Operativa)' },
              { color: '#06b6d4', label: 'DB Dedicada / Router' },
              { color: '#ef4444', label: 'Celda fallida / Blast Radius' },
            ]
          : [
              { color: '#f59e0b', label: 'Tráfico a Monolito Legacy' },
              { color: '#10b981', label: 'Tráfico a Nuevo Contexto' },
              { color: '#a855f7', label: 'Shadow Traffic (Dark Launch)' },
            ]
      }
      controls={
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMode('cells')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  mode === 'cells'
                    ? 'border border-rose-400/60 bg-rose-500/20 text-rose-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                <Grid2X2 className="h-3.5 w-3.5" />
                1. Cell-Based Architecture (4 Celdas)
              </button>
              <button
                type="button"
                onClick={() => setMode('strangler')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  mode === 'strangler'
                    ? 'border border-rose-400/60 bg-rose-500/20 text-rose-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                <GitBranch className="h-3.5 w-3.5" />
                2. Strangler Fig + Shadow Traffic
              </button>
            </div>

            {mode === 'cells' ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCellBased((c) => !c)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200"
                >
                  Topología: {cellBased ? '4 Celdas Aisladas' : 'Sin Celdas (Global)'}
                </button>
                <button
                  type="button"
                  onClick={() => setFaultActive((f) => !f)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                    faultActive
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  {faultActive ? 'Recuperar Celda #2' : 'Inyectar Fallo / Poison Pill en Celda #2'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShadowMode((s) => !s)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  shadowMode
                    ? 'border-violet-400/60 bg-violet-500/20 text-violet-200'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                Shadow Traffic (Verificación): {shadowMode ? 'ACTIVO' : 'OFF'}
              </button>
            )}
          </div>

          {mode === 'strangler' && (
            <label className="block max-w-md text-xs text-slate-300">
              <div className="mb-1 flex justify-between font-mono">
                <span>Porcentaje de Migración (Cutover)</span>
                <span className="text-emerald-300">{cutoverPct}% al Servicio Nuevo</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={25}
                value={cutoverPct}
                onChange={(e) => setCutoverPct(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </label>
          )}
        </div>
      }
    >
      {mode === 'cells' ? (
        <CellArchitectureScene cellBased={cellBased} faultActive={faultActive} paused={paused} />
      ) : (
        <StranglerFigScene cutoverPct={cutoverPct} shadowMode={shadowMode} paused={paused} />
      )}
    </LabCanvasShell>
  );
};
