import { fromDescription, readDescription, validateDocument, type ChapterDocument } from './chapters';
import { parseTime } from './time';
import { getVideoId } from './player';
import {readCommentChapters} from './comment-chapters';

export function readRenderedNativeChapters(videoId:string,duration=0):ChapterDocument|null {
  if(getVideoId()!==videoId)throw new Error('Открыто другое видео.');
  const chapters=new Map<number,string>();
  for(const item of document.querySelectorAll('ytd-macro-markers-list-item-renderer')){
    if(item.closest('[hidden]'))continue;
    const title=Array.from(item.querySelectorAll('#title,h3,h4,[role=heading]')).find(node=>!node.closest('[hidden]')&&node.textContent?.trim())?.textContent?.trim();
    const time=parseTime(Array.from(item.querySelectorAll('#time')).find(node=>!node.closest('[hidden]'))?.textContent?.trim()??'');
    const link=item.querySelector<HTMLAnchorElement>('a[href]');
    if(link){try{const url=new URL(link.href,location.href);if(url.searchParams.has('v') && url.searchParams.get('v')!==videoId)continue;}catch{continue;}}
    if(title && time!==null && !chapters.has(time))chapters.set(time,title);
  }
  if(chapters.size)return validateDocument({schemaVersion:1,videoId,chapters:[...chapters].sort((a,b)=>a[0]-b[0]).map(([start,title],index)=>({id:`native-${index+1}`,start,title,children:[]}))},videoId,duration);
  return null;
}

export type PageChapterSource={doc:ChapterDocument|null;kind?:'description'|'native'|'comment';source:string;link?:string;error:string};
export function readPageChapterSource(videoId:string,duration=0,comments=true):PageChapterSource{
 if(getVideoId()!==videoId)throw new Error('Открыто другое видео.');let error='';
 const pageId=document.querySelector('ytd-watch-flexy[video-id]')?.getAttribute('video-id');if(pageId&&pageId!==videoId)return {doc:null,source:'Ожидаем загрузки данных нового видео',error:''};
 try{const doc=fromDescription(readDescription(),videoId,duration);if(doc)return {doc,kind:'description',source:'Главы из описания видео',error};}catch(reason){error=`Разметка в описании не прочитана: ${(reason as Error).message}`;}
 try{const doc=readRenderedNativeChapters(videoId,duration);if(doc)return {doc,kind:'native',source:'Главы YouTube из открытого списка',error};}catch{/* A lazy native list may be incomplete. */}
 const comment=comments?readCommentChapters(videoId,duration):null;
 if(comment)return {doc:comment.doc,kind:'comment',source:`Таймкоды из комментария: ${comment.author}${comment.owner?' · автор канала':comment.pinned?' · закреплённый':' · список зрителя'}`,link:comment.link||undefined,error};
 return {doc:null,source:'Главы пока не найдены в описании, списке YouTube или загруженных комментариях',error};
}
export function readPageChapters(videoId:string,duration=0):ChapterDocument|null {const result=readPageChapterSource(videoId,duration);if(!result.doc&&result.error)throw new Error(result.error);return result.doc;}
