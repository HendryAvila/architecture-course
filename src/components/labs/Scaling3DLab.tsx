import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { ServerCrash, Plus, Minus } from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';
import { universalScalabilityLaw, uslPeakNodes } from '../../lib/formulas';

type ScalingMode = 'cluster-usl' | 'consistent-hashing';
type BalanceAlgo = 'round-robin' | 'p2c';

const NODE_COLORS = ['#06b6d4', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#3b82f6'];

// Deterministic simple hash 0..360 deg for consistent ring demo
function simpleHashDeg(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 3600) / 10;
}

interface ClusterSceneProps {
  nodeCount: number;
  sigma: number;
  kappa: number;
  failedNodeIndex: number | null;
  algo: BalanceAlgo;
  paused: boolean;
}

const PACKET_COUNT = 24;

const ClusterUslScene: React.FC<ClusterSceneProps> = ({
  nodeCount,
  sigma,
  kappa,
  failedNodeIndex,
  algo,
  paused,
}) => {
  const lbRef = useRef<THREE.Mesh>(null);
  const packetMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const packetState = useRef(
    Array.from({ length: PACKET_COUNT }, (_, i) => ({
      t: (i / PACKET_COUNT) % 1,
      targetNode: i % Math.max(1, nodeCount),
    }))
  );
  const barRefs = useRef<(THREE.Mesh | null)[]>([]);

  const nodePositions = useMemo<[number, number, number][]>(() => {
    return Array.from({ length: nodeCount }, (_, i) => {
      const span = Math.min(Math.PI * 0.85, 0.38 * (nodeCount - 1) + 0.5);
      const angle = nodeCount === 1 ? 0 : -span / 2 + (i / (nodeCount - 1)) * span;
      return [2.2 + Math.cos(angle) * 3.4, -0.4, Math.sin(angle) * 4.4];
    });
  }, [nodeCount]);

  // Cross-node coherency links (O(N^2)) when kappa > 0
  const coherencyEdges = useMemo<[number, number, number][][]>(() => {
    if (kappa <= 0.002) return [];
    const edges: [number, number, number][][] = [];
    for (let i = 0; i < nodePositions.length; i++) {
      if (i === failedNodeIndex) continue;
      for (let j = i + 1; j < nodePositions.length; j++) {
        if (j === failedNodeIndex) continue;
        const a = nodePositions[i];
        const b = nodePositions[j];
        edges.push([
          [a[0], a[1] + 0.8, a[2]],
          [b[0], b[1] + 0.8, b[2]],
        ]);
      }
    }
    return edges;
  }, [nodePositions, kappa, failedNodeIndex]);

  const activeCount = failedNodeIndex !== null && failedNodeIndex < nodeCount ? Math.max(1, nodeCount - 1) : nodeCount;
  const effCapacity = universalScalabilityLaw(activeCount, sigma, kappa);
  const peak = uslPeakNodes(sigma, kappa);
  const isRetrograde = peak !== null && activeCount > peak;

  useFrame((state, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    if (lbRef.current && dt > 0) {
      lbRef.current.rotation.y += dt * 0.8;
    }

    const speed = Math.max(0.32, Math.min(1.15, effCapacity / Math.max(1, activeCount) + 0.25));

    for (let i = 0; i < PACKET_COUNT; i++) {
      const p = packetState.current[i];
      const mesh = packetMeshes.current[i];
      if (!mesh) continue;

      if (dt > 0) {
        p.t += dt * speed;
        if (p.t >= 1) {
          p.t -= 1;
          // Choose target server avoiding failed node
          const healthyIndices = Array.from({ length: nodeCount }, (_, idx) => idx).filter(
            (idx) => idx !== failedNodeIndex
          );
          if (healthyIndices.length > 0) {
            if (algo === 'p2c' && healthyIndices.length >= 2) {
              const a = healthyIndices[Math.floor(Math.random() * healthyIndices.length)];
              const b = healthyIndices[Math.floor(Math.random() * healthyIndices.length)];
              p.targetNode = a < b ? a : b; // P2C prefers healthier lower-load choice
            } else {
              p.targetNode = healthyIndices[i % healthyIndices.length];
            }
          }
        }
      }

      const target = nodePositions[Math.min(p.targetNode, nodePositions.length - 1)] ?? [3, 0, 0];
      if (p.t < 0.35) {
        const u = p.t / 0.35;
        mesh.position.set(-5.8 + u * 3.8, 0.25, 0);
      } else {
        const u = (p.t - 0.35) / 0.65;
        mesh.position.set(
          -2.0 + (target[0] + 2.0) * u,
          0.25 + Math.sin(u * Math.PI) * 0.65,
          target[2] * u
        );
      }
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.color.set(isRetrograde ? '#f59e0b' : '#10b981');
      mat.emissive.set(isRetrograde ? '#b45309' : '#047857');
    }

    // Animate load bars
    const time = state.clock.elapsedTime;
    for (let i = 0; i < nodeCount; i++) {
      const bar = barRefs.current[i];
      if (!bar) continue;
      if (i === failedNodeIndex) {
        bar.scale.y = 0.05;
        continue;
      }
      const jitter = Math.sin(time * 2.5 + i * 1.1) * 0.08;
      const loadRatio = Math.min(1.15, Math.max(0.2, 0.35 + kappa * activeCount * 2.2 + sigma * 1.5 + jitter));
      bar.scale.y = loadRatio;
      bar.position.y = -0.8 + loadRatio * 0.85;
    }
  });

  return (
    <group>
      {/* Client Source */}
      <group position={[-6.0, -0.4, 0]}>
        <RoundedBox args={[1.3, 2.0, 1.5]} radius={0.12}>
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </RoundedBox>
        <Label3D position={[0, 1.55, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-sky-500/40 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-sky-300">
            Tráfico Global
          </div>
        </Label3D>
      </group>

      {/* L7 Load Balancer Core */}
      <group position={[-2.0, 0.1, 0]}>
        <mesh ref={lbRef}>
          <octahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0284c7"
            emissiveIntensity={0.65}
            metalness={0.3}
            roughness={0.25}
          />
        </mesh>
        <Label3D position={[0, 1.55, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-cyan-500/50 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
            LB L7 ({algo === 'p2c' ? 'P2C' : 'Round Robin'})
          </div>
        </Label3D>
      </group>

      {/* Routing lines from LB to each node */}
      {nodePositions.map((pos, idx) => (
        <Line
          key={`route-${idx}`}
          points={[
            [-1.3, 0.1, 0],
            [pos[0] - 0.5, pos[1] + 0.3, pos[2]],
          ]}
          color={idx === failedNodeIndex ? '#7f1d1d' : '#1e3a5f'}
          lineWidth={1.3}
          dashed
          dashSize={0.22}
          gapSize={0.16}
        />
      ))}

      {/* O(N^2) Coherency Sync Arcs (USL kappa penalty!) */}
      {coherencyEdges.map((edge, idx) => (
        <Line
          key={`coh-${idx}`}
          points={edge}
          color={isRetrograde ? '#f43f5e' : '#a855f7'}
          lineWidth={isRetrograde ? 1.8 : 1.1}
          transparent
          opacity={Math.min(0.9, 0.25 + kappa * 12)}
        />
      ))}

      {/* Server Instance Towers */}
      {nodePositions.map((pos, idx) => {
        const dead = idx === failedNodeIndex;
        return (
          <group key={`node-${idx}`} position={pos}>
            <RoundedBox args={[1.0, 2.0, 1.0]} radius={0.1}>
              <meshStandardMaterial
                color={dead ? '#451a1f' : '#334155'}
                emissive={dead ? '#7f1d1d' : '#1e293b'}
                emissiveIntensity={dead ? 0.6 : 0.25}
                metalness={0.22}
                roughness={0.4}
              />
            </RoundedBox>
            <mesh
              ref={(el) => {
                barRefs.current[idx] = el;
              }}
              position={[0, 0, 0.56]}
            >
              <boxGeometry args={[0.55, 1.5, 0.1]} />
              <meshStandardMaterial
                color={dead ? '#ef4444' : isRetrograde ? '#f59e0b' : '#10b981'}
                emissive={dead ? '#dc2626' : isRetrograde ? '#d97706' : '#059669'}
                emissiveIntensity={0.6}
              />
            </mesh>
            <Label3D position={[0, 1.45, 0]} distanceFactor={14}>
              <div
                className={`whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] ${
                  dead
                    ? 'border-rose-500/60 bg-rose-950/90 text-rose-200'
                    : 'border-slate-700 bg-slate-950/90 text-slate-200'
                }`}
              >
                {dead ? `Srv #${idx + 1} CAÍDO` : `Srv #${idx + 1}`}
              </div>
            </Label3D>
          </group>
        );
      })}

      {/* Animated Request Spheres */}
      {Array.from({ length: PACKET_COUNT }).map((_, i) => (
        <mesh
          key={`pkt-${i}`}
          ref={(el) => {
            packetMeshes.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.8} />
        </mesh>
      ))}
    </group>
  );
};

interface RingSceneProps {
  serverIds: number[];
  vnodes: number;
  useModulo: boolean;
  remappedKeys: Set<number>;
  paused: boolean;
}

const KEY_COUNT = 32;
const RING_RADIUS = 3.5;

const ConsistentHashRingScene: React.FC<RingSceneProps> = ({
  serverIds,
  vnodes,
  useModulo,
  remappedKeys,
  paused,
}) => {
  const groupRef = useRef<THREE.Group>(null);

  const vnodeMarkers = useMemo(() => {
    const markers: { deg: number; serverId: number; color: string; isPrimary: boolean }[] = [];
    for (const id of serverIds) {
      const color = NODE_COLORS[(id - 1) % NODE_COLORS.length];
      for (let v = 0; v < vnodes; v++) {
        markers.push({
          deg: simpleHashDeg(`srv-${id}-vnode-${v}`),
          serverId: id,
          color,
          isPrimary: v === 0,
        });
      }
    }
    markers.sort((a, b) => a.deg - b.deg);
    return markers;
  }, [serverIds, vnodes]);

  const keyPoints = useMemo(() => {
    return Array.from({ length: KEY_COUNT }, (_, k) => {
      const deg = simpleHashDeg(`user-session-key-${k}`);
      let ownerId = serverIds[0] ?? 1;
      if (useModulo) {
        ownerId = serverIds[k % serverIds.length] ?? 1;
      } else if (vnodeMarkers.length > 0) {
        const found = vnodeMarkers.find((m) => m.deg >= deg) ?? vnodeMarkers[0];
        ownerId = found.serverId;
      }
      return {
        k,
        deg,
        ownerId,
        color: NODE_COLORS[(ownerId - 1) % NODE_COLORS.length],
        remapped: remappedKeys.has(k),
      };
    });
  }, [serverIds, useModulo, vnodeMarkers, remappedKeys]);

  useFrame((_, rawDelta) => {
    if (paused || !groupRef.current) return;
    groupRef.current.rotation.y += Math.min(rawDelta, 0.05) * 0.14;
  });

  return (
    <group ref={groupRef} position={[0, 0.1, 0]}>
      {/* Main Hash Ring Torus */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RING_RADIUS, 0.07, 16, 80]} />
        <meshStandardMaterial color="#334155" emissive="#1e3a5f" emissiveIntensity={0.6} />
      </mesh>

      {/* Virtual Nodes on Ring */}
      {!useModulo &&
        vnodeMarkers.map((m, idx) => {
          const rad = (m.deg * Math.PI) / 180;
          const x = Math.cos(rad) * RING_RADIUS;
          const z = Math.sin(rad) * RING_RADIUS;
          return (
            <group key={`vn-${idx}`} position={[x, 0.25, z]}>
              <mesh>
                <cylinderGeometry args={[m.isPrimary ? 0.24 : 0.15, m.isPrimary ? 0.24 : 0.15, m.isPrimary ? 0.9 : 0.55, 16]} />
                <meshStandardMaterial color={m.color} emissive={m.color} emissiveIntensity={0.65} />
              </mesh>
              {m.isPrimary && (
                <Label3D position={[0, 0.85, 0]} distanceFactor={14}>
                  <div className="whitespace-nowrap rounded border border-slate-700 bg-slate-950/90 px-1.5 py-0.5 font-mono text-[9px] text-white">
                    N{m.serverId}
                  </div>
                </Label3D>
              )}
            </group>
          );
        })}

      {/* Data Keys around ring (inner orbit) */}
      {keyPoints.map((kp) => {
        const rad = (kp.deg * Math.PI) / 180;
        const r = RING_RADIUS - 0.68;
        return (
          <mesh key={`key-${kp.k}`} position={[Math.cos(rad) * r, kp.remapped ? 0.55 : 0.0, Math.sin(rad) * r]}>
            <sphereGeometry args={[kp.remapped ? 0.17 : 0.11, 12, 12]} />
            <meshStandardMaterial
              color={kp.remapped ? '#ef4444' : kp.color}
              emissive={kp.remapped ? '#dc2626' : kp.color}
              emissiveIntensity={kp.remapped ? 1.2 : 0.55}
            />
          </mesh>
        );
      })}

      {/* Center Core Info */}
      <Label3D position={[0, 0.4, 0]} distanceFactor={13}>
        <div className="whitespace-nowrap rounded-lg border border-cyan-500/40 bg-slate-950/90 px-3 py-1 text-center font-mono text-[10px] text-cyan-200">
          {useModulo ? 'hash(k) % N (Naive)' : `Anillo Consistent Hash (${vnodes} vnodes/srv)`}
        </div>
      </Label3D>
    </group>
  );
};

export const Scaling3DLab: React.FC = () => {
  const [mode, setMode] = useState<ScalingMode>('cluster-usl');
  const [nodeCount, setNodeCount] = useState(5);
  const [sigma, setSigma] = useState(0.05);
  const [kappa, setKappa] = useState(0.02);
  const [algo, setAlgo] = useState<BalanceAlgo>('p2c');
  const [failedNodeIndex, setFailedNodeIndex] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);

  // Ring mode state
  const [ringServers, setRingServers] = useState<number[]>([1, 2, 3, 4]);
  const [vnodes, setVnodes] = useState(4);
  const [useModulo, setUseModulo] = useState(false);
  const [remappedKeys, setRemappedKeys] = useState<Set<number>>(new Set());

  const computeOwners = (servers: number[], vnodeCnt: number, modulo: boolean): number[] => {
    const markers: { deg: number; serverId: number }[] = [];
    for (const id of servers) {
      for (let v = 0; v < vnodeCnt; v++) {
        markers.push({ deg: simpleHashDeg(`srv-${id}-vnode-${v}`), serverId: id });
      }
    }
    markers.sort((a, b) => a.deg - b.deg);
    return Array.from({ length: KEY_COUNT }, (_, k) => {
      if (modulo) return servers[k % servers.length];
      const deg = simpleHashDeg(`user-session-key-${k}`);
      const found = markers.find((m) => m.deg >= deg) ?? markers[0];
      return found.serverId;
    });
  };

  const updateRingServers = (nextServers: number[]) => {
    const prevOwners = computeOwners(ringServers, vnodes, useModulo);
    const nextOwners = computeOwners(nextServers, vnodes, useModulo);
    const moved = new Set<number>();
    for (let k = 0; k < KEY_COUNT; k++) {
      if (prevOwners[k] !== nextOwners[k]) moved.add(k);
    }
    setRingServers(nextServers);
    setRemappedKeys(moved);
  };

  const activeNodes = failedNodeIndex !== null && failedNodeIndex < nodeCount ? Math.max(1, nodeCount - 1) : nodeCount;
  const capacity = universalScalabilityLaw(activeNodes, sigma, kappa);
  const peak = uslPeakNodes(sigma, kappa);
  const retrograde = peak !== null && activeNodes > peak;
  const remapPct = Math.round((remappedKeys.size / KEY_COUNT) * 100);

  const telemetry: TelemetryMetric[] =
    mode === 'cluster-usl'
      ? [
          {
            label: 'Capacidad Efectiva C(N)',
            value: `${capacity.toFixed(2)}×`,
            tone: retrograde ? 'red' : 'emerald',
            hint: `Ideal lineal: ${activeNodes}.00×`,
          },
          {
            label: 'Punto Óptimo N* (USL)',
            value: peak === null ? '∞ (sin κ)' : `${peak} nodos`,
            tone: retrograde ? 'amber' : 'cyan',
            hint: retrograde ? '¡Rendimiento retrógrado activo!' : 'Dentro de zona óptima',
          },
          {
            label: 'Enlaces Coherencia O(N²)',
            value: `${(activeNodes * (activeNodes - 1)) / 2}`,
            tone: kappa > 0.025 ? 'violet' : 'neutral',
            hint: `σ=${sigma.toFixed(2)}, κ=${kappa.toFixed(3)}`,
          },
          {
            label: 'Instancias Sanas',
            value: `${activeNodes} / ${nodeCount}`,
            tone: failedNodeIndex !== null ? 'amber' : 'emerald',
            hint: algo === 'p2c' ? 'Balanceo P2C' : 'Round Robin',
          },
        ]
      : [
          {
            label: 'Servidores en Anillo',
            value: `${ringServers.length} nodos`,
            tone: 'cyan',
            hint: `${ringServers.length * vnodes} puntos virtuales`,
          },
          {
            label: 'Claves Remapeadas',
            value: `${remappedKeys.size} / ${KEY_COUNT} (${remapPct}%)`,
            tone: remapPct > 50 ? 'red' : remapPct > 0 ? 'emerald' : 'neutral',
            hint: useModulo ? '¡Tormenta de cache misses!' : `Esperado teórico: ~${Math.round(100 / ringServers.length)}%`,
          },
          {
            label: 'Estrategia Activa',
            value: useModulo ? 'hash % N' : 'Consistent Ring',
            tone: useModulo ? 'amber' : 'emerald',
            hint: useModulo ? 'Acoplado a N total' : 'Karger et al. (1997)',
          },
          {
            label: 'Virtual Nodes / Nodo',
            value: `${vnodes}`,
            tone: 'violet',
            hint: vnodes >= 4 ? 'Carga bien distribuida' : 'Alta varianza de arcos',
          },
        ];

  return (
    <LabCanvasShell
      title="Laboratorio 3D: Escalado Horizontal (USL) & Anillo Consistent Hashing"
      subtitle="Comprueba visualmente el rendimiento retrógrado de la Universal Scalability Law y la migración mínima de claves con Virtual Nodes."
      cameraPosition={mode === 'cluster-usl' ? [0.5, 6.8, 12.2] : [0, 6.2, 9.5]}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onReset={() => {
        setFailedNodeIndex(null);
        setRemappedKeys(new Set());
      }}
      telemetry={telemetry}
      legend={
        mode === 'cluster-usl'
          ? [
              { color: '#10b981', label: 'Tráfico sano' },
              { color: '#a855f7', label: 'Sincronización O(N²) (κ)' },
              { color: '#f59e0b', label: 'Zona retrógrada (> N*)' },
              { color: '#ef4444', label: 'Instancia caída' },
            ]
          : [
              { color: '#06b6d4', label: 'Servidores y vnodes' },
              { color: '#ef4444', label: 'Claves remapeadas (cache miss)' },
            ]
      }
      controls={
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMode('cluster-usl')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  mode === 'cluster-usl'
                    ? 'border border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                1. Clúster + Load Balancer + USL
              </button>
              <button
                type="button"
                onClick={() => setMode('consistent-hashing')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  mode === 'consistent-hashing'
                    ? 'border border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                2. Anillo Consistent Hashing + vnodes
              </button>
            </div>

            {mode === 'cluster-usl' ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAlgo((a) => (a === 'p2c' ? 'round-robin' : 'p2c'))}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500/50"
                >
                  Algoritmo: {algo === 'p2c' ? 'Power of 2 Choices' : 'Round Robin'}
                </button>
                <button
                  type="button"
                  onClick={() => setFailedNodeIndex((prev) => (prev === 1 ? null : 1))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
                >
                  <ServerCrash className="h-3.5 w-3.5" />
                  {failedNodeIndex === 1 ? 'Recuperar Srv #2' : 'Simular Caída Srv #2'}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUseModulo((m) => !m);
                    setRemappedKeys(new Set());
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    useModulo
                      ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                      : 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                  }`}
                >
                  {useModulo ? 'Modo: hash(k) % N' : 'Modo: Consistent Hashing'}
                </button>
                <button
                  type="button"
                  disabled={ringServers.length >= 6}
                  onClick={() => updateRingServers([...ringServers, Math.max(...ringServers) + 1])}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1.5 text-xs text-cyan-200 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" /> Añadir Nodo
                </button>
                <button
                  type="button"
                  disabled={ringServers.length <= 2}
                  onClick={() => updateRingServers(ringServers.slice(0, -1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-500/15 px-2.5 py-1.5 text-xs text-rose-200 disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" /> Quitar Nodo
                </button>
              </div>
            )}
          </div>

          {mode === 'cluster-usl' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block text-xs text-slate-300">
                <div className="mb-1 flex justify-between font-mono">
                  <span>Instancias (N)</span>
                  <span className="text-cyan-300">{nodeCount} servidores</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={8}
                  step={1}
                  value={nodeCount}
                  onChange={(e) => setNodeCount(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </label>
              <label className="block text-xs text-slate-300">
                <div className="mb-1 flex justify-between font-mono">
                  <span>Contención (σ)</span>
                  <span className="text-amber-300">{sigma.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.25}
                  step={0.01}
                  value={sigma}
                  onChange={(e) => setSigma(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </label>
              <label className="block text-xs text-slate-300">
                <div className="mb-1 flex justify-between font-mono">
                  <span>Coherencia (κ)</span>
                  <span className="text-violet-300">{kappa.toFixed(3)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.06}
                  step={0.005}
                  value={kappa}
                  onChange={(e) => setKappa(Number(e.target.value))}
                  className="w-full accent-violet-400"
                />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs text-slate-300">
                <div className="mb-1 flex justify-between font-mono">
                  <span>Virtual Nodes por Servidor</span>
                  <span className="text-violet-300">{vnodes} vnodes</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={1}
                  disabled={useModulo}
                  value={vnodes}
                  onChange={(e) => {
                    setVnodes(Number(e.target.value));
                    setRemappedKeys(new Set());
                  }}
                  className="w-full accent-violet-400 disabled:opacity-40"
                />
              </label>
              <div className="flex items-center text-xs text-slate-400">
                Pulsa <strong className="mx-1 text-slate-200">Añadir / Quitar Nodo</strong> en ambos modos para observar en rojo exactamente cuántas claves se invalidan al escalar.
              </div>
            </div>
          )}
        </div>
      }
    >
      {mode === 'cluster-usl' ? (
        <ClusterUslScene
          nodeCount={nodeCount}
          sigma={sigma}
          kappa={kappa}
          failedNodeIndex={failedNodeIndex}
          algo={algo}
          paused={paused}
        />
      ) : (
        <ConsistentHashRingScene
          serverIds={ringServers}
          vnodes={vnodes}
          useModulo={useModulo}
          remappedKeys={remappedKeys}
          paused={paused}
        />
      )}
    </LabCanvasShell>
  );
};
