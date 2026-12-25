import type { ReportLanguage } from './types';
import type { AssistantLensId } from './vedicCanon';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  lens?: AssistantLensId;
  citations?: Array<{ source: string; chapter: string; topic: string }>;
  followUps?: string[];
  bookmarked?: boolean;
}

export interface AssistantThread {
  id: string;
  title: string;
  lens: AssistantLensId;
  language: ReportLanguage;
  createdAt: string;
  updatedAt: string;
  messages: AssistantMessage[];
}

export interface SavedInsight {
  id: string;
  profileId: string;
  threadTitle: string;
  content: string;
  sourceLens: AssistantLensId;
  savedAt: string;
}

const THREADS_STORAGE_KEY = 'sidereal_assistant_threads_v2';
const LEGACY_CHAT_STORAGE_KEY = 'sidereal_chat_history_v1';
const INSIGHTS_STORAGE_KEY = 'sidereal_saved_insights_v1';

type ThreadMap = Record<string, AssistantThread[]>;

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

export function createEmptyThread(
  lens: AssistantLensId = 'balanced',
  language: ReportLanguage = 'en',
  title?: string
): AssistantThread {
  const now = new Date().toISOString();
  return {
    id: generateId('thr'),
    title: title || (language === 'hi' ? 'नया शास्त्रीय संवाद' : 'New Vedic Reading'),
    lens,
    language,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function deriveThreadTitle(firstMessage: string, language: ReportLanguage): string {
  const cleaned = firstMessage.replace(/\s+/g, ' ').trim();
  if (!cleaned) return language === 'hi' ? 'नया शास्त्रीय संवाद' : 'New Vedic Reading';
  return cleaned.length > 42 ? `${cleaned.slice(0, 42).trim()}…` : cleaned;
}

function readThreadMap(): ThreadMap {
  try {
    const raw = localStorage.getItem(THREADS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ThreadMap;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

function writeThreadMap(map: ThreadMap): void {
  try {
    localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadProfileThreads(profileId: string): AssistantThread[] {
  const map = readThreadMap();
  const existing = map[profileId];
  if (Array.isArray(existing) && existing.length > 0) {
    return existing.slice(0, 25);
  }

  // Migrate legacy single-thread history cleanly if present
  try {
    const legacyRaw = localStorage.getItem(LEGACY_CHAT_STORAGE_KEY);
    if (legacyRaw) {
      const legacyMap = JSON.parse(legacyRaw) as Record<string, Array<{ id: string; role: 'user' | 'assistant'; content: string; createdAt: string }>>;
      const legacyList = legacyMap?.[profileId];
      if (Array.isArray(legacyList) && legacyList.length > 0) {
        const firstUser = legacyList.find((m) => m.role === 'user')?.content ?? 'Saved Chat';
        const migrated: AssistantThread = {
          id: generateId('thr'),
          title: deriveThreadTitle(firstUser, 'en'),
          lens: 'balanced',
          language: 'en',
          createdAt: legacyList[0].createdAt || new Date().toISOString(),
          updatedAt: legacyList[legacyList.length - 1].createdAt || new Date().toISOString(),
          messages: legacyList.slice(-30).map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            createdAt: m.createdAt,
          })),
        };
        map[profileId] = [migrated];
        writeThreadMap(map);
        return [migrated];
      }
    }
  } catch {
    // Ignore legacy migration error
  }

  const starter = createEmptyThread();
  return [starter];
}

export function saveProfileThreads(profileId: string, threads: AssistantThread[]): void {
  const map = readThreadMap();
  map[profileId] = threads.slice(0, 25).map((t) => ({
    ...t,
    messages: t.messages.slice(-40),
  }));
  writeThreadMap(map);
}

export function loadSavedInsights(profileId: string): SavedInsight[] {
  try {
    const raw = localStorage.getItem(INSIGHTS_STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as SavedInsight[];
    return Array.isArray(list) ? list.filter((item) => item.profileId === profileId) : [];
  } catch {
    return [];
  }
}

export function toggleSavedInsight(
  profileId: string,
  threadTitle: string,
  message: AssistantMessage
): SavedInsight[] {
  try {
    const raw = localStorage.getItem(INSIGHTS_STORAGE_KEY);
    const all: SavedInsight[] = raw ? (JSON.parse(raw) as SavedInsight[]) : [];
    const exists = all.find((item) => item.id === message.id);
    const next = exists
      ? all.filter((item) => item.id !== message.id)
      : [
          {
            id: message.id,
            profileId,
            threadTitle,
            content: message.content,
            sourceLens: message.lens ?? 'balanced',
            savedAt: new Date().toISOString(),
          },
          ...all,
        ].slice(0, 60);
    localStorage.setItem(INSIGHTS_STORAGE_KEY, JSON.stringify(next));
    return next.filter((item) => item.profileId === profileId);
  } catch {
    return [];
  }
}

export function deleteSavedInsight(profileId: string, id: string): SavedInsight[] {
  try {
    const raw = localStorage.getItem(INSIGHTS_STORAGE_KEY);
    const all: SavedInsight[] = raw ? (JSON.parse(raw) as SavedInsight[]) : [];
    const next = all.filter((item) => item.id !== id);
    localStorage.setItem(INSIGHTS_STORAGE_KEY, JSON.stringify(next));
    return next.filter((item) => item.profileId === profileId);
  } catch {
    return [];
  }
}
