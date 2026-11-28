import {validateGlass,validateOutline,type GlassEffect,type OutlineEffect} from './visual-effects';
export interface SiteTheme {
  enabled:boolean; backgroundImage?:string; character?:string;
  fit:'cover'|'contain'; backgroundX:number; backgroundY:number; backgroundScale:number; backgroundOpacity:number;
  characterX:number; characterY:number; characterWidth:number; characterRotation:number; characterOpacity:number;
  surfaceOpacity:number; blur:number; uiScale:number; density:'compact'|'normal'|'comfortable'; sidebarWidth:number;
  hideVideos?:boolean;
  frame?:{enabled:boolean;color:string;image?:string;gradient?:{color:string;angle:number}};
  glass?:GlassEffect;outline?:OutlineEffect;
  channel?:{enabled:boolean;color:string;opacity:number;effects:boolean};
}
export const defaultSiteTheme:SiteTheme={enabled:false,fit:'cover',backgroundX:.5,backgroundY:.5,backgroundScale:1,backgroundOpacity:1,characterX:.82,characterY:.7,characterWidth:.3,characterRotation:0,characterOpacity:1,surfaceOpacity:.94,blur:0,uiScale:1,density:'normal',sidebarWidth:240};
function bounded(value:unknown,min:number,max:number){if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw new Error(`Параметр YouTube должен быть от ${min} до ${max}.`);return value;}
export function validateSiteTheme(value:unknown,validateImage:(value:unknown,maxLength:number)=>string):SiteTheme {
  if(!value || typeof value!=='object'||Array.isArray(value))throw new Error('Нужны настройки оформления YouTube.');
  const data:Record<string,unknown>={...defaultSiteTheme,enabled:true,...value as Record<string,unknown>};
  if(typeof data.enabled!=='boolean'||!['cover','contain'].includes(String(data.fit))||!['compact','normal','comfortable'].includes(String(data.density)))throw new Error('Некорректный вид оформления YouTube.');
  if(data.hideVideos!==undefined&&typeof data.hideVideos!=='boolean')throw new Error('Некорректный переключатель видео.');
  let frame:SiteTheme['frame'];if(data.frame!==undefined){const raw=data.frame as SiteTheme['frame'];if(!raw||typeof raw.enabled!=='boolean'||typeof raw.color!=='string'||!/^#[a-f\d]{6}$/i.test(raw.color))throw new Error('Некорректное оформление полос вокруг видео.');if(raw.gradient!==undefined&&(!raw.gradient||typeof raw.gradient.color!=='string'||!/^#[a-f\d]{6}$/i.test(raw.gradient.color)))throw new Error('Некорректный градиент полос.');frame={enabled:raw.enabled,color:raw.color,...(raw.image===undefined?{}:{image:validateImage(raw.image,900_000)}),...(raw.gradient===undefined?{}:{gradient:{color:raw.gradient.color,angle:bounded(raw.gradient.angle,0,360)}})};}
  let channel:SiteTheme['channel'];if(data.channel!==undefined){const raw=data.channel as NonNullable<SiteTheme['channel']>;if(!raw||typeof raw.enabled!=='boolean'||typeof raw.effects!=='boolean'||typeof raw.color!=='string'||!/^#[a-f\d]{6}$/i.test(raw.color))throw new Error('Некорректная подложка шапки канала.');channel={enabled:raw.enabled,color:raw.color,opacity:bounded(raw.opacity,0,1),effects:raw.effects};}
  return {enabled:data.enabled,fit:data.fit as SiteTheme['fit'],density:data.density as SiteTheme['density'],...(channel?{channel}:{}),
    ...(frame?{frame}:{}),...(data.glass===undefined?{}:{glass:validateGlass(data.glass)}),...(data.outline===undefined?{}:{outline:validateOutline(data.outline)}),
    ...(data.backgroundImage===undefined?{}:{backgroundImage:validateImage(data.backgroundImage,900_000)}),...(data.character===undefined?{}:{character:validateImage(data.character,600_000)}),
    backgroundX:bounded(data.backgroundX,0,1),backgroundY:bounded(data.backgroundY,0,1),backgroundScale:bounded(data.backgroundScale,.5,3),backgroundOpacity:bounded(data.backgroundOpacity,0,1),
    characterX:bounded(data.characterX,0,1),characterY:bounded(data.characterY,0,1),characterWidth:bounded(data.characterWidth,.05,1.5),characterRotation:bounded(data.characterRotation,-180,180),characterOpacity:bounded(data.characterOpacity,0,1),
    surfaceOpacity:bounded(data.surfaceOpacity,.35,1),blur:bounded(data.blur,0,24),uiScale:bounded(data.uiScale,.8,1.5),sidebarWidth:bounded(data.sidebarWidth,180,320)};
}
