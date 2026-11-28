import {validateDocument,type ChapterDocument} from './chapters';
import {validateLocalization,type LocalizationProject} from './localization';
import {releaseConfiguration,storeBuild} from './release-config';
export const PUBLICATION_KEY='yte:publication-settings:v1';
export type PublicationSettings={endpoint:string;enabled:boolean};
export const defaultPublicationSettings:PublicationSettings={endpoint:'',enabled:false};
export function normalizeEndpoint(value:string){
  const url=new URL(value.trim());
  if(url.username||url.password||url.search||url.hash||!(url.protocol==='https:' || (url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))))throw new Error('Нужен HTTPS-адрес сервиса; HTTP доступен только для localhost.');
  return url.href.replace(/\/+$/,'');
}
export function endpointPermission(endpoint:string){const url=new URL(normalizeEndpoint(endpoint));return `${url.protocol}//${url.hostname}/*`;}
export function validatePublicationSettings(value:unknown):PublicationSettings{
  const v=value as PublicationSettings;if(!v||typeof v.endpoint!=='string'||typeof v.enabled!=='boolean')throw new Error('Некорректные настройки сервиса.');
  const endpoint=v.endpoint?normalizeEndpoint(v.endpoint):'';if(v.enabled&&!endpoint)throw new Error('Укажи адрес сервиса.');return {endpoint,enabled:v.enabled};
}
export function effectivePublicationSettings(value:unknown):PublicationSettings{
 if(!storeBuild)return validatePublicationSettings(value??defaultPublicationSettings);
 const endpoint=releaseConfiguration.publicationEndpoint;if(!endpoint)return {...defaultPublicationSettings};
 const raw=value as Partial<PublicationSettings>|undefined;
 return {endpoint,enabled:raw?.enabled===true&&raw.endpoint===endpoint};
}
export type Publication={schemaVersion:1;videoId:string;revision:number;channelId:string;updated:number;chapters:ChapterDocument|null;localization:LocalizationProject|null};
export function validatePublication(value:unknown,id:string,duration=0):Publication{
  const v=value as Publication;
  if(!v||v.schemaVersion!==1||v.videoId!==id||!Number.isSafeInteger(v.revision)||v.revision<1||typeof v.channelId!=='string'||!v.channelId||v.channelId.length>100||!Number.isSafeInteger(v.updated)||v.updated<0)throw new Error('Некорректная публикация сервера.');
  const chapters=v.chapters?validateDocument(v.chapters,id,duration):null,localization=v.localization?validateLocalization(v.localization,id,duration):null;
  if(!chapters&&!localization)throw new Error('Пустая публикация.');return {schemaVersion:1,videoId:id,revision:v.revision,channelId:v.channelId,updated:v.updated,chapters,localization};
}
