import {
  NAKSHATRAS,
  WESTERN_SIGNS,
  VEDIC_SIGNS,
  computeAscendant,
  getLahiriAyanamsa,
  norm360,
  toJulianDay,
} from './ephemeris';
import type { BirthProfile, PlanetId } from './types';

export const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya',
] as const;

export const NITYA_YOGAS = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata',
  'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan', 'Parigha',
  'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
] as const;

const MOVABLE_KARANAS = [
  'Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti (Bhadra)',
] as const;

const VARA_NAMES: ReadonlyArray<{ eng: string; sanskrit: string; lord: PlanetId }> = [
  { eng: 'Sunday', sanskrit: 'Ravivara', lord: 'Sun' },
  { eng: 'Monday', sanskrit: 'Somavara', lord: 'Moon' },
  { eng: 'Tuesday', sanskrit: 'Mangalavara', lord: 'Mars' },
  { eng: 'Wednesday', sanskrit: 'Budhavara', lord: 'Mercury' },
  { eng: 'Thursday', sanskrit: 'Guruvara', lord: 'Jupiter' },
  { eng: 'Friday', sanskrit: 'Shukravara', lord: 'Venus' },
  { eng: 'Saturday', sanskrit: 'Shanivara', lord: 'Saturn' },
];

// Classical Chaldean descending speed order for planetary hours (Hora)
const CHALDEAN_ORDER: PlanetId[] = [
  'Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon',
];

export const CHINESE_ANIMALS = [
  'Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake',
  'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig',
] as const;

export const CHINESE_STEMS: ReadonlyArray<{
  element: 'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water';
  polarity: 'Yang' | 'Yin';
  stem: string;
}> = [
  { element: 'Wood', polarity: 'Yang', stem: 'Jia' },
  { element: 'Wood', polarity: 'Yin', stem: 'Yi' },
  { element: 'Fire', polarity: 'Yang', stem: 'Bing' },
  { element: 'Fire', polarity: 'Yin', stem: 'Ding' },
  { element: 'Earth', polarity: 'Yang', stem: 'Wu' },
  { element: 'Earth', polarity: 'Yin', stem: 'Ji' },
  { element: 'Metal', polarity: 'Yang', stem: 'Geng' },
  { element: 'Metal', polarity: 'Yin', stem: 'Xin' },
  { element: 'Water', polarity: 'Yang', stem: 'Ren' },
  { element: 'Water', polarity: 'Yin', stem: 'Gui' },
];

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function approxSunMoonTropical(jd: number): { sunLon: number; moonLon: number } {
  const d = jd - 2451543.5;
  const T = (jd - 2451545.0) / 36525.0;

  // Sun longitude
  const w = norm360(282.9404 + 4.70935e-5 * d);
  const e = 0.016709 - 1.151e-9 * d;
  const M = norm360(356.047 + 0.9856002585 * d) * DEG2RAD;
  let E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
  for (let i = 0; i < 4; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const v = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(E), Math.cos(E) - e) * RAD2DEG;
  const sunLon = norm360(v + w);

  // Moon longitude (main Meeus terms)
  const L0 = norm360(218.3164477 + 481267.88123421 * T);
  const D = norm360(297.8501921 + 445267.1114034 * T) * DEG2RAD;
  const Ms = norm360(357.5291092 + 35999.0502909 * T) * DEG2RAD;
  const Mm = norm360(134.9633964 + 477198.8675055 * T) * DEG2RAD;
  const F = norm360(93.272095 + 483202.0175233 * T) * DEG2RAD;
  const moonLon = norm360(
    L0 +
      6.288774 * Math.sin(Mm) +
      1.274027 * Math.sin(2 * D - Mm) +
      0.658314 * Math.sin(2 * D) +
      0.213618 * Math.sin(2 * Mm) -
      0.185116 * Math.sin(Ms) -
      0.114332 * Math.sin(2 * F)
  );

  return { sunLon, moonLon };
}

export interface PanchangSnapshot {
  dateLabel: string;
  timeLabel: string;
  julianDay: number;
  ayanamsa: number;
  sunTropicalSign: string;
  sunTropicalDeg: number;
  sunSiderealSign: string;
  sunSiderealDeg: number;
  nextIngressSign: string;
  degreesToIngress: number;
  moonPhaseName: string;
  moonIlluminationPct: number;
  paksha: 'Shukla (Waxing)' | 'Krishna (Waning)';
  tithiNumber: number;
  tithiName: string;
  tithiProgressPct: number;
  vara: { eng: string; sanskrit: string; lord: PlanetId };
  nakshatra: string;
  nakshatraPada: number;
  nakshatraLord: PlanetId;
  yoga: string;
  karana: string;
  horaLord: PlanetId;
  ascendantTropical: string;
  ascendantSidereal: string;
  sect: 'Diurnal (Day Chart)' | 'Nocturnal (Night Chart)';
  muhurtaNote: string;
  hasBhadra: boolean;
}

export interface ChineseZodiacProfile {
  solarYear: number;
  animal: string;
  element: 'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water';
  polarity: 'Yang' | 'Yin';
  stem: string;
  hourAnimal: string;
  summary: string;
}

function getMoonPhaseName(elongationDeg: number): string {
  if (elongationDeg < 22.5 || elongationDeg >= 337.5) return 'New Moon';
  if (elongationDeg < 67.5) return 'Waxing Crescent';
  if (elongationDeg < 112.5) return 'First Quarter';
  if (elongationDeg < 157.5) return 'Waxing Gibbous';
  if (elongationDeg < 202.5) return 'Full Moon';
  if (elongationDeg < 247.5) return 'Waning Gibbous';
  if (elongationDeg < 292.5) return 'Last Quarter';
  return 'Waning Crescent';
}

function getKaranaName(halfTithiIndex: number): string {
  // 0..59 across lunar month
  if (halfTithiIndex === 0) return 'Kimstughna';
  if (halfTithiIndex >= 57) {
    if (halfTithiIndex === 57) return 'Shakuni';
    if (halfTithiIndex === 58) return 'Chatushpada';
    return 'Naga';
  }
  return MOVABLE_KARANAS[(halfTithiIndex - 1) % 7];
}

/**
 * Compute full Vedic Panchang + Hellenistic Sect + Planetary Hour (Hora) for any local date & time.
 */
export function computePanchangMoment(
  dateStr: string,
  timeStr: string,
  latitude: number,
  longitude: number,
  tzOffsetHours: number
): PanchangSnapshot {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const localHours = hh + mm / 60;
  const utcHours = localHours - tzOffsetHours;
  const jd = toJulianDay(y, m, d, utcHours);
  const ayanamsa = getLahiriAyanamsa(jd);
  const { sunLon, moonLon } = approxSunMoonTropical(jd);
  const sunSid = norm360(sunLon - ayanamsa);
  const moonSid = norm360(moonLon - ayanamsa);

  const elongation = norm360(moonLon - sunLon);
  const tithiIdx = Math.floor(elongation / 12); // 0..29
  const tithiProgressPct = Math.round(((elongation % 12) / 12) * 100);
  const paksha: PanchangSnapshot['paksha'] =
    tithiIdx < 15 ? 'Shukla (Waxing)' : 'Krishna (Waning)';
  const tithiName = TITHI_NAMES[tithiIdx] ?? 'Pratipada';

  const halfTithiIdx = Math.floor(elongation / 6);
  const karana = getKaranaName(halfTithiIdx);
  const hasBhadra = karana.startsWith('Vishti');

  const nakIdx = Math.min(26, Math.floor(moonSid / (360 / 27)));
  const pada = Math.min(4, Math.floor((moonSid - nakIdx * (360 / 27)) / (360 / 108)) + 1);
  const yogaIdx = Math.min(26, Math.floor(norm360(sunSid + moonSid) / (360 / 27)));

  const weekdayIdx = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const vara = VARA_NAMES[weekdayIdx];

  // Planetary Hora (starting from ~06:00 local sunrise approximation)
  const dayStartLordIdx = CHALDEAN_ORDER.indexOf(vara.lord);
  const hoursSinceSunrise = Math.floor(norm360((localHours - 6) * 15) / 15);
  const horaLord = CHALDEAN_ORDER[(dayStartLordIdx + hoursSinceSunrise) % 7];

  const { tropicalAsc } = computeAscendant(jd, latitude, longitude);
  const siderealAsc = norm360(tropicalAsc - ayanamsa);

  // Hellenistic diurnal/nocturnal sect check (Sun above horizon ≈ 06:00..18:00 local or Sun arc)
  const sunHouseDiff = norm360(sunLon - tropicalAsc);
  const isDiurnal = sunHouseDiff >= 180;
  const sect: PanchangSnapshot['sect'] = isDiurnal
    ? 'Diurnal (Day Chart)'
    : 'Nocturnal (Night Chart)';

  const sunTropIdx = Math.floor(sunLon / 30);
  const sunSidIdx = Math.floor(sunSid / 30);
  const nextIngressSign = WESTERN_SIGNS[(sunTropIdx + 1) % 12];
  const degreesToIngress = Math.round((30 - (sunLon % 30)) * 100) / 100;
  const moonIlluminationPct = Math.round(((1 - Math.cos(elongation * DEG2RAD)) / 2) * 100);

  let muhurtaNote = 'Neutral timing window — pair with practical due diligence.';
  if (hasBhadra) {
    muhurtaNote = 'Vishti (Bhadra) Karana active — traditionally avoided for initiating new launches or contracts.';
  } else if ([1, 2, 4, 6, 9, 10, 12].includes(tithiIdx) && !hasBhadra) {
    muhurtaNote = `${paksha.split(' ')[0]} ${tithiName} with ${karana} — generally supportive classical electional window.`;
  } else if (tithiIdx === 14 || tithiIdx === 29) {
    muhurtaNote = `${tithiName} junction — traditionally used for reflection, closure, and planning rather than launches.`;
  }

  return {
    dateLabel: dateStr,
    timeLabel: timeStr,
    julianDay: jd,
    ayanamsa,
    sunTropicalSign: WESTERN_SIGNS[sunTropIdx],
    sunTropicalDeg: sunLon - sunTropIdx * 30,
    sunSiderealSign: VEDIC_SIGNS[sunSidIdx],
    sunSiderealDeg: sunSid - sunSidIdx * 30,
    nextIngressSign,
    degreesToIngress,
    moonPhaseName: getMoonPhaseName(elongation),
    moonIlluminationPct,
    paksha,
    tithiNumber: (tithiIdx % 15) + 1,
    tithiName,
    tithiProgressPct,
    vara,
    nakshatra: NAKSHATRAS[nakIdx].name,
    nakshatraPada: pada,
    nakshatraLord: NAKSHATRAS[nakIdx].lord,
    yoga: NITYA_YOGAS[yogaIdx],
    karana,
    horaLord,
    ascendantTropical: WESTERN_SIGNS[Math.floor(tropicalAsc / 30)],
    ascendantSidereal: VEDIC_SIGNS[Math.floor(siderealAsc / 30)],
    sect,
    muhurtaNote,
    hasBhadra,
  };
}

/**
 * Compute Chinese Gan-Zhi Year Pillar (Li Chun ~Feb 4 solar boundary) and Hour Animal.
 */
export function computeChineseZodiac(profile: BirthProfile): ChineseZodiacProfile {
  const [y, m, d] = profile.date.split('-').map(Number);
  const [hh] = profile.time.split(':').map(Number);

  // Solar BaZi year begins at Li Chun (~Feb 4)
  const solarYear = m < 2 || (m === 2 && d < 4) ? y - 1 : y;
  const animalIdx = ((solarYear - 4) % 12 + 12) % 12;
  const stemIdx = ((solarYear - 4) % 10 + 10) % 10;

  // Traditional 2-hour Shi-Chen watch (23:00-00:59 = Rat, 01:00-02:59 = Ox, ...)
  const hourBranchIdx = Math.floor(((hh + 1) % 24) / 2);
  const stemMeta = CHINESE_STEMS[stemIdx];
  const animal = CHINESE_ANIMALS[animalIdx];
  const hourAnimal = CHINESE_ANIMALS[hourBranchIdx];

  return {
    solarYear,
    animal,
    element: stemMeta.element,
    polarity: stemMeta.polarity,
    stem: stemMeta.stem,
    hourAnimal,
    summary: `${stemMeta.polarity} ${stemMeta.element} ${animal} (${stemMeta.stem}-${animal}) · Hour of the ${hourAnimal}`,
  };
}
