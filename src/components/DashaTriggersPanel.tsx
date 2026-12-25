import { useMemo, useState } from 'react';
import { computeAntardashaTriggers } from '../lib/ephemeris';
import type { AntardashaPeriod, ComputedChart, DashaTransitTrigger, PlanetId } from '../lib/types';

interface DashaTriggersPanelProps {
  chart: ComputedChart;
  mahadashaLord: PlanetId;
  subPeriod: AntardashaPeriod;
  onResetToActive?: () => void;
}

type TriggerFilter = 'all' | 'upcoming' | 'high' | 'Jupiter' | 'Saturn' | 'nodes';

function colorForPlanet(p: DashaTransitTrigger['transitPlanet']): string {
  if (p === 'Saturn') return '#E5A93C';
  if (p === 'Jupiter') return '#38BDF8';
  if (p === 'Mars') return '#F87171';
  return '#CBD5E1';
}

function dateToMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d, 12);
}

export function DashaTriggersPanel({
  chart,
  mahadashaLord,
  subPeriod,
  onResetToActive,
}: DashaTriggersPanelProps) {
  const [filter, setFilter] = useState<TriggerFilter>('all');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const triggers = useMemo(
    () => computeAntardashaTriggers(chart, mahadashaLord, subPeriod),
    [chart, mahadashaLord, subPeriod]
  );

  const filtered = useMemo(() => {
    return triggers.filter((t) => {
      if (filter === 'upcoming') return t.status === 'upcoming' || t.status === 'active';
      if (filter === 'high') return t.significance === 'High';
      if (filter === 'Jupiter') return t.transitPlanet === 'Jupiter';
      if (filter === 'Saturn') return t.transitPlanet === 'Saturn';
      if (filter === 'nodes') return t.transitPlanet === 'Rahu' || t.transitPlanet === 'Ketu';
      return true;
    });
  }, [triggers, filter]);

  const startMs = dateToMs(subPeriod.startDate);
  const endMs = dateToMs(subPeriod.endDate);
  const spanMs = Math.max(86400000, endMs - startMs);
  const nowMs = Date.now();
  const todayPct = ((nowMs - startMs) / spanMs) * 100;
  const showTodayMarker = todayPct >= 0 && todayPct <= 100;

  const activeCount = triggers.filter((t) => t.status === 'active').length;
  const upcomingCount = triggers.filter((t) => t.status === 'upcoming').length;
  const highCount = triggers.filter((t) => t.significance === 'High').length;

  const hoveredTrigger = triggers.find((t) => t.id === hoveredId) ?? null;

  const w = 780;
  const h = 112;
  const padL = 24;
  const padR = 24;
  const plotW = w - padL - padR;
  const xForIso = (iso: string) => {
    const pct = Math.max(0, Math.min(1, (dateToMs(iso) - startMs) / spanMs));
    return padL + pct * plotW;
  };
  const todayX = padL + Math.max(0, Math.min(1, (nowMs - startMs) / spanMs)) * plotW;

  const laneFor = (p: DashaTransitTrigger['transitPlanet']) => {
    if (p === 'Jupiter') return 26;
    if (p === 'Saturn') return 48;
    return 70;
  };

  return (
    <div className="border-b border-[#1E293B] bg-[#070A10]/65 px-6 py-5">
      {/* Header row */}
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
            <span className="font-semibold text-[#F8FAFC]">
              Sub-Period Transit Triggers · {mahadashaLord} / {subPeriod.lord}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {subPeriod.startDate} → {subPeriod.endDate}
            </span>
            {subPeriod.isCurrent && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#E5A93C]">Active Period</span>
              </>
            )}
          </div>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-[#64748B]">
            {triggers.length} exact triggers · {highCount} high impact · {activeCount} active window · {upcomingCount} upcoming
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!subPeriod.isCurrent && onResetToActive && (
            <button
              type="button"
              onClick={onResetToActive}
              className="text-xs font-medium text-[#E5A93C] hover:text-[#F5C469] whitespace-nowrap"
            >
              Return to Active Sub-Period
            </button>
          )}
          <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#1E293B] bg-[#0B0F17] p-0.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'upcoming', label: 'Active & Upcoming' },
                { id: 'high', label: 'High Impact' },
                { id: 'Jupiter', label: 'Jupiter' },
                { id: 'Saturn', label: 'Saturn' },
                { id: 'nodes', label: 'Rahu / Ketu' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  filter === opt.id ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E8ECF2]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Horizontal SVG Trigger Swimlane Timeline */}
      <div className="mt-4 overflow-x-auto border border-[#1E293B] bg-[#0B0F17] p-3">
        <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full min-w-[540px] select-none" role="img" aria-label="Antardasha Transit Trigger Timeline">
          {/* Track guide lines */}
          {[
            { y: 26, label: 'Ju' },
            { y: 48, label: 'Sa' },
            { y: 70, label: 'Ra/Ke' },
          ].map((lane) => (
            <g key={lane.label}>
              <line x1={padL} y1={lane.y} x2={w - padR} y2={lane.y} stroke="#1E293B" strokeWidth="1" />
              <text x={2} y={lane.y} dominantBaseline="central" className="font-mono text-[8.5px]" fill="#64748B">
                {lane.label}
              </text>
            </g>
          ))}

          {/* Elapsed progress band for active sub-period */}
          {showTodayMarker && (
            <>
              <rect
                x={padL}
                y={14}
                width={Math.max(0, todayX - padL)}
                height={68}
                fill="#E5A93C"
                fillOpacity="0.045"
              />
              <line
                x1={todayX}
                y1={10}
                x2={todayX}
                y2={84}
                stroke="#E5A93C"
                strokeDasharray="3 3"
                strokeWidth="1.2"
              />
              <text
                x={Math.min(w - padR - 2, Math.max(padL + 2, todayX))}
                y={8}
                textAnchor="middle"
                className="font-mono text-[8px]"
                fill="#E5A93C"
              >
                Today
              </text>
            </>
          )}

          {/* Trigger nodes */}
          {filtered.map((t) => {
            const cx = xForIso(t.date);
            const cy = laneFor(t.transitPlanet);
            const color = colorForPlanet(t.transitPlanet);
            const isHov = hoveredId === t.id;
            const radius = t.significance === 'High' ? 5.2 : 3.8;
            return (
              <g
                key={t.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(t.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                {t.eventType === 'Sign Ingress' ? (
                  <rect
                    x={cx - radius}
                    y={cy - radius}
                    width={radius * 2}
                    height={radius * 2}
                    transform={`rotate(45 ${cx} ${cy})`}
                    fill={isHov ? color : '#070A10'}
                    stroke={color}
                    strokeWidth={isHov ? 1.8 : 1.3}
                  />
                ) : (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHov ? radius + 1.5 : radius}
                    fill={isHov ? color : t.status === 'active' ? color : '#070A10'}
                    stroke={color}
                    strokeWidth={isHov ? 1.8 : 1.3}
                  />
                )}
              </g>
            );
          })}

          {/* Axis start/end labels */}
          <text x={padL} y={h - 8} className="font-mono text-[9px] tabular-nums" fill="#64748B">
            {subPeriod.startDate}
          </text>
          <text x={w - padR} y={h - 8} textAnchor="end" className="font-mono text-[9px] tabular-nums" fill="#64748B">
            {subPeriod.endDate}
          </text>
          <text x={w / 2} y={h - 8} textAnchor="middle" className="font-mono text-[8.5px]" fill="#64748B">
            Circle: exact aspect (≤1.25° orb) · Diamond: Sidereal sign ingress
          </text>
        </svg>

        {hoveredTrigger && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E293B] pt-2 text-xs">
            <span className="text-[#F1F5F9]">
              <span className="font-mono text-[#E5A93C] tabular-nums">{hoveredTrigger.date}</span> ·{' '}
              {hoveredTrigger.summary}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
              {hoveredTrigger.eventType === 'Sign Ingress'
                ? 'Exact Ingress'
                : `Orb ${hoveredTrigger.orbDeg.toFixed(2)}°`}
            </span>
          </div>
        )}
      </div>

      {/* Chronological Trigger Ledger */}
      <div className="mt-4 overflow-x-auto border border-[#1E293B] bg-[#0B0F17]">
        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-[#94A3B8]">
            No transit triggers match the current filter in this sub-period.
          </p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#1E293B] text-[#94A3B8]">
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-3 py-2.5 font-medium">Window</th>
                <th className="px-3 py-2.5 font-medium">Transit Body</th>
                <th className="px-3 py-2.5 font-medium">Trigger Event</th>
                <th className="px-3 py-2.5 font-medium text-right">Orb</th>
                <th className="px-4 py-2.5 font-medium text-right">Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {filtered.map((t) => (
                <tr
                  key={t.id}
                  onMouseEnter={() => setHoveredId(t.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className={`transition-colors ${
                    hoveredId === t.id ? 'bg-[#131A26]' : t.status === 'active' ? 'bg-[#E5A93C]/[0.04]' : 'hover:bg-[#0F1520]'
                  }`}
                >
                  <td className="px-4 py-2.5 font-mono tabular-nums text-[#E8ECF2] whitespace-nowrap">
                    {t.date}
                  </td>
                  <td className="px-3 py-2.5 text-[11px] whitespace-nowrap">
                    {t.status === 'active' ? (
                      <span className="font-medium text-[#E5A93C]">Active now</span>
                    ) : t.status === 'upcoming' ? (
                      <span className="font-mono tabular-nums text-[#38BDF8]">
                        In {t.daysFromToday}d
                      </span>
                    ) : (
                      <span className="text-[#64748B]">Passed</span>
                    )}
                  </td>
                  <td
                    className="px-3 py-2.5 font-mono whitespace-nowrap"
                    style={{ color: colorForPlanet(t.transitPlanet) }}
                  >
                    {t.transitPlanet}
                    {t.retrograde && t.transitPlanet !== 'Rahu' && t.transitPlanet !== 'Ketu' ? ' (R)' : ''}
                  </td>
                  <td className="px-3 py-2.5 text-[#CBD5E1]">{t.summary}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                    {t.eventType === 'Sign Ingress' ? '0.00°' : `${t.orbDeg.toFixed(2)}°`}
                  </td>
                  <td className="px-4 py-2.5 text-right text-[11px] whitespace-nowrap">
                    <span className={t.significance === 'High' ? 'font-medium text-[#F1F5F9]' : 'text-[#64748B]'}>
                      {t.significance}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
