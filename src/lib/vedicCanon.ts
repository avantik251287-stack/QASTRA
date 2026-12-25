import type { ComputedChart, ReportLanguage } from './types';

export type AssistantLensId = 'balanced' | 'bphs' | 'phaladeepika' | 'jaimini' | 'upaya';

export interface AssistantLens {
  id: AssistantLensId;
  labelEn: string;
  labelHi: string;
  descEn: string;
  descHi: string;
  texts: string[];
}

export interface ClassicalReference {
  id: string;
  source: string;
  chapter: string;
  topic: string;
  principle: string;
  chartLink: string;
}

export const ASSISTANT_LENSES: ReadonlyArray<AssistantLens> = [
  {
    id: 'balanced',
    labelEn: 'Balanced Jyotish',
    labelHi: 'संतुलित ज्योतिष',
    descEn: 'Synthesizes classical texts with active D1/D9/D10, Dasha, transits, and practical framing.',
    descHi: 'शास्त्रीय सिद्धांतों को D1/D9/D10, दशा, गोचर और व्यावहारिक दृष्टिकोण के साथ जोड़ता है।',
    texts: ['BPHS', 'Phaladeepika', 'Saravali', 'Uttara Kalamrita'],
  },
  {
    id: 'bphs',
    labelEn: 'Parashari (BPHS)',
    labelHi: 'पाराशरी (बृहत् पाराशर)',
    descEn: 'Emphasizes Lagna lord, Bhava lords, Shadbala-style dignity, Yogas, and Vimshottari Dasha.',
    descHi: 'लग्नेश, भावेश, ग्रह बल/अवस्था, योग और विंशोत्तरी दशा पर केंद्रित।',
    texts: ['Brihat Parashara Hora Shastra'],
  },
  {
    id: 'phaladeepika',
    labelEn: 'Phaladeepika & Yogas',
    labelHi: 'फलदीपिका एवं योग',
    descEn: 'Focuses on classical Yogas, Pancha Mahapurusha, Gochara transit results, and Ashtakavarga logic.',
    descHi: 'शास्त्रीय योग, पंच महापुरुष योग और गोचर फल सिद्धांतों पर केंद्रित।',
    texts: ['Phaladeepika', 'Saravali', 'Brihat Jataka'],
  },
  {
    id: 'jaimini',
    labelEn: 'D9/D10 & Divisional',
    labelHi: 'नवांश / दशांश (वर्ग)',
    descEn: 'Deep-dives into Vargottama dignity, Navamsa (D9) dharma/partnerships, and Dashamsa (D10) karma.',
    descHi: 'वर्गोत्तम ग्रह, नवांश (D9) धर्म/विवाह और दशांश (D10) करियर विश्लेषण।',
    texts: ['Jaimini Sutras', 'BPHS (Varga Ch. 6-7)', 'Uttara Kalamrita'],
  },
  {
    id: 'upaya',
    labelEn: 'Upaya & Remedies',
    labelHi: 'उपाय एवं साधना',
    descEn: 'Pairs traditional non-superstitious Vedic remedies (habits, timing, charity, mantra) with concrete action.',
    descHi: 'पारंपरिक सात्विक उपायों (दिनचर्या, दान, मंत्र, समय) को व्यावहारिक कदमों से जोड़ता है।',
    texts: ['BPHS (Shanti Chapters)', 'Phaladeepika (Ch. 26)'],
  },
];

const SIGN_LORDS: Record<number, string> = {
  0: 'Mars',
  1: 'Venus',
  2: 'Mercury',
  3: 'Moon',
  4: 'Sun',
  5: 'Mercury',
  6: 'Venus',
  7: 'Mars',
  8: 'Jupiter',
  9: 'Saturn',
  10: 'Saturn',
  11: 'Jupiter',
};

const TOPIC_RULES: Array<{
  id: string;
  keywords: RegExp;
  source: string;
  chapter: string;
  topic: string;
  principle: string;
  houses: number[];
}> = [
  {
    id: 'career-karma',
    keywords: /\b(career|job|work|business|promotion|status|profession|boss|karma|d10|dashamsa|करियर|नौकरी|व्यवसाय|व्यापार|पद|दशांश)\b/i,
    source: 'Brihat Parashara Hora Shastra',
    chapter: 'Ch. 21 & Ch. 6 (Dashamsa)',
    topic: '10th Bhava & D10 Karma',
    principle:
      'Strength of the 10th house, 10th lord, planets in the 10th, and the D10 Dashamsa Lagna reveal professional trajectory, authority, and public reputation during supporting Dasha periods.',
    houses: [10, 6, 11],
  },
  {
    id: 'marriage-partners',
    keywords: /\b(marriage|wife|husband|partner|spouse|love|relationship|wedding|d9|navamsa|विवाह|शादी|जीवनसाथी|रिश्ता|नवांश|साझेदारी)\b/i,
    source: 'Phaladeepika',
    chapter: 'Ch. 10 (Kalatra Bhava)',
    topic: '7th Bhava, Venus/Jupiter & D9',
    principle:
      'Marital harmony and partnership stability are judged jointly from the 7th house/lord, Venus (for men) or Jupiter (for women) as natural karaka, and affliction-free placement in the D9 Navamsa.',
    houses: [7, 2, 11],
  },
  {
    id: 'wealth-property',
    keywords: /\b(money|wealth|finance|income|salary|debt|loan|invest|property|house|home|land|real estate|धन|पैसा|आय|संपत्ति|मकान|घर|कर्ज)\b/i,
    source: 'Uttara Kalamrita',
    chapter: 'Kanda 5 (Bhava Karakas)',
    topic: 'Dhana (2/11) & Sukha (4th) Houses',
    principle:
      'Accumulated wealth derives from linkages between the 2nd (treasury), 11th (gains), 5th, and 9th lords. Fixed property, land, and domestic peace center on the 4th house, 4th lord, and Mars.',
    houses: [2, 4, 11],
  },
  {
    id: 'health-wellbeing',
    keywords: /\b(health|illness|stress|mental|energy|sleep|body|wellbeing|disease|स्वास्थ्य|तनाव|मन|बीमारी|ऊर्जा)\b/i,
    source: 'Saravali',
    chapter: 'Ch. 4 (Rashi & Lagna Strength)',
    topic: 'Lagna, Moon & Trik (6/8/12) Balance',
    principle:
      'Resilience is assessed via the strength of the Lagna lord (vitality), the Moon (mind), and the balance between benefic aspects versus Mars/Saturn/Rahu stress on the 6th, 8th, and 12th houses.',
    houses: [1, 6, 8],
  },
  {
    id: 'dasha-timing',
    keywords: /\b(when|timing|dasha|mahadasha|antardasha|bhukti|transit|gochara|sade sati|saturn|jupiter|कब|समय|दशा|महादशा|अंतर्दशा|गोचर|साढ़े साती|शनि|गुरु)\b/i,
    source: 'Brihat Parashara Hora Shastra',
    chapter: 'Ch. 46 & Ch. 52 (Vimshottari)',
    topic: 'Dasha-Bhukti & Double Transit',
    principle:
      'A natal promise manifests only when the active Mahadasha/Antardasha lords signify the relevant house AND slow-moving transits (Jupiter and Saturn) simultaneously aspect or occupy that house or its lord.',
    houses: [1, 9, 10],
  },
  {
    id: 'remedies-upaya',
    keywords: /\b(remedy|remedies|upaya|mantra|gemstone|stone|donate|charity|fast|puja|fix|solution|उपाय|मंत्र|रत्न|दान|पूजा|समाधान)\b/i,
    source: 'Phaladeepika',
    chapter: 'Ch. 26 & BPHS Shanti',
    topic: 'Sattvic Upayas & Behavioral Alignment',
    principle:
      'Classical Shanti prescribes disciplined charity (Dana), mantra/breathwork, and ethical conduct aligned with the functional nature of afflicted Dasha lords before considering material remedies like gemstones.',
    houses: [9, 12],
  },
];

export function matchClassicalReferences(chart: ComputedChart, queryText = ''): ClassicalReference[] {
  const refs: ClassicalReference[] = [];
  const lagnaSign = chart.ascendantVedicSign.split(' ')[0];
  const lagnaLordName = SIGN_LORDS[chart.ascendantVedicSignIndex] ?? 'Sun';
  const lagnaLordPlanet = chart.planets.find((p) => p.id === lagnaLordName);

  // 1. Always anchor on Lagna lord placement (BPHS foundation)
  if (lagnaLordPlanet) {
    refs.push({
      id: 'bphs-lagna-lord',
      source: 'Brihat Parashara Hora Shastra',
      chapter: 'Ch. 24 (Bhava Lords)',
      topic: 'Lagna Lord Foundation',
      principle:
        'The Lagna lord sets the primary life direction, vitality, and capacity to harness house Yogas. Its house placement channels self-effort.',
      chartLink: `${lagnaSign} Lagna → ${lagnaLordName} in ${lagnaLordPlanet.siderealSign.split(' ')[0]} H${lagnaLordPlanet.vedicHouse} (${lagnaLordPlanet.dignityVedic})`,
    });
  }

  // 2. Moon Nakshatra & Vimshottari seed
  if (chart.currentMahadasha && chart.currentAntardasha) {
    refs.push({
      id: 'bphs-vimshottari',
      source: 'Brihat Parashara Hora Shastra',
      chapter: 'Ch. 46 (Vimshottari Dasha)',
      topic: 'Active Dasha-Bhukti Axis',
      principle:
        'The Mahadasha lord defines the chapter theme; the Antardasha lord triggers tangible events according to its house lordship, dignity, and mutual relationship with the Mahadasha lord.',
      chartLink: `${chart.currentMahadasha.lord} MD / ${chart.currentAntardasha.lord} AD (Moon in ${chart.moonNakshatra})`,
    });
  }

  // 3. Dignified or debilitated Grahas
  const standout = chart.planets.filter(
    (p) => p.isClassicalVedic && (p.dignityVedic === 'Exalted' || p.dignityVedic === 'Own Sign' || p.dignityVedic === 'Debilitated')
  );
  if (standout.length > 0) {
    const summary = standout
      .slice(0, 4)
      .map((p) => `${p.id} (${p.dignityVedic} H${p.vedicHouse})`)
      .join(', ');
    refs.push({
      id: 'saravali-dignity',
      source: 'Saravali',
      chapter: 'Ch. 3 (Planetary States)',
      topic: 'Uchcha, Swakshetra & Neecha',
      principle:
        'Exalted (Uchcha) and own-sign (Swakshetra) planets deliver clear, sustained results of their houses; debilitated (Neecha) planets require checking cancellation (Neecha Bhanga) and D9 dignity.',
      chartLink: summary,
    });
  }

  // 4. Vargottama / D9 strength
  const vargottama = chart.d9.placements.filter((p) => p.isVargottama).map((p) => p.id);
  if (vargottama.length > 0) {
    refs.push({
      id: 'jaimini-vargottama',
      source: 'Brihat Jataka',
      chapter: 'Ch. 1 (Vargottama)',
      topic: 'D1–D9 Vargottama Coherence',
      principle:
        'A planet occupying the same sign in both D1 Rashi and D9 Navamsa gains Vargottama steadiness, reinforcing its promise even in modest houses.',
      chartLink: `${vargottama.join(', ')} (D1 & D9 aligned)`,
    });
  }

  // 5. Present Yogas
  const presentYogas = chart.yogas.filter((y) => y.present);
  if (presentYogas.length > 0) {
    refs.push({
      id: 'phaladeepika-yogas',
      source: 'Phaladeepika',
      chapter: 'Ch. 6 (Classical Yogas)',
      topic: 'Active Natal Yogas',
      principle:
        'Present Yogas establish structural potential, which ripens mainly when their constituent planets operate in Mahadasha, Antardasha, or strong transit.',
      chartLink: presentYogas
        .slice(0, 4)
        .map((y) => y.name)
        .join(', '),
    });
  }

  // 6. Query-matched topic rules
  for (const rule of TOPIC_RULES) {
    if (queryText && rule.keywords.test(queryText)) {
      const houseOccupants = rule.houses
        .map((h) => {
          const bodies = chart.planets
            .filter((p) => p.isClassicalVedic && p.vedicHouse === h)
            .map((p) => p.id);
          return `H${h}${bodies.length ? ` (${bodies.join('/')})` : ''}`;
        })
        .join(' · ');

      refs.push({
        id: rule.id,
        source: rule.source,
        chapter: rule.chapter,
        topic: rule.topic,
        principle: rule.principle,
        chartLink: houseOccupants,
      });
    }
  }

  // 7. Transit Sade Sati rule
  if (chart.transits.sadeSatiPhase !== 'None') {
    refs.push({
      id: 'phaladeepika-gochara',
      source: 'Phaladeepika',
      chapter: 'Ch. 26 (Gochara Transits)',
      topic: 'Saturn Sade Sati Transit',
      principle:
        'Saturn transiting the 12th, 1st, or 2nd from natal Moon brings structural consolidation, patience tests, and long-term reordering rather than sudden destruction.',
      chartLink: `Active: ${chart.transits.sadeSatiPhase} · Jupiter H${chart.transits.jupiterFromMoonHouse} from Moon`,
    });
  }

  return refs;
}

export function buildAssistantStarters(chart: ComputedChart, language: ReportLanguage): string[] {
  const maha = chart.currentMahadasha?.lord ?? 'current';
  const antar = chart.currentAntardasha?.lord ?? 'sub-period';
  const lagna = chart.ascendantVedicSign.split(' ')[0];
  const moonSign = chart.moonRashi.split(' ')[0];
  const topYoga = chart.yogas.find((y) => y.present)?.name;

  if (language === 'hi') {
    return [
      `${lagna} लग्न और चंद्र ${chart.moonNakshatra} के अनुसार मेरे जीवन की मुख्य दिशा क्या है?`,
      `${maha}–${antar} दशा का फल बृहत् पाराशर होरा शास्त्र के अनुसार समझाएँ`,
      topYoga
        ? `मेरी कुंडली में मौजूद ${topYoga} योग कब और कैसे फल देगा?`
        : 'मेरी कुंडली के प्रमुख योग और उनकी शक्ति का विश्लेषण करें',
      'मेरी D10 दशांश कुंडली करियर और पदोन्नति के लिए क्या संकेत देती है?',
      'D9 नवांश के आधार पर विवाह और साझेदारी की स्थिति बताएँ',
      `${moonSign} राशि पर वर्तमान शनि व गुरु गोचर का प्रभाव और सात्विक उपाय बताएँ`,
    ];
  }

  return [
    `What does ${lagna} Lagna with Moon in ${chart.moonNakshatra} signify per BPHS?`,
    `Explain my active ${maha}–${antar} Dasha using classical Parashari rules`,
    topYoga
      ? `How and when does my ${topYoga} Yoga activate in this chart?`
      : 'Which classical Yogas are strongest in my birth chart right now?',
    'Analyze my D10 Dashamsa and 10th house for career direction and growth',
    'Read my D9 Navamsa and 7th house for marriage and partnership harmony',
    `How do current transits affect my ${moonSign} Moon, and what practical Upayas fit?`,
  ];
}

export function buildFollowUpPrompts(
  chart: ComputedChart,
  lastQuery: string,
  language: ReportLanguage
): string[] {
  const maha = chart.currentMahadasha?.lord ?? 'Dasha';
  const antar = chart.currentAntardasha?.lord ?? 'Antardasha';
  const lower = lastQuery.toLowerCase();

  if (language === 'hi') {
    if (/(career|job|d10|करियर|नौकरी|दशांश)/.test(lower)) {
      return [
        `${maha}–${antar} में नौकरी बदलने या पदोन्नति के कौन से ट्रिगर सक्रिय हैं?`,
        'दशांश (D10) के लग्नेश और 10वें भाव की स्थिति और विस्तार से समझाएँ',
        'करियर स्थिरता के लिए कौन से सात्विक उपाय और व्यावहारिक कदम सही रहेंगे?',
      ];
    }
    if (/(marriage|partner|d9|विवाह|शादी|नवांश)/.test(lower)) {
      return [
        'शुक्र और गुरु की D9 नवांश में स्थिति रिश्तों पर क्या प्रभाव डालती है?',
        'साझेदारी के लिए आने वाले 12 महीनों के गोचर ट्रिगर बताएँ',
        'रिश्तों में संतुलन के लिए एक परीक्षण योग्य (testable) निष्कर्ष क्या है?',
      ];
    }
    return [
      `${maha}–${antar} दशा में सबसे बड़ा अवसर और सबसे बड़ी सावधानी क्या है?`,
      'मेरी कुंडली के वर्गोत्तम या उच्च/नीच ग्रहों का शास्त्रीय विश्लेषण करें',
      'इस निष्कर्ष को जाँचने के लिए 30–60 दिन की एक स्पष्ट कसौटी (hypothesis) दें',
    ];
  }

  if (/(career|job|business|d10|dashamsa)/.test(lower)) {
    return [
      `Which upcoming transits activate my 10th house during ${maha}–${antar}?`,
      'Compare my D1 10th house with D10 Dashamsa strength in detail',
      'Give one practical action plan and one testable 60-day career hypothesis',
    ];
  }
  if (/(marriage|spouse|partner|love|d9|navamsa)/.test(lower)) {
    return [
      'Check Venus and Jupiter dignity across both D1 and D9 Navamsa',
      'Which classical texts highlight delays or strengths in my 7th house?',
      'What practical communication habits align with this chart placement?',
    ];
  }
  return [
    `What is the main opportunity vs caution in my ${maha}–${antar} period?`,
    'Explain any Vargottama, Exalted, or Debilitated planets per Saravali',
    'Turn that reading into one falsifiable 30–60 day hypothesis I can track',
  ];
}
