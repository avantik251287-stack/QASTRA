import { useEffect, useMemo, useState } from 'react';
import { Download, FileDown, Globe, Loader2, Printer, X } from 'lucide-react';
import { computeAntardashaTriggers, formatDMS, formatSignDegree } from '../lib/ephemeris';
import { buildLagnaSummary } from '../lib/d1Interpretation';
import {
  SUPPORTED_LANGUAGES,
  ensureLanguageFontLoaded,
  getFontStackForLanguage,
  getGoogleFontsUrlForLanguage,
  getLanguageMeta,
} from '../lib/languages';
import { downloadHtmlFile, exportReportElementToPdf } from '../lib/pdfExport';
import { REPORT_LABELS, getPlanetLabel, getRashiLabel } from '../lib/reportLabels';
import { evaluateTrials } from '../lib/researchEngine';
import { computePanchangMoment, type ChineseZodiacProfile, type PanchangSnapshot } from '../lib/systemsEngine';
import { NorthIndianChart } from './NorthIndianChart';
import { WesternWheelChart } from './WesternWheelChart';
import type {
  AgentSuiteResponse,
  ComputedChart,
  ProblemAnswer,
  QuboResult,
  ReportLanguage,
  ValidationTrial,
} from '../lib/types';

interface FinalReportModalProps {
  open: boolean;
  onClose: () => void;
  language: ReportLanguage;
  onLanguageChange: (lang: ReportLanguage) => void;
  chart: ComputedChart;
  qubo: QuboResult;
  chineseProfile: ChineseZodiacProfile;
  todayPanchang: PanchangSnapshot;
  trials: ValidationTrial[];
  agentResult: AgentSuiteResponse | null;
  problemAnswers: ProblemAnswer[];
  generatingAgents: boolean;
  onRegenerateReport: (lang: ReportLanguage) => void;
}

function matrixCellBg(val: number, isDiag: boolean): string {
  if (isDiag) {
    return val < -0.25 ? '#E0F2FE' : val > 0.25 ? '#FEF3C7' : '#F1F5F9';
  }
  const abs = Math.abs(val);
  if (abs < 0.04) return '#FFFFFF';
  if (val < 0) return abs > 0.28 ? '#BAE6FD' : '#E0F2FE';
  return abs > 0.2 ? '#FDE68A' : '#FEF3C7';
}

function formatOffset(offset: number): string {
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  const hrs = Math.floor(abs);
  const mins = Math.round((abs - hrs) * 60);
  return `UTC${sign}${hrs}:${String(mins).padStart(2, '0')}`;
}

export function FinalReportModal({
  open,
  onClose,
  language,
  onLanguageChange,
  chart,
  qubo,
  chineseProfile,
  todayPanchang,
  trials,
  agentResult,
  problemAnswers,
  generatingAgents,
  onRegenerateReport,
}: FinalReportModalProps) {
  const [exportingPdf, setExportingPdf] = useState(false);
  const [loadingFont, setLoadingFont] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingFont(true);
    void ensureLanguageFontLoaded(language).finally(() => {
      if (!cancelled) setLoadingFont(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, language]);

  const birthPanchang = useMemo(() => {
    if (!open) return null;
    return computePanchangMoment(
      chart.profile.date,
      chart.profile.time,
      chart.profile.latitude,
      chart.profile.longitude,
      chart.profile.timezoneOffset
    );
  }, [open, chart.profile]);

  const activeTriggers = useMemo(() => {
    if (!open || !chart.currentMahadasha || !chart.currentAntardasha) return [];
    return computeAntardashaTriggers(chart, chart.currentMahadasha.lord, chart.currentAntardasha);
  }, [open, chart]);

  const loggedMetrics = useMemo(() => {
    if (!open || trials.length === 0) return null;
    return evaluateTrials(trials, 300);
  }, [open, trials]);

  const lagnaSummary = useMemo(() => {
    if (!open) return null;
    return buildLagnaSummary(chart);
  }, [open, chart]);

  if (!open) return null;
  const L = REPORT_LABELS[language] ?? REPORT_LABELS.en;
  const langMeta = getLanguageMeta(language);
  const isIndian = langMeta.isIndian;

  const fmtPlanet = (p: Parameters<typeof getPlanetLabel>[0]) =>
    isIndian ? `${getPlanetLabel(p, language)} (${p})` : p;

  const fmtPlanetShort = (p: Parameters<typeof getPlanetLabel>[0]) =>
    getPlanetLabel(p, language);

  const fmtRashi = (signFull: string) => getRashiLabel(signFull, language);

  const safeSlug =
    chart.profile.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'chart';

  const generatedStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const vargottamaCount = chart.d9.placements.filter((p) => p.isVargottama).length;
  const presentYogas = chart.yogas.filter((y) => y.present);
  const classicalPlanets = chart.planets.filter((p) => p.isClassicalVedic);
  const agentsMismatchLang = Boolean(agentResult && agentResult.language && agentResult.language !== language);

  const navItems = [
    { id: 'sec-cover', label: L.coverLabel },
    { id: 'sec-birth', label: L.navShort[0] },
    { id: 'sec-charts', label: L.navShort[1] },
    { id: 'sec-ephemeris', label: L.navShort[2] },
    { id: 'sec-transits', label: L.navShort[3] },
    { id: 'sec-qubo', label: L.navShort[4] },
    { id: 'sec-qa', label: L.navShort[5] },
    { id: 'sec-agents', label: L.navShort[6] },
    { id: 'sec-validation', label: L.navShort[7] },
  ];

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDownloadPdf = async () => {
    const el = document.getElementById('pdf-report-sheet');
    if (!el || exportingPdf) return;
    setExportingPdf(true);
    setPdfError(null);
    try {
      await exportReportElementToPdf(el, `sidereal-dossier-${safeSlug}-${language}.pdf`, language);
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? `Could not generate PDF: ${err.message}`
          : 'Could not generate PDF file. Please try Print or HTML download.'
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtml = () => {
    const el = document.getElementById('pdf-report-sheet');
    if (!el) return;
    const fontUrl = getGoogleFontsUrlForLanguage(language);
    const fontStack = getFontStackForLanguage(language);
    const html = `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8" />
<title>${L.title} - ${chart.profile.name}</title>
<link href="${fontUrl}" rel="stylesheet" />
<style>
  body { font-family: ${fontStack}; color: #0f172a; background: #fff; max-width: 900px; margin: 0 auto; padding: 32px; line-height: 1.5; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
  th, td { border-bottom: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 14px; margin: 20px 0 8px; border-bottom: 1.5px solid #0f172a; padding-bottom: 4px; }
  .mono { font-family: "JetBrains Mono", monospace; font-variant-numeric: tabular-nums; }
  .print-break-avoid { page-break-inside: avoid; break-inside: avoid; }
  .print-page-break { page-break-before: always; break-before: page; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>${el.innerHTML}</body>
</html>`;
    downloadHtmlFile(html, `sidereal-dossier-${safeSlug}-${language}.html`);
  };

  return (
    <div id="report-modal-overlay" className="fixed inset-0 z-50 flex flex-col bg-[#070A10]/96">
      {/* Sticky Toolbar (hidden during print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] bg-[#0B0F17] px-5 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              End-to-End Comprehensive Dossier
            </h2>
            <p className="font-mono text-[10px] tabular-nums text-[#94A3B8]">
              {chart.profile.name} · 8 sections · D1/D9/D10/D60 · Transits · QUBO · 7 Agents
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 rounded-md border border-[#1E293B] bg-[#070A10] px-2.5 py-1 text-xs text-[#CBD5E1]">
            <Globe className="h-3.5 w-3.5 text-[#E5A93C]" />
            <span className="sr-only">{L.languageLabel}</span>
            <select
              aria-label="PDF report language"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as ReportLanguage)}
              className="cursor-pointer bg-transparent pr-1 text-xs font-medium text-[#F8FAFC] outline-none"
            >
              <optgroup label="Global" className="bg-[#0B0F17] text-[#F8FAFC]">
                {SUPPORTED_LANGUAGES.filter((item) => !item.isIndian).map((item) => (
                  <option key={item.code} value={item.code} className="bg-[#0B0F17] text-[#F8FAFC]">
                    {item.nativeName}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Indian Languages (Native Script)" className="bg-[#0B0F17] text-[#F8FAFC]">
                {SUPPORTED_LANGUAGES.filter((item) => item.isIndian).map((item) => (
                  <option key={item.code} value={item.code} className="bg-[#0B0F17] text-[#F8FAFC]">
                    {item.nativeName} — {item.englishName} ({item.script})
                  </option>
                ))}
              </optgroup>
            </select>
            {loadingFont && <Loader2 className="h-3 w-3 animate-spin text-[#E5A93C]" />}
          </label>
          <button
            type="button"
            disabled={generatingAgents}
            onClick={() => onRegenerateReport(language)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5A93C]/60 px-3 py-1.5 text-xs font-medium text-[#E5A93C] whitespace-nowrap transition-colors hover:bg-[#E5A93C]/10 disabled:opacity-50"
          >
            {generatingAgents && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {!agentResult || agentsMismatchLang ? L.regenBtn : L.regenRefreshBtn}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#334155] px-2.5 py-1.5 text-xs font-medium text-[#E8ECF2] whitespace-nowrap transition-colors hover:border-[#475569]"
          >
            <Download className="h-3.5 w-3.5" />
            {L.downloadBtn}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#334155] px-3 py-1.5 text-xs font-medium text-[#E8ECF2] whitespace-nowrap transition-colors hover:border-[#475569]"
          >
            <Printer className="h-3.5 w-3.5" />
            {L.printBtn}
          </button>
          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#E5A93C] px-4 py-1.5 text-xs font-semibold text-[#070A10] whitespace-nowrap transition-colors hover:bg-[#F0B952] disabled:cursor-wait disabled:opacity-70"
          >
            {exportingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5" />
            )}
            {exportingPdf ? L.downloadingPdfBtn : L.downloadPdfBtn}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report preview"
            className="ml-1 flex h-8 w-8 items-center justify-center rounded-md border border-[#1E293B] text-[#94A3B8] hover:text-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {pdfError && (
        <div className="no-print border-b border-rose-900/60 bg-rose-950/60 px-6 py-2 text-xs text-rose-200">
          {pdfError}
        </div>
      )}

      {/* Modal Body: Left Section Rail + Scrollable White Paper Sheet */}
      <div id="report-modal-body" className="flex min-h-0 flex-1">
        {/* Section Navigator Sidebar (preview only) */}
        <aside className="no-print hidden w-56 shrink-0 flex-col border-r border-[#1E293B] bg-[#0B0F17] p-4 lg:flex">
          <p className="mb-3 text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
            {L.navLabel}
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="block w-full rounded px-2.5 py-1.5 text-left text-xs text-[#CBD5E1] transition-colors hover:bg-[#131A26] hover:text-[#E5A93C]"
              >
                {item.label}
              </button>
            ))}
          </nav>
          <div className="mt-auto border-t border-[#1E293B] pt-3 text-[10px] leading-relaxed text-[#64748B]">
            <p className="font-mono tabular-nums text-[#94A3B8]">
              {activeTriggers.length} triggers · {presentYogas.length} yogas · {vargottamaCount} vargottama
            </p>
            <p className="mt-1">
              {agentResult ? '7 AI agents included' : 'Run 7 agents to append AI synthesis'}
            </p>
          </div>
        </aside>

        {/* Scrollable A4 Dossier */}
        <div id="report-scroll-container" className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div
            id="pdf-report-sheet"
            lang={language}
            data-report-lang={language}
            className="mx-auto max-w-[840px] rounded-sm bg-white p-8 text-slate-900 shadow-2xl sm:p-10"
          >
            {/* ==================== COVER & TOC ==================== */}
            <header id="sec-cover" data-pdf-block className="border-b-2 border-slate-900 pb-5">
              <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-amber-700 uppercase">
                {L.docBadge}
              </p>
              <h1 className="mt-1.5 text-2xl font-bold leading-tight text-slate-900">
                {L.title}
              </h1>
              <p className="mt-1 text-xs text-slate-600">{L.subtitle}</p>
              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-200 pt-3 text-[11px] sm:grid-cols-4">
                <div>
                  <span className="text-slate-500">{L.subjectLabel}:</span>{' '}
                  <strong className="text-slate-900">{chart.profile.name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{L.birthLabel}:</span>{' '}
                  <span className="font-mono tabular-nums">{chart.profile.date} {chart.profile.time}</span>
                </div>
                <div>
                  <span className="text-slate-500">{L.generatedLabel}:</span>{' '}
                  <span className="font-mono tabular-nums">{generatedStamp} UTC</span>
                </div>
                <div>
                  <span className="text-slate-500">{L.languageLabel}:</span>{' '}
                  <strong>{isIndian ? `${langMeta.nativeName} (${langMeta.englishName})` : langMeta.nativeName}</strong>
                </div>
              </div>

              {/* Executive 4-Up Summary Strip */}
              <div className="mt-4 grid grid-cols-2 divide-y divide-slate-200 border border-slate-300 bg-slate-50 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-2.5">
                  <p className="text-[10px] text-slate-500">{L.vedicLagna}</p>
                  <p className="mt-0.5 text-xs font-bold text-slate-900">
                    {fmtRashi(chart.ascendantVedicSign)} <span className="font-mono">{formatSignDegree(chart.ascendantVedicDeg)}</span>
                  </p>
                </div>
                <div className="p-2.5">
                  <p className="text-[10px] text-slate-500">{L.moonRashiNakshatra}</p>
                  <p className="mt-0.5 text-xs font-bold text-slate-900">
                    {fmtRashi(chart.moonRashi)} · {chart.moonNakshatra}
                  </p>
                </div>
                <div className="p-2.5">
                  <p className="text-[10px] text-slate-500">{L.activeDasha}</p>
                  <p className="mt-0.5 text-xs font-bold text-amber-800">
                    {chart.currentMahadasha ? fmtPlanetShort(chart.currentMahadasha.lord) : '—'} / {chart.currentAntardasha ? fmtPlanetShort(chart.currentAntardasha.lord) : '—'}
                  </p>
                </div>
                <div className="p-2.5">
                  <p className="text-[10px] text-slate-500">{L.quboGroundState}</p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-sky-800">
                    |{qubo.bestSample.bitstring}⟩ · {qubo.bestSample.energy.toFixed(3)}
                  </p>
                </div>
              </div>

              {/* Table of Contents */}
              <div className="mt-4 border-t border-slate-200 pt-3">
                <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  {L.tocTitle}
                </p>
                <div className="mt-1.5 grid grid-cols-1 gap-x-6 gap-y-1 text-[11px] text-slate-700 sm:grid-cols-2">
                  <span>{L.sec1}</span>
                  <span>{L.sec5}</span>
                  <span>{L.sec2}</span>
                  <span>{L.sec6}</span>
                  <span>{L.sec3}</span>
                  <span>{L.sec7}</span>
                  <span>{L.sec4}</span>
                  <span>{L.sec8}</span>
                </div>
              </div>
            </header>

            {/* ==================== SECTION 1: BIRTH DETAILS ==================== */}
            <section id="sec-birth" data-pdf-block className="mt-6 print-break-avoid">
              <h2 className="border-b-2 border-slate-900 pb-1 text-sm font-bold text-slate-900">
                {L.sec1}
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 text-[11px] sm:grid-cols-3">
                <div>
                  <span className="text-slate-500">{L.fullName}:</span>{' '}
                  <strong className="text-slate-900">{chart.profile.name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{L.birthDateTime}:</span>{' '}
                  <span className="font-mono tabular-nums">
                    {chart.profile.date} {chart.profile.time}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">{L.timezoneOffset}:</span>{' '}
                  <span className="font-mono tabular-nums">{formatOffset(chart.profile.timezoneOffset)}</span>
                </div>
                <div className="col-span-2 sm:col-span-2">
                  <span className="text-slate-500">{L.birthplace}:</span>{' '}
                  <strong className="text-slate-900">{chart.profile.placeLabel}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{L.coordinates}:</span>{' '}
                  <span className="font-mono tabular-nums">
                    {chart.profile.latitude.toFixed(4)}°N, {chart.profile.longitude.toFixed(4)}°E
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">{L.julianDay}:</span>{' '}
                  <span className="font-mono tabular-nums">{chart.julianDay.toFixed(5)}</span>
                </div>
                <div>
                  <span className="text-slate-500">{L.lahiriAyanamsa}:</span>{' '}
                  <span className="font-mono tabular-nums">{formatDMS(chart.ayanamsa)}</span>
                </div>
                <div>
                  <span className="text-slate-500">{L.localSiderealTime}:</span>{' '}
                  <span className="font-mono tabular-nums">{formatSignDegree(chart.localSiderealTimeDeg)}</span>
                </div>
                <div>
                  <span className="text-slate-500">{L.vedicAscendant}:</span>{' '}
                  <strong>{fmtRashi(chart.ascendantVedicSign)}</strong> ({formatSignDegree(chart.ascendantVedicDeg)} · {chart.ascendantNakshatra} P{chart.ascendantPada})
                </div>
                <div>
                  <span className="text-slate-500">{L.westernAscendant}:</span>{' '}
                  <strong>{fmtRashi(chart.ascendantWesternSign)}</strong> ({formatSignDegree(chart.ascendantWesternDeg)})
                </div>
                <div>
                  <span className="text-slate-500">{L.sunVedicWestern}:</span>{' '}
                  {fmtRashi(chart.sunVedicSign)} / {fmtRashi(chart.sunWesternSign)}
                </div>
              </div>

              {/* Birth Panchang & Chinese Gan-Zhi */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {birthPanchang && (
                  <div className="rounded border border-slate-200 bg-slate-50 p-3 text-[11px]">
                    <p className="font-bold text-slate-800">{L.natalPanchang}</p>
                    <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-slate-700">
                      <span><strong>Tithi:</strong> {birthPanchang.paksha.split(' ')[0]} {birthPanchang.tithiName}</span>
                      <span><strong>Vara:</strong> {birthPanchang.vara.eng} ({birthPanchang.vara.sanskrit})</span>
                      <span><strong>Nakshatra:</strong> {birthPanchang.nakshatra} P{birthPanchang.nakshatraPada}</span>
                      <span><strong>Yoga:</strong> {birthPanchang.yoga}</span>
                      <span><strong>Karana:</strong> {birthPanchang.karana}</span>
                      <span><strong>Hora Lord:</strong> {birthPanchang.horaLord}</span>
                      <span className="col-span-2"><strong>Sect:</strong> {birthPanchang.sect} · Moon {birthPanchang.moonPhaseName} ({birthPanchang.moonIlluminationPct}%)</span>
                    </div>
                  </div>
                )}

                <div className="rounded border border-slate-200 bg-slate-50 p-3 text-[11px]">
                  <p className="font-bold text-slate-800">{L.chineseZodiac}</p>
                  <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-slate-700">
                    <span><strong>Solar Year:</strong> {chineseProfile.solarYear}</span>
                    <span><strong>Animal:</strong> {chineseProfile.animal}</span>
                    <span><strong>Element:</strong> {chineseProfile.polarity} {chineseProfile.element}</span>
                    <span><strong>Stem:</strong> {chineseProfile.stem}</span>
                    <span className="col-span-2"><strong>Birth Hour Branch:</strong> {chineseProfile.hourAnimal}</span>
                    <span className="col-span-2 text-slate-600">{chineseProfile.summary}</span>
                  </div>
                </div>
              </div>
            </section>

            {/* ==================== SECTION 2: DIVISIONAL CHARTS ==================== */}
            <section id="sec-charts" data-pdf-block data-pdf-page-break="true" className="mt-7 print-page-break print-break-avoid">
              <h2 className="border-b-2 border-slate-900 pb-1 text-sm font-bold text-slate-900">
                {L.sec2}
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div>
                  <p className="mb-1 text-center text-[10.5px] font-semibold text-slate-800">
                    D1 Rashi · {fmtRashi(chart.ascendantVedicSign)}
                  </p>
                  <NorthIndianChart chart={chart} divisional="D1" selectedPlanet={null} lightPaper compact />
                </div>
                <div>
                  <p className="mb-1 text-center text-[10.5px] font-semibold text-slate-800">
                    D9 Navamsa · {fmtRashi(chart.d9.ascendantSignName)}
                  </p>
                  <NorthIndianChart chart={chart} divisional="D9" selectedPlanet={null} lightPaper compact />
                </div>
                <div>
                  <p className="mb-1 text-center text-[10.5px] font-semibold text-slate-800">
                    D10 Dashamsa · {fmtRashi(chart.d10.ascendantSignName)}
                  </p>
                  <NorthIndianChart chart={chart} divisional="D10" selectedPlanet={null} lightPaper compact />
                </div>
                <div>
                  <p className="mb-1 text-center text-[10.5px] font-semibold text-slate-800">
                    D60 Shashtiamsha · {fmtRashi(chart.d60.ascendantSignName)}
                  </p>
                  <NorthIndianChart chart={chart} divisional="D60" selectedPlanet={null} lightPaper compact />
                </div>
              </div>
              <p className="mt-1.5 text-center text-[10px] text-slate-500">
                * Retrograde · Blue (ᵛ) in D9 indicates Vargottama placement (same sign in D1 &amp; D9). Total Vargottama: {vargottamaCount}. D60 shifts Lagna every ~2 min.
              </p>

              {lagnaSummary && (
                <div className="mt-3 rounded border border-slate-200 bg-slate-50 p-3 text-[10.5px] leading-relaxed text-slate-700">
                  <p className="mb-1 font-bold text-slate-900">
                    {L.d1ReadingTitle} · {fmtRashi(lagnaSummary.lagnaSign)} ({fmtPlanetShort(lagnaSummary.lagnaLord)}
                    {lagnaSummary.lordPlacement
                      ? ` · H${lagnaSummary.lordPlacement.vedicHouse} ${lagnaSummary.lordPlacement.dignityVedic}`
                      : ''}
                    )
                  </p>
                  <div className="space-y-1">
                    {lagnaSummary.paragraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                </div>
              )}

              {/* Divisional Comparison Table + Western Tropical Wheel */}
              <div className="mt-4 grid grid-cols-1 items-start gap-4 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <p className="mb-1 text-[11px] font-bold text-slate-800">
                    {L.vargaTableTitle}
                  </p>
                  <table className="w-full border-collapse text-left text-[9.5px]">
                    <thead>
                      <tr className="border-b border-slate-400 text-slate-600">
                        <th className="py-1 pr-1.5">Graha</th>
                        <th className="py-1 pr-1.5">D1</th>
                        <th className="py-1 pr-1.5">D9</th>
                        <th className="py-1 pr-1.5">D10</th>
                        <th className="py-1 pr-1.5">D60</th>
                        <th className="py-1 text-right">Varg.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {classicalPlanets.map((p) => {
                        const d9p = chart.d9.placements.find((x) => x.id === p.id);
                        const d10p = chart.d10.placements.find((x) => x.id === p.id);
                        const d60p = chart.d60.placements.find((x) => x.id === p.id);
                        return (
                          <tr key={p.id} className="border-b border-slate-200">
                            <td className="py-1 pr-1.5 font-medium text-slate-900">
                              {fmtPlanetShort(p.id)}
                            </td>
                            <td className="py-1 pr-1.5">
                              {fmtRashi(p.siderealSign)} · H{p.vedicHouse}
                            </td>
                            <td className="py-1 pr-1.5">
                              {d9p ? `${fmtRashi(d9p.signName)} · H${d9p.house}` : '—'}
                            </td>
                            <td className="py-1 pr-1.5">
                              {d10p ? `${fmtRashi(d10p.signName)} · H${d10p.house}` : '—'}
                            </td>
                            <td className="py-1 pr-1.5">
                              {d60p ? `${fmtRashi(d60p.signName)} · H${d60p.house} (${d60p.shashtiamshaDeity ?? '—'})` : '—'}
                            </td>
                            <td className={`py-1 text-right font-mono font-semibold ${d9p?.isVargottama ? 'text-sky-700' : 'text-slate-400'}`}>
                              {d9p?.isVargottama ? '✓' : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="sm:col-span-5">
                  <p className="mb-1 text-center text-[11px] font-bold text-slate-800">
                    {L.westernWheelTitle}
                  </p>
                  <WesternWheelChart chart={chart} selectedPlanet={null} lightPaper compact />
                  <p className="mt-1 text-center text-[9.5px] text-slate-500">
                    Amber chords: dynamic · Blue chords: harmonious
                  </p>
                </div>
              </div>
            </section>

            {/* ==================== SECTION 3: EPHEMERIS, YOGAS & ASPECTS ==================== */}
            <section id="sec-ephemeris" data-pdf-block className="mt-7 print-break-avoid">
              <h2 className="border-b-2 border-slate-900 pb-1 text-sm font-bold text-slate-900">
                {L.sec3}
              </h2>
              <table className="mt-2 w-full border-collapse text-left text-[10.5px]">
                <thead>
                  <tr className="border-b border-slate-400 text-slate-600">
                    <th className="py-1.5 pr-2">Body</th>
                    <th className="py-1.5 pr-2">Sidereal (Vedic)</th>
                    <th className="py-1.5 pr-2">Tropical (Western)</th>
                    <th className="py-1.5 pr-2">Nakshatra · Pada (Lord)</th>
                    <th className="py-1.5 pr-2 text-right">House (V/W)</th>
                    <th className="py-1.5 pr-2">Dignity</th>
                    <th className="py-1.5 text-right">Motion (°/d)</th>
                  </tr>
                </thead>
                <tbody>
                  {chart.planets.map((p) => (
                    <tr key={p.id} className="border-b border-slate-200">
                      <td className="py-1 pr-2 font-medium text-slate-900">
                        {fmtPlanet(p.id)} {p.retrograde ? '(R)' : ''}
                      </td>
                      <td className="py-1 pr-2">
                        {fmtRashi(p.siderealSign)} <span className="font-mono tabular-nums">{formatSignDegree(p.siderealDegreeInSign)}</span>
                      </td>
                      <td className="py-1 pr-2">
                        {fmtRashi(p.tropicalSign)} <span className="font-mono tabular-nums">{formatSignDegree(p.tropicalDegreeInSign)}</span>
                      </td>
                      <td className="py-1 pr-2">
                        {p.nakshatra} P{p.pada} ({fmtPlanetShort(p.nakshatraLord)})
                      </td>
                      <td className="py-1 pr-2 text-right font-mono tabular-nums">
                        H{p.vedicHouse} / H{p.westernHouse}
                      </td>
                      <td className="py-1 pr-2">{p.dignityVedic}</td>
                      <td className="py-1 text-right font-mono tabular-nums">
                        {p.speedDegPerDay >= 0 ? '+' : ''}
                        {p.speedDegPerDay.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Classical Vedic Yogas & Western Aspects */}
            <section data-pdf-block className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 print-break-avoid">
              <div className="rounded border border-slate-200 p-3">
                <p className="mb-1.5 text-[11px] font-bold text-slate-800">
                  {L.yogasTitle} ({presentYogas.length} / {chart.yogas.length})
                </p>
                <div className="space-y-1.5 text-[10px]">
                  {chart.yogas.map((y) => (
                    <div key={y.name} className="border-b border-slate-100 pb-1 last:border-b-0 last:pb-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <strong className={y.present ? 'text-slate-900' : 'text-slate-400'}>
                          {y.name} <span className="font-normal">({y.category})</span>
                        </strong>
                        <span className={`shrink-0 text-[9.5px] font-semibold ${y.present ? 'text-amber-700' : 'text-slate-400'}`}>
                          {y.present ? L.presentLabel : L.absentLabel}
                        </span>
                      </div>
                      {y.present && <p className="mt-0.5 text-slate-600">{y.summary}</p>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded border border-slate-200 p-3">
                <p className="mb-1.5 text-[11px] font-bold text-slate-800">
                  {L.aspectsTitle} (Top {Math.min(14, chart.aspects.length)})
                </p>
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="border-b border-slate-300 text-slate-500">
                      <th className="py-1 text-left">Pair</th>
                      <th className="py-1 text-left">Aspect</th>
                      <th className="py-1 text-right">Orb</th>
                      <th className="py-1 text-right">Nature</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chart.aspects.slice(0, 14).map((a, idx) => (
                      <tr key={idx} className="border-b border-slate-100">
                        <td className="py-1 font-medium text-slate-800">{a.planetA} — {a.planetB}</td>
                        <td className="py-1 text-slate-600">{a.type}</td>
                        <td className="py-1 text-right font-mono tabular-nums">{a.orb.toFixed(2)}°</td>
                        <td className={`py-1 text-right font-medium ${
                          a.nature === 'Harmonious' ? 'text-sky-700' : a.nature === 'Dynamic' ? 'text-amber-700' : 'text-slate-500'
                        }`}>
                          {a.nature}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* ==================== SECTION 4: VEDIC TRANSITS & DASHA ==================== */}
            <section id="sec-transits" data-pdf-block data-pdf-page-break="true" className="mt-7 print-page-break print-break-avoid">
              <h2 className="border-b-2 border-slate-900 pb-1 text-sm font-bold text-slate-900">
                {L.sec4}
              </h2>
              <div className="mt-2.5 grid grid-cols-2 gap-2 rounded border border-amber-300 bg-amber-50/70 p-2.5 text-[10.5px] sm:grid-cols-4">
                <div>
                  <span className="block text-[9.5px] text-slate-500">{L.activeMahadasha}</span>
                  <strong className="text-slate-900">{chart.currentMahadasha ? fmtPlanet(chart.currentMahadasha.lord) : '—'}</strong>
                </div>
                <div>
                  <span className="block text-[9.5px] text-slate-500">{L.activeAntardasha}</span>
                  <strong className="text-amber-900">
                    {chart.currentAntardasha ? fmtPlanetShort(chart.currentAntardasha.lord) : '—'}
                    {chart.currentAntardasha ? ` (→ ${chart.currentAntardasha.endDate})` : ''}
                  </strong>
                </div>
                <div>
                  <span className="block text-[9.5px] text-slate-500">{L.sadeSatiPhase}</span>
                  <strong className="font-mono text-slate-900">{chart.transits.sadeSatiPhase}</strong>
                </div>
                <div>
                  <span className="block text-[9.5px] text-slate-500">{L.jupiterFromMoon}</span>
                  <strong className="text-slate-900">{L.housePrefix} {chart.transits.jupiterFromMoonHouse}</strong>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-1 items-start gap-4 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <p className="mb-1 text-center text-[11px] font-bold text-slate-800">
                    {L.gocharaTitle} ({chart.transits.timestampIso.slice(0, 10)})
                  </p>
                  <WesternWheelChart chart={chart} showTransits useSidereal selectedPlanet={null} lightPaper compact />
                  <p className="mt-1.5 text-center font-mono text-[10px] text-slate-600">
                    {L.sadeSatiPhase}: <strong>{chart.transits.sadeSatiPhase}</strong> · {L.jupiterFromMoon}: <strong>H{chart.transits.jupiterFromMoonHouse}</strong>
                  </p>
                </div>

                <div className="space-y-3 sm:col-span-7">
                  <div className="rounded border border-slate-200 bg-slate-50 p-2.5 text-[10.5px]">
                    <p className="font-bold text-slate-800">{L.todayPanchang} ({todayPanchang.dateLabel})</p>
                    <p className="mt-1 text-slate-700">
                      {fmtPlanetShort('Sun')}: {fmtRashi(todayPanchang.sunTropicalSign)} ({todayPanchang.degreesToIngress.toFixed(1)}° → {fmtRashi(todayPanchang.nextIngressSign)}) ·{' '}
                      {todayPanchang.paksha.split(' ')[0]} {todayPanchang.tithiName} · {todayPanchang.nakshatra} · {todayPanchang.yoga} · {todayPanchang.karana} · Hora: {todayPanchang.horaLord}
                    </p>
                    <p className="mt-0.5 text-slate-500">{todayPanchang.muhurtaNote}</p>
                  </div>

                  <div>
                    <p className="mb-1 text-[11px] font-bold text-slate-800">
                      {L.transitPositionsTitle}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                      {chart.transits.planets
                        .filter((p) => p.isClassicalVedic)
                        .map((p) => (
                          <div key={p.id} className="flex items-center justify-between gap-1 rounded border border-slate-200 px-2 py-1">
                            <span className="font-semibold text-slate-700">{fmtPlanetShort(p.id)}</span>
                            <span className="text-slate-900">
                              {fmtRashi(p.siderealSign)} <span className="font-mono tabular-nums">{Math.floor(p.siderealDegreeInSign)}°</span>
                              {p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu' ? 'R' : ''}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1 text-[11px] font-bold text-slate-800">
                      {L.transitAspectsTitle}
                    </p>
                    {chart.transits.activeTransitAspects.length === 0 ? (
                      <p className="text-[10.5px] text-slate-500">No tight transit-to-natal aspects inside 4.0° orb today.</p>
                    ) : (
                      <table className="w-full border-collapse text-[10px]">
                        <tbody>
                          {chart.transits.activeTransitAspects.slice(0, 10).map((t, idx) => (
                            <tr key={idx} className="border-b border-slate-200">
                              <td className="py-1 font-medium text-sky-800">{fmtPlanetShort(t.transitPlanet)}</td>
                              <td className="py-1 text-slate-600">{t.aspect}</td>
                              <td className="py-1 font-medium text-amber-800">{fmtPlanetShort(t.natalPlanet)}</td>
                              <td className="py-1 text-right font-mono tabular-nums text-slate-600">Orb {t.orb.toFixed(2)}°</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Vimshottari Dasha Roadmap + Sub-Period Antardasha Breakdown */}
            <section data-pdf-block className="mt-4 print-break-avoid">
              <p className="mb-1.5 text-[11px] font-bold text-slate-800">
                {L.mahadashaTableTitle}
              </p>
              <table className="w-full border-collapse text-left text-[10px]">
                <thead>
                  <tr className="border-b border-slate-400 text-slate-600">
                    <th className="py-1 pr-2">Mahadasha Lord</th>
                    <th className="py-1 pr-2">Start Date</th>
                    <th className="py-1 pr-2">End Date</th>
                    <th className="py-1 pr-2 text-right">Years</th>
                    <th className="py-1 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {chart.dashas.map((m) => (
                    <tr key={`${m.lord}-${m.startDate}`} className={`border-b border-slate-200 ${m.isCurrent ? 'bg-amber-50 font-semibold' : ''}`}>
                      <td className="py-1 pr-2 text-slate-900">{fmtPlanet(m.lord)}</td>
                      <td className="py-1 pr-2 font-mono tabular-nums">{m.startDate}</td>
                      <td className="py-1 pr-2 font-mono tabular-nums">{m.endDate}</td>
                      <td className="py-1 pr-2 text-right font-mono tabular-nums">{m.durationYears.toFixed(1)}</td>
                      <td className={`py-1 text-right ${m.isCurrent ? 'font-semibold text-amber-800' : 'text-slate-400'}`}>
                        {m.isCurrent ? L.activeLabel : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {chart.currentMahadasha && (
                <div className="mt-3">
                  <p className="mb-1 text-[11px] font-bold text-slate-800">
                    {L.antardashaSubTitle} {fmtPlanet(chart.currentMahadasha.lord)}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 text-[9.5px]">
                    {chart.currentMahadasha.antardashas.map((sub) => (
                      <div
                        key={`${sub.lord}-${sub.startDate}`}
                        className={`rounded border px-2 py-1 ${
                          sub.isCurrent ? 'border-amber-500 bg-amber-50 font-semibold text-amber-900' : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="flex justify-between">
                          <span>{fmtPlanetShort(chart.currentMahadasha!.lord)}/{fmtPlanetShort(sub.lord)}</span>
                          <span className="font-mono">{sub.durationYears.toFixed(2)}y</span>
                        </div>
                        <div className="font-mono text-[9px] text-slate-500">
                          {sub.startDate} → {sub.endDate}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Exact Transit Triggers for Current Antardasha */}
            {activeTriggers.length > 0 && chart.currentMahadasha && chart.currentAntardasha && (
              <section data-pdf-block className="mt-4 print-break-avoid">
                <p className="mb-1 text-[11px] font-bold text-slate-800">
                  {L.transitTriggersTitle} {fmtPlanetShort(chart.currentMahadasha.lord)}/{fmtPlanetShort(chart.currentAntardasha.lord)} ({chart.currentAntardasha.startDate} → {chart.currentAntardasha.endDate})
                </p>
                <table className="w-full border-collapse text-left text-[9.5px]">
                  <thead>
                    <tr className="border-b border-slate-400 text-slate-600">
                      <th className="py-1 pr-2">Date</th>
                      <th className="py-1 pr-2">Transit</th>
                      <th className="py-1 pr-2">Event Summary</th>
                      <th className="py-1 pr-2 text-right">Orb</th>
                      <th className="py-1 text-right">Impact</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTriggers.slice(0, 18).map((tr) => (
                      <tr key={tr.id} className="border-b border-slate-100">
                        <td className="py-1 pr-2 font-mono tabular-nums whitespace-nowrap">{tr.date}</td>
                        <td className="py-1 pr-2 font-medium text-sky-800 whitespace-nowrap">
                          {fmtPlanetShort(tr.transitPlanet)}{tr.retrograde && tr.transitPlanet !== 'Rahu' && tr.transitPlanet !== 'Ketu' ? ' (R)' : ''}
                        </td>
                        <td className="py-1 pr-2 text-slate-700">{tr.summary}</td>
                        <td className="py-1 pr-2 text-right font-mono tabular-nums">
                          {tr.eventType === 'Sign Ingress' ? 'Ingress' : `${tr.orbDeg.toFixed(2)}°`}
                        </td>
                        <td className={`py-1 text-right font-mono font-semibold ${tr.significance === 'High' ? 'text-amber-700' : 'text-slate-500'}`}>
                          {tr.significance}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            {/* ==================== SECTION 5: QUBO ANNEALING ==================== */}
            <section id="sec-qubo" data-pdf-block data-pdf-page-break="true" className="mt-7 print-page-break print-break-avoid">
              <h2 className="border-b-2 border-slate-900 pb-1 text-sm font-bold text-slate-900">
                {L.sec5}
              </h2>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 rounded border border-slate-200 bg-slate-50 p-3 text-[10.5px] sm:grid-cols-4">
                <div><span className="text-slate-500">Inverse Temp (β):</span> <strong className="font-mono tabular-nums">{qubo.config.beta.toFixed(2)}</strong></div>
                <div><span className="text-slate-500">Sweeps / Shot:</span> <strong className="font-mono tabular-nums">{qubo.config.sweeps}</strong></div>
                <div><span className="text-slate-500">Monte Carlo Shots:</span> <strong className="font-mono tabular-nums">{qubo.config.shots}</strong></div>
                <div><span className="text-slate-500">Coupling Scale (J):</span> <strong className="font-mono tabular-nums">{qubo.config.couplingStrength.toFixed(2)}</strong></div>
                <div><span className="text-slate-500">Ground State:</span> <strong className="font-mono text-sky-900">|{qubo.bestSample.bitstring}⟩</strong></div>
                <div><span className="text-slate-500">Min Energy H(x*):</span> <strong className="font-mono tabular-nums">{qubo.bestSample.energy.toFixed(4)}</strong></div>
                <div><span className="text-slate-500">Expected ⟨H⟩:</span> <strong className="font-mono tabular-nums">{qubo.expectedEnergy.toFixed(4)}</strong></div>
                <div><span className="text-slate-500">Entropy / Gap:</span> <strong className="font-mono tabular-nums">{qubo.entropyBits.toFixed(3)}b · Δ{qubo.spectralGapApprox.toFixed(3)}</strong></div>
              </div>
              <p className="mt-2 text-[10.5px] text-slate-700">
                <strong>Active Grahas:</strong> {qubo.bestSample.activePlanets.map((p) => fmtPlanetShort(p)).join(', ') || 'None'} ·{' '}
                <em>{qubo.bestSample.hypothesisTag}</em>
              </p>
              <p className="mt-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[10px] text-slate-700">
                {L.exactBenchmarkLabel}: <strong>|{qubo.exactBenchmark.bitstring}⟩</strong> (E*={qubo.exactBenchmark.energy.toFixed(4)}, gap={qubo.exactBenchmark.exactSpectralGap.toFixed(4)}) ·{' '}
                {qubo.exactBenchmark.annealingMatchesExact ? 'Annealing matched exact optimum' : `Gap ΔE=${qubo.exactBenchmark.energyGap.toFixed(4)}`} ·{' '}
                Hit rate: {qubo.exactBenchmark.exactHitRatePct.toFixed(1)}% ({qubo.exactBenchmark.solveMs.toFixed(2)} ms)
              </p>

              {/* Annealing Energy Trace + Probability Bars */}
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded border border-slate-200 p-2.5">
                  <p className="mb-1 text-[10px] font-bold text-slate-700">
                    Simulated Annealing Energy Trace (Shot 1)
                  </p>
                  {(() => {
                    const trace = qubo.energyTrace;
                    const energies = trace.map((t) => t.energy);
                    const eMin = Math.min(...energies, qubo.bestSample.energy) - 0.25;
                    const eMax = Math.max(...energies) + 0.25;
                    const span = Math.max(0.5, eMax - eMin);
                    const w = 320;
                    const h = 104;
                    const path = trace
                      .map((pt, i) => {
                        const x = 12 + (i / Math.max(1, trace.length - 1)) * (w - 24);
                        const y = 8 + ((eMax - pt.energy) / span) * (h - 24);
                        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                      })
                      .join(' ');
                    const groundY = 8 + ((eMax - qubo.bestSample.energy) / span) * (h - 24);
                    return (
                      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full">
                        <line x1="12" y1={groundY} x2={w - 12} y2={groundY} stroke="#B45309" strokeDasharray="3 3" strokeWidth="0.9" />
                        <path d={path} fill="none" stroke="#0369A1" strokeWidth="1.5" />
                        <text x="12" y={h - 3} className="font-mono text-[8px]" fill="#64748B">Sweep 1</text>
                        <text x={w - 12} y={h - 3} textAnchor="end" className="font-mono text-[8px]" fill="#B45309">
                          E*={qubo.bestSample.energy.toFixed(3)}
                        </text>
                      </svg>
                    );
                  })()}
                </div>

                <div className="rounded border border-slate-200 p-2.5">
                  <p className="mb-1.5 text-[10px] font-bold text-slate-700">
                    Top Sampled Eigenstate Probabilities
                  </p>
                  <div className="space-y-1">
                    {qubo.topSamples.slice(0, 6).map((s) => (
                      <div key={s.bitstring} className="flex items-center gap-2 text-[9.5px]">
                        <span className="w-[68px] shrink-0 font-mono tabular-nums text-slate-800">
                          |{s.bitstring}⟩
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded bg-slate-100">
                          <div
                            className="h-full bg-slate-800"
                            style={{ width: `${Math.max(4, Math.min(100, s.probability * 100))}%` }}
                          />
                        </div>
                        <span className="w-10 shrink-0 text-right font-mono tabular-nums text-slate-600">
                          {(s.probability * 100).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 9x9 QUBO Coupling Matrix */}
              <div className="mt-3">
                <p className="mb-1 text-[10.5px] font-bold text-slate-800">
                  9×9 Symmetric QUBO Matrix Q (Diagonal: linear bias · Off-diagonal: aspect coupling Jᵢⱼ)
                </p>
                <table className="w-full border-collapse text-center font-mono text-[9px] tabular-nums">
                  <thead>
                    <tr>
                      <th className="border border-slate-200 bg-slate-100 py-1 text-slate-600">Q</th>
                      {qubo.variables.map((v) => (
                        <th key={v.planet} className="border border-slate-200 bg-slate-100 py-1 text-slate-700">
                          {v.planet.slice(0, 2)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {qubo.matrix.map((row, i) => (
                      <tr key={qubo.variables[i].planet}>
                        <th className="border border-slate-200 bg-slate-100 px-1 py-1 text-left text-slate-700">
                          {qubo.variables[i].planet.slice(0, 2)} H{qubo.variables[i].house}
                        </th>
                        {row.map((val, j) => {
                          const isDiag = i === j;
                          return (
                            <td
                              key={j}
                              className={`border border-slate-200 py-1 ${isDiag ? 'font-bold text-slate-900' : 'text-slate-700'}`}
                              style={{ backgroundColor: matrixCellBg(val, isDiag) }}
                            >
                              {val.toFixed(2)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-1 text-[9px] text-slate-500">
                  Blue cells: cooperative/lower-energy coupling · Amber cells: competing tension / positive penalty.
                </p>
              </div>

              {/* Top 8 Sampled Eigenstates Detail Table */}
              <table className="mt-3 w-full border-collapse text-left text-[9.5px]">
                <thead>
                  <tr className="border-b border-slate-400 text-slate-600">
                    <th className="py-1 pr-2">State</th>
                    <th className="py-1 pr-2">Active Grahas</th>
                    <th className="py-1 pr-2 text-right">Energy</th>
                    <th className="py-1 pr-2 text-right">Shots</th>
                    <th className="py-1 pr-2 text-right">Prob</th>
                    <th className="py-1">Archetype Tag</th>
                  </tr>
                </thead>
                <tbody>
                  {qubo.topSamples.slice(0, 8).map((s) => (
                    <tr key={s.bitstring} className="border-b border-slate-200">
                      <td className="py-1 pr-2 font-mono">|{s.bitstring}⟩</td>
                      <td className="py-1 pr-2 text-slate-700">{s.activePlanets.join(', ') || 'None'}</td>
                      <td className="py-1 pr-2 text-right font-mono tabular-nums">{s.energy.toFixed(3)}</td>
                      <td className="py-1 pr-2 text-right font-mono tabular-nums">{s.count}</td>
                      <td className="py-1 pr-2 text-right font-mono tabular-nums">{(s.probability * 100).toFixed(1)}%</td>
                      <td className="py-1 text-slate-500">{s.hypothesisTag}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* ==================== SECTION 6: PERSONAL QUESTIONS & CONFIDENCE ==================== */}
            <section id="sec-qa" className="mt-7">
              <h2
                data-pdf-block
                data-pdf-heading="true"
                className="border-b-2 border-slate-900 pb-1 text-sm font-bold text-slate-900"
              >
                {L.sec6}
              </h2>
              {problemAnswers.length === 0 ? (
                <p data-pdf-block className="mt-2 text-xs text-slate-500">
                  {L.noQa}
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {problemAnswers.map((ans) => (
                    <div
                      key={ans.id}
                      data-pdf-block
                      className="print-break-avoid rounded border border-slate-300 p-3.5 text-[11px]"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <strong className="text-xs text-slate-900">{ans.question}</strong>
                        <span className="font-mono text-[10px] font-semibold tabular-nums text-amber-800">
                          Confidence: {ans.confidenceScore}% ({ans.confidenceBand}) · Base {ans.baseRateScore}%
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {ans.category} · {ans.timeframeWindow} · Asked {ans.askedAt.slice(0, 10)}
                      </p>
                      <p className="mt-2 leading-relaxed text-slate-800">{ans.answer}</p>
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-slate-700">
                        {ans.chartFactors.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                      <p className="mt-1.5 text-slate-700">
                        <strong>Practical Steps:</strong> {ans.practicalSteps.join(' · ')}
                      </p>
                      <p className="mt-1 text-[10px] italic text-slate-500">
                        {ans.uncertaintyNote} — Check: {ans.falsificationCheck}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* ==================== SECTION 7: ALL SEVEN AI AGENTS ==================== */}
            <section id="sec-agents" className="mt-7">
              <h2
                data-pdf-block
                data-pdf-page-break="true"
                data-pdf-heading="true"
                className="print-page-break border-b-2 border-slate-900 pb-1 text-sm font-bold text-slate-900"
              >
                {L.sec7}
              </h2>
              {!agentResult ? (
                <p data-pdf-block className="mt-2 text-xs text-slate-500">
                  {L.noAgents}
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  <p data-pdf-block className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-[10px] text-slate-600">
                    <strong>Focus:</strong> {agentResult.focus} · <strong>Model:</strong> {agentResult.model} ·{' '}
                    <strong>Generated:</strong> {agentResult.generatedAt.slice(0, 16).replace('T', ' ')} UTC ·{' '}
                    {agentResult.scientificNotice}
                  </p>
                  {agentsMismatchLang && (
                    <p
                      data-pdf-block
                      className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                    >
                      {L.mismatchWarning}
                    </p>
                  )}
                  {agentResult.agents.map((ag, idx) => (
                    <div
                      key={ag.id}
                      data-pdf-block
                      className="print-break-avoid rounded border border-slate-200 p-3 text-[11px]"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-bold text-slate-900">
                          {idx + 1}. {ag.name} — <span className="font-normal text-slate-600">{ag.role}</span>
                        </h3>
                        {ag.confidenceRange && (
                          <span className="font-mono text-[9.5px] text-sky-800">{ag.confidenceRange}</span>
                        )}
                      </div>
                      <p className="mt-1.5 leading-relaxed text-slate-800">{ag.summary}</p>
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-slate-700">
                        {ag.keyFindings.map((kf, i) => (
                          <li key={i}>{kf}</li>
                        ))}
                      </ul>
                      <p className="mt-1.5 text-[10px] italic text-slate-500">{ag.uncertaintyNote}</p>
                    </div>
                  ))}

                  {agentResult.testableHypotheses?.length > 0 && (
                    <div data-pdf-block className="print-break-avoid pt-2">
                      <p className="mb-1.5 text-[11px] font-bold text-slate-800">
                        Generated Falsifiable Testable Hypotheses
                      </p>
                      <table className="w-full border-collapse text-left text-[10px]">
                        <thead>
                          <tr className="border-b border-slate-400 text-slate-600">
                            <th className="py-1 pr-2">Domain</th>
                            <th className="py-1 pr-2">Claim</th>
                            <th className="py-1 pr-2 text-right">Window</th>
                            <th className="py-1 pr-2 text-right">Prior / Model</th>
                            <th className="py-1">Falsification Criteria</th>
                          </tr>
                        </thead>
                        <tbody>
                          {agentResult.testableHypotheses.map((h, i) => (
                            <tr key={i} className="border-b border-slate-200 align-top">
                              <td className="py-1.5 pr-2 font-medium text-slate-800">{h.domain}</td>
                              <td className="py-1.5 pr-2 text-slate-800">{h.claim}</td>
                              <td className="py-1.5 pr-2 text-right font-mono tabular-nums">{h.timeframeDays}d</td>
                              <td className="py-1.5 pr-2 text-right font-mono tabular-nums">
                                {Math.round(h.priorBaseRate * 100)}% / {Math.round(h.modelProbability * 100)}%
                              </td>
                              <td className="py-1.5 text-slate-600">{h.falsificationCriteria}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* ==================== SECTION 8: VALIDATION & DISCLAIMER ==================== */}
            <section id="sec-validation" data-pdf-block className="mt-7 print-break-avoid">
              <h2 className="border-b-2 border-slate-900 pb-1 text-sm font-bold text-slate-900">
                {L.sec8}
              </h2>
              {!loggedMetrics || trials.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">{L.noTrials}</p>
              ) : (
                <div className="mt-2.5 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5 rounded border border-slate-200 bg-slate-50 p-3 text-[10.5px] sm:grid-cols-4">
                    <div><span className="text-slate-500">Resolved / Pending:</span> <strong className="font-mono tabular-nums">{loggedMetrics.resolvedCount} / {loggedMetrics.pendingCount}</strong></div>
                    <div><span className="text-slate-500">Brier Score:</span> <strong className="font-mono tabular-nums">{loggedMetrics.brierScore !== null ? loggedMetrics.brierScore.toFixed(4) : '—'}</strong></div>
                    <div><span className="text-slate-500">Baseline Brier:</span> <strong className="font-mono tabular-nums">{loggedMetrics.baselineBrier !== null ? loggedMetrics.baselineBrier.toFixed(4) : '—'}</strong></div>
                    <div><span className="text-slate-500">Skill / p-value:</span> <strong className="font-mono tabular-nums">{loggedMetrics.brierSkillScore !== null ? loggedMetrics.brierSkillScore.toFixed(3) : '—'} · p={loggedMetrics.permutationPValue !== null ? loggedMetrics.permutationPValue.toFixed(3) : '—'}</strong></div>
                  </div>
                  <table className="w-full border-collapse text-left text-[9.5px]">
                    <thead>
                      <tr className="border-b border-slate-400 text-slate-600">
                        <th className="py-1 pr-2">Date</th>
                        <th className="py-1 pr-2">Domain</th>
                        <th className="py-1 pr-2">Claim</th>
                        <th className="py-1 pr-2 text-right">P / Base</th>
                        <th className="py-1 text-right">Outcome</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trials.slice(0, 10).map((t) => (
                        <tr key={t.id} className="border-b border-slate-200">
                          <td className="py-1 pr-2 font-mono tabular-nums">{t.createdAt}</td>
                          <td className="py-1 pr-2">{t.domain}</td>
                          <td className="py-1 pr-2 text-slate-800">{t.claim}</td>
                          <td className="py-1 pr-2 text-right font-mono tabular-nums">
                            {Math.round(t.predictedProb * 100)}% / {Math.round(t.baseRate * 100)}%
                          </td>
                          <td className="py-1 text-right">
                            {t.outcome === null ? L.pendingLabel : t.outcome === 1 ? L.occurredLabel : L.didNotLabel}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <footer className="mt-6 border-t-2 border-slate-900 pt-3 text-[10.5px] leading-relaxed text-slate-600">
                <strong className="text-slate-900">{L.disclaimerTitle}:</strong> {L.disclaimerBody}
              </footer>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
