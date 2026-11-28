import { useMemo, useSyncExternalStore } from 'react';
import { getVideoSnapshot, subscribeVideoRuntime, useVideoRuntime } from './video-runtime';
import { getVideo } from './player';
import {getPublication,subscribePublicationData} from './publication-store';
import { useAppearancePresets } from './appearance';
import { defaultLanguageSettings, LANGUAGE_KEY, loadLocalization, localizationKey, translateChapters, validateLanguageSettings, visualLanguage, type LanguageSettings, type LocalizationProject } from './localization';

let state:{project:LocalizationProject|null;settings:LanguageSettings;audioLanguage:string;error:string;loading:boolean}={project:null,settings:{...defaultLanguageSettings,language:'original'},audioLanguage:'',error:'',loading:false};
const listeners=new Set<()=>void>();
function publish(patch:Partial<typeof state>){state={...state,...patch};listeners.forEach(fn=>fn());}
export const useLocalization=()=>useSyncExternalStore(fn=>{listeners.add(fn);return()=>{listeners.delete(fn);};},()=>state);
export function audioLanguage():string {
  const tracks=(getVideo() as HTMLVideoElement&{audioTracks?:{length:number;[index:number]:{enabled:boolean;language:string}}}|null)?.audioTracks;
  if(tracks)for(let i=0;i<tracks.length;i++)if(tracks[i].enabled && tracks[i].language)return tracks[i].language;
  return '';
}
export function useLocalizationChoice(){
  const snapshot=useLocalization();const {context}=useAppearancePresets();
  const language=snapshot.project?visualLanguage(snapshot.project,snapshot.settings,context.channel,navigator.languages.length?[...navigator.languages]:[navigator.language],snapshot.audioLanguage):null;
  return {...snapshot,language,channel:context.channel};
}
export function useLocalizedVideoRuntime(){
  const video=useVideoRuntime();const {project,language,settings}=useLocalizationChoice();
  const chapters=useMemo(()=>translateChapters(video.chapters,project?.videoId===video.player.videoId?project:null,language,settings.fallback),[video.chapters,video.player.videoId,project,language,settings.fallback]);
  return {...video,chapters};
}
export async function setLanguageSettings(value:LanguageSettings){const safe=validateLanguageSettings(value);await chrome.storage.local.set({[LANGUAGE_KEY]:safe});publish({settings:safe,error:''});}
export function startLocalizationRuntime(){
  publish({project:null,settings:{...defaultLanguageSettings,language:'original'},error:''});
  let disposed=false;let id:string|null|undefined;let revision=0;let languageRevision=0;
  async function load(){const current=getVideoSnapshot().player.videoId;const request=++revision;publish({project:null,loading:Boolean(current),error:''});if(!current)return;
    try{const local=await loadLocalization(current),remote=getPublication().publication;const project=local||(remote?.videoId===current?remote.localization:null);if(!disposed && request===revision && getVideoSnapshot().player.videoId===current)publish({project,loading:false});}
    catch(reason){if(!disposed && request===revision)publish({project:null,error:(reason as Error).message,loading:false});}
  }
  function tick(){const current=getVideoSnapshot().player.videoId;if(current!==id){id=current;void load();}const language=audioLanguage();if(language!==state.audioLanguage)publish({audioLanguage:language});}
  const request=languageRevision;
  void chrome.storage.local.get(LANGUAGE_KEY).then(data=>{if(!disposed && request===languageRevision)publish({settings:data[LANGUAGE_KEY]?validateLanguageSettings(data[LANGUAGE_KEY]):defaultLanguageSettings});}).catch(()=>{if(!disposed && request===languageRevision)publish({settings:{...defaultLanguageSettings,language:'original'},error:'Языковые настройки недоступны. Визуальная локализация временно отключена.'});});
  const changed=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{if(area!=='local')return;if(changes[LANGUAGE_KEY]){languageRevision++;try{publish({settings:changes[LANGUAGE_KEY].newValue?validateLanguageSettings(changes[LANGUAGE_KEY].newValue):defaultLanguageSettings,error:''});}catch{publish({settings:{...defaultLanguageSettings,language:'original'},error:'Некорректные языковые настройки.'});}}if(id && changes[localizationKey(id)])void load();};
  const unsubscribe=subscribeVideoRuntime(tick);chrome.storage.onChanged.addListener(changed);
  const stopPublication=subscribePublicationData(()=>{void load();});
  const audioTimer=window.setInterval(()=>{if(state.settings.syncAudio && state.project)tick();},1000);
  tick();
  return()=>{disposed=true;revision++;languageRevision++;stopPublication();unsubscribe();clearInterval(audioTimer);chrome.storage.onChanged.removeListener(changed);publish({project:null,audioLanguage:'',loading:false,error:''});};
}
