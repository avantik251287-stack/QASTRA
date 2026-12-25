import type { CalibrationBin, ResearchMetrics, ValidationTrial } from './types';

const STORAGE_KEY = 'sidereal_validation_trials_v1';

export function loadTrials(): ValidationTrial[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTrials(trials: ValidationTrial[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trials));
  } catch {
    // Ignore storage quota issues
  }
}

function brier(preds: number[], outcomes: number[]): number {
  const n = preds.length;
  if (n === 0) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const diff = preds[i] - outcomes[i];
    sum += diff * diff;
  }
  return sum / n;
}

function logLossCalc(preds: number[], outcomes: number[]): number {
  const n = preds.length;
  if (n === 0) return 0;
  const eps = 1e-6;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const p = Math.max(eps, Math.min(1 - eps, preds[i]));
    sum += -(outcomes[i] * Math.log(p) + (1 - outcomes[i]) * Math.log(1 - p));
  }
  return sum / n;
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an explicitly-labeled synthetic null-hypothesis dataset (random outcomes at base rate)
 * strictly for statistical calibration testing — never presented as empirical proof of astrology.
 */
export function generateNullSimulationTrials(sampleSize: number, seed = 42): ValidationTrial[] {
  const rand = mulberry32(seed);
  const domains: ValidationTrial['domain'][] = ['Career', 'Relationships', 'Focus', 'Wellbeing', 'Decision'];
  const trials: ValidationTrial[] = [];

  for (let i = 0; i < sampleSize; i++) {
    const baseRate = 0.5;
    const predictedProb = Math.round((0.3 + rand() * 0.45) * 100) / 100;
    // True null outcome drawn purely from baseRate (independent of prediction)
    const outcome: 0 | 1 = rand() < baseRate ? 1 : 0;
    trials.push({
      id: `null-${seed}-${i}`,
      createdAt: new Date(Date.now() - (sampleSize - i) * 86400000).toISOString().slice(0, 10),
      domain: domains[i % domains.length],
      claim: `Null simulation sample #${i + 1} (independent outcome drawn at 50% base rate)`,
      timeframeDays: 30,
      predictedProb,
      baseRate,
      outcome,
      source: 'hypothesis',
    });
  }
  return trials;
}

export function evaluateTrials(trials: ValidationTrial[], permutationIterations = 400): ResearchMetrics {
  const resolved = trials.filter((t): t is ValidationTrial & { outcome: 0 | 1 } => t.outcome !== null);
  const pendingCount = trials.length - resolved.length;

  if (resolved.length === 0) {
    return {
      resolvedCount: 0,
      pendingCount,
      brierScore: null,
      baselineBrier: null,
      brierSkillScore: null,
      logLoss: null,
      meanAccuracy: null,
      calibrationBins: [],
      permutationPValue: null,
      permutationDistribution: [],
      observedSkill: null,
    };
  }

  const preds = resolved.map((t) => t.predictedProb);
  const bases = resolved.map((t) => t.baseRate);
  const outs = resolved.map((t) => t.outcome);

  const brierScore = brier(preds, outs);
  const baselineBrier = brier(bases, outs);
  const brierSkillScore = baselineBrier > 0 ? 1 - brierScore / baselineBrier : 0;
  const logLoss = logLossCalc(preds, outs);

  let correct = 0;
  for (let i = 0; i < resolved.length; i++) {
    const guess = preds[i] >= 0.5 ? 1 : 0;
    if (guess === outs[i]) correct++;
  }
  const meanAccuracy = correct / resolved.length;

  // Reliability / calibration bins (5 equal-width intervals)
  const binSpecs = [
    { label: '0–20%', min: 0, max: 0.2 },
    { label: '20–40%', min: 0.2, max: 0.4 },
    { label: '40–60%', min: 0.4, max: 0.6 },
    { label: '60–80%', min: 0.6, max: 0.8 },
    { label: '80–100%', min: 0.8, max: 1.01 },
  ];

  const calibrationBins: CalibrationBin[] = binSpecs.map((spec) => {
    const bucket = resolved.filter((t) => t.predictedProb >= spec.min && t.predictedProb < spec.max);
    if (bucket.length === 0) {
      return { binLabel: spec.label, meanPredicted: (spec.min + spec.max) / 2, observedFrequency: 0, count: 0 };
    }
    const meanPredicted = bucket.reduce((a, b) => a + b.predictedProb, 0) / bucket.length;
    const observedFrequency = bucket.reduce((a, b) => a + b.outcome, 0) / bucket.length;
    return {
      binLabel: spec.label,
      meanPredicted: Math.round(meanPredicted * 1000) / 1000,
      observedFrequency: Math.round(observedFrequency * 1000) / 1000,
      count: bucket.length,
    };
  });

  // Monte Carlo permutation test against the null hypothesis that outcomes are independent of predictions
  const rand = mulberry32(1337 + resolved.length);
  const permutationDistribution: number[] = [];
  let geCount = 0;
  for (let iter = 0; iter < permutationIterations; iter++) {
    const shuffled = outs.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    const permBrier = brier(preds, shuffled);
    const permBase = brier(bases, shuffled);
    const permSkill = permBase > 0 ? 1 - permBrier / permBase : 0;
    permutationDistribution.push(Math.round(permSkill * 1000) / 1000);
    if (permSkill >= brierSkillScore) geCount++;
  }

  const permutationPValue = (geCount + 1) / (permutationIterations + 1);

  return {
    resolvedCount: resolved.length,
    pendingCount,
    brierScore: Math.round(brierScore * 10000) / 10000,
    baselineBrier: Math.round(baselineBrier * 10000) / 10000,
    brierSkillScore: Math.round(brierSkillScore * 10000) / 10000,
    logLoss: Math.round(logLoss * 10000) / 10000,
    meanAccuracy: Math.round(meanAccuracy * 1000) / 1000,
    calibrationBins,
    permutationPValue: Math.round(permutationPValue * 1000) / 1000,
    permutationDistribution,
    observedSkill: Math.round(brierSkillScore * 1000) / 1000,
  };
}
