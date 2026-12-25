import { useMemo, useState } from 'react';
import { Clock, Compass } from 'lucide-react';
import { formatSignDegree } from '../lib/ephemeris';
import { computeChineseZodiac, computePanchangMoment } from '../lib/systemsEngine';
import type { ComputedChart } from '../lib/types';

interface SystemsPanchangPanelProps {
  chart: ComputedChart;
}

function getTodayDateTime(): { date: string; time: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return { date: `${y}-${m}-${d}`, time: `${hh}:${mm}` };
}

export function SystemsPanchangPanel({ chart }: SystemsPanchangPanelProps) {
  const initial = useMemo(() => getTodayDateTime(), []);
  const [checkDate, setCheckDate] = useState(initial.date);
  const [checkTime, setCheckTime] = useState(initial.time);

  const tzOffset = chart.profile.timezoneOffset;
  const lat = chart.profile.latitude;
  const lon = chart.profile.longitude;

  const panchang = useMemo(
    () => computePanchangMoment(checkDate, checkTime, lat, lon, tzOffset),
    [checkDate, checkTime, lat, lon, tzOffset]
  );

  const chinese = useMemo(() => computeChineseZodiac(chart.profile), [chart.profile]);

  const birthSect = useMemo(
    () =>
      computePanchangMoment(
        chart.profile.date,
        chart.profile.time,
        chart.profile.latitude,
        chart.profile.longitude,
        chart.profile.timezoneOffset
      ),
    [chart.profile]
  );

  return (
    <div className="space-y-8">
      {/* Four-System Cross-Reference */}
      <section className="border border-[#1E293B] bg-[#0B0F17]">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1E293B] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Four-System Profile Comparison
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Side-by-side natal snapshot across Vedic, Western, Chinese, and Hellenistic frameworks for {chart.profile.name}.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-[#1E293B] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <div className="p-5">
            <p className="text-xs font-medium text-[#E5A93C]">Vedic (Jyotish)</p>
            <p className="mt-2 font-mono text-sm font-semibold text-[#F8FAFC]">
              {chart.ascendantVedicSign.split(' ')[0]} Lagna
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              Moon in {chart.moonRashi.split(' ')[0]} · {chart.moonNakshatra}. Active:{' '}
              {chart.currentMahadasha?.lord ?? '—'} / {chart.currentAntardasha?.lord ?? '—'}.
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-[#38BDF8]">Western (Tropical)</p>
            <p className="mt-2 font-mono text-sm font-semibold text-[#F8FAFC]">
              {chart.sunWesternSign} Sun · {chart.ascendantWesternSign} Rising
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              Vernal equinox frame. {chart.aspects.length} major natal aspects tracked inside orb.
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-[#CBD5E1]">Chinese (Gan-Zhi)</p>
            <p className="mt-2 font-mono text-sm font-semibold text-[#F8FAFC]">
              {chinese.element} {chinese.animal} ({chinese.solarYear})
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              {chinese.polarity} {chinese.stem} stem · Hour of the {chinese.hourAnimal} (solar year basis).
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-[#CBD5E1]">Hellenistic / Sect</p>
            <p className="mt-2 font-mono text-sm font-semibold text-[#F8FAFC]">
              {birthSect.sect.split(' ')[0]} Chart
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              Born on {birthSect.vara.eng} · {birthSect.horaLord} Hora · {birthSect.paksha.split(' ')[0]}{' '}
              {birthSect.tithiName}.
            </p>
          </div>
        </div>
      </section>

      {/* Live Panchang + Electional / Horary Timing Checker */}
      <section className="border border-[#1E293B] bg-[#0B0F17] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1E293B] pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#F8FAFC]">
              <Compass className="h-4 w-4 text-[#E5A93C]" />
              Panchang, Sky Snapshot & Electional / Horary Checker
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Inspect Tithi, Nakshatra, Yoga, Karana, Planetary Hour (Hora), and Sun ingress timing for today or any planned launch/decision moment.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Check date"
              value={checkDate}
              onChange={(e) => setCheckDate(e.target.value)}
              className="rounded-md border border-[#1E293B] bg-[#070A10] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#F8FAFC] outline-none focus:border-[#E5A93C]"
            />
            <input
              type="time"
              aria-label="Check time"
              value={checkTime}
              onChange={(e) => setCheckTime(e.target.value)}
              className="rounded-md border border-[#1E293B] bg-[#070A10] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#F8FAFC] outline-none focus:border-[#E5A93C]"
            />
            <button
              type="button"
              onClick={() => {
                const now = getTodayDateTime();
                setCheckDate(now.date);
                setCheckTime(now.time);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#334155] bg-[#131A26] px-3 py-1.5 text-xs font-medium text-[#E8ECF2] whitespace-nowrap transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C]"
            >
              <Clock className="h-3.5 w-3.5" />
              Now
            </button>
          </div>
        </div>

        {/* Sky Snapshot & 5-Limb Panchang Grid */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="border border-[#1E293B] bg-[#070A10] p-4">
            <p className="text-[11px] text-[#94A3B8]">Tithi (Lunar Day)</p>
            <p className="mt-1.5 font-mono text-sm font-semibold text-[#F8FAFC]">
              {panchang.tithiName} ({panchang.tithiNumber})
            </p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              {panchang.paksha} · {panchang.tithiProgressPct}% elapsed
            </p>
            <div className="mt-2 h-1 w-full overflow-hidden rounded bg-[#1E293B]">
              <div
                className="h-full bg-[#E5A93C]"
                style={{ width: `${panchang.tithiProgressPct}%` }}
              />
            </div>
          </div>

          <div className="border border-[#1E293B] bg-[#070A10] p-4">
            <p className="text-[11px] text-[#94A3B8]">Vara & Hora</p>
            <p className="mt-1.5 font-mono text-sm font-semibold text-[#F8FAFC]">
              {panchang.vara.eng}
            </p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              {panchang.vara.sanskrit} · Hora: <span className="text-[#38BDF8]">{panchang.horaLord}</span>
            </p>
          </div>

          <div className="border border-[#1E293B] bg-[#070A10] p-4">
            <p className="text-[11px] text-[#94A3B8]">Nakshatra (Sidereal)</p>
            <p className="mt-1.5 font-mono text-sm font-semibold text-[#F8FAFC]">
              {panchang.nakshatra}
            </p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              Pada {panchang.nakshatraPada} · Lord: {panchang.nakshatraLord}
            </p>
          </div>

          <div className="border border-[#1E293B] bg-[#070A10] p-4">
            <p className="text-[11px] text-[#94A3B8]">Yoga & Karana</p>
            <p className="mt-1.5 font-mono text-sm font-semibold text-[#F8FAFC]">
              {panchang.yoga}
            </p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              Karana:{' '}
              <span className={panchang.hasBhadra ? 'text-[#E5A93C]' : 'text-[#CBD5E1]'}>
                {panchang.karana}
              </span>
            </p>
          </div>

          <div className="border border-[#1E293B] bg-[#070A10] p-4">
            <p className="text-[11px] text-[#94A3B8]">Sun & Moon Sky</p>
            <p className="mt-1.5 font-mono text-sm font-semibold text-[#F8FAFC]">
              {panchang.sunTropicalSign} {formatSignDegree(panchang.sunTropicalDeg)}
            </p>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-[#64748B]">
              {panchang.degreesToIngress.toFixed(1)}° to {panchang.nextIngressSign} · {panchang.moonIlluminationPct}% lit
            </p>
          </div>
        </div>

        {/* Electional / Horary summary readout */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#1E293B] pt-4 text-xs text-[#CBD5E1]">
          <p>
            <span className="font-medium text-[#E5A93C]">Muhurta / Timing Note: </span>
            {panchang.muhurtaNote}
          </p>
          <span className="font-mono text-[11px] text-[#94A3B8]">
            Moment Asc: {panchang.ascendantTropical} (Trop) / {panchang.ascendantSidereal.split(' ')[0]} (Sid) ·{' '}
            {panchang.sect.split(' ')[0]}
          </span>
        </div>
      </section>
    </div>
  );
}
