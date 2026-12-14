import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Skull, Split, Send, Shield } from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';
import { raftMajority } from '../../lib/formulas';

type LabMode = 'raft' | 'circuit-breaker';
type RaftRole = 'leader' | 'follower' | 'candidate' | 'dead';

interface RaftNode {
  id: number;
  role: RaftRole;
  term: number;
  logLength: number;
  partition: 'A' | 'B'; // A = majority (3 nodes), B = minority (2 nodes) when partitioned
}

interface RaftSceneProps {
  nodes: RaftNode[];
  partitioned: boolean;
  pulseSeq: number;
  paused: boolean;
}

const RaftClusterScene: React.FC<RaftSceneProps> = ({
  nodes,
  partitioned,
  pulseSeq,
  paused,
}) => {
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const pulseProgressRef = useRef(0);
  const prevSeq = useRef(pulseSeq);

  useEffect(() => {
    if (pulseSeq !== prevSeq.current) {
      prevSeq.current = pulseSeq;
      pulseProgressRef.current = 0.01;
    }
  }, [pulseSeq]);

  const positions = useMemo<[number, number, number][]>(() => {
    // 3 nodes on right (partition A: indices 0,1,2), 2 nodes on left (partition B: indices 3,4)
    return [
      [2.6, -0.4, -2.5],
      [4.5, -0.4, 0.2],
      [2.3, -0.4, 2.7],
      [-3.1, -0.4, -2.0],
      [-3.1, -0.4, 2.2],
    ];
  }, []);

  const leaderIdx = nodes.findIndex((nd) => nd.role === 'leader' && (!partitioned || nd.partition === 'A'));
  const leaderPos = leaderIdx >= 0 ? positions[leaderIdx] : [0, 0, 0];

  useFrame((_, rawDelta) => {
    if (paused) return;
    const dt = Math.min(rawDelta, 0.05);
    if (pulseRingRef.current) {
      if (pulseProgressRef.current > 0) {
        pulseProgressRef.current += dt * 1.1;
        if (pulseProgressRef.current >= 1) pulseProgressRef.current = 0;
        const sc = 0.6 + pulseProgressRef.current * 4.2;
        pulseRingRef.current.visible = true;
        pulseRingRef.current.scale.set(sc, sc, 1);
      } else {
        pulseRingRef.current.visible = false;
      }
    }
  });

  const roleColor = (role: RaftRole): string => {
    switch (role) {
      case 'leader':
        return '#10b981';
      case 'candidate':
        return '#f59e0b';
      case 'dead':
        return '#ef4444';
      default:
        return '#38bdf8';
    }
  };

  return (
    <group>
      {/* Network Partition Laser Wall (3 vs 2) */}
      {partitioned && (
        <group position={[-0.3, 0.4, 0]}>
          <mesh>
            <boxGeometry args={[0.14, 3.6, 7.6]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#dc2626"
              emissiveIntensity={0.85}
              transparent
              opacity={0.38}
            />
          </mesh>
          <Label3D position={[0, -0.35, 4.15]} distanceFactor={15}>
            <div className="whitespace-nowrap rounded border border-rose-500/70 bg-rose-950/95 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-200">
              PARTICIÓN (2/5 | 3/5)
            </div>
          </Label3D>
        </group>
      )}

      {/* Heartbeat pulse ring centered on active majority leader */}
      <mesh
        ref={pulseRingRef}
        position={[leaderPos[0], -0.2, leaderPos[2]]}
        rotation={[Math.PI / 2, 0, 0]}
        visible={false}
      >
        <torusGeometry args={[1, 0.05, 10, 48]} />
        <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={1} transparent opacity={0.7} />
      </mesh>

      {/* Replication / Heartbeat Lines */}
      {nodes.map((nd, i) => {
        if (nd.role !== 'leader') return null;
        return nodes.map((peer, j) => {
          if (i === j || peer.role === 'dead') return null;
          const blocked = partitioned && nd.partition !== peer.partition;
          if (blocked) return null;
          const isMajority = !partitioned || nd.partition === 'A';
          return (
            <Line
              key={`hb-${i}-${j}`}
              points={[
                [positions[i][0], 0.3, positions[i][2]],
                [positions[j][0], 0.3, positions[j][2]],
              ]}
              color={isMajority ? '#10b981' : '#f59e0b'}
              lineWidth={isMajority ? 2 : 1.4}
              dashed={!isMajority}
              dashSize={0.25}
              gapSize={0.2}
            />
          );
        });
      })}

      {/* 5 Raft Nodes */}
      {nodes.map((nd, idx) => {
        const pos = positions[idx];
        const col = roleColor(nd.role);
        const isStaleMinorityLeader = partitioned && nd.partition === 'B' && nd.role === 'leader';

        return (
          <group key={nd.id} position={pos}>
            <mesh>
              <cylinderGeometry args={[0.78, 0.88, 1.5, 24]} />
              <meshStandardMaterial
                color={nd.role === 'dead' ? '#3f161c' : '#334155'}
                metalness={0.22}
                roughness={0.4}
              />
            </mesh>
            {/* Status Collar Ring */}
            <mesh position={[0, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.72, 0.1, 12, 32]} />
              <meshStandardMaterial
                color={isStaleMinorityLeader ? '#f59e0b' : col}
                emissive={isStaleMinorityLeader ? '#d97706' : col}
                emissiveIntensity={nd.role === 'dead' ? 0.3 : 0.9}
              />
            </mesh>
            {/* Stacked Committed Log Entries */}
            {Array.from({ length: Math.min(6, nd.logLength) }).map((_, l) => (
              <mesh key={l} position={[0, 1.05 + l * 0.28, 0]}>
                <boxGeometry args={[0.68, 0.2, 0.68]} />
                <meshStandardMaterial
                  color={isStaleMinorityLeader ? '#f59e0b' : '#06b6d4'}
                  emissive={isStaleMinorityLeader ? '#b45309' : '#0891b2'}
                  emissiveIntensity={0.55}
                />
              </mesh>
            ))}
            <Label3D position={[0, 2.65, 0]} distanceFactor={15}>
              <div className="whitespace-nowrap rounded border border-slate-700 bg-slate-950/95 px-2 py-0.5 text-center font-mono text-[9px]">
                <div style={{ color: isStaleMinorityLeader ? '#fbbf24' : col }} className="font-semibold">
                  N{nd.id} · {isStaleMinorityLeader ? 'LÍDER AISLADO' : nd.role.toUpperCase()}
                </div>
                <div className="text-slate-400">
                  Term {nd.term} · Log [{nd.logLength}]
                </div>
              </div>
            </Label3D>
          </group>
        );
      })}
    </group>
  );
};

interface CbSceneProps {
  cbEnabled: boolean;
  errorRate: number;
  paused: boolean;
  cbStateRef: React.MutableRefObject<{
    state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
    downstreamTemp: number;
    amplification: number;
    fastFailed: number;
    openTimer: number;
  }>;
}

const CB_POOL = 36;

const CircuitBreakerScene: React.FC<CbSceneProps> = ({ cbEnabled, errorRate, paused, cbStateRef }) => {
  const pktState = useRef(
    Array.from({ length: CB_POOL }, (_, i) => ({
      t: (i / CB_POOL) % 1,
      kind: 'normal' as 'normal' | 'retry' | 'fast-fail',
      laneZ: (Math.random() - 0.5) * 1.4,
    }))
  );
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const gateRef = useRef<THREE.Mesh>(null);
  const downstreamRef = useRef<THREE.Mesh>(null);

  useFrame((state, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    const st = cbStateRef.current;

    if (dt > 0) {
      // Transition circuit breaker state realistically
      if (!cbEnabled) {
        st.state = 'CLOSED';
        st.amplification = 1 + (errorRate / 100) * 4.0; // Up to 5x retry storm!
        st.downstreamTemp = Math.min(1.5, st.downstreamTemp + (errorRate > 40 ? dt * 0.4 : -dt * 0.3));
      } else {
        if (st.state === 'CLOSED' && errorRate >= 55) {
          st.state = 'OPEN';
          st.openTimer = 3.5;
        } else if (st.state === 'OPEN') {
          st.openTimer -= dt;
          st.downstreamTemp = Math.max(0.2, st.downstreamTemp - dt * 0.45);
          if (st.openTimer <= 0) {
            st.state = 'HALF_OPEN';
            st.openTimer = 2.0;
          }
        } else if (st.state === 'HALF_OPEN') {
          st.openTimer -= dt;
          if (st.openTimer <= 0) {
            st.state = errorRate >= 55 ? 'OPEN' : 'CLOSED';
            st.openTimer = 3.5;
          }
        } else {
          st.downstreamTemp = Math.max(0.2, st.downstreamTemp - dt * 0.35);
        }
        st.amplification = st.state === 'OPEN' ? 0.1 : 1.15;
      }

      const speed = !cbEnabled && errorRate > 40 ? 1.05 : 0.72;
      for (let i = 0; i < CB_POOL; i++) {
        const p = pktState.current[i];
        p.t += dt * speed;
        if (p.t >= 1) {
          p.t -= 1;
          if (cbEnabled && st.state === 'OPEN') {
            p.kind = 'fast-fail';
            st.fastFailed += 1;
          } else if (!cbEnabled && Math.random() < errorRate / 100) {
            p.kind = 'retry';
          } else {
            p.kind = 'normal';
          }
        }
      }
    }

    if (gateRef.current) {
      const mat = gateRef.current.material as THREE.MeshStandardMaterial;
      if (st.state === 'OPEN') {
        mat.color.set('#ef4444');
        mat.emissive.set('#dc2626');
      } else if (st.state === 'HALF_OPEN') {
        mat.color.set('#f59e0b');
        mat.emissive.set('#d97706');
      } else {
        mat.color.set('#10b981');
        mat.emissive.set('#059669');
      }
    }

    if (downstreamRef.current) {
      const mat = downstreamRef.current.material as THREE.MeshStandardMaterial;
      const hot = st.downstreamTemp > 0.9;
      mat.color.set(hot ? '#ef4444' : st.downstreamTemp > 0.55 ? '#f59e0b' : '#10b981');
      mat.emissive.set(hot ? '#dc2626' : st.downstreamTemp > 0.55 ? '#b45309' : '#059669');
      downstreamRef.current.position.x = hot ? 5.2 + Math.sin(state.clock.elapsedTime * 35) * 0.08 : 5.2;
    }

    for (let i = 0; i < CB_POOL; i++) {
      const p = pktState.current[i];
      const mesh = meshRefs.current[i];
      if (!mesh) continue;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (p.kind === 'fast-fail') {
        if (p.t < 0.45) {
          const u = p.t / 0.45;
          mesh.position.set(-5.2 + u * 5.0, 0.25, p.laneZ);
          mat.color.set('#38bdf8');
          mat.emissive.set('#0284c7');
        } else {
          const u = (p.t - 0.45) / 0.55;
          mesh.position.set(-0.2 - u * 4.5, 0.25 - u * 1.4, p.laneZ + u * 1.2);
          mat.color.set('#f59e0b');
          mat.emissive.set('#d97706');
        }
      } else if (p.kind === 'retry') {
        // Bouncing red retry storm hammering downstream!
        mesh.position.set(-5.2 + p.t * 10.2, 0.4 + Math.sin(p.t * Math.PI * 3) * 0.4, p.laneZ * 1.2);
        mat.color.set('#ef4444');
        mat.emissive.set('#dc2626');
      } else {
        mesh.position.set(-5.2 + p.t * 10.2, 0.25, p.laneZ * 0.5);
        mat.color.set('#10b981');
        mat.emissive.set('#059669');
      }
    }
  });

  return (
    <group>
      <Line points={[[-5.0, 0.25, 0], [5.0, 0.25, 0]]} color="#1e3a5f" lineWidth={1.5} dashed dashSize={0.22} gapSize={0.16} />

      <group position={[-5.4, -0.3, 0]}>
        <RoundedBox args={[1.4, 2.2, 1.8]} radius={0.12}>
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </RoundedBox>
        <Label3D position={[0, 1.65, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-sky-500/40 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-sky-300">
            Upstream Clientes
          </div>
        </Label3D>
      </group>

      {/* Circuit Breaker Gate */}
      <group position={[0, 0.1, 0]}>
        <mesh ref={gateRef}>
          <boxGeometry args={[0.45, 2.4, 2.4]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.65} transparent opacity={cbEnabled ? 0.8 : 0.2} />
        </mesh>
        <Label3D position={[0, 1.85, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-violet-500/50 bg-slate-950/95 px-2.5 py-0.5 font-mono text-[10px] text-violet-200">
            {cbEnabled ? `Circuit Breaker (${cbStateRef.current.state})` : 'Sin Circuit Breaker (Reintentos 5×!)'}
          </div>
        </Label3D>
      </group>

      {/* Downstream Service */}
      <group>
        <mesh ref={downstreamRef} position={[5.2, -0.2, 0]}>
          <cylinderGeometry args={[1.05, 1.05, 2.4, 24]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.55} />
        </mesh>
        <Label3D position={[5.2, 1.75, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-amber-500/40 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-amber-200">
            Servicio Pagos (Error {errorRate}%)
          </div>
        </Label3D>
      </group>

      {Array.from({ length: CB_POOL }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRefs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.85} />
        </mesh>
      ))}
    </group>
  );
};

const INITIAL_RAFT_NODES: RaftNode[] = [
  { id: 1, role: 'follower', term: 1, logLength: 2, partition: 'A' },
  { id: 2, role: 'follower', term: 1, logLength: 2, partition: 'A' },
  { id: 3, role: 'follower', term: 1, logLength: 2, partition: 'A' },
  { id: 4, role: 'leader', term: 1, logLength: 2, partition: 'B' }, // Leader starts in B so partitioning 3 vs 2 immediately shows Raft magic!
  { id: 5, role: 'follower', term: 1, logLength: 2, partition: 'B' },
];

export const ConsensusResilience3DLab: React.FC = () => {
  const [mode, setMode] = useState<LabMode>('raft');
  const [paused, setPaused] = useState(false);

  // Raft state
  const [nodes, setNodes] = useState<RaftNode[]>(INITIAL_RAFT_NODES);
  const [partitioned, setPartitioned] = useState(false);
  const [pulseSeq, setPulseSeq] = useState(0);
  const [lastEvent, setLastEvent] = useState('Clúster sano (5/5). Líder N4 en Term 1. Prueba particionar 3 vs 2.');

  // Circuit breaker state
  const [cbEnabled, setCbEnabled] = useState(false);
  const [errorRate, setErrorRate] = useState(70);
  const cbStateRef = useRef({
    state: 'CLOSED' as 'CLOSED' | 'OPEN' | 'HALF_OPEN',
    downstreamTemp: 0.4,
    amplification: 3.8,
    fastFailed: 0,
    openTimer: 0,
  });
  const [cbHud, setCbHud] = useState({ state: 'CLOSED', temp: 40, amp: 3.8, fastFailed: 0 });

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = cbStateRef.current;
      setCbHud({
        state: s.state,
        temp: Math.min(100, Math.round(s.downstreamTemp * 68)),
        amp: s.amplification,
        fastFailed: s.fastFailed,
      });
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const majority = raftMajority(5);

  const killLeader = () => {
    setNodes((prev) => {
      const next = prev.map((nd) => ({ ...nd }));
      const leader = next.find((nd) => nd.role === 'leader' && (!partitioned || nd.partition === 'A'));
      if (!leader) return prev;
      leader.role = 'dead';
      const aliveEligible = next.filter((nd) => nd.role !== 'dead' && (!partitioned || nd.partition === 'A'));
      if (aliveEligible.length >= majority) {
        const nextTerm = Math.max(...next.map((x) => x.term)) + 1;
        const winner = aliveEligible[0];
        winner.role = 'leader';
        for (const a of aliveEligible) a.term = nextTerm;
        setLastEvent(`N${leader.id} cayó → Elección ganada por N${winner.id} en Term ${nextTerm} (${aliveEligible.length}/5 quórum)`);
      } else {
        setLastEvent(`N${leader.id} cayó → ¡SIN QUÓRUM (<3 nodos vivos)! Escrituras detenidas para proteger consistencia.`);
      }
      return next;
    });
    setPulseSeq((s) => s + 1);
  };

  const togglePartition = () => {
    const nextPart = !partitioned;
    setPartitioned(nextPart);
    if (nextPart) {
      setNodes((prev) => {
        const next = prev.map((nd) => ({ ...nd }));
        const maxTerm = Math.max(...next.map((x) => x.term)) + 1;
        const partAAlive = next.filter((nd) => nd.partition === 'A' && nd.role !== 'dead');
        if (partAAlive.length >= majority) {
          for (const a of partAAlive) {
            a.term = maxTerm;
            a.role = 'follower';
          }
          partAAlive[0].role = 'leader';
          setLastEvent(
            `Partición 3 vs 2: Mayoría A elige nuevo Líder N${partAAlive[0].id} (Term ${maxTerm}). Líder aislado en B sin quórum!`
          );
        }
        return next;
      });
    } else {
      setNodes((prev) => {
        const next = prev.map((nd) => ({ ...nd }));
        const maxTerm = Math.max(...next.map((x) => x.term));
        const maxLog = Math.max(...next.map((x) => x.logLength));
        const activeLeader = next.find((nd) => nd.role === 'leader' && nd.term === maxTerm) ?? next.find((nd) => nd.role !== 'dead');
        for (const nd of next) {
          if (nd.role === 'dead') continue;
          nd.term = maxTerm;
          nd.logLength = maxLog;
          nd.role = activeLeader && nd.id === activeLeader.id ? 'leader' : 'follower';
        }
        setLastEvent(`Partición sanada: el viejo líder ve Term ${maxTerm}, dimite a Follower y sincroniza su Log [${maxLog}]!`);
        return next;
      });
    }
    setPulseSeq((s) => s + 1);
  };

  const appendClientCommand = () => {
    setNodes((prev) => {
      const next = prev.map((nd) => ({ ...nd }));
      const majorityLeader = next.find((nd) => nd.role === 'leader' && (!partitioned || nd.partition === 'A'));
      const ackGroup = next.filter(
        (nd) => nd.role !== 'dead' && (!partitioned || nd.partition === 'A')
      );
      if (majorityLeader && ackGroup.length >= majority) {
        const nextLog = majorityLeader.logLength + 1;
        for (const nd of ackGroup) nd.logLength = nextLog;
        setLastEvent(
          `Commit OK en Term ${majorityLeader.term}: replicado en ${ackGroup.length}/5 nodos (Log [${nextLog}]). Minoría B bloqueada (0 split-brain).`
        );
      } else {
        setLastEvent('Escritura RECHAZADA: no existe quórum de mayoría (3/5) disponible.');
      }
      return next;
    });
    setPulseSeq((s) => s + 1);
  };

  const resetAll = () => {
    setPartitioned(false);
    setNodes(INITIAL_RAFT_NODES);
    setLastEvent('Clúster Raft reiniciado: 5 nodos sanos, Líder N4 en Term 1.');
    cbStateRef.current = { state: 'CLOSED', downstreamTemp: 0.35, amplification: 1, fastFailed: 0, openTimer: 0 };
  };

  const aliveCount = nodes.filter((nd) => nd.role !== 'dead').length;
  const maxTerm = Math.max(...nodes.map((nd) => nd.term));
  const maxCommitted = Math.max(...nodes.map((nd) => nd.logLength));

  const telemetry: TelemetryMetric[] =
    mode === 'raft'
      ? [
          {
            label: 'Quórum Requerido (Q)',
            value: `${majority} / 5 nodos`,
            tone: aliveCount >= majority ? 'emerald' : 'red',
            hint: `F_max = 2 nodos caídos`,
          },
          {
            label: 'Term Actual (Mandato)',
            value: `Term ${maxTerm}`,
            tone: 'violet',
            hint: 'Reloj lógico monotónico',
          },
          {
            label: 'Entradas Committed',
            value: `Log [${maxCommitted}]`,
            tone: 'cyan',
            hint: partitioned ? 'Solo Mayoría A avanza' : 'Clúster unificado',
          },
          {
            label: 'Split-Brain',
            value: 'IMPOSIBLE (0)',
            tone: 'emerald',
            hint: partitioned ? 'Minoría B (2<3) no hace commit' : 'Red íntegra',
          },
        ]
      : [
          {
            label: 'Estado Circuit Breaker',
            value: cbEnabled ? cbHud.state : 'DESACTIVADO',
            tone: !cbEnabled ? 'red' : cbHud.state === 'OPEN' ? 'amber' : 'emerald',
            hint: cbEnabled ? 'Fail-fast + Half-Open probe' : 'Sin protección',
          },
          {
            label: 'Amplificación Carga',
            value: `${cbHud.amp.toFixed(1)}×`,
            tone: cbHud.amp > 2 ? 'red' : 'emerald',
            hint: cbHud.amp > 2 ? '¡Retry Storm activa!' : 'Carga controlada',
          },
          {
            label: 'Estrés Downstream',
            value: `${cbHud.temp}%`,
            tone: cbHud.temp > 70 ? 'red' : cbHud.temp > 45 ? 'amber' : 'emerald',
            hint: `Tasa error inyectada: ${errorRate}%`,
          },
          {
            label: 'Peticiones Fail-Fast',
            value: `${cbHud.fastFailed}`,
            tone: 'cyan',
            hint: 'Rechazadas en <1ms sin esperar timeout',
          },
        ];

  return (
    <LabCanvasShell
      title="Laboratorio 3D: Consenso Raft (Split-Brain) & Circuit Breaker vs Retry Storm"
      subtitle="Parte un clúster Raft de 5 nodos para comprobar la seguridad de quórum, o compara Retry Storm frente a Circuit Breaker."
      cameraPosition={mode === 'raft' ? [0.4, 8.2, 12.8] : [0, 5.6, 11.2]}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onReset={resetAll}
      telemetry={telemetry}
      legend={
        mode === 'raft'
          ? [
              { color: '#10b981', label: 'Leader (Quórum)' },
              { color: '#38bdf8', label: 'Follower / Log' },
              { color: '#f59e0b', label: 'Líder Aislado (sin quórum)' },
              { color: '#ef4444', label: 'Caído / Muro Partición' },
            ]
          : [
              { color: '#10b981', label: 'Request OK / Closed' },
              { color: '#ef4444', label: 'Retry Storm (Amplificación)' },
              { color: '#f59e0b', label: 'Fail-Fast (Open)' },
            ]
      }
      controls={
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMode('raft')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  mode === 'raft'
                    ? 'border border-violet-400/60 bg-violet-500/20 text-violet-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                1. Clúster Raft (5 Nodos)
              </button>
              <button
                type="button"
                onClick={() => setMode('circuit-breaker')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  mode === 'circuit-breaker'
                    ? 'border border-violet-400/60 bg-violet-500/20 text-violet-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                2. Retry Storm vs Circuit Breaker
              </button>
            </div>

            {mode === 'raft' ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={togglePartition}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    partitioned
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                  }`}
                >
                  <Split className="h-3.5 w-3.5" />
                  {partitioned ? 'Sanar Partición' : 'Partición de Red (3 vs 2)'}
                </button>
                <button
                  type="button"
                  onClick={appendClientCommand}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-medium text-cyan-200"
                >
                  <Send className="h-3.5 w-3.5" />
                  Enviar Escritura
                </button>
                <button
                  type="button"
                  onClick={killLeader}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-200"
                >
                  <Skull className="h-3.5 w-3.5" />
                  Matar Líder
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCbEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    cbEnabled
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" />
                  Circuit Breaker + Full Jitter: {cbEnabled ? 'ACTIVO' : 'OFF (Storm!)'}
                </button>
              </div>
            )}
          </div>

          {mode === 'raft' ? (
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 font-mono text-xs text-cyan-200">
              {lastEvent}
            </div>
          ) : (
            <label className="block max-w-md text-xs text-slate-300">
              <div className="mb-1 flex justify-between font-mono">
                <span>Degradación Downstream (Errores 503)</span>
                <span className="text-rose-300">{errorRate}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={95}
                step={5}
                value={errorRate}
                onChange={(e) => setErrorRate(Number(e.target.value))}
                className="w-full accent-rose-400"
              />
            </label>
          )}
        </div>
      }
    >
      {mode === 'raft' ? (
        <RaftClusterScene
          nodes={nodes}
          partitioned={partitioned}
          pulseSeq={pulseSeq}
          paused={paused}
        />
      ) : (
        <CircuitBreakerScene
          cbEnabled={cbEnabled}
          errorRate={errorRate}
          paused={paused}
          cbStateRef={cbStateRef}
        />
      )}
    </LabCanvasShell>
  );
};
