import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Flame, ShieldCheck, ShieldAlert } from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';
import { effectiveCacheLatencyMs } from '../../lib/formulas';

type CacheStrategy = 'cache-aside' | 'write-through' | 'write-behind';

interface CachePacket {
  active: boolean;
  progress: number;
  kind: 'hit' | 'miss' | 'stampede' | 'coalesced' | 'bloom-blocked' | 'write';
  laneZ: number;
  speed: number;
}

interface CacheSim {
  dbTemp: number;
  dbQueries: number;
  cacheHits: number;
  coalescedSaved: number;
  bloomBlocked: number;
  dirtyPending: number;
  spawnAccum: number;
  stampedeBurst: number;
  penetrationBurst: number;
}

const POOL = 46;

interface SceneProps {
  strategy: CacheStrategy;
  hitRate: number;
  singleflight: boolean;
  bloomFilter: boolean;
  paused: boolean;
  stampedeTrigger: number;
  penetrationTrigger: number;
  resetTrigger: number;
  simRef: React.MutableRefObject<CacheSim>;
}

const CachingScene: React.FC<SceneProps> = ({
  strategy,
  hitRate,
  singleflight,
  bloomFilter,
  paused,
  stampedeTrigger,
  penetrationTrigger,
  resetTrigger,
  simRef,
}) => {
  const packetsRef = useRef<CachePacket[]>(
    Array.from({ length: POOL }, () => ({
      active: false,
      progress: 0,
      kind: 'hit',
      laneZ: 0,
      speed: 0.7,
    }))
  );
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const dbCoreRef = useRef<THREE.Mesh>(null);
  const ttlRingRef = useRef<THREE.Mesh>(null);
  const dirtyBoxRef = useRef<THREE.Mesh>(null);
  const coalesceRingRef = useRef<THREE.Mesh>(null);

  const prevStampede = useRef(stampedeTrigger);
  const prevPenetration = useRef(penetrationTrigger);
  const prevReset = useRef(resetTrigger);

  useEffect(() => {
    if (stampedeTrigger !== prevStampede.current) {
      prevStampede.current = stampedeTrigger;
      simRef.current.stampedeBurst += 20;
    }
  }, [stampedeTrigger, simRef]);

  useEffect(() => {
    if (penetrationTrigger !== prevPenetration.current) {
      prevPenetration.current = penetrationTrigger;
      simRef.current.penetrationBurst += 14;
    }
  }, [penetrationTrigger, simRef]);

  useEffect(() => {
    if (resetTrigger !== prevReset.current) {
      prevReset.current = resetTrigger;
      simRef.current = {
        dbTemp: 0.18,
        dbQueries: 0,
        cacheHits: 0,
        coalescedSaved: 0,
        bloomBlocked: 0,
        dirtyPending: 0,
        spawnAccum: 0,
        stampedeBurst: 0,
        penetrationBurst: 0,
      };
      for (const p of packetsRef.current) p.active = false;
    }
  }, [resetTrigger, simRef]);

  useFrame((state, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    const s = simRef.current;

    if (dt > 0) {
      s.dbTemp = Math.max(0.15, s.dbTemp - dt * 0.36);

      // Flush dirty writes in Write-Behind mode gradually
      if (strategy === 'write-behind' && s.dirtyPending > 0) {
        s.dirtyPending = Math.max(0, s.dirtyPending - dt * 2.2);
      } else if (strategy !== 'write-behind') {
        s.dirtyPending = 0;
      }

      // Normal traffic
      s.spawnAccum += 5.5 * dt;
      while (s.spawnAccum >= 1) {
        s.spawnAccum -= 1;
        const slot = packetsRef.current.find((p) => !p.active);
        if (slot) {
          slot.active = true;
          slot.progress = 0;
          slot.laneZ = (Math.random() - 0.5) * 1.6;
          slot.speed = 0.65 + Math.random() * 0.16;

          const isWrite = Math.random() < 0.18;
          if (isWrite && strategy !== 'cache-aside') {
            slot.kind = 'write';
            if (strategy === 'write-behind') {
              s.dirtyPending = Math.min(18, s.dirtyPending + 1.5);
            } else {
              s.dbQueries += 1;
              s.dbTemp = Math.min(1.4, s.dbTemp + 0.05);
            }
          } else if (Math.random() < hitRate / 100) {
            slot.kind = 'hit';
            s.cacheHits += 1;
          } else {
            slot.kind = 'miss';
            s.dbQueries += 1;
            s.dbTemp = Math.min(1.4, s.dbTemp + 0.08);
          }
        }
      }

      // Stampede burst on hot key expiration
      if (s.stampedeBurst > 0) {
        const batch = Math.min(s.stampedeBurst, 4);
        for (let b = 0; b < batch; b++) {
          const slot = packetsRef.current.find((p) => !p.active);
          if (slot) {
            slot.active = true;
            slot.progress = 0.02 + Math.random() * 0.08;
            slot.laneZ = (Math.random() - 0.5) * 2.2;
            slot.speed = 0.85;
            if (singleflight && s.stampedeBurst < 20) {
              slot.kind = 'coalesced';
              s.coalescedSaved += 1;
            } else {
              slot.kind = 'stampede';
              s.dbQueries += 1;
              s.dbTemp = Math.min(1.6, s.dbTemp + (singleflight ? 0.08 : 0.14));
            }
            s.stampedeBurst -= 1;
          }
        }
      }

      // Cache penetration burst (non-existent IDs)
      if (s.penetrationBurst > 0) {
        const batch = Math.min(s.penetrationBurst, 3);
        for (let b = 0; b < batch; b++) {
          const slot = packetsRef.current.find((p) => !p.active);
          if (slot) {
            slot.active = true;
            slot.progress = 0;
            slot.laneZ = (Math.random() - 0.5) * 1.8;
            slot.speed = 0.9;
            if (bloomFilter) {
              slot.kind = 'bloom-blocked';
              s.bloomBlocked += 1;
            } else {
              slot.kind = 'stampede';
              s.dbQueries += 1;
              s.dbTemp = Math.min(1.6, s.dbTemp + 0.12);
            }
            s.penetrationBurst -= 1;
          }
        }
      }
    }

    // Rotate TTL halo on Redis
    if (ttlRingRef.current && dt > 0) {
      ttlRingRef.current.rotation.z -= dt * 1.1;
    }

    // Coalescing ring glow
    if (coalesceRingRef.current) {
      coalesceRingRef.current.visible = singleflight;
      if (dt > 0) coalesceRingRef.current.rotation.y += dt * 1.5;
    }

    // Dirty buffer indicator for Write-Behind
    if (dirtyBoxRef.current) {
      const ratio = Math.min(1.2, s.dirtyPending / 10);
      dirtyBoxRef.current.visible = strategy === 'write-behind' && ratio > 0.05;
      dirtyBoxRef.current.scale.set(1, Math.max(0.1, ratio), 1);
    }

    // Update DB thermal core
    if (dbCoreRef.current) {
      const mat = dbCoreRef.current.material as THREE.MeshStandardMaterial;
      const t = s.dbTemp;
      if (t > 0.95) {
        mat.color.set('#ef4444');
        mat.emissive.set('#dc2626');
        mat.emissiveIntensity = 1.25;
        dbCoreRef.current.position.x = Math.sin(state.clock.elapsedTime * 35) * 0.06;
      } else if (t > 0.55) {
        mat.color.set('#f59e0b');
        mat.emissive.set('#d97706');
        mat.emissiveIntensity = 0.75;
        dbCoreRef.current.position.x = 0;
      } else {
        mat.color.set('#10b981');
        mat.emissive.set('#059669');
        mat.emissiveIntensity = 0.45;
        dbCoreRef.current.position.x = 0;
      }
    }

    // Animate packets across Clients(-5.5) -> Bloom(-2.5) -> Redis(0.3) -> DB(5.2)
    for (let i = 0; i < POOL; i++) {
      const p = packetsRef.current[i];
      const mesh = meshRefs.current[i];
      if (!mesh) continue;

      if (!p.active) {
        mesh.visible = false;
        continue;
      }

      if (dt > 0) {
        p.progress += p.speed * dt;
        if (p.progress >= 1) {
          p.active = false;
          mesh.visible = false;
          continue;
        }
      }

      mesh.visible = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;

      if (p.kind === 'hit') {
        // Clients -> Redis -> bounce back green!
        if (p.progress < 0.5) {
          const u = p.progress / 0.5;
          mesh.position.set(-5.4 + u * 5.6, 0.25, p.laneZ * (1 - u * 0.4));
          mat.color.set('#38bdf8');
          mat.emissive.set('#0284c7');
        } else {
          const u = (p.progress - 0.5) / 0.5;
          mesh.position.set(0.2 - u * 5.6, 0.75 + Math.sin(u * Math.PI) * 0.4, p.laneZ * 0.4);
          mat.color.set('#10b981');
          mat.emissive.set('#059669');
        }
      } else if (p.kind === 'bloom-blocked') {
        // Blocked at Bloom Filter (-2.5)
        if (p.progress < 0.4) {
          const u = p.progress / 0.4;
          mesh.position.set(-5.4 + u * 2.8, 0.2, p.laneZ);
          mat.color.set('#f43f5e');
          mat.emissive.set('#be123c');
        } else {
          const u = (p.progress - 0.4) / 0.6;
          mesh.position.set(-2.6 - u * 1.4, 0.2 - u * 1.9, p.laneZ + u * 1.2);
          mat.color.set('#a855f7');
          mat.emissive.set('#7e22ce');
        }
      } else if (p.kind === 'coalesced') {
        // Orbits briefly around Redis Singleflight lock then returns emerald!
        if (p.progress < 0.35) {
          const u = p.progress / 0.35;
          mesh.position.set(-5.4 + u * 5.2, 0.2, p.laneZ);
          mat.color.set('#f59e0b');
          mat.emissive.set('#d97706');
        } else if (p.progress < 0.72) {
          const ang = (p.progress - 0.35) * 16 + i;
          mesh.position.set(0.2 + Math.cos(ang) * 1.45, 0.4, Math.sin(ang) * 1.45);
          mat.color.set('#06b6d4');
          mat.emissive.set('#0891b2');
        } else {
          const u = (p.progress - 0.72) / 0.28;
          mesh.position.set(0.2 - u * 5.6, 0.9, p.laneZ * 0.3);
          mat.color.set('#10b981');
          mat.emissive.set('#059669');
        }
      } else if (p.kind === 'write' && strategy === 'write-behind') {
        // Fast write ack at Redis, slow amber batch to DB
        const x = -5.4 + p.progress * 10.6;
        mesh.position.set(x, p.progress > 0.52 ? -0.35 : 0.35, p.laneZ * 0.5);
        mat.color.set('#f59e0b');
        mat.emissive.set('#d97706');
      } else {
        // Miss or Stampede straight into DB!
        const x = -5.4 + p.progress * 10.6;
        mesh.position.set(x, 0.2 + Math.sin(p.progress * Math.PI) * 0.45, p.laneZ * 0.6);
        if (p.kind === 'stampede') {
          mat.color.set('#ef4444');
          mat.emissive.set('#dc2626');
        } else {
          mat.color.set('#f59e0b');
          mat.emissive.set('#d97706');
        }
      }
    }
  });

  const pathLine = useMemo<[number, number, number][]>(() => [[-5.2, 0.2, 0], [5.0, 0.2, 0]], []);

  return (
    <group>
      <Line points={pathLine} color="#1e3a5f" lineWidth={1.5} dashed dashSize={0.25} gapSize={0.18} />

      {/* Clients */}
      <group position={[-5.7, -0.3, 0]}>
        <RoundedBox args={[1.4, 2.2, 1.8]} radius={0.12}>
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </RoundedBox>
        <Label3D position={[0, 1.65, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-sky-500/40 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-sky-300">
            API Workers (L1)
          </div>
        </Label3D>
      </group>

      {/* Optional Bloom Filter Shield */}
      <group position={[-2.8, 0, 0]} visible={bloomFilter}>
        <mesh>
          <boxGeometry args={[0.16, 2.5, 2.6]} />
          <meshStandardMaterial color="#8b5cf6" emissive="#6d28d9" emissiveIntensity={0.6} transparent opacity={0.38} />
        </mesh>
        <Label3D position={[0, -1.75, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-violet-500/50 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-violet-300">
            Bloom Filter
          </div>
        </Label3D>
      </group>

      {/* Center: L2 Redis Cluster */}
      <group position={[0.4, -0.2, 0]}>
        {[-0.65, 0, 0.65].map((zOff, idx) => (
          <mesh key={idx} position={[0, 0, zOff]}>
            <cylinderGeometry args={[0.42, 0.42, 2.1, 6]} />
            <meshStandardMaterial color="#0f766e" emissive="#0d9488" emissiveIntensity={0.45} metalness={0.3} roughness={0.35} />
          </mesh>
        ))}
        {/* Hot Key TTL Halo */}
        <mesh ref={ttlRingRef} position={[0, 1.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.05, 0.06, 12, 36]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.85} />
        </mesh>
        {/* Singleflight Coalescing Ring */}
        <mesh ref={coalesceRingRef} position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.45, 0.04, 10, 40]} />
          <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={0.9} transparent opacity={0.75} />
        </mesh>
        {/* Dirty Write-Behind Buffer */}
        <mesh ref={dirtyBoxRef} position={[1.15, -0.4, 0]} visible={false}>
          <boxGeometry args={[0.45, 1.4, 0.9]} />
          <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.8} />
        </mesh>
        <Label3D position={[0, 2.15, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-emerald-500/50 bg-slate-950/90 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
            Redis L2 ({strategy})
          </div>
        </Label3D>
      </group>

      {/* Right: Primary Database */}
      <group position={[5.5, -0.2, 0]}>
        <mesh>
          <cylinderGeometry args={[1.15, 1.15, 2.5, 28]} />
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </mesh>
        <mesh ref={dbCoreRef} position={[0, 0.1, 0]}>
          <cylinderGeometry args={[1.22, 1.22, 0.48, 28]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.6} />
        </mesh>
        <Label3D position={[0, 1.85, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-amber-500/40 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-amber-200">
            PostgreSQL Primary
          </div>
        </Label3D>
      </group>

      {/* Packet Pool */}
      {Array.from({ length: POOL }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.8} />
        </mesh>
      ))}
    </group>
  );
};

export const Caching3DLab: React.FC = () => {
  const [strategy, setStrategy] = useState<CacheStrategy>('cache-aside');
  const [hitRate, setHitRate] = useState(92);
  const [singleflight, setSingleflight] = useState(false);
  const [bloomFilter, setBloomFilter] = useState(false);
  const [paused, setPaused] = useState(false);
  const [stampedeTrigger, setStampedeTrigger] = useState(0);
  const [penetrationTrigger, setPenetrationTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);

  const simRef = useRef<CacheSim>({
    dbTemp: 0.18,
    dbQueries: 0,
    cacheHits: 0,
    coalescedSaved: 0,
    bloomBlocked: 0,
    dirtyPending: 0,
    spawnAccum: 0,
    stampedeBurst: 0,
    penetrationBurst: 0,
  });

  const [hud, setHud] = useState({
    dbTemp: 18,
    dbQueries: 0,
    coalescedSaved: 0,
    bloomBlocked: 0,
    dirtyPending: 0,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = simRef.current;
      setHud({
        dbTemp: Math.min(100, Math.round(s.dbTemp * 70)),
        dbQueries: s.dbQueries,
        coalescedSaved: s.coalescedSaved,
        bloomBlocked: s.bloomBlocked,
        dirtyPending: Math.round(s.dirtyPending),
      });
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const effLatency = effectiveCacheLatencyMs(hitRate / 100, 1, 50);

  const telemetry: TelemetryMetric[] = [
    {
      label: 'Latencia Efectiva T_eff',
      value: `${effLatency.toFixed(2)} ms`,
      tone: effLatency > 8 ? 'amber' : 'emerald',
      hint: `Hit ${hitRate}% · Miss ${100 - hitRate}% (1ms vs 50ms)`,
    },
    {
      label: 'Carga Térmica DB',
      value: `${hud.dbTemp}%`,
      tone: hud.dbTemp > 70 ? 'red' : hud.dbTemp > 45 ? 'amber' : 'emerald',
      hint: hud.dbTemp > 70 ? '¡Stampede / Sobrecarga!' : `Queries DB acum: ${hud.dbQueries}`,
    },
    {
      label: 'Coalesced (Singleflight)',
      value: `${hud.coalescedSaved} ahorradas`,
      tone: singleflight ? 'cyan' : 'neutral',
      hint: singleflight ? 'Activo: 1 líder a DB' : 'Desactivado (riesgo Herd)',
    },
    {
      label: strategy === 'write-behind' ? 'Dirty Buffer Pendiente' : 'Bloqueadas Bloom Filter',
      value: strategy === 'write-behind' ? `${hud.dirtyPending} writes` : `${hud.bloomBlocked} IDs`,
      tone: strategy === 'write-behind' && hud.dirtyPending > 0 ? 'amber' : 'violet',
      hint: strategy === 'write-behind' ? 'Riesgo pérdida si cae Redis' : bloomFilter ? 'Escudo anti-penetración' : 'Bloom Filter inactivo',
    },
  ];

  return (
    <LabCanvasShell
      title="Laboratorio 3D: Jerarquías de Caché, Stampede y Bloom Filters"
      subtitle="Dispara una expiración de Hot Key o ataque de IDs inexistentes y observa cómo Singleflight y Bloom Filter protegen la DB."
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onReset={() => setResetTrigger((r) => r + 1)}
      telemetry={telemetry}
      legend={[
        { color: '#10b981', label: 'Cache Hit (1ms)' },
        { color: '#f59e0b', label: 'Cache Miss / Write-Behind' },
        { color: '#ef4444', label: 'Stampede / Penetration a DB' },
        { color: '#06b6d4', label: 'Coalesced (Singleflight)' },
        { color: '#a855f7', label: 'Bloqueado por Bloom Filter' },
      ]}
      controls={
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['cache-aside', 'Cache-Aside'],
                  ['write-through', 'Write-Through'],
                  ['write-behind', 'Write-Behind (Async)'],
                ] as [CacheStrategy, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStrategy(id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    strategy === id
                      ? 'border border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setStampedeTrigger((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
              >
                <Flame className="h-3.5 w-3.5" />
                Expirar Hot Key (Stampede!)
              </button>
              <button
                type="button"
                onClick={() => setPenetrationTrigger((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/30"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Atacar IDs Inexistentes
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-3">
            <label className="block text-xs text-slate-300">
              <div className="mb-1 flex justify-between font-mono">
                <span>Hit Ratio (h)</span>
                <span className="text-emerald-300">{hitRate}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={99}
                step={1}
                value={hitRate}
                onChange={(e) => setHitRate(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </label>

            <button
              type="button"
              onClick={() => setSingleflight((s) => !s)}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                singleflight
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-800/70 text-slate-400'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Singleflight + TTL Jitter: {singleflight ? 'ACTIVO' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() => setBloomFilter((b) => !b)}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                bloomFilter
                  ? 'border-violet-400/60 bg-violet-500/20 text-violet-200'
                  : 'border-slate-700 bg-slate-800/70 text-slate-400'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Bloom Filter Anti-Penetración: {bloomFilter ? 'ACTIVO' : 'OFF'}
            </button>
          </div>
        </div>
      }
    >
      <CachingScene
        strategy={strategy}
        hitRate={hitRate}
        singleflight={singleflight}
        bloomFilter={bloomFilter}
        paused={paused}
        stampedeTrigger={stampedeTrigger}
        penetrationTrigger={penetrationTrigger}
        resetTrigger={resetTrigger}
        simRef={simRef}
      />
    </LabCanvasShell>
  );
};
