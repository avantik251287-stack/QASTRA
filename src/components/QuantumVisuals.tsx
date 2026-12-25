import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { QuboResult } from '../lib/types';

export function QuboHeatmap({ result }: { result: QuboResult }) {
  const [cell, setCell] = useState<{ i: number; j: number } | null>(null);
  const n = result.variables.length;
  const maxAbs = Math.max(
    0.5,
    ...result.matrix.flatMap((row) => row.map((v) => Math.abs(v)))
  );

  const colorFor = (v: number): string => {
    const t = Math.max(-1, Math.min(1, v / maxAbs));
    if (t < 0) {
      // Negative coupling (attractive / lower energy): steel cyan ramp
      const a = Math.round(12 + Math.abs(t) * 65);
      return `rgba(56, 189, 248, ${a / 100})`;
    }
    if (t > 0) {
      // Positive coupling (repulsive / tension): brass amber ramp
      const a = Math.round(12 + Math.abs(t) * 68);
      return `rgba(229, 169, 60, ${a / 100})`;
    }
    return 'rgba(30, 41, 59, 0.35)';
  };

  const size = 340;
  const padLeft = 42;
  const padTop = 36;
  const cellSize = (size - padLeft - 8) / n;

  return (
    <div className="flex flex-col">
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto h-auto w-full max-w-[380px] select-none" role="img" aria-label="QUBO Coupling Matrix Heatmap">
          {result.variables.map((v, idx) => (
            <g key={`lbl-${v.planet}`}>
              <text
                x={padLeft + idx * cellSize + cellSize / 2}
                y={padTop - 10}
                textAnchor="middle"
                className="font-mono text-[9.5px]"
                fill="#94A3B8"
              >
                {v.label.split(' ')[0]}
              </text>
              <text
                x={padLeft - 8}
                y={padTop + idx * cellSize + cellSize / 2}
                textAnchor="end"
                dominantBaseline="central"
                className="font-mono text-[9.5px]"
                fill="#94A3B8"
              >
                {v.label.split(' ')[0]}
              </text>
            </g>
          ))}

          {result.matrix.map((row, i) =>
            row.map((val, j) => {
              const isHov = cell?.i === i && cell?.j === j;
              return (
                <g
                  key={`${i}-${j}`}
                  onMouseEnter={() => setCell({ i, j })}
                  onMouseLeave={() => setCell(null)}
                  className="cursor-crosshair"
                >
                  <rect
                    x={padLeft + j * cellSize + 1}
                    y={padTop + i * cellSize + 1}
                    width={cellSize - 2}
                    height={cellSize - 2}
                    fill={colorFor(val)}
                    stroke={isHov ? '#F8FAFC' : i === j ? '#475569' : 'transparent'}
                    strokeWidth={isHov ? 1.4 : 0.75}
                    rx="2"
                  />
                  <text
                    x={padLeft + j * cellSize + cellSize / 2}
                    y={padTop + i * cellSize + cellSize / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="font-mono text-[7.5px] tabular-nums"
                    fill="#E8ECF2"
                    fillOpacity={Math.abs(val) > 0.1 ? 0.92 : 0.45}
                  >
                    {val.toFixed(1)}
                  </text>
                </g>
              );
            })
          )}
        </svg>
      </div>

      <div className="mt-3 flex min-h-[28px] items-center justify-between border-t border-[#1E293B] pt-2.5 text-xs text-[#94A3B8]">
        {cell ? (
          <span className="font-mono tabular-nums text-[#E8ECF2]">
            Q[{result.variables[cell.i].planet}, {result.variables[cell.j].planet}] ={' '}
            {result.matrix[cell.i][cell.j].toFixed(4)}
          </span>
        ) : (
          <span>Cyan: attractive coupling (−) · Amber: tension (+)</span>
        )}
        <span className="font-mono text-[#64748B]">Diagonal: h_i</span>
      </div>
    </div>
  );
}

const SPEED_OPTIONS = [0.5, 1, 2, 4] as const;

export function AnnealingCurve({ result }: { result: QuboResult }) {
  const trace = result.energyTrace;
  const maxIndex = Math.max(0, trace.length - 1);

  const [stepIndex, setStepIndex] = useState<number>(maxIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEED_OPTIONS)[number]>(1);
  const [showTemp, setShowTemp] = useState(true);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Clamp/reset smoothly whenever a new annealing run changes the trace length or seed
  const traceSignature = useMemo(
    () =>
      `${result.config.seed}-${result.config.beta}-${result.config.sweeps}-${result.config.couplingStrength}-${trace.length}`,
    [result.config.seed, result.config.beta, result.config.sweeps, result.config.couplingStrength, trace.length]
  );

  useEffect(() => {
    setIsPlaying(false);
    setStepIndex(Math.max(0, trace.length - 1));
  }, [traceSignature, trace.length]);

  useEffect(() => {
    if (!isPlaying || trace.length === 0) return;
    const intervalMs = Math.max(24, Math.round(120 / speed));
    const id = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= maxIndex) {
          setIsPlaying(false);
          return maxIndex;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [isPlaying, speed, maxIndex, trace.length]);

  const safeIdx = Math.min(Math.max(0, stepIndex), maxIndex);
  const activePoint = trace[safeIdx] ?? null;
  const prevPoint = safeIdx > 0 ? trace[safeIdx - 1] : null;

  const w = 440;
  const h = 196;
  const pad = { top: 18, right: 16, bottom: 28, left: 46 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const energies = trace.map((t) => t.energy);
  const eMin = Math.min(...energies, result.bestSample.energy) - 0.3;
  const eMax = Math.max(...energies) + 0.3;
  const rangeE = Math.max(0.5, eMax - eMin);

  const temps = trace.map((t) => t.temperature);
  const tMin = Math.min(...temps, 0.05);
  const tMax = Math.max(...temps, 0.5);
  const rangeT = Math.max(0.1, tMax - tMin);

  const xOf = (idx: number) => pad.left + (idx / Math.max(1, maxIndex)) * plotW;
  const yOf = (e: number) => pad.top + ((eMax - e) / rangeE) * plotH;
  const yTempOf = (t: number) => pad.top + ((tMax - t) / rangeT) * plotH;

  const fullPath = trace
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(pt.energy).toFixed(1)}`)
    .join(' ');

  const playedPath = trace
    .slice(0, safeIdx + 1)
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(pt.energy).toFixed(1)}`)
    .join(' ');

  const bestSoFarPath = trace
    .slice(0, safeIdx + 1)
    .map((pt, i) => {
      const val = pt.bestEnergySoFar ?? pt.energy;
      return `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(val).toFixed(1)}`;
    })
    .join(' ');

  const tempPath = trace
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yTempOf(pt.temperature).toFixed(1)}`)
    .join(' ');

  const groundY = yOf(result.bestSample.energy);
  const cursorX = xOf(safeIdx);
  const cursorY = activePoint ? yOf(activePoint.energy) : groundY;
  const deltaFromExact = activePoint ? activePoint.energy - result.bestSample.energy : 0;

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (safeIdx >= maxIndex) setStepIndex(0);
      setIsPlaying(true);
    }
  };

  const handleScrubFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || trace.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * w;
    const frac = Math.min(1, Math.max(0, (relX - pad.left) / plotW));
    setIsPlaying(false);
    setStepIndex(Math.round(frac * maxIndex));
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Interactive SVG Energy Trajectory */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full cursor-pointer select-none"
        role="img"
        aria-label="Simulated Annealing Energy Trace with step-by-step playback"
        onClick={(e) => handleScrubFromClientX(e.clientX)}
      >
        {/* Horizontal grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const val = eMax - frac * rangeE;
          const y = pad.top + frac * plotH;
          return (
            <g key={frac}>
              <line x1={pad.left} y1={y} x2={w - pad.right} y2={y} stroke="#1E293B" strokeWidth="0.75" />
              <text
                x={pad.left - 8}
                y={y}
                textAnchor="end"
                dominantBaseline="central"
                className="font-mono text-[9px] tabular-nums"
                fill="#64748B"
              >
                {val.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Cooling temperature schedule overlay */}
        {showTemp && (
          <path
            d={tempPath}
            fill="none"
            stroke="#A78BFA"
            strokeOpacity="0.45"
            strokeWidth="1.15"
            strokeDasharray="3 3"
          />
        )}

        {/* Best ground-state energy dashed reference */}
        <line
          x1={pad.left}
          y1={groundY}
          x2={w - pad.right}
          y2={groundY}
          stroke="#E5A93C"
          strokeOpacity="0.65"
          strokeDasharray="4 4"
          strokeWidth="1"
        />

        {/* Ghost full annealing trajectory */}
        <path d={fullPath} fill="none" stroke="#38BDF8" strokeOpacity="0.22" strokeWidth="1.25" />

        {/* Running best energy line up to current sweep */}
        {activePoint?.bestEnergySoFar !== undefined && (
          <path
            d={bestSoFarPath}
            fill="none"
            stroke="#E5A93C"
            strokeOpacity="0.7"
            strokeWidth="1.2"
          />
        )}

        {/* Played trajectory up to current sweep */}
        <path d={playedPath} fill="none" stroke="#38BDF8" strokeWidth="1.9" />

        {/* Sweep cursor & active energy dot */}
        <line
          x1={cursorX}
          y1={pad.top}
          x2={cursorX}
          y2={pad.top + plotH}
          stroke="#E8ECF2"
          strokeOpacity="0.3"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
        <circle cx={cursorX} cy={cursorY} r="7" fill="#38BDF8" fillOpacity="0.18" />
        <circle cx={cursorX} cy={cursorY} r="3.4" fill="#38BDF8" stroke="#070A10" strokeWidth="1.4" />

        {/* Axes labels */}
        <text x={pad.left} y={h - 6} className="font-mono text-[9px]" fill="#64748B">
          Sweep 1
        </text>
        <text
          x={pad.left + plotW / 2}
          y={h - 6}
          textAnchor="middle"
          className="font-mono text-[8.5px]"
          fill="#64748B"
        >
          Click chart or drag slider to inspect sweep
        </text>
        <text x={w - pad.right} y={h - 6} textAnchor="end" className="font-mono text-[9px]" fill="#64748B">
          Sweep {trace.length}
        </text>
        <text
          x={w - pad.right}
          y={Math.max(pad.top + 8, groundY - 5)}
          textAnchor="end"
          className="font-mono text-[9px]"
          fill="#E5A93C"
        >
          E* = {result.bestSample.energy.toFixed(3)}
        </text>
      </svg>

      {/* Step-by-Step Playback Slider & Controls */}
      <div className="space-y-2.5 rounded-md border border-[#1E293B] bg-[#070A10] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStepIndex(0);
            }}
            aria-label="Reset playback to sweep 1"
            className="flex h-7 w-7 items-center justify-center rounded border border-[#1E293B] bg-[#0B0F17] text-[#CBD5E1] transition-colors hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => {
              setIsPlaying(false);
              setStepIndex((prev) => Math.max(0, prev - 1));
            }}
            aria-label="Previous sweep"
            className="flex h-7 w-7 items-center justify-center rounded border border-[#1E293B] bg-[#0B0F17] text-[#CBD5E1] transition-colors hover:border-[#334155] hover:text-[#F8FAFC] disabled:opacity-40"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause annealing playback' : 'Play annealing playback'}
            className="inline-flex h-7 items-center gap-1.5 rounded bg-[#E5A93C] px-2.5 text-[11px] font-semibold text-[#070A10] transition-colors hover:bg-[#F0B952]"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {isPlaying ? 'Pause' : safeIdx >= maxIndex ? 'Replay' : 'Play'}
          </button>

          <button
            type="button"
            disabled={safeIdx >= maxIndex}
            onClick={() => {
              setIsPlaying(false);
              setStepIndex((prev) => Math.min(maxIndex, prev + 1));
            }}
            aria-label="Next sweep"
            className="flex h-7 w-7 items-center justify-center rounded border border-[#1E293B] bg-[#0B0F17] text-[#CBD5E1] transition-colors hover:border-[#334155] hover:text-[#F8FAFC] disabled:opacity-40"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <input
            type="range"
            min={0}
            max={maxIndex}
            step={1}
            value={safeIdx}
            onChange={(e) => {
              setIsPlaying(false);
              setStepIndex(Number(e.target.value));
            }}
            aria-label="Annealing sweep playback slider"
            className="mx-1 h-1.5 min-w-[110px] flex-1 cursor-pointer accent-[#38BDF8]"
          />

          <div className="flex items-center gap-1">
            {SPEED_OPTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                  speed === s
                    ? 'bg-[#1E293B] text-[#F8FAFC]'
                    : 'text-[#64748B] hover:text-[#CBD5E1]'
                }`}
              >
                {s}×
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowTemp((v) => !v)}
            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
              showTemp
                ? 'border-[#A78BFA]/50 text-[#A78BFA]'
                : 'border-[#1E293B] text-[#64748B]'
            }`}
          >
            T(t)
          </button>
        </div>

        {/* Live Sweep Readout */}
        {activePoint && (
          <div className="grid grid-cols-2 gap-2 border-t border-[#1E293B] pt-2 font-mono text-[10.5px] tabular-nums sm:grid-cols-5">
            <div>
              <span className="block text-[9px] text-[#64748B] uppercase">Sweep</span>
              <span className="font-semibold text-[#F8FAFC]">
                {activePoint.sweep} / {trace.length}
              </span>
            </div>
            <div>
              <span className="block text-[9px] text-[#64748B] uppercase">Energy E(t)</span>
              <span className="font-semibold text-[#38BDF8]">{activePoint.energy.toFixed(4)}</span>
            </div>
            <div>
              <span className="block text-[9px] text-[#64748B] uppercase">Best ≤ t</span>
              <span className="font-semibold text-[#E5A93C]">
                {(activePoint.bestEnergySoFar ?? activePoint.energy).toFixed(4)}
              </span>
            </div>
            <div>
              <span className="block text-[9px] text-[#64748B] uppercase">Temp T(t)</span>
              <span className="font-semibold text-[#A78BFA]">{activePoint.temperature.toFixed(3)}</span>
            </div>
            <div>
              <span className="block text-[9px] text-[#64748B] uppercase">Gap ΔE / Flips</span>
              <span className="font-semibold text-[#CBD5E1]">
                {deltaFromExact >= 0 ? `+${deltaFromExact.toFixed(3)}` : deltaFromExact.toFixed(3)}
                {activePoint.acceptedFlips !== undefined ? ` · ${activePoint.acceptedFlips}` : ''}
              </span>
            </div>
          </div>
        )}

        {/* Synced 9-Graha Qubit State Strip at Current Sweep */}
        {activePoint?.bitstring && (
          <div className="border-t border-[#1E293B] pt-2">
            <div className="mb-1.5 flex items-center justify-between text-[10px]">
              <span className="text-[#94A3B8]">
                State at sweep {activePoint.sweep}:{' '}
                <strong className="font-mono text-[#F8FAFC]">|{activePoint.bitstring}⟩</strong>
              </span>
              <span className="text-[#64748B]">Gold outline = flipped this sweep</span>
            </div>
            <div className="grid grid-cols-9 gap-1">
              {result.variables.map((v, idx) => {
                const bit = activePoint.bitstring![idx];
                const changed = prevPoint?.bitstring ? prevPoint.bitstring[idx] !== bit : false;
                const isOn = bit === '1';
                return (
                  <div
                    key={v.planet}
                    className={`flex flex-col items-center rounded border py-1 font-mono text-[9.5px] transition-colors ${
                      changed
                        ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#F8FAFC]'
                        : isOn
                        ? 'border-[#38BDF8]/50 bg-[#38BDF8]/12 text-[#38BDF8]'
                        : 'border-[#1E293B] bg-[#0B0F17] text-[#64748B]'
                    }`}
                    title={`${v.planet} (${v.label}): ${isOn ? 'Active (1)' : 'Inactive (0)'}${changed ? ' — flipped on this sweep' : ''}`}
                  >
                    <span className="text-[8.5px]">{v.planet.slice(0, 2)}</span>
                    <span className="font-bold">{bit}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
