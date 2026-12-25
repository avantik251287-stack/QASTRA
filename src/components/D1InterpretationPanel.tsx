import { useMemo, useState } from 'react';
import { BookOpen, Loader2, Sparkles } from 'lucide-react';
import {
  buildAllHouseInterpretations,
  buildLagnaSummary,
  buildPlanetDeepNote,
} from '../lib/d1Interpretation';
import type { ComputedChart } from '../lib/types';

interface D1InterpretationPanelProps {
  chart: ComputedChart;
  selectedPlanet: string | null;
  onSelectPlanet: (id: string) => void;
  buildChartSummary: () => Record<string, unknown>;
  buildQuboSummary: () => Record<string, unknown>;
}

export function D1InterpretationPanel({
  chart,
  selectedPlanet,
  onSelectPlanet,
  buildChartSummary,
  buildQuboSummary,
}: D1InterpretationPanelProps) {
  const [tab, setTab] = useState<'lagna' | 'houses' | 'planet'>('lagna');
  const [aiReading, setAiReading] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const lagnaSummary = useMemo(() => buildLagnaSummary(chart), [chart]);
  const houses = useMemo(() => buildAllHouseInterpretations(chart), [chart]);

  const effectivePlanet =
    selectedPlanet && chart.planets.some((p) => p.id === selectedPlanet && p.isClassicalVedic)
      ? selectedPlanet
      : 'Moon';
  const planetNote = useMemo(
    () => buildPlanetDeepNote(chart, effectivePlanet),
    [chart, effectivePlanet]
  );

  const classicalPlanets = useMemo(
    () => chart.planets.filter((p) => p.isClassicalVedic),
    [chart.planets]
  );

  const handleGenerateAiReading = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await fetch('/api/agents/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentName: 'D1 Rashi Interpreter',
          agentRole: 'Classical Vedic Kundli textual interpretation (BPHS & Phaladeepika)',
          question: `Write a deep, cohesive textual interpretation of this D1 Rashi chart focusing on ${chart.ascendantVedicSign} Lagna, its Lagna lord ${lagnaSummary.lagnaLord}, Moon in ${chart.moonNakshatra}, key present yogas, and how D9/D10/D60 qualify the D1 promise. Keep it clear, reflective, and non-deterministic.`,
          chartSummary: buildChartSummary(),
          quboSummary: buildQuboSummary(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not generate D1 interpretation.');
      }
      setAiReading(String(data.answer || ''));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI interpretation service.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <section className="border border-[#1E293B] bg-[#0B0F17]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#F8FAFC]">
            <BookOpen className="h-4 w-4 text-[#E5A93C]" />
            D1 Rashi Textual Interpretation
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Structured classical reading of Lagna, all 12 houses, and individual Graha placements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md border border-[#1E293B] bg-[#070A10] p-0.5">
            {(
              [
                { id: 'lagna', label: 'Lagna Synthesis' },
                { id: 'planet', label: 'Planet Focus' },
                { id: 'houses', label: '12 Houses' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  tab === item.id ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E8ECF2]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleGenerateAiReading()}
            disabled={aiLoading}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5A93C]/60 bg-[#070A10] px-3 py-1.5 text-[11px] font-medium text-[#E5A93C] whitespace-nowrap transition-colors hover:bg-[#131A26] disabled:opacity-50"
          >
            {aiLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            AI D1 Reading
          </button>
        </div>
      </div>

      <div className="space-y-4 p-5">
        {tab === 'lagna' && (
          <div className="space-y-3 text-[13px] leading-relaxed text-[#CBD5E1]">
            <p className="font-mono text-xs text-[#E5A93C]">
              {lagnaSummary.lagnaSign} · Lord: {lagnaSummary.lagnaLord}
              {lagnaSummary.lordPlacement
                ? ` in H${lagnaSummary.lordPlacement.vedicHouse} (${lagnaSummary.lordPlacement.dignityVedic})`
                : ''}
            </p>
            {lagnaSummary.paragraphs.map((para, i) => (
              <p key={i} className="max-w-[76ch]">
                {para}
              </p>
            ))}
          </div>
        )}

        {tab === 'planet' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {classicalPlanets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPlanet(p.id)}
                  className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    effectivePlanet === p.id
                      ? 'border-[#E5A93C]/70 bg-[#E5A93C]/10 text-[#E5A93C]'
                      : 'border-[#1E293B] bg-[#070A10] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {p.id}
                </button>
              ))}
            </div>

            {planetNote && (
              <div className="space-y-2 border border-[#1E293B] bg-[#070A10] p-4 text-xs leading-relaxed text-[#CBD5E1]">
                <p className="font-mono text-[12px] font-medium text-[#F8FAFC]">
                  {planetNote.headline}
                </p>
                <p>{planetNote.houseNote}</p>
                <p className="text-[#94A3B8]">{planetNote.dignityNote}</p>
                <p className="font-mono text-[11px] text-[#38BDF8]">{planetNote.vargaNote}</p>
              </div>
            )}
          </div>
        )}

        {tab === 'houses' && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {houses.map((h) => (
              <div
                key={h.house}
                className="space-y-1.5 border border-[#1E293B] bg-[#070A10] p-3.5 text-xs"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-medium text-[#F1F5F9]">{h.title}</p>
                  <span className="font-mono text-[10.5px] text-[#E5A93C]">
                    {h.signName.split(' ')[0]}
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B]">{h.domain}</p>
                <p className="text-[11.5px] leading-relaxed text-[#CBD5E1]">{h.reading}</p>
              </div>
            ))}
          </div>
        )}

        {aiError && (
          <div className="rounded border border-rose-900/60 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
            {aiError}
          </div>
        )}

        {aiReading && (
          <div className="space-y-2 border-t border-[#1E293B] pt-4">
            <p className="text-[11px] font-medium text-[#38BDF8]">
              Generative AI D1 Rashi Synthesis
            </p>
            <div className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#E2E8F0]">
              {aiReading}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
