import type { ComputedChart, PlanetId, QuboConfig, QuboResult, QuboSample, QuboVariable } from './types';

export const DEFAULT_QUBO_CONFIG: QuboConfig = {
  beta: 2.2,
  sweeps: 120,
  shots: 180,
  couplingStrength: 1.0,
  seed: 2026,
};

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const HYPOTHESIS_ARCHETYPES: Record<number, string> = {
  0: 'Baseline null configuration',
  1: 'Focused single-factor expression',
  2: 'Dual-planet resonance state',
  3: 'Triadic structured configuration',
  4: 'Balanced quadrant emphasis',
  5: 'High-coupling multi-factor cluster',
};

function tagForCount(activeCount: number): string {
  if (activeCount >= 6) return 'Dense entangled factor cluster';
  return HYPOTHESIS_ARCHETYPES[activeCount] ?? 'Mixed configuration';
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/**
 * Evaluate QUBO Hamiltonian H(x) = x^T Q x
 * where Q is symmetric with linear biases on the diagonal.
 */
function quboEnergy(x: number[], Q: number[][]): number {
  const n = x.length;
  let energy = 0;
  for (let i = 0; i < n; i++) {
    if (x[i] === 0) continue;
    energy += Q[i][i];
    for (let j = i + 1; j < n; j++) {
      if (x[j] === 1) {
        energy += 2 * Q[i][j];
      }
    }
  }
  return energy;
}

/**
 * Build a 9-qubit QUBO problem encoding the 9 classical Vedic Grahas:
 * - Diagonal bias Q_ii reflects dignity, angular/trikona house weight, retrograde modulation, and active Dasha lord.
 * - Off-diagonal coupling Q_ij reflects real planetary aspects (harmonious = ferromagnetic negative coupling,
 *   dynamic/tense = antiferromagnetic positive coupling) scaled by couplingStrength.
 */
export function runQuboSolver(chart: ComputedChart, config: QuboConfig = DEFAULT_QUBO_CONFIG): QuboResult {
  const vedicPlanets = chart.planets.filter((p) => p.isClassicalVedic);
  const n = vedicPlanets.length; // 9
  const currentMaha = chart.currentMahadasha?.lord;
  const currentAntar = chart.currentAntardasha?.lord;

  const variables: QuboVariable[] = vedicPlanets.map((p, index) => {
    let bias = 0.0;
    // Lower energy favors activating dignified, angular, or Dasha-active variables
    if (p.dignityVedic === 'Exalted') bias -= 0.85;
    else if (p.dignityVedic === 'Own Sign') bias -= 0.6;
    else if (p.dignityVedic === 'Debilitated') bias += 0.55;

    if ([1, 4, 7, 10].includes(p.vedicHouse)) bias -= 0.45;
    else if ([5, 9].includes(p.vedicHouse)) bias -= 0.4;
    else if ([6, 8, 12].includes(p.vedicHouse)) bias += 0.3;

    if (p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu') bias += 0.12;
    if (p.id === currentMaha) bias -= 0.55;
    if (p.id === currentAntar) bias -= 0.3;

    // Slight regularizer so the trivial all-1s state doesn't always dominate
    bias += 0.25;

    return {
      index,
      planet: p.id,
      label: `${p.symbol} · H${p.vedicHouse}`,
      house: p.vedicHouse,
      linearBias: round4(bias),
    };
  });

  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    matrix[i][i] = variables[i].linearBias;
  }

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = vedicPlanets[i];
      const b = vedicPlanets[j];
      let jVal = 0;

      // Check angular separation in sidereal zodiac
      let diff = Math.abs(a.siderealLongitude - b.siderealLongitude);
      if (diff > 180) diff = 360 - diff;

      // Conjunction / trine / sextile produce attractive (negative) coupling
      if (diff <= 10) jVal -= 0.48;
      else if (Math.abs(diff - 120) <= 8) jVal -= 0.32;
      else if (Math.abs(diff - 60) <= 6) jVal -= 0.18;
      // Square / opposition introduce competing (positive) tension
      else if (Math.abs(diff - 90) <= 8) jVal += 0.3;
      else if (Math.abs(diff - 180) <= 8) jVal += 0.24;

      // Same whole-sign house adds small cooperative weight
      if (a.siderealSignIndex === b.siderealSignIndex) jVal -= 0.15;

      // Soft cardinality penalty keeps top eigenstates interpretable
      jVal += 0.08;

      const scaled = round4(jVal * config.couplingStrength);
      matrix[i][j] = scaled;
      matrix[j][i] = scaled;
    }
  }

  // Simulated Annealing
  const rand = mulberry32(config.seed + Math.round(config.beta * 100) + config.sweeps);
  const counts = new Map<string, { energy: number; count: number }>();
  const energyTrace: QuboResult['energyTrace'] = [];

  const tStart = 2.6;
  const tEnd = Math.max(0.08, 1 / Math.max(0.5, config.beta));

  for (let shot = 0; shot < config.shots; shot++) {
    const x: number[] = Array.from({ length: n }, () => (rand() < 0.5 ? 0 : 1));
    let e = quboEnergy(x, matrix);
    let shotBestE = e;

    for (let sweep = 0; sweep < config.sweeps; sweep++) {
      const progress = sweep / Math.max(1, config.sweeps - 1);
      const T = tStart * Math.pow(tEnd / tStart, progress);
      let acceptedFlips = 0;

      for (let k = 0; k < n; k++) {
        const flipIdx = Math.floor(rand() * n);
        // Delta E when flipping x[flipIdx]
        let localField = matrix[flipIdx][flipIdx];
        for (let j = 0; j < n; j++) {
          if (j !== flipIdx && x[j] === 1) {
            localField += 2 * matrix[flipIdx][j];
          }
        }
        const deltaE = x[flipIdx] === 0 ? localField : -localField;

        if (deltaE <= 0 || rand() < Math.exp(-deltaE / T)) {
          x[flipIdx] = x[flipIdx] === 0 ? 1 : 0;
          e += deltaE;
          acceptedFlips += 1;
        }
      }

      if (e < shotBestE) shotBestE = e;

      if (shot === 0) {
        energyTrace.push({
          sweep: sweep + 1,
          energy: round4(e),
          temperature: round4(T),
          bitstring: x.join(''),
          bestEnergySoFar: round4(shotBestE),
          acceptedFlips,
        });
      }
    }

    const bitstring = x.join('');
    const existing = counts.get(bitstring);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(bitstring, { energy: round4(e), count: 1 });
    }
  }

  const samples: QuboSample[] = Array.from(counts.entries()).map(([bitstring, val]) => {
    const activePlanets: PlanetId[] = [];
    for (let i = 0; i < bitstring.length; i++) {
      if (bitstring[i] === '1') activePlanets.push(vedicPlanets[i].id);
    }
    return {
      bitstring,
      activePlanets,
      energy: val.energy,
      count: val.count,
      probability: val.count / config.shots,
      hypothesisTag: tagForCount(activePlanets.length),
    };
  });

  // Sort by lowest energy first, then highest empirical count
  samples.sort((a, b) => a.energy - b.energy || b.count - a.count);

  const entropyBits = samples.reduce((acc, s) => {
    if (s.probability <= 0) return acc;
    return acc - s.probability * Math.log2(s.probability);
  }, 0);

  const expectedEnergy = samples.reduce((acc, s) => acc + s.probability * s.energy, 0);
  const spectralGapApprox =
    samples.length >= 2 ? round4(Math.abs(samples[1].energy - samples[0].energy)) : 0;

  // Exact brute-force benchmark over all 2^n (512) states to verify simulated annealing
  const benchStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const totalStates = 1 << n;
  let exactBestE = Infinity;
  let exactSecondE = Infinity;
  let exactBestMask = 0;
  const xBuf = new Array<number>(n).fill(0);

  for (let mask = 0; mask < totalStates; mask++) {
    for (let i = 0; i < n; i++) {
      // Match bitstring order: index 0 is leftmost character
      xBuf[i] = (mask >> (n - 1 - i)) & 1;
    }
    const val = quboEnergy(xBuf, matrix);
    if (val < exactBestE - 1e-9) {
      exactSecondE = exactBestE;
      exactBestE = val;
      exactBestMask = mask;
    } else if (val > exactBestE + 1e-9 && val < exactSecondE) {
      exactSecondE = val;
    }
  }

  const benchEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const exactBitstring = exactBestMask.toString(2).padStart(n, '0');
  const exactActivePlanets: PlanetId[] = [];
  for (let i = 0; i < n; i++) {
    if (exactBitstring[i] === '1') exactActivePlanets.push(vedicPlanets[i].id);
  }
  const roundedExactE = round4(exactBestE);
  const exactHitCount = counts.get(exactBitstring)?.count ?? 0;

  return {
    config,
    variables,
    matrix,
    energyTrace,
    bestSample: samples[0],
    topSamples: samples.slice(0, 8),
    entropyBits: round4(entropyBits),
    spectralGapApprox,
    expectedEnergy: round4(expectedEnergy),
    exactBenchmark: {
      totalStates,
      bitstring: exactBitstring,
      activePlanets: exactActivePlanets,
      energy: roundedExactE,
      secondLowestEnergy: exactSecondE === Infinity ? roundedExactE : round4(exactSecondE),
      exactSpectralGap:
        exactSecondE === Infinity ? 0 : round4(Math.abs(exactSecondE - exactBestE)),
      annealingMatchesExact: samples[0].bitstring === exactBitstring || Math.abs(samples[0].energy - roundedExactE) < 1e-4,
      energyGap: round4(Math.max(0, samples[0].energy - roundedExactE)),
      exactHitRatePct: round4((exactHitCount / config.shots) * 100),
      solveMs: Math.round((benchEnd - benchStart) * 100) / 100,
    },
  };
}
