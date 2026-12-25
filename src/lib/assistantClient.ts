import type { ReportLanguage } from './types';
import type { AssistantLensId, ClassicalReference } from './vedicCanon';

export interface StreamAssistantParams {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  language: ReportLanguage;
  lens: AssistantLensId;
  classicalReferences: ClassicalReference[];
  chartSummary: Record<string, unknown>;
  quboSummary: Record<string, unknown>;
  signal?: AbortSignal;
  onDelta: (deltaText: string) => void;
}

export async function streamVedicAssistant(
  params: StreamAssistantParams
): Promise<{ answeredAt: string }> {
  const response = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      messages: params.messages,
      language: params.language,
      lens: params.lens,
      classicalReferences: params.classicalReferences.map((ref) => ({
        source: ref.source,
        chapter: ref.chapter,
        topic: ref.topic,
        principle: ref.principle,
        chartLink: ref.chartLink,
      })),
      chartSummary: params.chartSummary,
      quboSummary: params.quboSummary,
    }),
  });

  if (!response.ok) {
    let message = 'Assistant request failed.';
    try {
      const errData = (await response.json()) as { error?: string };
      if (errData?.error) message = errData.error;
    } catch {
      // Ignore parse failure
    }
    throw new Error(message);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response is unavailable in this browser.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let answeredAt = new Date().toISOString();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const line = chunk
        .split('\n')
        .find((l) => l.startsWith('data:'));
      if (!line) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;

      const event = JSON.parse(jsonStr) as
        | { type: 'delta'; text?: string }
        | { type: 'done'; answeredAt?: string }
        | { type: 'error'; message?: string };

      if (event.type === 'delta' && event.text) {
        params.onDelta(event.text);
      } else if (event.type === 'done' && event.answeredAt) {
        answeredAt = event.answeredAt;
      } else if (event.type === 'error') {
        throw new Error(event.message || 'Streaming interrupted.');
      }
    }
  }

  return { answeredAt };
}
