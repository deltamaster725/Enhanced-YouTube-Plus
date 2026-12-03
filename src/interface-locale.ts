import {validateInterfaceCatalog,type InterfaceCatalog} from './interface-catalog';
import {INTERFACE_LANGUAGE_KEY,normalizeLanguagePreference,resolveInterfaceLanguage,languageDirection,interpolateMessage} from './interface-language';
import {englishMessages} from './interface-messages';
import {matchDynamicInterfaceMessage} from './interface-dynamic';
type LocaleState={preference:string;language:string;ready:boolean;catalogAvailable:boolean};
const systemLanguages=()=>{
 const uiLanguage=typeof chrome!=='undefined'&&chrome.i18n?.getUILanguage?chrome.i18n.getUILanguage():undefined;
 return [...(uiLanguage?[uiLanguage]:[]),...(typeof navigator==='undefined'?['en']:(navigator.languages?.length?navigator.languages:[navigator.language]))];
};
let state:LocaleState={preference:'system',language:resolveInterfaceLanguage('system',systemLanguages()),ready:false,catalogAvailable:false};
const listeners=new Set<()=>void>();
let initialization:Promise<void>|undefined;
let catalog:InterfaceCatalog|null=null;
let englishCatalog:InterfaceCatalog|null=null;
const catalogRequests=new Map<string,Promise<InterfaceCatalog|null>>();
let localeRevision=0;
function requestCatalog(language:string){let request=catalogRequests.get(language);if(!request){request=chrome.runtime.sendMessage({type:'INTERFACE_CATALOG',language}).then(result=>result?.ok&&result.catalog?validateInterfaceCatalog(result.catalog,language):null).catch(()=>null);catalogRequests.set(language,request!);}return request!;}
async function apply(preference:unknown){
 const safe=normalizeLanguagePreference(preference),language=resolveInterfaceLanguage(safe,systemLanguages());
 const revision=++localeRevision;
 const [next,english]=language==='ru'?[null,null]:await Promise.all([requestCatalog(language),requestCatalog('en')]);
 if(revision!==localeRevision)return;
 catalog=next;englishCatalog=english;state={preference:safe,language,ready:true,catalogAvailable:!!next||['ru','en'].includes(language)};
 for(const listener of listeners)listener();
}
export const interfaceLocaleSnapshot=()=>state;
export function subscribeInterfaceLocale(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
export function startInterfaceLocale(){
 if(initialization)return initialization;
 const beforeLoadRevision=localeRevision;
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes[INTERFACE_LANGUAGE_KEY])void apply(changes[INTERFACE_LANGUAGE_KEY].newValue);});
 if(typeof window!=='undefined')window.addEventListener('languagechange',()=>{if(state.preference==='system')void apply('system');});
 initialization=chrome.storage.local.get(INTERFACE_LANGUAGE_KEY).then(data=>{if(localeRevision===beforeLoadRevision)return apply(data[INTERFACE_LANGUAGE_KEY]);},()=>{if(localeRevision===beforeLoadRevision)return apply('system');});
 return initialization;
}
export async function setInterfaceLanguage(preference:string){const safe=normalizeLanguagePreference(preference);await chrome.storage.local.set({[INTERFACE_LANGUAGE_KEY]:safe});await apply(safe);}
export function interfaceDirection(){return languageDirection(state.language);}
export function t(source:string,values?:Readonly<Record<string,string|number>>):string{
 if(state.language==='ru')return interpolateMessage(source,values);
 const key=source.trim();
 const currentMessages=catalog?.language===state.language?catalog.messages:undefined;
 const direct=currentMessages?.[key]??englishCatalog?.messages[key]??(Object.hasOwn(englishMessages,key)?englishMessages[key]:undefined);
 const dynamic=direct===undefined&&!values?matchDynamicInterfaceMessage(key):null;
 const translated=dynamic?(currentMessages?.[dynamic.key]??englishCatalog?.messages[dynamic.key]??englishMessages[dynamic.key]):direct;
 const message=translated?source.replace(key,()=>translated):source;
 const parameters=dynamic&&translated?dynamic.values:values;
 if(dynamic?.key==='Разметка в описании не прочитана: {value0}'&&parameters)return interpolateMessage(message,{...parameters,value0:t(String(parameters.value0))});
 return interpolateMessage(message,parameters);
}
