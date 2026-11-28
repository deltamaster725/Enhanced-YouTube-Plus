import { activeChapter, findChapterRange, type Chapter } from './chapters';
export interface SpeedConfig {videoId:string;rate:number|null;chapters:Record<string,number>}
export const speedKey=(id:string)=>`yte:speed:v1:${id}`;
export function validRate(value:unknown):value is number {return typeof value==='number' && Number.isFinite(value) && value>=.25 && value<=3;}
export function validateSpeedConfig(value:unknown):SpeedConfig {
  if(!value || typeof value!=='object') throw new Error('Некорректная настройка скорости.');
  const data=value as Record<string,unknown>;
  if(typeof data.videoId!=='string' || !/^[\w-]{11}$/.test(data.videoId) || (data.rate!==null && !validRate(data.rate)) || !data.chapters || typeof data.chapters!=='object' || Array.isArray(data.chapters)) throw new Error('Скорость должна быть от 0.25× до 3×.');
  const chapters:Record<string,number>={};if(Object.keys(data.chapters).length>500) throw new Error('Слишком много правил скорости.');
  for(const [id,rate] of Object.entries(data.chapters)){if(!id || id.length>80 || ['__proto__','constructor','prototype'].includes(id) || !validRate(rate))throw new Error('Некорректное правило скорости.');chapters[id]=rate;}
  return {videoId:data.videoId,rate:data.rate as number|null,chapters};
}
export function resolveSpeed(config:SpeedConfig|null,chapters:Chapter[],time:number,duration:number):{key:string;rate:number}|null {
  if(!config)return null;const id=activeChapter(chapters,time,duration);const path=id?findChapterRange(chapters,id,duration)?.path??[]:[];
  for(const chapter of path.reverse()){const rate=config.chapters[chapter.id];if(validRate(rate))return{key:chapter.id,rate};}
  return config.rate===null?null:{key:'$video',rate:config.rate};
}
export async function saveSpeedConfig(config:SpeedConfig){const safe=validateSpeedConfig(config);await chrome.storage.local.set({[speedKey(safe.videoId)]:safe});}
