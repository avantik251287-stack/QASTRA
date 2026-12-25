import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  Copy,
  FlaskConical,
  Loader2,
  MessageSquarePlus,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import { streamVedicAssistant } from '../lib/assistantClient';
import {
  type AssistantMessage,
  type AssistantThread,
  type SavedInsight,
  createEmptyThread,
  deleteSavedInsight,
  deriveThreadTitle,
  loadSavedInsights,
  toggleSavedInsight,
} from '../lib/chatStore';
import type { ComputedChart, ReportLanguage, ValidationTrial } from '../lib/types';
import {
  ASSISTANT_LENSES,
  type AssistantLensId,
  buildAssistantStarters,
  buildFollowUpPrompts,
  matchClassicalReferences,
} from '../lib/vedicCanon';

interface AssistantStudioProps {
  profileId: string;
  chart: ComputedChart;
  language: ReportLanguage;
  onLanguageChange: (lang: ReportLanguage) => void;
  threads: AssistantThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onUpdateThreads: (next: AssistantThread[]) => void;
  onLogHypothesis: (item: Omit<ValidationTrial, 'id' | 'createdAt' | 'outcome'>) => void;
  buildChartSummary: () => Record<string, unknown>;
  buildQuboSummary: () => Record<string, unknown>;
}

export function AssistantStudio({
  profileId,
  chart,
  language,
  onLanguageChange,
  threads,
  activeThreadId,
  onSelectThread,
  onUpdateThreads,
  onLogHypothesis,
  buildChartSummary,
  buildQuboSummary,
}: AssistantStudioProps) {
  const [sidebarTab, setSidebarTab] = useState<'chats' | 'saved'>('chats');
  const [savedInsights, setSavedInsights] = useState<SavedInsight[]>(() => loadSavedInsights(profileId));
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loggedId, setLoggedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0],
    [threads, activeThreadId]
  );

  const activeLens = activeThread?.lens ?? 'balanced';
  const activeLensMeta =
    ASSISTANT_LENSES.find((item) => item.id === activeLens) ?? ASSISTANT_LENSES[0];

  const lastQuery = useMemo(() => {
    if (input.trim()) return input.trim();
    const lastUser = [...(activeThread?.messages ?? [])].reverse().find((m) => m.role === 'user');
    return lastUser?.content ?? '';
  }, [input, activeThread]);

  const matchedRefs = useMemo(
    () => matchClassicalReferences(chart, lastQuery),
    [chart, lastQuery]
  );

  const starters = useMemo(() => buildAssistantStarters(chart, language), [chart, language]);

  const presentYogas = useMemo(() => chart.yogas.filter((y) => y.present), [chart.yogas]);
  const vargottama = useMemo(
    () => chart.d9.placements.filter((p) => p.isVargottama).map((p) => p.id),
    [chart.d9.placements]
  );

  useEffect(() => {
    setSavedInsights(loadSavedInsights(profileId));
    setError(null);
  }, [profileId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeThread?.messages.length, streaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const savedIdSet = useMemo(
    () => new Set(savedInsights.map((item) => item.id)),
    [savedInsights]
  );

  const updateActiveThread = (updater: (t: AssistantThread) => AssistantThread) => {
    const next = threads.map((t) => (t.id === activeThread.id ? updater(t) : t));
    onUpdateThreads(next);
  };

  const handleNewThread = () => {
    abortRef.current?.abort();
    setStreaming(false);
    setError(null);
    const created = createEmptyThread(activeLens, language);
    onUpdateThreads([created, ...threads]);
    onSelectThread(created.id);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleDeleteThread = (id: string) => {
    if (id === activeThread.id && streaming) {
      abortRef.current?.abort();
      setStreaming(false);
    }
    const remaining = threads.filter((t) => t.id !== id);
    if (remaining.length === 0) {
      const fresh = createEmptyThread(activeLens, language);
      onUpdateThreads([fresh]);
      onSelectThread(fresh.id);
      return;
    }
    onUpdateThreads(remaining);
    if (id === activeThread.id) {
      onSelectThread(remaining[0].id);
    }
  };

  const handleLensChange = (lens: AssistantLensId) => {
    updateActiveThread((t) => ({ ...t, lens, updatedAt: new Date().toISOString() }));
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || streaming || !activeThread) return;

    const queryRefs = matchClassicalReferences(chart, trimmed);
    const nowIso = new Date().toISOString();
    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: nowIso,
    };
    const botId = `a-${Date.now() + 1}`;
    const placeholderBot: AssistantMessage = {
      id: botId,
      role: 'assistant',
      content: '',
      createdAt: nowIso,
      lens: activeLens,
      citations: queryRefs.slice(0, 4).map((r) => ({
        source: r.source,
        chapter: r.chapter,
        topic: r.topic,
      })),
    };

    const isFirstUserMsg = activeThread.messages.every((m) => m.role !== 'user');
    const updatedMessages = [...activeThread.messages, userMsg, placeholderBot];
    const nextTitle = isFirstUserMsg ? deriveThreadTitle(trimmed, language) : activeThread.title;

    onUpdateThreads(
      threads.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: nextTitle,
              language,
              updatedAt: nowIso,
              messages: updatedMessages,
            }
          : t
      )
    );

    setInput('');
    setStreaming(true);
    setError(null);

    const controller = new AbortController();
    abortRef.current = controller;
    let accumulated = '';

    try {
      const apiMessages = [...activeThread.messages, userMsg]
        .slice(-14)
        .map((m) => ({ role: m.role, content: m.content }));

      const { answeredAt } = await streamVedicAssistant({
        messages: apiMessages,
        language,
        lens: activeLens,
        classicalReferences: queryRefs,
        chartSummary: buildChartSummary(),
        quboSummary: buildQuboSummary(),
        signal: controller.signal,
        onDelta: (deltaText) => {
          accumulated += deltaText;
          onUpdateThreads(
            threads.map((t) =>
              t.id === activeThread.id
                ? {
                    ...t,
                    title: nextTitle,
                    language,
                    updatedAt: new Date().toISOString(),
                    messages: updatedMessages.map((m) =>
                      m.id === botId ? { ...m, content: accumulated } : m
                    ),
                  }
                : t
            )
          );
        },
      });

      const followUps = buildFollowUpPrompts(chart, trimmed, language);
      onUpdateThreads(
        threads.map((t) =>
          t.id === activeThread.id
            ? {
                ...t,
                title: nextTitle,
                language,
                updatedAt: answeredAt,
                messages: updatedMessages.map((m) =>
                  m.id === botId
                    ? {
                        ...m,
                        content: accumulated.trim() || 'No response text was returned.',
                        createdAt: answeredAt,
                        followUps,
                      }
                    : m
                ),
              }
            : t
        )
      );
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        if (!accumulated.trim()) {
          onUpdateThreads(
            threads.map((t) =>
              t.id === activeThread.id
                ? { ...t, messages: [...activeThread.messages, userMsg] }
                : t
            )
          );
        }
      } else {
        setError(err instanceof Error ? err.message : 'Unable to reach classical assistant service.');
        onUpdateThreads(
          threads.map((t) =>
            t.id === activeThread.id
              ? { ...t, messages: [...activeThread.messages, userMsg] }
              : t
          )
        );
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const handleToggleSave = (msg: AssistantMessage) => {
    const next = toggleSavedInsight(profileId, activeThread.title, msg);
    setSavedInsights(next);
  };

  const handleLogTrialFromMessage = (msg: AssistantMessage) => {
    const snippet = msg.content.replace(/\s+/g, ' ').trim().slice(0, 140);
    onLogHypothesis({
      domain: 'Decision',
      claim: `Track classical guidance: ${snippet}${msg.content.length > 140 ? '…' : ''}`,
      timeframeDays: 30,
      predictedProb: 0.55,
      baseRate: 0.5,
      source: 'hypothesis',
    });
    setLoggedId(msg.id);
    window.setTimeout(() => setLoggedId((prev) => (prev === msg.id ? null : prev)), 1800);
  };

  const lastAssistantIdx = useMemo(() => {
    const msgs = activeThread?.messages ?? [];
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'assistant') return i;
    }
    return -1;
  }, [activeThread?.messages]);

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E293B] pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#E5A93C]">
            Classical Jyotish · Live Streaming · Birth-Chart Grounded
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#F8FAFC]">
            AI Astrological Assistant
          </h1>
          <p className="max-w-[68ch] text-sm text-[#94A3B8]">
            Interactive multi-turn readings referencing Brihat Parashara Hora Shastra, Phaladeepika, Saravali,
            Brihat Jataka, and Uttara Kalamrita alongside {chart.profile.name}&rsquo;s exact D1/D9/D10 chart,
            Vimshottari Dasha, live transits, and QUBO ground state.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border border-[#1E293B] bg-[#0B0F17] p-0.5">
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                language === 'en' ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E8ECF2]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('hi')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                language === 'hi' ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#E8ECF2]'
              }`}
            >
              हिन्दी
            </button>
          </div>
          <button
            type="button"
            onClick={handleNewThread}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#E5A93C] px-3.5 py-2 text-xs font-semibold text-[#070A10] transition-colors hover:bg-[#F0B952]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New Reading
          </button>
        </div>
      </div>

      {/* Main 3-Column Studio */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Rail: Saved Threads & Bookmarked Insights */}
        <aside className="flex flex-col border border-[#1E293B] bg-[#0B0F17] lg:col-span-3 lg:max-h-[760px]">
          <div className="flex border-b border-[#1E293B]">
            <button
              type="button"
              onClick={() => setSidebarTab('chats')}
              className={`flex-1 py-3 text-xs font-medium transition-colors ${
                sidebarTab === 'chats'
                  ? 'border-b-2 border-[#E5A93C] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#E8ECF2]'
              }`}
            >
              Threads ({threads.length})
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('saved')}
              className={`flex-1 py-3 text-xs font-medium transition-colors ${
                sidebarTab === 'saved'
                  ? 'border-b-2 border-[#E5A93C] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#E8ECF2]'
              }`}
            >
              Saved ({savedInsights.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#1E293B]">
            {sidebarTab === 'chats' ? (
              threads.map((thr) => {
                const isActive = thr.id === activeThread?.id;
                const lensInfo = ASSISTANT_LENSES.find((l) => l.id === thr.lens);
                return (
                  <div
                    key={thr.id}
                    className={`group flex items-start justify-between gap-2 px-4 py-3 transition-colors ${
                      isActive ? 'bg-[#131A26]' : 'hover:bg-[#0F1520]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectThread(thr.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p
                        className={`truncate text-xs font-medium ${
                          isActive ? 'text-[#E5A93C]' : 'text-[#E8ECF2]'
                        }`}
                      >
                        {thr.title}
                      </p>
                      <p className="mt-1 truncate text-[11px] text-[#64748B]">
                        {lensInfo ? (language === 'hi' ? lensInfo.labelHi : lensInfo.labelEn) : 'Balanced'} ·{' '}
                        {thr.messages.length} msgs
                      </p>
                    </button>
                    {threads.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteThread(thr.id)}
                        aria-label="Delete thread"
                        className="mt-0.5 shrink-0 p-1 text-[#475569] opacity-60 transition-opacity hover:text-rose-300 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            ) : savedInsights.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs leading-relaxed text-[#64748B]">
                Bookmark any assistant reply to keep your favorite classical insights saved for{' '}
                {chart.profile.name}.
              </div>
            ) : (
              savedInsights.map((item) => (
                <div key={item.id} className="space-y-1.5 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-[11px] font-medium text-[#E5A93C]">
                      {item.threadTitle}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSavedInsights(deleteSavedInsight(profileId, item.id))}
                      aria-label="Remove saved insight"
                      className="text-[#475569] hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  <p className="line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-[#CBD5E1]">
                    {item.content}
                  </p>
                  <p className="font-mono text-[10px] text-[#64748B]">
                    {item.savedAt.slice(0, 10)}
                  </p>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Center Chat Workspace */}
        <section className="flex min-h-[640px] flex-col border border-[#1E293B] bg-[#0B0F17] lg:col-span-6 lg:max-h-[760px]">
          {/* Classical Lens Bar */}
          <div className="border-b border-[#1E293B] bg-[#070A10] px-4 py-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {ASSISTANT_LENSES.map((lens) => {
                const selected = activeLens === lens.id;
                return (
                  <button
                    key={lens.id}
                    type="button"
                    onClick={() => handleLensChange(lens.id)}
                    className={`rounded border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      selected
                        ? 'border-[#E5A93C]/70 bg-[#E5A93C]/10 text-[#E5A93C]'
                        : 'border-[#1E293B] bg-[#0B0F17] text-[#94A3B8] hover:border-[#334155] hover:text-[#E8ECF2]'
                    }`}
                  >
                    {language === 'hi' ? lens.labelHi : lens.labelEn}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-[#64748B]">
              {language === 'hi' ? activeLensMeta.descHi : activeLensMeta.descEn}
            </p>
          </div>

          {/* Messages Viewport */}
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {!activeThread || activeThread.messages.length === 0 ? (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-[#F8FAFC]">
                    {language === 'hi'
                      ? `${chart.profile.name} की कुंडली पर प्रश्न पूछें`
                      : `Ask anything about ${chart.profile.name}’s Vedic chart`}
                  </p>
                  <p className="text-xs leading-relaxed text-[#94A3B8]">
                    {chart.ascendantVedicSign.split(' ')[0]} Lagna · Moon in {chart.moonNakshatra} ·{' '}
                    {chart.currentMahadasha?.lord ?? '—'}/{chart.currentAntardasha?.lord ?? '—'} Dasha
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {starters.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="border border-[#1E293B] bg-[#070A10] p-3 text-left text-xs leading-relaxed text-[#CBD5E1] transition-colors hover:border-[#E5A93C]/60 hover:text-[#F8FAFC]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeThread.messages.map((m, idx) => {
                const isLastAssistant = idx === lastAssistantIdx && !streaming;
                const isBookmarked = savedIdSet.has(m.id);

                if (m.role === 'user') {
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-md bg-[#E5A93C] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#070A10] whitespace-pre-wrap">
                        {m.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={m.id} className="space-y-2.5">
                    <div className="border border-[#1E293B] bg-[#070A10] p-4">
                      {m.citations && m.citations.length > 0 && (
                        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#1E293B] pb-2 text-[10px] text-[#94A3B8]">
                          <span className="inline-flex items-center gap-1 font-medium text-[#38BDF8]">
                            <BookOpen className="h-3 w-3" />
                            Classical Context:
                          </span>
                          {m.citations.map((c, cIdx) => (
                            <span key={`${c.source}-${cIdx}`} className="font-mono">
                              {c.source.replace('Brihat Parashara Hora Shastra', 'BPHS')} ({c.topic})
                            </span>
                          ))}
                        </div>
                      )}

                      {m.content ? (
                        <div className="whitespace-pre-wrap text-[13px] leading-relaxed text-[#E2E8F0]">
                          {m.content}
                          {streaming && idx === activeThread.messages.length - 1 && (
                            <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#E5A93C] align-middle" />
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E5A93C]" />
                          <span>
                            {language === 'hi'
                              ? 'शास्त्रीय संदर्भ और कुंडली विश्लेषण जारी…'
                              : 'Consulting classical texts & chart placements…'}
                          </span>
                        </div>
                      )}

                      {m.content && (!streaming || idx !== activeThread.messages.length - 1) && (
                        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#1E293B] pt-2.5 text-[11px] text-[#94A3B8]">
                          <button
                            type="button"
                            onClick={() => handleToggleSave(m)}
                            className={`inline-flex items-center gap-1 transition-colors ${
                              isBookmarked ? 'text-[#E5A93C]' : 'hover:text-[#F8FAFC]'
                            }`}
                          >
                            <Bookmark className={`h-3 w-3 ${isBookmarked ? 'fill-[#E5A93C]' : ''}`} />
                            {isBookmarked ? 'Saved' : 'Save Insight'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopy(m.id, m.content)}
                            className="inline-flex items-center gap-1 hover:text-[#F8FAFC]"
                          >
                            {copiedId === m.id ? (
                              <Check className="h-3 w-3 text-[#38BDF8]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedId === m.id ? 'Copied' : 'Copy'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLogTrialFromMessage(m)}
                            className="inline-flex items-center gap-1 hover:text-[#38BDF8]"
                          >
                            <FlaskConical className="h-3 w-3" />
                            {loggedId === m.id ? 'Logged to Validation' : 'Log Trial'}
                          </button>
                        </div>
                      )}
                    </div>

                    {isLastAssistant && m.followUps && m.followUps.length > 0 && (
                      <div className="space-y-1.5 pl-1">
                        <p className="text-[10px] font-medium text-[#64748B]">
                          {language === 'hi' ? 'अगले प्रश्न' : 'Explore next'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {m.followUps.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              onClick={() => void sendMessage(prompt)}
                              className="rounded border border-[#1E293B] bg-[#070A10] px-2.5 py-1.5 text-left text-[11px] text-[#CBD5E1] transition-colors hover:border-[#38BDF8]/60 hover:text-[#F8FAFC]"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {error && (
              <div className="rounded border border-rose-900/60 bg-rose-950/50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200">
                {error}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="border-t border-[#1E293B] bg-[#070A10] p-4"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder={
                  language === 'hi'
                    ? 'करियर, विवाह, दशा, योग, गोचर या सात्विक उपाय पूछें…'
                    : 'Ask about career, marriage, Dasha timing, Yogas, D9/D10 strength, or classical Upayas…'
                }
                className="max-h-32 flex-1 resize-none rounded-md border border-[#1E293B] bg-[#0B0F17] px-3.5 py-2.5 text-xs leading-relaxed text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#E5A93C]"
              />
              {streaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Stop generating"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-[#334155] bg-[#131A26] px-3 text-xs font-medium text-[#F8FAFC] hover:border-[#475569]"
                >
                  <Square className="h-3.5 w-3.5 fill-current text-[#E5A93C]" />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md bg-[#E5A93C] px-4 text-xs font-semibold text-[#070A10] transition-colors hover:bg-[#F0B952] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  Ask
                </button>
              )}
            </div>
            <p className="mt-2 text-[10px] text-[#64748B]">
              Threads are saved locally per profile. Classical Vedic texts and QUBO outputs are symbolic, exploratory guidance — not medical, legal, or financial advice.
            </p>
          </form>
        </section>

        {/* Right Rail: Clickable Chart Anchors & Matched Classical Principles */}
        <aside className="flex flex-col space-y-5 lg:col-span-3 lg:max-h-[760px] lg:overflow-y-auto">
          <div className="border border-[#1E293B] bg-[#0B0F17] p-4">
            <h2 className="text-xs font-semibold text-[#F8FAFC]">Active Chart Anchors</h2>
            <p className="mt-0.5 text-[11px] text-[#64748B]">Click any factor to ask about it.</p>
            <div className="mt-3 divide-y divide-[#1E293B] text-xs">
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    language === 'hi'
                      ? `${chart.ascendantVedicSign} लग्न के स्वामी और लग्न बल का शास्त्रीय विश्लेषण करें`
                      : `Analyze my ${chart.ascendantVedicSign} Lagna and Lagna lord strength per BPHS`
                  )
                }
                className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:text-[#E5A93C]"
              >
                <span className="text-[#94A3B8]">Lagna</span>
                <span className="font-mono text-[#E8ECF2]">{chart.ascendantVedicSign.split(' ')[0]}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    language === 'hi'
                      ? `${chart.moonRashi} चंद्र राशि और ${chart.moonNakshatra} नक्षत्र के मुख्य गुण बताएँ`
                      : `Interpret my ${chart.moonRashi} Moon in ${chart.moonNakshatra} Nakshatra classically`
                  )
                }
                className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:text-[#E5A93C]"
              >
                <span className="text-[#94A3B8]">Moon Nakshatra</span>
                <span className="font-mono text-[#E8ECF2]">{chart.moonNakshatra}</span>
              </button>
              {chart.currentMahadasha && chart.currentAntardasha && (
                <button
                  type="button"
                  onClick={() =>
                    void sendMessage(
                      language === 'hi'
                        ? `${chart.currentMahadasha?.lord} महादशा और ${chart.currentAntardasha?.lord} अंतर्दशा का विस्तार से फल बताएँ`
                        : `Explain the combined effect of my ${chart.currentMahadasha?.lord} MD / ${chart.currentAntardasha?.lord} AD period`
                    )
                  }
                  className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:text-[#E5A93C]"
                >
                  <span className="text-[#94A3B8]">Active Dasha</span>
                  <span className="font-mono text-[#E5A93C]">
                    {chart.currentMahadasha.lord}/{chart.currentAntardasha.lord}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    language === 'hi'
                      ? 'वर्गोत्तम ग्रह और मेरी D9 नवांश कुंडली की मजबूती समझाएँ'
                      : 'Explain my Vargottama planets and overall D9 Navamsa coherence'
                  )
                }
                className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:text-[#E5A93C]"
              >
                <span className="text-[#94A3B8]">Vargottama</span>
                <span className="font-mono text-[#38BDF8]">
                  {vargottama.length > 0 ? vargottama.join(', ') : 'None'}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    language === 'hi'
                      ? 'वर्तमान शनि साढ़े साती व गुरु गोचर से क्या असर होगा?'
                      : `How do my current Sade Sati (${chart.transits.sadeSatiPhase}) and Jupiter H${chart.transits.jupiterFromMoonHouse} transit interact?`
                  )
                }
                className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:text-[#E5A93C]"
              >
                <span className="text-[#94A3B8]">Sade Sati</span>
                <span className="font-mono text-[#E8ECF2]">{chart.transits.sadeSatiPhase}</span>
              </button>
            </div>

            {presentYogas.length > 0 && (
              <div className="mt-3 border-t border-[#1E293B] pt-3">
                <p className="mb-2 text-[11px] font-medium text-[#94A3B8]">Present Yogas</p>
                <div className="flex flex-wrap gap-1.5">
                  {presentYogas.slice(0, 6).map((y) => (
                    <button
                      key={y.name}
                      type="button"
                      onClick={() =>
                        void sendMessage(
                          language === 'hi'
                            ? `मेरी कुंडली में ${y.name} योग का शास्त्रीय महत्व और सक्रिय होने का समय बताएँ`
                            : `How does ${y.name} Yoga operate classically in my chart and when does it peak?`
                        )
                      }
                      className="rounded border border-[#1E293B] bg-[#070A10] px-2 py-1 text-[10px] text-[#E5A93C] transition-colors hover:border-[#E5A93C]/70"
                    >
                      {y.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="border border-[#1E293B] bg-[#0B0F17] p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]">
              <BookOpen className="h-3.5 w-3.5 text-[#38BDF8]" />
              Matched Classical Principles
            </h2>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              Injected into the assistant prompt for your current question.
            </p>
            <div className="mt-3 divide-y divide-[#1E293B]">
              {matchedRefs.map((ref) => (
                <div key={ref.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[11px] font-medium text-[#38BDF8]">{ref.topic}</p>
                  </div>
                  <p className="font-mono text-[10px] text-[#94A3B8]">
                    {ref.source} · {ref.chapter}
                  </p>
                  <p className="text-[11px] leading-relaxed text-[#CBD5E1]">{ref.principle}</p>
                  <p className="font-mono text-[10px] text-[#E5A93C]">{ref.chartLink}</p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
