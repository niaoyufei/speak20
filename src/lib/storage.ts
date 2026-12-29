import { AgeTrack, AuthState, ChunkItem, LibraryChunk, WrapUpResult } from "./types";

// 严格遵守 GEMINI.md 规定的 3 个固定 localStorage 键名，额外增加学段偏好键
export const STORAGE_KEYS = {
  AUTH: "speak20_auth",
  LIBRARY: "speak20_library",
  LAST_WRAPUP: "speak20_last_wrapup",
  TRACK: "speak20_track",
  TRACK_CHOSEN: "speak20_track_chosen",
  PROGRESS: "speak20_progress",
  STREAK: "speak20_streak",
} as const;

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getAuthState(): AuthState | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.AUTH);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthState;
    if (typeof parsed.verified === "boolean" && typeof parsed.code === "string") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAuthState(state: AuthState): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function clearAuthState(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEYS.AUTH);
  } catch {
    // ignore
  }
}

export function getLibraryChunks(): LibraryChunk[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.LIBRARY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LibraryChunk[]) : [];
  } catch {
    return [];
  }
}

export function saveChunksToLibrary(chunks: ChunkItem[]): LibraryChunk[] {
  if (!isBrowser()) return [];
  const existing = getLibraryChunks();
  const existingPhrases = new Set(
    existing.map((item) => item.phrase.trim().toLowerCase())
  );

  const now = new Date().toISOString();
  const newItems: LibraryChunk[] = [];

  for (const chunk of chunks) {
    const normalized = chunk.phrase.trim().toLowerCase();
    if (!normalized || existingPhrases.has(normalized)) continue;
    existingPhrases.add(normalized);
    newItems.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      phrase: chunk.phrase,
      meaningZh: chunk.meaningZh,
      example: chunk.example,
      createdAt: now,
      masteredCount: 0,
    });
  }

  const merged = [...newItems, ...existing];
  try {
    window.localStorage.setItem(STORAGE_KEYS.LIBRARY, JSON.stringify(merged));
  } catch {
    // ignore quota errors
  }
  return merged;
}

export function incrementChunkMastered(id: string): LibraryChunk[] {
  if (!isBrowser()) return [];
  const existing = getLibraryChunks();
  const updated = existing.map((item) =>
    item.id === id
      ? { ...item, masteredCount: (item.masteredCount ?? 0) + 1 }
      : item
  );
  try {
    window.localStorage.setItem(STORAGE_KEYS.LIBRARY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function removeLibraryChunk(id: string): LibraryChunk[] {
  if (!isBrowser()) return [];
  const existing = getLibraryChunks().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEYS.LIBRARY, JSON.stringify(existing));
  } catch {
    // ignore
  }
  return existing;
}

export function getLastWrapUp(): WrapUpResult | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.LAST_WRAPUP);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WrapUpResult;
    if (
      Array.isArray(parsed.rewrites) &&
      Array.isArray(parsed.chunks) &&
      Array.isArray(parsed.tomorrowStarters)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLastWrapUp(result: WrapUpResult): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.LAST_WRAPUP, JSON.stringify(result));
  } catch {
    // ignore
  }
}

export function getSavedTrack(): AgeTrack {
  if (!isBrowser()) return "adult";
  try {
    const val = window.localStorage.getItem(STORAGE_KEYS.TRACK);
    if (
      val === "preschool" ||
      val === "primary" ||
      val === "junior" ||
      val === "adult"
    ) {
      return val;
    }
    return "adult";
  } catch {
    return "adult";
  }
}

export function saveTrack(track: AgeTrack): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.TRACK, track);
    window.localStorage.setItem(STORAGE_KEYS.TRACK_CHOSEN, "true");
  } catch {
    // ignore
  }
}

export function hasChosenTrack(): boolean {
  if (!isBrowser()) return false;
  try {
    return window.localStorage.getItem(STORAGE_KEYS.TRACK_CHOSEN) === "true";
  } catch {
    return false;
  }
}

export function getCompletedScenarioIds(track: AgeTrack): string[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.PROGRESS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<Record<AgeTrack, string[]>>;
    const list = parsed?.[track];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function markScenarioCompleted(track: AgeTrack, scenarioId: string): void {
  if (!isBrowser() || !scenarioId) return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.PROGRESS);
    const parsed = raw
      ? (JSON.parse(raw) as Partial<Record<AgeTrack, string[]>>)
      : {};
    const current = Array.isArray(parsed[track]) ? parsed[track]! : [];
    if (!current.includes(scenarioId)) {
      parsed[track] = [...current, scenarioId];
      window.localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(parsed));
    }
  } catch {
    // ignore
  }
}

export function recordDailyStreak(): number {
  if (!isBrowser()) return 1;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const raw = window.localStorage.getItem(STORAGE_KEYS.STREAK);
    let count = 1;
    if (raw) {
      const parsed = JSON.parse(raw) as { count?: number; lastDate?: string };
      if (parsed.lastDate === today) {
        count = Math.max(1, parsed.count || 1);
      } else if (parsed.lastDate === yesterday) {
        count = (parsed.count || 0) + 1;
      }
    }
    window.localStorage.setItem(
      STORAGE_KEYS.STREAK,
      JSON.stringify({ count, lastDate: today })
    );
    return count;
  } catch {
    return 1;
  }
}

export function getDailyStreak(): number {
  if (!isBrowser()) return 0;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.STREAK);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { count?: number };
    return parsed.count || 0;
  } catch {
    return 0;
  }
}
