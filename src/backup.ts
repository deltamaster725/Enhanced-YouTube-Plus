import {INTERFACE_LANGUAGE_KEY,normalizeLanguagePreference} from './interface-language';
import {SITE_NAVIGATION_KEY,validateSiteNavigation} from './site-navigation';
import { LANGUAGE_KEY, validateLanguageSettings, validateLocalization } from './localization';
import {validateVisualNotes} from './visual-note-preferences';
import {LAUNCHER_KEY,launcherPosition} from './ui/useLauncherDrag';
import {NAVIGATION_KEY,validateNavigationSettings} from './navigation-settings';
import { PRESETS_KEY, validatePresetLibrary } from './appearance-presets';
import { MODULES_KEY, validateModules } from './modules';
import { isBookmark } from './storage';
import { isVideoNote } from './notes';
import { validateDocument } from './chapters';
import { APPEARANCE_KEY, validateAppearance } from './appearance';
import { PLAYBACK_SETTINGS_KEY, validatePlaybackSettings } from './viewer-settings';
import { validateSpeedConfig } from './speed-rules';
import { isSavedPosition } from './positions';

export interface Backup {product:'YT Enhance+';schemaVersion:1;exportedAt:number;entries:Record<string,unknown>}
export const recognizedKey=(key:string)=>key===SITE_NAVIGATION_KEY || key===INTERFACE_LANGUAGE_KEY || key===NAVIGATION_KEY || key===LAUNCHER_KEY || key===LANGUAGE_KEY || key===PRESETS_KEY || key===MODULES_KEY || key==='yte:viewer-preferences' || key===APPEARANCE_KEY || key===PLAYBACK_SETTINGS_KEY || /^yte:(bookmark|note|chapters|position|speed|localization|visual-notes):v1:/.test(key);
function entry(key:string,value:unknown):unknown {
  if(key===SITE_NAVIGATION_KEY)return validateSiteNavigation(value);
  if(key===INTERFACE_LANGUAGE_KEY){if(typeof value!=='string'||normalizeLanguagePreference(value)!==value)throw new Error('Invalid interface language.');return value;}
  if(key.startsWith('yte:visual-notes:v1:')){if(!/^[\w-]{11}$/.test(key.slice('yte:visual-notes:v1:'.length)))throw new Error('Некорректный ID настроек заметок.');return validateVisualNotes(value);}
  if(key===LAUNCHER_KEY)return launcherPosition(value);
  if(key===NAVIGATION_KEY)return validateNavigationSettings(value);
  if(key.startsWith('yte:bookmark:v1:')){if(!isBookmark(value) || key!==`yte:bookmark:v1:${value.id}`)throw new Error('Некорректная закладка.');return value;}
  if(key.startsWith('yte:note:v1:')){if(!isVideoNote(value) || key!==`yte:note:v1:${value.id}`)throw new Error('Некорректная заметка.');return value;}
  if(key.startsWith('yte:chapters:v1:')){const id=key.slice('yte:chapters:v1:'.length);if(id!=='draft' && !/^[\w-]{11}$/.test(id))throw new Error('Некорректный ID проекта.');return validateDocument(value,id);}
  if(key.startsWith('yte:position:v1:')){if(!isSavedPosition(value) || key!==`yte:position:v1:${value.videoId}`)throw new Error('Некорректная позиция.');return value;}
  if(key.startsWith('yte:speed:v1:')){const config=validateSpeedConfig(value);if(key!==`yte:speed:v1:${config.videoId}`)throw new Error('Некорректное видео правила скорости.');return config;}
  if(key===LANGUAGE_KEY)return validateLanguageSettings(value);
  if(key.startsWith('yte:localization:v1:'))return validateLocalization(value,key.slice('yte:localization:v1:'.length));
  if(key===PRESETS_KEY)return validatePresetLibrary(value);
  if(key===MODULES_KEY)return validateModules(value);
  if(key===APPEARANCE_KEY)return validateAppearance(value);
  if(key===PLAYBACK_SETTINGS_KEY)return validatePlaybackSettings(value);
  if(key==='yte:viewer-preferences'){
    const data=value as Record<string,unknown>|null;
    if(!data || typeof data.showTimeline!=='boolean' || typeof data.expandAll!=='boolean')throw new Error('Некорректные настройки зрителя.');
    return {showTimeline:data.showTimeline,expandAll:data.expandAll};
  }
  throw new Error(`Неизвестный тип данных: ${key}`);
}
export function validateBackup(value:unknown):Backup {
  if(!value || typeof value!=='object')throw new Error('Нужен файл резервной копии Enhanced YouTube+.');
  const data=value as Record<string,unknown>;
  if(data.product!=='YT Enhance+' || data.schemaVersion!==1 || typeof data.exportedAt!=='number' || !Number.isSafeInteger(data.exportedAt) || data.exportedAt<0 || data.exportedAt>8_640_000_000_000_000 || !data.entries || typeof data.entries!=='object' || Array.isArray(data.entries))throw new Error('Неизвестный формат или версия резервной копии.');
  if(Object.keys(data.entries).length>20000)throw new Error('Слишком много записей в копии.');
  const entries:Record<string,unknown>={};
  for(const [key,value] of Object.entries(data.entries)){
    if(!recognizedKey(key) || key.length>160)throw new Error(`Неизвестная запись: ${key.slice(0,80)}`);
    try{entries[key]=entry(key,value);}catch(reason){throw new Error(`${key}: ${(reason as Error).message}`);}
  }
  return {product:'YT Enhance+',schemaVersion:1,exportedAt:data.exportedAt,entries};
}
export function makeBackup(data:Record<string,unknown>):Backup {
  return validateBackup({product:'YT Enhance+',schemaVersion:1,exportedAt:Date.now(),entries:Object.fromEntries(Object.entries(data).filter(([key])=>recognizedKey(key)))});
}
export function planImport(backup:Backup,current:Record<string,unknown>,overwrite=false):{writes:Record<string,unknown>;added:number;replaced:number;kept:number} {
  const safe=validateBackup(backup);const writes:Record<string,unknown>={};let added=0,replaced=0,kept=0;
  for(const [key,value] of Object.entries(safe.entries)){
    if(!Object.prototype.hasOwnProperty.call(current,key)){writes[key]=value;added++;}
    else if(overwrite){writes[key]=value;replaced++;}else kept++;
  }
  return {writes,added,replaced,kept};
}
