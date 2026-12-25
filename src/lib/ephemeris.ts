import type {
  AntardashaPeriod,
  AspectInfo,
  BirthProfile,
  CityPreset,
  ComputedChart,
  MahadashaPeriod,
  PlanetId,
  PlanetaryPosition,
  TransitSnapshot,
  VedicYoga,
} from './types';

export const VEDIC_SIGNS = [
  'Mesha (Aries)',
  'Vrishabha (Taurus)',
  'Mithuna (Gemini)',
  'Karka (Cancer)',
  'Simha (Leo)',
  'Kanya (Virgo)',
  'Tula (Libra)',
  'Vrishchika (Scorpio)',
  'Dhanu (Sagittarius)',
  'Makara (Capricorn)',
  'Kumbha (Aquarius)',
  'Meena (Pisces)',
] as const;

export const WESTERN_SIGNS = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
] as const;

export const SIGN_SHORT = [
  'Ari', 'Tau', 'Gem', 'Can', 'Leo', 'Vir',
  'Lib', 'Sco', 'Sag', 'Cap', 'Aqu', 'Pis',
] as const;

export const NAKSHATRAS: ReadonlyArray<{ name: string; lord: PlanetId }> = [
  { name: 'Ashwini', lord: 'Ketu' },
  { name: 'Bharani', lord: 'Venus' },
  { name: 'Krittika', lord: 'Sun' },
  { name: 'Rohini', lord: 'Moon' },
  { name: 'Mrigashira', lord: 'Mars' },
  { name: 'Ardra', lord: 'Rahu' },
  { name: 'Punarvasu', lord: 'Jupiter' },
  { name: 'Pushya', lord: 'Saturn' },
  { name: 'Ashlesha', lord: 'Mercury' },
  { name: 'Magha', lord: 'Ketu' },
  { name: 'Purva Phalguni', lord: 'Venus' },
  { name: 'Uttara Phalguni', lord: 'Sun' },
  { name: 'Hasta', lord: 'Moon' },
  { name: 'Chitra', lord: 'Mars' },
  { name: 'Swati', lord: 'Rahu' },
  { name: 'Vishakha', lord: 'Jupiter' },
  { name: 'Anuradha', lord: 'Saturn' },
  { name: 'Jyeshtha', lord: 'Mercury' },
  { name: 'Mula', lord: 'Ketu' },
  { name: 'Purva Ashadha', lord: 'Venus' },
  { name: 'Uttara Ashadha', lord: 'Sun' },
  { name: 'Shravana', lord: 'Moon' },
  { name: 'Dhanishta', lord: 'Mars' },
  { name: 'Shatabhisha', lord: 'Rahu' },
  { name: 'Purva Bhadrapada', lord: 'Jupiter' },
  { name: 'Uttara Bhadrapada', lord: 'Saturn' },
  { name: 'Revati', lord: 'Mercury' },
];

export const DASHA_ORDER: ReadonlyArray<{ lord: PlanetId; years: number }> = [
  { lord: 'Ketu', years: 7 },
  { lord: 'Venus', years: 20 },
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 10 },
  { lord: 'Mars', years: 7 },
  { lord: 'Rahu', years: 18 },
  { lord: 'Jupiter', years: 16 },
  { lord: 'Saturn', years: 19 },
  { lord: 'Mercury', years: 17 },
];

export const SIGN_RULER: ReadonlyArray<PlanetId> = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
];

const PLANET_META: Record<PlanetId, { sanskrit: string; symbol: string; vedic: boolean }> = {
  Sun: { sanskrit: 'Surya', symbol: 'Su', vedic: true },
  Moon: { sanskrit: 'Chandra', symbol: 'Mo', vedic: true },
  Mars: { sanskrit: 'Mangala', symbol: 'Ma', vedic: true },
  Mercury: { sanskrit: 'Budha', symbol: 'Me', vedic: true },
  Jupiter: { sanskrit: 'Guru', symbol: 'Ju', vedic: true },
  Venus: { sanskrit: 'Shukra', symbol: 'Ve', vedic: true },
  Saturn: { sanskrit: 'Shani', symbol: 'Sa', vedic: true },
  Rahu: { sanskrit: 'Rahu', symbol: 'Ra', vedic: true },
  Ketu: { sanskrit: 'Ketu', symbol: 'Ke', vedic: true },
  Uranus: { sanskrit: 'Aruna', symbol: 'Ur', vedic: false },
  Neptune: { sanskrit: 'Varuna', symbol: 'Ne', vedic: false },
  Pluto: { sanskrit: 'Yama', symbol: 'Pl', vedic: false },
};

const EXALTATION_SIGN: Partial<Record<PlanetId, number>> = {
  Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6, Rahu: 1, Ketu: 7,
};
const DEBILITATION_SIGN: Partial<Record<PlanetId, number>> = {
  Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0, Rahu: 7, Ketu: 1,
};
const OWN_SIGNS: Partial<Record<PlanetId, number[]>> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
  Rahu: [10],
  Ketu: [7],
};

export const CITY_PRESETS: CityPreset[] = [
  { label: 'New Delhi, India', latitude: 28.6139, longitude: 77.209, timezoneOffset: 5.5 },
  { label: 'Mumbai, India', latitude: 19.076, longitude: 72.8777, timezoneOffset: 5.5 },
  { label: 'Bengaluru, India', latitude: 12.9716, longitude: 77.5946, timezoneOffset: 5.5 },
  { label: 'Varanasi, India', latitude: 25.3176, longitude: 82.9739, timezoneOffset: 5.5 },
  { label: 'London, UK', latitude: 51.5074, longitude: -0.1278, timezoneOffset: 0 },
  { label: 'New York, USA', latitude: 40.7128, longitude: -74.006, timezoneOffset: -5 },
  { label: 'San Francisco, USA', latitude: 37.7749, longitude: -122.4194, timezoneOffset: -8 },
  { label: 'Tokyo, Japan', latitude: 35.6762, longitude: 139.6503, timezoneOffset: 9 },
  { label: 'Singapore', latitude: 1.3521, longitude: 103.8198, timezoneOffset: 8 },
  { label: 'Sydney, Australia', latitude: -33.8688, longitude: 151.2093, timezoneOffset: 10 },
];

export const DEFAULT_BIRTH_PROFILE: BirthProfile = {
  name: 'Arjun Mehta',
  date: '1993-08-14',
  time: '06:42',
  timezoneOffset: 5.5,
  latitude: 28.6139,
  longitude: 77.209,
  placeLabel: 'New Delhi, India',
};

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function norm360(deg: number): number {
  let x = deg % 360;
  if (x < 0) x += 360;
  return x;
}

export function formatDMS(deg: number): string {
  const normalized = norm360(deg);
  const d = Math.floor(normalized);
  const mFloat = (normalized - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.floor((mFloat - m) * 60);
  return `${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}'${String(s).padStart(2, '0')}"`;
}

export function formatSignDegree(deg: number): string {
  const d = Math.floor(deg);
  const m = Math.floor((deg - d) * 60);
  return `${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}'`;
}

/**
 * Compute Julian Day from UTC date components.
 */
export function toJulianDay(year: number, month: number, day: number, utcHours: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const jd =
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    utcHours / 24 +
    B -
    1524.5;
  return jd;
}

export function profileToJulianDay(profile: BirthProfile): number {
  const [y, m, d] = profile.date.split('-').map(Number);
  const [hh, mm] = profile.time.split(':').map(Number);
  const localHours = hh + mm / 60;
  const utcHours = localHours - profile.timezoneOffset;
  return toJulianDay(y, m, d, utcHours);
}

/**
 * Lahiri Chitrapaksha Ayanamsa approximation (arc-minute accuracy 1900-2100).
 * Base value at J2000.0 (2000-01-01 12:00 TT): 23.857083° (23°51'25.5")
 */
export function getLahiriAyanamsa(jd: number): number {
  const t = (jd - 2451545.0) / 36525.0;
  return 23.857083 + 1.3969713 * t + 0.0003086 * t * t;
}

interface OrbitalElements {
  N0: number; N1: number; // Ascending node
  i0: number; i1: number; // Inclination
  w0: number; w1: number; // Argument of perihelion
  a: number;              // Semi-major axis (AU)
  e0: number; e1: number; // Eccentricity
  M0: number; M1: number; // Mean anomaly
}

// Paul Schlyter / Meeus J2000.0-referenced orbital elements (d = jd - 2451543.5)
const ELEMENTS: Record<'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune', OrbitalElements> = {
  Mercury: {
    N0: 48.3313, N1: 3.24587e-5,
    i0: 7.0047, i1: 5.0e-8,
    w0: 29.1241, w1: 1.01444e-5,
    a: 0.387098,
    e0: 0.205635, e1: 5.59e-10,
    M0: 168.6562, M1: 4.0923344368,
  },
  Venus: {
    N0: 76.6799, N1: 2.4659e-5,
    i0: 3.3946, i1: 2.75e-8,
    w0: 54.891, w1: 1.38374e-5,
    a: 0.72333,
    e0: 0.006773, e1: -1.302e-9,
    M0: 48.0052, M1: 1.6021302244,
  },
  Mars: {
    N0: 49.5574, N1: 2.11081e-5,
    i0: 1.8497, i1: -1.78e-8,
    w0: 286.5016, w1: 2.92961e-5,
    a: 1.523688,
    e0: 0.093405, e1: 2.516e-9,
    M0: 18.6021, M1: 0.5240207766,
  },
  Jupiter: {
    N0: 100.4542, N1: 2.76854e-5,
    i0: 1.303, i1: -1.557e-7,
    w0: 273.8777, w1: 1.64505e-5,
    a: 5.20256,
    e0: 0.048498, e1: 4.469e-9,
    M0: 19.895, M1: 0.0830853001,
  },
  Saturn: {
    N0: 113.6634, N1: 2.3898e-5,
    i0: 2.4886, i1: -1.081e-7,
    w0: 339.3939, w1: 2.97661e-5,
    a: 9.55475,
    e0: 0.055546, e1: -9.499e-9,
    M0: 316.967, M1: 0.0334442282,
  },
  Uranus: {
    N0: 74.0005, N1: 1.3978e-5,
    i0: 0.7733, i1: 1.9e-8,
    w0: 96.6612, w1: 3.0565e-5,
    a: 19.18171,
    e0: 0.047318, e1: 7.45e-9,
    M0: 142.5905, M1: 0.011725806,
  },
  Neptune: {
    N0: 131.7806, N1: 3.0173e-5,
    i0: 1.77, i1: -2.55e-7,
    w0: 272.8461, w1: -6.027e-6,
    a: 30.05826,
    e0: 0.008606, e1: 2.15e-9,
    M0: 260.2471, M1: 0.005995147,
  },
};

function solveKepler(Mrad: number, e: number): number {
  let E = Mrad + e * Math.sin(Mrad) * (1 + e * Math.cos(Mrad));
  for (let i = 0; i < 6; i++) {
    const dE = (E - e * Math.sin(E) - Mrad) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-9) break;
  }
  return E;
}

function sunHelioXY(d: number): { lon: number; xs: number; ys: number } {
  const w = norm360(282.9404 + 4.70935e-5 * d);
  const e = 0.016709 - 1.151e-9 * d;
  const M = norm360(356.047 + 0.9856002585 * d);
  const E = solveKepler(M * DEG2RAD, e);
  const xv = Math.cos(E) - e;
  const yv = Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv) * RAD2DEG;
  const r = Math.hypot(xv, yv);
  const lon = norm360(v + w);
  return {
    lon,
    xs: r * Math.cos(lon * DEG2RAD),
    ys: r * Math.sin(lon * DEG2RAD),
  };
}

function planetTropicalLon(id: PlanetId, jd: number): number {
  const d = jd - 2451543.5;
  const T = (jd - 2451545.0) / 36525.0;

  if (id === 'Sun') {
    return sunHelioXY(d).lon;
  }

  if (id === 'Moon') {
    // Meeus simplified lunar longitude (main periodic terms, ~0.05 deg accuracy)
    const L0 = norm360(218.3164477 + 481267.88123421 * T);
    const D = norm360(297.8501921 + 445267.1114034 * T) * DEG2RAD;
    const M = norm360(357.5291092 + 35999.0502909 * T) * DEG2RAD;
    const Mm = norm360(134.9633964 + 477198.8675055 * T) * DEG2RAD;
    const F = norm360(93.272095 + 483202.0175233 * T) * DEG2RAD;

    const lon =
      L0 +
      6.288774 * Math.sin(Mm) +
      1.274027 * Math.sin(2 * D - Mm) +
      0.658314 * Math.sin(2 * D) +
      0.213618 * Math.sin(2 * Mm) -
      0.185116 * Math.sin(M) -
      0.114332 * Math.sin(2 * F) +
      0.058793 * Math.sin(2 * D - 2 * Mm) +
      0.057066 * Math.sin(2 * D - M - Mm) +
      0.053322 * Math.sin(2 * D + Mm) +
      0.045758 * Math.sin(2 * D - M) -
      0.040923 * Math.sin(M - Mm) -
      0.03472 * Math.sin(D) -
      0.030383 * Math.sin(M + Mm);
    return norm360(lon);
  }

  if (id === 'Rahu') {
    // Mean ascending lunar node
    return norm360(125.04452 - 1934.136261 * T + 0.0020708 * T * T);
  }

  if (id === 'Ketu') {
    return norm360(125.04452 - 1934.136261 * T + 0.0020708 * T * T + 180);
  }

  if (id === 'Pluto') {
    // Schlyter empirical Pluto series (valid 1800-2100, ~0.05 deg accuracy)
    const S = norm360(50.03 + 0.033459652 * d) * DEG2RAD;
    const P = norm360(238.95 + 0.003968789 * d) * DEG2RAD;
    const lon =
      238.9508 +
      0.00400703 * d -
      19.799 * Math.sin(P) +
      19.848 * Math.cos(P) +
      0.897 * Math.sin(2 * P) -
      4.956 * Math.cos(2 * P) +
      0.61 * Math.sin(3 * P) +
      1.211 * Math.cos(3 * P) -
      0.341 * Math.sin(4 * P) -
      0.19 * Math.cos(4 * P) +
      0.128 * Math.sin(5 * P) -
      0.034 * Math.cos(5 * P) -
      0.038 * Math.sin(6 * P) +
      0.031 * Math.cos(6 * P) +
      0.02 * Math.sin(S - P) -
      0.01 * Math.cos(S - P);
    return norm360(lon);
  }

  const el = ELEMENTS[id];
  const N = norm360(el.N0 + el.N1 * d) * DEG2RAD;
  const inc = (el.i0 + el.i1 * d) * DEG2RAD;
  const w = norm360(el.w0 + el.w1 * d) * DEG2RAD;
  const e = el.e0 + el.e1 * d;
  const M = norm360(el.M0 + el.M1 * d) * DEG2RAD;
  const E = solveKepler(M, e);

  const xv = el.a * (Math.cos(E) - e);
  const yv = el.a * Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv);
  const r = Math.hypot(xv, yv);

  const xh = r * (Math.cos(N) * Math.cos(v + w) - Math.sin(N) * Math.sin(v + w) * Math.cos(inc));
  const yh = r * (Math.sin(N) * Math.cos(v + w) + Math.cos(N) * Math.sin(v + w) * Math.cos(inc));

  const sun = sunHelioXY(d);
  const xg = xh + sun.xs;
  const yg = yh + sun.ys;
  return norm360(Math.atan2(yg, xg) * RAD2DEG);
}

/**
 * Local Sidereal Time (degrees) & Tropical Ascendant (degrees).
 */
export function computeAscendant(jd: number, latitude: number, longitude: number): {
  lstDeg: number;
  tropicalAsc: number;
} {
  const T = (jd - 2451545.0) / 36525.0;
  const gmst = norm360(
    280.46061837 +
      360.98564736629 * (jd - 2451545.0) +
      0.000387933 * T * T -
      (T * T * T) / 38710000
  );
  const lstDeg = norm360(gmst + longitude);
  const eps = (23.4392911 - 0.0130042 * T) * DEG2RAD;
  const ramc = lstDeg * DEG2RAD;
  const lat = latitude * DEG2RAD;

  const y = Math.cos(ramc);
  const x = -(Math.sin(ramc) * Math.cos(eps) + Math.tan(lat) * Math.sin(eps));
  const tropicalAsc = norm360(Math.atan2(y, x) * RAD2DEG);
  return { lstDeg, tropicalAsc };
}

function getDignity(id: PlanetId, signIndex: number): PlanetaryPosition['dignityVedic'] {
  if (EXALTATION_SIGN[id] === signIndex) return 'Exalted';
  if (DEBILITATION_SIGN[id] === signIndex) return 'Debilitated';
  if (OWN_SIGNS[id]?.includes(signIndex)) return 'Own Sign';
  return 'Neutral';
}

function computePlanetsAtJD(
  jd: number,
  ayanamsa: number,
  ascVedicSignIndex: number,
  ascWesternLon: number
): PlanetaryPosition[] {
  const ids: PlanetId[] = [
    'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn',
    'Rahu', 'Ketu', 'Uranus', 'Neptune', 'Pluto',
  ];

  return ids.map((id) => {
    const trop = planetTropicalLon(id, jd);
    const tropPrev = planetTropicalLon(id, jd - 0.25);
    let delta = trop - tropPrev;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const speedDegPerDay = delta * 4;
    const retrograde = id === 'Rahu' || id === 'Ketu' ? true : speedDegPerDay < 0;

    const sid = norm360(trop - ayanamsa);
    const tropIdx = Math.floor(trop / 30);
    const sidIdx = Math.floor(sid / 30);
    const nakIdx = Math.min(26, Math.floor(sid / (360 / 27)));
    const degInNak = sid - nakIdx * (360 / 27);
    const pada = Math.min(4, Math.floor(degInNak / (360 / 108)) + 1);

    const vedicHouse = ((sidIdx - ascVedicSignIndex + 12) % 12) + 1;
    const westernHouse = (Math.floor(norm360(trop - ascWesternLon) / 30) % 12) + 1;

    return {
      id,
      sanskritName: PLANET_META[id].sanskrit,
      symbol: PLANET_META[id].symbol,
      isClassicalVedic: PLANET_META[id].vedic,
      tropicalLongitude: trop,
      siderealLongitude: sid,
      tropicalSignIndex: tropIdx,
      siderealSignIndex: sidIdx,
      tropicalSign: WESTERN_SIGNS[tropIdx],
      siderealSign: VEDIC_SIGNS[sidIdx],
      tropicalDegreeInSign: trop - tropIdx * 30,
      siderealDegreeInSign: sid - sidIdx * 30,
      nakshatra: NAKSHATRAS[nakIdx].name,
      nakshatraIndex: nakIdx,
      nakshatraLord: NAKSHATRAS[nakIdx].lord,
      pada,
      vedicHouse,
      westernHouse,
      retrograde,
      speedDegPerDay,
      dignityVedic: getDignity(id, sidIdx),
    };
  });
}

function angularSeparation(a: number, b: number): number {
  let diff = Math.abs(norm360(a) - norm360(b));
  if (diff > 180) diff = 360 - diff;
  return diff;
}

const MAJOR_ASPECTS: ReadonlyArray<{
  type: AspectInfo['type'];
  angle: number;
  maxOrb: number;
  nature: AspectInfo['nature'];
}> = [
  { type: 'Conjunction', angle: 0, maxOrb: 8, nature: 'Neutral' },
  { type: 'Opposition', angle: 180, maxOrb: 8, nature: 'Dynamic' },
  { type: 'Trine', angle: 120, maxOrb: 7, nature: 'Harmonious' },
  { type: 'Square', angle: 90, maxOrb: 7, nature: 'Dynamic' },
  { type: 'Sextile', angle: 60, maxOrb: 5, nature: 'Harmonious' },
];

function computeAspects(planets: PlanetaryPosition[]): AspectInfo[] {
  const result: AspectInfo[] = [];
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const a = planets[i];
      const b = planets[j];
      if ((a.id === 'Rahu' && b.id === 'Ketu') || (a.id === 'Ketu' && b.id === 'Rahu')) continue;
      const sep = angularSeparation(a.tropicalLongitude, b.tropicalLongitude);
      for (const spec of MAJOR_ASPECTS) {
        const orb = Math.abs(sep - spec.angle);
        if (orb <= spec.maxOrb) {
          result.push({
            planetA: a.id,
            planetB: b.id,
            type: spec.type,
            angle: Math.round(sep * 100) / 100,
            orb: Math.round(orb * 100) / 100,
            nature: spec.nature,
          });
          break;
        }
      }
    }
  }
  return result.sort((x, y) => x.orb - y.orb);
}

function detectYogas(planets: PlanetaryPosition[], ascSignIndex: number): VedicYoga[] {
  const byId = Object.fromEntries(planets.map((p) => [p.id, p])) as Record<PlanetId, PlanetaryPosition>;
  const jup = byId.Jupiter;
  const moon = byId.Moon;
  const sun = byId.Sun;
  const mer = byId.Mercury;
  const mars = byId.Mars;
  const ven = byId.Venus;

  const houseFrom = (targetSign: number, refSign: number) => ((targetSign - refSign + 12) % 12) + 1;
  const isKendra = (h: number) => h === 1 || h === 4 || h === 7 || h === 10;
  const isTrikona = (h: number) => h === 1 || h === 5 || h === 9;

  // 1. Gajakesari Yoga (Jupiter in kendra from Moon)
  const jupFromMoon = houseFrom(jup.siderealSignIndex, moon.siderealSignIndex);
  const gajakesari = isKendra(jupFromMoon);

  // 2. Budhaditya Yoga (Sun & Mercury in same sign)
  const budhaditya = sun.siderealSignIndex === mer.siderealSignIndex;

  // 3. Chandra-Mangala Yoga (Moon & Mars conjunct or in 7th mutual aspect)
  const marsFromMoon = houseFrom(mars.siderealSignIndex, moon.siderealSignIndex);
  const chandraMangala = marsFromMoon === 1 || marsFromMoon === 7;

  // 4. Kendra-Trikona Raja Yoga (simplified check: 9th & 10th lords conjunct or mutual kendra/sign)
  const lord9 = SIGN_RULER[(ascSignIndex + 8) % 12];
  const lord10 = SIGN_RULER[(ascSignIndex + 9) % 12];
  const rajaPresent =
    lord9 !== lord10 &&
    (byId[lord9].siderealSignIndex === byId[lord10].siderealSignIndex ||
      Math.abs(byId[lord9].vedicHouse - byId[lord10].vedicHouse) === 6);

  // 5. Dhana Yoga (2nd & 11th lords connected)
  const lord2 = SIGN_RULER[(ascSignIndex + 1) % 12];
  const lord11 = SIGN_RULER[(ascSignIndex + 10) % 12];
  const dhanaPresent =
    byId[lord2].siderealSignIndex === byId[lord11].siderealSignIndex ||
    isTrikona(byId[lord2].vedicHouse) && isTrikona(byId[lord11].vedicHouse);

  // 6. Kuja / Mangal Dosha (Mars in 1, 2, 4, 7, 8, or 12 from Lagna)
  const mangalDosha = [1, 2, 4, 7, 8, 12].includes(mars.vedicHouse);

  // 7. Guru-Shukra Samyoga / Mutual Kendra
  const jupVen = isKendra(houseFrom(jup.siderealSignIndex, ven.siderealSignIndex));

  return [
    {
      name: 'Gajakesari Yoga',
      category: 'Lunar',
      involved: ['Jupiter', 'Moon'],
      present: gajakesari,
      summary: gajakesari
        ? `Jupiter is in house ${jupFromMoon} (kendra) from the Moon; classically associated with steadiness and counsel.`
        : `Jupiter sits in house ${jupFromMoon} from the Moon (non-kendra placement).`,
    },
    {
      name: 'Budhaditya Yoga',
      category: 'Solar',
      involved: ['Sun', 'Mercury'],
      present: budhaditya,
      summary: budhaditya
        ? `Sun and Mercury share ${sun.siderealSign}; classically linked with analytical articulation.`
        : `Sun (${sun.siderealSign.split(' ')[0]}) and Mercury (${mer.siderealSign.split(' ')[0]}) occupy separate signs.`,
    },
    {
      name: 'Chandra-Mangala Yoga',
      category: 'Dhana',
      involved: ['Moon', 'Mars'],
      present: chandraMangala,
      summary: chandraMangala
        ? `Moon and Mars occupy ${marsFromMoon === 1 ? 'the same sign' : 'mutual 7th opposition'}; energetic initiative indicator.`
        : `Mars is ${marsFromMoon} signs from Moon.`,
    },
    {
      name: 'Dharma-Karmadhipati Raja Yoga',
      category: 'Raja',
      involved: [lord9, lord10],
      present: rajaPresent,
      summary: rajaPresent
        ? `9th lord (${lord9}) and 10th lord (${lord10}) form a direct conjunction or opposition.`
        : `9th lord (${lord9}, H${byId[lord9].vedicHouse}) and 10th lord (${lord10}, H${byId[lord10].vedicHouse}) are separated.`,
    },
    {
      name: 'Dhana Yoga (2nd–11th)',
      category: 'Dhana',
      involved: [lord2, lord11],
      present: dhanaPresent,
      summary: dhanaPresent
        ? `2nd lord (${lord2}) and 11th lord (${lord11}) align by conjunction or shared trikona placement.`
        : `2nd lord (${lord2}, H${byId[lord2].vedicHouse}) and 11th lord (${lord11}, H${byId[lord11].vedicHouse}) act independently.`,
    },
    {
      name: 'Guru–Shukra Kendra',
      category: 'Raja',
      involved: ['Jupiter', 'Venus'],
      present: jupVen,
      summary: jupVen
        ? 'Jupiter and Venus sit in mutual angular houses (kendra), traditionally balancing synthesis and aesthetics.'
        : 'Jupiter and Venus are outside mutual angular alignment.',
    },
    {
      name: 'Mangal Dosha Check',
      category: 'Dosha',
      involved: ['Mars'],
      present: mangalDosha,
      summary: mangalDosha
        ? `Mars occupies house ${mars.vedicHouse} from Lagna (traditionally flagged for relational friction awareness).`
        : `Mars occupies house ${mars.vedicHouse} from Lagna (outside classical dosha houses).`,
    },
  ];
}

function addYearsToDate(baseMs: number, years: number): number {
  return baseMs + years * 365.2425 * 86400000;
}

function toISODate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function computeVimshottariDasha(
  profile: BirthProfile,
  moonSiderealLon: number
): {
  dashas: MahadashaPeriod[];
  currentMahadasha: MahadashaPeriod | null;
  currentAntardasha: AntardashaPeriod | null;
} {
  const nakSpan = 360 / 27;
  const nakIdx = Math.min(26, Math.floor(moonSiderealLon / nakSpan));
  const degIntoNak = moonSiderealLon - nakIdx * nakSpan;
  const fractionRemaining = Math.max(0, Math.min(1, 1 - degIntoNak / nakSpan));

  const startLord = NAKSHATRAS[nakIdx].lord;
  const startOrderIdx = DASHA_ORDER.findIndex((d) => d.lord === startLord);

  const [y, m, d] = profile.date.split('-').map(Number);
  const [hh, mm] = profile.time.split(':').map(Number);
  const birthMs = Date.UTC(y, m - 1, d, hh, mm) - profile.timezoneOffset * 3600000;
  const nowMs = Date.now();

  const dashas: MahadashaPeriod[] = [];
  let cursorMs = birthMs;

  // Build 9 full/partial Mahadashas spanning 100-120 years
  for (let i = 0; i < 9; i++) {
    const spec = DASHA_ORDER[(startOrderIdx + i) % 9];
    const fullDuration = spec.years;
    const duration = i === 0 ? fullDuration * fractionRemaining : fullDuration;
    const startMs = cursorMs;
    const endMs = addYearsToDate(startMs, duration);
    const isCurrent = nowMs >= startMs && nowMs < endMs;

    // Antardasha subdivisions (proportional to standard 120-year ratio)
    const antardashas: AntardashaPeriod[] = [];
    const mahaLordIdx = DASHA_ORDER.findIndex((x) => x.lord === spec.lord);
    // Start of full theoretical mahadasha to properly slice partial first dasha
    const fullStartMs = i === 0 ? addYearsToDate(endMs, -fullDuration) : startMs;
    let subCursorMs = fullStartMs;

    for (let j = 0; j < 9; j++) {
      const subSpec = DASHA_ORDER[(mahaLordIdx + j) % 9];
      const subYears = (fullDuration * subSpec.years) / 120;
      const subEndMs = addYearsToDate(subCursorMs, subYears);
      if (subEndMs > startMs) {
        const clampedStart = Math.max(startMs, subCursorMs);
        antardashas.push({
          lord: subSpec.lord,
          startDate: toISODate(clampedStart),
          endDate: toISODate(subEndMs),
          durationYears: Math.round(((subEndMs - clampedStart) / (365.2425 * 86400000)) * 100) / 100,
          isCurrent: nowMs >= clampedStart && nowMs < subEndMs,
        });
      }
      subCursorMs = subEndMs;
    }

    dashas.push({
      lord: spec.lord,
      startDate: toISODate(startMs),
      endDate: toISODate(endMs),
      durationYears: Math.round(duration * 100) / 100,
      isCurrent,
      antardashas,
    });
    cursorMs = endMs;
  }

  const currentMahadasha = dashas.find((x) => x.isCurrent) ?? null;
  const currentAntardasha = currentMahadasha?.antardashas.find((a) => a.isCurrent) ?? null;
  return { dashas, currentMahadasha, currentAntardasha };
}

function computeTransits(
  natalPlanets: PlanetaryPosition[],
  ascVedicSignIndex: number,
  ascWesternLon: number,
  now = new Date()
): TransitSnapshot {
  const jd = toJulianDay(
    now.getUTCFullYear(),
    now.getUTCMonth() + 1,
    now.getUTCDate(),
    now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600
  );
  const ayanamsa = getLahiriAyanamsa(jd);
  const transitPlanets = computePlanetsAtJD(jd, ayanamsa, ascVedicSignIndex, ascWesternLon);

  const natalMoon = natalPlanets.find((p) => p.id === 'Moon')!;
  const tSaturn = transitPlanets.find((p) => p.id === 'Saturn')!;
  const tJupiter = transitPlanets.find((p) => p.id === 'Jupiter')!;

  const satFromMoon = ((tSaturn.siderealSignIndex - natalMoon.siderealSignIndex + 12) % 12) + 1;
  let sadeSatiPhase: TransitSnapshot['sadeSatiPhase'] = 'None';
  if (satFromMoon === 12) sadeSatiPhase = 'Rising (12th)';
  else if (satFromMoon === 1) sadeSatiPhase = 'Peak (1st)';
  else if (satFromMoon === 2) sadeSatiPhase = 'Setting (2nd)';

  const jupiterFromMoonHouse = ((tJupiter.siderealSignIndex - natalMoon.siderealSignIndex + 12) % 12) + 1;

  const activeTransitAspects: TransitSnapshot['activeTransitAspects'] = [];
  const keyTransits = transitPlanets.filter((p) =>
    ['Sun', 'Mars', 'Jupiter', 'Saturn', 'Rahu'].includes(p.id)
  );
  const keyNatals = natalPlanets.filter((p) =>
    ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].includes(p.id)
  );

  for (const tp of keyTransits) {
    for (const np of keyNatals) {
      const sep = angularSeparation(tp.siderealLongitude, np.siderealLongitude);
      for (const spec of MAJOR_ASPECTS) {
        const orb = Math.abs(sep - spec.angle);
        if (orb <= 4.0) {
          activeTransitAspects.push({
            transitPlanet: tp.id,
            natalPlanet: np.id,
            aspect: spec.type,
            orb: Math.round(orb * 100) / 100,
          });
          break;
        }
      }
    }
  }

  activeTransitAspects.sort((a, b) => a.orb - b.orb);

  return {
    timestampIso: now.toISOString(),
    julianDay: jd,
    ayanamsa,
    planets: transitPlanets,
    sadeSatiPhase,
    jupiterFromMoonHouse,
    activeTransitAspects: activeTransitAspects.slice(0, 12),
  };
}

function computeNavamsa(sidLon: number): { signIndex: number; degInDiv: number } {
  const norm = norm360(sidLon);
  const signIdx = Math.floor(norm / 30);
  const degInSign = norm - signIdx * 30;
  const partSpan = 30 / 9; // 3°20'
  const part = Math.min(8, Math.floor(degInSign / partSpan));
  const degInDiv = ((degInSign - part * partSpan) / partSpan) * 30;

  // Modality rule: Movable (0,3,6,9) starts same sign; Fixed (1,4,7,10) starts 9th; Dual (2,5,8,11) starts 5th
  const mod = signIdx % 3;
  const startSign = mod === 0 ? signIdx : mod === 1 ? (signIdx + 8) % 12 : (signIdx + 4) % 12;
  return { signIndex: (startSign + part) % 12, degInDiv };
}

function computeDashamsa(sidLon: number): { signIndex: number; degInDiv: number } {
  const norm = norm360(sidLon);
  const signIdx = Math.floor(norm / 30);
  const degInSign = norm - signIdx * 30;
  const partSpan = 3; // 30 / 10
  const part = Math.min(9, Math.floor(degInSign / partSpan));
  const degInDiv = ((degInSign - part * partSpan) / partSpan) * 30;

  // Parashara rule: Odd sign (0-based even index) starts same sign; Even sign (0-based odd index) starts 9th
  const isOddSign = signIdx % 2 === 0;
  const startSign = isOddSign ? signIdx : (signIdx + 8) % 12;
  return { signIndex: (startSign + part) % 12, degInDiv };
}

// Classical Brihat Parashara Hora Shastra (Ch. 6) 60 Shashtiamsha presiding deities
const SHASHTIAMSHA_DEITIES: ReadonlyArray<string> = [
  'Ghora', 'Rakshasa', 'Deva', 'Kubera', 'Yaksha', 'Kinnara',
  'Bhrashta', 'Kulaghna', 'Garala', 'Vahni', 'Maya', 'Purishaka',
  'Apampati', 'Marut', 'Kala', 'Sarpa', 'Amrita', 'Indu',
  'Mridu', 'Komala', 'Heramba', 'Brahma', 'Vishnu', 'Maheshwara',
  'Deva', 'Ardra', 'Kalinashana', 'Kshitisha', 'Kamalakara', 'Gulika',
  'Mrityu', 'Kala', 'Davagni', 'Ghora', 'Yama', 'Kantaka',
  'Sudha', 'Amrita', 'Purnachandra', 'Vishadagdha', 'Kulanasha', 'Vamshakshaya',
  'Utpata', 'Kala', 'Saumya', 'Komala', 'Shitala', 'Karaladamshtra',
  'Chandramukhi', 'Pravina', 'Kalapavaka', 'Dandayudha', 'Nirmala', 'Saumya',
  'Krura', 'Atishitala', 'Amrita', 'Payodhi', 'Bhramana', 'Chandrarekha',
];

function computeShashtiamsha(sidLon: number): {
  signIndex: number;
  degInDiv: number;
  shashtiamshaNumber: number;
  shashtiamshaDeity: string;
} {
  const norm = norm360(sidLon);
  const signIdx = Math.floor(norm / 30);
  const degInSign = norm - signIdx * 30;
  const partSpan = 0.5; // 30 / 60 = 0°30'
  const part = Math.min(59, Math.floor(degInSign / partSpan));
  const degInDiv = ((degInSign - part * partSpan) / partSpan) * 30;

  // Parashara D60 sign rule: advance `part` signs from the natal sign (mod 12)
  const outSignIndex = (signIdx + part) % 12;

  // Deity sequence runs forward in odd signs (0-based even index) and reverse in even signs
  const isOddSign = signIdx % 2 === 0;
  const deityIdx = isOddSign ? part : 59 - part;

  return {
    signIndex: outSignIndex,
    degInDiv,
    shashtiamshaNumber: part + 1,
    shashtiamshaDeity: SHASHTIAMSHA_DEITIES[deityIdx],
  };
}

interface DivisionalMapperResult {
  signIndex: number;
  degInDiv: number;
  shashtiamshaNumber?: number;
  shashtiamshaDeity?: string;
}

function buildDivisionalChart(
  type: 'D9' | 'D10' | 'D60',
  siderealAsc: number,
  planets: PlanetaryPosition[],
  d9Map?: Map<PlanetId, number>
): import('./types').DivisionalChart {
  const mapper: (sidLon: number) => DivisionalMapperResult =
    type === 'D9' ? computeNavamsa : type === 'D10' ? computeDashamsa : computeShashtiamsha;
  const ascRes = mapper(siderealAsc);
  const classical = planets.filter((p) => p.isClassicalVedic);

  const placements: import('./types').DivisionalPlacement[] = classical.map((p) => {
    const res = mapper(p.siderealLongitude);
    const house = ((res.signIndex - ascRes.signIndex + 12) % 12) + 1;
    const d9Sign = type === 'D9' ? res.signIndex : d9Map?.get(p.id);
    const d60Meta =
      type === 'D60' && res.shashtiamshaNumber !== undefined && res.shashtiamshaDeity !== undefined
        ? {
            shashtiamshaNumber: res.shashtiamshaNumber,
            shashtiamshaDeity: res.shashtiamshaDeity,
          }
        : {};

    return {
      id: p.id,
      symbol: p.symbol,
      sanskritName: p.sanskritName,
      signIndex: res.signIndex,
      signName: VEDIC_SIGNS[res.signIndex],
      house,
      degreeInDivision: res.degInDiv,
      retrograde: p.retrograde,
      isVargottama: d9Sign !== undefined && d9Sign === p.siderealSignIndex,
      ...d60Meta,
    };
  });

  const label =
    type === 'D9' ? 'D9 Navamsa' : type === 'D10' ? 'D10 Dashamsa' : 'D60 Shashtiamsha';
  const subtitle =
    type === 'D9'
      ? '9th harmonic · Inner strength, dignity & partnership chart'
      : type === 'D10'
      ? '10th harmonic · Career, authority & public karma chart'
      : '60th harmonic · Past karma & subtle planetary strength (0°30′ divisions)';

  return {
    type,
    label,
    subtitle,
    ascendantSignIndex: ascRes.signIndex,
    ascendantSignName: VEDIC_SIGNS[ascRes.signIndex],
    placements,
  };
}

export function computeBirthChart(profile: BirthProfile): ComputedChart {
  const julianDay = profileToJulianDay(profile);
  const ayanamsa = getLahiriAyanamsa(julianDay);
  const { lstDeg, tropicalAsc } = computeAscendant(julianDay, profile.latitude, profile.longitude);
  const siderealAsc = norm360(tropicalAsc - ayanamsa);

  const ascVedicSignIndex = Math.floor(siderealAsc / 30);
  const ascWesternSignIndex = Math.floor(tropicalAsc / 30);
  const ascNakIdx = Math.min(26, Math.floor(siderealAsc / (360 / 27)));
  const ascPada = Math.min(4, Math.floor((siderealAsc - ascNakIdx * (360 / 27)) / (360 / 108)) + 1);

  const planets = computePlanetsAtJD(julianDay, ayanamsa, ascVedicSignIndex, tropicalAsc);
  const moon = planets.find((p) => p.id === 'Moon')!;
  const sun = planets.find((p) => p.id === 'Sun')!;
  const aspects = computeAspects(planets);
  const yogas = detectYogas(planets, ascVedicSignIndex);
  const { dashas, currentMahadasha, currentAntardasha } = computeVimshottariDasha(
    profile,
    moon.siderealLongitude
  );
  const transits = computeTransits(planets, ascVedicSignIndex, tropicalAsc);

  const d9 = buildDivisionalChart('D9', siderealAsc, planets);
  const d9Map = new Map<PlanetId, number>(d9.placements.map((p) => [p.id, p.signIndex]));
  const d10 = buildDivisionalChart('D10', siderealAsc, planets, d9Map);
  const d60 = buildDivisionalChart('D60', siderealAsc, planets, d9Map);

  return {
    profile,
    julianDay,
    ayanamsa,
    localSiderealTimeDeg: lstDeg,
    tropicalAscendant: tropicalAsc,
    siderealAscendant: siderealAsc,
    ascendantVedicSign: VEDIC_SIGNS[ascVedicSignIndex],
    ascendantVedicSignIndex: ascVedicSignIndex,
    ascendantVedicDeg: siderealAsc - ascVedicSignIndex * 30,
    ascendantWesternSign: WESTERN_SIGNS[ascWesternSignIndex],
    ascendantWesternSignIndex: ascWesternSignIndex,
    ascendantWesternDeg: tropicalAsc - ascWesternSignIndex * 30,
    ascendantNakshatra: NAKSHATRAS[ascNakIdx].name,
    ascendantPada: ascPada,
    moonRashi: moon.siderealSign,
    moonNakshatra: `${moon.nakshatra} (Pada ${moon.pada})`,
    sunVedicSign: sun.siderealSign,
    sunWesternSign: sun.tropicalSign,
    planets,
    aspects,
    yogas,
    dashas,
    currentMahadasha,
    currentAntardasha,
    transits,
    d9,
    d10,
    d60,
  };
}

function isoDateToJD(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return toJulianDay(y, m, d, 12);
}

function jdToIsoDate(jd: number): string {
  const ms = (jd - 2440587.5) * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

function getSiderealLongitude(id: PlanetId, jd: number): { lon: number; retrograde: boolean } {
  const ay = getLahiriAyanamsa(jd);
  const trop = planetTropicalLon(id, jd);
  const tropPrev = planetTropicalLon(id, jd - 0.25);
  let delta = trop - tropPrev;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return {
    lon: norm360(trop - ay),
    retrograde: id === 'Rahu' || id === 'Ketu' ? true : delta < 0,
  };
}

const TRIGGER_ASPECTS: ReadonlyArray<{
  type: AspectInfo['type'];
  angle: number;
  threshold: number;
}> = [
  { type: 'Conjunction', angle: 0, threshold: 2.6 },
  { type: 'Opposition', angle: 180, threshold: 2.6 },
  { type: 'Trine', angle: 120, threshold: 2.4 },
  { type: 'Square', angle: 90, threshold: 2.4 },
  { type: 'Sextile', angle: 60, threshold: 2.0 },
];

/**
 * Scan real planetary transits across a specific Mahadasha/Antardasha sub-period window
 * to identify exact aspect passes (including retrograde triple passes) and Sidereal sign ingresses.
 */
export function computeAntardashaTriggers(
  chart: ComputedChart,
  mahadashaLord: PlanetId,
  subPeriod: AntardashaPeriod
): import('./types').DashaTransitTrigger[] {
  const startJD = isoDateToJD(subPeriod.startDate);
  const endJD = isoDateToJD(subPeriod.endDate);
  const spanDays = Math.max(1, Math.round(endJD - startJD));
  const stepDays = spanDays <= 450 ? 2 : 3;

  const nowDate = new Date();
  const todayJD = toJulianDay(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth() + 1,
    nowDate.getUTCDate(),
    12
  );

  const byId = Object.fromEntries(chart.planets.map((p) => [p.id, p])) as Record<PlanetId, PlanetaryPosition>;
  const targets: Array<{
    planet: PlanetId;
    role: 'Antardasha Lord' | 'Mahadasha Lord' | 'Natal Moon';
    lon: number;
    signIdx: number;
  }> = [
    {
      planet: subPeriod.lord,
      role: 'Antardasha Lord',
      lon: byId[subPeriod.lord].siderealLongitude,
      signIdx: byId[subPeriod.lord].siderealSignIndex,
    },
  ];
  if (mahadashaLord !== subPeriod.lord) {
    targets.push({
      planet: mahadashaLord,
      role: 'Mahadasha Lord',
      lon: byId[mahadashaLord].siderealLongitude,
      signIdx: byId[mahadashaLord].siderealSignIndex,
    });
  }
  if (subPeriod.lord !== 'Moon' && mahadashaLord !== 'Moon') {
    targets.push({
      planet: 'Moon',
      role: 'Natal Moon',
      lon: byId.Moon.siderealLongitude,
      signIdx: byId.Moon.siderealSignIndex,
    });
  }

  const transitBodies: Array<'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu' | 'Mars'> = [
    'Jupiter',
    'Saturn',
    'Rahu',
    'Ketu',
  ];
  if (subPeriod.lord === 'Mars' || mahadashaLord === 'Mars' || spanDays <= 380) {
    transitBodies.push('Mars');
  }

  const triggers: import('./types').DashaTransitTrigger[] = [];
  const sampleCount = Math.floor(spanDays / stepDays) + 1;

  for (const body of transitBodies) {
    const jds: number[] = [];
    const lons: number[] = [];
    const retros: boolean[] = [];

    for (let s = 0; s < sampleCount; s++) {
      const jd = Math.min(endJD, startJD + s * stepDays);
      const pos = getSiderealLongitude(body, jd);
      jds.push(jd);
      lons.push(pos.lon);
      retros.push(pos.retrograde);
    }

    // 1. Sidereal Sign Ingresses (for Saturn, Jupiter, Rahu, Ketu)
    if (body !== 'Mars') {
      for (let i = 1; i < jds.length; i++) {
        const prevSign = Math.floor(lons[i - 1] / 30);
        const curSign = Math.floor(lons[i] / 30);
        if (prevSign !== curSign) {
          // Refine exact day
          let bestJD = jds[i];
          for (let d = jds[i - 1]; d <= jds[i]; d += 1) {
            if (Math.floor(getSiderealLongitude(body, d).lon / 30) === curSign) {
              bestJD = d;
              break;
            }
          }
          const houseFromAsc = ((curSign - chart.ascendantVedicSignIndex + 12) % 12) + 1;
          const matchesTarget = targets.find((t) => t.signIdx === curSign);
          const isAscSign = curSign === chart.ascendantVedicSignIndex;
          const signShort = VEDIC_SIGNS[curSign].split(' ')[0];
          const daysFromToday = Math.round(bestJD - todayJD);
          const status = Math.abs(daysFromToday) <= 14 ? 'active' : daysFromToday < 0 ? 'passed' : 'upcoming';
          const significance: 'High' | 'Moderate' =
            body === 'Saturn' || body === 'Jupiter' || Boolean(matchesTarget) || isAscSign
              ? 'High'
              : 'Moderate';

          triggers.push({
            id: `ing-${body}-${curSign}-${Math.round(bestJD)}`,
            date: jdToIsoDate(bestJD),
            transitPlanet: body,
            eventType: 'Sign Ingress',
            aspect: 'Ingress',
            targetPlanet: matchesTarget?.planet,
            targetRole: matchesTarget ? matchesTarget.role : isAscSign ? 'Ascendant' : undefined,
            signName: VEDIC_SIGNS[curSign],
            houseFromAsc,
            orbDeg: 0,
            retrograde: retros[i],
            significance,
            status,
            daysFromToday,
            summary: matchesTarget
              ? `${body} enters ${signShort} (H${houseFromAsc}, natal ${matchesTarget.planet} · ${matchesTarget.role})`
              : isAscSign
              ? `${body} enters ${signShort} (natal Lagna / 1st house)`
              : `${body} enters ${signShort} (House ${houseFromAsc} from Lagna)`,
          });
        }
      }
    }

    // 2. Exact Aspect Passes (local minima inside threshold)
    for (const target of targets) {
      // Avoid noisy Mars self/Moon sextiles unless Antardasha lord
      const allowAspectTypes =
        body === 'Mars'
          ? TRIGGER_ASPECTS.filter((a) => ['Conjunction', 'Opposition', 'Square'].includes(a.type))
          : TRIGGER_ASPECTS;

      for (const spec of allowAspectTypes) {
        let inWindow = false;
        let minOrb = 999;
        let minIdx = -1;

        const flushWindow = () => {
          if (!inWindow || minIdx < 0) return;
          // Refine minimum to ~0.25-day precision around minIdx
          let refinedJD = jds[minIdx];
          let refinedOrb = minOrb;
          const lo = Math.max(startJD, jds[minIdx] - stepDays);
          const hi = Math.min(endJD, jds[minIdx] + stepDays);
          for (let jd = lo; jd <= hi; jd += 0.25) {
            const cur = getSiderealLongitude(body, jd);
            const orb = Math.abs(angularSeparation(cur.lon, target.lon) - spec.angle);
            if (orb < refinedOrb) {
              refinedOrb = orb;
              refinedJD = jd;
            }
          }

          if (refinedOrb <= 1.25) {
            const finalPos = getSiderealLongitude(body, refinedJD);
            const daysFromToday = Math.round(refinedJD - todayJD);
            const activeHalfWin = body === 'Mars' ? 5 : 16;
            const status =
              Math.abs(daysFromToday) <= activeHalfWin ? 'active' : daysFromToday < 0 ? 'passed' : 'upcoming';
            const highImpact =
              (target.role === 'Antardasha Lord' &&
                ['Conjunction', 'Opposition', 'Square', 'Trine'].includes(spec.type)) ||
              ((body === 'Saturn' || body === 'Jupiter') &&
                ['Conjunction', 'Opposition'].includes(spec.type));

            triggers.push({
              id: `asp-${body}-${spec.type}-${target.planet}-${Math.round(refinedJD)}`,
              date: jdToIsoDate(refinedJD),
              transitPlanet: body,
              eventType: 'Exact Aspect',
              aspect: spec.type,
              targetPlanet: target.planet,
              targetRole: target.role,
              orbDeg: Math.round(refinedOrb * 100) / 100,
              retrograde: finalPos.retrograde,
              significance: highImpact ? 'High' : 'Moderate',
              status,
              daysFromToday,
              summary: `Transit ${body}${finalPos.retrograde && body !== 'Rahu' && body !== 'Ketu' ? ' (R)' : ''} ${spec.type.toLowerCase()} natal ${target.planet} (${target.role})`,
            });
          }

          inWindow = false;
          minOrb = 999;
          minIdx = -1;
        };

        for (let i = 0; i < jds.length; i++) {
          const orb = Math.abs(angularSeparation(lons[i], target.lon) - spec.angle);
          if (orb <= spec.threshold) {
            if (!inWindow) {
              inWindow = true;
              minOrb = orb;
              minIdx = i;
            } else if (orb < minOrb) {
              minOrb = orb;
              minIdx = i;
            }
          } else if (inWindow) {
            flushWindow();
          }
        }
        flushWindow();
      }
    }
  }

  // Deduplicate any triggers within 5 days for same planet + target + eventType
  triggers.sort((a, b) => a.date.localeCompare(b.date) || a.orbDeg - b.orbDeg);
  const deduped: import('./types').DashaTransitTrigger[] = [];
  for (const t of triggers) {
    const dup = deduped.find(
      (x) =>
        x.transitPlanet === t.transitPlanet &&
        x.eventType === t.eventType &&
        x.aspect === t.aspect &&
        x.targetPlanet === t.targetPlanet &&
        Math.abs(isoDateToJD(x.date) - isoDateToJD(t.date)) < 6
    );
    if (!dup) deduped.push(t);
  }

  return deduped;
}
