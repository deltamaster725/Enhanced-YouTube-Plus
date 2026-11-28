import { canonicalChannel } from './appearance-presets';
import { defaultSkin, validateSkin } from './appearance-model';
import type { Chapter } from './chapters';

export const visualFonts=['Arial','Segoe UI','Georgia','Times New Roman','Consolas','system-ui'] as const;
export type VisualStyle={color:string;background:string;backgroundOpacity?:number;opacity:number;fontSize:number;borderColor:string;borderWidth:number;align:'left'|'center'|'right';fontFamily?:typeof visualFonts[number]};
export type LocalizedVariant = { text?: string; image?: string; link?: string;style?:VisualStyle };
export type VisualElement = {
  id:string; kind:'text'|'mask'|'image'|'shape'|'card'; start:number; end:number;
  x:number; y:number; width:number; height:number;
  placement?:'overlay'|'left'|'right';
  style:VisualStyle;
  variants:Record<string,LocalizedVariant>;
};
export type LocalizationProject = {
  schemaVersion:1;videoId:string;defaultLanguage:string;aspect:number;elements:VisualElement[];
  chapters:Record<string,Record<string,{title:string;description?:string}>>;
};
export const localizationKey=(id:string)=>`yte:localization:v1:${id}`;
export const LANGUAGE_KEY='yte:language:v1';
export type MediaLanguageRule={audio:string;subtitles:string};
export type MediaLanguageSettings=MediaLanguageRule&{channels:Record<string,Partial<MediaLanguageRule>>};
export const defaultMediaLanguages:MediaLanguageSettings={audio:'player',subtitles:'player',channels:{}};
export type LanguageSettings={language:string;fallback:boolean;syncAudio:boolean;channels:Record<string,string>;media?:MediaLanguageSettings};
export const defaultLanguageSettings:LanguageSettings={language:'auto',fallback:true,syncAudio:false,channels:{}};
export const defaultVisualStyle:VisualElement['style']={color:'#ffffff',background:'#111827',backgroundOpacity:1,opacity:1,fontSize:.045,borderColor:'#ffffff',borderWidth:0,align:'center'};
export function languageCode(value:unknown):string {
  if(typeof value!=='string' || value.length>35 || !/^[a-z]{2,3}(?:-[a-z\d]{2,8})*$/i.test(value))throw new Error('Язык: ru, en, pt-BR или другой языковой код.');
  try{return Intl.getCanonicalLocales(value)[0];}catch{throw new Error('Некорректный код языка.');}
}
function object(value:unknown):Record<string,unknown>{if(!value || typeof value!=='object' || Array.isArray(value))throw new Error('Нужен объект локализации.');return value as Record<string,unknown>;}
function number(value:unknown,min:number,max:number){if(typeof value!=='number' || !Number.isFinite(value) || value<min || value>max)throw new Error(`Значение должно быть от ${min} до ${max}.`);return value;}
function color(value:unknown){if(typeof value!=='string' || !/^#[a-f\d]{6}$/i.test(value))throw new Error('Цвет должен быть #RRGGBB.');return value;}
export function validateVisualStyle(value:unknown,base?:VisualStyle):VisualStyle {
 const style={...base,...object(value)};if(!['left','center','right'].includes(String(style.align))||(style.fontFamily!==undefined&&!visualFonts.includes(style.fontFamily as typeof visualFonts[number])))throw new Error('Некорректный шрифт или выравнивание.');
 return {color:color(style.color),background:color(style.background),backgroundOpacity:style.backgroundOpacity===undefined?1:number(style.backgroundOpacity,0,1),opacity:number(style.opacity,0,1),fontSize:number(style.fontSize,.008,.2),borderColor:color(style.borderColor),borderWidth:number(style.borderWidth,0,.03),align:style.align as VisualElement['style']['align'],...(style.fontFamily===undefined?{}:{fontFamily:style.fontFamily as typeof visualFonts[number]})};
}
export function visualStyle(element:VisualElement,variant:LocalizedVariant|null|undefined):VisualStyle{return {...element.style,...variant?.style};}
function identifier(value:unknown):string{if(typeof value!=='string' || !value || value.length>80 || ['__proto__','constructor','prototype'].includes(value))throw new Error('Некорректный ID элемента.');return value;}
export function safeAuthorLink(value:unknown):string {
  if(typeof value!=='string' || value.length>2000)throw new Error('Некорректная ссылка автора.');
  try{const url=new URL(value);if(url.protocol!=='https:' || url.username || url.password)throw new Error();return url.href;}catch{throw new Error('Ссылка автора должна начинаться с https:// и не содержать логин или пароль.');}
}
export function validateLocalization(value:unknown,videoId:string,duration=0):LocalizationProject {
  const data=object(value);
  if(data.schemaVersion!==1 || data.videoId!==videoId || (videoId!=='draft' && !/^[\w-]{11}$/.test(videoId)))throw new Error('Неверная версия локализации или ID видео.');
  const defaultLanguage=languageCode(data.defaultLanguage);const aspect=number(data.aspect,.1,10);
  if(!Array.isArray(data.elements) || data.elements.length>300)throw new Error('Допустимо до 300 визуальных элементов.');
  const ids=new Set<string>();
  const elements=data.elements.map(raw=>{
    const item=object(raw);const id=identifier(item.id);if(ids.has(id))throw new Error('ID элементов должны быть уникальны.');ids.add(id);
    if(!['text','mask','image','shape','card'].includes(String(item.kind)))throw new Error('Неизвестный вид элемента.');
    const start=number(item.start,0,604800);const end=number(item.end,0,duration>0?duration:604800);if(end<=start)throw new Error('Конец элемента должен быть после начала.');
    const x=number(item.x,0,1);const y=number(item.y,0,1);const width=number(item.width,.005,1);const height=number(item.height,.005,1);
    if(x+width>1.000001 || y+height>1.000001)throw new Error('Элемент выходит за границу видеокадра.');
    const style=validateVisualStyle(item.style);
    if(item.placement!==undefined&&(!['overlay','left','right'].includes(String(item.placement))||!['card','text','image'].includes(String(item.kind))))throw new Error('Боковое размещение доступно для текста, изображения и пояснения.');
    const variants:Record<string,LocalizedVariant>={};
    for(const [lang,rawVariant] of Object.entries(object(item.variants))){
      if(Object.keys(variants).length>=30)throw new Error('Допустимо до 30 языков одного элемента.');
      const code=languageCode(lang);if(variants[code])throw new Error('Повтор языка.');const variant=object(rawVariant);const safe:LocalizedVariant={};
      if(variant.style!==undefined)safe.style=validateVisualStyle(variant.style,style);
      if(variant.text!==undefined){if(typeof variant.text!=='string' || variant.text.length>4000)throw new Error('Текст элемента — до 4000 символов.');safe.text=variant.text;}
      if(variant.image!==undefined){if(item.kind!=='image')throw new Error('Изображение допускается только для графического элемента.');safe.image=validateSkin({...defaultSkin,assets:{panel:variant.image}}).assets!.panel;}
      if(variant.link!==undefined){if(item.kind!=='card')throw new Error('Ссылка допускается только для информационной карточки.');safe.link=safeAuthorLink(variant.link);}
      if(item.kind==='image'&&!safe.image)throw new Error('Добавь PNG/WebP для каждой языковой версии изображения.');
      if((item.kind==='text'||item.kind==='card')&&!safe.text?.trim())throw new Error('Заполни текст каждой языковой версии.');
      variants[code]=safe;
    }
    if(!Object.keys(variants).length)throw new Error('Добавь хотя бы одну языковую версию.');
    return {id,kind:item.kind as VisualElement['kind'],...(item.placement===undefined?{}:{placement:item.placement as VisualElement['placement']}),start,end,x,y,width,height,variants,style};
  });
  const chapters:LocalizationProject['chapters']={};
  const entries=Object.entries(object(data.chapters??{}));if(entries.length>500)throw new Error('Слишком много переводов глав.');
  for(const [id,raw] of entries){identifier(id);const versions:LocalizationProject['chapters'][string]={};
    for(const [language,translation] of Object.entries(object(raw))){if(Object.keys(versions).length>=30)throw new Error('Слишком много языков главы.');const lang=languageCode(language);const row=object(translation);if(versions[lang])throw new Error('Повтор языка.');if(typeof row.title!=='string' || !row.title.trim() || row.title.length>120 || /[\r\n]/.test(row.title))throw new Error('Перевод названия — до 120 символов в одну строку.');if(row.description!==undefined && (typeof row.description!=='string' || row.description.length>2000))throw new Error('Перевод описания — до 2000 символов.');versions[lang]={title:row.title.trim(),...(row.description===undefined?{}:{description:row.description as string})};}
    chapters[id]=versions;
  }
  const result:LocalizationProject={schemaVersion:1,videoId,defaultLanguage,aspect,elements,chapters};
  if(JSON.stringify(result).length>4_000_000)throw new Error('Проект локализации должен быть меньше 4 МБ.');return result;
}
export function validateLanguageSettings(value:unknown):LanguageSettings {
  const data=object(value);if(typeof data.fallback!=='boolean'||typeof data.syncAudio!=='boolean')throw new Error('Некорректные языковые настройки.');
  const choice=(value:unknown)=>value==='auto'||value==='original'?value:languageCode(value);
  const channels:Record<string,string>={};const entries=Object.entries(object(data.channels));if(entries.length>1000)throw new Error('Слишком много языковых правил.');
  for(const [channel,lang] of entries){const key=canonicalChannel(channel);if(!key||channels[key]!==undefined)throw new Error('Некорректный или повторяющийся канал языкового правила.');channels[key]=choice(lang);}
  let media:MediaLanguageSettings|undefined;
  if(data.media!==undefined){
    const source=object(data.media);
    const preference=(value:unknown,subtitle=false)=>{if(value==='off'&&!subtitle)throw new Error('Выключение допускается только для субтитров. Для озвучки выбери язык или player.');return value==='player'||(subtitle&&value==='off')?value:languageCode(value);};
    const rules:MediaLanguageSettings['channels']={};const entries=Object.entries(object(source.channels));
    if(entries.length>1000)throw new Error('Слишком много правил языков дорожек.');
    for(const [channel,raw] of entries){const key=canonicalChannel(channel);if(!key||rules[key])throw new Error('Некорректный или повторяющийся канал дорожек.');const row=object(raw);rules[key]={...(row.audio===undefined?{}:{audio:preference(row.audio)}),...(row.subtitles===undefined?{}:{subtitles:preference(row.subtitles,true)})};}
    media={audio:preference(source.audio),subtitles:preference(source.subtitles,true),channels:rules};
  }
  return {language:choice(data.language),fallback:data.fallback,syncAudio:data.syncAudio,channels,...(media?{media}:{})};
}
export function projectLanguages(project:LocalizationProject):string[]{return [...new Set([project.defaultLanguage,...project.elements.flatMap(item=>Object.keys(item.variants)),...Object.values(project.chapters).flatMap(item=>Object.keys(item))])].sort();}
export function matchLanguage(preferred:string,available:string[]):string|null {return available.find(lang=>lang.toLowerCase()===preferred.toLowerCase())??available.find(lang=>lang.split('-')[0].toLowerCase()===preferred.split('-')[0].toLowerCase())??null;}
export function visualLanguage(project:LocalizationProject,settings:LanguageSettings,channel:string|null,browserLanguages:string[],audioLanguage?:string):string|null {
  const choice=channel?settings.channels[channel]??settings.language:settings.language;if(choice==='original')return null;
  const available=projectLanguages(project);
  if(settings.syncAudio && audioLanguage){const match=matchLanguage(audioLanguage,available);if(match)return match;}
  if(choice!=='auto')return matchLanguage(choice,available)??(settings.fallback?project.defaultLanguage:null);
  for(const language of browserLanguages){const match=matchLanguage(language,available);if(match)return match;}
  return settings.fallback?project.defaultLanguage:null;
}
export function elementVariant(element:VisualElement,language:string,project:LocalizationProject,fallback:boolean){const match=matchLanguage(language,Object.keys(element.variants));return (match?element.variants[match]:undefined)??(fallback?element.variants[project.defaultLanguage]:undefined)??null;}
export function translateChapters(chapters:Chapter[],project:LocalizationProject|null,language:string|null,fallback=true):Chapter[]{if(!project||!language)return chapters;return chapters.map(item=>{const versions=project.chapters[item.id]??{};const match=matchLanguage(language,Object.keys(versions));const translation=(match?versions[match]:undefined)??(fallback?versions[project.defaultLanguage]:undefined);return {...item,...translation,children:translateChapters(item.children,project,language,fallback)};});}
export function videoContentRect(width:number,height:number,aspect:number,fit:'contain'|'cover'|'fill'='contain'){if(fit==='fill')return {left:0,top:0,width,height};const frameWidth=fit==='cover'?Math.max(width,height*aspect):Math.min(width,height*aspect);const frameHeight=frameWidth/aspect;return {left:(width-frameWidth)/2,top:(height-frameHeight)/2,width:frameWidth,height:frameHeight};}
export async function loadLocalization(id:string){const data=(await chrome.storage.local.get(localizationKey(id)))[localizationKey(id)];return data?validateLocalization(data,id):null;}
export async function saveLocalization(project:LocalizationProject,duration=0){const safe=validateLocalization(project,project.videoId,duration);await chrome.storage.local.set({[localizationKey(project.videoId)]:safe});}
