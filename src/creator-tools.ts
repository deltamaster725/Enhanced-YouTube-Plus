import { flatten, validateDocument, type Chapter, type ChapterDocument } from './chapters';

export function copyChapterProject(value: unknown, targetId: string, duration=0): ChapterDocument {
  const source=value as ChapterDocument|null;
  if(!source || typeof source.videoId!=='string' || (source.videoId!=='draft' && !/^[\w-]{11}$/.test(source.videoId)))throw new Error('Некорректный исходный проект.');
  const safe=validateDocument(source,source.videoId);
  function copy(items:Chapter[]):Chapter[]{return items.map(item=>({...item,id:crypto.randomUUID(),children:copy(item.children)}));}
  return validateDocument({...safe,videoId:targetId,chapters:copy(safe.chapters)},targetId,duration);
}

export function moveChapter(chapters:Chapter[],id:string,parentId:string,videoId:string,duration=0):Chapter[] {
  const safe=validateDocument({schemaVersion:1,videoId,chapters},videoId,duration).chapters;
  const selected=flatten(safe).find(item=>item.chapter.id===id)?.chapter;
  if(!selected)throw new Error('Глава не найдена.');
  if(flatten([selected]).some(item=>item.chapter.id===parentId))throw new Error('Нельзя поместить главу внутрь самой себя или её подглав.');
  function remove(items:Chapter[]):Chapter[]{return items.filter(item=>item.id!==id).map(item=>({...item,children:remove(item.children)}));}
  const next=remove(safe);
  const parent=parentId?flatten(next).find(item=>item.chapter.id===parentId)?.chapter:null;
  if(parentId&&!parent)throw new Error('Родительская глава не найдена.');
  (parent?parent.children:next).push(selected);
  function sort(items:Chapter[]){items.sort((a,b)=>a.start-b.start);items.forEach(item=>sort(item.children));}
  sort(next);
  return validateDocument({schemaVersion:1,videoId,chapters:next},videoId,duration).chapters;
}

export const chapterTemplates={lecture:'Лекция',interview:'Интервью',review:'Обзор'} as const;
export function templateChapters(template:keyof typeof chapterTemplates,videoId:string,duration=0):ChapterDocument {
  const total=duration>0?Math.floor(duration):600;
  if(total<30)throw new Error('Для шаблона укажи длительность хотя бы 30 секунд.');
  const labels=template==='lecture'?['Введение','Основная тема','Практика','Выводы']:template==='interview'?['Знакомство','Главные вопросы','Примеры и истории','Завершение']:['Вступление','Характеристики','Проверка на практике','Итог'];
  return validateDocument({schemaVersion:1,videoId,chapters:labels.map((title,index)=>({id:crypto.randomUUID(),title,start:Math.floor(total*[0,.1,.5,.9][index]),children:[]}))},videoId,total);
}
