import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PlayCircle, Layers, Database } from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';
import { isStrongQuorum } from '../../lib/formulas';

type StorageLabMode = 'quorum' | 'lsm-tree';

interface QuorumOutcome {
  latestVersion: number;
  writtenNodes: number[];
  readNodes: number[];
  overlapNodes: number[];
  staleRead: boolean;
  nodeVersions: number[];
}

interface QuorumSceneProps {
  n: number;
  outcome: QuorumOutcome;
  paused: boolean;
}

const QuorumScene: React.FC<QuorumSceneProps> = ({ n, outcome, paused }) => {
  const pulseRef = useRef<THREE.Mesh>(null);

  const positions = useMemo<[number, number, number][]>(() => {
    return Array.from({ length: n }, (_, i) => {
      const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
      return [Math.cos(ang) * 3.4, -0.35, Math.sin(ang) * 3.0];
    });
  }, [n]);

  useFrame((state) => {
    if (paused || !pulseRef.current) return;
    const s = 1 + Math.sin(state.clock.elapsedTime * 4) * 0.08;
    pulseRef.current.scale.set(s, s, s);
  });

  return (
    <group>
      {/* Center Coordinator / Client */}
      <group position={[0, 1.55, 0]}>
        <mesh ref={pulseRef}>
          <octahedronGeometry args={[0.72, 0]} />
          <meshStandardMaterial
            color={outcome.staleRead ? '#ef4444' : '#10b981'}
            emissive={outcome.staleRead ? '#dc2626' : '#059669'}
            emissiveIntensity={0.75}
          />
        </mesh>
        <Label3D position={[0, 1.25, 0]} distanceFactor={13}>
          <div
            className={`whitespace-nowrap rounded border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
              outcome.staleRead
                ? 'border-rose-500/70 bg-rose-950/95 text-rose-200'
                : 'border-emerald-500/60 bg-slate-950/95 text-emerald-200'
            }`}
          >
            {outcome.staleRead
              ? `¡STALE READ! Leyó v${outcome.latestVersion - 1} (real: v${outcome.latestVersion})`
              : `Lectura Consistente: v${outcome.latestVersion}`}
          </div>
        </Label3D>
      </group>

      {/* Replica Nodes */}
      {positions.map((pos, idx) => {
        const isW = outcome.writtenNodes.includes(idx);
        const isR = outcome.readNodes.includes(idx);
        const isOverlap = outcome.overlapNodes.includes(idx);
        const ver = outcome.nodeVersions[idx] ?? 1;
        const fresh = ver === outcome.latestVersion;

        const bodyColor = isOverlap
          ? '#10b981'
          : isW
            ? '#06b6d4'
            : isR
              ? '#8b5cf6'
              : '#334155';

        return (
          <group key={idx}>
            {(isW || isR) && (
              <Line
                points={[
                  [0, 1.1, 0],
                  [pos[0], pos[1] + 0.9, pos[2]],
                ]}
                color={isOverlap ? '#10b981' : isW ? '#06b6d4' : '#a855f7'}
                lineWidth={isOverlap ? 2.6 : 1.7}
              />
            )}
            <group position={pos}>
              <mesh>
                <cylinderGeometry args={[0.78, 0.78, fresh ? 2.0 : 1.45, 24]} />
                <meshStandardMaterial
                  color={bodyColor}
                  emissive={bodyColor}
                  emissiveIntensity={isOverlap ? 0.85 : isW || isR ? 0.5 : 0.12}
                  metalness={0.4}
                  roughness={0.35}
                />
              </mesh>
              <Label3D position={[0, 1.4, 0]} distanceFactor={13}>
                <div className="whitespace-nowrap rounded border border-slate-700 bg-slate-950/95 px-2 py-0.5 text-center font-mono text-[10px]">
                  <div className="text-slate-200">
                    Réplica #{idx + 1} · <span className={fresh ? 'text-emerald-300' : 'text-amber-300'}>v{ver}</span>
                  </div>
                  <div className="text-[9px] text-slate-400">
                    {isOverlap ? 'SOLAPE W∩R' : isW ? 'Escrita (W)' : isR ? 'Leída (R)' : 'Rezagada'}
                  </div>
                </div>
              </Label3D>
            </group>
          </group>
        );
      })}
    </group>
  );
};

interface LsmSceneProps {
  memFill: number; // 0..1
  l0Count: number;
  l1Count: number;
  l2Count: number;
  bloomActive: boolean;
  lastScanLabel: string;
  paused: boolean;
}

const LsmTreeScene: React.FC<LsmSceneProps> = ({
  memFill,
  l0Count,
  l1Count,
  l2Count,
  bloomActive,
  lastScanLabel,
  paused,
}) => {
  const walFlowRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (paused || !walFlowRef.current) return;
    walFlowRef.current.position.x = -3.8 + ((state.clock.elapsedTime * 1.4) % 1.8);
  });

  return (
    <group position={[0, -0.1, 0]}>
      {/* RAM Layer: WAL + MemTable */}
      <group position={[-4.2, 1.2, 0]}>
        <RoundedBox args={[2.1, 0.55, 1.5]} position={[0, 0.9, 0]} radius={0.08}>
          <meshStandardMaterial color="#0f766e" emissive="#0d9488" emissiveIntensity={0.45} />
        </RoundedBox>
        <mesh ref={walFlowRef} position={[-3.8, 0.9, 0.8]}>
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1} />
        </mesh>
        <Label3D position={[0, 1.55, 0]} distanceFactor={13}>
          <div className="whitespace-nowrap rounded border border-cyan-500/50 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
            WAL Secuencial (Append-Only)
          </div>
        </Label3D>

        {/* MemTable */}
        <group position={[0, -0.5, 0]}>
          <RoundedBox args={[2.1, 1.5, 1.5]} radius={0.08}>
            <meshStandardMaterial color="#334155" transparent opacity={0.35} />
          </RoundedBox>
          <mesh position={[0, -0.7 + memFill * 0.7, 0]} scale={[1, Math.max(0.06, memFill), 1]}>
            <boxGeometry args={[1.85, 1.35, 1.25]} />
            <meshStandardMaterial
              color={memFill > 0.8 ? '#f59e0b' : '#06b6d4'}
              emissive={memFill > 0.8 ? '#d97706' : '#0891b2'}
              emissiveIntensity={0.6}
            />
          </mesh>
          <Label3D position={[0, -1.25, 0]} distanceFactor={13}>
            <div className="whitespace-nowrap rounded border border-sky-500/40 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-sky-200">
              MemTable RAM ({Math.round(memFill * 100)}%)
            </div>
          </Label3D>
        </group>
      </group>

      {/* Arrow RAM -> Disk SSTables */}
      <Line points={[[-2.9, 0.7, 0], [-1.3, 0.7, 0]]} color="#38bdf8" lineWidth={2} dashed dashSize={0.22} gapSize={0.14} />

      {/* DISK LAYERS: L0, L1, L2 SSTables */}
      <group position={[2.2, 0.2, 0]}>
        {/* L0 Layer */}
        <group position={[0, 1.3, 0]}>
          {Array.from({ length: Math.max(1, l0Count) }).map((_, i) => (
            <group key={`l0-${i}`} position={[-2.2 + i * 1.15, 0, 0]}>
              <RoundedBox args={[0.95, 0.55, 1.2]} radius={0.06}>
                <meshStandardMaterial color="#f59e0b" emissive="#b45309" emissiveIntensity={0.45} />
              </RoundedBox>
              {bloomActive && (
                <mesh position={[0, 0, 0.68]}>
                  <boxGeometry args={[0.85, 0.45, 0.08]} />
                  <meshStandardMaterial color="#a855f7" emissive="#7e22ce" emissiveIntensity={0.8} />
                </mesh>
              )}
            </group>
          ))}
          <Label3D position={[-3.3, 0.1, 0]} distanceFactor={13}>
            <div className="whitespace-nowrap rounded border border-amber-500/50 bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
              L0 ({l0Count} SSTables)
            </div>
          </Label3D>
        </group>

        {/* L1 Layer */}
        <group position={[0, 0.0, 0]}>
          {Array.from({ length: Math.max(1, l1Count) }).map((_, i) => (
            <group key={`l1-${i}`} position={[-2.0 + i * 1.5, 0, 0]}>
              <RoundedBox args={[1.3, 0.55, 1.4]} radius={0.06}>
                <meshStandardMaterial color="#0284c7" emissive="#0369a1" emissiveIntensity={0.45} />
              </RoundedBox>
              {bloomActive && (
                <mesh position={[0, 0, 0.78]}>
                  <boxGeometry args={[1.15, 0.45, 0.08]} />
                  <meshStandardMaterial color="#a855f7" emissive="#7e22ce" emissiveIntensity={0.8} />
                </mesh>
              )}
            </group>
          ))}
          <Label3D position={[-3.3, 0.1, 0]} distanceFactor={13}>
            <div className="whitespace-nowrap rounded border border-sky-500/50 bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] text-sky-200">
              L1 ({l1Count} Compactadas)
            </div>
          </Label3D>
        </group>

        {/* L2 Layer */}
        <group position={[0, -1.3, 0]}>
          {Array.from({ length: Math.max(1, l2Count) }).map((_, i) => (
            <RoundedBox key={`l2-${i}`} args={[2.1, 0.62, 1.7]} position={[-1.4 + i * 2.35, 0, 0]} radius={0.06}>
              <meshStandardMaterial color="#10b981" emissive="#047857" emissiveIntensity={0.4} />
            </RoundedBox>
          ))}
          <Label3D position={[-3.3, 0.1, 0]} distanceFactor={13}>
            <div className="whitespace-nowrap rounded border border-emerald-500/50 bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] text-emerald-200">
              L2 ({l2Count} Base Fría)
            </div>
          </Label3D>
        </group>

        <Label3D position={[0, 2.35, 0]} distanceFactor={13}>
          <div className="whitespace-nowrap rounded border border-violet-500/50 bg-slate-950/95 px-2.5 py-0.5 font-mono text-[10px] text-violet-200">
            {lastScanLabel}
          </div>
        </Label3D>
      </group>
    </group>
  );
};

export const StorageReplication3DLab: React.FC = () => {
  const [mode, setMode] = useState<StorageLabMode>('quorum');
  const [paused, setPaused] = useState(false);

  // Quorum state
  const [n, setN] = useState(5);
  const [w, setW] = useState(2);
  const [r, setR] = useState(2);
  const [outcome, setOutcome] = useState<QuorumOutcome>({
    latestVersion: 2,
    writtenNodes: [0, 1],
    readNodes: [2, 3],
    overlapNodes: [],
    staleRead: true,
    nodeVersions: [2, 2, 1, 1, 1],
  });

  // LSM-Tree state
  const [memFill, setMemFill] = useState(0.45);
  const [l0Count, setL0Count] = useState(3);
  const [l1Count, setL1Count] = useState(2);
  const [l2Count, setL2Count] = useState(2);
  const [bloomActive, setBloomActive] = useState(true);
  const [lastScanLabel, setLastScanLabel] = useState('Listo: inyecta escrituras o simula lectura');

  const runQuorumExperiment = (nextN = n, nextW = w, nextR = r) => {
    const newVer = outcome.latestVersion + 1;
    // Choose W distinct nodes starting from index 0
    const writtenNodes = Array.from({ length: nextW }, (_, i) => i);
    // Choose R nodes adversarially from the end to expose stale read when W+R <= N!
    const readNodes = Array.from({ length: nextR }, (_, i) => nextN - 1 - i);
    const overlapNodes = readNodes.filter((idx) => writtenNodes.includes(idx));
    const nodeVersions = Array.from({ length: nextN }, (_, i) =>
      writtenNodes.includes(i) ? newVer : newVer - 1
    );
    setOutcome({
      latestVersion: newVer,
      writtenNodes,
      readNodes,
      overlapNodes,
      staleRead: overlapNodes.length === 0,
      nodeVersions,
    });
  };

  const strongQuorum = isStrongQuorum(n, w, r);

  const ingestWrites = () => {
    const next = memFill + 0.4;
    if (next >= 1) {
      setMemFill(0.15);
      setL0Count((c) => Math.min(5, c + 1));
      setLastScanLabel('MemTable llena → Flush secuencial a nuevo SSTable L0!');
    } else {
      setMemFill(next);
      setLastScanLabel('Escritura append-only en WAL + MemTable (O(1) disco)');
    }
  };

  const runCompaction = () => {
    if (l0Count <= 1) {
      setLastScanLabel('Compactación no necesaria (L0 ya está limpia)');
      return;
    }
    setL0Count(1);
    setL1Count((c) => Math.min(4, c + 1));
    if (l1Count >= 3) setL2Count((c) => Math.min(3, c + 1));
    setLastScanLabel('Compaction ejecutada: SSTables fusionadas y tombstones eliminados');
  };

  const simulateMissingKeyRead = () => {
    if (bloomActive) {
      setLastScanLabel(`Bloom Filter descartó ${l0Count + l1Count} SSTables en RAM → 0 lecturas a disco!`);
    } else {
      setLastScanLabel(`Sin Bloom Filter: ¡escaneó ${l0Count + l1Count + l2Count} SSTables en disco (alta Read Amplification)!`);
    }
  };

  const telemetry: TelemetryMetric[] =
    mode === 'quorum'
      ? [
          {
            label: 'Condición W + R > N',
            value: `${w} + ${r} ${strongQuorum ? '>' : '≤'} ${n}`,
            tone: strongQuorum ? 'emerald' : 'red',
            hint: strongQuorum ? 'Quórum Estricto (Solape garantizado)' : '¡Vulnerable a Stale Read!',
          },
          {
            label: 'Nodos en Intersección',
            value: `${outcome.overlapNodes.length} nodo(s)`,
            tone: outcome.overlapNodes.length > 0 ? 'emerald' : 'red',
            hint: outcome.staleRead ? 'Conjuntos W y R disjuntos' : 'Versión más nueva ganadora',
          },
          {
            label: 'Tolerancia Fallos Write',
            value: `${n - w} nodos`,
            tone: 'cyan',
            hint: `Requiere ${w}/${n} réplicas vivas`,
          },
          {
            label: 'Tolerancia Fallos Read',
            value: `${n - r} nodos`,
            tone: 'violet',
            hint: `Requiere ${r}/${n} réplicas vivas`,
          },
        ]
      : [
          {
            label: 'MemTable (RAM)',
            value: `${Math.round(memFill * 100)}%`,
            tone: memFill > 0.8 ? 'amber' : 'cyan',
            hint: 'Flush automático al 100%',
          },
          {
            label: 'SSTables L0 (Sin fusionar)',
            value: `${l0Count} archivos`,
            tone: l0Count >= 4 ? 'red' : 'amber',
            hint: l0Count >= 4 ? 'Requiere Compaction urgente' : 'Nivel saludable',
          },
          {
            label: 'Read Amplification',
            value: bloomActive ? '1× (Bloom)' : `${l0Count + l1Count + l2Count}× discos`,
            tone: bloomActive ? 'emerald' : 'red',
            hint: bloomActive ? 'Descarte O(1) en RAM' : 'Escaneo de cada SSTable',
          },
          {
            label: 'Capas Compactadas',
            value: `L1: ${l1Count} · L2: ${l2Count}`,
            tone: 'emerald',
            hint: 'Inmutables ordenadas por clave',
          },
        ];

  return (
    <LabCanvasShell
      title="Laboratorio 3D: Quorums de Replicación (W+R>N) & Motor LSM-Tree"
      subtitle="Demuestra visualmente por qué W+R<=N provoca Stale Reads y cómo un LSM-Tree absorbe escrituras y compacta SSTables."
      cameraPosition={mode === 'quorum' ? [0, 6.2, 10.6] : [0.2, 4.8, 11.4]}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onReset={() => {
        setMemFill(0.45);
        setL0Count(3);
        setL1Count(2);
        setL2Count(2);
        runQuorumExperiment(n, w, r);
      }}
      telemetry={telemetry}
      legend={
        mode === 'quorum'
          ? [
              { color: '#06b6d4', label: 'Réplica Escrita (W)' },
              { color: '#8b5cf6', label: 'Réplica Leída (R)' },
              { color: '#10b981', label: 'Solape W ∩ R (Fresco)' },
              { color: '#ef4444', label: 'Stale Read detectado' },
            ]
          : [
              { color: '#06b6d4', label: 'WAL / MemTable (RAM)' },
              { color: '#f59e0b', label: 'SSTables L0 (Flush)' },
              { color: '#10b981', label: 'SSTables L2 (Compactadas)' },
              { color: '#a855f7', label: 'Bloom Filter' },
            ]
      }
      controls={
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMode('quorum')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  mode === 'quorum'
                    ? 'border border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                <Database className="h-3.5 w-3.5" />
                1. Quorums & Replicación (N, W, R)
              </button>
              <button
                type="button"
                onClick={() => setMode('lsm-tree')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  mode === 'lsm-tree'
                    ? 'border border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                2. Motor LSM-Tree (WAL → SSTables → Compaction)
              </button>
            </div>

            {mode === 'quorum' ? (
              <button
                type="button"
                onClick={() => runQuorumExperiment(n, w, r)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
              >
                <PlayCircle className="h-3.5 w-3.5" />
                Ejecutar Write + Read Inmediato
              </button>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={ingestWrites}
                  className="rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30"
                >
                  + Ráfaga Escrituras
                </button>
                <button
                  type="button"
                  onClick={runCompaction}
                  className="rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/30"
                >
                  Disparar Compaction
                </button>
                <button
                  type="button"
                  onClick={simulateMissingKeyRead}
                  className="rounded-lg border border-violet-400/50 bg-violet-500/20 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/30"
                >
                  Buscar Clave Inexistente
                </button>
              </div>
            )}
          </div>

          {mode === 'quorum' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block text-xs text-slate-300">
                <div className="mb-1 flex justify-between font-mono">
                  <span>Réplicas Totales (N)</span>
                  <span className="text-slate-100">N = {n}</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={5}
                  step={2}
                  value={n}
                  onChange={(e) => {
                    const nextN = Number(e.target.value);
                    const nextW = Math.min(w, nextN);
                    const nextR = Math.min(r, nextN);
                    setN(nextN);
                    setW(nextW);
                    setR(nextR);
                    runQuorumExperiment(nextN, nextW, nextR);
                  }}
                  className="w-full accent-slate-300"
                />
              </label>
              <label className="block text-xs text-slate-300">
                <div className="mb-1 flex justify-between font-mono">
                  <span>Quórum Escritura (W)</span>
                  <span className="text-cyan-300">W = {w}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={n}
                  step={1}
                  value={w}
                  onChange={(e) => {
                    const nextW = Number(e.target.value);
                    setW(nextW);
                    runQuorumExperiment(n, nextW, r);
                  }}
                  className="w-full accent-cyan-400"
                />
              </label>
              <label className="block text-xs text-slate-300">
                <div className="mb-1 flex justify-between font-mono">
                  <span>Quórum Lectura (R)</span>
                  <span className="text-violet-300">R = {r}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={n}
                  step={1}
                  value={r}
                  onChange={(e) => {
                    const nextR = Number(e.target.value);
                    setR(nextR);
                    runQuorumExperiment(n, w, nextR);
                  }}
                  className="w-full accent-violet-400"
                />
              </label>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <button
                type="button"
                onClick={() => setBloomActive((b) => !b)}
                className={`rounded-lg border px-3 py-1.5 font-medium ${
                  bloomActive
                    ? 'border-violet-400/60 bg-violet-500/20 text-violet-200'
                    : 'border-slate-700 bg-slate-800/70 text-slate-400'
                }`}
              >
                Bloom Filters por SSTable: {bloomActive ? 'ACTIVOS' : 'DESACTIVADOS'}
              </button>
              <span className="text-slate-400">
                Prueba llenar la MemTable al 100%, compactar L0→L1 y buscar una clave inexistente con y sin Bloom Filter.
              </span>
            </div>
          )}
        </div>
      }
    >
      {mode === 'quorum' ? (
        <QuorumScene n={n} outcome={outcome} paused={paused} />
      ) : (
        <LsmTreeScene
          memFill={memFill}
          l0Count={l0Count}
          l1Count={l1Count}
          l2Count={l2Count}
          bloomActive={bloomActive}
          lastScanLabel={lastScanLabel}
          paused={paused}
        />
      )}
    </LabCanvasShell>
  );
};
