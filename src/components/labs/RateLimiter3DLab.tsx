import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Line } from '@react-three/drei';
import * as THREE from 'three';
import { Flame, Layers, Zap } from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';
import { WarRoomCpu3DLab } from './WarRoomCpu3DLab';
import { slidingWindowCounterEstimate } from '../../lib/formulas';

type RateLimitAlgo = 'token-bucket' | 'sliding-window' | 'fixed-window';

interface PacketItem {
  active: boolean;
  progress: number; // 0..1
  decision: 'pending' | 'accepted' | 'rejected';
  laneZ: number;
  speed: number;
}

interface SimState {
  tokens: number;
  windowElapsed: number;
  prevWindowCount: number;
  currWindowCount: number;
  spawnAccum: number;
  acceptedTotal: number;
  rejectedTotal: number;
  recentAccepted: number[];
  recentRejected: number[];
  simClock: number;
  backendLoad: number;
  burstQueue: number;
}

interface SceneProps {
  algo: RateLimitAlgo;
  arrivalRate: number;
  refillRate: number;
  bucketCapacity: number;
  paused: boolean;
  burstTrigger: number;
  resetTrigger: number;
  simRef: React.MutableRefObject<SimState>;
}

const POOL_SIZE = 44;
const WINDOW_DURATION = 4.0; // 4s visual window so user sees boundary cycles clearly

const RateLimiterScene: React.FC<SceneProps> = ({
  algo,
  arrivalRate,
  refillRate,
  bucketCapacity,
  paused,
  burstTrigger,
  resetTrigger,
  simRef,
}) => {
  const packetsRef = useRef<PacketItem[]>(
    Array.from({ length: POOL_SIZE }, () => ({
      active: false,
      progress: 0,
      decision: 'pending',
      laneZ: 0,
      speed: 0.72,
    }))
  );
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const tokenFillRef = useRef<THREE.Mesh>(null);
  const prevBarRef = useRef<THREE.Mesh>(null);
  const currBarRef = useRef<THREE.Mesh>(null);
  const windowProgressRef = useRef<THREE.Mesh>(null);
  const backendCoreRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const prevBurst = useRef(burstTrigger);
  const prevReset = useRef(resetTrigger);

  useEffect(() => {
    if (burstTrigger !== prevBurst.current) {
      prevBurst.current = burstTrigger;
      simRef.current.burstQueue += 12;
    }
  }, [burstTrigger, simRef]);

  useEffect(() => {
    if (resetTrigger !== prevReset.current) {
      prevReset.current = resetTrigger;
      simRef.current = {
        tokens: bucketCapacity,
        windowElapsed: 0,
        prevWindowCount: 0,
        currWindowCount: 0,
        spawnAccum: 0,
        acceptedTotal: 0,
        rejectedTotal: 0,
        recentAccepted: [],
        recentRejected: [],
        simClock: 0,
        backendLoad: 0.2,
        burstQueue: 0,
      };
      for (const p of packetsRef.current) p.active = false;
    }
  }, [resetTrigger, bucketCapacity, simRef]);

  const evalDecision = (s: SimState): boolean => {
    const windowLimit = Math.max(2, Math.round(refillRate * WINDOW_DURATION));
    if (algo === 'token-bucket') {
      if (s.tokens >= 1) {
        s.tokens -= 1;
        return true;
      }
      return false;
    }
    if (algo === 'fixed-window') {
      if (s.currWindowCount < windowLimit) {
        s.currWindowCount += 1;
        return true;
      }
      return false;
    }
    // sliding-window counter
    const est = slidingWindowCounterEstimate(
      s.prevWindowCount,
      s.currWindowCount,
      s.windowElapsed / WINDOW_DURATION
    );
    if (est + 1 <= windowLimit) {
      s.currWindowCount += 1;
      return true;
    }
    return false;
  };

  useFrame((_, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    const s = simRef.current;

    if (dt > 0) {
      s.simClock += dt;

      // Refill token bucket
      s.tokens = Math.min(bucketCapacity, s.tokens + refillRate * dt);

      // Advance fixed/sliding window clock
      s.windowElapsed += dt;
      if (s.windowElapsed >= WINDOW_DURATION) {
        s.windowElapsed -= WINDOW_DURATION;
        s.prevWindowCount = s.currWindowCount;
        s.currWindowCount = 0;
      }

      // Spawn normal arrival packets
      s.spawnAccum += arrivalRate * dt;
      while (s.spawnAccum >= 1) {
        s.spawnAccum -= 1;
        const slot = packetsRef.current.find((p) => !p.active);
        if (slot) {
          slot.active = true;
          slot.progress = 0;
          slot.decision = 'pending';
          slot.laneZ = (Math.random() - 0.5) * 1.4;
          slot.speed = 0.62 + Math.random() * 0.18;
        }
      }

      // Spawn queued burst packets very rapidly
      if (s.burstQueue > 0) {
        const toSpawn = Math.min(s.burstQueue, 3);
        for (let b = 0; b < toSpawn; b++) {
          const slot = packetsRef.current.find((p) => !p.active);
          if (slot) {
            slot.active = true;
            slot.progress = 0.05 + Math.random() * 0.1;
            slot.decision = 'pending';
            slot.laneZ = (Math.random() - 0.5) * 1.8;
            slot.speed = 1.05;
            s.burstQueue -= 1;
          }
        }
      }

      // Decay backend load
      s.backendLoad = Math.max(0.12, s.backendLoad - dt * 0.42);

      // Prune rolling 2s window for throughput
      const cutoff = s.simClock - 2.0;
      while (s.recentAccepted.length > 0 && s.recentAccepted[0] < cutoff) {
        s.recentAccepted.shift();
      }
      while (s.recentRejected.length > 0 && s.recentRejected[0] < cutoff) {
        s.recentRejected.shift();
      }
    }

    // Rotate emitter ring
    if (ringRef.current && dt > 0) {
      ringRef.current.rotation.z += dt * (0.6 + refillRate * 0.18);
    }

    // Update packet meshes directly (zero setState!)
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = packetsRef.current[i];
      const mesh = meshRefs.current[i];
      if (!mesh) continue;

      if (!p.active) {
        mesh.visible = false;
        continue;
      }

      if (dt > 0) {
        p.progress += p.speed * dt;
        if (p.decision === 'pending' && p.progress >= 0.46) {
          const ok = evalDecision(s);
          p.decision = ok ? 'accepted' : 'rejected';
          if (ok) {
            s.acceptedTotal += 1;
            s.recentAccepted.push(s.simClock);
            s.backendLoad = Math.min(1.4, s.backendLoad + 0.14);
          } else {
            s.rejectedTotal += 1;
            s.recentRejected.push(s.simClock);
          }
        }
        if (p.progress >= 1.0) {
          p.active = false;
          mesh.visible = false;
          continue;
        }
      }

      mesh.visible = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;

      if (p.decision === 'pending') {
        const t = p.progress / 0.46;
        mesh.position.set(-5.6 + t * 5.2, 0.25 + Math.sin(t * Math.PI) * 0.25, p.laneZ * (1 - t * 0.6));
        mat.color.set('#38bdf8');
        mat.emissive.set('#0284c7');
      } else if (p.decision === 'accepted') {
        const t = (p.progress - 0.46) / 0.54;
        mesh.position.set(0.2 + t * 5.2, 0.25 + Math.sin(t * Math.PI) * 0.45, p.laneZ * 0.4);
        mat.color.set('#10b981');
        mat.emissive.set('#059669');
      } else {
        // Deflect sharply downwards into 429 Sink
        const t = (p.progress - 0.46) / 0.54;
        mesh.position.set(0.0 + t * 2.1, 0.2 - t * t * 2.1, 0.5 + t * 2.1);
        mat.color.set('#ef4444');
        mat.emissive.set('#dc2626');
      }
    }

    // Update Token Bucket fill cylinder
    if (tokenFillRef.current) {
      const ratio = Math.max(0.03, Math.min(1, s.tokens / Math.max(1, bucketCapacity)));
      tokenFillRef.current.scale.y = ratio;
      tokenFillRef.current.position.y = -1.25 + ratio * 1.25;
      const mat = tokenFillRef.current.material as THREE.MeshStandardMaterial;
      if (ratio < 0.2) {
        mat.color.set('#ef4444');
        mat.emissive.set('#b91c1c');
      } else if (ratio < 0.45) {
        mat.color.set('#f59e0b');
        mat.emissive.set('#b45309');
      } else {
        mat.color.set('#06b6d4');
        mat.emissive.set('#0891b2');
      }
    }

    // Update Window bars
    const windowLimit = Math.max(2, Math.round(refillRate * WINDOW_DURATION));
    if (prevBarRef.current && currBarRef.current && windowProgressRef.current) {
      const weight = 1 - s.windowElapsed / WINDOW_DURATION;
      const prevH = Math.max(0.05, Math.min(1.2, (s.prevWindowCount / windowLimit) * (algo === 'sliding-window' ? weight : 0.25)));
      const currH = Math.max(0.05, Math.min(1.2, s.currWindowCount / windowLimit));

      prevBarRef.current.scale.y = prevH;
      prevBarRef.current.position.y = -1.2 + prevH * 1.1;

      currBarRef.current.scale.y = currH;
      currBarRef.current.position.y = -1.2 + currH * 1.1;
      const cMat = currBarRef.current.material as THREE.MeshStandardMaterial;
      cMat.color.set(currH >= 0.95 ? '#ef4444' : currH >= 0.7 ? '#f59e0b' : '#10b981');

      const prog = Math.max(0.02, s.windowElapsed / WINDOW_DURATION);
      windowProgressRef.current.scale.x = prog;
      windowProgressRef.current.position.x = -1.1 + prog * 1.1;
    }

    // Update Backend thermal core
    if (backendCoreRef.current) {
      const load = s.backendLoad;
      const mat = backendCoreRef.current.material as THREE.MeshStandardMaterial;
      if (load > 0.95) {
        mat.color.set('#ef4444');
        mat.emissive.set('#dc2626');
        mat.emissiveIntensity = 1.1;
      } else if (load > 0.65) {
        mat.color.set('#f59e0b');
        mat.emissive.set('#d97706');
        mat.emissiveIntensity = 0.7;
      } else {
        mat.color.set('#10b981');
        mat.emissive.set('#059669');
        mat.emissiveIntensity = 0.45;
      }
      backendCoreRef.current.scale.y = Math.min(1.3, 0.35 + load * 0.7);
    }
  });

  const inboundLine = useMemo<[number, number, number][]>(() => [[-5.2, 0.2, 0], [-1.3, 0.2, 0]], []);
  const outboundLine = useMemo<[number, number, number][]>(() => [[1.3, 0.2, 0], [5.1, 0.2, 0]], []);
  const rejectLine = useMemo<[number, number, number][]>(() => [[0.2, -0.3, 0.7], [2.1, -1.7, 2.5]], []);

  return (
    <group>
      {/* Conduit guidelines */}
      <Line points={inboundLine} color="#1e3a5f" lineWidth={1.5} dashed dashSize={0.25} gapSize={0.18} />
      <Line points={outboundLine} color="#065f46" lineWidth={1.5} dashed dashSize={0.25} gapSize={0.18} />
      <Line points={rejectLine} color="#7f1d1d" lineWidth={1.5} dashed dashSize={0.2} gapSize={0.15} />

      {/* LEFT: Client Fleet Emitter */}
      <group position={[-5.7, -0.3, 0]}>
        <RoundedBox args={[1.5, 2.4, 1.8]} radius={0.14} smoothness={4}>
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </RoundedBox>
        <mesh position={[0.78, 0.4, 0]}>
          <cylinderGeometry args={[0.28, 0.28, 0.2, 20]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.8} />
        </mesh>
        <Label3D position={[0, 1.85, 0]} distanceFactor={13}>
          <div className="whitespace-nowrap rounded border border-sky-500/40 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-sky-300">
            Clientes (λ = {arrivalRate} req/s)
          </div>
        </Label3D>
      </group>

      {/* CENTER: Rate Limiter Engine */}
      <group position={[0, 0, 0]}>
        {algo === 'token-bucket' ? (
          <group>
            {/* Outer Glass Cylinder */}
            <mesh position={[0, 0, 0]}>
              <cylinderGeometry args={[1.15, 1.15, 2.7, 32, 1, true]} />
              <meshStandardMaterial
                color="#38bdf8"
                transparent
                opacity={0.16}
                side={THREE.DoubleSide}
                metalness={0.2}
                roughness={0.1}
              />
            </mesh>
            {/* Bottom Base Plate */}
            <mesh position={[0, -1.38, 0]}>
              <cylinderGeometry args={[1.28, 1.35, 0.16, 32]} />
              <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.3} />
            </mesh>
            {/* Dynamic Token Liquid/Stack */}
            <mesh ref={tokenFillRef} position={[0, -0.2, 0]}>
              <cylinderGeometry args={[0.98, 0.98, 2.5, 28]} />
              <meshStandardMaterial color="#06b6d4" emissive="#0891b2" emissiveIntensity={0.65} transparent opacity={0.86} />
            </mesh>
            {/* Refill Ring Above */}
            <mesh ref={ringRef} position={[0, 1.65, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.85, 0.08, 12, 32]} />
              <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={0.9} />
            </mesh>
          </group>
        ) : (
          <group>
            {/* Window Frame Base */}
            <RoundedBox args={[2.6, 0.2, 1.8]} position={[0, -1.35, 0]} radius={0.05}>
              <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.3} />
            </RoundedBox>
            {/* Previous Window Bar */}
            <mesh ref={prevBarRef} position={[-0.6, -0.3, 0]}>
              <boxGeometry args={[0.85, 2.2, 0.9]} />
              <meshStandardMaterial
                color={algo === 'sliding-window' ? '#8b5cf6' : '#475569'}
                emissive={algo === 'sliding-window' ? '#6d28d9' : '#1e293b'}
                emissiveIntensity={0.45}
                transparent
                opacity={algo === 'sliding-window' ? 0.85 : 0.35}
              />
            </mesh>
            {/* Current Window Bar */}
            <mesh ref={currBarRef} position={[0.6, -0.3, 0]}>
              <boxGeometry args={[0.85, 2.2, 0.9]} />
              <meshStandardMaterial color="#10b981" emissive="#047857" emissiveIntensity={0.5} />
            </mesh>
            {/* Window Progress Bar */}
            <mesh position={[0, -1.55, 0.95]}>
              <boxGeometry args={[2.3, 0.14, 0.14]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <mesh ref={windowProgressRef} position={[-1.1, -1.55, 1.0]}>
              <boxGeometry args={[2.2, 0.12, 0.16]} />
              <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.8} />
            </mesh>
          </group>
        )}

        <Label3D position={[0, 2.3, 0]} distanceFactor={13}>
          <div className="whitespace-nowrap rounded border border-cyan-500/50 bg-slate-950/90 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
            {algo === 'token-bucket'
              ? `Token Bucket (B=${bucketCapacity}, r=${refillRate}/s)`
              : algo === 'sliding-window'
                ? 'Sliding Window Counter (Ponderado)'
                : 'Fixed Window (¡Riesgo 2× Borde!)'}
          </div>
        </Label3D>
      </group>

      {/* RIGHT: Protected API Server */}
      <group position={[5.7, -0.3, 0]}>
        <RoundedBox args={[1.6, 2.6, 1.8]} radius={0.14} smoothness={4}>
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </RoundedBox>
        <mesh ref={backendCoreRef} position={[0, 0, 0.95]}>
          <boxGeometry args={[0.9, 1.8, 0.16]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.55} />
        </mesh>
        <Label3D position={[0, 1.9, 0]} distanceFactor={13}>
          <div className="whitespace-nowrap rounded border border-emerald-500/40 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
            Backend API (HTTP 200)
          </div>
        </Label3D>
      </group>

      {/* BOTTOM-RIGHT: HTTP 429 Sink */}
      <group position={[2.2, -1.9, 2.6]}>
        <mesh>
          <cylinderGeometry args={[0.85, 0.65, 0.45, 24]} />
          <meshStandardMaterial color="#450a0a" emissive="#991b1b" emissiveIntensity={0.5} metalness={0.4} roughness={0.4} />
        </mesh>
        <Label3D position={[0, 0.65, 0]} distanceFactor={13}>
          <div className="whitespace-nowrap rounded border border-rose-500/50 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-rose-300">
            HTTP 429 (Retry-After)
          </div>
        </Label3D>
      </group>

      {/* Packet Pool */}
      {Array.from({ length: POOL_SIZE }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.16, 12, 12]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.75} />
        </mesh>
      ))}
    </group>
  );
};

const RateLimiterAlgorithmsLab: React.FC = () => {
  const [algo, setAlgo] = useState<RateLimitAlgo>('token-bucket');
  const [arrivalRate, setArrivalRate] = useState(5);
  const [refillRate, setRefillRate] = useState(4);
  const [bucketCapacity, setBucketCapacity] = useState(10);
  const [paused, setPaused] = useState(false);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);

  const simRef = useRef<SimState>({
    tokens: 10,
    windowElapsed: 0,
    prevWindowCount: 0,
    currWindowCount: 0,
    spawnAccum: 0,
    acceptedTotal: 0,
    rejectedTotal: 0,
    recentAccepted: [],
    recentRejected: [],
    simClock: 0,
    backendLoad: 0.2,
    burstQueue: 0,
  });

  const [hud, setHud] = useState({
    tokens: 10,
    throughput: 0,
    rejectRatePct: 0,
    windowPct: 0,
    estCount: 0,
    windowLimit: 16,
    backendOverload: false,
  });

  // Decoupled 4 Hz telemetry sync (never setState in useFrame!)
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = simRef.current;
      const acc = s.recentAccepted.length / 2.0;
      const rej = s.recentRejected.length / 2.0;
      const total = acc + rej;
      const windowLimit = Math.max(2, Math.round(refillRate * WINDOW_DURATION));
      const est = slidingWindowCounterEstimate(
        s.prevWindowCount,
        s.currWindowCount,
        s.windowElapsed / WINDOW_DURATION
      );
      setHud({
        tokens: s.tokens,
        throughput: acc,
        rejectRatePct: total > 0 ? Math.round((rej / total) * 100) : 0,
        windowPct: Math.round((s.windowElapsed / WINDOW_DURATION) * 100),
        estCount: Math.round(est * 10) / 10,
        windowLimit,
        backendOverload: s.backendLoad > 0.95,
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [refillRate]);

  const rho = arrivalRate / Math.max(0.5, refillRate);

  const telemetry: TelemetryMetric[] = [
    {
      label: 'Throughput HTTP 200',
      value: `${hud.throughput.toFixed(1)} req/s`,
      tone: hud.backendOverload ? 'amber' : 'emerald',
      hint: hud.backendOverload ? 'Pico recibido en Backend!' : `Utilización ρ = ${rho.toFixed(2)}`,
    },
    {
      label: 'Tasa Rechazo 429',
      value: `${hud.rejectRatePct}%`,
      tone: hud.rejectRatePct > 35 ? 'red' : hud.rejectRatePct > 0 ? 'amber' : 'cyan',
      hint: 'Tráfico descartado en borde',
    },
    algo === 'token-bucket'
      ? {
          label: 'Tokens en Cubeta',
          value: `${hud.tokens.toFixed(1)} / ${bucketCapacity}`,
          tone: hud.tokens < 2 ? 'red' : 'cyan',
          hint: `Relleno r = ${refillRate} tok/s`,
        }
      : {
          label: algo === 'sliding-window' ? 'Estimado C_est' : 'Contador Ventana',
          value: `${algo === 'sliding-window' ? hud.estCount : simRef.current.currWindowCount} / ${hud.windowLimit}`,
          tone: hud.windowPct > 80 && algo === 'fixed-window' ? 'amber' : 'violet',
          hint: `Avance ventana: ${hud.windowPct}%`,
        },
    {
      label: 'Estado Backend',
      value: hud.backendOverload ? 'SATURADO' : 'PROTEGIDO',
      tone: hud.backendOverload ? 'red' : 'emerald',
      hint: algo === 'fixed-window' ? 'Vulnerable a 2× en frontera' : 'Control estable',
    },
  ];

  return (
    <LabCanvasShell
      title="Laboratorio 3D: Control de Tráfico y Algoritmos de Rate Limiting"
      subtitle="Experimenta en vivo con Token Bucket, Sliding Window Counter y el defecto del 2× de frontera en Fixed Window."
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onReset={() => setResetTrigger((r) => r + 1)}
      telemetry={telemetry}
      legend={[
        { color: '#38bdf8', label: 'Request entrante' },
        { color: '#10b981', label: 'HTTP 200 (Aceptada)' },
        { color: '#ef4444', label: 'HTTP 429 (Rechazada)' },
        { color: '#06b6d4', label: 'Tokens / Ventana' },
      ]}
      controls={
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['token-bucket', 'Token Bucket'],
                  ['sliding-window', 'Sliding Window Counter'],
                  ['fixed-window', 'Fixed Window (2× Bug)'],
                ] as [RateLimitAlgo, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAlgo(id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    algo === id
                      ? 'border border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                      : 'border border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setBurstTrigger((b) => b + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/30"
            >
              <Zap className="h-3.5 w-3.5" />
              Inyectar Ráfaga (+12 req)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block text-xs text-slate-300">
              <div className="mb-1 flex justify-between font-mono">
                <span>Tráfico Entrante (λ)</span>
                <span className="text-sky-300">{arrivalRate} req/s</span>
              </div>
              <input
                type="range"
                min={1}
                max={14}
                step={1}
                value={arrivalRate}
                onChange={(e) => setArrivalRate(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>
            <label className="block text-xs text-slate-300">
              <div className="mb-1 flex justify-between font-mono">
                <span>Tasa Sostenida (r)</span>
                <span className="text-emerald-300">{refillRate} req/s</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={refillRate}
                onChange={(e) => setRefillRate(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </label>
            <label className="block text-xs text-slate-300">
              <div className="mb-1 flex justify-between font-mono">
                <span>Capacidad Burst (B)</span>
                <span className="text-violet-300">{bucketCapacity} tokens</span>
              </div>
              <input
                type="range"
                min={3}
                max={20}
                step={1}
                value={bucketCapacity}
                disabled={algo !== 'token-bucket'}
                onChange={(e) => setBucketCapacity(Number(e.target.value))}
                className="w-full accent-violet-400 disabled:opacity-40"
              />
            </label>
          </div>
        </div>
      }
    >
      <RateLimiterScene
        algo={algo}
        arrivalRate={arrivalRate}
        refillRate={refillRate}
        bucketCapacity={bucketCapacity}
        paused={paused}
        burstTrigger={burstTrigger}
        resetTrigger={resetTrigger}
        simRef={simRef}
      />
    </LabCanvasShell>
  );
};

type RateLimiterLabMode = 'algorithms' | 'war-room';

export const RateLimiter3DLab: React.FC = () => {
  const [mode, setMode] = useState<RateLimiterLabMode>('algorithms');

  return (
    <div className="space-y-4">
      {/* Lab Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('algorithms')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              mode === 'algorithms'
                ? 'border border-cyan-400/60 bg-cyan-500/20 text-cyan-200 shadow-sm'
                : 'border border-slate-700/80 bg-slate-800/60 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            1. Algoritmos (Token / Sliding / Fixed)
          </button>

          <button
            type="button"
            onClick={() => setMode('war-room')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              mode === 'war-room'
                ? 'border border-orange-400/60 bg-orange-500/20 text-orange-200 shadow-sm'
                : 'border border-slate-700/80 bg-slate-800/60 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            2. War Room 3D: CPU 60% & Muerte en Cascada
            <span className="rounded bg-amber-500/25 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-amber-300">
              Incidente Real
            </span>
          </button>
        </div>

        <span className="hidden text-[11px] text-slate-400 lg:inline">
          {mode === 'algorithms'
            ? 'Mecánica de borde: cubeta, ventanas y ráfagas'
            : 'Cálculo de capacidad CPU 60% + Rate Limit por instancia vs Escalar'}
        </span>
      </div>

      {mode === 'algorithms' ? <RateLimiterAlgorithmsLab /> : <WarRoomCpu3DLab />}
    </div>
  );
};
