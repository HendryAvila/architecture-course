import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  Activity,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Flame,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Sliders,
} from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';
import {
  cpuCostPerRps,
  estimatedInstanceCpuPct,
  queueLatencyMultiplier,
  requiredInstancesForPeak,
  safeRateLimitPerInstance,
} from '../../lib/formulas';

const MAX_PODS = 10;
const INITIAL_PODS = 4;
const WARMUP_SECONDS = 4.2; // Represents 45-90s real-world container boot + JIT + readiness
const PACKET_POOL_SIZE = 54;

// 2-row amphitheater (5 cols x 2 rows) with wide 1.8-unit spacing so pod labels never overlap even at 10 pods
const POD_SLOTS: [number, number, number][] = [
  [0.2, -2.12, -1.95], // #1 Col 0 Back
  [0.2, -2.12, 1.85],  // #2 Col 0 Front
  [2.0, -2.12, -1.95], // #3 Col 1 Back
  [2.0, -2.12, 1.85],  // #4 Col 1 Front
  [3.8, -2.12, -1.95], // #5 Col 2 Back
  [3.8, -2.12, 1.85],  // #6 Col 2 Front
  [5.6, -2.12, -1.95], // #7 Col 3 Back
  [5.6, -2.12, 1.85],  // #8 Col 3 Front
  [7.4, -2.12, -1.95], // #9 Col 4 Back
  [7.4, -2.12, 1.85],  // #10 Col 4 Front
];

// Slight LB skew & staggered OOM/Liveness resilience so deaths happen visibly in domino cascade
const LB_SKEW = [1.06, 1.02, 0.98, 0.94, 1.05, 0.96, 1.03, 0.97, 1.01, 0.99];
const OVERLOAD_KILL_SECONDS = [1.6, 2.35, 3.05, 3.7, 1.95, 2.65, 3.3, 3.95, 2.2, 2.9];

type PodStatus = 'inactive' | 'warming' | 'alive' | 'dead';

interface PodState {
  status: PodStatus;
  cpu: number; // 0..100
  warmupProgress: number; // 0..1
  overloadAccum: number; // seconds above critical threshold
  currentRps: number;
}

interface WarPacket {
  active: boolean;
  progress: number;
  decision: 'pending' | 'routed' | 'shed429' | 'outage';
  targetSlot: number;
  laneZ: number;
  speed: number;
}

interface WarRoomSimState {
  pods: PodState[];
  simClock: number;
  spawnAccum: number;
  shedAccum: number;
  rrCursor: number;
  hpaCooldown: number;
  goodputRps: number;
  shed429Rps: number;
  outage5xxRps: number;
  avgAliveCpu: number;
  maxAliveCpu: number;
}

interface PodSnapshot {
  status: PodStatus;
  cpu: number;
  warmupPct: number;
}

interface WarHudState {
  aliveCount: number;
  warmingCount: number;
  deadCount: number;
  activeTotal: number;
  avgAliveCpu: number;
  maxAliveCpu: number;
  goodputRps: number;
  shed429Rps: number;
  outage5xxRps: number;
  pods: PodSnapshot[];
}

function createInitialPods(): PodState[] {
  return Array.from({ length: MAX_PODS }, (_, idx) => ({
    status: idx < INITIAL_PODS ? 'alive' : 'inactive',
    cpu: idx < INITIAL_PODS ? 42 : 0,
    warmupProgress: idx < INITIAL_PODS ? 1 : 0,
    overloadAccum: 0,
    currentRps: idx < INITIAL_PODS ? 260 : 0,
  }));
}

function spawnWarmingPods(pods: PodState[], count: number): number {
  let added = 0;
  // First activate unused slots
  for (let i = 0; i < MAX_PODS && added < count; i++) {
    if (pods[i].status === 'inactive') {
      pods[i].status = 'warming';
      pods[i].cpu = 12;
      pods[i].warmupProgress = 0;
      pods[i].overloadAccum = 0;
      pods[i].currentRps = 0;
      added += 1;
    }
  }
  // If all 10 slots were already used, replace dead slots with fresh replacement pods
  for (let i = 0; i < MAX_PODS && added < count; i++) {
    if (pods[i].status === 'dead') {
      pods[i].status = 'warming';
      pods[i].cpu = 12;
      pods[i].warmupProgress = 0;
      pods[i].overloadAccum = 0;
      pods[i].currentRps = 0;
      added += 1;
    }
  }
  return added;
}

interface WarRoomDynamicProps {
  totalRps: number;
  limitEnabled: boolean;
  rInstLimit: number;
  hpaEnabled: boolean;
  baseCpuPct: number;
  costPerRps: number;
  targetCpuPct: number;
  paused: boolean;
  simRef: React.MutableRefObject<WarRoomSimState>;
}

const WarRoomDynamicMeshes: React.FC<WarRoomDynamicProps> = React.memo(({
  totalRps,
  limitEnabled,
  rInstLimit,
  hpaEnabled,
  baseCpuPct,
  costPerRps,
  targetCpuPct,
  paused,
  simRef,
}) => {
  const packetsRef = useRef<WarPacket[]>(
    Array.from({ length: PACKET_POOL_SIZE }, () => ({
      active: false,
      progress: 0,
      decision: 'pending',
      targetSlot: 0,
      laneZ: 0,
      speed: 0.78,
    }))
  );

  const packetMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const podGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const podBarRefs = useRef<(THREE.Mesh | null)[]>([]);
  const podRingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const podWarmRingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const podBeaconRefs = useRef<(THREE.Mesh | null)[]>([]);
  const gateShieldRef = useRef<THREE.Mesh>(null);
  const emitterNozzleRef = useRef<THREE.Mesh>(null);

  const inboundLine = useMemo<[number, number, number][]>(() => [[-6.5, -0.75, 0], [-3.4, -0.75, 0]], []);
  const shedLine = useMemo<[number, number, number][]>(() => [[-3.0, -1.0, 0.35], [-1.5, -1.85, 3.1]], []);

  useFrame((_, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    const s = simRef.current;

    if (dt > 0) {
      s.simClock += dt;
      s.hpaCooldown = Math.max(0, s.hpaCooldown - dt);

      // 1. Advance warming pods
      for (let i = 0; i < MAX_PODS; i++) {
        const pod = s.pods[i];
        if (pod.status === 'warming') {
          pod.warmupProgress = Math.min(1, pod.warmupProgress + dt / WARMUP_SECONDS);
          // Warmup JIT/boot spike around ~35% CPU visually
          pod.cpu = 18 + Math.sin(pod.warmupProgress * Math.PI) * 20;
          if (pod.warmupProgress >= 1) {
            pod.status = 'alive';
            pod.overloadAccum = 0;
            pod.cpu = baseCpuPct + 12;
          }
        }
      }

      // 2. Count alive pods and distribute incoming traffic
      const aliveIndices: number[] = [];
      for (let i = 0; i < MAX_PODS; i++) {
        if (s.pods[i].status === 'alive') aliveIndices.push(i);
      }
      const aliveCount = aliveIndices.length;

      let goodput = 0;
      let shed429 = 0;
      let outage5xx = 0;
      let cpuSum = 0;
      let maxCpu = 0;

      if (aliveCount === 0) {
        outage5xx = totalRps;
      } else {
        const rawPerPod = totalRps / aliveCount;
        for (const idx of aliveIndices) {
          const pod = s.pods[idx];
          const skewedDemand = rawPerPod * LB_SKEW[idx];
          const acceptedForPod = limitEnabled ? Math.min(rInstLimit, skewedDemand) : skewedDemand;
          pod.currentRps = acceptedForPod;
          goodput += acceptedForPod;

          const targetCpu = estimatedInstanceCpuPct(acceptedForPod, baseCpuPct, costPerRps);
          // Smooth thermal inertia so spikes climb visibly and recover quickly when capped
          const lerpRate = targetCpu > pod.cpu ? 3.4 : 4.6;
          pod.cpu += (targetCpu - pod.cpu) * Math.min(1, dt * lerpRate);

          // Overload -> Death Spiral physics (> 88% CPU accumulates OOM / Liveness Probe failures)
          if (pod.cpu > 88) {
            const stressRate = ((pod.cpu - 85) / 15) * 1.15;
            pod.overloadAccum += dt * stressRate;
            if (pod.overloadAccum >= OVERLOAD_KILL_SECONDS[idx]) {
              pod.status = 'dead';
              pod.cpu = 100;
              pod.currentRps = 0;
              continue;
            }
          } else {
            // Cool down quickly once protected under threshold
            pod.overloadAccum = Math.max(0, pod.overloadAccum - dt * 1.8);
          }

          cpuSum += pod.cpu;
          if (pod.cpu > maxCpu) maxCpu = pod.cpu;
        }

        if (limitEnabled) {
          shed429 = Math.max(0, totalRps - goodput);
        }
      }

      const stillAlive = s.pods.filter((p) => p.status === 'alive').length;
      s.goodputRps = Math.round(goodput);
      s.shed429Rps = Math.round(shed429);
      s.outage5xxRps = Math.round(outage5xx);
      s.avgAliveCpu = stillAlive > 0 ? cpuSum / stillAlive : 0;
      s.maxAliveCpu = stillAlive > 0 ? maxCpu : 0;

      // 3. Optional HPA Auto-Scaling (CPU >= targetCpuPct OR active 429 shedding pressure)
      if (hpaEnabled && s.hpaCooldown <= 0) {
        const highCpu = stillAlive > 0 && s.avgAliveCpu >= targetCpuPct;
        const highShed = limitEnabled && s.shed429Rps > 80;
        const criticallyLow = stillAlive <= 1 && totalRps > 600;
        if (highCpu || highShed || criticallyLow) {
          const added = spawnWarmingPods(s.pods, 2);
          if (added > 0) {
            s.hpaCooldown = 3.2;
          }
        }
      }

      // 4. Spawn animated traffic packets scaled nicely to totalRps
      const visualRate = Math.min(26, Math.max(5, totalRps / 110));
      s.spawnAccum += visualRate * dt;
      while (s.spawnAccum >= 1) {
        s.spawnAccum -= 1;
        const slot = packetsRef.current.find((p) => !p.active);
        if (slot) {
          slot.active = true;
          slot.progress = 0;
          slot.decision = 'pending';
          slot.targetSlot = 0;
          slot.laneZ = (Math.random() - 0.5) * 1.1;
          slot.speed = 0.72 + Math.random() * 0.16;
        }
      }

      // 5. Advance packet pool
      const shedRatio = totalRps > 0 ? s.shed429Rps / totalRps : 0;
      for (let i = 0; i < PACKET_POOL_SIZE; i++) {
        const p = packetsRef.current[i];
        if (!p.active) continue;
        p.progress += p.speed * dt;
        if (p.decision === 'pending' && p.progress >= 0.36) {
          if (aliveIndices.length === 0) {
            p.decision = 'outage';
          } else {
            s.shedAccum += shedRatio;
            if (limitEnabled && s.shedAccum >= 1) {
              s.shedAccum -= 1;
              p.decision = 'shed429';
            } else {
              p.decision = 'routed';
              s.rrCursor = (s.rrCursor + 1) % aliveIndices.length;
              p.targetSlot = aliveIndices[s.rrCursor];
            }
          }
        }
        if (p.progress >= 1) {
          p.active = false;
        }
      }
    }

    // 6. Sync visual packet meshes (zero setState)
    for (let i = 0; i < PACKET_POOL_SIZE; i++) {
      const p = packetsRef.current[i];
      const mesh = packetMeshRefs.current[i];
      if (!mesh) continue;
      if (!p.active) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;

      if (p.decision === 'pending') {
        const t = p.progress / 0.36;
        mesh.position.set(
          -6.5 + t * 3.4,
          -0.65 + Math.sin(t * Math.PI) * 0.22,
          p.laneZ * (1 - t * 0.7)
        );
        if (totalRps >= 2000) {
          mat.color.set('#fb923c');
          mat.emissive.set('#ea580c');
        } else {
          mat.color.set('#38bdf8');
          mat.emissive.set('#0284c7');
        }
      } else if (p.decision === 'shed429') {
        const t = (p.progress - 0.36) / 0.64;
        mesh.position.set(
          -3.05 + t * 1.55,
          -0.65 - t * t * 1.25,
          0.25 + t * 2.85
        );
        mat.color.set('#f43f5e');
        mat.emissive.set('#e11d48');
      } else if (p.decision === 'outage') {
        const t = (p.progress - 0.36) / 0.64;
        mesh.position.set(
          -2.95 + t * 2.5,
          -0.65 + Math.sin(t * Math.PI) * 0.6 - t * t * 1.4,
          p.laneZ * (1 + t * 2.2)
        );
        mat.color.set('#ef4444');
        mat.emissive.set('#dc2626');
      } else {
        const t = (p.progress - 0.36) / 0.64;
        const [tx, , tz] = POD_SLOTS[p.targetSlot];
        const pod = s.pods[p.targetSlot];
        mesh.position.set(
          -2.9 + t * (tx + 2.9),
          -0.65 + Math.sin(t * Math.PI) * 0.55,
          t * tz
        );
        if (pod.cpu > 86) {
          mat.color.set('#f43f5e');
          mat.emissive.set('#e11d48');
        } else if (pod.cpu > targetCpuPct) {
          mat.color.set('#f59e0b');
          mat.emissive.set('#d97706');
        } else {
          mat.color.set('#10b981');
          mat.emissive.set('#059669');
        }
      }
    }

    // 7. Sync Gate Shield & Emitter Nozzle glow
    if (gateShieldRef.current) {
      const mat = gateShieldRef.current.material as THREE.MeshStandardMaterial;
      if (limitEnabled) {
        mat.color.set('#06b6d4');
        mat.emissive.set('#0891b2');
        mat.opacity = 0.28 + Math.sin(s.simClock * 4) * 0.06;
      } else {
        mat.color.set('#f43f5e');
        mat.emissive.set('#9f1239');
        mat.opacity = 0.06;
      }
    }
    if (emitterNozzleRef.current) {
      const mat = emitterNozzleRef.current.material as THREE.MeshStandardMaterial;
      if (totalRps >= 2000) {
        mat.color.set('#f97316');
        mat.emissive.set('#ea580c');
        mat.emissiveIntensity = 0.9 + Math.sin(s.simClock * 10) * 0.25;
      } else {
        mat.color.set('#38bdf8');
        mat.emissive.set('#0284c7');
        mat.emissiveIntensity = 0.75;
      }
    }

    // 8. Sync 3D Pod Towers (CPU bars, 60% threshold rings, warmup rings, death tilt & shake)
    const thresholdY = 0.22 + (Math.max(20, Math.min(95, targetCpuPct)) / 100) * 2.2;

    for (let i = 0; i < MAX_PODS; i++) {
      const pod = s.pods[i];
      const grp = podGroupRefs.current[i];
      const bar = podBarRefs.current[i];
      const ring = podRingRefs.current[i];
      const warmRing = podWarmRingRefs.current[i];
      const beacon = podBeaconRefs.current[i];
      if (!grp || !bar || !ring || !warmRing || !beacon) continue;

      if (pod.status === 'inactive') {
        grp.visible = false;
        continue;
      }
      grp.visible = true;

      const [baseX, baseY, baseZ] = POD_SLOTS[i];

      // Position & tilt by state
      if (pod.status === 'dead') {
        grp.position.set(baseX, baseY, baseZ);
        grp.rotation.z = THREE.MathUtils.lerp(grp.rotation.z, -0.26, 0.14);
        grp.rotation.x = THREE.MathUtils.lerp(grp.rotation.x, 0.14, 0.14);
      } else if (pod.status === 'alive' && pod.cpu > 88) {
        // High-frequency danger vibration as OOM/Liveness approaches
        const intensity = Math.min(0.06, 0.015 + (pod.overloadAccum / OVERLOAD_KILL_SECONDS[i]) * 0.045);
        grp.position.set(
          baseX + Math.sin(s.simClock * 42 + i) * intensity,
          baseY,
          baseZ + Math.cos(s.simClock * 38 + i) * intensity
        );
        grp.rotation.z = THREE.MathUtils.lerp(grp.rotation.z, 0, 0.2);
        grp.rotation.x = THREE.MathUtils.lerp(grp.rotation.x, 0, 0.2);
      } else {
        grp.position.set(baseX, baseY, baseZ);
        grp.rotation.z = THREE.MathUtils.lerp(grp.rotation.z, 0, 0.2);
        grp.rotation.x = THREE.MathUtils.lerp(grp.rotation.x, 0, 0.2);
      }

      // CPU fill bar height & color
      const cpuNorm = Math.max(0.04, Math.min(1, pod.cpu / 100));
      bar.scale.y = pod.status === 'warming' ? Math.max(0.08, pod.warmupProgress) : cpuNorm;
      bar.position.y = 0.22 + (bar.scale.y * 2.2) / 2;

      const barMat = bar.material as THREE.MeshStandardMaterial;
      const ringMat = ring.material as THREE.MeshStandardMaterial;
      const beaconMat = beacon.material as THREE.MeshStandardMaterial;

      ring.position.y = thresholdY;

      if (pod.status === 'dead') {
        barMat.color.set('#450a0a');
        barMat.emissive.set('#7f1d1d');
        barMat.emissiveIntensity = 0.25 + Math.sin(s.simClock * 4 + i) * 0.12;
        barMat.opacity = 0.85;
        ringMat.color.set('#7f1d1d');
        ringMat.emissive.set('#7f1d1d');
        ringMat.emissiveIntensity = 0.25;
        beaconMat.color.set('#7f1d1d');
        beaconMat.emissive.set('#991b1b');
        beaconMat.emissiveIntensity = 0.35;
        warmRing.visible = false;
      } else if (pod.status === 'warming') {
        barMat.color.set('#38bdf8');
        barMat.emissive.set('#0284c7');
        barMat.emissiveIntensity = 0.55;
        barMat.opacity = 0.45;
        ringMat.color.set('#fbbf24');
        ringMat.emissive.set('#d97706');
        ringMat.emissiveIntensity = 0.4;
        beaconMat.color.set('#38bdf8');
        beaconMat.emissive.set('#0ea5e9');
        beaconMat.emissiveIntensity = 0.9;
        warmRing.visible = true;
        warmRing.position.y = 0.22 + pod.warmupProgress * 2.2;
        warmRing.rotation.z = s.simClock * 3.5;
      } else {
        // alive
        warmRing.visible = false;
        barMat.opacity = 0.9;
        if (pod.cpu > 88) {
          barMat.color.set('#ef4444');
          barMat.emissive.set('#dc2626');
          barMat.emissiveIntensity = 0.95 + Math.sin(s.simClock * 14 + i) * 0.25;
          ringMat.color.set('#fb7185');
          ringMat.emissive.set('#e11d48');
          ringMat.emissiveIntensity = 1.0;
          beaconMat.color.set('#ef4444');
          beaconMat.emissive.set('#dc2626');
          beaconMat.emissiveIntensity = 1.1;
        } else if (pod.cpu > targetCpuPct) {
          barMat.color.set('#f59e0b');
          barMat.emissive.set('#d97706');
          barMat.emissiveIntensity = 0.65;
          ringMat.color.set('#fb923c');
          ringMat.emissive.set('#ea580c');
          ringMat.emissiveIntensity = 0.85;
          beaconMat.color.set('#f59e0b');
          beaconMat.emissive.set('#d97706');
          beaconMat.emissiveIntensity = 0.75;
        } else {
          barMat.color.set('#10b981');
          barMat.emissive.set('#059669');
          barMat.emissiveIntensity = 0.55;
          ringMat.color.set('#fbbf24');
          ringMat.emissive.set('#f59e0b');
          ringMat.emissiveIntensity = 0.75;
          beaconMat.color.set('#10b981');
          beaconMat.emissive.set('#059669');
          beaconMat.emissiveIntensity = 0.65;
        }
      }
    }
  });

  return (
    <group>
      {/* Static Inbound & Shed Conduits */}
      <Line points={inboundLine} color={totalRps >= 2000 ? '#c2410c' : '#1e3a5f'} lineWidth={2} dashed dashSize={0.25} gapSize={0.18} />
      <Line points={shedLine} color="#881337" lineWidth={1.5} dashed dashSize={0.2} gapSize={0.15} />

      {/* LEFT: Traffic Emitter */}
      <group position={[-7.2, -0.95, 0]}>
        <RoundedBox args={[1.45, 2.35, 1.75]} radius={0.14} smoothness={4}>
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </RoundedBox>
        <mesh ref={emitterNozzleRef} position={[0.78, 0.2, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.26, 0.34, 0.24, 20]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.75} />
        </mesh>
      </group>

      {/* CENTER-LEFT: Per-Instance Rate Limiter & Load Balancer Gate */}
      <group position={[-3.1, -0.75, 0]}>
        <RoundedBox args={[0.24, 2.75, 0.28]} position={[0, 0, -1.25]} radius={0.05}>
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </RoundedBox>
        <RoundedBox args={[0.24, 2.75, 0.28]} position={[0, 0, 1.25]} radius={0.05}>
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </RoundedBox>
        <RoundedBox args={[0.32, 0.26, 2.85]} position={[0, 1.38, 0]} radius={0.06}>
          <meshStandardMaterial
            color={limitEnabled ? '#0e7490' : '#475569'}
            emissive={limitEnabled ? '#0891b2' : '#7f1d1d'}
            emissiveIntensity={limitEnabled ? 0.65 : 0.3}
            metalness={0.25}
            roughness={0.35}
          />
        </RoundedBox>
        <mesh ref={gateShieldRef} position={[0, 0, 0]}>
          <boxGeometry args={[0.08, 2.5, 2.3]} />
          <meshStandardMaterial
            color={limitEnabled ? '#06b6d4' : '#f43f5e'}
            emissive={limitEnabled ? '#0891b2' : '#9f1239'}
            emissiveIntensity={0.7}
            transparent
            opacity={limitEnabled ? 0.28 : 0.06}
          />
        </mesh>
      </group>

      {/* BOTTOM: HTTP 429 Shedding Sink */}
      <group position={[-1.5, -1.9, 3.1]}>
        <mesh>
          <cylinderGeometry args={[0.82, 0.64, 0.44, 24]} />
          <meshStandardMaterial color="#450a0a" emissive="#991b1b" emissiveIntensity={0.5} metalness={0.35} roughness={0.4} />
        </mesh>
      </group>

      {/* RIGHT: Fleet of Up to 10 Ref-Animated Instance Towers */}
      {POD_SLOTS.map((slot, idx) => (
        <group
          key={idx}
          position={slot}
          visible={idx < INITIAL_PODS}
          ref={(el) => {
            podGroupRefs.current[idx] = el;
          }}
        >
          <RoundedBox args={[0.92, 0.18, 0.92]} position={[0, 0.09, 0]} radius={0.04}>
            <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
          </RoundedBox>

          <mesh position={[0, 1.34, 0]}>
            <boxGeometry args={[0.76, 2.34, 0.76]} />
            <meshStandardMaterial
              color="#94a3b8"
              transparent
              opacity={0.14}
              metalness={0.15}
              roughness={0.2}
              depthWrite={false}
            />
          </mesh>

          <mesh
            ref={(el) => {
              podBarRefs.current[idx] = el;
            }}
            position={[0, 0.95, 0]}
          >
            <boxGeometry args={[0.56, 2.2, 0.56]} />
            <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.55} transparent opacity={0.9} />
          </mesh>

          <mesh
            ref={(el) => {
              podRingRefs.current[idx] = el;
            }}
            position={[0, 0.22 + (targetCpuPct / 100) * 2.2, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry args={[0.53, 0.036, 8, 28]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.8} />
          </mesh>

          <mesh
            ref={(el) => {
              podWarmRingRefs.current[idx] = el;
            }}
            position={[0, 0.5, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            visible={false}
          >
            <torusGeometry args={[0.62, 0.045, 8, 24]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.0} />
          </mesh>

          <mesh
            ref={(el) => {
              podBeaconRefs.current[idx] = el;
            }}
            position={[0, 2.6, 0]}
          >
            <boxGeometry args={[0.62, 0.14, 0.62]} />
            <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.65} />
          </mesh>
        </group>
      ))}

      {/* Packet Pool */}
      {Array.from({ length: PACKET_POOL_SIZE }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            packetMeshRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.8} />
        </mesh>
      ))}
    </group>
  );
});

interface WarRoomHudOverlayProps {
  totalRps: number;
  limitEnabled: boolean;
  rInstLimit: number;
  targetCpuPct: number;
  hud: WarHudState;
}

const WarRoomHudOverlay3D: React.FC<WarRoomHudOverlayProps> = ({
  totalRps,
  limitEnabled,
  rInstLimit,
  targetCpuPct,
  hud,
}) => {
  const fanOutLines = useMemo<[number, number, number][][]>(
    () =>
      POD_SLOTS.map(([x, , z]) => [
        [-2.85, -0.75, 0],
        [x - 0.35, -0.75, z],
      ]),
    []
  );

  const fleetCap = hud.aliveCount * rInstLimit;

  return (
    <group>
      {/* Dynamic fan-out conduit lines for active pods */}
      {fanOutLines.map((pts, idx) =>
        hud.pods[idx]?.status !== 'inactive' ? (
          <Line
            key={idx}
            points={pts}
            color={
              hud.pods[idx]?.status === 'dead'
                ? '#7f1d1d'
                : hud.pods[idx]?.status === 'warming'
                  ? '#0284c7'
                  : '#059669'
            }
            lineWidth={1.2}
            dashed
            dashSize={0.22}
            gapSize={0.18}
          />
        ) : null
      )}

      {/* Emitter Label */}
      <Label3D position={[-7.2, 1.05, 0]} distanceFactor={14}>
        <div
          className={`whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
            totalRps >= 2000
              ? 'border-orange-500/60 bg-slate-950/92 text-orange-300'
              : 'border-sky-500/45 bg-slate-950/92 text-sky-300'
          }`}
        >
          λ = {totalRps.toLocaleString()} req/s
        </div>
      </Label3D>

      {/* Rate Limiter Gate Label */}
      <Label3D position={[-3.1, 1.9, 0]} distanceFactor={14}>
        <div
          className={`whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
            limitEnabled
              ? 'border-cyan-400/60 bg-slate-950/92 text-cyan-200'
              : 'border-rose-500/60 bg-slate-950/92 text-rose-300'
          }`}
        >
          {limitEnabled
            ? `RL: ${rInstLimit}/inst (Flota: ${fleetCap.toLocaleString()})`
            : 'SIN RATE LIMIT'}
        </div>
      </Label3D>

      {/* HTTP 429 Sink Label */}
      <Label3D position={[-1.5, -1.15, 3.1]} distanceFactor={14}>
        <div className="whitespace-nowrap rounded border border-rose-500/50 bg-slate-950/92 px-2 py-0.5 font-mono text-[10px] text-rose-300">
          HTTP 429 · {hud.shed429Rps.toLocaleString()} r/s
        </div>
      </Label3D>

      {/* Fleet Summary Header */}
      <Label3D position={[3.8, 2.65, -1.95]} distanceFactor={15}>
        <div className="whitespace-nowrap rounded border border-amber-400/50 bg-slate-950/92 px-2.5 py-0.5 font-mono text-[10px] text-amber-200">
          Flota API: {hud.aliveCount}/{hud.activeTotal} vivas · Anillo dorado = Techo {targetCpuPct}% CPU
        </div>
      </Label3D>

      {/* Compact per-pod status badges (spaced 1.8u horizontally -> zero overlap up to 10 pods) */}
      {POD_SLOTS.map(([x, y, z], idx) => {
        const snap = hud.pods[idx];
        if (!snap || snap.status === 'inactive') return null;
        return (
          <Label3D key={idx} position={[x, y + 2.9, z]} distanceFactor={13}>
            <div
              className={`whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                snap.status === 'dead'
                  ? 'border-rose-500/70 bg-rose-950/95 text-rose-200'
                  : snap.status === 'warming'
                    ? 'border-sky-400/70 bg-slate-950/92 text-sky-300'
                    : snap.cpu > 88
                      ? 'border-rose-500/70 bg-slate-950/92 text-rose-300'
                      : snap.cpu > targetCpuPct
                        ? 'border-amber-400/70 bg-slate-950/92 text-amber-300'
                        : 'border-emerald-500/60 bg-slate-950/92 text-emerald-300'
              }`}
            >
              {snap.status === 'dead'
                ? `#${idx + 1} MUERTA`
                : snap.status === 'warming'
                  ? `#${idx + 1} BOOT ${snap.warmupPct}%`
                  : `#${idx + 1} ${Math.round(snap.cpu)}%`}
            </div>
          </Label3D>
        );
      })}
    </group>
  );
};

export const WarRoomCpu3DLab: React.FC = () => {
  // Interactive War Room Calculator state (defaults = exact Deep Dive #4 example)
  const [obsTotalRps, setObsTotalRps] = useState(1800);
  const [obsInstances, setObsInstances] = useState(6);
  const [obsCpuPct, setObsCpuPct] = useState(48);
  const [baseCpuPct, setBaseCpuPct] = useState(8);
  const [targetCpuPct, setTargetCpuPct] = useState(60);
  const [safetyFactor, setSafetyFactor] = useState(0.9);
  const [showCalculator, setShowCalculator] = useState(true);

  const obsRpsPerInst = Math.max(1, obsTotalRps / Math.max(1, obsInstances));
  const costPerRps = useMemo(
    () => cpuCostPerRps(obsCpuPct, baseCpuPct, obsRpsPerInst),
    [obsCpuPct, baseCpuPct, obsRpsPerInst]
  );
  const calcSafeRps = useMemo(
    () => safeRateLimitPerInstance(obsRpsPerInst, obsCpuPct, targetCpuPct, baseCpuPct, safetyFactor),
    [obsRpsPerInst, obsCpuPct, targetCpuPct, baseCpuPct, safetyFactor]
  );
  const expectedCpuAtSafeLimit = useMemo(
    () => estimatedInstanceCpuPct(calcSafeRps, baseCpuPct, costPerRps),
    [calcSafeRps, baseCpuPct, costPerRps]
  );

  // Live 3D Simulator controls
  const [totalRps, setTotalRps] = useState(1040);
  const [limitEnabled, setLimitEnabled] = useState(false);
  const [rInstLimit, setRInstLimit] = useState(351);
  const [hpaEnabled, setHpaEnabled] = useState(false);
  const [paused, setPaused] = useState(false);

  const reqInstancesForSimPeak = useMemo(
    () => requiredInstancesForPeak(totalRps, calcSafeRps),
    [totalRps, calcSafeRps]
  );

  const simRef = useRef<WarRoomSimState>({
    pods: createInitialPods(),
    simClock: 0,
    spawnAccum: 0,
    shedAccum: 0,
    rrCursor: 0,
    hpaCooldown: 0,
    goodputRps: 1040,
    shed429Rps: 0,
    outage5xxRps: 0,
    avgAliveCpu: 42,
    maxAliveCpu: 45,
  });

  const [hud, setHud] = useState<WarHudState>(() => ({
    aliveCount: INITIAL_PODS,
    warmingCount: 0,
    deadCount: 0,
    activeTotal: INITIAL_PODS,
    avgAliveCpu: 42,
    maxAliveCpu: 45,
    goodputRps: 1040,
    shed429Rps: 0,
    outage5xxRps: 0,
    pods: createInitialPods().map((p) => ({
      status: p.status,
      cpu: p.cpu,
      warmupPct: Math.round(p.warmupProgress * 100),
    })),
  }));

  // Decoupled 4 Hz HUD telemetry sync (zero setState inside useFrame!)
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = simRef.current;
      let aliveCount = 0;
      let warmingCount = 0;
      let deadCount = 0;
      const podsSnap: PodSnapshot[] = s.pods.map((p) => {
        if (p.status === 'alive') aliveCount += 1;
        else if (p.status === 'warming') warmingCount += 1;
        else if (p.status === 'dead') deadCount += 1;
        return {
          status: p.status,
          cpu: p.cpu,
          warmupPct: Math.round(p.warmupProgress * 100),
        };
      });
      setHud({
        aliveCount,
        warmingCount,
        deadCount,
        activeTotal: aliveCount + warmingCount + deadCount,
        avgAliveCpu: s.avgAliveCpu,
        maxAliveCpu: s.maxAliveCpu,
        goodputRps: s.goodputRps,
        shed429Rps: s.shed429Rps,
        outage5xxRps: s.outage5xxRps,
        pods: podsSnap,
      });
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const handleResetIncident = useCallback(() => {
    setTotalRps(1040);
    setLimitEnabled(false);
    setRInstLimit(calcSafeRps);
    setHpaEnabled(false);
    simRef.current = {
      pods: createInitialPods(),
      simClock: 0,
      spawnAccum: 0,
      shedAccum: 0,
      rrCursor: 0,
      hpaCooldown: 0,
      goodputRps: 1040,
      shed429Rps: 0,
      outage5xxRps: 0,
      avgAliveCpu: 42,
      maxAliveCpu: 45,
    };
  }, [calcSafeRps]);

  const handleTriggerSpike = useCallback(() => {
    setTotalRps(2600);
  }, []);

  const handleApplySafeLimit = useCallback(() => {
    setRInstLimit(calcSafeRps);
    setLimitEnabled(true);
  }, [calcSafeRps]);

  const handleAddTwoInstances = useCallback(() => {
    spawnWarmingPods(simRef.current.pods, 2);
  }, []);

  const isOutage = hud.aliveCount === 0;
  const shedPct = totalRps > 0 ? Math.round((hud.shed429Rps / totalRps) * 100) : 0;
  const latencyMult = isOutage ? 99 : queueLatencyMultiplier(hud.avgAliveCpu / 100);

  const telemetry: TelemetryMetric[] = [
    {
      label: 'CPU Promedio Flota',
      value: isOutage ? 'CAÍDA 0%' : `${Math.round(hud.avgAliveCpu)}%`,
      tone: isOutage || hud.avgAliveCpu > 85 ? 'red' : hud.avgAliveCpu > targetCpuPct ? 'amber' : 'emerald',
      hint: isOutage
        ? 'Todas las instancias muertas'
        : `Pico pod: ${Math.round(hud.maxAliveCpu)}% · Techo: ${targetCpuPct}%`,
    },
    {
      label: 'Instancias Vivas',
      value: `${hud.aliveCount} / ${hud.activeTotal}`,
      tone: isOutage || hud.deadCount > 0 ? 'red' : hud.warmingCount > 0 ? 'cyan' : 'emerald',
      hint: `${hud.warmingCount > 0 ? `${hud.warmingCount} en warmup · ` : ''}${hud.deadCount} muertas`,
    },
    {
      label: 'Goodput 200 vs 429',
      value: isOutage ? '0 r/s (503)' : `${hud.goodputRps} / ${hud.shed429Rps}`,
      tone: isOutage ? 'red' : hud.shed429Rps > 0 ? 'amber' : 'emerald',
      hint: isOutage ? `${hud.outage5xxRps} req/s fallando 5xx` : `${shedPct}% descartado como HTTP 429`,
    },
    {
      label: 'Latencia M/M/1',
      value: isOutage ? 'TIMEOUT' : `${latencyMult.toFixed(1)}×`,
      tone: isOutage || latencyMult >= 6 ? 'red' : latencyMult >= 3 ? 'amber' : 'cyan',
      hint: `Meta flota: ${reqInstancesForSimPeak} pods p/ ${totalRps} r/s`,
    },
  ];

  // Dynamic War Room situational banner
  const statusBanner = useMemo(() => {
    if (isOutage) {
      return {
        tone: 'border-rose-500/60 bg-rose-950/50 text-rose-200',
        icon: <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />,
        text: 'OUTAGE TOTAL (Death Spiral): Todas las instancias murieron en cascada al cruzar >90% CPU. Pulsa "Reiniciar Incidente" y aplica PRIMERO el Rate Limit seguro antes de agregar pods.',
      };
    }
    if (hud.deadCount > 0 || hud.maxAliveCpu > 86) {
      return {
        tone: 'border-rose-500/50 bg-rose-950/35 text-rose-200',
        icon: <Flame className="h-4 w-4 shrink-0 text-rose-400" />,
        text: `¡ESPIRAL DE MUERTE ACTIVA! CPU máx ${Math.round(hud.maxAliveCpu)}%. Cada pod que muere redistribuye su tráfico a las sobrevivientes. Acción #1 (<5s): pulsa "Aplicar Límite Seguro ${targetCpuPct}% CPU".`,
      };
    }
    if (limitEnabled && hud.shed429Rps > 40) {
      return {
        tone: 'border-cyan-500/45 bg-cyan-950/35 text-cyan-200',
        icon: <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" />,
        text: `HEMORRAGIA CONTENIDA (Paso 1 OK): Las ${hud.aliveCount} instancias corren sanas al ${Math.round(hud.avgAliveCpu)}% CPU (≤${targetCpuPct}%) rechazando ${hud.shed429Rps} req/s con 429. Paso 2: agrega instancias hasta ${reqInstancesForSimPeak} para absorber el 100% del pico.`,
      };
    }
    if (totalRps >= 2000 && hud.shed429Rps <= 40 && hud.avgAliveCpu <= targetCpuPct + 4) {
      return {
        tone: 'border-emerald-500/50 bg-emerald-950/35 text-emerald-200',
        icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />,
        text: `INCIDENTE MITIGADO: ${hud.aliveCount} instancias absorben el pico de ${totalRps.toLocaleString()} req/s al ${Math.round(hud.avgAliveCpu)}% CPU con 0% pérdida y latencia estable.`,
      };
    }
    return {
      tone: 'border-slate-700/80 bg-slate-950/60 text-slate-300',
      icon: <Activity className="h-4 w-4 shrink-0 text-emerald-400" />,
      text: `Operación estable (${hud.aliveCount} instancias al ${Math.round(hud.avgAliveCpu)}% CPU, bajo el anillo dorado del ${targetCpuPct}%). Pulsa "⚡ Disparar Pico 2.5× (Incidente!)" para experimentar el War Room.`,
    };
  }, [isOutage, hud, limitEnabled, targetCpuPct, reqInstancesForSimPeak, totalRps]);

  return (
    <div className="space-y-4">
      <LabCanvasShell
        title="War Room 3D: Límite de CPU (60%), Muerte en Cascada y Rate Limit por Instancia"
        subtitle="Comprueba por qué en un pico real debes limitar primero por instancia (techo 60% CPU) en segundos y escalar instancias después mientras absorbes el warmup."
        cameraPosition={[0.3, 7.2, 16.0]}
        cameraFov={42}
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        onReset={handleResetIncident}
        telemetry={telemetry}
        legend={[
          { color: '#10b981', label: `CPU ≤ ${targetCpuPct}% (Sana)` },
          { color: '#fbbf24', label: `Anillo Techo ${targetCpuPct}% (HPA)` },
          { color: '#f59e0b', label: `${targetCpuPct}–88% (Riesgo)` },
          { color: '#ef4444', label: '>88% / Muerta / 429' },
          { color: '#38bdf8', label: 'Warmup (Cold Start)' },
        ]}
        controls={
          <div className="space-y-4">
            {/* Primary War Room Incident Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTriggerSpike}
                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-400/60 bg-orange-500/20 px-2.5 py-1.5 text-xs font-semibold text-orange-200 transition hover:bg-orange-500/30"
              >
                <Flame className="h-3.5 w-3.5" />
                Disparar Pico 2.5× (Incidente!)
              </button>

              <button
                type="button"
                onClick={handleApplySafeLimit}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  limitEnabled && rInstLimit === calcSafeRps
                    ? 'border-emerald-400/70 bg-emerald-500/25 text-emerald-200'
                    : 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Aplicar Límite Seguro {targetCpuPct}% CPU ({calcSafeRps} r/s)
              </button>

              <button
                type="button"
                onClick={handleAddTwoInstances}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar Instancias (+2)
              </button>

              <button
                type="button"
                onClick={() => setHpaEnabled((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  hpaEnabled
                    ? 'border-violet-400/70 bg-violet-500/25 text-violet-200'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                HPA: {hpaEnabled ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={handleResetIncident}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar Incidente
              </button>
            </div>

            {/* Live Sliders */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs text-slate-300">
                <div className="mb-1 flex justify-between font-mono">
                  <span>Tráfico Total Entrante (λ_total)</span>
                  <span className={totalRps >= 2000 ? 'font-semibold text-orange-300' : 'text-sky-300'}>
                    {totalRps.toLocaleString()} req/s
                  </span>
                </div>
                <input
                  type="range"
                  min={400}
                  max={4000}
                  step={50}
                  value={totalRps}
                  onChange={(e) => setTotalRps(Number(e.target.value))}
                  className="w-full accent-orange-400"
                />
              </label>

              <div className="text-xs text-slate-300">
                <div className="mb-1 flex items-center justify-between font-mono">
                  <span className="flex items-center gap-2">
                    <span>Rate Limit / Instancia (R_inst)</span>
                    <button
                      type="button"
                      onClick={() => setLimitEnabled((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                        limitEnabled
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      }`}
                    >
                      {limitEnabled ? <ShieldCheck className="h-3 w-3" /> : <ShieldOff className="h-3 w-3" />}
                      {limitEnabled ? 'ACTIVO' : 'SIN LÍMITE'}
                    </button>
                  </span>
                  <span className={limitEnabled ? 'text-cyan-300' : 'text-rose-300'}>
                    {limitEnabled ? `${rInstLimit} req/s/inst` : '∞ (Sin tope)'}
                  </span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={750}
                  step={10}
                  value={rInstLimit}
                  disabled={!limitEnabled}
                  onChange={(e) => setRInstLimit(Number(e.target.value))}
                  className="w-full accent-cyan-400 disabled:opacity-40"
                />
              </div>
            </div>

            {/* Live War Room Diagnostic Status Strip */}
            <div className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs leading-relaxed ${statusBanner.tone}`}>
              {statusBanner.icon}
              <span>{statusBanner.text}</span>
            </div>
          </div>
        }
      >
        <WarRoomDynamicMeshes
          totalRps={totalRps}
          limitEnabled={limitEnabled}
          rInstLimit={rInstLimit}
          hpaEnabled={hpaEnabled}
          baseCpuPct={baseCpuPct}
          costPerRps={costPerRps}
          targetCpuPct={targetCpuPct}
          paused={paused}
          simRef={simRef}
        />
        <WarRoomHudOverlay3D
          totalRps={totalRps}
          limitEnabled={limitEnabled}
          rInstLimit={rInstLimit}
          targetCpuPct={targetCpuPct}
          hud={hud}
        />
      </LabCanvasShell>

      {/* Interactive War Room CPU -> Rate Limit Calculator */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-cyan-400" />
            <h4 className="text-sm font-semibold text-white">
              Calculadora de War Room: ¿Qué Rate Limit por Instancia soporta tu CPU antes del {targetCpuPct}%?
            </h4>
          </div>
          <button
            type="button"
            onClick={() => setShowCalculator((v) => !v)}
            className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
          >
            {showCalculator ? 'Ocultar calculadora' : 'Mostrar calculadora'}
          </button>
        </div>

        {showCalculator && (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Real telemetry inputs from Datadog/Grafana */}
            <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/65 p-3.5 lg:col-span-6">
              <p className="text-xs text-slate-400">
                Introduce tus métricas reales de Grafana/Datadog (medidas en zona estable {'<'}70% CPU). El simulador 3D se calibra automáticamente con estos datos:
              </p>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs">
                  <span className="text-slate-300">Tráfico total observado (req/s)</span>
                  <input
                    type="number"
                    min={50}
                    max={50000}
                    step={50}
                    value={obsTotalRps}
                    onChange={(e) => setObsTotalRps(Math.max(50, Number(e.target.value) || 50))}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="block text-xs">
                  <span className="text-slate-300">Instancias al medir (N)</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    step={1}
                    value={obsInstances}
                    onChange={(e) => setObsInstances(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="block text-xs">
                  <span className="text-slate-300">CPU observada U_obs (%)</span>
                  <input
                    type="number"
                    min={baseCpuPct + 2}
                    max={95}
                    step={1}
                    value={obsCpuPct}
                    onChange={(e) => setObsCpuPct(Math.max(baseCpuPct + 2, Math.min(95, Number(e.target.value) || 40)))}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="block text-xs">
                  <span className="text-slate-300">CPU base sin tráfico U_base (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={1}
                    value={baseCpuPct}
                    onChange={(e) => setBaseCpuPct(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="block text-xs">
                  <span className="text-slate-300">Techo CPU HPA U_target (%)</span>
                  <input
                    type="number"
                    min={30}
                    max={85}
                    step={5}
                    value={targetCpuPct}
                    onChange={(e) => setTargetCpuPct(Math.max(30, Math.min(85, Number(e.target.value) || 60)))}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-amber-300 focus:border-amber-400 focus:outline-none"
                  />
                </label>

                <label className="block text-xs">
                  <span className="text-slate-300">Factor Seguridad (S)</span>
                  <select
                    value={safetyFactor}
                    onChange={(e) => setSafetyFactor(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                  >
                    <option value={0.8}>0.80 (Conservador / tráfico heterogéneo)</option>
                    <option value={0.85}>0.85 (Estándar alto margen)</option>
                    <option value={0.9}>0.90 (Recomendado producción)</option>
                    <option value={1.0}>1.00 (Sin margen — teórico puro)</option>
                  </select>
                </label>
              </div>

              {obsCpuPct >= 75 && (
                <div className="rounded border border-amber-500/40 bg-amber-950/35 px-2.5 py-1.5 text-[11px] text-amber-200">
                  ⚠️ Advertencia: medir a {obsCpuPct}% CPU cae en la zona no-lineal (&gt;70% GC/contención). En producción mide en una ventana sana (35%–60% CPU) para evitar subestimar el costo real.
                </div>
              )}
            </div>

            {/* Right: Step-by-step War Room formula results */}
            <div className="flex flex-col justify-between space-y-3 rounded-lg border border-cyan-500/30 bg-slate-950/75 p-3.5 lg:col-span-6">
              <div className="space-y-2.5 font-mono text-xs">
                <div className="rounded border border-slate-800 bg-slate-900/70 p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Paso 1 · Carga por instancia y costo marginal de CPU
                  </div>
                  <div className="mt-1 text-slate-200">
                    λ_inst = {obsTotalRps} / {obsInstances} = <span className="font-semibold text-sky-300">{obsRpsPerInst.toFixed(0)} req/s</span>
                  </div>
                  <div className="mt-0.5 text-slate-300">
                    c_req = ({obsCpuPct}% − {baseCpuPct}%) / {obsRpsPerInst.toFixed(0)} ={' '}
                    <span className="font-semibold text-cyan-300">{costPerRps.toFixed(4)}% CPU / (req/s)</span>
                  </div>
                </div>

                <div className="rounded border border-emerald-500/35 bg-emerald-950/25 p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-emerald-300">
                    Paso 2 · Rate Limit Seguro por Instancia (Techo {targetCpuPct}% CPU)
                  </div>
                  <div className="mt-1 text-slate-200">
                    R_inst = ⌊({targetCpuPct} − {baseCpuPct}) / {costPerRps.toFixed(4)} × {safetyFactor.toFixed(2)}⌋ ={' '}
                    <span className="text-sm font-bold text-emerald-300">{calcSafeRps} req/s / inst</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    CPU esperada al tope: ~{expectedCpuAtSafeLimit.toFixed(1)}% (deja {(100 - expectedCpuAtSafeLimit).toFixed(0)}% headroom libre para HPA y GC).
                  </div>
                </div>

                <div className="rounded border border-amber-500/35 bg-amber-950/20 p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-amber-300">
                    Paso 3 · Instancias necesarias para el tráfico del simulador ({totalRps.toLocaleString()} req/s)
                  </div>
                  <div className="mt-1 text-slate-200">
                    N_req = ⌈{totalRps} / {calcSafeRps}⌉ ={' '}
                    <span className="text-sm font-bold text-amber-300">{reqInstancesForSimPeak} instancias</span>{' '}
                    <span className="text-[11px] text-slate-400">(+{Math.max(1, Math.ceil(reqInstancesForSimPeak * 0.15))} extra p/ N+1)</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleApplySafeLimit}
                className="w-full rounded-lg border border-cyan-400/60 bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/30"
              >
                Aplicar R_inst = {calcSafeRps} req/s/inst al Simulador 3D Ahora
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
