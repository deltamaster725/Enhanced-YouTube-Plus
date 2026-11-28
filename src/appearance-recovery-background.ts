import {APPEARANCE_KEY,defaultAppearance,standardAppearance,validateAppearance,type Appearance} from './appearance-model';
import {PRESETS_KEY,emptyLibrary,validatePresetLibrary,type PresetLibrary} from './appearance-presets';
import {MODULES_KEY,defaultModules,validateModules,type ModuleSettings} from './modules';
import {appearanceHistory,archiveAppearance,type AppearanceSnapshot} from './appearance-history';
let queue:Promise<unknown>=Promise.resolve();let lastTime=0;
async function state(){const raw=await chrome.storage.local.get([APPEARANCE_KEY,PRESETS_KEY,MODULES_KEY]);let appearance:Appearance|null=null,presets:PresetLibrary|null=null,modules:ModuleSettings|null=null;
 try{appearance=raw[APPEARANCE_KEY]===undefined?defaultAppearance:validateAppearance(raw[APPEARANCE_KEY]);}catch{}
 try{presets=raw[PRESETS_KEY]===undefined?emptyLibrary:validatePresetLibrary(raw[PRESETS_KEY]);}catch{}
 try{modules=raw[MODULES_KEY]===undefined?defaultModules:validateModules(raw[MODULES_KEY]);}catch{}
 return {appearance,presets,modules,snapshot:{appearance:raw[APPEARANCE_KEY]??defaultAppearance,presets:raw[PRESETS_KEY]??emptyLibrary,appearanceModule:modules?.appearance??null} as AppearanceSnapshot};}
function canonical(value:unknown){return JSON.stringify(value,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).filter(([,value])=>value!==undefined).sort(([a],[b])=>a<b?-1:a>b?1:0)):item);}
async function fingerprint(value:AppearanceSnapshot){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(value)));return Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');}
function safeSnapshot(value:AppearanceSnapshot){if(value.appearanceModule!==null&&typeof value.appearanceModule!=='boolean')throw new Error('Некорректное состояние оформления.');return {appearance:validateAppearance(value.appearance),presets:validatePresetLibrary(value.presets),appearanceModule:value.appearanceModule};}
export function appearanceRecoveryRequest(message:Record<string,unknown>){const action=queue.catch(()=>{}).then(()=>perform(message));queue=action;return action;}
async function perform(message:Record<string,unknown>):Promise<Record<string,unknown>>{
 const current=await state();
 if(message.type==='APPEARANCE_RECOVERY_STATUS'){try{const history=await appearanceHistory(),hash=await fingerprint(current.snapshot);const previous=history.find(item=>item.after===hash);let canUndo=false;try{if(previous){safeSnapshot(previous.before);canUndo=true;}}catch{}return {ok:true,canUndo,label:previous?.label??'',hasHistory:history.length>0};}catch{return {ok:true,canUndo:false,hasHistory:false};}}
 if(message.type==='APPEARANCE_RECOVERY_READ'){const record=(await appearanceHistory())[0];if(!record)throw new Error('Предыдущего оформления пока нет.');return {ok:true,copy:{product:'Enhanced YouTube+ Appearance Recovery',schemaVersion:1,createdAt:record.createdAt,label:record.label,...record.before}};}
 let appearance:Appearance,presets=current.presets,appearanceModule=current.modules?.appearance??null,label='',writePresets=false,writeModules=false;
 if(message.type==='APPEARANCE_APPLY'){
  appearance=validateAppearance(message.appearance);if(!presets)throw new Error('Библиотека наборов повреждена. Сначала восстанови стандартное оформление.');if(!current.modules)throw new Error('Не удалось прочитать настройки модулей.');
  if(message.expected!==undefined&&canonical(current.appearance)!==canonical(validateAppearance(message.expected)))throw new Error('Оформление изменилось в другой вкладке. Перезагрузи редактор перед применением.');
  label='Применение темы';appearanceModule=true;writeModules=true;
 }else if(message.type==='APPEARANCE_RESET'){
  appearance=current.appearance?{...current.appearance,enabled:false}:structuredClone(standardAppearance);presets={...(current.presets??emptyLibrary),enabled:false};writePresets=true;label='Восстановление стандартного оформления';
 }else if(message.type==='APPEARANCE_UNDO'){
  const hash=await fingerprint(current.snapshot),record=(await appearanceHistory()).find(item=>item.after===hash);if(!record)throw new Error('Оформление уже изменилось. Отмена не заменит более новые настройки.');
  let before:ReturnType<typeof safeSnapshot>;try{before=safeSnapshot(record.before);}catch{throw new Error('Предыдущее оформление повреждено. Его можно скачать для восстановления, но нельзя применить автоматически.');}
  appearance=before.appearance;presets=before.presets;appearanceModule=before.appearanceModule;writePresets=true;writeModules=appearanceModule!==null;if(writeModules&&!current.modules)throw new Error('Не удалось прочитать настройки модулей.');label='Отмена изменения оформления';
 }else throw new Error('Неизвестная операция оформления.');
 const after:AppearanceSnapshot={appearance,presets:writePresets?presets:current.snapshot.presets,appearanceModule};const writes:Record<string,unknown>={[APPEARANCE_KEY]:appearance};if(writePresets)writes[PRESETS_KEY]=presets;if(writeModules)writes[MODULES_KEY]={...current.modules,appearance:appearanceModule};
 let warning='';if(await fingerprint(current.snapshot)!==await fingerprint(after)){
  try{await archiveAppearance({id:crypto.randomUUID(),createdAt:lastTime=Math.max(Date.now(),lastTime+1),label,before:current.snapshot,after:await fingerprint(after)});}catch(reason){
   if(message.type!=='APPEARANCE_RESET')throw new Error('Не удалось сохранить предыдущее оформление. Изменения не применены.');
   // With an unavailable history, turn off a valid theme in place rather than lose it.
   if(current.appearance&&current.presets){appearance={...current.appearance,enabled:false};writes[APPEARANCE_KEY]=appearance;writes[PRESETS_KEY]={...current.presets,enabled:false};}
   else if(current.modules){for(const key of Object.keys(writes))delete writes[key];writes[MODULES_KEY]={...current.modules,appearance:false};appearance=structuredClone(standardAppearance);}
   else throw new Error('Хранилище истории недоступно. Исходные настройки сохранены без изменений.');
   warning='Историю сохранить не удалось. Оформление выключено, исходные настройки сохранены.';
  }
 }
 const latest=await state();if(await fingerprint(latest.snapshot)!==await fingerprint(current.snapshot))throw new Error('Оформление изменилось во время сохранения. Повтори действие.');
 if(MODULES_KEY in writes){if(!latest.modules)throw new Error('Настройки модулей изменились и не прочитаны.');writes[MODULES_KEY]={...latest.modules,appearance:(writes[MODULES_KEY] as ModuleSettings).appearance};}
 await chrome.storage.local.set(writes);return {ok:true,appearance,warning};
}
