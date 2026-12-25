import { useState } from 'react';
import { ArrowRight, BookmarkPlus, Check, Loader2, Send } from 'lucide-react';
import type { AgentOutput, AgentSuiteResponse, ComputedChart, FocusHorizon, QuboResult, ValidationTrial } from '../lib/types';

interface AgentCouncilPanelProps {
  chart: ComputedChart;
  qubo: QuboResult;
  focus: FocusHorizon;
  onFocusChange: (focus: FocusHorizon) => void;
  result: AgentSuiteResponse | null;
  loading: boolean;
  error: string | null;
  onRun: (customQuestion?: string) => void;
  onLogHypothesis: (trial: Omit<ValidationTrial, 'id' | 'createdAt' | 'outcome'>) => void;
  buildChartSummary: () => Record<string, unknown>;
  buildQuboSummary: () => Record<string, unknown>;
}

const FOCUS_OPTIONS: FocusHorizon[] = [
  'General',
  'Career',
  'Relationships',
  'Daily Transit',
  'Monthly Outlook',
  'Yearly Outlook',
];

const AGENT_INDEX_ORDER = [
  { id: 'birth-chart', name: 'Birth Chart Agent', desc: 'Lagna, Rashi, Nakshatra & house placements' },
  { id: 'planetary-intelligence', name: 'Planetary Intelligence Agent', desc: 'Live transits, retrogrades & Gochara orbs' },
  { id: 'quantum-analysis', name: 'Quantum-Inspired Analysis Agent', desc: 'QUBO eigenstates, coupling & Shannon entropy' },
  { id: 'vedic-astrology', name: 'Vedic Astrology Agent', desc: 'Vimshottari Dasha, Antardasha & Yogas' },
  { id: 'western-astrology', name: 'Western Astrology Agent', desc: 'Tropical sign comparison & major aspects' },
  { id: 'ai-prediction', name: 'AI Prediction Agent', desc: 'Uncertainty-aware, testable hypotheses' },
  { id: 'research-validation', name: 'Astrology Research Agent', desc: 'Falsifiability, base rates & bias critique' },
] as const;

export function AgentCouncilPanel({
  focus,
  onFocusChange,
  result,
  loading,
  error,
  onRun,
  onLogHypothesis,
  buildChartSummary,
  buildQuboSummary,
}: AgentCouncilPanelProps) {
  const [selectedId, setSelectedId] = useState<string>('birth-chart');
  const [customPrompt, setCustomPrompt] = useState('');
  const [savedClaims, setSavedClaims] = useState<Record<string, boolean>>({});

  // Follow-up question state
  const [followUpQ, setFollowUpQ] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [followUpAnswers, setFollowUpAnswers] = useState<Array<{ agent: string; q: string; a: string }>>([]);

  const activeAgent: AgentOutput | undefined =
    result?.agents.find((a) => a.id === selectedId) ?? result?.agents[0];

  const handleSaveHypothesis = (h: AgentSuiteResponse['testableHypotheses'][number]) => {
    onLogHypothesis({
      domain: h.domain,
      claim: `${h.claim} (Falsified if: ${h.falsificationCriteria})`,
      timeframeDays: h.timeframeDays,
      predictedProb: h.modelProbability,
      baseRate: h.priorBaseRate,
      source: 'hypothesis',
    });
    setSavedClaims((prev) => ({ ...prev, [h.claim]: true }));
  };

  const handleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUpQ.trim()) return;
    setFollowUpLoading(true);
    setFollowUpError(null);
    try {
      const resp = await fetch('/api/agents/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentName: activeAgent?.name ?? 'Council Synthesis',
          agentRole: activeAgent?.role ?? 'Multi-agent synthesis',
          question: followUpQ.trim(),
          chartSummary: buildChartSummary(),
          quboSummary: buildQuboSummary(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to query agent.');
      }
      setFollowUpAnswers((prev) => [
        { agent: data.agentName, q: followUpQ.trim(), a: data.answer },
        ...prev.slice(0, 4),
      ]);
      setFollowUpQ('');
    } catch (err) {
      setFollowUpError(err instanceof Error ? err.message : 'Unable to reach AI service.');
    } finally {
      setFollowUpLoading(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Control bar */}
      <div className="flex flex-col gap-4 border-b border-[#1E293B] pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#1E293B] bg-[#0B0F17] p-1">
          {FOCUS_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onFocusChange(opt)}
              className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                focus === opt
                  ? 'bg-[#1E293B] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#E8ECF2]'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Optional research question (e.g. role change timing)"
            className="w-full min-w-[220px] rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#E5A93C] lg:w-72"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => onRun(customPrompt)}
            className="inline-flex items-center gap-2 rounded-md bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#070A10] whitespace-nowrap transition-colors hover:bg-[#F0B952] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />}
            {loading ? 'Analyzing…' : 'Run 7 Agents'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/35 bg-rose-950/25 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Main 2-column inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 7-Agent Selector Rail */}
        <div className="divide-y divide-[#1E293B] border border-[#1E293B] bg-[#0B0F17] lg:col-span-4">
          {AGENT_INDEX_ORDER.map((meta, idx) => {
            const out = result?.agents.find((a) => a.id === meta.id);
            const active = selectedId === meta.id;
            return (
              <button
                key={meta.id}
                type="button"
                onClick={() => setSelectedId(meta.id)}
                className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                  active ? 'bg-[#131A26] text-[#F8FAFC]' : 'text-[#CBD5E1] hover:bg-[#0F1520]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className={`truncate text-sm font-medium ${active ? 'text-[#E5A93C]' : 'text-[#E8ECF2]'}`}>
                      {meta.name}
                    </span>
                  </div>
                  <p className="mt-1 truncate pl-6 text-xs text-[#94A3B8]">
                    {out ? out.role : meta.desc}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[#64748B]">
                  {loading ? '…' : out ? 'Ready' : 'Idle'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Active Agent Reading + Q&A */}
        <div className="flex flex-col justify-between border border-[#1E293B] bg-[#0B0F17] p-6 lg:col-span-8">
          {loading && !result ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="h-5 w-5 animate-spin text-[#E5A93C]" />
              <p className="text-sm text-[#E8ECF2]">Synthesizing all seven agents from ephemeris and QUBO output…</p>
              <p className="text-xs text-[#64748B]"> Grounding Lagna, Vimshottari Dasha, live Gochara, and simulated annealing state.</p>
            </div>
          ) : activeAgent ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1E293B] pb-4">
                <div>
                  <h3 className="text-xl font-semibold text-[#F8FAFC]">{activeAgent.name}</h3>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    {activeAgent.role}
                    {activeAgent.confidenceRange ? ` · ${activeAgent.confidenceRange}` : ''}
                  </p>
                </div>
                {result && (
                  <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                    Focus: {result.focus} · {result.model}
                  </span>
                )}
              </div>

              <p className="max-w-[70ch] text-sm leading-relaxed text-[#E2E8F0]">{activeAgent.summary}</p>

              <div className="space-y-2.5 pt-1">
                <h4 className="text-xs font-semibold text-[#94A3B8]">Key Findings</h4>
                <ul className="space-y-2">
                  {activeAgent.keyFindings.map((finding, i) => (
                    <li key={i} className="flex gap-3 text-sm leading-relaxed text-[#CBD5E1]">
                      <span className="font-mono text-xs tabular-nums text-[#E5A93C] pt-0.5">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span>{finding}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-[#1E293B] pt-4 text-xs leading-relaxed text-[#94A3B8]">
                <span className="font-medium text-[#CBD5E1]">Uncertainty & Scope: </span>
                {activeAgent.uncertaintyNote}
              </div>
            </div>
          ) : (
            <div className="flex min-h-[280px] flex-col items-start justify-center space-y-4">
              <h3 className="text-xl font-semibold text-[#F8FAFC]">Seven-Agent Intelligence Pipeline</h3>
              <p className="max-w-[62ch] text-sm leading-relaxed text-[#94A3B8]">
                Run the orchestrated analysis to dispatch your computed Sidereal/Tropical ephemeris, Vimshottari
                Dasha timeline, live Gochara transits, and QUBO ground-state distribution across all seven specialized
                agents. Every generated prediction is returned as a falsifiable hypothesis paired with a prior base rate.
              </p>
              <button
                type="button"
                onClick={() => onRun(customPrompt)}
                className="inline-flex items-center gap-2 rounded-md bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#070A10] transition-colors hover:bg-[#F0B952]"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                Run Analysis Now
              </button>
            </div>
          )}

          {/* Direct Agent Follow-Up Input */}
          <div className="mt-6 border-t border-[#1E293B] pt-4">
            <form onSubmit={handleFollowUp} className="flex gap-2">
              <input
                type="text"
                value={followUpQ}
                onChange={(e) => setFollowUpQ(e.target.value)}
                placeholder={`Ask ${activeAgent?.name ?? 'the council'} about this chart or QUBO state…`}
                className="flex-1 rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#E5A93C]"
              />
              <button
                type="submit"
                disabled={followUpLoading || !followUpQ.trim()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#334155] bg-[#131A26] px-3.5 py-2 text-xs font-medium text-[#E8ECF2] whitespace-nowrap transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] disabled:opacity-50"
              >
                {followUpLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Ask
              </button>
            </form>
            {followUpError && <p className="mt-2 text-xs text-rose-300">{followUpError}</p>}
            {followUpAnswers.length > 0 && (
              <div className="mt-4 space-y-3 divide-y divide-[#1E293B]">
                {followUpAnswers.map((item, idx) => (
                  <div key={idx} className={idx > 0 ? 'pt-3' : ''}>
                    <p className="text-xs font-medium text-[#E5A93C]">
                      {item.agent} · <span className="font-normal text-[#94A3B8]">{item.q}</span>
                    </p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#CBD5E1]">{item.a}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Testable Hypotheses strip */}
      {result && result.testableHypotheses.length > 0 && (
        <div className="border-t border-[#1E293B] pt-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h4 className="text-base font-semibold text-[#F8FAFC]">Generated Testable Hypotheses</h4>
              <p className="mt-0.5 text-xs text-[#94A3B8]">{result.scientificNotice}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {result.testableHypotheses.map((h) => {
              const saved = Boolean(savedClaims[h.claim]);
              return (
                <div key={h.claim} className="flex flex-col justify-between border border-[#1E293B] bg-[#0B0F17] p-5">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                      <span>{h.domain}</span>
                      <span className="font-mono tabular-nums">{h.timeframeDays}d window</span>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#F1F5F9]">{h.claim}</p>
                    <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
                      Falsification: {h.falsificationCriteria}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#1E293B] pt-3">
                    <div className="font-mono text-[11px] tabular-nums text-[#CBD5E1]">
                      P={Math.round(h.modelProbability * 100)}% · Base={Math.round(h.priorBaseRate * 100)}%
                    </div>
                    <button
                      type="button"
                      disabled={saved}
                      onClick={() => handleSaveHypothesis(h)}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        saved ? 'text-[#38BDF8]' : 'text-[#E5A93C] hover:text-[#F5C469]'
                      }`}
                    >
                      {saved ? <Check className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
                      {saved ? 'Logged' : 'Log Trial'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
