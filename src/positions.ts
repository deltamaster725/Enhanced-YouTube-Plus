import type { SavedPosition } from './types';
export const positionKey=(id:string)=>`yte:position:v1:${id}`;
export function isSavedPosition(value:unknown):value is SavedPosition {
  if(!value || typeof value!=='object')return false;
  const data=value as Record<string,unknown>;
  return typeof data.videoId==='string' && /^[\w-]{11}$/.test(data.videoId)
    && typeof data.time==='number' && Number.isFinite(data.time) && data.time>=0
    && typeof data.duration==='number' && Number.isFinite(data.duration) && data.duration>0 && data.time<=data.duration
    && typeof data.updatedAt==='number' && Number.isFinite(data.updatedAt);
}
export function hasExplicitTime(href:string):boolean {const url=new URL(href);return url.searchParams.has('t') || url.searchParams.has('start') || /^#t=/.test(url.hash);}
