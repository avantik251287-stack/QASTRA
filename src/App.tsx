import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, CalendarClock, ChevronDown, ChevronRight, Download, FileText, MessageSquare, Plus, QrCode, RefreshCw, SlidersHorizontal, Trash2 } from 'lucide-react';
import {
  DEFAULT_BIRTH_PROFILE,
  computeAntardashaTriggers,
  computeBirthChart,
  formatDMS,
  formatSignDegree,
} from './lib/ephemeris';
import { DEFAULT_QUBO_CONFIG, runQuboSolver } from './lib/quantumEngine';
import {
  evaluateTrials,
  generateNullSimulationTrials,
  loadTrials,
  saveTrials,
} from './lib/researchEngine';
import type {
  AgentSuiteResponse,
  AntardashaPeriod,
  BirthProfile,
  DivisionalType,
  FocusHorizon,
  NavSection,
  PlanetId,
  ProblemAnswer,
  QuboConfig,
  ReportLanguage,
  SavedBirthProfile,
  ValidationTrial,
  ZodiacMode,
} from './lib/types';
import { BirthProfileDrawer } from './components/BirthProfileDrawer';
import { NorthIndianChart } from './components/NorthIndianChart';
import { WesternWheelChart } from './components/WesternWheelChart';
import { AnnealingCurve, QuboHeatmap } from './components/QuantumVisuals';
import { CalibrationChart, PermutationHistogram } from './components/ResearchVisuals';
import { AgentCouncilPanel } from './components/AgentCouncilPanel';
import { AskProblemPanel } from './components/AskProblemPanel';
import { FinalReportModal } from './components/FinalReportModal';
import { AstrologyChatDrawer } from './components/AstrologyChatDrawer';
import { AssistantStudio } from './components/AssistantStudio';
import { D1InterpretationPanel } from './components/D1InterpretationPanel';
import { GuidesFeedbackModal } from './components/GuidesFeedbackModal';
import { PlansModal, PlansSection } from './components/PlansAndPayment';
import { DashaTriggersPanel } from './components/DashaTriggersPanel';
import { SystemsPanchangPanel } from './components/SystemsPanchangPanel';
import { computeChineseZodiac, computePanchangMoment } from './lib/systemsEngine';
import { getLanguageMeta } from './lib/languages';
import {
  type AssistantThread,
  loadProfileThreads,
  saveProfileThreads,
} from './lib/chatStore';

const PROFILE_STORAGE_KEY = 'sidereal_birth_profile_v1';
const SAVED_PROFILES_STORAGE_KEY = 'sidereal_saved_profiles_v1';
const ACTIVE_PROFILE_ID_KEY = 'sidereal_active_profile_id_v1';
const PROBLEM_STORAGE_KEY = 'sidereal_problem_answers_v1';
const HERO_IMAGE_URL = '/src/assets/images/observatory_armillary_hero_1797745414681.jpg';
const QUANTUM_IMAGE_URL = '/src/assets/images/quantum_processor_macro_1797745416651.jpg';

const NAV_ITEMS: ReadonlyArray<{ id: NavSection; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'chart', label: 'Birth Chart' },
  { id: 'transits', label: 'Transits & Dasha' },
  { id: 'assistant', label: 'Assistant' },
  { id: 'quantum', label: 'Quantum Lab' },
  { id: 'validation', label: 'Validation' },
];

const DIVISIONAL_OPTIONS: ReadonlyArray<{ id: DivisionalType; label: string }> = [
  { id: 'D1', label: 'D1 Rashi' },
  { id: 'D9', label: 'D9 Navamsa' },
  { id: 'D10', label: 'D10 Dashamsa' },
  { id: 'D60', label: 'D60 Shashtiamsha' },
];

function loadSavedProfiles(): SavedBirthProfile[] {
  try {
    const rawList = localStorage.getItem(SAVED_PROFILES_STORAGE_KEY);
    if (rawList) {
      const parsed = JSON.parse(rawList) as Array<Partial<SavedBirthProfile>>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid = parsed
          .filter((item) => item && item.id && item.date && item.time && typeof item.latitude === 'number')
          .map((item) => ({
            ...DEFAULT_BIRTH_PROFILE,
            ...item,
            id: String(item.id),
            updatedAt: item.updatedAt || new Date().toISOString(),
          }));
        if (valid.length > 0) return valid;
      }
    }
    const rawLegacy = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as Partial<BirthProfile>;
      if (parsed.date && parsed.time && typeof parsed.latitude === 'number') {
        return [
          {
            ...DEFAULT_BIRTH_PROFILE,
            ...parsed,
            id: 'default-profile',
            updatedAt: new Date().toISOString(),
          },
        ];
      }
    }
  } catch {
    // Ignore storage read error
  }
  return [
    {
      ...DEFAULT_BIRTH_PROFILE,
      id: 'default-profile',
      updatedAt: new Date().toISOString(),
    },
  ];
}

function loadActiveProfileId(profiles: SavedBirthProfile[]): string {
  try {
    const savedId = localStorage.getItem(ACTIVE_PROFILE_ID_KEY);
    if (savedId && profiles.some((p) => p.id === savedId)) {
      return savedId;
    }
  } catch {
    // Ignore storage read error
  }
  return profiles[0]?.id ?? 'default-profile';
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [zodiacMode, setZodiacMode] = useState<ZodiacMode>('compare');
  const [divisional, setDivisional] = useState<DivisionalType>('D1');
  const [savedProfiles, setSavedProfiles] = useState<SavedBirthProfile[]>(() => loadSavedProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    loadActiveProfileId(loadSavedProfiles())
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedPlanet, setSelectedPlanet] = useState<string | null>(null);

  const profile = useMemo(
    () => savedProfiles.find((p) => p.id === activeProfileId) ?? savedProfiles[0],
    [savedProfiles, activeProfileId]
  );

  // Expandable Dasha rows & selected sub-period for transit trigger spotlight
  const [expandedDasha, setExpandedDasha] = useState<string | null>(null);
  const [selectedSubPeriod, setSelectedSubPeriod] = useState<{
    mahaLord: PlanetId;
    sub: AntardashaPeriod;
  } | null>(null);

  // Quantum-Inspired QUBO parameters
  const [quboConfig, setQuboConfig] = useState<QuboConfig>(DEFAULT_QUBO_CONFIG);

  // 7-Agent AI state
  const [focus, setFocus] = useState<FocusHorizon>('General');
  const [reportLanguage, setReportLanguage] = useState<ReportLanguage>('en');
  const [reportOpen, setReportOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [guidesOpen, setGuidesOpen] = useState(false);
  const [guidesTab, setGuidesTab] = useState<'guides' | 'whitepaper' | 'feedback'>('guides');
  const [chatOpen, setChatOpen] = useState(false);
  const [chatThreads, setChatThreads] = useState<AssistantThread[]>(() =>
    loadProfileThreads(loadActiveProfileId(loadSavedProfiles()))
  );
  const [activeThreadId, setActiveThreadId] = useState<string>(
    () => loadProfileThreads(loadActiveProfileId(loadSavedProfiles()))[0]?.id ?? ''
  );
  const [agentResult, setAgentResult] = useState<AgentSuiteResponse | null>(null);
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  // Ask My Problem Q&A history (persisted locally)
  const [problemAnswers, setProblemAnswers] = useState<ProblemAnswer[]>(() => {
    try {
      const raw = localStorage.getItem(PROBLEM_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ProblemAnswer[]) : [];
    } catch {
      return [];
    }
  });

  // Research validation state
  const [trials, setTrials] = useState<ValidationTrial[]>(() => loadTrials());
  const [validationView, setValidationView] = useState<'logged' | 'null-sim'>('null-sim');
  const [nullSampleSize, setNullSampleSize] = useState(60);
  const [newClaim, setNewClaim] = useState('');
  const [newDomain, setNewDomain] = useState<ValidationTrial['domain']>('Career');
  const [newProb, setNewProb] = useState(55);
  const [newBaseRate, setNewBaseRate] = useState(50);
  const [newDays, setNewDays] = useState(30);

  // Derived real astronomical chart & QUBO optimization
  const chart = useMemo(() => computeBirthChart(profile), [profile]);
  const qubo = useMemo(() => runQuboSolver(chart, quboConfig), [chart, quboConfig]);
  const chineseProfile = useMemo(() => computeChineseZodiac(profile), [profile]);
  const todayPanchang = useMemo(() => {
    const now = new Date();
    const dStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const tStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return computePanchangMoment(dStr, tStr, profile.latitude, profile.longitude, profile.timezoneOffset);
  }, [profile.latitude, profile.longitude, profile.timezoneOffset]);

  // Expand current Mahadasha and reset trigger spotlight when chart changes
  useEffect(() => {
    if (chart.currentMahadasha) {
      setExpandedDasha(chart.currentMahadasha.lord);
      if (chart.currentAntardasha) {
        setSelectedSubPeriod({
          mahaLord: chart.currentMahadasha.lord,
          sub: chart.currentAntardasha,
        });
      }
    }
  }, [chart.julianDay, chart.currentMahadasha, chart.currentAntardasha]);

  // Persist saved birth profiles & active profile selection
  useEffect(() => {
    try {
      localStorage.setItem(SAVED_PROFILES_STORAGE_KEY, JSON.stringify(savedProfiles));
      localStorage.setItem(ACTIVE_PROFILE_ID_KEY, activeProfileId);
    } catch {
      // Ignore storage error
    }
  }, [savedProfiles, activeProfileId]);

  // Reload chat threads when switching profiles
  useEffect(() => {
    const loaded = loadProfileThreads(activeProfileId);
    setChatThreads(loaded);
    setActiveThreadId(loaded[0]?.id ?? '');
  }, [activeProfileId]);

  // Persist chat threads per active profile
  useEffect(() => {
    saveProfileThreads(activeProfileId, chatThreads);
  }, [activeProfileId, chatThreads]);

  const handleApplyProfile = useCallback(
    (next: BirthProfile, mode: 'update' | 'create') => {
      const nowIso = new Date().toISOString();
      if (mode === 'create') {
        const newId = `profile-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const created: SavedBirthProfile = { ...next, id: newId, updatedAt: nowIso };
        setSavedProfiles((prev) => [created, ...prev]);
        setActiveProfileId(newId);
        setAgentResult(null);
        setSelectedPlanet(null);
      } else {
        setSavedProfiles((prev) =>
          prev.map((item) =>
            item.id === activeProfileId ? { ...next, id: item.id, updatedAt: nowIso } : item
          )
        );
        setAgentResult(null);
      }
    },
    [activeProfileId]
  );

  const handleSelectSavedProfile = useCallback(
    (id: string) => {
      if (id === activeProfileId) return;
      if (savedProfiles.some((p) => p.id === id)) {
        setActiveProfileId(id);
        setAgentResult(null);
        setSelectedPlanet(null);
      }
    },
    [activeProfileId, savedProfiles]
  );

  const handleDeleteSavedProfile = useCallback(
    (id: string) => {
      setSavedProfiles((prev) => {
        if (prev.length <= 1) return prev;
        const remaining = prev.filter((item) => item.id !== id);
        if (id === activeProfileId && remaining.length > 0) {
          setActiveProfileId(remaining[0].id);
          setAgentResult(null);
          setSelectedPlanet(null);
        }
        return remaining;
      });
    },
    [activeProfileId]
  );

  useEffect(() => {
    saveTrials(trials);
  }, [trials]);

  useEffect(() => {
    try {
      localStorage.setItem(PROBLEM_STORAGE_KEY, JSON.stringify(problemAnswers.slice(0, 12)));
    } catch {
      // Ignore storage error
    }
  }, [problemAnswers]);

  // Validation dataset & metrics
  const nullTrials = useMemo(() => generateNullSimulationTrials(nullSampleSize, 42), [nullSampleSize]);
  const activeValidationTrials = validationView === 'logged' ? trials : nullTrials;
  const researchMetrics = useMemo(
    () => evaluateTrials(activeValidationTrials, 400),
    [activeValidationTrials]
  );

  // Build compact JSON summaries for server-side Gemini 7-agent calls
  const buildChartSummary = useCallback(() => {
    return {
      profile: {
        name: chart.profile.name,
        date: chart.profile.date,
        time: chart.profile.time,
        place: chart.profile.placeLabel,
      },
      julianDay: Number(chart.julianDay.toFixed(4)),
      lahiriAyanamsaDeg: Number(chart.ayanamsa.toFixed(4)),
      vedicAscendant: `${chart.ascendantVedicSign} ${formatSignDegree(chart.ascendantVedicDeg)} (${chart.ascendantNakshatra} Pada ${chart.ascendantPada})`,
      westernAscendant: `${chart.ascendantWesternSign} ${formatSignDegree(chart.ascendantWesternDeg)}`,
      moonRashi: chart.moonRashi,
      moonNakshatra: chart.moonNakshatra,
      sunVedic: chart.sunVedicSign,
      sunWestern: chart.sunWesternSign,
      currentMahadasha: chart.currentMahadasha
        ? `${chart.currentMahadasha.lord} (${chart.currentMahadasha.startDate} to ${chart.currentMahadasha.endDate})`
        : 'None',
      currentAntardasha: chart.currentAntardasha
        ? `${chart.currentAntardasha.lord} (${chart.currentAntardasha.startDate} to ${chart.currentAntardasha.endDate})`
        : 'None',
      planets: chart.planets.map((p) => ({
        id: p.id,
        sidereal: `${p.siderealSign.split(' ')[0]} ${formatSignDegree(p.siderealDegreeInSign)} (H${p.vedicHouse}, ${p.nakshatra} P${p.pada}, ${p.dignityVedic}${p.retrograde ? ', R' : ''})`,
        tropical: `${p.tropicalSign} ${formatSignDegree(p.tropicalDegreeInSign)} (H${p.westernHouse})`,
      })),
      presentYogas: chart.yogas.filter((y) => y.present).map((y) => `${y.name}: ${y.summary}`),
      divisionalCharts: {
        d9NavamsaAsc: chart.d9.ascendantSignName,
        d9Placements: chart.d9.placements.map((p) => `${p.id}: ${p.signName.split(' ')[0]} H${p.house}${p.isVargottama ? ' (Vargottama)' : ''}`),
        d10DashamsaAsc: chart.d10.ascendantSignName,
        d10Placements: chart.d10.placements.map((p) => `${p.id}: ${p.signName.split(' ')[0]} H${p.house}`),
        d60ShashtiamshaAsc: chart.d60.ascendantSignName,
        d60Placements: chart.d60.placements.map(
          (p) =>
            `${p.id}: ${p.signName.split(' ')[0]} H${p.house} (${p.shashtiamshaDeity ?? '—'} #${p.shashtiamshaNumber ?? '—'})`
        ),
        vargottamaPlanets: chart.d9.placements.filter((p) => p.isVargottama).map((p) => p.id),
      },
      topWesternAspects: chart.aspects.slice(0, 8).map((a) => `${a.planetA} ${a.type} ${a.planetB} (orb ${a.orb}°)`),
      liveTransits: {
        date: chart.transits.timestampIso.slice(0, 10),
        sadeSatiPhase: chart.transits.sadeSatiPhase,
        jupiterFromMoonHouse: chart.transits.jupiterFromMoonHouse,
        tightAspects: chart.transits.activeTransitAspects.slice(0, 6),
      },
      todayPanchang: {
        tithi: `${todayPanchang.paksha.split(' ')[0]} ${todayPanchang.tithiName}`,
        nakshatra: todayPanchang.nakshatra,
        yoga: todayPanchang.yoga,
        karana: todayPanchang.karana,
        horaLord: todayPanchang.horaLord,
      },
      chineseZodiac: `${chineseProfile.polarity} ${chineseProfile.element} ${chineseProfile.animal} (Hour: ${chineseProfile.hourAnimal})`,
      activeDashaTriggers:
        chart.currentMahadasha && chart.currentAntardasha
          ? computeAntardashaTriggers(chart, chart.currentMahadasha.lord, chart.currentAntardasha)
              .slice(0, 8)
              .map((tr) => `${tr.date}: ${tr.summary}`)
          : [],
    };
  }, [chart, todayPanchang, chineseProfile]);

  const buildQuboSummary = useCallback(() => {
    return {
      beta: qubo.config.beta,
      sweeps: qubo.config.sweeps,
      shots: qubo.config.shots,
      couplingStrength: qubo.config.couplingStrength,
      groundStateBitstring: qubo.bestSample.bitstring,
      groundStateActivePlanets: qubo.bestSample.activePlanets,
      groundStateEnergy: qubo.bestSample.energy,
      groundStateProbability: Number(qubo.bestSample.probability.toFixed(4)),
      expectedEnergy: qubo.expectedEnergy,
      shannonEntropyBits: qubo.entropyBits,
      spectralGapApprox: qubo.spectralGapApprox,
      topStates: qubo.topSamples.slice(0, 4).map((s) => ({
        bitstring: s.bitstring,
        planets: s.activePlanets,
        energy: s.energy,
        probability: Number(s.probability.toFixed(4)),
      })),
    };
  }, [qubo]);

  const runSevenAgents = useCallback(
    async (customQuestion?: string, langOverride?: ReportLanguage) => {
      setAgentLoading(true);
      setAgentError(null);
      const targetLang = langOverride ?? reportLanguage;
      try {
        const resp = await fetch('/api/agents/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chartSummary: buildChartSummary(),
            quboSummary: buildQuboSummary(),
            focus,
            language: targetLang,
            userQuestion: customQuestion,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Agent synthesis failed.');
        }
        setAgentResult(data as AgentSuiteResponse);
      } catch (err) {
        setAgentError(err instanceof Error ? err.message : 'Unable to reach AI agent service.');
      } finally {
        setAgentLoading(false);
      }
    },
    [buildChartSummary, buildQuboSummary, focus, reportLanguage]
  );

  const handleHeaderAction = () => {
    setActiveNav('overview');
    void runSevenAgents();
    setTimeout(() => {
      document.getElementById('agent-council')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleLogHypothesis = (item: Omit<ValidationTrial, 'id' | 'createdAt' | 'outcome'>) => {
    const entry: ValidationTrial = {
      ...item,
      id: `trial-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString().slice(0, 10),
      outcome: null,
    };
    setTrials((prev) => [entry, ...prev]);
    setValidationView('logged');
  };

  const handleAddManualTrial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClaim.trim()) return;
    handleLogHypothesis({
      domain: newDomain,
      claim: newClaim.trim(),
      timeframeDays: newDays,
      predictedProb: newProb / 100,
      baseRate: newBaseRate / 100,
      source: 'logged',
    });
    setNewClaim('');
  };

  const handleResolveTrial = (id: string, outcome: 0 | 1) => {
    setTrials((prev) => prev.map((t) => (t.id === id ? { ...t, outcome } : t)));
  };

  const handleDeleteTrial = (id: string) => {
    setTrials((prev) => prev.filter((t) => t.id !== id));
  };

  const handleExportDashaCsv = () => {
    const csvCell = (val: string | number) => {
      const s = String(val);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const headers = [
      'Profile',
      'Birth Date',
      'Moon Nakshatra',
      'Mahadasha Lord',
      'Antardasha Lord',
      'Start Date',
      'End Date',
      'Duration (Years)',
      'Status',
      'Mahadasha Start',
      'Mahadasha End',
    ];

    const rows: string[] = [headers.map(csvCell).join(',')];
    for (const m of chart.dashas) {
      for (const sub of m.antardashas) {
        rows.push(
          [
            chart.profile.name,
            `${chart.profile.date} ${chart.profile.time}`,
            chart.moonNakshatra,
            m.lord,
            sub.lord,
            sub.startDate,
            sub.endDate,
            sub.durationYears.toFixed(2),
            sub.isCurrent ? 'Active' : m.isCurrent ? 'Current Mahadasha' : 'Scheduled',
            m.startDate,
            m.endDate,
          ]
            .map(csvCell)
            .join(',')
        );
      }
    }

    const csvContent = `\uFEFF${rows.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = chart.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'chart';
    link.href = url;
    link.download = `vimshottari-dasha-120y-${safeName}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#070A10] text-[#E8ECF2]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-40 border-b border-[#1E293B] bg-[#070A10]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-8 px-6">
          {/* Zone 1: Single wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveNav('overview');
            }}
            className="text-lg font-semibold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            Sidereal
          </a>

          {/* Zone 2: 5 single-line text links */}
          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E8ECF2]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-0 -bottom-[21px] left-0 h-[1.5px] bg-[#E5A93C]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            type="button"
            onClick={handleHeaderAction}
            className="rounded-md bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#070A10] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F0B952]"
          >
            Run Analysis
          </button>
        </div>

        {/* Mobile navigation row */}
        <div className="flex items-center gap-4 overflow-x-auto border-t border-[#1E293B] px-6 py-2 md:hidden">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                activeNav === item.id ? 'text-[#E5A93C]' : 'text-[#94A3B8]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Workspace Sub-Toolbar (Profile context + Mode controls live below header) */}
      <div className="no-print border-b border-[#1E293B] bg-[#0B0F17]">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#94A3B8]">
            <span className="font-medium text-[#F1F5F9]">{chart.profile.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {chart.profile.date} {chart.profile.time}
            </span>
            <span aria-hidden="true">·</span>
            <span>{chart.profile.placeLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">JD {chart.julianDay.toFixed(3)}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                setGuidesTab('whitepaper');
                setGuidesOpen(true);
              }}
              className="font-mono tabular-nums text-[#E5A93C] underline-offset-4 hover:underline"
              title="Inspect Lahiri Chitrapaksha Ayanamsa formula and accuracy"
            >
              Lahiri {formatDMS(chart.ayanamsa)}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeNav === 'chart' && (
              <div className="flex items-center rounded-md border border-[#1E293B] bg-[#070A10] p-0.5">
                {(['vedic', 'western', 'compare'] as ZodiacMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setZodiacMode(mode)}
                    className={`rounded px-2.5 py-1 text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                      zodiacMode === mode ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E8ECF2]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            )}

            {savedProfiles.length > 0 && (
              <select
                value={activeProfileId}
                onChange={(e) => handleSelectSavedProfile(e.target.value)}
                aria-label="Select saved birth profile"
                className="max-w-[180px] rounded-md border border-[#1E293B] bg-[#070A10] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#334155] focus:border-[#E5A93C] focus:outline-none"
              >
                {savedProfiles.map((sp) => (
                  <option key={sp.id} value={sp.id} className="bg-[#0B0F17] text-[#F8FAFC]">
                    {sp.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setActiveNav('assistant')}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5A93C]/50 bg-[#070A10] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] whitespace-nowrap transition-colors hover:border-[#E5A93C] hover:bg-[#131A26]"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#E5A93C]" />
              AI Assistant
            </button>

            <button
              type="button"
              onClick={() => {
                setGuidesTab('guides');
                setGuidesOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] whitespace-nowrap transition-colors hover:border-[#334155] hover:text-[#F8FAFC]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#E5A93C]" />
              Guides
            </button>

            <button
              type="button"
              onClick={() => setPlansOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#A78BFA]/50 bg-[#070A10] px-3 py-1.5 text-xs font-medium text-[#E8ECF2] whitespace-nowrap transition-colors hover:border-[#A78BFA] hover:bg-[#131A26]"
            >
              <QrCode className="h-3.5 w-3.5 text-[#A78BFA]" />
              Plans &amp; Pay
            </button>

            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] whitespace-nowrap transition-colors hover:border-[#334155] hover:text-[#F8FAFC]"
            >
              <FileText className="h-3.5 w-3.5 text-[#38BDF8]" />
              Export PDF
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] whitespace-nowrap transition-colors hover:border-[#334155] hover:text-[#F8FAFC]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#E5A93C]" />
              Edit Birth Data
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Viewport */}
      <main id="top" className="no-print mx-auto max-w-[1400px] space-y-12 px-6 py-10">
        {/* ================= OVERVIEW ================= */}
        {activeNav === 'overview' && (
          <>
            {/* Asymmetric Observatory Split Hero */}
            <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
              <div className="flex flex-col justify-between space-y-6 lg:col-span-6">
                <div className="space-y-4">
                  <p className="text-xs font-medium text-[#E5A93C]">
                    Sidereal · Vedic &amp; Western Ephemeris · Quantum-Inspired AI
                  </p>
                  <h1 className="text-balance text-[clamp(2rem,3.6vw,3.15rem)] font-semibold leading-[1.1] tracking-tight text-[#F8FAFC]">
                    Quantum Precision. Ancient Vedic Wisdom. Instant Insights.
                  </h1>
                  <p className="max-w-[60ch] text-[15px] leading-relaxed text-[#94A3B8]">
                    An advanced Sidereal astrology platform powered by real-time Lahiri calculations
                    (D1, D9, D10 &amp; D60), interactive transit simulations, exact 512-state QUBO
                    benchmarking, and your streaming AI Vedic assistant — framed honestly as
                    exploratory, falsifiable guidance.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveNav('assistant')}
                    className="rounded-md bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#070A10] whitespace-nowrap transition-colors hover:bg-[#F0B952]"
                  >
                    Open AI Assistant
                  </button>
                  <button
                    type="button"
                    onClick={handleHeaderAction}
                    className="rounded-md border border-[#334155] px-5 py-2.5 text-sm font-medium text-[#E8ECF2] whitespace-nowrap transition-colors hover:border-[#475569] hover:bg-[#0F1520]"
                  >
                    Run 7-Agent Analysis
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveNav('quantum')}
                    className="px-2 py-2.5 text-sm font-medium text-[#38BDF8] whitespace-nowrap transition-colors hover:text-[#7DD3FC]"
                  >
                    Quantum Lab
                  </button>
                </div>
              </div>

              <div className="relative min-h-[260px] overflow-hidden border border-[#1E293B] bg-[#0B0F17] lg:col-span-6">
                <img
                  src={HERO_IMAGE_URL}
                  alt="Brass and obsidian astronomical armillary sphere inside a minimalist observatory"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center lg:absolute lg:inset-0"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070A10]/85 via-[#070A10]/20 to-transparent" />
                <div className="absolute right-5 bottom-4 left-5 flex items-end justify-between gap-4 text-xs text-[#CBD5E1]">
                  <span>Lahiri Chitrapaksha Ephemeris · Whole-Sign & Tropical</span>
                  <span className="font-mono tabular-nums text-[#E5A93C]">
                    LST {formatSignDegree(chart.localSiderealTimeDeg)}
                  </span>
                </div>
              </div>
            </section>

            {/* Full-width 4-Column Readout Strip */}
            <section className="grid grid-cols-1 divide-y divide-[#1E293B] border border-[#1E293B] bg-[#0B0F17] sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
              <div className="p-5">
                <p className="text-xs text-[#94A3B8]">Vedic Lagna (Ascendant)</p>
                <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#F8FAFC]">
                  {chart.ascendantVedicSign.split(' ')[0]}
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-[#94A3B8]">
                  {formatSignDegree(chart.ascendantVedicDeg)} · {chart.ascendantNakshatra} P{chart.ascendantPada}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#94A3B8]">Moon Rashi & Nakshatra</p>
                <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#F8FAFC]">
                  {chart.moonRashi.split(' ')[0]}
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">{chart.moonNakshatra}</p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#94A3B8]">Active Vimshottari Dasha</p>
                <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#E5A93C]">
                  {chart.currentMahadasha?.lord ?? '—'} / {chart.currentAntardasha?.lord ?? '—'}
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-[#94A3B8]">
                  {chart.currentAntardasha ? `Until ${chart.currentAntardasha.endDate}` : 'Outside 120y span'}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#94A3B8]">QUBO Ground Energy</p>
                <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#38BDF8]">
                  {qubo.bestSample.energy.toFixed(3)}
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-[#94A3B8]">
                  |{qubo.bestSample.bitstring}⟩ · H={qubo.entropyBits.toFixed(2)} bits
                </p>
              </div>
            </section>

            {/* Live Sky Snapshot, Panchang & Multi-System Strip */}
            <section className="flex flex-wrap items-center justify-between gap-4 border border-[#1E293B] bg-[#0B0F17] px-6 py-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#CBD5E1]">
                <span className="font-medium text-[#E5A93C]">Today&rsquo;s Sky</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Sun in {todayPanchang.sunTropicalSign} ({todayPanchang.degreesToIngress.toFixed(1)}° to{' '}
                  {todayPanchang.nextIngressSign})
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {todayPanchang.paksha.split(' ')[0]} {todayPanchang.tithiName} · {todayPanchang.nakshatra}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Chinese: {chineseProfile.element} {chineseProfile.animal} ({chineseProfile.solarYear})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('transits')}
                className="font-medium text-[#38BDF8] hover:text-[#7DD3FC] whitespace-nowrap"
              >
                Open Panchang & Systems
              </button>
            </section>

            {/* Dual Chart Comparison Preview */}
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="border border-[#1E293B] bg-[#0B0F17] p-6">
                <div className="mb-4 flex items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-[#F8FAFC]">Vedic Sidereal Kundli</h2>
                    <p className="text-xs text-[#94A3B8]">North Indian whole-sign diamond · Lahiri Ayanamsa</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setZodiacMode('vedic');
                      setActiveNav('chart');
                    }}
                    className="text-xs font-medium text-[#E5A93C] hover:text-[#F5C469] whitespace-nowrap"
                  >
                    Full Ephemeris
                  </button>
                </div>
                <NorthIndianChart
                  chart={chart}
                  selectedPlanet={selectedPlanet}
                  onSelectPlanet={setSelectedPlanet}
                />
              </div>

              <div className="border border-[#1E293B] bg-[#0B0F17] p-6">
                <div className="mb-4 flex items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-[#F8FAFC]">Western Tropical Wheel</h2>
                    <p className="text-xs text-[#94A3B8]">Equinox-referenced longitudes with major aspect chords</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setZodiacMode('western');
                      setActiveNav('chart');
                    }}
                    className="text-xs font-medium text-[#38BDF8] hover:text-[#7DD3FC] whitespace-nowrap"
                  >
                    Aspect Table
                  </button>
                </div>
                <WesternWheelChart
                  chart={chart}
                  selectedPlanet={selectedPlanet}
                  onSelectPlanet={setSelectedPlanet}
                />
              </div>
            </section>

            {/* Ask My Problem Q&A with Calibrated Confidence Score */}
            <AskProblemPanel
              language={reportLanguage}
              onLanguageChange={setReportLanguage}
              answers={problemAnswers}
              onNewAnswer={(ans) => setProblemAnswers((prev) => [ans, ...prev.slice(0, 11)])}
              onLogTrial={handleLogHypothesis}
              buildChartSummary={buildChartSummary}
              buildQuboSummary={buildQuboSummary}
            />

            {/* Seven Intelligent Agents Council */}
            <div id="agent-council" className="scroll-mt-24 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
                    Seven Intelligent Agents
                  </h2>
                  <p className="mt-1 text-sm text-[#94A3B8]">
                    Multi-agent synthesis grounded in your exact ephemeris, Dasha timeline, transits, and QUBO solver.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:text-[#7DD3FC] whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Export PDF ({getLanguageMeta(reportLanguage).nativeName})
                </button>
              </div>
              <AgentCouncilPanel
                chart={chart}
                qubo={qubo}
                focus={focus}
                onFocusChange={setFocus}
                result={agentResult}
                loading={agentLoading}
                error={agentError}
                onRun={runSevenAgents}
                onLogHypothesis={handleLogHypothesis}
                buildChartSummary={buildChartSummary}
                buildQuboSummary={buildQuboSummary}
              />
            </div>

            <div className="pt-4">
              <PlansSection
                activeProfileName={chart.profile.name}
                defaultLanguage={reportLanguage}
                onOpenFreeKundli={() => {
                  setActiveNav('chart');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          </>
        )}

        {/* ================= BIRTH CHART & EPHEMERIS ================= */}
        {activeNav === 'chart' && (
          <div className="space-y-10">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#1E293B] pb-5">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight text-[#F8FAFC]">
                  Birth Chart & Ephemeris
                </h1>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Compare Sidereal (Lahiri Ayanamsa {formatDMS(chart.ayanamsa)}) against Tropical coordinates, Nakshatras, Yogas, and aspects.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReportOpen(true);
                  window.setTimeout(() => {
                    document.getElementById('sec-charts')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 120);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#1E293B] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-[#38BDF8] whitespace-nowrap transition-colors hover:border-[#334155] hover:text-[#7DD3FC]"
              >
                <FileText className="h-3.5 w-3.5" />
                Include in PDF
              </button>
            </div>

            {/* Chart Visualization Area */}
            <div
              className={`grid grid-cols-1 gap-6 ${
                zodiacMode === 'compare' ? 'lg:grid-cols-2' : 'lg:grid-cols-12'
              }`}
            >
              {(zodiacMode === 'vedic' || zodiacMode === 'compare') && (
                <div
                  className={`border border-[#1E293B] bg-[#0B0F17] p-6 ${
                    zodiacMode === 'vedic' ? 'lg:col-span-6' : ''
                  }`}
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-[#F8FAFC]">
                        {divisional === 'D1'
                          ? 'Sidereal Diamond Kundli (D1 Rashi)'
                          : divisional === 'D9'
                          ? 'Navamsa Chart (D9 · Marriage & Dharma)'
                          : divisional === 'D10'
                          ? 'Dashamsa Chart (D10 · Career & Status)'
                          : 'Shashtiamsha Chart (D60 · Past Karma & Fine Strength)'}
                      </h2>
                      {divisional === 'D9' && (
                        <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                          Superscript <span className="font-mono text-[#38BDF8]">ᵛ</span> denotes Vargottama (same sign in D1 &amp; D9).
                        </p>
                      )}
                      {divisional === 'D60' && (
                        <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                          0°30′ divisions per BPHS — highly sensitive to birth time (~2 min shifts Lagna).
                        </p>
                      )}
                    </div>
                    <div className="flex items-center rounded-md border border-[#1E293B] bg-[#070A10] p-0.5">
                      {DIVISIONAL_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDivisional(opt.id)}
                          className={`rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                            divisional === opt.id
                              ? 'bg-[#1E293B] text-[#E5A93C]'
                              : 'text-[#94A3B8] hover:text-[#E8ECF2]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <NorthIndianChart
                    chart={chart}
                    divisional={divisional}
                    selectedPlanet={selectedPlanet}
                    onSelectPlanet={setSelectedPlanet}
                  />
                </div>
              )}

              {(zodiacMode === 'western' || zodiacMode === 'compare') && (
                <div
                  className={`border border-[#1E293B] bg-[#0B0F17] p-6 ${
                    zodiacMode === 'western' ? 'lg:col-span-6' : ''
                  }`}
                >
                  <h2 className="mb-4 text-base font-semibold text-[#F8FAFC]">
                    Tropical Zodiac Wheel & Aspect Geometry
                  </h2>
                  <WesternWheelChart
                    chart={chart}
                    selectedPlanet={selectedPlanet}
                    onSelectPlanet={setSelectedPlanet}
                  />
                </div>
              )}

              {zodiacMode !== 'compare' && (
                <div className="border border-[#1E293B] bg-[#0B0F17] p-6 lg:col-span-6">
                  <h2 className="mb-4 text-base font-semibold text-[#F8FAFC]">
                    {zodiacMode === 'vedic' ? 'Classical Vedic Yogas' : 'Major Western Aspects'}
                  </h2>
                  {zodiacMode === 'vedic' ? (
                    <div className="divide-y divide-[#1E293B]">
                      {chart.yogas.map((y) => (
                        <div key={y.name} className="flex items-start justify-between gap-4 py-3">
                          <div>
                            <p className="text-sm font-medium text-[#F1F5F9]">{y.name}</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">{y.summary}</p>
                          </div>
                          <span
                            className={`shrink-0 font-mono text-[11px] ${
                              y.present ? 'text-[#E5A93C]' : 'text-[#64748B]'
                            }`}
                          >
                            {y.present ? 'Present' : 'Absent'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="divide-y divide-[#1E293B]">
                      {chart.aspects.slice(0, 12).map((asp, i) => (
                        <div key={i} className="flex items-center justify-between py-2.5 text-xs">
                          <span className="font-mono text-[#E8ECF2]">
                            {asp.planetA} · {asp.type} · {asp.planetB}
                          </span>
                          <span className="font-mono tabular-nums text-[#94A3B8]">
                            Orb {asp.orb.toFixed(2)}° · {asp.nature}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Deep D1 Rashi Textual Interpretation Panel */}
            <D1InterpretationPanel
              chart={chart}
              selectedPlanet={selectedPlanet}
              onSelectPlanet={setSelectedPlanet}
              buildChartSummary={buildChartSummary}
              buildQuboSummary={buildQuboSummary}
            />

            {/* Full Planetary Positions Table */}
            <section className="border border-[#1E293B] bg-[#0B0F17]">
              <div className="flex items-baseline justify-between border-b border-[#1E293B] px-5 py-4">
                <h2 className="text-base font-semibold text-[#F8FAFC]">Planetary Ephemeris</h2>
                <span className="font-mono text-xs tabular-nums text-[#64748B]">
                  Julian Day {chart.julianDay.toFixed(5)}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1E293B] text-[#94A3B8]">
                      <th className="px-5 py-3 font-medium">Body</th>
                      <th className="px-4 py-3 font-medium">Sidereal (Vedic)</th>
                      <th className="px-4 py-3 font-medium">Tropical (Western)</th>
                      <th className="px-4 py-3 font-medium">Nakshatra / Pada</th>
                      <th className="px-4 py-3 font-medium text-right">House (V / W)</th>
                      <th className="px-4 py-3 font-medium">Dignity</th>
                      <th className="px-5 py-3 font-medium text-right">Motion (°/d)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]">
                    {chart.planets.map((p) => {
                      const isSel = selectedPlanet === p.id;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedPlanet(isSel ? null : p.id)}
                          className={`cursor-pointer transition-colors ${
                            isSel ? 'bg-[#131A26]' : 'hover:bg-[#0F1520]'
                          }`}
                        >
                          <td className="px-5 py-3 font-medium text-[#F1F5F9]">
                            {p.id}{' '}
                            <span className="font-normal text-[#64748B]">({p.sanskritName})</span>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-[#E8ECF2]">
                            {p.siderealSign.split(' ')[0]} {formatSignDegree(p.siderealDegreeInSign)}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-[#CBD5E1]">
                            {p.tropicalSign} {formatSignDegree(p.tropicalDegreeInSign)}
                          </td>
                          <td className="px-4 py-3 text-[#CBD5E1]">
                            {p.nakshatra} · P{p.pada} ({p.nakshatraLord})
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-[#CBD5E1]">
                            H{p.vedicHouse} / H{p.westernHouse}
                          </td>
                          <td
                            className={`px-4 py-3 ${
                              p.dignityVedic === 'Exalted'
                                ? 'text-[#E5A93C]'
                                : p.dignityVedic === 'Own Sign'
                                ? 'text-[#38BDF8]'
                                : 'text-[#94A3B8]'
                            }`}
                          >
                            {p.dignityVedic}
                          </td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums text-[#94A3B8]">
                            {p.speedDegPerDay >= 0 ? '+' : ''}
                            {p.speedDegPerDay.toFixed(3)}
                            {p.retrograde ? ' R' : ''}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Divisional Placements (D1 / D9 / D10 / D60) & Vargottama Table */}
            <section className="border border-[#1E293B] bg-[#0B0F17]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1E293B] px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-[#F8FAFC]">
                    Divisional Varga Placements (D1 · D9 · D10 · D60)
                  </h2>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    Ascendants: D1 {chart.ascendantVedicSign.split(' ')[0]} · D9 {chart.d9.ascendantSignName.split(' ')[0]} · D10 {chart.d10.ascendantSignName.split(' ')[0]} · D60 {chart.d60.ascendantSignName.split(' ')[0]}
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#38BDF8]">
                  {chart.d9.placements.filter((p) => p.isVargottama).length} Vargottama
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1E293B] text-[#94A3B8]">
                      <th className="px-5 py-3 font-medium">Graha</th>
                      <th className="px-4 py-3 font-medium">D1 Rashi</th>
                      <th className="px-4 py-3 font-medium">D9 Navamsa</th>
                      <th className="px-4 py-3 font-medium">D10 Dashamsa</th>
                      <th className="px-4 py-3 font-medium">D60 Shashtiamsha</th>
                      <th className="px-5 py-3 font-medium text-right">Vargottama</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]">
                    {chart.planets
                      .filter((p) => p.isClassicalVedic)
                      .map((p) => {
                        const d9p = chart.d9.placements.find((item) => item.id === p.id);
                        const d10p = chart.d10.placements.find((item) => item.id === p.id);
                        const d60p = chart.d60.placements.find((item) => item.id === p.id);
                        const isSel = selectedPlanet === p.id;
                        return (
                          <tr
                            key={p.id}
                            onClick={() => setSelectedPlanet(isSel ? null : p.id)}
                            className={`cursor-pointer transition-colors ${
                              isSel ? 'bg-[#131A26]' : 'hover:bg-[#0F1520]'
                            }`}
                          >
                            <td className="px-5 py-3 font-medium text-[#F1F5F9]">
                              {p.id}{' '}
                              <span className="font-normal text-[#64748B]">({p.sanskritName})</span>
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums text-[#E8ECF2]">
                              {p.siderealSign.split(' ')[0]} · H{p.vedicHouse}
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums text-[#CBD5E1]">
                              {d9p ? `${d9p.signName.split(' ')[0]} · H${d9p.house}` : '—'}
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums text-[#CBD5E1]">
                              {d10p ? `${d10p.signName.split(' ')[0]} · H${d10p.house}` : '—'}
                            </td>
                            <td className="px-4 py-3">
                              {d60p ? (
                                <div className="space-y-0.5">
                                  <div className="font-mono tabular-nums text-[#E5A93C]">
                                    {d60p.signName.split(' ')[0]} · H{d60p.house}
                                  </div>
                                  <div className="text-[10.5px] text-[#94A3B8]">
                                    #{d60p.shashtiamshaNumber} · {d60p.shashtiamshaDeity}
                                  </div>
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td
                              className={`px-5 py-3 text-right font-mono tabular-nums ${
                                d9p?.isVargottama ? 'text-[#38BDF8]' : 'text-[#64748B]'
                              }`}
                            >
                              {d9p?.isVargottama ? 'Yes' : '—'}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Yogas & Aspects Comparison Strip when in Compare Mode */}
            {zodiacMode === 'compare' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="border border-[#1E293B] bg-[#0B0F17] p-6">
                  <h2 className="mb-4 text-base font-semibold text-[#F8FAFC]">Classical Vedic Yogas</h2>
                  <div className="divide-y divide-[#1E293B]">
                    {chart.yogas.map((y) => (
                      <div key={y.name} className="flex items-start justify-between gap-4 py-3">
                        <div>
                          <p className="text-sm font-medium text-[#F1F5F9]">
                            {y.name} <span className="text-xs font-normal text-[#64748B]">· {y.category}</span>
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">{y.summary}</p>
                        </div>
                        <span
                          className={`shrink-0 font-mono text-[11px] ${
                            y.present ? 'text-[#E5A93C]' : 'text-[#64748B]'
                          }`}
                        >
                          {y.present ? 'Present' : 'Absent'}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="border border-[#1E293B] bg-[#0B0F17] p-6">
                  <h2 className="mb-4 text-base font-semibold text-[#F8FAFC]">Major Western Aspects</h2>
                  <div className="divide-y divide-[#1E293B]">
                    {chart.aspects.slice(0, 10).map((asp, idx) => (
                      <div key={idx} className="flex items-center justify-between py-3 text-xs">
                        <div>
                          <span className="font-medium text-[#F1F5F9]">
                            {asp.planetA} — {asp.planetB}
                          </span>
                          <span className="ml-2 text-[#94A3B8]">{asp.type}</span>
                        </div>
                        <span
                          className={`font-mono tabular-nums ${
                            asp.nature === 'Harmonious'
                              ? 'text-[#38BDF8]'
                              : asp.nature === 'Dynamic'
                              ? 'text-[#E5A93C]'
                              : 'text-[#94A3B8]'
                          }`}
                        >
                          {asp.angle.toFixed(1)}° (orb {asp.orb.toFixed(2)}°)
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>
        )}

        {/* ================= TRANSITS & DASHA ================= */}
        {activeNav === 'transits' && (
          <div className="space-y-10">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#1E293B] pb-5">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight text-[#F8FAFC]">
                  Live Transits & Vimshottari Dasha
                </h1>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Real-time Gochara sky positions for {chart.transits.timestampIso.slice(0, 10)} overlaid on your natal chart alongside your 120-year Dasha timeline.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-[#94A3B8]">
                  <CalendarClock className="h-4 w-4 text-[#E5A93C]" />
                  Sade Sati: <span className="text-[#F1F5F9]">{chart.transits.sadeSatiPhase}</span> · Jupiter from Moon:{' '}
                  <span className="text-[#F1F5F9]">House {chart.transits.jupiterFromMoonHouse}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReportOpen(true);
                    window.setTimeout(() => {
                      document.getElementById('sec-transits')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 120);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#1E293B] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-[#38BDF8] whitespace-nowrap transition-colors hover:border-[#334155] hover:text-[#7DD3FC]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Include in PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Gochara Overlay Wheel */}
              <div className="border border-[#1E293B] bg-[#0B0F17] p-6 lg:col-span-6">
                <h2 className="mb-4 text-base font-semibold text-[#F8FAFC]">
                  Sidereal Transit Overlay (Gochara)
                </h2>
                <WesternWheelChart
                  chart={chart}
                  showTransits
                  useSidereal
                  selectedPlanet={selectedPlanet}
                  onSelectPlanet={setSelectedPlanet}
                />
              </div>

              {/* Tight Live Transit Aspects */}
              <div className="border border-[#1E293B] bg-[#0B0F17] p-6 lg:col-span-6">
                <h2 className="mb-4 text-base font-semibold text-[#F8FAFC]">
                  Active Transit-to-Natal Aspects (≤ 4° Orb)
                </h2>
                {chart.transits.activeTransitAspects.length === 0 ? (
                  <p className="py-8 text-sm text-[#94A3B8]">
                    No outer or luminaries transit aspects fall inside a 4.0° orb today.
                  </p>
                ) : (
                  <div className="divide-y divide-[#1E293B]">
                    {chart.transits.activeTransitAspects.map((t, idx) => (
                      <div key={idx} className="flex items-center justify-between py-3 text-xs">
                        <span className="text-[#E8ECF2]">
                          Transit <span className="font-mono text-[#38BDF8]">{t.transitPlanet}</span>{' '}
                          {t.aspect.toLowerCase()} natal{' '}
                          <span className="font-mono text-[#E5A93C]">{t.natalPlanet}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[#94A3B8]">
                          Orb {t.orb.toFixed(2)}°
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <h3 className="mt-6 mb-3 border-t border-[#1E293B] pt-4 text-sm font-semibold text-[#F8FAFC]">
                  Current Planetary Positions (Sidereal)
                </h3>
                <div className="grid grid-cols-3 gap-x-4 gap-y-2 text-xs">
                  {chart.transits.planets
                    .filter((p) => p.isClassicalVedic)
                    .map((p) => (
                      <div key={p.id} className="flex items-center justify-between font-mono tabular-nums">
                        <span className="text-[#94A3B8]">{p.symbol}</span>
                        <span className="text-[#CBD5E1]">
                          {p.siderealSign.split(' ')[0].slice(0, 3)} {Math.floor(p.siderealDegreeInSign)}°
                          {p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu' ? 'R' : ''}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            {/* Vimshottari Dasha 120-Year Timeline */}
            <section className="border border-[#1E293B] bg-[#0B0F17]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] px-6 py-4">
                <div>
                  <h2 className="text-base font-semibold text-[#F8FAFC]">
                    Vimshottari Mahadasha & Antardasha Timeline
                  </h2>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    Derived from natal Moon longitude in {chart.moonNakshatra}. Click any period to expand sub-dashas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportDashaCsv}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#334155] bg-[#070A10] px-3 py-1.5 text-xs font-medium text-[#E8ECF2] whitespace-nowrap transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>

              {/* Proportional timeline bar */}
              <div className="flex h-10 w-full overflow-hidden border-b border-[#1E293B]">
                {chart.dashas.map((d) => {
                  const pct = (d.durationYears / 120) * 100;
                  return (
                    <button
                      key={`${d.lord}-${d.startDate}`}
                      type="button"
                      onClick={() => setExpandedDasha(expandedDasha === d.lord ? null : d.lord)}
                      style={{ width: `${Math.max(4, pct)}%` }}
                      title={`${d.lord} (${d.startDate} to ${d.endDate})`}
                      className={`flex items-center justify-center border-r border-[#070A10] font-mono text-[10px] transition-colors ${
                        d.isCurrent
                          ? 'bg-[#E5A93C] font-semibold text-[#070A10]'
                          : expandedDasha === d.lord
                          ? 'bg-[#1E293B] text-[#F8FAFC]'
                          : 'bg-[#0F1520] text-[#94A3B8] hover:bg-[#192231]'
                      }`}
                    >
                      {d.lord.slice(0, 3)}
                    </button>
                  );
                })}
              </div>

              {/* Specific Transit Triggers for Active or Selected Antardasha Sub-Period */}
              {(selectedSubPeriod ??
                (chart.currentMahadasha && chart.currentAntardasha
                  ? { mahaLord: chart.currentMahadasha.lord, sub: chart.currentAntardasha }
                  : null)) && (
                <DashaTriggersPanel
                  chart={chart}
                  mahadashaLord={
                    (selectedSubPeriod?.mahaLord ?? chart.currentMahadasha!.lord)
                  }
                  subPeriod={selectedSubPeriod?.sub ?? chart.currentAntardasha!}
                  onResetToActive={
                    chart.currentMahadasha && chart.currentAntardasha
                      ? () =>
                          setSelectedSubPeriod({
                            mahaLord: chart.currentMahadasha!.lord,
                            sub: chart.currentAntardasha!,
                          })
                      : undefined
                  }
                />
              )}

              {/* Expandable period list */}
              <div className="divide-y divide-[#1E293B]">
                {chart.dashas.map((m) => {
                  const isOpen = expandedDasha === m.lord;
                  return (
                    <div key={`${m.lord}-${m.startDate}`}>
                      <button
                        type="button"
                        onClick={() => setExpandedDasha(isOpen ? null : m.lord)}
                        className="flex w-full items-center justify-between px-6 py-3.5 text-left transition-colors hover:bg-[#0F1520]"
                      >
                        <div className="flex items-center gap-3">
                          {isOpen ? (
                            <ChevronDown className="h-4 w-4 text-[#94A3B8]" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-[#94A3B8]" />
                          )}
                          <span className={`text-sm font-medium ${m.isCurrent ? 'text-[#E5A93C]' : 'text-[#F1F5F9]'}`}>
                            {m.lord} Mahadasha
                          </span>
                          {m.isCurrent && <span className="text-xs text-[#E5A93C]">· Active</span>}
                        </div>
                        <div className="font-mono text-xs tabular-nums text-[#94A3B8]">
                          {m.startDate} — {m.endDate} · {m.durationYears.toFixed(1)}y
                        </div>
                      </button>

                      {isOpen && (
                        <div className="grid grid-cols-1 gap-x-8 gap-y-2 border-t border-[#1E293B] bg-[#070A10]/60 px-12 py-4 sm:grid-cols-2 lg:grid-cols-3">
                          {m.antardashas.map((sub) => {
                            const isSelected =
                              selectedSubPeriod?.mahaLord === m.lord &&
                              selectedSubPeriod?.sub.lord === sub.lord &&
                              selectedSubPeriod?.sub.startDate === sub.startDate;
                            return (
                              <button
                                key={`${sub.lord}-${sub.startDate}`}
                                type="button"
                                onClick={() => setSelectedSubPeriod({ mahaLord: m.lord, sub })}
                                className={`flex items-center justify-between border-b py-1.5 text-left text-xs transition-colors ${
                                  isSelected
                                    ? 'border-[#E5A93C] text-[#F8FAFC]'
                                    : 'border-[#1E293B]/60 hover:border-[#334155]'
                                }`}
                              >
                                <span
                                  className={
                                    isSelected || sub.isCurrent
                                      ? 'font-medium text-[#E5A93C]'
                                      : 'text-[#CBD5E1]'
                                  }
                                >
                                  {m.lord} / {sub.lord}
                                  {sub.isCurrent ? ' · Now' : ''}
                                  {isSelected && !sub.isCurrent ? ' · Viewing' : ''}
                                </span>
                                <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                                  {sub.startDate.slice(0, 7)} → {sub.endDate.slice(0, 7)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Multi-System Comparison & Live Panchang / Electional / Horary Checker */}
            <SystemsPanchangPanel chart={chart} />
          </div>
        )}

        {/* ================= AI ASTROLOGICAL ASSISTANT ================= */}
        {activeNav === 'assistant' && (
          <AssistantStudio
            profileId={activeProfileId}
            chart={chart}
            language={reportLanguage}
            onLanguageChange={setReportLanguage}
            threads={chatThreads}
            activeThreadId={activeThreadId}
            onSelectThread={setActiveThreadId}
            onUpdateThreads={setChatThreads}
            onLogHypothesis={handleLogHypothesis}
            buildChartSummary={buildChartSummary}
            buildQuboSummary={buildQuboSummary}
          />
        )}

        {/* ================= QUANTUM LAB ================= */}
        {activeNav === 'quantum' && (
          <div className="space-y-10">
            {/* Banner */}
            <section className="relative overflow-hidden border border-[#1E293B] bg-[#0B0F17]">
              <img
                src={QUANTUM_IMAGE_URL}
                alt="Macro view of a dark cryogenic quantum processor wafer with gold micro-resonators"
                referrerPolicy="no-referrer"
                className="h-52 w-full object-cover object-center opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#070A10]/95 via-[#070A10]/75 to-transparent" />
              <div className="absolute inset-0 flex flex-col justify-center px-8 py-6">
                <p className="text-xs font-medium text-[#38BDF8]">Classical Simulated Annealing · QUBO Formulation</p>
                <h1 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-[#F8FAFC]">
                  Quantum-Inspired Optimization Lab
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#CBD5E1]">
                  Encodes the nine classical Grahas as binary variables x_i ∈ &#123;0,1&#125;. Linear biases encode
                  Sidereal dignity, house placement, and active Dasha lord; quadratic couplings Q_ij encode aspect
                  harmony and tension. Runs classical simulated annealing — not physical quantum hardware.
                </p>
              </div>
            </section>

            {/* Asymmetric Controls + Matrix + Curve */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Solver Parameter Controls */}
              <aside className="flex flex-col justify-between border border-[#1E293B] bg-[#0B0F17] p-6 lg:col-span-4">
                <div className="space-y-6">
                  <div className="border-b border-[#1E293B] pb-3">
                    <h2 className="text-base font-semibold text-[#F8FAFC]">Annealing Parameters</h2>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">Adjust Hamiltonian temperature and sampling budget.</p>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs">
                      <label htmlFor="q-beta" className="text-[#CBD5E1]">Inverse temperature (β)</label>
                      <span className="font-mono tabular-nums text-[#E5A93C]">{quboConfig.beta.toFixed(1)}</span>
                    </div>
                    <input
                      id="q-beta"
                      type="range"
                      min="0.5"
                      max="6.0"
                      step="0.1"
                      value={quboConfig.beta}
                      onChange={(e) => setQuboConfig({ ...quboConfig, beta: parseFloat(e.target.value) })}
                      className="mt-2 w-full accent-[#E5A93C]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs">
                      <label htmlFor="q-coupling" className="text-[#CBD5E1]">Aspect coupling scale (J)</label>
                      <span className="font-mono tabular-nums text-[#E5A93C]">
                        {quboConfig.couplingStrength.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="q-coupling"
                      type="range"
                      min="0.2"
                      max="2.0"
                      step="0.05"
                      value={quboConfig.couplingStrength}
                      onChange={(e) =>
                        setQuboConfig({ ...quboConfig, couplingStrength: parseFloat(e.target.value) })
                      }
                      className="mt-2 w-full accent-[#E5A93C]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs">
                      <label htmlFor="q-sweeps" className="text-[#CBD5E1]">Sweeps per shot</label>
                      <span className="font-mono tabular-nums text-[#CBD5E1]">{quboConfig.sweeps}</span>
                    </div>
                    <input
                      id="q-sweeps"
                      type="range"
                      min="40"
                      max="280"
                      step="20"
                      value={quboConfig.sweeps}
                      onChange={(e) => setQuboConfig({ ...quboConfig, sweeps: parseInt(e.target.value, 10) })}
                      className="mt-2 w-full accent-[#38BDF8]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs">
                      <label htmlFor="q-shots" className="text-[#CBD5E1]">Monte Carlo shots</label>
                      <span className="font-mono tabular-nums text-[#CBD5E1]">{quboConfig.shots}</span>
                    </div>
                    <input
                      id="q-shots"
                      type="range"
                      min="60"
                      max="400"
                      step="20"
                      value={quboConfig.shots}
                      onChange={(e) => setQuboConfig({ ...quboConfig, shots: parseInt(e.target.value, 10) })}
                      className="mt-2 w-full accent-[#38BDF8]"
                    />
                  </div>
                </div>

                <div className="mt-8 space-y-4 border-t border-[#1E293B] pt-4">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-[#64748B]">Shannon Entropy</p>
                      <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F8FAFC]">
                        {qubo.entropyBits.toFixed(3)} <span className="text-[11px] font-normal text-[#94A3B8]">bits</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Est. Spectral Gap</p>
                      <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#F8FAFC]">
                        {qubo.spectralGapApprox.toFixed(3)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuboConfig((prev) => ({ ...prev, seed: prev.seed + 17 }))}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#070A10] transition-colors hover:bg-[#F0B952]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Re-Run Annealing Solver
                  </button>
                </div>
              </aside>

              {/* Right: Matrix & Convergence */}
              <div className="grid grid-cols-1 gap-6 lg:col-span-8">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="border border-[#1E293B] bg-[#0B0F17] p-5">
                    <h2 className="mb-3 text-sm font-semibold text-[#F8FAFC]">9×9 QUBO Coupling Matrix</h2>
                    <QuboHeatmap result={qubo} />
                  </div>

                  <div className="flex flex-col justify-between border border-[#1E293B] bg-[#0B0F17] p-5">
                    <div>
                      <h2 className="mb-2 text-sm font-semibold text-[#F8FAFC]">Energy Convergence (Shot 1)</h2>
                      <p className="mb-3 text-xs text-[#94A3B8]">
                        Metropolis acceptance cools from T=2.60 to T={(1 / quboConfig.beta).toFixed(2)}.
                      </p>
                      <AnnealingCurve result={qubo} />
                    </div>
                    <div className="mt-3 border-t border-[#1E293B] pt-3 text-xs text-[#94A3B8]">
                      Expected energy ⟨H⟩ ={' '}
                      <span className="font-mono tabular-nums text-[#E8ECF2]">
                        {qubo.expectedEnergy.toFixed(4)}
                      </span>{' '}
                      · Ground state{' '}
                      <span className="font-mono tabular-nums text-[#E5A93C]">
                        |{qubo.bestSample.bitstring}⟩
                      </span>
                    </div>
                  </div>
                </div>

                {/* Top Sampled Eigenstates Table */}
                <div className="border border-[#1E293B] bg-[#0B0F17]">
                  <div className="flex items-baseline justify-between border-b border-[#1E293B] px-5 py-3.5">
                    <h2 className="text-sm font-semibold text-[#F8FAFC]">
                      Sampled Low-Energy States (Empirical Boltzmann Distribution)
                    </h2>
                    <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                      {quboConfig.shots} shots
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#1E293B] text-[#94A3B8]">
                          <th className="px-5 py-2.5 font-medium">Bitstring</th>
                          <th className="px-4 py-2.5 font-medium">Active Grahas</th>
                          <th className="px-4 py-2.5 font-medium text-right">Energy H(x)</th>
                          <th className="px-4 py-2.5 font-medium text-right">Hits</th>
                          <th className="px-5 py-2.5 font-medium text-right">Probability</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E293B]">
                        {qubo.topSamples.map((s, idx) => (
                          <tr key={s.bitstring} className={idx === 0 ? 'bg-[#131A26]/70' : ''}>
                            <td className="px-5 py-2.5 font-mono tabular-nums text-[#E5A93C]">
                              |{s.bitstring}⟩
                            </td>
                            <td className="px-4 py-2.5 text-[#CBD5E1]">
                              {s.activePlanets.length > 0 ? s.activePlanets.join(', ') : 'Empty state'}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#F1F5F9]">
                              {s.energy.toFixed(4)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#94A3B8]">
                              {s.count}
                            </td>
                            <td className="px-5 py-2.5 text-right font-mono tabular-nums text-[#38BDF8]">
                              {(s.probability * 100).toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Exclusive Quantum Lab: Exact 512-State Brute-Force Benchmark */}
                <div className="border border-[#1E293B] bg-[#0B0F17] p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1E293B] pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[#F8FAFC]">
                        Exact 512-State Brute-Force Benchmark (2⁹ Verification)
                      </h2>
                      <p className="mt-0.5 text-xs text-[#94A3B8]">
                        Exhaustively evaluates all {qubo.exactBenchmark.totalStates} binary Graha states in{' '}
                        <span className="font-mono tabular-nums text-[#CBD5E1]">
                          {qubo.exactBenchmark.solveMs.toFixed(2)} ms
                        </span>{' '}
                        to measure how closely simulated annealing reached the true global minimum.
                      </p>
                    </div>
                    <span
                      className={`font-mono text-[11px] font-medium ${
                        qubo.exactBenchmark.annealingMatchesExact
                          ? 'text-[#38BDF8]'
                          : 'text-[#E5A93C]'
                      }`}
                    >
                      {qubo.exactBenchmark.annealingMatchesExact
                        ? 'EXACT MATCH FOUND'
                        : `GAP ΔE = ${qubo.exactBenchmark.energyGap.toFixed(4)}`}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <p className="text-[11px] text-[#64748B]">True Ground State</p>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#E5A93C]">
                        |{qubo.exactBenchmark.bitstring}⟩
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#94A3B8]">
                        {qubo.exactBenchmark.activePlanets.length > 0
                          ? qubo.exactBenchmark.activePlanets.join(', ')
                          : 'Empty state'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">Exact Global Energy</p>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F8FAFC]">
                        {qubo.exactBenchmark.energy.toFixed(4)}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#94A3B8]">
                        2nd best: {qubo.exactBenchmark.secondLowestEnergy.toFixed(4)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">Exact Spectral Gap</p>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#38BDF8]">
                        {qubo.exactBenchmark.exactSpectralGap.toFixed(4)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#94A3B8]">ΔE₁₀ separation</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">Annealing Exact Hit Rate</p>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F8FAFC]">
                        {qubo.exactBenchmark.exactHitRatePct.toFixed(1)}%
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                        of {quboConfig.shots} Monte Carlo shots
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= SCIENTIFIC VALIDATION & BACKTESTING ================= */}
        {activeNav === 'validation' && (
          <div className="space-y-10">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#1E293B] pb-5">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight text-[#F8FAFC]">
                  Validation & Statistical Backtesting
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-[#94A3B8]">
                  Score falsifiable astrological hypotheses against random-chance base rates using Brier Score,
                  calibration curves, and Monte Carlo permutation tests.
                </p>
              </div>

              <div className="flex items-center rounded-md border border-[#1E293B] bg-[#0B0F17] p-0.5">
                <button
                  type="button"
                  onClick={() => setValidationView('null-sim')}
                  className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    validationView === 'null-sim' ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8]'
                  }`}
                >
                  Null Simulation
                </button>
                <button
                  type="button"
                  onClick={() => setValidationView('logged')}
                  className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    validationView === 'logged' ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8]'
                  }`}
                >
                  My Logged Trials ({trials.length})
                </button>
              </div>
            </div>

            {validationView === 'null-sim' && (
              <div className="flex flex-wrap items-center justify-between gap-4 border border-[#1E293B] bg-[#0B0F17] px-5 py-3.5 text-xs text-[#CBD5E1]">
                <span>
                  Viewing an explicitly synthetic null-hypothesis baseline (random outcomes drawn independently at 50% base rate) to inspect calibration behavior.
                </span>
                <label className="flex items-center gap-3 whitespace-nowrap font-mono tabular-nums text-[#94A3B8]">
                  Samples N = {nullSampleSize}
                  <input
                    type="range"
                    min="20"
                    max="120"
                    step="10"
                    value={nullSampleSize}
                    onChange={(e) => setNullSampleSize(parseInt(e.target.value, 10))}
                    className="w-28 accent-[#38BDF8]"
                  />
                </label>
              </div>
            )}

            {/* 4-Column Metric Strip */}
            <section className="grid grid-cols-1 divide-y divide-[#1E293B] border border-[#1E293B] bg-[#0B0F17] sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
              <div className="p-5">
                <p className="text-xs text-[#94A3B8]">Brier Score (lower is better)</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#F8FAFC]">
                  {researchMetrics.brierScore !== null ? researchMetrics.brierScore.toFixed(4) : '—'}
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-[#94A3B8]">
                  Baseline:{' '}
                  {researchMetrics.baselineBrier !== null ? researchMetrics.baselineBrier.toFixed(4) : '—'}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#94A3B8]">Brier Skill Score</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#E5A93C]">
                  {researchMetrics.brierSkillScore !== null
                    ? researchMetrics.brierSkillScore.toFixed(4)
                    : '—'}
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">≤ 0 means no edge over base rate</p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#94A3B8]">Permutation p-value</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#38BDF8]">
                  {researchMetrics.permutationPValue !== null
                    ? researchMetrics.permutationPValue.toFixed(3)
                    : '—'}
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">400 random shuffles vs H₀</p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#94A3B8]">Resolved / Pending</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#F8FAFC]">
                  {researchMetrics.resolvedCount} / {researchMetrics.pendingCount}
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-[#94A3B8]">
                  Log loss: {researchMetrics.logLoss !== null ? researchMetrics.logLoss.toFixed(3) : '—'}
                </p>
              </div>
            </section>

            {/* Charts */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="border border-[#1E293B] bg-[#0B0F17] p-6">
                <h2 className="text-base font-semibold text-[#F8FAFC]">Reliability / Calibration Diagram</h2>
                <p className="mb-4 text-xs text-[#94A3B8]">
                  Perfectly calibrated probabilities lie along the dashed diagonal.
                </p>
                <CalibrationChart metrics={researchMetrics} />
              </div>
              <div className="border border-[#1E293B] bg-[#0B0F17] p-6">
                <h2 className="text-base font-semibold text-[#F8FAFC]">Monte Carlo Permutation Test</h2>
                <p className="mb-4 text-xs text-[#94A3B8]">
                  Distribution of skill scores when outcomes are shuffled randomly.
                </p>
                <PermutationHistogram metrics={researchMetrics} />
              </div>
            </div>

            {/* Log a Manual Testable Prediction */}
            <section className="border border-[#1E293B] bg-[#0B0F17] p-6">
              <h2 className="text-base font-semibold text-[#F8FAFC]">Log a Falsifiable Prediction Trial</h2>
              <form onSubmit={handleAddManualTrial} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-5">
                  <label htmlFor="trial-claim" className="block text-xs text-[#94A3B8]">
                    Testable Claim
                  </label>
                  <input
                    id="trial-claim"
                    type="text"
                    required
                    value={newClaim}
                    onChange={(e) => setNewClaim(e.target.value)}
                    placeholder="e.g. Receive at least 2 interview invitations in next 30 days"
                    className="mt-1 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#E5A93C]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="trial-domain" className="block text-xs text-[#94A3B8]">
                    Domain
                  </label>
                  <select
                    id="trial-domain"
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value as ValidationTrial['domain'])}
                    className="mt-1 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-2.5 py-2 text-xs text-[#F8FAFC] outline-none focus:border-[#E5A93C]"
                  >
                    <option value="Career">Career</option>
                    <option value="Relationships">Relationships</option>
                    <option value="Focus">Focus</option>
                    <option value="Wellbeing">Wellbeing</option>
                    <option value="Decision">Decision</option>
                  </select>
                </div>
                <div className="md:col-span-1">
                  <label htmlFor="trial-days" className="block text-xs text-[#94A3B8]">
                    Days
                  </label>
                  <input
                    id="trial-days"
                    type="number"
                    min="1"
                    max="365"
                    value={newDays}
                    onChange={(e) => setNewDays(parseInt(e.target.value, 10) || 30)}
                    className="mt-1 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-2 py-2 font-mono text-xs tabular-nums text-[#F8FAFC] outline-none focus:border-[#E5A93C]"
                  />
                </div>
                <div className="md:col-span-1">
                  <label htmlFor="trial-prob" className="block text-xs text-[#94A3B8]">
                    Pred %
                  </label>
                  <input
                    id="trial-prob"
                    type="number"
                    min="1"
                    max="99"
                    value={newProb}
                    onChange={(e) => setNewProb(parseInt(e.target.value, 10) || 50)}
                    className="mt-1 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-2 py-2 font-mono text-xs tabular-nums text-[#F8FAFC] outline-none focus:border-[#E5A93C]"
                  />
                </div>
                <div className="md:col-span-1">
                  <label htmlFor="trial-base" className="block text-xs text-[#94A3B8]">
                    Base %
                  </label>
                  <input
                    id="trial-base"
                    type="number"
                    min="1"
                    max="99"
                    value={newBaseRate}
                    onChange={(e) => setNewBaseRate(parseInt(e.target.value, 10) || 50)}
                    className="mt-1 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-2 py-2 font-mono text-xs tabular-nums text-[#F8FAFC] outline-none focus:border-[#E5A93C]"
                  />
                </div>
                <div className="flex items-end md:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#E5A93C] px-3 py-2 text-xs font-semibold text-[#070A10] transition-colors hover:bg-[#F0B952]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Trial
                  </button>
                </div>
              </form>
            </section>

            {/* Logged Trials Ledger */}
            {validationView === 'logged' && (
              <section className="border border-[#1E293B] bg-[#0B0F17]">
                <div className="border-b border-[#1E293B] px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">Logged Hypothesis Ledger</h2>
                </div>
                {trials.length === 0 ? (
                  <p className="px-5 py-10 text-center text-sm text-[#94A3B8]">
                    No logged predictions yet. Add a testable trial above or click &ldquo;Log Trial&rdquo; on any hypothesis returned by the seven AI agents.
                  </p>
                ) : (
                  <div className="divide-y divide-[#1E293B]">
                    {trials.map((t) => (
                      <div
                        key={t.id}
                        className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                            <span>{t.domain}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{t.createdAt}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{t.timeframeDays}d</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-[#CBD5E1]">
                              P={Math.round(t.predictedProb * 100)}% (base {Math.round(t.baseRate * 100)}%)
                            </span>
                          </div>
                          <p className="text-sm text-[#F1F5F9]">{t.claim}</p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleResolveTrial(t.id, 1)}
                            className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                              t.outcome === 1
                                ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#E5A93C]'
                                : 'border-[#1E293B] text-[#94A3B8] hover:border-[#334155] hover:text-[#F8FAFC]'
                            }`}
                          >
                            Occurred
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveTrial(t.id, 0)}
                            className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                              t.outcome === 0
                                ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                                : 'border-[#1E293B] text-[#94A3B8] hover:border-[#334155] hover:text-[#F8FAFC]'
                            }`}
                          >
                            Did Not
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTrial(t.id)}
                            aria-label="Delete trial"
                            className="p-1.5 text-[#64748B] transition-colors hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="no-print mt-16 border-t border-[#1E293B] bg-[#070A10]">
        <div className="mx-auto flex max-w-[1400px] flex-col justify-between gap-3 px-6 py-6 text-xs text-[#64748B] sm:flex-row sm:items-center">
          <p>
            Sidereal — Quantum physics has not scientifically established planetary influence on human destiny.
            Astrological frameworks and QUBO explorations are provided for research and reflection.
          </p>
          <div className="flex flex-wrap items-center gap-4 whitespace-nowrap">
            <button
              type="button"
              onClick={() => {
                setGuidesTab('guides');
                setGuidesOpen(true);
              }}
              className="hover:text-[#E5A93C]"
            >
              Beginner Guides
            </button>
            <button
              type="button"
              onClick={() => {
                setGuidesTab('whitepaper');
                setGuidesOpen(true);
              }}
              className="hover:text-[#E5A93C]"
            >
              Whitepaper
            </button>
            <button
              type="button"
              onClick={() => {
                setGuidesTab('feedback');
                setGuidesOpen(true);
              }}
              className="hover:text-[#E5A93C]"
            >
              Feedback
            </button>
            <span className="font-mono">Lahiri &amp; Tropical</span>
          </div>
        </div>
      </footer>

      <BirthProfileDrawer
        open={drawerOpen}
        profile={profile}
        savedProfiles={savedProfiles}
        activeProfileId={activeProfileId}
        onClose={() => setDrawerOpen(false)}
        onApply={handleApplyProfile}
        onSelectSaved={handleSelectSavedProfile}
        onDeleteSaved={handleDeleteSavedProfile}
      />

      <FinalReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        language={reportLanguage}
        onLanguageChange={setReportLanguage}
        chart={chart}
        qubo={qubo}
        chineseProfile={chineseProfile}
        todayPanchang={todayPanchang}
        trials={trials}
        agentResult={agentResult}
        problemAnswers={problemAnswers}
        generatingAgents={agentLoading}
        onRegenerateReport={(lang) => void runSevenAgents(undefined, lang)}
      />

      <GuidesFeedbackModal
        key={`${guidesOpen}-${guidesTab}`}
        open={guidesOpen}
        onClose={() => setGuidesOpen(false)}
        chart={chart}
        initialTab={guidesTab}
      />

      <PlansModal
        open={plansOpen}
        onClose={() => setPlansOpen(false)}
        activeProfileName={chart.profile.name}
        defaultLanguage={reportLanguage}
        onOpenFreeKundli={() => {
          setActiveNav('chart');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {activeNav !== 'assistant' && (
        <AstrologyChatDrawer
          open={chatOpen}
          onOpenChange={setChatOpen}
          onExpandToStudio={() => setActiveNav('assistant')}
          chart={chart}
          profileName={chart.profile.name}
          language={reportLanguage}
          onLanguageChange={setReportLanguage}
          threads={chatThreads}
          activeThreadId={activeThreadId}
          onSelectThread={setActiveThreadId}
          onUpdateThreads={setChatThreads}
          buildChartSummary={buildChartSummary}
          buildQuboSummary={buildQuboSummary}
        />
      )}
    </div>
  );
}
