export type PlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu'
  | 'Uranus'
  | 'Neptune'
  | 'Pluto';

export type ZodiacMode = 'vedic' | 'western' | 'compare';
export type NavSection = 'overview' | 'chart' | 'transits' | 'assistant' | 'quantum' | 'validation';
export type FocusHorizon =
  | 'General'
  | 'Career'
  | 'Relationships'
  | 'Daily Transit'
  | 'Monthly Outlook'
  | 'Yearly Outlook';

export interface BirthProfile {
  name: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  timezoneOffset: number; // hours east of UTC (e.g., +5.5 for IST, -8 for PST)
  latitude: number; // degrees N
  longitude: number; // degrees E
  placeLabel: string;
}

export interface CityPreset {
  label: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
}

export interface PlanetaryPosition {
  id: PlanetId;
  sanskritName: string;
  symbol: string;
  isClassicalVedic: boolean;
  tropicalLongitude: number; // 0..360
  siderealLongitude: number; // 0..360
  tropicalSignIndex: number; // 0..11
  siderealSignIndex: number; // 0..11
  tropicalSign: string;
  siderealSign: string;
  tropicalDegreeInSign: number;
  siderealDegreeInSign: number;
  nakshatra: string;
  nakshatraIndex: number; // 0..26
  nakshatraLord: PlanetId;
  pada: number; // 1..4
  vedicHouse: number; // Whole-sign from Lagna (1..12)
  westernHouse: number; // Equal-house from tropical ascendant (1..12)
  retrograde: boolean;
  speedDegPerDay: number;
  dignityVedic: 'Exalted' | 'Own Sign' | 'Neutral' | 'Debilitated';
}

export interface AspectInfo {
  planetA: PlanetId;
  planetB: PlanetId;
  type: 'Conjunction' | 'Sextile' | 'Square' | 'Trine' | 'Opposition';
  angle: number;
  orb: number;
  nature: 'Harmonious' | 'Dynamic' | 'Neutral';
}

export interface VedicYoga {
  name: string;
  category: 'Raja' | 'Dhana' | 'Lunar' | 'Solar' | 'Dosha';
  involved: PlanetId[];
  present: boolean;
  summary: string;
}

export interface AntardashaPeriod {
  lord: PlanetId;
  startDate: string; // ISO YYYY-MM-DD
  endDate: string;
  durationYears: number;
  isCurrent: boolean;
}

export interface MahadashaPeriod {
  lord: PlanetId;
  startDate: string;
  endDate: string;
  durationYears: number;
  isCurrent: boolean;
  antardashas: AntardashaPeriod[];
}

export interface DashaTransitTrigger {
  id: string;
  date: string; // ISO YYYY-MM-DD
  transitPlanet: 'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu' | 'Mars';
  eventType: 'Exact Aspect' | 'Sign Ingress';
  aspect: AspectInfo['type'] | 'Ingress';
  targetPlanet?: PlanetId;
  targetRole?: 'Antardasha Lord' | 'Mahadasha Lord' | 'Natal Moon' | 'Ascendant';
  signName?: string;
  houseFromAsc?: number;
  orbDeg: number; // 0.00 for exact sign ingress
  retrograde: boolean;
  significance: 'High' | 'Moderate';
  status: 'passed' | 'active' | 'upcoming';
  daysFromToday: number;
  summary: string;
}

export interface TransitSnapshot {
  timestampIso: string;
  julianDay: number;
  ayanamsa: number;
  planets: PlanetaryPosition[];
  sadeSatiPhase: 'None' | 'Rising (12th)' | 'Peak (1st)' | 'Setting (2nd)';
  jupiterFromMoonHouse: number;
  activeTransitAspects: Array<{
    transitPlanet: PlanetId;
    natalPlanet: PlanetId;
    aspect: AspectInfo['type'];
    orb: number;
  }>;
}

export type DivisionalType = 'D1' | 'D9' | 'D10' | 'D60';

export interface DivisionalPlacement {
  id: PlanetId;
  symbol: string;
  sanskritName: string;
  signIndex: number;
  signName: string;
  house: number;
  degreeInDivision: number;
  retrograde: boolean;
  isVargottama: boolean; // Same sign in D1 and D9
  shashtiamshaNumber?: number; // 1..60 for D60
  shashtiamshaDeity?: string; // BPHS presiding deity for D60
}

export interface DivisionalChart {
  type: 'D9' | 'D10' | 'D60';
  label: string;
  subtitle: string;
  ascendantSignIndex: number;
  ascendantSignName: string;
  placements: DivisionalPlacement[];
}

export interface SavedBirthProfile extends BirthProfile {
  id: string;
  updatedAt: string;
}

export interface ComputedChart {
  profile: BirthProfile;
  julianDay: number;
  ayanamsa: number;
  localSiderealTimeDeg: number;
  tropicalAscendant: number;
  siderealAscendant: number;
  ascendantVedicSign: string;
  ascendantVedicSignIndex: number;
  ascendantVedicDeg: number;
  ascendantWesternSign: string;
  ascendantWesternSignIndex: number;
  ascendantWesternDeg: number;
  ascendantNakshatra: string;
  ascendantPada: number;
  moonRashi: string;
  moonNakshatra: string;
  sunVedicSign: string;
  sunWesternSign: string;
  planets: PlanetaryPosition[];
  aspects: AspectInfo[];
  yogas: VedicYoga[];
  dashas: MahadashaPeriod[];
  currentMahadasha: MahadashaPeriod | null;
  currentAntardasha: AntardashaPeriod | null;
  transits: TransitSnapshot;
  d9: DivisionalChart;
  d10: DivisionalChart;
  d60: DivisionalChart;
}

export interface QuboConfig {
  beta: number; // inverse temperature (0.5 .. 6.0)
  sweeps: number; // annealing sweeps per shot (30 .. 300)
  shots: number; // independent Monte Carlo shots (40 .. 400)
  couplingStrength: number; // J scaling (0.2 .. 2.0)
  seed: number;
}

export interface QuboVariable {
  index: number;
  planet: PlanetId;
  label: string;
  house: number;
  linearBias: number;
}

export interface QuboSample {
  bitstring: string;
  activePlanets: PlanetId[];
  energy: number;
  count: number;
  probability: number; // Boltzmann / empirical sampled frequency
  hypothesisTag: string;
}

export interface QuboResult {
  config: QuboConfig;
  variables: QuboVariable[];
  matrix: number[][]; // 9x9 symmetric QUBO matrix
  energyTrace: Array<{
    sweep: number;
    energy: number;
    temperature: number;
    bitstring?: string;
    bestEnergySoFar?: number;
    acceptedFlips?: number;
  }>;
  bestSample: QuboSample;
  topSamples: QuboSample[];
  entropyBits: number; // Shannon entropy of sampled state distribution
  spectralGapApprox: number;
  expectedEnergy: number;
  exactBenchmark: {
    totalStates: number;
    bitstring: string;
    activePlanets: PlanetId[];
    energy: number;
    secondLowestEnergy: number;
    exactSpectralGap: number;
    annealingMatchesExact: boolean;
    energyGap: number;
    exactHitRatePct: number;
    solveMs: number;
  };
}

export type AgentId =
  | 'birth-chart'
  | 'planetary-intelligence'
  | 'quantum-analysis'
  | 'vedic-astrology'
  | 'western-astrology'
  | 'ai-prediction'
  | 'research-validation';

export interface AgentOutput {
  id: AgentId;
  name: string;
  role: string;
  summary: string;
  keyFindings: string[];
  uncertaintyNote: string;
  confidenceRange?: string; // e.g. "Low–Moderate (testable hypothesis)"
}

export type ReportLanguage =
  | 'en'
  | 'hi'
  | 'bn'
  | 'ta'
  | 'te'
  | 'mr'
  | 'gu'
  | 'kn'
  | 'ml'
  | 'pa'
  | 'or'
  | 'sa';

export interface GeocodedPlace {
  label: string;
  name: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  timezoneOffset: number;
}

export interface ProblemAnswer {
  id: string;
  question: string;
  category: 'Property & Home' | 'Finance & Money' | 'Career & Growth' | 'Relationships' | 'General';
  language: ReportLanguage;
  askedAt: string;
  answer: string;
  timeframeWindow: string;
  confidenceScore: number; // 0..100 integer
  baseRateScore: number; // 0..100 integer
  confidenceBand: 'Low' | 'Limited' | 'Moderate';
  chartFactors: string[];
  practicalSteps: string[];
  uncertaintyNote: string;
  falsificationCheck: string;
}

export interface AgentSuiteResponse {
  focus: FocusHorizon;
  language?: ReportLanguage;
  generatedAt: string;
  model: string;
  scientificNotice: string;
  agents: AgentOutput[];
  testableHypotheses: Array<{
    claim: string;
    domain: 'Career' | 'Relationships' | 'Focus' | 'Wellbeing' | 'Decision';
    timeframeDays: number;
    priorBaseRate: number; // 0..1
    modelProbability: number; // 0..1
    falsificationCriteria: string;
  }>;
}

export interface ValidationTrial {
  id: string;
  createdAt: string;
  domain: 'Career' | 'Relationships' | 'Focus' | 'Wellbeing' | 'Decision';
  claim: string;
  timeframeDays: number;
  predictedProb: number; // 0..1
  baseRate: number; // 0..1
  outcome: 0 | 1 | null; // null = pending
  source: 'logged' | 'hypothesis';
}

export interface CalibrationBin {
  binLabel: string;
  meanPredicted: number;
  observedFrequency: number;
  count: number;
}

export interface ResearchMetrics {
  resolvedCount: number;
  pendingCount: number;
  brierScore: number | null;
  baselineBrier: number | null;
  brierSkillScore: number | null;
  logLoss: number | null;
  meanAccuracy: number | null;
  calibrationBins: CalibrationBin[];
  permutationPValue: number | null;
  permutationDistribution: number[];
  observedSkill: number | null;
}
