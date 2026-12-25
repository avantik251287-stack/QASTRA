import { useState } from 'react';
import { BookmarkPlus, Check, Loader2, Send } from 'lucide-react';
import type { ProblemAnswer, ReportLanguage, ValidationTrial } from '../lib/types';

interface AskProblemPanelProps {
  language: ReportLanguage;
  onLanguageChange: (lang: ReportLanguage) => void;
  answers: ProblemAnswer[];
  onNewAnswer: (answer: ProblemAnswer) => void;
  onLogTrial: (item: Omit<ValidationTrial, 'id' | 'createdAt' | 'outcome'>) => void;
  buildChartSummary: () => Record<string, unknown>;
  buildQuboSummary: () => Record<string, unknown>;
}

const SAMPLE_PROMPTS_EN = [
  'When is a favorable window for me to buy a house or property?',
  'I am facing money problems and cash flow stress — what should I watch for?',
  'I want clarity on my career problem and potential job change timing.',
  'Should I focus on stability or new partnerships over the next 6 months?',
];

const SAMPLE_PROMPTS_HI = [
  'मेरा अपना घर या प्रॉपर्टी खरीदने का अनुकूल समय कब हो सकता है?',
  'मैं पैसों और आर्थिक समस्या का सामना कर रहा हूँ — मुझे किन बातों का ध्यान रखना चाहिए?',
  'मेरे करियर की समस्या और नौकरी बदलने के समय पर मार्गदर्शन दें।',
  'अगले 6 महीनों में स्थिरता या नए अवसरों में से किस पर ध्यान देना चाहिए?',
];

function mapDomain(category: ProblemAnswer['category']): ValidationTrial['domain'] {
  if (category === 'Career & Growth') return 'Career';
  if (category === 'Relationships') return 'Relationships';
  if (category === 'Property & Home' || category === 'Finance & Money') return 'Decision';
  return 'Focus';
}

export function AskProblemPanel({
  language,
  onLanguageChange,
  answers,
  onNewAnswer,
  onLogTrial,
  buildChartSummary,
  buildQuboSummary,
}: AskProblemPanelProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const prompts = language === 'hi' ? SAMPLE_PROMPTS_HI : SAMPLE_PROMPTS_EN;

  const handleSubmit = async (e?: React.FormEvent, overrideQ?: string) => {
    e?.preventDefault();
    const q = (overrideQ ?? question).trim();
    if (q.length < 4) {
      setError(
        language === 'hi'
          ? 'कृपया अपना प्रश्न थोड़े विस्तार से लिखें।'
          : 'Please describe your question in a few words.'
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/ask-problem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          language,
          chartSummary: buildChartSummary(),
          quboSummary: buildQuboSummary(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to analyze question.');
      }
      onNewAnswer(data as ProblemAnswer);
      if (!overrideQ) setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = (ans: ProblemAnswer) => {
    onLogTrial({
      domain: mapDomain(ans.category),
      claim: `${ans.question} (${ans.timeframeWindow})`,
      timeframeDays: 90,
      predictedProb: Math.max(0.1, Math.min(0.95, ans.confidenceScore / 100)),
      baseRate: Math.max(0.1, Math.min(0.95, ans.baseRateScore / 100)),
      source: 'hypothesis',
    });
    setSavedIds((prev) => ({ ...prev, [ans.id]: true }));
  };

  return (
    <section id="ask-problem" className="scroll-mt-24 space-y-5 border border-[#1E293B] bg-[#0B0F17] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1E293B] pb-4">
        <div>
          <h2 className="text-xl font-semibold text-[#F8FAFC]">
            {language === 'hi' ? 'अपनी समस्या पूछें (कॉन्फ़िडेंस स्कोर के साथ)' : 'Ask My Problem'}
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {language === 'hi'
              ? 'घर खरीदना, आर्थिक समस्या, करियर या रिश्तों से जुड़े प्रश्न पूछें और अपनी कुंडली, दशा और QUBO विश्लेषण पर आधारित उत्तर व विश्वसनीयता स्कोर देखें।'
              : 'Ask about buying a house, money problems, career timing, or personal decisions. Answers include a calibrated confidence score vs. base rate.'}
          </p>
        </div>

        <div className="flex items-center rounded-md border border-[#1E293B] bg-[#070A10] p-0.5">
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              language === 'en' ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E8ECF2]'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('hi')}
            className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              language === 'hi' ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E8ECF2]'
            }`}
          >
            हिन्दी
          </button>
        </div>
      </div>

      {/* Quick starter prompts */}
      <div className="flex flex-wrap gap-2">
        {prompts.map((p) => (
          <button
            key={p}
            type="button"
            disabled={loading}
            onClick={() => {
              setQuestion(p);
              void handleSubmit(undefined, p);
            }}
            className="rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-1.5 text-left text-xs text-[#CBD5E1] transition-colors hover:border-[#E5A93C]/60 hover:text-[#F8FAFC] disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Question Input Form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            language === 'hi'
              ? 'जैसे: मैं नया घर कब खरीद सकता हूँ? या मेरी आर्थिक समस्या कब सुधरेगी?'
              : 'e.g. When can I buy a house? How should I handle my current career or money problem?'
          }
          className="flex-1 rounded-md border border-[#1E293B] bg-[#070A10] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#E5A93C]"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#070A10] whitespace-nowrap transition-colors hover:bg-[#F0B952] disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {language === 'hi' ? (loading ? 'विश्लेषण जारी…' : 'उत्तर प्राप्त करें') : loading ? 'Analyzing…' : 'Get Answer'}
        </button>
      </form>

      {error && (
        <div className="rounded-md border border-rose-500/35 bg-rose-950/25 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Results list */}
      {answers.length > 0 && (
        <div className="space-y-5 divide-y divide-[#1E293B] pt-2">
          {answers.map((ans, idx) => {
            const delta = ans.confidenceScore - ans.baseRateScore;
            const saved = Boolean(savedIds[ans.id]);
            return (
              <article key={ans.id} className={idx > 0 ? 'pt-5' : ''}>
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left: Answer & Factors */}
                  <div className="space-y-3 lg:col-span-8">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                      <span>{ans.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {ans.language === 'hi' ? 'हिन्दी' : 'English'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#E5A93C]">{ans.timeframeWindow}</span>
                    </div>

                    <h3 className="text-base font-semibold text-[#F8FAFC]">{ans.question}</h3>
                    <p className="max-w-[68ch] text-sm leading-relaxed text-[#E2E8F0]">{ans.answer}</p>

                    <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-semibold text-[#94A3B8]">
                          {ans.language === 'hi' ? 'मुख्य कुंडली व गोचर संकेत' : 'Chart & Dasha Factors'}
                        </p>
                        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                          {ans.chartFactors.map((f, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="font-mono text-[#E5A93C]">{i + 1}.</span>
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#94A3B8]">
                          {ans.language === 'hi' ? 'व्यावहारिक कदम' : 'Practical Next Steps'}
                        </p>
                        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                          {ans.practicalSteps.map((s, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="font-mono text-[#38BDF8]">{i + 1}.</span>
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <p className="pt-1 text-xs leading-relaxed text-[#94A3B8]">
                      <span className="font-medium text-[#CBD5E1]">
                        {ans.language === 'hi' ? 'अनिश्चितता टिप्पणी: ' : 'Uncertainty note: '}
                      </span>
                      {ans.uncertaintyNote}
                    </p>
                  </div>

                  {/* Right: Confidence Score Card */}
                  <div className="flex flex-col justify-between border border-[#1E293B] bg-[#070A10] p-4 lg:col-span-4">
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-[#94A3B8]">
                          {ans.language === 'hi' ? 'कैलिब्रेटेड कॉन्फ़िडेंस स्कोर' : 'Calibrated Confidence Score'}
                        </p>
                        <div className="mt-1.5 flex items-baseline justify-between gap-2">
                          <span className="font-mono text-3xl font-semibold tabular-nums text-[#E5A93C]">
                            {ans.confidenceScore}%
                          </span>
                          <span className="text-xs font-medium text-[#CBD5E1]">
                            {ans.confidenceBand}
                          </span>
                        </div>
                        {/* Linear calibrated bar */}
                        <div className="mt-2.5 h-2 w-full overflow-hidden rounded bg-[#1E293B]">
                          <div
                            className="h-full bg-[#E5A93C] transition-all"
                            style={{ width: `${Math.min(100, Math.max(0, ans.confidenceScore))}%` }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#94A3B8]">
                          <span>Base rate: {ans.baseRateScore}%</span>
                          <span className={delta >= 0 ? 'text-[#38BDF8]' : 'text-[#94A3B8]'}>
                            Delta: {delta >= 0 ? '+' : ''}
                            {delta}%
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-[#1E293B] pt-3 text-xs leading-relaxed text-[#94A3B8]">
                        <p className="font-medium text-[#CBD5E1]">
                          {ans.language === 'hi' ? 'परीक्षण मानदंड' : 'Falsification check'}
                        </p>
                        <p className="mt-1">{ans.falsificationCheck}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={saved}
                      onClick={() => handleSave(ans)}
                      className={`mt-4 inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                        saved
                          ? 'border-[#38BDF8]/40 text-[#38BDF8]'
                          : 'border-[#334155] text-[#E8ECF2] hover:border-[#E5A93C] hover:text-[#E5A93C]'
                      }`}
                    >
                      {saved ? <Check className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
                      {saved
                        ? ans.language === 'hi'
                          ? 'ट्रायल लॉग में सहेजा गया'
                          : 'Logged in Validation'
                        : ans.language === 'hi'
                        ? 'वैलिडेशन लॉग में जोड़ें'
                        : 'Log to Validation'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
