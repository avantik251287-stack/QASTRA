import { useState } from 'react';
import { SIGN_SHORT, VEDIC_SIGNS, formatSignDegree } from '../lib/ephemeris';
import type { ComputedChart, DivisionalType } from '../lib/types';

interface NorthIndianChartProps {
  chart: ComputedChart;
  divisional?: DivisionalType;
  selectedPlanet: string | null;
  onSelectPlanet?: (id: string) => void;
  lightPaper?: boolean;
  compact?: boolean;
}

interface ChartOccupant {
  id: string;
  symbol: string;
  house: number;
  deg: number;
  retrograde: boolean;
  highlightTone: 'selected' | 'exalted' | 'vargottama' | 'debilitated' | 'normal';
}

const HOUSE_ANCHORS: ReadonlyArray<{ house: number; cx: number; cy: number; signX: number; signY: number }> = [
  { house: 1, cx: 200, cy: 105, signX: 200, signY: 168 },
  { house: 2, cx: 105, cy: 48, signX: 105, signY: 84 },
  { house: 3, cx: 48, cy: 105, signX: 82, signY: 105 },
  { house: 4, cx: 105, cy: 200, signX: 168, signY: 200 },
  { house: 5, cx: 48, cy: 295, signX: 82, signY: 295 },
  { house: 6, cx: 105, cy: 352, signX: 105, signY: 318 },
  { house: 7, cx: 200, cy: 295, signX: 200, signY: 234 },
  { house: 8, cx: 295, cy: 352, signX: 295, signY: 318 },
  { house: 9, cx: 352, cy: 295, signX: 318, signY: 295 },
  { house: 10, cx: 295, cy: 200, signX: 232, signY: 200 },
  { house: 11, cx: 352, cy: 105, signX: 318, signY: 105 },
  { house: 12, cx: 295, cy: 48, signX: 295, signY: 84 },
];

export function NorthIndianChart({
  chart,
  divisional = 'D1',
  selectedPlanet,
  onSelectPlanet,
  lightPaper = false,
  compact = false,
}: NorthIndianChartProps) {
  const [hoveredHouse, setHoveredHouse] = useState<number | null>(null);

  const ascSignIndex =
    divisional === 'D9'
      ? chart.d9.ascendantSignIndex
      : divisional === 'D10'
      ? chart.d10.ascendantSignIndex
      : divisional === 'D60'
      ? chart.d60.ascendantSignIndex
      : chart.ascendantVedicSignIndex;

  const occupantsList: ChartOccupant[] =
    divisional === 'D1'
      ? chart.planets
          .filter((p) => p.isClassicalVedic)
          .map((p) => ({
            id: p.id,
            symbol: p.symbol,
            house: p.vedicHouse,
            deg: p.siderealDegreeInSign,
            retrograde: p.retrograde,
            highlightTone:
              selectedPlanet === p.id
                ? 'selected'
                : p.dignityVedic === 'Exalted'
                ? 'exalted'
                : p.dignityVedic === 'Debilitated'
                ? 'debilitated'
                : 'normal',
          }))
      : (divisional === 'D9'
          ? chart.d9.placements
          : divisional === 'D10'
          ? chart.d10.placements
          : chart.d60.placements
        ).map((p) => ({
          id: p.id,
          symbol: p.symbol,
          house: p.house,
          deg: p.degreeInDivision,
          retrograde: p.retrograde,
          highlightTone:
            selectedPlanet === p.id
              ? 'selected'
              : p.isVargottama
              ? 'vargottama'
              : 'normal',
        }));

  const byHouse = new Map<number, ChartOccupant[]>();
  for (let h = 1; h <= 12; h++) byHouse.set(h, []);
  for (const p of occupantsList) {
    byHouse.get(p.house)?.push(p);
  }

  const activeHouse =
    hoveredHouse ??
    (selectedPlanet ? occupantsList.find((p) => p.id === selectedPlanet)?.house ?? null : null);
  const activeSignIdx = activeHouse ? (ascSignIndex + activeHouse - 1) % 12 : null;
  const activeOccupants = activeHouse ? byHouse.get(activeHouse) ?? [] : [];

  const palette = lightPaper
    ? {
        bg: '#FFFFFF',
        outerStroke: '#0F172A',
        innerDiag: '#CBD5E1',
        diamond: '#334155',
        lagnaFill: '#B45309',
        lagnaFillOp: 0.06,
        lagnaStroke: '#B45309',
        signText: '#64748B',
        signActive: '#B45309',
        ascLabel: '#B45309',
        planetNormal: '#0F172A',
        planetAccent: '#B45309',
        planetVargottama: '#0369A1',
        planetMuted: '#64748B',
      }
    : {
        bg: '#0B0F17',
        outerStroke: '#334155',
        innerDiag: '#1E293B',
        diamond: '#475569',
        lagnaFill: '#E5A93C',
        lagnaFillOp: 0.045,
        lagnaStroke: '#E5A93C',
        signText: '#64748B',
        signActive: '#E5A93C',
        ascLabel: '#E5A93C',
        planetNormal: '#E8ECF2',
        planetAccent: '#E5A93C',
        planetVargottama: '#38BDF8',
        planetMuted: '#94A3B8',
      };

  const chartLabel =
    divisional === 'D9'
      ? 'D9 Navamsa'
      : divisional === 'D10'
      ? 'D10 Dashamsa'
      : divisional === 'D60'
      ? 'D60 Shashtiamsha'
      : 'D1 Rashi';

  return (
    <div className="flex flex-col">
      <div className={`relative mx-auto w-full ${compact ? 'max-w-[260px]' : 'max-w-[440px]'}`}>
        <svg
          viewBox="0 0 400 400"
          className="h-auto w-full select-none"
          role="img"
          aria-label={`North Indian Vedic ${chartLabel} Birth Chart`}
        >
          <rect
            x="6"
            y="6"
            width="388"
            height="388"
            fill={palette.bg}
            stroke={palette.outerStroke}
            strokeWidth={lightPaper ? '1.5' : '1.25'}
          />

          <line x1="6" y1="6" x2="394" y2="394" stroke={palette.innerDiag} strokeWidth="1" />
          <line x1="394" y1="6" x2="6" y2="394" stroke={palette.innerDiag} strokeWidth="1" />
          <polygon
            points="200,6 394,200 200,394 6,200"
            fill="none"
            stroke={palette.diamond}
            strokeWidth="1.15"
          />

          <polygon
            points="200,6 297,103 200,200 103,103"
            fill={palette.lagnaFill}
            fillOpacity={palette.lagnaFillOp}
            stroke={palette.lagnaStroke}
            strokeOpacity="0.4"
            strokeWidth="0.9"
          />

          {HOUSE_ANCHORS.map((anchor) => {
            const signIdx = (ascSignIndex + anchor.house - 1) % 12;
            const occupants = byHouse.get(anchor.house) ?? [];
            const isHighlighted = activeHouse === anchor.house;

            return (
              <g
                key={anchor.house}
                className={lightPaper ? '' : 'cursor-pointer'}
                onMouseEnter={() => !lightPaper && setHoveredHouse(anchor.house)}
                onMouseLeave={() => !lightPaper && setHoveredHouse(null)}
              >
                {!lightPaper && <circle cx={anchor.cx} cy={anchor.cy} r="36" fill="transparent" />}

                <text
                  x={anchor.signX}
                  y={anchor.signY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="font-mono text-[10px] tabular-nums"
                  fill={isHighlighted ? palette.signActive : palette.signText}
                >
                  {signIdx + 1}
                </text>

                {anchor.house === 1 && (
                  <text
                    x={anchor.cx}
                    y={62}
                    textAnchor="middle"
                    className="font-mono text-[9.5px] font-medium"
                    fill={palette.ascLabel}
                  >
                    {divisional} · {SIGN_SHORT[signIdx]}
                  </text>
                )}

                {occupants.map((p, idx) => {
                  const cols = occupants.length >= 4 ? 2 : 1;
                  const row = Math.floor(idx / cols);
                  const col = idx % cols;
                  const totalRows = Math.ceil(occupants.length / cols);
                  const yOffset = (row - (totalRows - 1) / 2) * 16;
                  const xOffset = cols === 2 ? (col === 0 ? -20 : 20) : 0;
                  const fillColor =
                    p.highlightTone === 'selected' || p.highlightTone === 'exalted'
                      ? palette.planetAccent
                      : p.highlightTone === 'vargottama'
                      ? palette.planetVargottama
                      : p.highlightTone === 'debilitated'
                      ? palette.planetMuted
                      : palette.planetNormal;

                  return (
                    <g
                      key={p.id}
                      onClick={(e) => {
                        if (lightPaper) return;
                        e.stopPropagation();
                        onSelectPlanet?.(p.id);
                      }}
                    >
                      <text
                        x={anchor.cx + xOffset}
                        y={anchor.cy + yOffset + (anchor.house === 1 ? 8 : 0)}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="font-mono text-[11.5px] font-semibold tabular-nums"
                        fill={fillColor}
                      >
                        {p.symbol}
                        {p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu' ? '*' : ''}
                        {divisional === 'D9' && p.highlightTone === 'vargottama' ? 'ᵛ' : ''}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      {!compact && (
        <div className="mt-4 flex min-h-[42px] items-center justify-between border-t border-[#1E293B] pt-3 text-xs text-[#94A3B8]">
          {activeHouse && activeSignIdx !== null ? (
            <>
              <span className="font-mono text-[#E8ECF2] tabular-nums">
                {chartLabel} H{activeHouse} · {VEDIC_SIGNS[activeSignIdx]}
              </span>
              <span className="font-mono tabular-nums text-[#CBD5E1]">
                {activeOccupants.length > 0
                  ? activeOccupants
                      .map(
                        (p) =>
                          `${p.symbol} ${formatSignDegree(p.deg)}${
                            p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu' ? ' R' : ''
                          }`
                      )
                      .join(' · ')
                  : 'Unoccupied'}
              </span>
            </>
          ) : (
            <>
              <span>
                {divisional === 'D1'
                  ? 'Whole-sign Lahiri Kundli · Hover any house to inspect'
                  : divisional === 'D9'
                  ? 'D9 Navamsa · Blue (ᵛ) indicates Vargottama (same sign as D1)'
                  : divisional === 'D10'
                  ? 'D10 Dashamsa · Career & public karma divisional chart'
                  : 'D60 Shashtiamsha · Past karma & 0°30′ subtle strength'}
              </span>
              <span className="font-mono text-[#64748B]">* Retrograde</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
