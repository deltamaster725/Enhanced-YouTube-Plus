import type { Bookmark } from './types';

const prefix = 'yte:bookmark:v1:';

export function isBookmark(value: unknown): value is Bookmark {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 80
    && typeof item.videoId === 'string' && /^[\w-]{11}$/.test(item.videoId)
    && typeof item.title === 'string' && item.title.trim().length > 0 && item.title.length <= 120
    && typeof item.time === 'number' && Number.isFinite(item.time) && item.time >= 0
    && typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
    && (item.updatedAt === undefined || (typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)))
    && (item.description === undefined || (typeof item.description === 'string' && item.description.length <= 2000))
    && (item.end === undefined || (typeof item.end === 'number' && Number.isFinite(item.end) && item.end > item.time));
}

export async function loadBookmarks(videoId: string): Promise<Bookmark[]> {
  const values = await chrome.storage.local.get(null);
  return Object.entries(values)
    .filter(([key, value]) => key.startsWith(prefix) && isBookmark(value) && value.videoId === videoId)
    .map(([, value]) => value as Bookmark)
    .sort((a, b) => a.time - b.time || a.createdAt - b.createdAt);
}

export async function saveBookmark(bookmark: Bookmark): Promise<void> {
  if (!isBookmark(bookmark)) throw new Error('Некорректная закладка или границы диапазона.');
  await chrome.storage.local.set({ [prefix + bookmark.id]: bookmark });
}

export function bookmarkLink(bookmark: Bookmark): string {
  return `https://www.youtube.com/watch?v=${bookmark.videoId}&t=${Math.floor(bookmark.time)}s`;
}

export async function deleteBookmark(id: string): Promise<void> {
  await chrome.storage.local.remove(prefix + id);
}

export function onBookmarkChange(callback: () => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && Object.keys(changes).some(key => key.startsWith(prefix))) callback();
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
