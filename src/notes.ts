import type { VideoNote } from './types';
import { formatTime } from './time';

const prefix = 'yte:note:v1:';
export function isVideoNote(value: unknown): value is VideoNote {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 80
    && typeof item.videoId === 'string' && /^[\w-]{11}$/.test(item.videoId)
    && typeof item.time === 'number' && Number.isFinite(item.time) && item.time >= 0
    && typeof item.body === 'string' && item.body.trim().length > 0 && item.body.length <= 4000
    && typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
    && typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
    && (item.end === undefined || (typeof item.end === 'number' && Number.isFinite(item.end) && item.end > item.time));
}

export async function loadNotes(videoId: string): Promise<VideoNote[]> {
  const data = await chrome.storage.local.get(null);
  return Object.entries(data).filter(([key, value]) => key.startsWith(prefix) && isVideoNote(value) && value.videoId === videoId)
    .map(([, value]) => value as VideoNote).sort((a, b) => a.time - b.time || a.createdAt - b.createdAt);
}
export async function saveNote(note: VideoNote): Promise<void> {
  if (!isVideoNote(note)) throw new Error('Проверь текст заметки: от 1 до 4000 символов.');
  await chrome.storage.local.set({ [prefix + note.id]: note });
}
export async function removeNote(id: string): Promise<void> { await chrome.storage.local.remove(prefix + id); }
export function onNotesChange(callback: () => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && Object.keys(changes).some(key => key.startsWith(prefix))) callback();
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

export function notesMarkdown(videoId: string, notes: VideoNote[]): string {
  return ['# Заметки к видео', '', `https://www.youtube.com/watch?v=${videoId}`, '', ...notes.flatMap(note => [
    `## [${formatTime(note.time)}${note.end === undefined ? '' : '–' + formatTime(note.end)}](https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(note.time)}s)`, '',
    // Текст остаётся текстом и при открытии Markdown с поддержкой HTML.
    note.body.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'), '',
  ])].join('\n');
}

export function notesPlainText(videoId:string,notes:VideoNote[]):string {
  return ['Заметки к видео',`https://www.youtube.com/watch?v=${videoId}`,'',...notes.flatMap(note=>[
    `${formatTime(note.time)}${note.end===undefined?'':'–'+formatTime(note.end)}`,
    `https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(note.time)}s`,note.body,'',
  ])].join('\r\n');
}
