import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Flame, ShieldCheck, AlertOctagon } from 'lucide-react';
import { LabCanvasShell, TelemetryMetric } from './LabCanvasShell';
import { Label3D } from './Label3D';

type ArchStyle = 'hexagonal-ddd' | 'big-ball-of-mud';

interface DddSceneProps {
  style: ArchStyle;
  shockSeq: number;
  paused: boolean;
}

const CONTEXTS: {
  id: string;
  name: string;
  modelTerm: string;
  pos: [number, number, number];
}[] = [
  { id: 'orders', name: 'BC: Pedidos', modelTerm: 'Order Aggregate', pos: [-3.4, -0.3, -1.6] },
  { id: 'billing', name: 'BC: Facturación', modelTerm: 'TaxableInvoice', pos: [0.4, -0.3, 2.2] },
  { id: 'logistics', name: 'BC: Logística', modelTerm: 'ShippableParcel', pos: [3.7, -0.3, -1.5] },
];

const DddHexagonalScene: React.FC<DddSceneProps> = ({ style, shockSeq, paused }) => {
  const waveRef = useRef<THREE.Mesh>(null);
  const coreRefs = useRef<(THREE.Mesh | null)[]>([]);
  const aclShieldRef = useRef<THREE.Mesh>(null);
  const shockProgressRef = useRef(0);
  const prevShock = useRef(shockSeq);

  useEffect(() => {
    if (shockSeq !== prevShock.current) {
      prevShock.current = shockSeq;
      shockProgressRef.current = 0.01;
    }
  }, [shockSeq]);

  useFrame((state, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    if (dt > 0 && shockProgressRef.current > 0) {
      shockProgressRef.current += dt * 0.55;
      if (shockProgressRef.current >= 1) {
        shockProgressRef.current = 0;
      }
    }

    const p = shockProgressRef.current;

    // Expanding shockwave from Legacy ERP at [-5.8, 0.2, 2.5]
    if (waveRef.current) {
      if (p > 0) {
        waveRef.current.visible = true;
        // In Hexagonal + ACL, shockwave is blocked at radius 2.2 by ACL shield!
        const maxRadius = style === 'hexagonal-ddd' ? 2.15 : 10.5;
        const r = 0.4 + p * maxRadius;
        waveRef.current.scale.set(r, r, r);
        const mat = waveRef.current.material as THREE.MeshStandardMaterial;
        mat.opacity = Math.max(0.05, (1 - p) * 0.55);
      } else {
        waveRef.current.visible = false;
      }
    }

    // ACL shield flashes violet absorbing shock
    if (aclShieldRef.current) {
      const mat = aclShieldRef.current.material as THREE.MeshStandardMaterial;
      const absorbing = style === 'hexagonal-ddd' && p > 0.25 && p < 0.85;
      mat.emissiveIntensity = absorbing ? 1.4 : 0.65;
    }

    // Core Domains stay emerald in Hexagonal, turn red in Big Ball of Mud!
    for (let i = 0; i < CONTEXTS.length; i++) {
      const mesh = coreRefs.current[i];
      if (!mesh) continue;
      if (dt > 0) mesh.rotation.y += dt * 0.4;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const infected = style === 'big-ball-of-mud' && p > 0.2;
      if (infected) {
        mat.color.set('#ef4444');
        mat.emissive.set('#dc2626');
        mat.emissiveIntensity = 1.0 + Math.sin(state.clock.elapsedTime * 20) * 0.3;
      } else if (style === 'big-ball-of-mud') {
        mat.color.set('#f59e0b');
        mat.emissive.set('#b45309');
        mat.emissiveIntensity = 0.5;
      } else {
        mat.color.set('#10b981');
        mat.emissive.set('#059669');
        mat.emissiveIntensity = 0.65;
      }
    }
  });

  // Cross-context connections
  const cleanEventLines = useMemo<[number, number, number][][]>(
    () => [
      [
        [-3.4, 0.2, -1.6],
        [0.4, 0.2, 2.2],
      ],
      [
        [-3.4, 0.2, -1.6],
        [3.7, 0.2, -1.5],
      ],
    ],
    []
  );

  // Spaghetti lines in Big Ball of Mud
  const spaghettiLines = useMemo<[number, number, number][][]>(
    () => [
      [
        [-5.6, 0.1, 2.3],
        [-3.4, 0.3, -1.6],
      ],
      [
        [-5.6, 0.1, 2.3],
        [0.4, 0.3, 2.2],
      ],
      [
        [-5.6, 0.1, 2.3],
        [3.7, 0.3, -1.5],
      ],
      [
        [-3.4, 0.3, -1.6],
        [0.4, 0.3, 2.2],
      ],
      [
        [0.4, 0.3, 2.2],
        [3.7, 0.3, -1.5],
      ],
      [
        [-3.4, 0.3, -1.6],
        [3.7, 0.3, -1.5],
      ],
    ],
    []
  );

  return (
    <group>
      {/* External Legacy ERP / ORM Breaking Change Source */}
      <group position={[-5.6, -0.2, 2.3]}>
        <RoundedBox args={[1.5, 2.0, 1.5]} radius={0.1}>
          <meshStandardMaterial color="#7f1d1d" emissive="#991b1b" emissiveIntensity={0.65} metalness={0.22} roughness={0.4} />
        </RoundedBox>
        <Label3D position={[0, -1.65, 0.4]} distanceFactor={14}>
          <div className="whitespace-nowrap rounded border border-rose-500/60 bg-rose-950/95 px-2 py-0.5 font-mono text-[10px] text-rose-200">
            ERP Legacy / ORM
          </div>
        </Label3D>
        {/* Shockwave Sphere */}
        <mesh ref={waveRef} visible={false}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.9} transparent opacity={0.35} wireframe />
        </mesh>
      </group>

      {/* Anti-Corruption Layer (ACL) Shield — only in Hexagonal + DDD */}
      {style === 'hexagonal-ddd' && (
        <group position={[-3.3, 0.1, 2.2]} rotation={[0, Math.PI / 6, 0]}>
          <mesh ref={aclShieldRef}>
            <boxGeometry args={[0.25, 2.3, 2.6]} />
            <meshStandardMaterial color="#8b5cf6" emissive="#7c3aed" emissiveIntensity={0.75} transparent opacity={0.68} />
          </mesh>
          <Label3D position={[0, 2.35, 0]} distanceFactor={14}>
            <div className="whitespace-nowrap rounded border border-violet-400/60 bg-slate-950/95 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-200">
              ACL (Anti-Corruption Layer)
            </div>
          </Label3D>
        </group>
      )}

      {/* Connections */}
      {style === 'hexagonal-ddd'
        ? cleanEventLines.map((pts, i) => (
            <Line key={`ev-${i}`} points={pts} color="#06b6d4" lineWidth={1.8} dashed dashSize={0.28} gapSize={0.18} />
          ))
        : spaghettiLines.map((pts, i) => (
            <Line key={`sp-${i}`} points={pts} color="#ef4444" lineWidth={2.2} />
          ))}

      {/* 3 Bounded Context Islands (Concentric Hexagons in DDD mode!) */}
      {CONTEXTS.map((ctx, idx) => (
        <group key={ctx.id} position={ctx.pos}>
          {/* Outer Adapter Ring */}
          {style === 'hexagonal-ddd' && (
            <mesh position={[0, -0.3, 0]}>
              <cylinderGeometry args={[2.0, 2.05, 0.35, 6]} />
              <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.4} />
            </mesh>
          )}
          {/* Middle Ports Ring */}
          {style === 'hexagonal-ddd' && (
            <mesh position={[0, 0.0, 0]}>
              <cylinderGeometry args={[1.4, 1.45, 0.45, 6]} />
              <meshStandardMaterial color="#0e7490" emissive="#0891b2" emissiveIntensity={0.4} transparent opacity={0.78} />
            </mesh>
          )}
          {/* Inner Pure Core Domain */}
          <mesh
            ref={(el) => {
              coreRefs.current[idx] = el;
            }}
            position={[0, 0.65, 0]}
          >
            <cylinderGeometry args={[0.78, 0.78, 1.05, 6]} />
            <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.65} />
          </mesh>

          <Label3D position={[0, 1.7, 0]} distanceFactor={14}>
            <div className="whitespace-nowrap rounded border border-teal-500/50 bg-slate-950/95 px-2 py-0.5 text-center font-mono text-[10px]">
              <div className="font-semibold text-teal-200">{ctx.name}</div>
              <div className="text-[9px] text-slate-400">
                {style === 'hexagonal-ddd' ? `Núcleo: ${ctx.modelTerm}` : 'Tabla / ORM acoplado'}
              </div>
            </div>
          </Label3D>
        </group>
      ))}
    </group>
  );
};

export const DddHexagonal3DLab: React.FC = () => {
  const [style, setStyle] = useState<ArchStyle>('hexagonal-ddd');
  const [shockSeq, setShockSeq] = useState(0);
  const [paused, setPaused] = useState(false);

  const isClean = style === 'hexagonal-ddd';

  const telemetry: TelemetryMetric[] = [
    {
      label: 'Dominios Afectados por Cambio Legacy',
      value: isClean ? '0 / 3 (Solo ACL)' : '3 / 3 (Cascada!)',
      tone: isClean ? 'emerald' : 'red',
      hint: isClean ? 'Impacto confinado al Adaptador' : 'Regresión en Pedidos, Facturación y Logística',
    },
    {
      label: 'Dependencias del Core Domain',
      value: isClean ? '0 Frameworks' : 'ORM + HTTP + Legacy',
      tone: isClean ? 'cyan' : 'red',
      hint: isClean ? 'Regla de dependencia respetada' : 'Acoplamiento bidireccional',
    },
    {
      label: 'Tiempo Suite Tests de Dominio',
      value: isClean ? '~35 ms (RAM pura)' : '~45 seg (Docker + DB)',
      tone: isClean ? 'emerald' : 'amber',
      hint: isClean ? 'Sin levantar SQL ni HTTP' : 'Tests frágiles acoplados',
    },
    {
      label: 'Fronteras de Contexto',
      value: isClean ? '3 Bounded Contexts' : '1 Big Ball of Mud',
      tone: isClean ? 'violet' : 'red',
      hint: isClean ? 'Eventos + Published Language' : 'JOINs cruzados directos',
    },
  ];

  return (
    <LabCanvasShell
      title="Laboratorio 3D: Bounded Contexts, Arquitectura Hexagonal & Anti-Corruption Layer"
      subtitle="Dispara un cambio rompedor en el ERP Legacy/ORM para visualizar el aislamiento de Hexagonal + ACL frente a Big Ball of Mud."
      cameraPosition={[0, 7.2, 11.4]}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onReset={() => setShockSeq(0)}
      telemetry={telemetry}
      legend={[
        { color: '#10b981', label: 'Core Domain puro (Aggregate)' },
        { color: '#06b6d4', label: 'Ports / Domain Events' },
        { color: '#8b5cf6', label: 'Anti-Corruption Layer (ACL)' },
        { color: '#ef4444', label: 'Onda de choque / Acoplamiento' },
      ]}
      controls={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setStyle('hexagonal-ddd')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                isClean
                  ? 'border border-teal-400/60 bg-teal-500/20 text-teal-200'
                  : 'border border-slate-700 bg-slate-800/70 text-slate-300'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Hexagonal + Bounded Contexts + ACL
            </button>
            <button
              type="button"
              onClick={() => setStyle('big-ball-of-mud')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                !isClean
                  ? 'border border-rose-500/60 bg-rose-500/20 text-rose-200'
                  : 'border border-slate-700 bg-slate-800/70 text-slate-300'
              }`}
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              Big Ball of Mud (Acoplamiento Total)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShockSeq((s) => s + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/20 px-4 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
          >
            <Flame className="h-3.5 w-3.5" />
            Simular Cambio Rompedor en Legacy / ORM
          </button>
        </div>
      }
    >
      <DddHexagonalScene style={style} shockSeq={shockSeq} paused={paused} />
    </LabCanvasShell>
  );
};
