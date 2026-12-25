import { useState } from 'react';
import { SIGN_SHORT, WESTERN_SIGNS, formatSignDegree } from '../lib/ephemeris';
import type { ComputedChart, PlanetaryPosition } from '../lib/types';

interface WesternWheelChartProps {
  chart: ComputedChart;
  showTransits?: boolean;
  selectedPlanet: string | null;
  onSelectPlanet?: (id: string) => void;
  useSidereal?: boolean;
  lightPaper?: boolean;
  compact?: boolean;
}

const CX = 210;
const CY = 210;
const R_OUTER = 192;
const R_SIGN_INNER = 160;
const R_PLANET_RING = 132;
const R_TRANSIT_RING = 176;
const R_ASPECT_RING = 104;

function polar(angleDeg: number, radius: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: CX + Math.cos(rad) * radius, y: CY + Math.sin(rad) * radius };
}

/**
 * Maps ecliptic longitude to SVG angle such that the Ascendant sits at the 9 o'clock horizon (180°).
 * Zodiac runs counter-clockwise in standard Western charts.
 */
function lonToSvgAngle(lon: number, ascLon: number): number {
  return 180 - (lon - ascLon);
}

function spreadAngles(
  items: Array<{ id: string; angle: number; planet: PlanetaryPosition }>,
  minSepDeg = 10.5
): Array<{ id: string; angle: number; drawAngle: number; planet: PlanetaryPosition }> {
  const sorted = items
    .map((x) => ({ ...x, drawAngle: ((x.angle % 360) + 360) % 360 }))
    .sort((a, b) => a.drawAngle - b.drawAngle);

  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < sorted.length; i++) {
      const next = sorted[(i + 1) % sorted.length];
      let gap = next.drawAngle - sorted[i].drawAngle;
      if (i === sorted.length - 1) gap += 360;
      if (gap < minSepDeg) {
        const push = (minSepDeg - gap) / 2;
        sorted[i].drawAngle = (sorted[i].drawAngle - push + 360) % 360;
        next.drawAngle = (next.drawAngle + push) % 360;
      }
    }
  }
  return sorted;
}

export function WesternWheelChart({
  chart,
  showTransits = false,
  selectedPlanet,
  onSelectPlanet,
  useSidereal = false,
  lightPaper = false,
  compact = false,
}: WesternWheelChartProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const ascLon = useSidereal ? chart.siderealAscendant : chart.tropicalAscendant;

  const placedPlanets = spreadAngles(
    chart.planets.map((p) => {
      const lon = useSidereal ? p.siderealLongitude : p.tropicalLongitude;
      return { id: p.id, angle: lonToSvgAngle(lon, ascLon), planet: p };
    }),
    11.5
  );

  const planetPosById = new Map(placedPlanets.map((x) => [x.id, polar(x.drawAngle, R_ASPECT_RING)]));

  const transitPlaced = showTransits
    ? spreadAngles(
        chart.transits.planets
          .filter((p) => p.isClassicalVedic)
          .map((p) => {
            const lon = useSidereal ? p.siderealLongitude : p.tropicalLongitude;
            return { id: `T-${p.id}`, angle: lonToSvgAngle(lon, ascLon), planet: p };
          }),
        11
      )
    : [];

  const activeInfo = hovered
    ? chart.planets.find((p) => p.id === hovered) ??
      chart.transits.planets.find((p) => `T-${p.id}` === hovered)
    : selectedPlanet
    ? chart.planets.find((p) => p.id === selectedPlanet)
    : null;

  const bgOuter = lightPaper ? '#FFFFFF' : '#0B0F17';
  const bgInner = lightPaper ? '#F8FAFC' : '#070A10';
  const strokeMajor = lightPaper ? '#334155' : '#334155';
  const strokeMinor = lightPaper ? '#CBD5E1' : '#1E293B';
  const labelSign = lightPaper ? '#334155' : '#94A3B8';
  const ascColor = lightPaper ? '#B45309' : '#E5A93C';
  const harmColor = lightPaper ? '#0369A1' : '#38BDF8';
  const neutColor = lightPaper ? '#64748B' : '#64748B';
  const planetFill = lightPaper ? '#FFFFFF' : '#0B0F17';
  const planetStroke = lightPaper ? '#475569' : '#1E293B';
  const planetText = lightPaper ? '#0F172A' : '#E8ECF2';
  const transitFill = lightPaper ? '#E0F2FE' : '#070A10';
  const transitStroke = lightPaper ? '#0284C7' : '#38BDF8';
  const transitText = lightPaper ? '#0369A1' : '#7DD3FC';

  return (
    <div className="flex flex-col">
      <div className={`relative mx-auto w-full ${compact ? 'max-w-[300px]' : 'max-w-[440px]'}`}>
        <svg viewBox="0 0 420 420" className="h-auto w-full select-none" role="img" aria-label="Ecliptic Zodiac Wheel">
          {/* Outer bezel rings */}
          <circle cx={CX} cy={CY} r={R_OUTER} fill={bgOuter} stroke={strokeMajor} strokeWidth="1.25" />
          <circle cx={CX} cy={CY} r={R_SIGN_INNER} fill="none" stroke={strokeMajor} strokeWidth="1" />
          <circle cx={CX} cy={CY} r={R_ASPECT_RING} fill={bgInner} stroke={strokeMinor} strokeWidth="1" />

          {/* 12 Zodiac segments & sign labels */}
          {Array.from({ length: 12 }).map((_, signIdx) => {
            const startLon = signIdx * 30;
            const midLon = startLon + 15;
            const a1 = lonToSvgAngle(startLon, ascLon);
            const aMid = lonToSvgAngle(midLon, ascLon);
            const pOuter = polar(a1, R_OUTER);
            const pInner = polar(a1, R_SIGN_INNER);
            const pHouse = polar(a1, R_ASPECT_RING);
            const labelPos = polar(aMid, (R_OUTER + R_SIGN_INNER) / 2);

            return (
              <g key={signIdx}>
                <line x1={pOuter.x} y1={pOuter.y} x2={pInner.x} y2={pInner.y} stroke={strokeMajor} strokeWidth="1" />
                <line
                  x1={pInner.x}
                  y1={pInner.y}
                  x2={pHouse.x}
                  y2={pHouse.y}
                  stroke={strokeMinor}
                  strokeWidth="0.75"
                  strokeDasharray="2 3"
                />
                {!showTransits && (
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="font-mono text-[10px]"
                    fill={labelSign}
                  >
                    {SIGN_SHORT[signIdx]}
                  </text>
                )}
              </g>
            );
          })}

          {/* Ascendant–Descendant horizon line */}
          <line
            x1={CX - R_OUTER}
            y1={CY}
            x2={CX + R_OUTER}
            y2={CY}
            stroke={ascColor}
            strokeOpacity="0.55"
            strokeWidth="1"
          />
          <text x={CX - R_OUTER + 8} y={CY - 8} className="font-mono text-[9px] font-medium" fill={ascColor}>
            ASC
          </text>
          <text x={CX + R_OUTER - 8} y={CY - 8} textAnchor="end" className="font-mono text-[9px]" fill={neutColor}>
            DSC
          </text>

          {/* Aspect chords inside inner ring */}
          {chart.aspects.slice(0, 18).map((asp, idx) => {
            const pA = planetPosById.get(asp.planetA);
            const pB = planetPosById.get(asp.planetB);
            if (!pA || !pB) return null;
            const isFocus =
              !lightPaper &&
              (selectedPlanet === asp.planetA ||
                selectedPlanet === asp.planetB ||
                hovered === asp.planetA ||
                hovered === asp.planetB);
            const stroke =
              asp.nature === 'Harmonious'
                ? harmColor
                : asp.nature === 'Dynamic'
                ? ascColor
                : neutColor;
            return (
              <line
                key={`${asp.planetA}-${asp.planetB}-${idx}`}
                x1={pA.x}
                y1={pA.y}
                x2={pB.x}
                y2={pB.y}
                stroke={stroke}
                strokeOpacity={isFocus ? 0.85 : lightPaper ? 0.45 : 0.24}
                strokeWidth={isFocus ? 1.4 : 0.85}
              />
            );
          })}

          {/* Natal Planets */}
          {placedPlanets.map(({ id, angle, drawAngle, planet }) => {
            const tickStart = polar(angle, R_SIGN_INNER);
            const tickEnd = polar(angle, R_SIGN_INNER - 7);
            const marker = polar(drawAngle, R_PLANET_RING);
            const isSelected = !lightPaper && (selectedPlanet === id || hovered === id);

            return (
              <g
                key={id}
                className={lightPaper ? undefined : 'cursor-pointer'}
                onMouseEnter={() => !lightPaper && setHovered(id)}
                onMouseLeave={() => !lightPaper && setHovered(null)}
                onClick={() => !lightPaper && onSelectPlanet?.(id)}
              >
                <line
                  x1={tickStart.x}
                  y1={tickStart.y}
                  x2={tickEnd.x}
                  y2={tickEnd.y}
                  stroke={isSelected ? ascColor : neutColor}
                  strokeWidth={isSelected ? 1.5 : 1}
                />
                <circle
                  cx={marker.x}
                  cy={marker.y}
                  r={11}
                  fill={isSelected ? '#1E293B' : planetFill}
                  stroke={isSelected ? ascColor : planetStroke}
                  strokeWidth={isSelected ? 1.25 : 0.9}
                />
                <text
                  x={marker.x}
                  y={marker.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="font-mono text-[9.5px] font-medium"
                  fill={isSelected ? ascColor : planetText}
                >
                  {planet.symbol}
                </text>
              </g>
            );
          })}

          {/* Optional live transit outer markers */}
          {transitPlaced.map(({ id, drawAngle, planet }) => {
            const marker = polar(drawAngle, R_TRANSIT_RING);
            const isHov = !lightPaper && hovered === id;
            return (
              <g
                key={id}
                className={lightPaper ? undefined : 'cursor-pointer'}
                onMouseEnter={() => !lightPaper && setHovered(id)}
                onMouseLeave={() => !lightPaper && setHovered(null)}
              >
                <circle
                  cx={marker.x}
                  cy={marker.y}
                  r={9.5}
                  fill={isHov ? '#0C4A6E' : transitFill}
                  stroke={transitStroke}
                  strokeOpacity={isHov ? 1 : 0.8}
                  strokeWidth="1"
                />
                <text
                  x={marker.x}
                  y={marker.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="font-mono text-[8.5px]"
                  fill={transitText}
                >
                  {planet.symbol}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {!compact && (
        <div
          className={`mt-4 flex min-h-[42px] items-center justify-between border-t pt-3 text-xs ${
            lightPaper
              ? 'border-slate-300 text-slate-600'
              : 'border-[#1E293B] text-[#94A3B8]'
          }`}
        >
          {activeInfo && !lightPaper ? (
            <>
              <span className="font-mono text-[#E8ECF2]">
                {hovered?.startsWith('T-') ? 'Transit ' : 'Natal '}
                {activeInfo.id}
              </span>
              <span className="font-mono tabular-nums text-[#CBD5E1]">
                {useSidereal
                  ? `${activeInfo.siderealSign.split(' ')[0]} ${formatSignDegree(activeInfo.siderealDegreeInSign)}`
                  : `${WESTERN_SIGNS[activeInfo.tropicalSignIndex]} ${formatSignDegree(activeInfo.tropicalDegreeInSign)}`}
                {activeInfo.retrograde ? ' · R' : ''}
              </span>
            </>
          ) : (
            <>
              <span>
                {showTransits
                  ? 'Natal inner ring · Live Gochara outer ring (blue)'
                  : `${useSidereal ? 'Sidereal' : 'Tropical'} wheel with major aspect chords`}
              </span>
              <span className={`font-mono ${lightPaper ? 'text-slate-500' : 'text-[#64748B]'}`}>
                Amber: dynamic · Blue: harmonious
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
