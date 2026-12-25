import { useState } from 'react';
import { BookOpen, Compass, Download, MessageSquareHeart, Trash2, X } from 'lucide-react';
import { formatDMS } from '../lib/ephemeris';
import type { ComputedChart } from '../lib/types';

interface FeedbackEntry {
  id: string;
  category: 'D1 Interpretation' | 'Ayanamsa & Accuracy' | 'Quantum Lab' | 'AI Assistant' | 'UI & Guides';
  rating: number;
  note: string;
  createdAt: string;
}

interface GuidesFeedbackModalProps {
  open: boolean;
  onClose: () => void;
  chart: ComputedChart;
  initialTab?: 'guides' | 'whitepaper' | 'feedback';
}

const FEEDBACK_STORAGE_KEY = 'sidereal_community_feedback_v1';

function loadFeedback(): FeedbackEntry[] {
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FeedbackEntry[]) : [];
  } catch {
    return [];
  }
}

function saveFeedback(entries: FeedbackEntry[]): void {
  try {
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(entries.slice(0, 50)));
  } catch {
    // Ignore storage error
  }
}

const BEGINNER_GUIDES: ReadonlyArray<{ title: string; steps: string[] }> = [
  {
    title: '1. Start With Exact Birth Data',
    steps: [
      'Open Edit Birth Data from the toolbar and enter date, exact local time, and search your birthplace so latitude, longitude, and UTC offset match.',
      'Even a 2-minute difference can shift the D60 Shashtiamsha Ascendant, while 10–15 minutes can shift D9 Navamsa or D10 Dashamsa.',
    ],
  },
  {
    title: '2. Read the D1 Rashi & Divisional Charts',
    steps: [
      'Begin with D1 Rashi: read your Lagna (1st house), its Lagna lord placement, and your Moon Nakshatra in the D1 Textual Interpretation panel.',
      'Switch the diamond chart selector to D9 Navamsa (inner strength & marriage), D10 Dashamsa (career), and D60 Shashtiamsha (fine-grained past-karma divisions).',
    ],
  },
  {
    title: '3. Connect Timing via Dasha & Transits',
    steps: [
      'Open Transits & Dasha to see your active Vimshottari Mahadasha and Antardasha lords alongside live Gochara positions of Saturn (Sade Sati) and Jupiter.',
      'Themes tend to express most strongly when the active Dasha lord and slow transits activate the same natal houses or planets.',
    ],
  },
  {
    title: '4. Explore the Quantum Lab & Exact Benchmark',
    steps: [
      'The Quantum Lab encodes the 9 classical Grahas as binary variables (xᵢ ∈ {0,1}) scored by dignity, house placement, active Dasha, and aspect couplings.',
      'Compare Simulated Annealing against the Exact 512-State Brute-Force Benchmark to inspect whether sampling found the true global ground state.',
    ],
  },
  {
    title: '5. Verify Claims with Brier Scoring',
    steps: [
      'Use the Validation tab to log testable hypotheses with realistic probabilities (e.g. 55% over 30 days) and mark outcomes Occurred or Did Not.',
      'A Brier Skill Score ≤ 0 means the prediction performed no better than random-chance base rates.',
    ],
  },
];

export function GuidesFeedbackModal({
  open,
  onClose,
  chart,
  initialTab = 'guides',
}: GuidesFeedbackModalProps) {
  const [tab, setTab] = useState<'guides' | 'whitepaper' | 'feedback'>(initialTab);
  const [entries, setEntries] = useState<FeedbackEntry[]>(() => loadFeedback());
  const [category, setCategory] = useState<FeedbackEntry['category']>('D1 Interpretation');
  const [rating, setRating] = useState(5);
  const [note, setNote] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    const entry: FeedbackEntry = {
      id: `fb-${Date.now()}`,
      category,
      rating,
      note: note.trim().slice(0, 600),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const next = [entry, ...entries];
    setEntries(next);
    saveFeedback(next);
    setNote('');
    setSubmittedNotice(true);
    window.setTimeout(() => setSubmittedNotice(false), 2400);
  };

  const handleDelete = (id: string) => {
    const next = entries.filter((x) => x.id !== id);
    setEntries(next);
    saveFeedback(next);
  };

  const handleExportFeedback = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sidereal-feedback-log.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-label="Guides, Algorithm Whitepaper & Community Feedback"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden border border-[#334155] bg-[#0B0F17] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1E293B] bg-[#070A10] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Guides, Whitepaper & Community Feedback
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Tutorials, Lahiri Ayanamsa precision notes, calculation algorithms, and local feedback log.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded border border-[#1E293B] text-[#94A3B8] hover:text-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#1E293B] bg-[#070A10] px-5">
          {(
            [
              { id: 'guides', label: 'Beginner Guides', icon: BookOpen },
              { id: 'whitepaper', label: 'Algorithm Whitepaper', icon: Compass },
              { id: 'feedback', label: `Feedback (${entries.length})`, icon: MessageSquareHeart },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs font-medium transition-colors ${
                tab === id
                  ? 'border-[#E5A93C] text-[#F8FAFC]'
                  : 'border-transparent text-[#94A3B8] hover:text-[#E8ECF2]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs leading-relaxed text-[#CBD5E1]">
          {tab === 'guides' && (
            <div className="space-y-4">
              {BEGINNER_GUIDES.map((g) => (
                <div key={g.title} className="space-y-2 border border-[#1E293B] bg-[#070A10] p-4">
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">{g.title}</h3>
                  <ul className="space-y-1.5 text-[#CBD5E1]">
                    {g.steps.map((s, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="font-mono text-[#E5A93C]">•</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {tab === 'whitepaper' && (
            <div className="space-y-4">
              <div className="border border-[#E5A93C]/40 bg-[#070A10] p-4">
                <p className="text-[11px] font-medium text-[#E5A93C]">
                  Active Profile Precision Readout · {chart.profile.name}
                </p>
                <div className="mt-2 grid grid-cols-1 gap-3 font-mono text-xs tabular-nums sm:grid-cols-3">
                  <div>
                    <p className="font-sans text-[10.5px] text-[#94A3B8]">Lahiri Ayanamsa</p>
                    <p className="mt-0.5 text-[#F8FAFC]">{formatDMS(chart.ayanamsa)}</p>
                  </div>
                  <div>
                    <p className="font-sans text-[10.5px] text-[#94A3B8]">Julian Day (UTC)</p>
                    <p className="mt-0.5 text-[#F8FAFC]">{chart.julianDay.toFixed(5)}</p>
                  </div>
                  <div>
                    <p className="font-sans text-[10.5px] text-[#94A3B8]">Sidereal Ascendant</p>
                    <p className="mt-0.5 text-[#38BDF8]">{formatDMS(chart.siderealAscendant)}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 border border-[#1E293B] bg-[#070A10] p-4">
                <h3 className="text-sm font-semibold text-[#F8FAFC]">
                  1. Lahiri Chitrapaksha Ayanamsa Model
                </h3>
                <p>
                  Sidereal longitudes subtract the Lahiri Chitrapaksha precession offset from Tropical longitudes:
                </p>
                <p className="rounded border border-[#1E293B] bg-[#0B0F17] px-3 py-2 font-mono text-[11px] text-[#E5A93C]">
                  A(T) = 23.857083° + 1.3969713°·T + 0.0003086°·T², where T = (JD − 2451545.0) / 36525
                </p>
                <p className="text-[#94A3B8]">
                  Calibrated to 23°51&prime;25.5&Prime; at J2000.0 (arc-minute accuracy across 1900–2100 CE; does not include short-period nutation terms).
                </p>
              </div>

              <div className="space-y-2 border border-[#1E293B] bg-[#070A10] p-4">
                <h3 className="text-sm font-semibold text-[#F8FAFC]">
                  2. Planetary Ephemeris &amp; Divisional Harmonics
                </h3>
                <p>
                  Planetary positions solve Kepler&rsquo;s equation (Newton-Raphson, tol 10⁻⁹ rad) over Paul Schlyter / Meeus J2000.0 orbital elements, plus Meeus principal lunar terms (~0.05° Moon accuracy) and mean ascending lunar node (Rahu/Ketu).
                </p>
                <p className="text-[#94A3B8]">
                  Harmonics: D9 Navamsa (3°20&prime; segments, modality start rule), D10 Dashamsa (3°00&prime; segments, odd/even 9th start rule), and D60 Shashtiamsha (0°30&prime; segments, sign advancement + BPHS forward/reverse 60 deity sequence).
                </p>
              </div>

              <div className="space-y-2 border border-[#1E293B] bg-[#070A10] p-4">
                <h3 className="text-sm font-semibold text-[#F8FAFC]">
                  3. QUBO Formulation &amp; Exact 512-State Benchmark
                </h3>
                <p>
                  The 9 classical Vedic Grahas map to binary variables x ∈ {'{0,1}⁹'} minimizing H(x) = xᵀQx. Diagonal terms Qᵢᵢ reflect dignity, house class, retrograde state, and active Dasha lords; off-diagonal terms Qᵢⱼ encode aspect attraction/tension scaled by coupling J.
                </p>
                <p className="text-[#94A3B8]">
                  Because 2⁹ = 512 states is small, Sidereal runs classical Metropolis simulated annealing alongside a deterministic exact 512-state solver so users can measure the approximation gap directly. This does not run on physical quantum hardware.
                </p>
              </div>

              <div className="space-y-2 border border-[#1E293B] bg-[#070A10] p-4">
                <h3 className="text-sm font-semibold text-[#F8FAFC]">
                  4. Scientific Validation Metrics
                </h3>
                <p>
                  Logged hypotheses are evaluated via Brier Score (mean squared probability error), Brier Skill Score relative to base rates, log loss, reliability bins, and a 400-shuffle Monte Carlo permutation test.
                </p>
              </div>
            </div>
          )}

          {tab === 'feedback' && (
            <div className="space-y-5">
              <form onSubmit={handleSubmit} className="space-y-3 border border-[#1E293B] bg-[#070A10] p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="fb-cat" className="block text-[11px] text-[#94A3B8]">
                      Area
                    </label>
                    <select
                      id="fb-cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as FeedbackEntry['category'])}
                      className="mt-1 w-full rounded border border-[#1E293B] bg-[#0B0F17] px-2.5 py-2 text-xs text-[#F8FAFC] outline-none focus:border-[#E5A93C]"
                    >
                      <option value="D1 Interpretation">D1 Interpretation</option>
                      <option value="Ayanamsa & Accuracy">Ayanamsa & Accuracy</option>
                      <option value="Quantum Lab">Quantum Lab</option>
                      <option value="AI Assistant">AI Assistant</option>
                      <option value="UI & Guides">UI & Guides</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="fb-rating" className="block text-[11px] text-[#94A3B8]">
                      Rating ({rating} / 5)
                    </label>
                    <div className="mt-1 flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          className={`flex-1 rounded border py-1.5 font-mono text-xs transition-colors ${
                            rating === n
                              ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#E5A93C]'
                              : 'border-[#1E293B] bg-[#0B0F17] text-[#94A3B8] hover:text-[#F8FAFC]'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="fb-note" className="block text-[11px] text-[#94A3B8]">
                    Your Feedback or Feature Suggestion
                  </label>
                  <textarea
                    id="fb-note"
                    rows={3}
                    required
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Share what worked well (e.g. D1 chart clarity) or what you want improved next…"
                    className="mt-1 w-full resize-none rounded border border-[#1E293B] bg-[#0B0F17] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#E5A93C]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#64748B]">
                    {submittedNotice ? 'Saved locally to your feedback log.' : 'Stored locally in this browser; export anytime as JSON.'}
                  </span>
                  <button
                    type="submit"
                    className="rounded bg-[#E5A93C] px-4 py-1.5 text-xs font-semibold text-[#070A10] hover:bg-[#F0B952]"
                  >
                    Submit Feedback
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#F8FAFC]">
                    Submitted Notes ({entries.length})
                  </h3>
                  {entries.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportFeedback}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#38BDF8] hover:text-[#7DD3FC]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export JSON
                    </button>
                  )}
                </div>

                {entries.length === 0 ? (
                  <p className="border border-[#1E293B] bg-[#070A10] px-4 py-6 text-center text-xs text-[#64748B]">
                    No feedback submitted yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#1E293B] border border-[#1E293B] bg-[#070A10]">
                    {entries.map((entry) => (
                      <div key={entry.id} className="flex items-start justify-between gap-3 px-4 py-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-[#94A3B8]">
                            <span className="text-[#E5A93C]">{entry.category}</span>
                            <span>·</span>
                            <span className="font-mono">{entry.rating}/5</span>
                            <span>·</span>
                            <span className="font-mono">{entry.createdAt}</span>
                          </div>
                          <p className="text-xs text-[#E2E8F0]">{entry.note}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(entry.id)}
                          aria-label="Delete feedback entry"
                          className="p-1 text-[#475569] hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
