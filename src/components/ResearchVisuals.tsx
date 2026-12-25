import type { ResearchMetrics } from '../lib/types';

export function CalibrationChart({ metrics }: { metrics: ResearchMetrics }) {
  const w = 380;
  const h = 230;
  const pad = { top: 20, right: 20, bottom: 34, left: 44 };
  const pw = w - pad.left - pad.right;
  const ph = h - pad.top - pad.bottom;

  const xOf = (p: number) => pad.left + p * pw;
  const yOf = (f: number) => pad.top + (1 - f) * ph;

  const validBins = metrics.calibrationBins.filter((b) => b.count > 0);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full select-none" role="img" aria-label="Prediction Calibration Reliability Diagram">
      {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
        <g key={tick}>
          <line x1={pad.left} y1={yOf(tick)} x2={w - pad.right} y2={yOf(tick)} stroke="#1E293B" strokeWidth="0.75" />
          <line x1={xOf(tick)} y1={pad.top} x2={xOf(tick)} y2={h - pad.bottom} stroke="#1E293B" strokeWidth="0.75" />
          <text
            x={pad.left - 8}
            y={yOf(tick)}
            textAnchor="end"
            dominantBaseline="central"
            className="font-mono text-[9px] tabular-nums"
            fill="#64748B"
          >
            {Math.round(tick * 100)}%
          </text>
          <text
            x={xOf(tick)}
            y={h - pad.bottom + 14}
            textAnchor="middle"
            className="font-mono text-[9px] tabular-nums"
            fill="#64748B"
          >
            {Math.round(tick * 100)}%
          </text>
        </g>
      ))}

      {/* Perfect calibration reference diagonal */}
      <line
        x1={xOf(0)}
        y1={yOf(0)}
        x2={xOf(1)}
        y2={yOf(1)}
        stroke="#475569"
        strokeDasharray="4 4"
        strokeWidth="1"
      />

      {validBins.length > 1 && (
        <path
          d={validBins
            .map((b, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(b.meanPredicted).toFixed(1)} ${yOf(b.observedFrequency).toFixed(1)}`)
            .join(' ')}
          fill="none"
          stroke="#E5A93C"
          strokeWidth="1.75"
        />
      )}

      {validBins.map((b) => (
        <g key={b.binLabel}>
          <circle
            cx={xOf(b.meanPredicted)}
            cy={yOf(b.observedFrequency)}
            r={Math.min(9, 4 + Math.sqrt(b.count))}
            fill="#070A10"
            stroke="#E5A93C"
            strokeWidth="1.5"
          />
          <text
            x={xOf(b.meanPredicted)}
            y={yOf(b.observedFrequency) - 11}
            textAnchor="middle"
            className="font-mono text-[8.5px] tabular-nums"
            fill="#CBD5E1"
          >
            n={b.count}
          </text>
        </g>
      ))}

      <text x={pad.left + pw / 2} y={h - 4} textAnchor="middle" className="font-mono text-[9px]" fill="#94A3B8">
        Mean predicted probability
      </text>
    </svg>
  );
}

export function PermutationHistogram({ metrics }: { metrics: ResearchMetrics }) {
  const dist = metrics.permutationDistribution;
  if (dist.length === 0 || metrics.observedSkill === null) {
    return <p className="py-10 text-center text-xs text-[#64748B]">Add resolved trials to run permutation testing.</p>;
  }

  const w = 380;
  const h = 230;
  const pad = { top: 20, right: 20, bottom: 34, left: 36 };
  const pw = w - pad.left - pad.right;
  const ph = h - pad.top - pad.bottom;

  const minV = Math.min(...dist, metrics.observedSkill) - 0.05;
  const maxV = Math.max(...dist, metrics.observedSkill) + 0.05;
  const span = Math.max(0.1, maxV - minV);
  const binCount = 16;
  const bins = Array(binCount).fill(0);

  for (const v of dist) {
    const idx = Math.min(binCount - 1, Math.max(0, Math.floor(((v - minV) / span) * binCount)));
    bins[idx] += 1;
  }
  const maxCount = Math.max(1, ...bins);

  const xOf = (val: number) => pad.left + ((val - minV) / span) * pw;
  const obsX = xOf(metrics.observedSkill);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full select-none" role="img" aria-label="Monte Carlo Null Hypothesis Histogram">
      <line x1={pad.left} y1={h - pad.bottom} x2={w - pad.right} y2={h - pad.bottom} stroke="#334155" strokeWidth="1" />

      {bins.map((count, i) => {
        const bw = pw / binCount - 2;
        const x = pad.left + i * (pw / binCount) + 1;
        const bh = (count / maxCount) * ph;
        const y = h - pad.bottom - bh;
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={Math.max(2, bw)}
            height={bh}
            fill="#38BDF8"
            fillOpacity="0.38"
            stroke="#38BDF8"
            strokeOpacity="0.55"
            strokeWidth="0.6"
          />
        );
      })}

      {/* Observed Brier Skill marker */}
      <line x1={obsX} y1={pad.top} x2={obsX} y2={h - pad.bottom} stroke="#E5A93C" strokeWidth="1.75" />
      <text
        x={Math.min(w - pad.right - 2, Math.max(pad.left + 2, obsX + 5))}
        y={pad.top + 8}
        textAnchor={obsX > w * 0.72 ? 'end' : 'start'}
        className="font-mono text-[9px] tabular-nums"
        fill="#E5A93C"
      >
        Observed {metrics.observedSkill.toFixed(3)}
      </text>

      <text x={pad.left} y={h - pad.bottom + 14} className="font-mono text-[9px] tabular-nums" fill="#64748B">
        {minV.toFixed(2)}
      </text>
      <text x={w - pad.right} y={h - pad.bottom + 14} textAnchor="end" className="font-mono text-[9px] tabular-nums" fill="#64748B">
        {maxV.toFixed(2)}
      </text>
      <text x={pad.left + pw / 2} y={h - 4} textAnchor="middle" className="font-mono text-[9px]" fill="#94A3B8">
        Permuted Brier Skill Score (null distribution)
      </text>
    </svg>
  );
}
