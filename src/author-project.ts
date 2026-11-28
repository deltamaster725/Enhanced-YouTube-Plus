import {validateDocument,type ChapterDocument} from './chapters';
import {validateLocalization,type LocalizationProject} from './localization';

export interface AuthorProject {
  product:'YT Enhance+ Author Project';
  schemaVersion:1;
  videoId:string;
  chapters:ChapterDocument|null;
  localization:LocalizationProject|null;
}

export function validateAuthorProject(value:unknown,targetId?:string,duration=0):AuthorProject {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Нужен файл авторского проекта.');
  const data=value as Record<string,unknown>;
  if(data.product!=='YT Enhance+ Author Project'||data.schemaVersion!==1)throw new Error('Неизвестный формат авторского проекта.');
  if(typeof data.videoId!=='string'||(data.videoId!=='draft'&&!/^[\w-]{11}$/.test(data.videoId)))throw new Error('Некорректный ID исходного видео.');
  const id=targetId??data.videoId;
  if(id!=='draft'&&!/^[\w-]{11}$/.test(id))throw new Error('Некорректный ID видео назначения.');
  const chapters=data.chapters===null?null:validateDocument(data.chapters,data.videoId);
  const localization=data.localization===null?null:validateLocalization(data.localization,data.videoId);
  if(!chapters&&!localization)throw new Error('В проекте нет глав или экранных элементов.');
  // IDs stay together with their translations when moving the complete project.
  return {product:'YT Enhance+ Author Project',schemaVersion:1,videoId:id,
    chapters:chapters?validateDocument({...chapters,videoId:id},id,duration):null,
    localization:localization?validateLocalization({...localization,videoId:id},id,duration):null};
}
