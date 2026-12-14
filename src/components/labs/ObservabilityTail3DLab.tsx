import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Play, ShieldCheck, Activity } from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';
import { tailLatencyAmplificationProb } from '../../lib/formulas';

type ObsMode = 'fanout' | 'trace-tree';

interface WaveResult {
  slowIndices: number[];
  hedgedIndices: number[];
  maxLatencyMs: number;
  hadSlowTail: boolean;
}

interface FanOutSceneProps {
  fanOutN: number;
  hedged: boolean;
  wave: WaveResult;
  waveSeq: number;
  paused: boolean;
}

const FanOutScene: React.FC<FanOutSceneProps> = ({
  fanOutN,
  hedged,
  wave,
  waveSeq,
  paused,
}) => {
  const pktRefs = useRef<(THREE.Mesh | null)[]>([]);
  const hedgeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const progressRef = useRef(0);
  const lastSeq = useRef(waveSeq);

  const leafPositions = useMemo<[number, number, number][]>(() => {
    return Array.from({ length: fanOutN }, (_, i) => {
      const span = Math.min(Math.PI * 1.05, 0.25 * (fanOutN - 1) + 0.6);
      const ang = fanOutN === 1 ? 0 : -span / 2 + (i / (fanOutN - 1)) * span;
      return [1.2 + Math.cos(ang) * 4.4, -0.35, Math.sin(ang) * 4.8];
    });
  }, [fanOutN]);

  useFrame((_, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    if (waveSeq !== lastSeq.current) {
      lastSeq.current = waveSeq;
      progressRef.current = 0;
    }
    if (dt > 0) {
      progressRef.current = (progressRef.current + dt * 0.42) % 1;
    }

    const t = progressRef.current;

    for (let i = 0; i < fanOutN; i++) {
      const mesh = pktRefs.current[i];
      const hedgeMesh = hedgeRefs.current[i];
      const pos = leafPositions[i];
      if (!mesh || !pos) continue;

      const isSlow = wave.slowIndices.includes(i);
      const isHedged = hedged && wave.hedgedIndices.includes(i);
      const localT = isSlow ? Math.min(1, t * 0.42) : Math.min(1, t * 1.45);
      // Bounce out and back
      const dist = localT < 0.5 ? localT * 2 : (1 - localT) * 2;

      mesh.position.set(
        -4.4 + (pos[0] + 4.4) * dist,
        0.3 + Math.sin(dist * Math.PI) * 0.4,
        pos[2] * dist
      );
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (isSlow) {
        mat.color.set('#ef4444');
        mat.emissive.set('#dc2626');
      } else {
        mat.color.set('#10b981');
        mat.emissive.set('#059669');
      }

      if (hedgeMesh) {
        if (isHedged && t > 0.22) {
          hedgeMesh.visible = true;
          const ht = Math.min(1, (t - 0.22) * 1.65);
          const hd = ht < 0.5 ? ht * 2 : (1 - ht) * 2;
          const altPos = leafPositions[(i + 1) % fanOutN] ?? pos;
          hedgeMesh.position.set(
            -4.4 + (altPos[0] + 4.4) * hd,
            0.85 + Math.sin(hd * Math.PI) * 0.45,
            altPos[2] * hd
          );
        } else {
          hedgeMesh.visible = false;
        }
      }
    }
  });

  return (
    <group>
      {/* Aggregator Root Node */}
      <group position={[-4.6, -0.2, 0]}>
        <RoundedBox args={[1.5, 2.2, 1.8]} radius={0.14}>
          <meshStandardMaterial
            color="#334155"
            emissive={wave.hadSlowTail && !hedged ? '#991b1b' : '#0284c7'}
            emissiveIntensity={0.4}
            metalness={0.22}
            roughness={0.4}
          />
        </RoundedBox>
        <Label3D position={[0, 1.75, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-sky-500/50 bg-slate-950/95 px-2.5 py-0.5 font-mono text-[10px] text-sky-200">
            Agregador Fan-Out (N={fanOutN})
          </div>
        </Label3D>
      </group>

      {/* Leaf Shards */}
      {leafPositions.map((pos, idx) => {
        const isSlow = wave.slowIndices.includes(idx);
        const rescued = hedged && wave.hedgedIndices.includes(idx);
        return (
          <group key={idx}>
            <Line
              points={[
                [-3.8, 0.2, 0],
                [pos[0] - 0.35, pos[1] + 0.35, pos[2]],
              ]}
              color={isSlow ? (rescued ? '#a855f7' : '#ef4444') : '#1e3a5f'}
              lineWidth={isSlow ? 2.1 : 1.1}
              dashed={!isSlow}
              dashSize={0.22}
              gapSize={0.16}
            />
            <group position={pos}>
              <mesh>
                <cylinderGeometry args={[0.38, 0.42, isSlow ? 1.8 : 1.15, 16]} />
                <meshStandardMaterial
                  color={isSlow ? '#ef4444' : '#334155'}
                  emissive={isSlow ? '#dc2626' : '#0ea5e9'}
                  emissiveIntensity={isSlow ? 0.85 : 0.25}
                  metalness={0.22}
                  roughness={0.4}
                />
              </mesh>
              {(isSlow || idx === 0 || idx === fanOutN - 1) && (
                <Label3D position={[0, isSlow ? 1.35 + (idx % 2) * 0.5 : 1.0, 0]} distanceFactor={15}>
                  <div
                    className={`whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] ${
                      isSlow
                        ? 'border-rose-500/70 bg-rose-950/95 text-rose-200'
                        : 'border-slate-700 bg-slate-950/90 text-slate-300'
                    }`}
                  >
                    {isSlow ? (rescued ? `S${idx + 1} LENTO (Rescatado!)` : `S${idx + 1} p99 LENTO!`) : `Shard ${idx + 1}`}
                  </div>
                </Label3D>
              )}
            </group>

            <mesh
              ref={(el) => {
                pktRefs.current[idx] = el;
              }}
            >
              <sphereGeometry args={[0.14, 10, 10]} />
              <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.85} />
            </mesh>
            <mesh
              ref={(el) => {
                hedgeRefs.current[idx] = el;
              }}
              visible={false}
            >
              <octahedronGeometry args={[0.17, 0]} />
              <meshStandardMaterial color="#a855f7" emissive="#7c3aed" emissiveIntensity={1.1} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

interface TraceTreeSceneProps {
  nPlusOneFixed: boolean;
  paused: boolean;
}

const TraceTreeScene: React.FC<TraceTreeSceneProps> = ({ nPlusOneFixed, paused }) => {
  const scanBarRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (paused || !scanBarRef.current) return;
    scanBarRef.current.position.x = -5.0 + ((state.clock.elapsedTime * 2.2) % 10.0);
  });

  // 3D OpenTelemetry Span Waterfall (X = timeline, Y = depth in call tree)
  const spans = useMemo(() => {
    if (nPlusOneFixed) {
      return [
        { name: 'Root: GET /checkout (78ms)', start: 0, dur: 2.6, y: 1.7, z: 0, color: '#10b981' },
        { name: 'Span: Auth JWT (14ms)', start: 0.1, dur: 0.65, y: 0.85, z: -0.6, color: '#06b6d4' },
        { name: 'Span: Pricing Service (38ms)', start: 0.75, dur: 1.4, y: 0.0, z: 0.6, color: '#38bdf8' },
        { name: 'Span: Orders DB Batch 1x (22ms)', start: 0.8, dur: 0.95, y: -0.85, z: 0, color: '#10b981' },
      ];
    }
    return [
      { name: 'Root: GET /checkout (620ms!)', start: 0, dur: 9.6, y: 1.7, z: 0, color: '#f59e0b' },
      { name: 'Span: Auth JWT (18ms)', start: 0.1, dur: 0.55, y: 0.85, z: -0.7, color: '#06b6d4' },
      { name: 'Span: Pricing Service (45ms)', start: 0.65, dur: 1.2, y: 0.0, z: 0.7, color: '#38bdf8' },
      { name: 'CRITICAL PATH: Orders N+1 (12x SQL = 540ms)', start: 0.75, dur: 8.6, y: -0.95, z: 0, color: '#ef4444' },
    ];
  }, [nPlusOneFixed]);

  return (
    <group>
      {/* Timeline axis */}
      <Line points={[[-5.0, -1.75, 0], [5.0, -1.75, 0]]} color="#475569" lineWidth={2} />
      <mesh ref={scanBarRef} position={[-5, 0.2, 0.8]}>
        <boxGeometry args={[0.05, 4.2, 0.05]} />
        <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1} transparent opacity={0.45} />
      </mesh>

      {spans.map((sp, i) => {
        const xCenter = -4.8 + sp.start + sp.dur / 2;
        return (
          <group key={sp.name} position={[xCenter, sp.y, sp.z]}>
            <RoundedBox args={[sp.dur, 0.45, 0.65]} radius={0.07}>
              <meshStandardMaterial color={sp.color} emissive={sp.color} emissiveIntensity={0.45} />
            </RoundedBox>
            {/* Show individual N+1 child query blocks on critical path */}
            {!nPlusOneFixed && i === 3 && (
              <group position={[-sp.dur / 2, -0.42, 0.2]}>
                {Array.from({ length: 12 }).map((_, q) => (
                  <mesh key={q} position={[0.35 + q * 0.7, 0, 0]}>
                    <boxGeometry args={[0.52, 0.18, 0.35]} />
                    <meshStandardMaterial color="#f43f5e" emissive="#e11d48" emissiveIntensity={0.9} />
                  </mesh>
                ))}
              </group>
            )}
            <Label3D position={[0, 0.48, 0]} distanceFactor={14}>
              <div className="whitespace-nowrap rounded border border-slate-700 bg-slate-950/95 px-2 py-0.5 font-mono text-[9px] text-slate-100">
                {sp.name}
              </div>
            </Label3D>
          </group>
        );
      })}
    </group>
  );
};

export const ObservabilityTail3DLab: React.FC = () => {
  const [mode, setMode] = useState<ObsMode>('fanout');
  const [fanOutN, setFanOutN] = useState(12);
  const [singleNodeTailPct, setSingleNodeTailPct] = useState(4);
  const [hedged, setHedged] = useState(false);
  const [nPlusOneFixed, setNPlusOneFixed] = useState(false);
  const [waveSeq, setWaveSeq] = useState(1);
  const [paused, setPaused] = useState(false);

  const [wave, setWave] = useState<WaveResult>({
    slowIndices: [4],
    hedgedIndices: [4],
    maxLatencyMs: 840,
    hadSlowTail: true,
  });

  const runWave = (nextN = fanOutN, nextPct = singleNodeTailPct, nextHedged = hedged) => {
    const p = nextPct / 100;
    const slow: number[] = [];
    for (let i = 0; i < nextN; i++) {
      if (Math.random() < p) slow.push(i);
    }
    // Ensure pedagogical clarity if probability is meaningful (>25%) and wave rolled empty
    const theoreticalProb = tailLatencyAmplificationProb(nextN, p);
    if (slow.length === 0 && theoreticalProb > 0.32) {
      slow.push(Math.floor(nextN / 2));
    }
    const hedgedRescued = nextHedged ? slow.filter(() => Math.random() > p) : [];
    const stillSlow = slow.some((idx) => !hedgedRescued.includes(idx));
    setWave({
      slowIndices: slow,
      hedgedIndices: hedgedRescued,
      maxLatencyMs: stillSlow ? 780 + Math.round(Math.random() * 180) : nextHedged && slow.length > 0 ? 68 : 28,
      hadSlowTail: slow.length > 0,
    });
    setWaveSeq((s) => s + 1);
  };

  const pSingle = singleNodeTailPct / 100;
  const ampProbNoHedge = tailLatencyAmplificationProb(fanOutN, pSingle);
  const ampProbHedged = tailLatencyAmplificationProb(fanOutN, pSingle * pSingle);
  const activeProb = hedged ? ampProbHedged : ampProbNoHedge;

  const telemetry: TelemetryMetric[] =
    mode === 'fanout'
      ? [
          {
            label: 'P(Respuesta Lenta)',
            value: `${(activeProb * 100).toFixed(1)}%`,
            tone: activeProb > 0.25 ? 'red' : activeProb > 0.05 ? 'amber' : 'emerald',
            hint: hedged ? 'Con Hedging (p² por nodo!)' : `Sin Hedge: 1 - (1 - ${pSingle.toFixed(2)})^${fanOutN}`,
          },
          {
            label: 'Latencia Máx Oleada',
            value: `${wave.maxLatencyMs} ms`,
            tone: wave.maxLatencyMs > 250 ? 'red' : 'emerald',
            hint: 'Latencia global = max(N hojas)',
          },
          {
            label: 'Nodos en Cola p99',
            value: `${wave.slowIndices.length} / ${fanOutN}`,
            tone: wave.slowIndices.length > 0 ? 'amber' : 'emerald',
            hint: hedged ? `${wave.hedgedIndices.length} rescatado(s) por Hedge` : '1 solo nodo frena todo',
          },
          {
            label: 'Costo Extra Hedging',
            value: hedged ? '~5% tráfico' : '0%',
            tone: hedged ? 'violet' : 'neutral',
            hint: hedged ? 'Solo dispara tras umbral p95' : 'Desactivado',
          },
        ]
      : [
          {
            label: 'Duración Root Span',
            value: nPlusOneFixed ? '78 ms' : '620 ms',
            tone: nPlusOneFixed ? 'emerald' : 'red',
            hint: nPlusOneFixed ? 'SLO < 200ms OK' : 'Violación de SLO (3.1×)!',
          },
          {
            label: 'Camino Crítico',
            value: nPlusOneFixed ? 'Pricing (38ms)' : 'Orders N+1 (540ms)',
            tone: nPlusOneFixed ? 'cyan' : 'red',
            hint: nPlusOneFixed ? 'Batch SQL 1 query' : '12 queries secuenciales = 87%',
          },
          {
            label: 'W3C traceparent',
            value: 'Propagado OK',
            tone: 'violet',
            hint: 'trace_id correlacionado en logs',
          },
          {
            label: 'Tail Sampling Decision',
            value: nPlusOneFixed ? 'Sample 1%' : 'RETENER 100%',
            tone: nPlusOneFixed ? 'emerald' : 'amber',
            hint: nPlusOneFixed ? 'Traza sana rápida' : 'Superó umbral p99',
          },
        ];

  return (
    <LabCanvasShell
      title="Laboratorio 3D: Fan-Out Tail Amplification (Dean & Barroso) & OpenTelemetry Spans"
      subtitle="Comprueba cómo 1 nodo lento arruina el fan-out paralelo, cómo Hedged Requests rescata el p99 y cómo un árbol de Spans revela el camino crítico."
      cameraPosition={mode === 'fanout' ? [0.2, 7.2, 12.2] : [0, 4.5, 11.2]}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onReset={() => runWave(fanOutN, singleNodeTailPct, hedged)}
      telemetry={telemetry}
      legend={
        mode === 'fanout'
          ? [
              { color: '#10b981', label: 'Hoja rápida (p50)' },
              { color: '#ef4444', label: 'Hoja lenta (p99 cola)' },
              { color: '#a855f7', label: 'Hedged Request (Rescate)' },
            ]
          : [
              { color: '#10b981', label: 'Span saludable' },
              { color: '#06b6d4', label: 'Child Span paralelo' },
              { color: '#ef4444', label: 'Cuello de botella N+1 (Camino Crítico)' },
            ]
      }
      controls={
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMode('fanout')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  mode === 'fanout'
                    ? 'border border-sky-400/60 bg-sky-500/20 text-sky-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                1. Fan-Out & Hedged Requests
              </button>
              <button
                type="button"
                onClick={() => setMode('trace-tree')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  mode === 'trace-tree'
                    ? 'border border-sky-400/60 bg-sky-500/20 text-sky-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                2. Árbol 3D Distributed Trace (OTel)
              </button>
            </div>

            {mode === 'fanout' ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !hedged;
                    setHedged(next);
                    runWave(fanOutN, singleNodeTailPct, next);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    hedged
                      ? 'border-violet-400/60 bg-violet-500/20 text-violet-200'
                      : 'border-slate-700 bg-slate-800/70 text-slate-300'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Hedged Requests: {hedged ? 'ACTIVO' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => runWave(fanOutN, singleNodeTailPct, hedged)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-200"
                >
                  <Play className="h-3.5 w-3.5" />
                  Lanzar Oleada Fan-Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setNPlusOneFixed((v) => !v)}
                className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                  nPlusOneFixed
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                }`}
              >
                {nPlusOneFixed
                  ? '✓ N+1 Corregido (1 Query Batch) — Ver Anomalía'
                  : 'Corregir N+1 en Orders DB (Camino Crítico)'}
              </button>
            )}
          </div>

          {mode === 'fanout' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs text-slate-300">
                <div className="mb-1 flex justify-between font-mono">
                  <span>Grado de Fan-Out Paralelo (N)</span>
                  <span className="text-sky-300">{fanOutN} hojas</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={16}
                  step={1}
                  value={fanOutN}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setFanOutN(next);
                    runWave(next, singleNodeTailPct, hedged);
                  }}
                  className="w-full accent-sky-400"
                />
              </label>
              <label className="block text-xs text-slate-300">
                <div className="mb-1 flex justify-between font-mono">
                  <span>Prob. Cola Individual (p_cola)</span>
                  <span className="text-rose-300">{singleNodeTailPct}%</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={singleNodeTailPct}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setSingleNodeTailPct(next);
                    runWave(fanOutN, next, hedged);
                  }}
                  className="w-full accent-rose-400"
                />
              </label>
            </div>
          )}
        </div>
      }
    >
      {mode === 'fanout' ? (
        <FanOutScene
          fanOutN={fanOutN}
          hedged={hedged}
          wave={wave}
          waveSeq={waveSeq}
          paused={paused}
        />
      ) : (
        <TraceTreeScene nPlusOneFixed={nPlusOneFixed} paused={paused} />
      )}
    </LabCanvasShell>
  );
};
