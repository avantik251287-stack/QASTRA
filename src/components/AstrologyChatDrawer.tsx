import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Maximize2, MessageSquare, RotateCcw, Send, Square, X } from 'lucide-react';
import { streamVedicAssistant } from '../lib/assistantClient';
import {
  type AssistantMessage,
  type AssistantThread,
  createEmptyThread,
  deriveThreadTitle,
} from '../lib/chatStore';
import type { ComputedChart, ReportLanguage } from '../lib/types';
import {
  ASSISTANT_LENSES,
  type AssistantLensId,
  buildAssistantStarters,
  buildFollowUpPrompts,
  matchClassicalReferences,
} from '../lib/vedicCanon';

interface AstrologyChatDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExpandToStudio: () => void;
  chart: ComputedChart;
  profileName: string;
  language: ReportLanguage;
  onLanguageChange: (lang: ReportLanguage) => void;
  threads: AssistantThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onUpdateThreads: (next: AssistantThread[]) => void;
  buildChartSummary: () => Record<string, unknown>;
  buildQuboSummary: () => Record<string, unknown>;
}

export function AstrologyChatDrawer({
  open,
  onOpenChange,
  onExpandToStudio,
  chart,
  profileName,
  language,
  onLanguageChange,
  threads,
  activeThreadId,
  onSelectThread,
  onUpdateThreads,
  buildChartSummary,
  buildQuboSummary,
}: AstrologyChatDrawerProps) {
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0],
    [threads, activeThreadId]
  );

  const activeLens: AssistantLensId = activeThread?.lens ?? 'balanced';
  const messages = activeThread?.messages ?? [];

  const starters = useMemo(
    () => buildAssistantStarters(chart, language).slice(0, 5),
    [chart, language]
  );

  useEffect(() => {
    setError(null);
  }, [activeThreadId, profileName]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [messages.length, streaming, open]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const handleLensChange = (lens: AssistantLensId) => {
    if (!activeThread) return;
    onUpdateThreads(
      threads.map((t) =>
        t.id === activeThread.id ? { ...t, lens, updatedAt: new Date().toISOString() } : t
      )
    );
  };

  const handleNewChat = () => {
    handleStop();
    setError(null);
    const created = createEmptyThread(activeLens, language);
    onUpdateThreads([created, ...threads]);
    onSelectThread(created.id);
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
      citations: queryRefs.slice(0, 3).map((r) => ({
        source: r.source,
        chapter: r.chapter,
        topic: r.topic,
      })),
    };

    const isFirstUser = activeThread.messages.every((m) => m.role !== 'user');
    const nextTitle = isFirstUser ? deriveThreadTitle(trimmed, language) : activeThread.title;
    const baseMessages = [...activeThread.messages, userMsg, placeholderBot];
    const snapshotThreads = threads;

    onUpdateThreads(
      snapshotThreads.map((t) =>
        t.id === activeThread.id
          ? { ...t, title: nextTitle, language, updatedAt: nowIso, messages: baseMessages }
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
      const { answeredAt } = await streamVedicAssistant({
        messages: [...activeThread.messages, userMsg]
          .slice(-14)
          .map((m) => ({ role: m.role, content: m.content })),
        language,
        lens: activeLens,
        classicalReferences: queryRefs,
        chartSummary: buildChartSummary(),
        quboSummary: buildQuboSummary(),
        signal: controller.signal,
        onDelta: (deltaText) => {
          accumulated += deltaText;
          onUpdateThreads(
            snapshotThreads.map((t) =>
              t.id === activeThread.id
                ? {
                    ...t,
                    title: nextTitle,
                    language,
                    updatedAt: new Date().toISOString(),
                    messages: baseMessages.map((m) =>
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
        snapshotThreads.map((t) =>
          t.id === activeThread.id
            ? {
                ...t,
                title: nextTitle,
                language,
                updatedAt: answeredAt,
                messages: baseMessages.map((m) =>
                  m.id === botId
                    ? {
                        ...m,
                        content: accumulated.trim() || 'No response was returned.',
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
      if ((err as { name?: string })?.name !== 'AbortError') {
        setError(err instanceof Error ? err.message : 'Unable to reach assistant service.');
      }
      if (!accumulated.trim()) {
        onUpdateThreads(
          snapshotThreads.map((t) =>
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const lastMsg = messages[messages.length - 1];

  return (
    <div className="no-print fixed right-5 bottom-5 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className="inline-flex items-center gap-2 rounded-md border border-[#E5A93C]/60 bg-[#0B0F17] px-4 py-2.5 text-xs font-semibold text-[#F8FAFC] shadow-2xl transition-colors hover:border-[#E5A93C] hover:bg-[#131A26]"
        >
          <MessageSquare className="h-4 w-4 text-[#E5A93C]" />
          <span>{language === 'hi' ? 'वैदिक सहायक' : 'AI Assistant'}</span>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label="Classical Vedic AI Assistant"
          className="flex h-[600px] max-h-[calc(100vh-2.5rem)] w-[calc(100vw-2.5rem)] max-w-[440px] flex-col overflow-hidden rounded-md border border-[#334155] bg-[#0B0F17] shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#1E293B] bg-[#070A10] px-4 py-3">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-[#F8FAFC]">
                AI Astrological Assistant
              </h3>
              <p className="truncate font-mono text-[10px] text-[#94A3B8]">
                {profileName} · BPHS · Phaladeepika · D1/D9/D10
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <div className="flex items-center rounded border border-[#1E293B] bg-[#0B0F17] p-0.5">
                <button
                  type="button"
                  onClick={() => onLanguageChange('en')}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                    language === 'en' ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => onLanguageChange('hi')}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                    language === 'hi' ? 'bg-[#1E293B] text-[#F8FAFC]' : 'text-[#94A3B8]'
                  }`}
                >
                  हि
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onExpandToStudio();
                }}
                title="Open full Assistant Studio"
                aria-label="Open full Assistant Studio"
                className="flex h-7 w-7 items-center justify-center rounded border border-[#1E293B] text-[#94A3B8] hover:border-[#334155] hover:text-[#E5A93C]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  title="New reading"
                  aria-label="New reading"
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#1E293B] text-[#94A3B8] hover:text-[#F8FAFC]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close chat"
                className="flex h-7 w-7 items-center justify-center rounded border border-[#1E293B] text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Compact Lens Selector */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-[#1E293B] bg-[#070A10]/80 px-3 py-2">
            {ASSISTANT_LENSES.map((lens) => (
              <button
                key={lens.id}
                type="button"
                onClick={() => handleLensChange(lens.id)}
                className={`rounded border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap transition-colors ${
                  activeLens === lens.id
                    ? 'border-[#E5A93C]/70 bg-[#E5A93C]/10 text-[#E5A93C]'
                    : 'border-[#1E293B] text-[#94A3B8] hover:text-[#E8ECF2]'
                }`}
              >
                {language === 'hi' ? lens.labelHi : lens.labelEn}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[#94A3B8]">
                  {language === 'hi'
                    ? `${profileName} की कुंडली पर शास्त्रीय ग्रंथों (BPHS, फलदीपिका, सारावली) के अनुसार कोई भी प्रश्न पूछें।`
                    : `Ask anything about ${profileName}’s chart — answered through classical Vedic texts (BPHS, Phaladeepika, Saravali) and live ephemeris data.`}
                </p>
                <div className="space-y-1.5">
                  {starters.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="block w-full rounded border border-[#1E293B] bg-[#070A10] px-3 py-2 text-left text-xs text-[#CBD5E1] transition-colors hover:border-[#E5A93C]/60 hover:text-[#F8FAFC]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-md px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#E5A93C] font-medium text-[#070A10]'
                        : 'border border-[#1E293B] bg-[#070A10] text-[#E2E8F0]'
                    }`}
                  >
                    {m.role === 'assistant' && !m.content ? (
                      <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E5A93C]" />
                        {language === 'hi' ? 'विश्लेषण जारी है…' : 'Consulting classical texts…'}
                      </span>
                    ) : (
                      <>
                        {m.content}
                        {streaming && m.role === 'assistant' && idx === messages.length - 1 && (
                          <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-[#E5A93C] align-middle" />
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))
            )}

            {!streaming && lastMsg?.role === 'assistant' && lastMsg.followUps && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {lastMsg.followUps.slice(0, 2).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="rounded border border-[#1E293B] bg-[#070A10] px-2 py-1 text-left text-[10px] text-[#CBD5E1] hover:border-[#38BDF8]/60 hover:text-[#F8FAFC]"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {error && (
              <div className="rounded border border-rose-900/60 bg-rose-950/50 px-3 py-2 text-xs leading-relaxed text-rose-200">
                {error}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Composer */}
          <form onSubmit={handleSubmit} className="border-t border-[#1E293B] bg-[#070A10] p-3">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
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
                    ? 'अपनी कुंडली से जुड़ा कोई भी प्रश्न पूछें…'
                    : 'Ask any question about your chart…'
                }
                className="max-h-24 flex-1 resize-none rounded border border-[#1E293B] bg-[#0B0F17] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] outline-none focus:border-[#E5A93C]"
              />
              {streaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Stop generating"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#334155] bg-[#131A26] text-[#E5A93C]"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#E5A93C] text-[#070A10] transition-colors hover:bg-[#F0B952] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[10px] text-[#64748B]">
              Synced with Assistant Studio · Exploratory symbolic guidance, not financial, legal, or medical advice.
            </p>
          </form>
        </div>
      )}
    </div>
  );
}
