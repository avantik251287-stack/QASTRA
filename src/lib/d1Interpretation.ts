import { SIGN_RULER, VEDIC_SIGNS } from './ephemeris';
import type { ComputedChart, PlanetId, PlanetaryPosition } from './types';

export interface HouseInterpretation {
  house: number;
  title: string;
  domain: string;
  signName: string;
  lord: PlanetId;
  lordHouse: number;
  lordSign: string;
  occupants: PlanetId[];
  reading: string;
}

export interface PlanetDeepNote {
  id: PlanetId;
  headline: string;
  dignityNote: string;
  houseNote: string;
  vargaNote: string;
}

const HOUSE_META: ReadonlyArray<{ title: string; domain: string }> = [
  { title: '1st · Tanu Bhava', domain: 'Self, vitality, demeanor & primary direction' },
  { title: '2nd · Dhana Bhava', domain: 'Resources, family lineage, speech & savings' },
  { title: '3rd · Sahaja Bhava', domain: 'Initiative, skills, siblings & short journeys' },
  { title: '4th · Sukha Bhava', domain: 'Home, property, mother & emotional anchor' },
  { title: '5th · Putra Bhava', domain: 'Creativity, intellect, learning & speculation' },
  { title: '6th · Ari Bhava', domain: 'Service, routines, health resilience & obstacles' },
  { title: '7th · Kalatra Bhava', domain: 'Marriage, partnerships & public exchanges' },
  { title: '8th · Randhra Bhava', domain: 'Transformation, research, longevity & shared assets' },
  { title: '9th · Dharma Bhava', domain: 'Wisdom, mentors, higher learning & fortune' },
  { title: '10th · Karma Bhava', domain: 'Career, public authority, contribution & status' },
  { title: '11th · Labha Bhava', domain: 'Gains, networks, aspirations & collective reach' },
  { title: '12th · Vyaya Bhava', domain: 'Solitude, release, foreign links & spiritual rest' },
];

const PLANET_THEMES: Record<PlanetId, string> = {
  Sun: 'authority, purpose, visibility, and vitality',
  Moon: 'emotional tone, perception, habits, and adaptability',
  Mars: 'drive, execution, boundary-setting, and technical grit',
  Mercury: 'analysis, speech, writing, commerce, and pattern recognition',
  Jupiter: 'counsel, expansion, ethics, teaching, and long-horizon growth',
  Venus: 'harmony, aesthetics, relational grace, comfort, and value',
  Saturn: 'structure, endurance, accountability, time, and steady craft',
  Rahu: 'unconventional ambition, amplification, innovation, and restlessness',
  Ketu: 'detachment, distillation, intuition, research, and inward focus',
  Uranus: 'disruption and originality',
  Neptune: 'imagination and dissolution',
  Pluto: 'intensity and renewal',
};

const LAGNA_TEMPERAMENTS: Record<number, string> = {
  0: 'Aries Lagna channels life energy through direct initiation, speed, and self-started challenges.',
  1: 'Taurus Lagna favors tangible stability, patience, sensory discernment, and steady compounding.',
  2: 'Gemini Lagna emphasizes curiosity, synthesis, dialogue, and agility across multiple domains.',
  3: 'Cancer Lagna centers on empathy, protective instincts, memory, and cyclic emotional intelligence.',
  4: 'Leo Lagna seeks clear creative authorship, dignity, visible leadership, and principled expression.',
  5: 'Virgo Lagna excels at precision, refinement, problem-solving, and structured service.',
  6: 'Libra Lagna navigates through balance, fairness, negotiation, and relational awareness.',
  7: 'Scorpio Lagna prefers depth, psychological clarity, resilience, and quiet strategic focus.',
  8: 'Sagittarius Lagna orients toward overarching frameworks, exploration, teaching, and ethical ideals.',
  9: 'Capricorn Lagna builds through discipline, institutional craft, pragmatism, and long-range planning.',
  10: 'Aquarius Lagna leans toward systems thinking, community architecture, and independent reform.',
  11: 'Pisces Lagna integrates intuition, compassion, symbolism, and fluid creative imagination.',
};

const LORD_HOUSE_NOTE: Record<string, string> = {
  kendra: 'sitting in an angular (Kendra) house — giving visible, actionable momentum',
  trikona: 'sitting in a trinal (Trikona) house — classically supporting skill, grace, and continuity',
  dusthana: 'sitting in a Trik (6/8/12) house — asking for resilience, service, or inward pacing',
  other: 'operating through secondary effort and steady social/material development',
};

function houseBucket(house: number): keyof typeof LORD_HOUSE_NOTE {
  if ([1, 4, 7, 10].includes(house)) return 'kendra';
  if ([5, 9].includes(house)) return 'trikona';
  if ([6, 8, 12].includes(house)) return 'dusthana';
  return 'other';
}

export function buildLagnaSummary(chart: ComputedChart): {
  lagnaSign: string;
  lagnaLord: PlanetId;
  lordPlacement: PlanetaryPosition | undefined;
  paragraphs: string[];
} {
  const lagnaIdx = chart.ascendantVedicSignIndex;
  const lagnaSign = VEDIC_SIGNS[lagnaIdx];
  const lagnaLord = SIGN_RULER[lagnaIdx];
  const lordPlacement = chart.planets.find((p) => p.id === lagnaLord);
  const moon = chart.planets.find((p) => p.id === 'Moon');
  const presentYogas = chart.yogas.filter((y) => y.present).map((y) => y.name);

  const p1 = LAGNA_TEMPERAMENTS[lagnaIdx] ?? '';
  const p2 = lordPlacement
    ? `Your Lagna lord ${lagnaLord} sits in ${lordPlacement.siderealSign.split(' ')[0]} in House ${lordPlacement.vedicHouse} (${lordPlacement.dignityVedic}${lordPlacement.retrograde ? ', retrograde' : ''}), ${LORD_HOUSE_NOTE[houseBucket(lordPlacement.vedicHouse)]}. Classically (BPHS Ch. 24), this directs your core effort toward ${HOUSE_META[lordPlacement.vedicHouse - 1].domain.toLowerCase()}.`
    : '';
  const p3 = moon
    ? `Emotionally and perceptually, Moon in ${moon.siderealSign.split(' ')[0]} (${moon.nakshatra} Pada ${moon.pada}, House ${moon.vedicHouse}) colors how you process daily events${
        presentYogas.length > 0
          ? `, while active yogas (${presentYogas.slice(0, 3).join(', ')}) add repeating structural themes.`
          : '.'
      }`
    : '';

  return {
    lagnaSign,
    lagnaLord,
    lordPlacement,
    paragraphs: [p1, p2, p3].filter(Boolean),
  };
}

export function buildAllHouseInterpretations(chart: ComputedChart): HouseInterpretation[] {
  const lagnaIdx = chart.ascendantVedicSignIndex;
  const classical = chart.planets.filter((p) => p.isClassicalVedic);

  return HOUSE_META.map((meta, offset) => {
    const house = offset + 1;
    const signIdx = (lagnaIdx + offset) % 12;
    const signName = VEDIC_SIGNS[signIdx];
    const lord = SIGN_RULER[signIdx];
    const lordPlanet = classical.find((p) => p.id === lord);
    const occupants = classical.filter((p) => p.vedicHouse === house).map((p) => p.id);

    const occPart =
      occupants.length > 0
        ? `Occupied by ${occupants.join(', ')}, emphasizing direct lived activity in this sphere.`
        : 'Unoccupied in D1 — results flow chiefly through its house lord, aspects, and active Dasha periods.';
    const lordPart = lordPlanet
      ? `Its lord ${lord} occupies House ${lordPlanet.vedicHouse} (${lordPlanet.siderealSign.split(' ')[0]}, ${lordPlanet.dignityVedic}), linking ${meta.domain.split(',')[0].toLowerCase()} with ${HOUSE_META[lordPlanet.vedicHouse - 1].domain.split(',')[0].toLowerCase()}.`
      : '';

    return {
      house,
      title: meta.title,
      domain: meta.domain,
      signName,
      lord,
      lordHouse: lordPlanet?.vedicHouse ?? house,
      lordSign: lordPlanet?.siderealSign.split(' ')[0] ?? signName.split(' ')[0],
      occupants,
      reading: `${occPart} ${lordPart}`.trim(),
    };
  });
}

export function buildPlanetDeepNote(chart: ComputedChart, planetId: string): PlanetDeepNote | null {
  const p = chart.planets.find((item) => item.id === planetId && item.isClassicalVedic);
  if (!p) return null;

  const d9p = chart.d9.placements.find((item) => item.id === p.id);
  const d10p = chart.d10.placements.find((item) => item.id === p.id);
  const d60p = chart.d60.placements.find((item) => item.id === p.id);

  const dignityDesc =
    p.dignityVedic === 'Exalted'
      ? 'Exalted (Uchcha) — traditionally expresses its themes with maximum clarity and lift.'
      : p.dignityVedic === 'Own Sign'
      ? 'Own sign (Swakshetra) — grounded, reliable, and self-consistent.'
      : p.dignityVedic === 'Debilitated'
      ? 'Debilitated (Neecha) — invites checking D9 strength and practical adaptation rather than assuming weakness.'
      : 'Neutral sign — results depend closely on house lordship, aspects, and divisional coherence.';

  const vargaParts: string[] = [];
  if (d9p) {
    vargaParts.push(
      `D9 ${d9p.signName.split(' ')[0]} H${d9p.house}${d9p.isVargottama ? ' (Vargottama — steady D1/D9 alignment)' : ''}`
    );
  }
  if (d10p) vargaParts.push(`D10 ${d10p.signName.split(' ')[0]} H${d10p.house}`);
  if (d60p) {
    vargaParts.push(
      `D60 ${d60p.signName.split(' ')[0]} H${d60p.house} (${d60p.shashtiamshaDeity ?? '—'} #${d60p.shashtiamshaNumber ?? '—'})`
    );
  }

  return {
    id: p.id,
    headline: `${p.id} (${p.sanskritName}) in ${p.siderealSign.split(' ')[0]} · House ${p.vedicHouse} · ${p.nakshatra} P${p.pada}`,
    dignityNote: `${dignityDesc} ${p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu' ? 'Retrograde motion classically intensifies inward revision.' : ''}`.trim(),
    houseNote: `Governs ${PLANET_THEMES[p.id]} and directs them into ${HOUSE_META[p.vedicHouse - 1].domain.toLowerCase()}.`,
    vargaNote: `Divisional alignment: ${vargaParts.join(' · ')}.`,
  };
}
