/**
 * Pure, verifiable system design & scalability math utilities.
 * Shared across interactive UI calculators, 3D simulations, and unit tests.
 */

/**
 * Neil Gunther's Universal Scalability Law (USL)
 * C(N) = N / (1 + sigma*(N - 1) + kappa*N*(N - 1))
 *
 * @param n Number of parallel nodes/workers (N >= 1)
 * @param sigma Contention coefficient (serialization, locks, queuing) [0..1]
 * @param kappa Coherency delay coefficient (cross-node coordination, cache invalidation) [0..1]
 * @returns Relative throughput capacity C(N)
 */
export function universalScalabilityLaw(n: number, sigma: number, kappa: number): number {
  if (n <= 0) return 0;
  const denom = 1 + sigma * (n - 1) + kappa * n * (n - 1);
  return denom <= 0 ? 0 : n / denom;
}

/**
 * Optimal node count N* before retrograde scalability kicks in under USL:
 * N* = floor(sqrt((1 - sigma) / kappa))
 */
export function uslPeakNodes(sigma: number, kappa: number): number | null {
  if (kappa <= 0) return null; // No retrograde peak when coherency penalty is zero
  if (sigma >= 1) return 1;
  return Math.max(1, Math.floor(Math.sqrt((1 - sigma) / kappa)));
}

/**
 * Little's Law: L = lambda * W
 * @param arrivalRateReqPerSec lambda (requests / second)
 * @param avgResponseTimeSec W (seconds)
 * @returns Average concurrent requests in system L
 */
export function littlesLawConcurrency(
  arrivalRateReqPerSec: number,
  avgResponseTimeSec: number
): number {
  return Math.max(0, arrivalRateReqPerSec * avgResponseTimeSec);
}

/**
 * Sliding Window Counter estimation (Cloudflare / Redis pattern)
 * C_est = C_prev * (1 - elapsedFraction) + C_curr
 */
export function slidingWindowCounterEstimate(
  prevWindowCount: number,
  currWindowCount: number,
  elapsedFraction: number
): number {
  const clamped = Math.max(0, Math.min(1, elapsedFraction));
  return prevWindowCount * (1 - clamped) + currWindowCount;
}

/**
 * Effective average read latency across cache + database
 * T_eff = h * T_cache + (1 - h) * T_db
 */
export function effectiveCacheLatencyMs(
  hitRate: number,
  cacheLatencyMs: number,
  dbLatencyMs: number
): number {
  const h = Math.max(0, Math.min(1, hitRate));
  return h * cacheLatencyMs + (1 - h) * dbLatencyMs;
}

/**
 * Quorum strict consistency check (Dynamo-style): W + R > N
 */
export function isStrongQuorum(n: number, w: number, r: number): boolean {
  return n >= 1 && w >= 1 && r >= 1 && w <= n && r <= n && w + r > n;
}

/**
 * Raft majority quorum required to commit or win election: floor(N / 2) + 1
 */
export function raftMajority(n: number): number {
  return Math.floor(n / 2) + 1;
}

/**
 * Shuffle Sharding isolation math (AWS Builders' Library)
 * Number of distinct virtual shards C(N, K) = N! / (K! * (N - K)!)
 */
export function binomialCoefficient(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const effectiveK = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= effectiveK; i++) {
    result = (result * (n - effectiveK + i)) / i;
  }
  return Math.round(result);
}

/**
 * Consistent Hashing expected fraction of keys remapped when adding/removing 1 node
 */
export function consistentHashKeyRemapRatio(nodeCount: number): number {
  if (nodeCount <= 0) return 1;
  return 1 / nodeCount;
}

/**
 * Dean & Barroso ("The Tail at Scale", Google 2013):
 * Probability that at least one of N parallel fan-out requests hits a slow tail event
 * P(slow_overall) = 1 - (1 - p_tail)^N
 */
export function tailLatencyAmplificationProb(fanOutN: number, singleNodeTailProb: number): number {
  const n = Math.max(1, Math.round(fanOutN));
  const p = Math.max(0, Math.min(1, singleNodeTailProb));
  return 1 - Math.pow(1 - p, n);
}

/**
 * Cell-Based Architecture blast radius fraction for C equal independent cells
 */
export function cellBlastRadiusRatio(cellCount: number): number {
  if (cellCount <= 0) return 1;
  return 1 / cellCount;
}

