import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Play, ZapOff, Undo2 } from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';

type DeliveryPattern = 'dual-write' | 'outbox';
type FlowAction = 'idle' | 'normal' | 'crash' | 'saga-rollback';

interface EventParticle {
  active: boolean;
  t: number; // 0..1
  mode: 'forward' | 'crash-lost' | 'outbox-recover' | 'compensate';
  partitionIdx: number;
}

interface EventSceneProps {
  pattern: DeliveryPattern;
  actionSeq: number;
  actionType: FlowAction;
  paused: boolean;
  onStatusUpdate: (status: {
    dbOrders: number;
    brokerEvents: number;
    lostEvents: number;
    compensations: number;
    banner: string;
  }) => void;
}

const EventDrivenScene: React.FC<EventSceneProps> = ({
  pattern,
  actionSeq,
  actionType,
  paused,
  onStatusUpdate,
}) => {
  const particleRef = useRef<EventParticle>({
    active: false,
    t: 0,
    mode: 'forward',
    partitionIdx: 0,
  });
  const statsRef = useRef({
    dbOrders: 0,
    brokerEvents: 0,
    lostEvents: 0,
    compensations: 0,
    banner: 'Listo: prueba "Crash tras DB Commit" en Dual-Write vs Transactional Outbox.',
  });
  const orbRef = useRef<THREE.Mesh>(null);
  const crashFlashRef = useRef<THREE.Mesh>(null);
  const outboxTrayRef = useRef<THREE.Mesh>(null);
  const prevSeq = useRef(actionSeq);

  useEffect(() => {
    if (actionSeq === prevSeq.current || actionType === 'idle') return;
    prevSeq.current = actionSeq;

    const p = particleRef.current;
    const st = statsRef.current;
    p.active = true;
    p.t = 0;
    p.partitionIdx = actionSeq % 3;

    if (actionType === 'normal') {
      p.mode = 'forward';
      st.dbOrders += 1;
      st.brokerEvents += 1;
      st.banner =
        pattern === 'outbox'
          ? 'Tx ACID: Order + Outbox guardados juntos → CDC publicó en Kafka → Consumidores OK'
          : 'Happy Path (Dual-Write): funcionó esta vez porque no hubo crash entre DB y Kafka.';
    } else if (actionType === 'crash') {
      st.dbOrders += 1;
      if (pattern === 'dual-write') {
        p.mode = 'crash-lost';
        st.lostEvents += 1;
        st.banner = '¡FALLO DUAL-WRITE! Order guardada en Postgres, crash antes de Kafka → Inventario/Pagos JAMÁS se enteraron.';
      } else {
        p.mode = 'outbox-recover';
        st.brokerEvents += 1;
        st.banner = 'CRASH ABSORBIDO POR OUTBOX: El registro Outbox sobrevivió en Postgres; el CDC Relay lo entrega a Kafka al reconectar!';
      }
    } else if (actionType === 'saga-rollback') {
      p.mode = 'compensate';
      st.dbOrders += 1;
      st.brokerEvents += 1;
      st.compensations += 1;
      st.banner = 'SAGA COMPENSACIÓN: Pago rechazado → eventos compensatorios viajan en reversa (Liberar Stock → Cancelar Orden)!';
    }
    onStatusUpdate({ ...st });
  }, [actionSeq, actionType, pattern, onStatusUpdate]);

  useFrame((state, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    const p = particleRef.current;

    if (outboxTrayRef.current) {
      const mat = outboxTrayRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity =
        pattern === 'outbox'
          ? 0.55 + Math.sin(state.clock.elapsedTime * 3.5) * 0.2
          : 0.05;
    }

    if (crashFlashRef.current) {
      const showCrash =
        p.active &&
        (p.mode === 'crash-lost' || p.mode === 'outbox-recover') &&
        p.t > 0.26 &&
        p.t < 0.52;
      crashFlashRef.current.visible = showCrash;
      if (showCrash) {
        const sc = 1 + Math.sin(state.clock.elapsedTime * 25) * 0.18;
        crashFlashRef.current.scale.set(sc, sc, sc);
      }
    }

    if (!orbRef.current) return;
    if (!p.active) {
      orbRef.current.visible = false;
      return;
    }

    if (dt > 0) {
      p.t += dt * (p.mode === 'compensate' ? 0.32 : 0.42);
      if (p.t >= 1) {
        p.active = false;
        orbRef.current.visible = false;
        return;
      }
    }

    orbRef.current.visible = true;
    const mat = orbRef.current.material as THREE.MeshStandardMaterial;
    const partZ = (p.partitionIdx - 1) * 1.15;

    if (p.mode === 'crash-lost') {
      if (p.t < 0.42) {
        const u = p.t / 0.42;
        orbRef.current.position.set(-5.2 + u * 3.1, 0.25, 0);
        mat.color.set('#38bdf8');
        mat.emissive.set('#0284c7');
      } else {
        // Evaporates red and falls into abyss!
        const u = (p.t - 0.42) / 0.58;
        orbRef.current.position.set(-2.1, 0.25 - u * 2.4, u * 1.4);
        mat.color.set('#ef4444');
        mat.emissive.set('#dc2626');
      }
    } else if (p.mode === 'outbox-recover') {
      if (p.t < 0.38) {
        // Dips into Outbox tray below Postgres safely during crash!
        const u = p.t / 0.38;
        orbRef.current.position.set(-5.2 + u * 1.6, -0.75, 0.8);
        mat.color.set('#a855f7');
        mat.emissive.set('#7e22ce');
      } else {
        // CDC Relay delivers smoothly to Kafka Partition -> Consumers!
        const u = (p.t - 0.38) / 0.62;
        orbRef.current.position.set(-3.6 + u * 8.8, -0.3 + u * 0.65, partZ * Math.min(1, u * 2));
        mat.color.set('#10b981');
        mat.emissive.set('#059669');
      }
    } else if (p.mode === 'compensate') {
      if (p.t < 0.5) {
        // Forward to Payment
        const u = p.t / 0.5;
        orbRef.current.position.set(-5.2 + u * 10.4, 0.3, partZ * Math.sin(u * Math.PI));
        mat.color.set('#06b6d4');
        mat.emissive.set('#0891b2');
      } else {
        // Reverse compensating event back to Inventory & Orders!
        const u = (p.t - 0.5) / 0.5;
        orbRef.current.position.set(5.2 - u * 10.4, 1.15 + Math.sin(u * Math.PI) * 0.5, 0.3);
        mat.color.set('#f59e0b');
        mat.emissive.set('#dc2626');
      }
    } else {
      // Standard forward flow
      orbRef.current.position.set(-5.2 + p.t * 10.4, 0.3 + Math.sin(p.t * Math.PI) * 0.3, partZ * Math.sin(p.t * Math.PI));
      mat.color.set('#10b981');
      mat.emissive.set('#059669');
    }
  });

  const mainPipe = useMemo<[number, number, number][]>(() => [[-4.8, 0.25, 0], [4.8, 0.25, 0]], []);

  return (
    <group>
      <Line points={mainPipe} color="#1e3a5f" lineWidth={1.5} dashed dashSize={0.22} gapSize={0.16} />

      {/* LEFT: Order Service + PostgreSQL + Outbox Table */}
      <group position={[-5.3, -0.1, 0]}>
        <RoundedBox args={[1.6, 1.5, 1.6]} position={[0, 0.55, 0]} radius={0.1}>
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
        </RoundedBox>
        {/* Outbox Table Tray */}
        <mesh ref={outboxTrayRef} position={[0, -0.65, 0]}>
          <boxGeometry args={[1.75, 0.55, 1.75]} />
          <meshStandardMaterial
            color={pattern === 'outbox' ? '#8b5cf6' : '#475569'}
            emissive={pattern === 'outbox' ? '#6d28d9' : '#0f172a'}
            emissiveIntensity={pattern === 'outbox' ? 0.65 : 0.1}
            transparent
            opacity={pattern === 'outbox' ? 0.95 : 0.3}
          />
        </mesh>
        <Label3D position={[0, 1.85, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-sky-500/50 bg-slate-950/90 px-2 py-0.5 text-center font-mono text-[10px] text-sky-200">
            Order Service + DB
            <div className="text-[9px] text-violet-300">
              {pattern === 'outbox' ? '+ Tabla Outbox (ACID)' : '(Sin Outbox · Dual-Write)'}
            </div>
          </div>
        </Label3D>
      </group>

      {/* Crash Indicator between Service and Kafka */}
      <mesh ref={crashFlashRef} position={[-2.4, 0.4, 0]} visible={false}>
        <octahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.4} />
      </mesh>

      {/* CENTER: Kafka Broker with 3 Partitions */}
      <group position={[0, -0.1, 0]}>
        {[-1.15, 0, 1.15].map((zOff, idx) => (
          <group key={idx} position={[0, 0.2, zOff]}>
            <RoundedBox args={[3.2, 0.65, 0.72]} radius={0.07}>
              <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
            </RoundedBox>
            {[-1.1, -0.36, 0.36, 1.1].map((xSlot, sIdx) => (
              <mesh key={sIdx} position={[xSlot, 0.37, 0]}>
                <boxGeometry args={[0.52, 0.12, 0.52]} />
                <meshStandardMaterial
                  color={sIdx < 3 ? '#06b6d4' : '#475569'}
                  emissive={sIdx < 3 ? '#0891b2' : '#0f172a'}
                  emissiveIntensity={sIdx < 3 ? 0.55 : 0.1}
                />
              </mesh>
            ))}
          </group>
        ))}
        <Label3D position={[0, 2.45, 0]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-cyan-500/50 bg-slate-950/90 px-2.5 py-0.5 font-mono text-[10px] text-cyan-200">
            Kafka Topic: orders (3 Particiones)
          </div>
        </Label3D>
      </group>

      {/* RIGHT: Consumer Group (Wallet, Inventory, Shipping) */}
      <group position={[5.3, -0.1, 0]}>
        {[
          { z: -1.35, name: 'Wallet (Inbox)', color: '#10b981' },
          { z: 0, name: 'Inventory', color: '#06b6d4' },
          { z: 1.35, name: 'Shipping', color: '#8b5cf6' },
        ].map((svc) => (
          <group key={svc.name} position={[0, 0.15, svc.z]}>
            <RoundedBox args={[1.5, 0.85, 0.95]} radius={0.09}>
              <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
            </RoundedBox>
            <mesh position={[-0.78, 0, 0]}>
              <boxGeometry args={[0.1, 0.55, 0.65]} />
              <meshStandardMaterial color={svc.color} emissive={svc.color} emissiveIntensity={0.7} />
            </mesh>
            <Label3D position={[0, 0.78, 0]} distanceFactor={15}>
              <div className="whitespace-nowrap rounded border border-slate-700 bg-slate-950/90 px-1.5 py-0.5 font-mono text-[9px] text-slate-200">
                {svc.name}
              </div>
            </Label3D>
          </group>
        ))}
      </group>

      {/* Animated Event Orb */}
      <mesh ref={orbRef} visible={false}>
        <sphereGeometry args={[0.26, 16, 16]} />
        <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={1.1} />
      </mesh>
    </group>
  );
};

export const EventDriven3DLab: React.FC = () => {
  const [pattern, setPattern] = useState<DeliveryPattern>('dual-write');
  const [actionSeq, setActionSeq] = useState(0);
  const [actionType, setActionType] = useState<FlowAction>('idle');
  const [paused, setPaused] = useState(false);

  const [hud, setHud] = useState({
    dbOrders: 0,
    brokerEvents: 0,
    lostEvents: 0,
    compensations: 0,
    banner: 'Listo: prueba "Crash tras DB Commit" en Dual-Write vs Transactional Outbox.',
  });

  const trigger = (type: FlowAction) => {
    setActionType(type);
    setActionSeq((s) => s + 1);
  };

  const telemetry: TelemetryMetric[] = [
    {
      label: 'Órdenes en Postgres',
      value: `${hud.dbOrders}`,
      tone: 'cyan',
      hint: 'Transacciones locales',
    },
    {
      label: 'Eventos en Kafka',
      value: `${hud.brokerEvents}`,
      tone: hud.brokerEvents === hud.dbOrders ? 'emerald' : 'red',
      hint: hud.brokerEvents === hud.dbOrders ? '100% consistentes' : '¡Desincronizado con DB!',
    },
    {
      label: 'Eventos Perdidos (Dual-Write)',
      value: `${hud.lostEvents}`,
      tone: hud.lostEvents > 0 ? 'red' : 'emerald',
      hint: pattern === 'outbox' ? 'Protegido por Outbox' : 'Vulnerable a crash',
    },
    {
      label: 'Compensaciones Saga',
      value: `${hud.compensations}`,
      tone: hud.compensations > 0 ? 'amber' : 'violet',
      hint: 'Rollbacks semánticos',
    },
  ];

  return (
    <LabCanvasShell
      title="Laboratorio 3D: Transactional Outbox vs Dual-Write & Sagas"
      subtitle="Inyecta un crash exactamente entre DB Commit y Kafka para contrastar Dual-Write contra Transactional Outbox + CDC."
      cameraPosition={[0, 6.4, 11.8]}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onReset={() => {
        setActionType('idle');
        setHud({
          dbOrders: 0,
          brokerEvents: 0,
          lostEvents: 0,
          compensations: 0,
          banner: 'Simulación reiniciada.',
        });
      }}
      telemetry={telemetry}
      legend={[
        { color: '#10b981', label: 'Evento entregado' },
        { color: '#8b5cf6', label: 'Tabla Outbox + CDC' },
        { color: '#ef4444', label: 'Evento perdido (Dual-Write)' },
        { color: '#f59e0b', label: 'Compensación Saga (Reversa)' },
      ]}
      controls={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPattern('dual-write')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  pattern === 'dual-write'
                    ? 'border border-rose-400/60 bg-rose-500/20 text-rose-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                Modo: Dual-Write (Inseguro)
              </button>
              <button
                type="button"
                onClick={() => setPattern('outbox')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  pattern === 'outbox'
                    ? 'border border-violet-400/60 bg-violet-500/20 text-violet-200'
                    : 'border border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                Modo: Transactional Outbox + CDC (Seguro)
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => trigger('normal')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-200"
              >
                <Play className="h-3.5 w-3.5" />
                Crear Orden
              </button>
              <button
                type="button"
                onClick={() => trigger('crash')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200"
              >
                <ZapOff className="h-3.5 w-3.5" />
                Crash tras DB Commit!
              </button>
              <button
                type="button"
                onClick={() => trigger('saga-rollback')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-200"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Fallo en Pago → Compensación Saga
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 font-mono text-xs text-cyan-200">
            {hud.banner}
          </div>
        </div>
      }
    >
      <EventDrivenScene
        pattern={pattern}
        actionSeq={actionSeq}
        actionType={actionType}
        paused={paused}
        onStatusUpdate={setHud}
      />
    </LabCanvasShell>
  );
};
