import { useSyncExternalStore } from 'react';
import { getVideo, readPlayer, seekTo } from './player';
import { getVideoSnapshot, subscribeVideoRuntime } from './video-runtime';
import { eventChord, getPlaybackSettings, hotkeyActions, playbackSettingsReady, subscribePlaybackSettings, type HotkeyAction } from './viewer-settings';
import { resolveSpeed, speedKey, validateSpeedConfig, type SpeedConfig } from './speed-rules';
import type { SavedPosition } from './types';
import { hasExplicitTime, isSavedPosition, positionKey } from './positions';

let serviceState:{resume:SavedPosition|null;error:string}={resume:null,error:''};
const listeners=new Set<()=>void>();
function publish(patch:Partial<typeof serviceState>){serviceState={...serviceState,...patch};listeners.forEach(callback=>callback());}
export const usePlaybackServices=()=>useSyncExternalStore(callback=>{listeners.add(callback);return()=>{listeners.delete(callback);};},()=>serviceState);
export function dismissResume(){publish({resume:null});}
export function resumeSavedPosition(){const saved=serviceState.resume;const player=readPlayer();if(saved && saved.videoId===player.videoId && player.available && saved.time<player.duration && seekTo(saved.time)){dismissResume();return true;}return false;}

export function startPlaybackServices(onAction:(action:HotkeyAction)=>boolean|void, modules={position:true,speed:true,hotkeys:true}):()=>void {
  let disposed=false;
  let generation=0;
  let id:string|null=null;
  let lastGood:SavedPosition|null=null;
  let lastWrite=0;
  let observed=false;
  let userSeek=false;
  let loaded=false;
  let candidate:SavedPosition|null=null;
  let offerChecked=false;
  let config:SpeedConfig|null=null;
  let configGeneration=0;
  let rateVideo:HTMLVideoElement|null=null;
  let baseRate=1;
  let applied:number|null=null;
  let decisionSignature='';
  let manualScope:string|null=null;
  function restoreRate(){
    if(rateVideo && applied!==null && rateVideo.playbackRate===applied){try{rateVideo.playbackRate=baseRate;}catch{/* no usable video */}}
    applied=null;decisionSignature='';manualScope=null;
  }
  function savePosition(force=false){
    if(!modules.position || !playbackSettingsReady() || !getPlaybackSettings().rememberPosition || !loaded || !observed || !lastGood || serviceState.resume?.videoId===lastGood.videoId || (!force && Date.now()-lastWrite<5000)) return;
    lastWrite=Date.now();const saved=lastGood;
    void chrome.storage.local.set({[positionKey(saved.videoId)]:saved}).catch(()=>{if(!disposed)publish({error:'Не удалось сохранить позицию просмотра.'});});
  }
  async function readSpeed(videoId:string){
    const request=++configGeneration;
    try{const data=(await chrome.storage.local.get(speedKey(videoId)))[speedKey(videoId)];
      if(disposed || request!==configGeneration || id!==videoId)return;
      const next=data?validateSpeedConfig(data):null;
      if(JSON.stringify(next)!==JSON.stringify(config)){config=next;decisionSignature='';manualScope=null;}
      updateSpeed();
    }catch{if(!disposed)publish({error:'Не удалось прочитать правила скорости.'});}
  }
  function updateSpeed(){
    if(disposed || !modules.speed)return;
    const {chapters}=getVideoSnapshot();const player=readPlayer();const video=getVideo();
    if(!player.available || player.videoId!==id || !video){decisionSignature='';return;}
    if(rateVideo!==video){restoreRate();rateVideo=video;baseRate=video.playbackRate;}
    const target=resolveSpeed(config,chapters,player.time,player.duration);
    const signature=target?`${target.key}:${target.rate}`:'$none';
    if(signature===decisionSignature)return;
    decisionSignature=signature;
    if(!target){restoreRate();decisionSignature=signature;return;}
    if(manualScope===target.key)return;
    try{applied=target.rate;video.playbackRate=target.rate;}catch{applied=null;publish({error:'Плеер не принял выбранную скорость.'});}
  }
  function tick(){
    if(disposed)return;
    const player=readPlayer();
    if(player.videoId!==id){
      savePosition(true);restoreRate();rateVideo=null;config=null;generation++;const request=generation;
      id=player.videoId;lastGood=null;lastWrite=0;observed=false;userSeek=false;loaded=false;candidate=null;offerChecked=false;if(modules.position)publish({resume:null,error:''});
      if(id){const videoId=id;if(modules.position)void chrome.storage.local.get(positionKey(videoId)).then(data=>{
        if(disposed || request!==generation || videoId!==id)return;
        const saved=data[positionKey(videoId)];candidate=isSavedPosition(saved)?saved:null;loaded=true;tick();
      }).catch(()=>{if(request===generation){loaded=true;}});if(modules.speed)void readSpeed(videoId);}
    }
    const settings=getPlaybackSettings();
    if(modules.position && (!settings.rememberPosition || settings.restorePosition==='off')){if(serviceState.resume)publish({resume:null});}
    if(player.available && player.videoId===id){
      if(modules.position && serviceState.resume && player.time>serviceState.resume.time+5)dismissResume();
      if(modules.position && loaded && playbackSettingsReady() && !offerChecked){
        offerChecked=true;
        if(settings.rememberPosition && settings.restorePosition!=='off' && candidate && candidate.videoId===id && candidate.time>=5 && candidate.time<player.duration-10 && player.time<5 && !userSeek && !hasExplicitTime(location.href)){
          if(settings.restorePosition==='auto')seekTo(candidate.time);else publish({resume:candidate});
        }
      }
      if(!player.paused && player.time>0)observed=true;
      if(observed){lastGood={videoId:id!,time:Math.min(player.duration,Math.max(0,player.time)),duration:player.duration,updatedAt:Date.now()};savePosition();}
    }
    updateSpeed();
  }
  function seeking(){const player=readPlayer();if(player.available && player.videoId===id){observed=true;if(loaded || player.time>2){userSeek=true;if(serviceState.resume)dismissResume();}}tick();}
  function pause(){tick();savePosition(true);}
  function rateChanged(){
    const player=readPlayer();const video=getVideo();
    if(!player.available || !video || video!==rateVideo || video.playbackRate===applied)return;
    baseRate=video.playbackRate;
    manualScope=resolveSpeed(config,getVideoSnapshot().chapters,player.time,player.duration)?.key??null;
    applied=null;
  }
  function keydown(event:KeyboardEvent){
    if(event.defaultPrevented || event.repeat || !playbackSettingsReady() || !getPlaybackSettings().hotkeys)return;
    if(event.composedPath().some(target=>target instanceof HTMLElement && (target.isContentEditable || target.matches('input,textarea,select,[role="textbox"]'))))return;
    const chord=eventChord(event);const action=hotkeyActions.find(action=>getPlaybackSettings().bindings[action]===chord && chord!=='');
    if(!action || !readPlayer().videoId)return;
    if(onAction(action)===false)return;
    event.preventDefault();event.stopImmediatePropagation();
  }
  const storageListener=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{if(modules.speed && area==='local' && id && changes[speedKey(id)])void readSpeed(id);};
  const needsPlayer=modules.position || modules.speed;
  const unsubscribe=needsPlayer?subscribeVideoRuntime(tick):()=>{};
  const unsubscribeSettings=needsPlayer?subscribePlaybackSettings(tick):()=>{};
  if(modules.position)document.addEventListener('seeking',seeking,true);
  if(modules.position)document.addEventListener('pause',pause,true);
  if(needsPlayer)document.addEventListener('timeupdate',tick,true);
  if(modules.speed)document.addEventListener('ratechange',rateChanged,true);
  if(modules.position)document.addEventListener('visibilitychange',pause);
  if(modules.position)window.addEventListener('pagehide',pause);
  if(modules.hotkeys)window.addEventListener('keydown',keydown,true);
  if(modules.speed)chrome.storage.onChanged.addListener(storageListener);
  if(needsPlayer)tick();
  return()=>{savePosition(true);if(modules.position)publish({resume:null});disposed=true;generation++;configGeneration++;restoreRate();unsubscribe();unsubscribeSettings();document.removeEventListener('seeking',seeking,true);document.removeEventListener('pause',pause,true);document.removeEventListener('timeupdate',tick,true);document.removeEventListener('ratechange',rateChanged,true);document.removeEventListener('visibilitychange',pause);window.removeEventListener('pagehide',pause);window.removeEventListener('keydown',keydown,true);chrome.storage.onChanged.removeListener(storageListener);};
}
