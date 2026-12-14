import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { AlertTriangle, Send } from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';

type MacroMode = 'modular-monolith' | 'microservices' | 'distributed-monolith' | 'cqrs';

interface TopologySceneProps {
  mode: MacroMode;
  degraded: boolean;
  lagMs: number;
  paused: boolean;
  commandPulse: number;
}

const MacroArchScene: React.FC<TopologySceneProps> = ({
  mode,
  degraded,
  lagMs,
  paused,
  commandPulse,
}) => {
  const pktRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pktOffsets = useRef(Array.from({ length: 16 }, (_, i) => i / 16));
  const groupFloatRef = useRef<THREE.Group>(null);

  useFrame((state, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    if (groupFloatRef.current && dt > 0) {
      groupFloatRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.1) * 0.06;
    }

    const speed =
      mode === 'cqrs'
        ? Math.max(0.18, 0.78 - lagMs / 1600)
        : mode === 'distributed-monolith'
          ? degraded
            ? 0.14
            : 0.35
          : 0.65;

    for (let i = 0; i < 16; i++) {
      const mesh = pktRefs.current[i];
      if (!mesh) continue;
      if (dt > 0) {
        pktOffsets.current[i] = (pktOffsets.current[i] + dt * speed) % 1;
      }
      const t = pktOffsets.current[i];
      const mat = mesh.material as THREE.MeshStandardMaterial;

      if (mode === 'modular-monolith') {
        // Fast internal calls inside single box!
        const ang = t * Math.PI * 2 + i;
        mesh.position.set(Math.cos(ang) * 1.4, 0.45 + Math.sin(ang * 2) * 0.25, Math.sin(ang) * 1.4);
        mat.color.set('#10b981');
        mat.emissive.set('#059669');
      } else if (mode === 'microservices') {
        const idx = i % 4;
        const targets: [number, number][] = [
          [-3.4, -2.0],
          [3.4, -2.0],
          [-3.4, 2.0],
          [3.4, 2.0],
        ];
        const [tx, tz] = targets[idx];
        mesh.position.set(tx * t, 0.4 + Math.sin(t * Math.PI) * 0.55, tz * t);
        mat.color.set(degraded && idx === 1 ? '#f59e0b' : '#06b6d4');
        mat.emissive.set(degraded && idx === 1 ? '#d97706' : '#0891b2');
      } else if (mode === 'distributed-monolith') {
        // Synchronous chain A -> B -> C -> D -> E left to right + hammering shared DB!
        const x = -5.0 + t * 10.0;
        const blocked = degraded && x > 0.0;
        mesh.position.set(blocked ? 0.0 : x, blocked ? -0.4 : 0.7, (i % 3 - 1) * 0.25);
        mat.color.set(degraded ? '#ef4444' : '#f59e0b');
        mat.emissive.set(degraded ? '#dc2626' : '#b45309');
      } else {
        // CQRS: Write commands (left -> center) & Async Projections (center -> right)
        if (i < 6) {
          mesh.position.set(-5.2 + t * 4.5, 0.4, (i - 2.5) * 0.28);
          mat.color.set('#06b6d4');
          mat.emissive.set('#0891b2');
        } else {
          const lane = i % 2 === 0 ? -1.4 : 1.4;
          mesh.position.set(-0.5 + t * 5.2, 0.45 + Math.sin(t * Math.PI) * 0.35, lane * t);
          mat.color.set(lagMs > 400 ? '#f59e0b' : '#a855f7');
          mat.emissive.set(lagMs > 400 ? '#d97706' : '#7e22ce');
        }
      }
    }
  });

  const chainPositions = useMemo<[number, number, number][]>(
    () => [
      [-4.8, 0.4, 0],
      [-2.4, 0.4, 0],
      [0.0, 0.4, 0],
      [2.4, 0.4, 0],
      [4.8, 0.4, 0],
    ],
    []
  );

  return (
    <group ref={groupFloatRef}>
      {mode === 'modular-monolith' && (
        <group>
          {/* Single Deployable Chassis */}
          <RoundedBox args={[5.4, 2.2, 4.4]} position={[0, 0.4, 0]} radius={0.18}>
            <meshStandardMaterial color="#0f172a" transparent opacity={0.35} />
          </RoundedBox>
          {[
            { name: 'Bookings (Core)', pos: [-1.25, 0.4, -1.0] as [number, number, number], col: '#10b981' },
            { name: 'Billing', pos: [1.25, 0.4, -1.0] as [number, number, number], col: '#06b6d4' },
            { name: 'Catalog', pos: [-1.25, 0.4, 1.0] as [number, number, number], col: '#8b5cf6' },
            { name: 'Notifications', pos: [1.25, 0.4, 1.0] as [number, number, number], col: '#14b8a6' },
          ].map((m) => (
            <group key={m.name} position={m.pos}>
              <RoundedBox args={[1.9, 1.35, 1.45]} radius={0.1}>
                <meshStandardMaterial color={m.col} emissive={m.col} emissiveIntensity={0.38} metalness={0.3} roughness={0.35} />
              </RoundedBox>
              <Label3D position={[0, 1.05, 0]} distanceFactor={14}>
                <div className="whitespace-nowrap rounded border border-slate-700 bg-slate-950/90 px-1.5 py-0.5 font-mono text-[9px] text-slate-100">
                  {m.name}
                </div>
              </Label3D>
            </group>
          ))}
          {/* Single Postgres with isolated schemas below */}
          <mesh position={[0, -1.45, 0]}>
            <cylinderGeometry args={[2.1, 2.1, 0.75, 28]} />
            <meshStandardMaterial color="#334155" emissive="#0284c7" emissiveIntensity={0.3} />
          </mesh>
          <Label3D position={[0, -1.8, 2.4]} distanceFactor={14}>
            <div className="whitespace-nowrap rounded border border-emerald-500/50 bg-slate-950/95 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
              PostgreSQL (4 Esquemas Aislados · Llamadas In-Process ns)
            </div>
          </Label3D>
        </group>
      )}

      {mode === 'microservices' && (
        <group>
          {/* Central Async Event Bus */}
          <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.15, 0.16, 14, 40]} />
            <meshStandardMaterial color="#8b5cf6" emissive="#7c3aed" emissiveIntensity={0.75} />
          </mesh>
          <Label3D position={[0, 1.15, 0]} distanceFactor={14}>
            <div className="whitespace-nowrap rounded border border-violet-500/50 bg-slate-950/95 px-2 py-0.5 font-mono text-[10px] text-violet-200">
              Event Bus + Circuit Breakers
            </div>
          </Label3D>

          {[
            { name: 'Svc Bookings', pos: [-3.8, 0.3, -2.2] as [number, number, number], col: '#10b981', fault: false },
            { name: 'Svc Billing', pos: [3.8, 0.3, -2.2] as [number, number, number], col: '#06b6d4', fault: degraded },
            { name: 'Svc Catalog', pos: [-3.8, 0.3, 2.2] as [number, number, number], col: '#14b8a6', fault: false },
            { name: 'Svc Notify', pos: [3.8, 0.3, 2.2] as [number, number, number], col: '#3b82f6', fault: false },
          ].map((s) => (
            <group key={s.name}>
              <Line points={[[0, 0.2, 0], [s.pos[0], 0.2, s.pos[2]]]} color={s.fault ? '#f59e0b' : '#0891b2'} lineWidth={1.6} dashed dashSize={0.25} gapSize={0.18} />
              <group position={s.pos}>
                <RoundedBox args={[1.5, 1.25, 1.3]} radius={0.1}>
                  <meshStandardMaterial
                    color={s.fault ? '#7f1d1d' : '#334155'}
                    emissive={s.fault ? '#dc2626' : s.col}
                    emissiveIntensity={s.fault ? 0.75 : 0.35}
                  />
                </RoundedBox>
                {/* Dedicated DB per service! */}
                <mesh position={[0, -1.1, 0]}>
                  <cylinderGeometry args={[0.68, 0.68, 0.6, 20]} />
                  <meshStandardMaterial color={s.col} emissive={s.col} emissiveIntensity={0.4} />
                </mesh>
                <Label3D position={[0, 1.15, 0]} distanceFactor={14}>
                  <div className="whitespace-nowrap rounded border border-slate-700 bg-slate-950/90 px-2 py-0.5 font-mono text-[9px] text-slate-200">
                    {s.name} {s.fault ? '(Aislado!)' : '+ DB Propia'}
                  </div>
                </Label3D>
              </group>
            </group>
          ))}
        </group>
      )}

      {mode === 'distributed-monolith' && (
        <group>
          {/* Synchronous A -> B -> C -> D -> E chain */}
          <Line points={[[-4.8, 0.6, 0], [4.8, 0.6, 0]]} color="#ef4444" lineWidth={2.5} />
          {chainPositions.map((pos, idx) => {
            const crashed = degraded && idx >= 2;
            return (
              <group key={idx}>
                <Line points={[[pos[0], 0, 0], [0, -1.4, 0]]} color="#f59e0b" lineWidth={1.5} />
                <group position={pos}>
                  <RoundedBox args={[1.25, 1.4, 1.25]} radius={0.08}>
                    <meshStandardMaterial
                      color={crashed ? '#7f1d1d' : '#334155'}
                      emissive={crashed ? '#dc2626' : '#d97706'}
                      emissiveIntensity={crashed ? 0.9 : 0.35}
                    />
                  </RoundedBox>
                  <Label3D position={[0, 1.15, 0]} distanceFactor={14}>
                    <div className="whitespace-nowrap rounded border border-rose-500/50 bg-slate-950/95 px-1.5 py-0.5 font-mono text-[9px] text-rose-200">
                      Svc {String.fromCharCode(65 + idx)} {degraded && idx === 2 ? '(CAÍDO!)' : ''}
                    </div>
                  </Label3D>
                </group>
              </group>
            );
          })}
          {/* Overloaded Shared DB below */}
          <mesh position={[0, -1.55, 0]}>
            <cylinderGeometry args={[1.6, 1.6, 0.8, 24]} />
            <meshStandardMaterial color="#7f1d1d" emissive="#ef4444" emissiveIntensity={0.65} />
          </mesh>
          <Label3D position={[0, -1.8, 2.0]} distanceFactor={14}>
            <div className="whitespace-nowrap rounded border border-rose-500/70 bg-rose-950/95 px-2.5 py-0.5 font-mono text-[10px] text-rose-200">
              1 Única DB Compartida (Acoplamiento + SPOF!)
            </div>
          </Label3D>
        </group>
      )}

      {mode === 'cqrs' && (
        <group>
          <Line points={[[-4.8, 0.4, 0], [-0.4, 0.4, 0]]} color="#06b6d4" lineWidth={2} />
          <Line points={[[0.4, 0.4, 0], [4.6, 0.4, -1.6]]} color="#a855f7" lineWidth={2} dashed dashSize={0.25} gapSize={0.18} />
          <Line points={[[0.4, 0.4, 0], [4.6, 0.4, 1.6]]} color="#a855f7" lineWidth={2} dashed dashSize={0.25} gapSize={0.18} />

          {/* Write Model + Event Store */}
          <group position={[-4.5, 0.2, 0]}>
            <RoundedBox args={[1.8, 1.9, 1.8]} radius={0.12}>
              <meshStandardMaterial color="#0e7490" emissive="#0891b2" emissiveIntensity={0.5} />
            </RoundedBox>
            {Array.from({ length: Math.min(5, 2 + (commandPulse % 4)) }).map((_, k) => (
              <mesh key={k} position={[0, 1.25 + k * 0.28, 0]}>
                <boxGeometry args={[0.9, 0.18, 0.9]} />
                <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={0.75} />
              </mesh>
            ))}
            <Label3D position={[0, 2.7, 0]} distanceFactor={14}>
              <div className="whitespace-nowrap rounded border border-cyan-500/50 bg-slate-950/95 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                Write Side (Comandos + Event Store)
              </div>
            </Label3D>
          </group>

          {/* Projector Hub */}
          <group position={[0, 0.3, 0]}>
            <mesh>
              <octahedronGeometry args={[0.85, 0]} />
              <meshStandardMaterial color="#8b5cf6" emissive="#7c3aed" emissiveIntensity={0.8} />
            </mesh>
            <Label3D position={[0, 1.45, 0]} distanceFactor={14}>
              <div className="whitespace-nowrap rounded border border-violet-500/50 bg-slate-950/95 px-2 py-0.5 font-mono text-[10px] text-violet-200">
                Proyector Async (Lag {lagMs}ms)
              </div>
            </Label3D>
          </group>

          {/* 2 Specialized Read Projections */}
          {[
            { name: 'Read View: Dashboard SQL', z: -1.7, col: '#10b981' },
            { name: 'Read View: Search Index', z: 1.7, col: '#14b8a6' },
          ].map((rv) => (
            <group key={rv.name} position={[4.6, 0.2, rv.z]}>
              <RoundedBox args={[1.8, 1.4, 1.5]} radius={0.1}>
                <meshStandardMaterial color="#334155" emissive={rv.col} emissiveIntensity={0.4} />
              </RoundedBox>
              <Label3D position={[0, 1.25, 0]} distanceFactor={14}>
                <div className="whitespace-nowrap rounded border border-emerald-500/50 bg-slate-950/95 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
                  {rv.name}
                </div>
              </Label3D>
            </group>
          ))}
        </group>
      )}

      {/* Animated Flow Spheres */}
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            pktRefs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.85} />
        </mesh>
      ))}
    </group>
  );
};

export const MacroArchCqrs3DLab: React.FC = () => {
  const [mode, setMode] = useState<MacroMode>('modular-monolith');
  const [degraded, setDegraded] = useState(false);
  const [lagMs, setLagMs] = useState(250);
  const [commandPulse, setCommandPulse] = useState(1);
  const [paused, setPaused] = useState(false);

  const compoundAvail =
    mode === 'distributed-monolith'
      ? (Math.pow(0.999, 5) * 100).toFixed(2)
      : mode === 'microservices'
        ? '99.90'
        : '99.95';

  const p99Ms =
    mode === 'modular-monolith'
      ? 18
      : mode === 'microservices'
        ? degraded
          ? 75
          : 48
        : mode === 'distributed-monolith'
          ? degraded
            ? 4200
            : 260
          : 22;

  const telemetry: TelemetryMetric[] =
    mode === 'cqrs'
      ? [
          { label: 'Consistencia Write Side', value: 'ACID Fuerte', tone: 'cyan', hint: 'Invariantes garantizadas' },
          {
            label: 'Consistencia Read Side',
            value: `Eventual (~${lagMs}ms)`,
            tone: lagMs > 400 ? 'amber' : 'violet',
            hint: 'Ventana de proyección',
          },
          { label: 'Proyecciones Activas', value: '2 Especializadas', tone: 'emerald', hint: 'SQL + Search Index' },
          { label: 'Comandos Append', value: `${commandPulse + 2} eventos`, tone: 'cyan', hint: 'Log inmutable auditable' },
        ]
      : [
          {
            label: 'Latencia p99 Estimada',
            value: `${p99Ms} ms`,
            tone: p99Ms > 200 ? 'red' : p99Ms > 60 ? 'amber' : 'emerald',
            hint: mode === 'modular-monolith' ? 'Llamadas in-process (ns)' : 'Serialización + saltos red',
          },
          {
            label: 'Disponibilidad Compuesta',
            value: `${compoundAvail}%`,
            tone: mode === 'distributed-monolith' ? 'red' : 'emerald',
            hint: mode === 'distributed-monolith' ? '0.999^5 (5× más downtime!)' : 'Sin cadenas síncronas largas',
          },
          {
            label: 'Radio de Explosión (Blast Radius)',
            value:
              mode === 'distributed-monolith'
                ? '100% (Cascada)'
                : mode === 'microservices'
                  ? '25% (1 servicio)'
                  : 'Proceso único',
            tone: mode === 'distributed-monolith' ? 'red' : mode === 'microservices' ? 'emerald' : 'cyan',
            hint: degraded ? 'Fallo inyectado activo' : 'Operación estable',
          },
          {
            label: 'Ajuste Equipo (Ley Conway)',
            value: mode === 'modular-monolith' ? '5–25 devs (Óptimo)' : mode === 'microservices' ? '30+ devs' : 'ANTI-PATRÓN',
            tone: mode === 'distributed-monolith' ? 'red' : 'violet',
            hint: mode === 'distributed-monolith' ? 'Peor de dos mundos' : 'Alineado a equipos',
          },
        ];

  return (
    <LabCanvasShell
      title="Laboratorio 3D: Topologías de Macro-Arquitectura & CQRS"
      subtitle="Compara en 3D Monolito Modular, Microservicios Autónomos, Monolito Distribuido y separación CQRS con proyecciones asíncronas."
      cameraPosition={[0, 6.6, 11.8]}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onReset={() => {
        setDegraded(false);
        setLagMs(250);
      }}
      telemetry={telemetry}
      legend={[
        { color: '#10b981', label: 'Flujo saludable / Read View' },
        { color: '#06b6d4', label: 'Comandos / Eventos' },
        { color: '#8b5cf6', label: 'Event Bus / Proyección CQRS' },
        { color: '#ef4444', label: 'Cascada / DB Compartida SPOF' },
      ]}
      controls={
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['modular-monolith', '1. Monolito Modular'],
                  ['microservices', '2. Microservicios Autónomos'],
                  ['distributed-monolith', '3. Monolito Distribuido (Anti-patrón)'],
                  ['cqrs', '4. CQRS + Proyecciones'],
                ] as [MacroMode, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    mode === id
                      ? 'border border-purple-400/60 bg-purple-500/20 text-purple-200'
                      : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {mode === 'cqrs' ? (
              <button
                type="button"
                onClick={() => setCommandPulse((c) => c + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-medium text-cyan-200"
              >
                <Send className="h-3.5 w-3.5" />
                Emitir Comando (Append Event)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setDegraded((d) => !d)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  degraded
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {degraded ? 'Restaurar Servicio' : 'Degradar Servicio Intermedio'}
              </button>
            )}
          </div>

          {mode === 'cqrs' && (
            <label className="block max-w-md text-xs text-slate-300">
              <div className="mb-1 flex justify-between font-mono">
                <span>Eventual Consistency Lag (Proyección)</span>
                <span className="text-violet-300">{lagMs} ms</span>
              </div>
              <input
                type="range"
                min={50}
                max={1200}
                step={50}
                value={lagMs}
                onChange={(e) => setLagMs(Number(e.target.value))}
                className="w-full accent-violet-400"
              />
            </label>
          )}
        </div>
      }
    >
      <MacroArchScene
        mode={mode}
        degraded={degraded}
        lagMs={lagMs}
        paused={paused}
        commandPulse={commandPulse}
      />
    </LabCanvasShell>
  );
};
