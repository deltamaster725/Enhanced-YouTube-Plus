import { formatTime, parseTime } from './time';

export interface Chapter { id: string; title: string; start: number; end?: number; description?: string; children: Chapter[] }
export interface ChapterDocument { schemaVersion: 1 | 2; videoId: string; chapters: Chapter[] }
export const BEGIN = 'YT Enhance+ [v1]';
export const END = 'YT Enhance+ [/v1]';
export const BEGIN_V2='YT Enhance+ [v2]';
export const END_V2='YT Enhance+ [/v2]';

export function validateDocument(value: unknown, videoId: string, duration = 0): ChapterDocument {
  if (!value || typeof value !== 'object') throw new Error('Нужен объект разметки.');
  const doc = value as Record<string, unknown>;
  if (![1,2].includes(Number(doc.schemaVersion)) || typeof doc.schemaVersion!=='number' || doc.videoId !== videoId) throw new Error('Неверная версия разметки или ID видео.');
  const ids = new Set<string>();
  let count = 0;
  let extended=doc.schemaVersion===2;
  function validate(items: unknown, from: number, until: number, depth: number): Chapter[] {
    if (!Array.isArray(items) || (depth > 4 && items.length > 0)) throw new Error('Допустимо не более четырёх уровней глав.');
    return items.map((raw, index) => {
      if (!raw || typeof raw !== 'object') throw new Error('Некорректная глава.');
      const item = raw as Record<string, unknown>;
      if (++count > 500) throw new Error('Допустимо не более 500 глав.');
      if (typeof item.id !== 'string' || !item.id || item.id.length > 80 || ids.has(item.id)) throw new Error('ID глав должны быть уникальны.');
      ids.add(item.id);
      if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 120 || /[\r\n]/.test(item.title)) throw new Error('У главы должно быть название до 120 символов в одну строку.');
      if (typeof item.start !== 'number' || !Number.isSafeInteger(item.start) || item.start < from || item.start >= until) throw new Error(`«${item.title}»: время должно находиться внутри родительской главы и видео.`);
      if (index > 0 && item.start <= items[index - 1].start) throw new Error('Время соседних глав должно идти строго по возрастанию.');
      const next = index + 1 < items.length ? items[index + 1]?.start : until;
      if (typeof next !== 'number' || next <= item.start) throw new Error('Проверь порядок и время глав.');
      let end:number|undefined;let description:string|undefined;
      if(item.end!==undefined){if(typeof item.end!=='number' || !Number.isSafeInteger(item.end) || item.end<=item.start || item.end>next)throw new Error(`«${item.title}»: конец должен быть после начала и не позже следующей главы или границы родителя.`);end=item.end;extended=true;}
      if(item.description!==undefined){if(typeof item.description!=='string' || item.description.length>2000)throw new Error('Описание главы должно быть текстом до 2000 символов.');description=item.description.trim();extended=true;}
      return { id: item.id, title: item.title.trim(), start: item.start, ...(end===undefined?{}:{end}), ...(description===undefined?{}:{description}), children: validate(item.children ?? [], item.start, end??next, depth + 1) };
    });
  }
  const chapters=validate(doc.chapters, 0, duration > 0 ? duration : Infinity, 1);
  return { schemaVersion: extended?2:1, videoId, chapters };
}

export function chapterLines(chapters: Chapter[], depth = 0): string {
  return chapters.flatMap(chapter => [
    `${depth ? '  ' + '›'.repeat(depth) + ' ' : ''}${formatTime(chapter.start)} ${chapter.title}`,
    ...(chapter.children.length ? [chapterLines(chapter.children, depth + 1)] : []),
  ]).join('\n');
}

export function parseChapterText(text: string, videoId: string, duration = 0): ChapterDocument {
  if (text.length > 150_000) throw new Error('Разметка слишком большая.');
  const roots: Chapter[] = [];
  const parents: Chapter[] = [];
  let serial = 0;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const match = /^(\s*)(›*)\s*(\d+(?::\d{2}){0,2})\s+(.+?)\s*$/.exec(raw);
    if (!match) throw new Error(`Не удалось прочитать строку: ${raw.slice(0, 60)}`);
    const depth = match[2].length || Math.floor(match[1].replace(/\t/g, '  ').length / 2);
    const start = parseTime(match[3]);
    if (start === null || depth > parents.length || depth > 3) throw new Error('Проверь время и вложенность: добавляй подглавы по одному уровню.');
    const chapter: Chapter = { id: `chapter-${++serial}`, start, title: match[4], children: [] };
    if (depth === 0) roots.push(chapter);
    else parents[depth - 1].children.push(chapter);
    parents[depth] = chapter;
    parents.length = depth + 1;
  }
  return validateDocument({ schemaVersion: 1, videoId, chapters: roots }, videoId, duration);
}

export function descriptionBlock(chapters: Chapter[]): string {
  const rich=flatten(chapters).some(({chapter})=>chapter.end!==undefined || chapter.description!==undefined);
  const block=rich?`${chapterLines(chapters)}\n\n${BEGIN_V2}\n${JSON.stringify({schemaVersion:2,chapters})}\n${END_V2}`:`${BEGIN}\n${chapterLines(chapters)}\n${END}`;
  if(block.length>4800)throw new Error('Блок больше 4800 символов. Используй JSON проекта; для описания сократи структуру или описания глав.');
  return block;
}

export function fromDescription(text: string, videoId: string, duration = 0): ChapterDocument | null {
  const richBegin=text.indexOf(BEGIN_V2);
  if(richBegin>=0){const end=text.indexOf('\n'+END_V2,richBegin+BEGIN_V2.length);if(end<0)throw new Error('В описании не найден конец блока YT Enhance+ v2.');const payload=text.slice(richBegin+BEGIN_V2.length,end);if(payload.length>1_500_000)throw new Error('Разметка слишком большая.');return validateDocument({...JSON.parse(payload),videoId},videoId,duration);}
  const begin = text.indexOf(BEGIN);
  if (begin >= 0) {
    const end = text.indexOf('\n'+END, begin + BEGIN.length);
    if (end < 0) throw new Error('В описании не найден конец блока YT Enhance+.');
    return parseChapterText(text.slice(begin + BEGIN.length, end), videoId, duration);
  }
  const lines = timestampLines(text);
  return lines.length ? parseChapterText(lines.join('\n'), videoId, duration) : null;
}

export function readDescription(): string {
  const selectors = ['#description-inline-expander', 'ytd-watch-metadata #description', '#description yt-attributed-string'];
  let description = '';
  for (const selector of selectors) {
    for (const node of document.querySelectorAll<HTMLElement>(selector)) {
      const text = renderedText(node);
      if (text.trim().length > description.trim().length) description = text;
    }
  }
  return description;
}

export function flatten(chapters: Chapter[], depth = 0): { chapter: Chapter; depth: number }[] {
  return chapters.flatMap(chapter => [{ chapter, depth }, ...flatten(chapter.children, depth + 1)]);
}

export function activeChapter(chapters: Chapter[], time: number, until: number): string | null {
  for (let i = chapters.length - 1; i >= 0; i--) {
    const chapter = chapters[i];
    const end=Math.min(chapter.end??chapters[i + 1]?.start??until,until);
    if (time >= chapter.start && time < end) return activeChapter(chapter.children, time, end) || chapter.id;
  }
  return null;
}

export interface ChapterRange { chapter: Chapter; start: number; end: number; path: Chapter[] }
export function findChapterRange(chapters: Chapter[], id: string, until: number, parents: Chapter[] = []): ChapterRange | null {
  for (let index = 0; index < chapters.length; index++) {
    const chapter = chapters[index];
    const end = Math.min(chapter.end??chapters[index + 1]?.start ?? until, until);
    if (chapter.start >= end) continue;
    const path = [...parents, chapter];
    if (chapter.id === id) return { chapter, start: chapter.start, end, path };
    const child = findChapterRange(chapter.children, id, end, path);
    if (child) return child;
  }
  return null;
}

export interface TimelineSegment { id: string; title: string; start: number; end: number; chapter: Chapter | null }
export function timelineSegments(chapters: Chapter[], start: number, end: number): TimelineSegment[] {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
  const result: TimelineSegment[] = [];
  let cursor = start;
  for (let index = 0; index < chapters.length; index++) {
    const chapter = chapters[index];
    const left = Math.max(start, chapter.start);
    const right = Math.min(chapter.end??chapters[index + 1]?.start ?? end, end);
    if (left >= right) continue;
    if (left > cursor) result.push({ id: `gap-${cursor}`, title: 'Начало раздела', start: cursor, end: left, chapter: null });
    result.push({ id: chapter.id, title: chapter.title, start: left, end: right, chapter });
    cursor = right;
  }
  if (cursor < end) result.push({ id: `gap-${cursor}`, title: 'Без главы', start: cursor, end, chapter: null });
  return result;
}

export const chapterKey = (videoId: string) => `yte:chapters:v1:${videoId}`;
export async function loadChapters(videoId: string, duration = 0): Promise<ChapterDocument | null> {
  const key = chapterKey(videoId);
  const data = (await chrome.storage.local.get(key))[key];
  return data ? validateDocument(data, videoId, duration) : null;
}
export async function storeChapters(doc: ChapterDocument, duration = 0): Promise<void> {
  const safe = validateDocument(doc, doc.videoId, duration);
  await chrome.storage.local.set({ [chapterKey(safe.videoId)]: safe });
}
import {renderedText} from './rendered-text';
import {timestampLines} from './timestamp-lines';
