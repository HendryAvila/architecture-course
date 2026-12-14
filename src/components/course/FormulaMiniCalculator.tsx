import React, { useState } from 'react';
import {
  binomialCoefficient,
  cellBlastRadiusRatio,
  cpuCostPerRps,
  effectiveCacheLatencyMs,
  isStrongQuorum,
  littlesLawConcurrency,
  queueLatencyMultiplier,
  raftMajority,
  requiredInstancesForPeak,
  safeRateLimitPerInstance,
  slidingWindowCounterEstimate,
  tailLatencyAmplificationProb,
  universalScalabilityLaw,
  uslPeakNodes,
} from '../../lib/formulas';

export const CALCULATOR_SUPPORTED_IDS = new Set([
  'sliding-window-counter',
  'utilization-rho',
  'cpu-based-rate-limit',
  'mm1-cpu-knee',
  'gunther-usl-formula',
  'littles-law',
  'shuffle-sharding-comb',
  'effective-cache-latency',
  'xfetch-formula',
  'quorum-inequality',
  'btree-depth',
  'raft-quorum-formula',
  'full-jitter-formula',
  'kafka-parallelism-bound',
  'compound-availability',
  'error-budget-sre',
  'tail-amplification',
  'cell-blast-radius',
]);

interface NumFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}

const NumField: React.FC<NumFieldProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}) => (
  <label className="block text-[11px] text-slate-300">
    <div className="mb-1 flex items-center justify-between gap-2 font-mono">
      <span className="truncate">{label}</span>
      <span className="shrink-0 font-semibold text-cyan-300">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-cyan-400"
    />
  </label>
);

const ResultPill: React.FC<{
  label: string;
  value: string;
  hint?: string;
  tone?: 'cyan' | 'emerald' | 'amber' | 'rose';
}> = ({ label, value, hint, tone = 'cyan' }) => {
  const toneCls =
    tone === 'emerald'
      ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-300'
      : tone === 'amber'
        ? 'border-amber-500/35 bg-amber-950/25 text-amber-300'
        : tone === 'rose'
          ? 'border-rose-500/40 bg-rose-950/30 text-rose-300'
          : 'border-cyan-500/35 bg-cyan-950/25 text-cyan-300';

  return (
    <div className={`rounded-lg border px-3 py-2 ${toneCls}`}>
      <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-0.5 font-mono text-sm font-bold">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-slate-300">{hint}</div>}
    </div>
  );
};

interface FormulaMiniCalculatorProps {
  formulaId: string;
}

export const FormulaMiniCalculator: React.FC<FormulaMiniCalculatorProps> = ({ formulaId }) => {
  // Per-formula state hooks (each calculator instance only mounts for one formulaId)
  const [a, setA] = useState<number>(() => {
    switch (formulaId) {
      case 'sliding-window-counter': return 84;
      case 'utilization-rho': return 75;
      case 'cpu-based-rate-limit': return 300;
      case 'mm1-cpu-knee': return 60;
      case 'gunther-usl-formula': return 9;
      case 'littles-law': return 2000;
      case 'shuffle-sharding-comb': return 16;
      case 'effective-cache-latency': return 99;
      case 'xfetch-formula': return 1.0;
      case 'quorum-inequality': return 3;
      case 'btree-depth': return 500;
      case 'raft-quorum-formula': return 5;
      case 'full-jitter-formula': return 100;
      case 'kafka-parallelism-bound': return 4;
      case 'compound-availability': return 99.9;
      case 'error-budget-sre': return 99.95;
      case 'tail-amplification': return 100;
      case 'cell-blast-radius': return 8;
      default: return 10;
    }
  });

  const [b, setB] = useState<number>(() => {
    switch (formulaId) {
      case 'sliding-window-counter': return 35;
      case 'utilization-rho': return 50;
      case 'cpu-based-rate-limit': return 48;
      case 'mm1-cpu-knee': return 20;
      case 'gunther-usl-formula': return 5;
      case 'littles-law': return 50;
      case 'shuffle-sharding-comb': return 2;
      case 'effective-cache-latency': return 50;
      case 'xfetch-formula': return 3.0;
      case 'quorum-inequality': return 2;
      case 'btree-depth': return 500;
      case 'full-jitter-formula': return 5000;
      case 'kafka-parallelism-bound': return 12;
      case 'compound-availability': return 10;
      case 'error-budget-sre': return 10;
      case 'tail-amplification': return 1.0;
      case 'cell-blast-radius': return 80000;
      default: return 10;
    }
  });

  const [c, setC] = useState<number>(() => {
    switch (formulaId) {
      case 'sliding-window-counter': return 15;
      case 'utilization-rho': return 100;
      case 'cpu-based-rate-limit': return 60;
      case 'gunther-usl-formula': return 1.0;
      case 'effective-cache-latency': return 20000;
      case 'xfetch-formula': return 1.0;
      case 'quorum-inequality': return 2;
      case 'full-jitter-formula': return 3;
      default: return 1;
    }
  });

  const [d, setD] = useState<number>(() => {
    switch (formulaId) {
      case 'cpu-based-rate-limit': return 3200;
      default: return 8;
    }
  });

  switch (formulaId) {
    case 'sliding-window-counter': {
      const elapsedFrac = c / 60;
      const weightPct = Math.round((1 - elapsedFrac) * 100);
      const est = slidingWindowCounterEstimate(a, b, elapsedFrac);
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumField label="Minuto anterior (C_prev)" value={a} min={0} max={200} onChange={setA} unit=" req" />
            <NumField label="Minuto actual (C_curr)" value={b} min={0} max={200} onChange={setB} unit=" req" />
            <NumField label="Segundos transcurridos" value={c} min={0} max={59} onChange={setC} unit=" s / 60s" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Peso del minuto pasado"
              value={`${weightPct}% (${Math.round(a * (1 - elapsedFrac))} req)`}
              hint={`A los ${c}s todavía cuentan ${60 - c}s del minuto anterior`}
            />
            <ResultPill
              label="Tráfico estimado C_est"
              value={`${est.toFixed(1)} req / min`}
              tone={est >= 100 ? 'rose' : est >= 80 ? 'amber' : 'emerald'}
              hint={est >= 100 ? 'Supera límite de 100 → devolvería HTTP 429' : `Aún caben ${Math.max(0, Math.floor(100 - est))} req bajo un límite de 100`}
            />
          </div>
        </div>
      );
    }

    case 'utilization-rho': {
      const rho = a / Math.max(1, b);
      const netDrain = a - b;
      const drainSec = netDrain > 0 ? c / netDrain : null;
      const rejectPct = netDrain > 0 ? Math.round((netDrain / a) * 100) : 0;
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumField label="Tráfico entrante (λ)" value={a} min={10} max={200} step={5} onChange={setA} unit=" r/s" />
            <NumField label="Tasa relleno (r)" value={b} min={10} max={150} step={5} onChange={setB} unit=" r/s" />
            <NumField label="Reserva burst (B)" value={c} min={10} max={300} step={10} onChange={setC} unit=" tok" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Utilización ρ = λ / r"
              value={rho.toFixed(2)}
              tone={rho >= 1 ? 'rose' : rho >= 0.8 ? 'amber' : 'emerald'}
              hint={rho < 1 ? 'Estable: la cubeta se mantiene llena' : `Inestable: déficit neto de ${netDrain} req/s`}
            />
            <ResultPill
              label="Tiempo hasta vaciar B"
              value={drainSec === null ? 'Nunca se vacía' : `${drainSec.toFixed(1)} segundos`}
              tone={drainSec === null ? 'emerald' : 'amber'}
              hint={drainSec === null ? '0% HTTP 429 en régimen continuo' : `Luego rechaza ${rejectPct}% (${netDrain} req/s) con 429`}
            />
          </div>
        </div>
      );
    }

    case 'cpu-based-rate-limit': {
      const baseCpu = 8;
      const cReq = cpuCostPerRps(b, baseCpu, a);
      const safeRps = safeRateLimitPerInstance(a, b, c, baseCpu, 0.9);
      const nReq = requiredInstancesForPeak(d, safeRps);
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField label="Tráfico observado / pod (λ_inst)" value={a} min={50} max={1000} step={25} onChange={setA} unit=" r/s" />
            <NumField label="CPU observada U_obs (base 8%)" value={b} min={15} max={85} onChange={setB} unit="%" />
            <NumField label="Techo CPU deseado (U_target)" value={c} min={40} max={80} step={5} onChange={setC} unit="%" />
            <NumField label="Pico de tráfico esperado (λ_pico)" value={d} min={500} max={10000} step={100} onChange={setD} unit=" r/s" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <ResultPill label="Costo c_req" value={`${cReq.toFixed(4)}% / r/s`} hint="CPU útil por req/s" />
            <ResultPill
              label={`Rate Limit seguro (${c}% CPU)`}
              value={`${safeRps} req/s / pod`}
              tone="emerald"
              hint="Incluye margen S = 0.90"
            />
            <ResultPill
              label="Instancias para el pico"
              value={`${nReq} pods`}
              tone="amber"
              hint={`+${Math.max(1, Math.ceil(nReq * 0.15))} extra para N+1`}
            />
          </div>
        </div>
      );
    }

    case 'mm1-cpu-knee': {
      const mult = queueLatencyMultiplier(a / 100);
      const latMs = b * mult;
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField label="Uso de CPU (ρ)" value={a} min={10} max={96} onChange={setA} unit="%" />
            <NumField label="Tiempo base sin cola" value={b} min={5} max={100} step={5} onChange={setB} unit=" ms" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Multiplicador de cola 1/(1−ρ)"
              value={`${mult.toFixed(1)}×`}
              tone={a >= 85 ? 'rose' : a > 65 ? 'amber' : 'emerald'}
              hint={`Espacio libre: ${100 - a}% CPU`}
            />
            <ResultPill
              label="Latencia estimada"
              value={`~${Math.round(latMs)} ms`}
              tone={a >= 85 ? 'rose' : a > 65 ? 'amber' : 'emerald'}
              hint={a <= 60 ? 'Zona sana con headroom HPA' : a <= 80 ? 'Entrando al codo exponencial' : '¡Colapso de latencia / timeouts!'}
            />
          </div>
        </div>
      );
    }

    case 'gunther-usl-formula': {
      const sigma = b / 100;
      const kappa = c / 100;
      const cap = universalScalabilityLaw(a, sigma, kappa);
      const peakN = uslPeakNodes(sigma, kappa);
      const isRetro = peakN !== null && a > peakN;
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumField label="Nodos / instancias (N)" value={a} min={1} max={32} onChange={setA} />
            <NumField label="Contención σ (locks/DB)" value={b} min={0} max={25} onChange={setB} unit="%" />
            <NumField label="Coherencia κ (sync)" value={c} min={0} max={5} step={0.25} onChange={setC} unit="%" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Capacidad efectiva C(N)"
              value={`${cap.toFixed(2)}× (ideal ${a}×)`}
              tone={isRetro ? 'rose' : 'emerald'}
              hint={`Eficiencia por nodo: ${Math.round((cap / a) * 100)}%`}
            />
            <ResultPill
              label="Techo óptimo N*"
              value={peakN === null ? 'Sin techo retrógrado' : `${peakN} nodos`}
              tone={isRetro ? 'rose' : 'amber'}
              hint={isRetro ? `¡Zona retrógrada! N=${a} rinde MENOS que N*=${peakN}` : 'Dentro de la zona útil de escalado'}
            />
          </div>
        </div>
      );
    }

    case 'littles-law': {
      const conc = littlesLawConcurrency(a, b / 1000);
      const conc5x = littlesLawConcurrency(a, (b * 5) / 1000);
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField label="Throughput entrante (λ)" value={a} min={100} max={10000} step={100} onChange={setA} unit=" req/s" />
            <NumField label="Latencia promedio (W)" value={b} min={10} max={1000} step={10} onChange={setB} unit=" ms" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Concurrencia activa L = λ·W"
              value={`${Math.round(conc).toLocaleString()} en vuelo`}
              tone={conc > 500 ? 'rose' : conc > 200 ? 'amber' : 'emerald'}
              hint="Mínimo de threads / conexiones activas simultáneas"
            />
            <ResultPill
              label="Si la latencia sube 5× (DB lenta)"
              value={`${Math.round(conc5x).toLocaleString()} en vuelo`}
              tone="amber"
              hint={`Con el mismo tráfico, W=${b * 5}ms dispara el pool 5×`}
            />
          </div>
        </div>
      );
    }

    case 'shuffle-sharding-comb': {
      const k = Math.min(b, a);
      const combos = binomialCoefficient(a, k);
      const shufflePct = combos > 0 ? (100 / combos) : 100;
      const classicPct = (k / a) * 100;
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField label="Workers físicos totales (N)" value={a} min={4} max={32} step={2} onChange={setA} />
            <NumField label="Workers por cliente (k)" value={k} min={2} max={4} onChange={setB} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Shards virtuales C(N, k)"
              value={`${combos.toLocaleString()} combinaciones`}
              tone="emerald"
              hint={k === 2 ? `Atajo: ${a} × ${a - 1} / 2 = ${combos}` : `Sin añadir hardware físico`}
            />
            <ResultPill
              label="Blast radius total por tenant tóxico"
              value={`${shufflePct < 0.1 ? shufflePct.toFixed(3) : shufflePct.toFixed(2)}%`}
              tone="cyan"
              hint={`vs ${classicPct.toFixed(1)}% con sharding clásico (${Math.round(classicPct / Math.max(0.001, shufflePct))}× mejor)`}
            />
          </div>
        </div>
      );
    }

    case 'effective-cache-latency': {
      const h = a / 100;
      const tEff = effectiveCacheLatencyMs(h, 1, b);
      const dbQps = Math.round((1 - h) * c);
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumField label="Hit Rate (h)" value={a} min={70} max={99.5} step={0.5} onChange={setA} unit="%" />
            <NumField label="Latencia DB (T_db)" value={b} min={10} max={250} step={5} onChange={setB} unit=" ms" />
            <NumField label="Tráfico total (λ)" value={c} min={1000} max={50000} step={1000} onChange={setC} unit=" r/s" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Latencia efectiva T_eff (T_cache=1ms)"
              value={`${tEff.toFixed(2)} ms`}
              tone={tEff > 10 ? 'rose' : tEff > 4 ? 'amber' : 'emerald'}
              hint={`Miss rate: ${(100 - a).toFixed(1)}%`}
            />
            <ResultPill
              label="Tráfico que golpea tu DB (λ_db)"
              value={`${dbQps.toLocaleString()} QPS`}
              tone={dbQps > 1000 ? 'rose' : dbQps > 400 ? 'amber' : 'emerald'}
              hint={a < 99 ? `${((100 - a) / 1).toFixed(1)}× más carga en DB que al 99% hit rate` : 'DB protegida al 99%+'}
            />
          </div>
        </div>
      );
    }

    case 'xfetch-formula': {
      // Probability that -Δ * β * ln(u) >= ttlRemaining  <=>  u <= exp(-ttlRemaining / (Δ * β))
      const probPct = Math.exp(-b / Math.max(0.05, a * c)) * 100;
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumField label="Costo recompute (Δ)" value={a} min={0.2} max={5} step={0.2} onChange={setA} unit=" s" />
            <NumField label="TTL restante" value={b} min={0.2} max={15} step={0.2} onChange={setB} unit=" s" />
            <NumField label="Agresividad (β)" value={c} min={0.5} max={3} step={0.25} onChange={setC} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Probabilidad de refresh anticipado"
              value={`${probPct < 0.1 ? '<0.1' : probPct.toFixed(1)}% por request`}
              tone={probPct > 25 ? 'amber' : probPct > 2 ? 'emerald' : 'cyan'}
              hint={probPct < 1 ? 'Aún falta mucho TTL: casi nadie recomputa' : 'Zona óptima: ~1 lector refresca antes de vencer'}
            />
            <ResultPill
              label="Con 50 req/s en esta clave"
              value={`~${((probPct / 100) * 50).toFixed(1)} refreshes/s`}
              tone="cyan"
              hint="El resto de los lectores sigue recibiendo caché caliente en 1 ms"
            />
          </div>
        </div>
      );
    }

    case 'quorum-inequality': {
      const w = Math.min(b, a);
      const r = Math.min(c, a);
      const strong = isStrongQuorum(a, w, r);
      const overlap = w + r - a;
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumField label="Réplicas (N)" value={a} min={3} max={7} step={2} onChange={setA} />
            <NumField label="Escrituras (W)" value={w} min={1} max={a} onChange={setB} />
            <NumField label="Lecturas (R)" value={r} min={1} max={a} onChange={setC} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label={`W + R = ${w + r} vs N = ${a}`}
              value={strong ? `Quórum Estricto (solapan ≥ ${overlap})` : 'Sin Quórum (riesgo dato viejo)'}
              tone={strong ? 'emerald' : 'rose'}
              hint={strong ? 'Toda lectura toca al menos 1 nodo con la última versión' : 'Escrituras y lecturas pueden no cruzarse'}
            />
            <ResultPill
              label="Tolerancia a nodos caídos"
              value={`Esc: ${a - w} · Lect: ${a - r}`}
              tone="cyan"
              hint="Nodos que pueden caer manteniendo disponibilidad"
            />
          </div>
        </div>
      );
    }

    case 'btree-depth': {
      const totalRows = a * 1_000_000;
      const depth = Math.max(1, Math.ceil(Math.log(totalRows) / Math.log(Math.max(2, b))));
      const maxAtDepth = Math.pow(b, depth);
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField label="Filas en tabla (millones)" value={a} min={1} max={5000} step={50} onChange={setA} unit="M" />
            <NumField label="Claves por página (B)" value={b} min={50} max={1000} step={50} onChange={setB} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Altura del B+Tree (saltos)"
              value={`${depth} niveles`}
              tone="emerald"
              hint="Los primeros 2–3 niveles suelen residir siempre en RAM"
            />
            <ResultPill
              label={`Capacidad máx con ${depth} niveles`}
              value={maxAtDepth >= 1e9 ? `${(maxAtDepth / 1e9).toFixed(1)}B filas` : `${(maxAtDepth / 1e6).toFixed(1)}M filas`}
              tone="cyan"
              hint={`${b}^${depth} registros direccionables con los mismos saltos`}
            />
          </div>
        </div>
      );
    }

    case 'raft-quorum-formula': {
      const q = raftMajority(a);
      const fMax = Math.floor((a - 1) / 2);
      const isEven = a % 2 === 0;
      return (
        <div className="space-y-3">
          <NumField label="Nodos en el clúster Raft (N)" value={a} min={3} max={9} step={1} onChange={setA} unit=" nodos" />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Quórum de mayoría (Q)"
              value={`${q} de ${a} nodos`}
              tone={isEven ? 'amber' : 'emerald'}
              hint={isEven ? `¡N=${a} es par! Tolera lo mismo que N=${a - 1} pero exige 1 nodo extra` : 'Número impar óptimo sin desperdicio'}
            />
            <ResultPill
              label="Máximo de caídas toleradas (F_max)"
              value={`${fMax} ${fMax === 1 ? 'nodo caído' : 'nodos caídos'}`}
              tone="cyan"
              hint={`Si caen ${fMax + 1}, el clúster deja de aceptar escrituras para evitar split-brain`}
            />
          </div>
        </div>
      );
    }

    case 'full-jitter-formula': {
      const maxWindow = Math.min(b, a * Math.pow(2, c));
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumField label="Base (T_base)" value={a} min={50} max={500} step={50} onChange={setA} unit=" ms" />
            <NumField label="Techo (T_cap)" value={b} min={1000} max={30000} step={1000} onChange={setB} unit=" ms" />
            <NumField label="Reintento (attempt)" value={c} min={0} max={8} onChange={setC} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Ventana aleatoria Full Jitter"
              value={`0 .. ${maxWindow.toLocaleString()} ms`}
              tone="emerald"
              hint={`Sin cap sería ${(a * Math.pow(2, c)).toLocaleString()} ms`}
            />
            <ResultPill
              label="Espera promedio por cliente"
              value={`~${Math.round(maxWindow / 2).toLocaleString()} ms`}
              tone="cyan"
              hint="Reintentos repartidos uniformemente en toda la ventana"
            />
          </div>
        </div>
      );
    }

    case 'kafka-parallelism-bound': {
      const active = Math.min(a, b);
      const idle = Math.max(0, b - a);
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField label="Particiones del topic (P)" value={a} min={1} max={32} onChange={setA} />
            <NumField label="Pods en el Consumer Group" value={b} min={1} max={32} onChange={setB} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Consumidores activos trabajando"
              value={`${active} pods`}
              tone="emerald"
              hint={`Cada pod procesa ~${(a / active).toFixed(1)} particiones`}
            />
            <ResultPill
              label="Pods ociosos (0% trabajo)"
              value={`${idle} pods`}
              tone={idle > 0 ? 'rose' : 'emerald'}
              hint={idle > 0 ? '¡Escalar más allá de P particiones NO reduce el lag!' : 'Sin pods desperdiciados'}
            />
          </div>
        </div>
      );
    }

    case 'compound-availability': {
      const combined = Math.pow(a / 100, b);
      const downMin = (1 - combined) * 43200;
      const singleMin = (1 - a / 100) * 43200;
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField label="SLO individual (A_i)" value={a} min={99} max={99.99} step={0.05} onChange={setA} unit="%" />
            <NumField label="Saltos síncronos en cadena (k)" value={b} min={1} max={20} onChange={setB} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Disponibilidad real A^k"
              value={`${(combined * 100).toFixed(2)}%`}
              tone={combined < 0.995 ? 'rose' : combined < 0.998 ? 'amber' : 'emerald'}
              hint={`1 servicio cae ${singleMin.toFixed(1)} min/mes`}
            />
            <ResultPill
              label="Caída mensual para el usuario"
              value={downMin >= 60 ? `${(downMin / 60).toFixed(1)} horas/mes` : `${downMin.toFixed(1)} min/mes`}
              tone={downMin > 120 ? 'rose' : 'amber'}
              hint={`≈ ${(downMin / Math.max(0.01, singleMin)).toFixed(1)}× peor que cada servicio aislado`}
            />
          </div>
        </div>
      );
    }

    case 'error-budget-sre': {
      const budget = Math.max(0, 1 - a / 100);
      const downMin = budget * 43200;
      const allowedErr = Math.round(b * 1_000_000 * budget);
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField label="SLO objetivo (30 días)" value={a} min={99} max={99.99} step={0.05} onChange={setA} unit="%" />
            <NumField label="Tráfico mensual (millones)" value={b} min={1} max={100} step={1} onChange={setB} unit="M req" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Margen de caída al mes"
              value={downMin >= 60 ? `${(downMin / 60).toFixed(1)} h` : `${downMin.toFixed(1)} min`}
              tone={downMin < 10 ? 'amber' : 'emerald'}
              hint={`Error Budget = ${(budget * 100).toFixed(3)}%`}
            />
            <ResultPill
              label="Errores permitidos al mes"
              value={`${allowedErr.toLocaleString()} req`}
              tone="cyan"
              hint="Al agotarse, el sprint se enfoca en confiabilidad"
            />
          </div>
        </div>
      );
    }

    case 'tail-amplification': {
      const probSlow = tailLatencyAmplificationProb(a, b / 100) * 100;
      const probAllFast = 100 - probSlow;
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField label="Llamadas en paralelo (N)" value={a} min={1} max={150} step={1} onChange={setA} />
            <NumField label="Prob. nodo lento (p_cola)" value={b} min={0.5} max={5} step={0.5} onChange={setB} unit="%" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Usuarios que sufren respuesta lenta"
              value={`${probSlow.toFixed(1)}%`}
              tone={probSlow >= 40 ? 'rose' : probSlow >= 15 ? 'amber' : 'emerald'}
              hint="Probabilidad de que al menos 1 de los N se atrase"
            />
            <ResultPill
              label="Probabilidad de TODOS rápidos"
              value={`${probAllFast.toFixed(1)}%`}
              tone="cyan"
              hint={`(1 − ${(b / 100).toFixed(3)})^${a} = ${(probAllFast / 100).toFixed(3)}`}
            />
          </div>
        </div>
      );
    }

    case 'cell-blast-radius': {
      const ratioPct = cellBlastRadiusRatio(a) * 100;
      const affected = Math.round(b * cellBlastRadiusRatio(a));
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumField label="Número de celdas (C)" value={a} min={2} max={32} step={1} onChange={setA} />
            <NumField label="Tenants / clientes totales" value={b} min={10000} max={500000} step={10000} onChange={setB} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ResultPill
              label="Blast radius máximo por celda"
              value={`${ratioPct.toFixed(1)}%`}
              tone={ratioPct <= 12.5 ? 'emerald' : 'amber'}
              hint={`${affected.toLocaleString()} clientes expuestos por fallo total de 1 celda`}
            />
            <ResultPill
              label="Clientes completamente intactos"
              value={`${(b - affected).toLocaleString()} (${(100 - ratioPct).toFixed(1)}%)`}
              tone="cyan"
              hint="Si frenas el despliegue tras la celda canary"
            />
          </div>
        </div>
      );
    }

    default:
      return null;
  }
};
