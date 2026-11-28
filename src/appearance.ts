import { canonicalChannel, emptyLibrary, PRESETS_KEY, resolveAppearanceRule, validatePresetLibrary, type PresetLibrary } from './appearance-presets';
import { useSyncExternalStore } from 'react';
import {luminance,nativeColorScheme,contrastRatio,readableText} from './colors';
import { APPEARANCE_KEY, defaultAppearance,standardAppearance,validateAppearance, type Appearance } from './appearance-model';
import {visualEffectStyles} from './visual-effect-styles';
import {restoreStandardAppearance} from './appearance-recovery-client';
export * from './appearance-model';

let base = defaultAppearance;
let current = defaultAppearance;
let library = emptyLibrary;
let manualVideo: string | null = null;
let context: {videoId: string | null; channel: string | null} = {videoId:null,channel:null};
let presetState = {library, context, rule: resolveAppearanceRule(library,null,null), manual: false, error: ''};
const subscribers = new Set<() => void>();
const notify = () => subscribers.forEach(callback => callback());
export const getAppearance = () => current;
export function subscribeAppearance(callback: () => void) { subscribers.add(callback); return () => { subscribers.delete(callback); }; }
export const useAppearance = () => useSyncExternalStore(callback => { subscribers.add(callback); return () => { subscribers.delete(callback); }; }, () => current);
export const useAppearancePresets = () => useSyncExternalStore(callback => { subscribers.add(callback); return () => { subscribers.delete(callback); }; }, () => presetState);
function readContext() {
  if(typeof location==='undefined' || location.hostname!=='www.youtube.com' || location.pathname!=='/watch')return {videoId:null,channel:null};
  const id=new URL(location.href).searchParams.get('v');
  const videoId=id && /^[\w-]{11}$/.test(id)?id:null;
  const pageId=document.querySelector('ytd-watch-flexy[video-id]')?.getAttribute('video-id');
  let channel: string | null=null;
  if(videoId && (!pageId || pageId===videoId)){
    for(const anchor of document.querySelectorAll<HTMLAnchorElement>('ytd-video-owner-renderer a[href], ytd-watch-metadata #owner a[href]')){
      try{const url=new URL(anchor.href);if(url.origin===location.origin){channel=canonicalChannel(decodeURIComponent(url.pathname));if(channel)break;}}catch{/* malformed author link */}
    }
  }
  return {videoId,channel};
}
function recompute(error=presetState.error) {
  const next=readContext();
  if(next.videoId!==context.videoId)manualVideo=null;
  context=next;
  const rule=resolveAppearanceRule(library,context.videoId,context.channel);
  const manual=Boolean(manualVideo && manualVideo===context.videoId);
  const selected=!manual && rule?library.presets.find(item=>item.id===rule.presetId):null;
  current=selected?.appearance ?? base;
  presetState={library,context,rule,manual,error};
  notify();
}
export async function resetAppearance(){
  const result=await restoreStandardAppearance();base=result.appearance;manualVideo=null;
  const data=await chrome.storage.local.get(PRESETS_KEY);try{library=data[PRESETS_KEY]?validatePresetLibrary(data[PRESETS_KEY]):emptyLibrary;}catch{library={...emptyLibrary,enabled:false};}recompute('');return result;
}
export function resumeAppearanceRules(){manualVideo=null;recompute();}
export async function setPresetLibrary(value: PresetLibrary) {
  const safe=validatePresetLibrary(value);
  await chrome.storage.local.set({[PRESETS_KEY]:safe});library=safe;manualVideo=null;recompute('');
}
export async function setAppearance(value: Appearance) {
  const safe = validateAppearance(value); await chrome.storage.local.set({ [APPEARANCE_KEY]: safe });
  base=safe;manualVideo=readContext().videoId;recompute();
}
export function startAppearance() {
  let active = true;let baseRevision=0;let libraryRevision=0;
  void chrome.storage.local.get([APPEARANCE_KEY,PRESETS_KEY]).then(data=>{
    if(!active)return;
    let error='';
    if(baseRevision===0){try{base=data[APPEARANCE_KEY]?validateAppearance(data[APPEARANCE_KEY]):defaultAppearance;}catch{base=defaultAppearance;error='Не удалось прочитать оформление.';}}
    if(libraryRevision===0){try{library=data[PRESETS_KEY]?validatePresetLibrary(data[PRESETS_KEY]):emptyLibrary;}catch{library=emptyLibrary;error+=' Не удалось прочитать пресеты.';}}
    recompute(error.trim());
  }).catch(()=>{if(active)recompute('Хранилище оформления недоступно.');});
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if(area!=='local' || (!changes[APPEARANCE_KEY] && !changes[PRESETS_KEY]))return;
    if(changes[APPEARANCE_KEY])baseRevision++;
    if(changes[PRESETS_KEY])libraryRevision++;
    try{
      if(changes[APPEARANCE_KEY]){base=changes[APPEARANCE_KEY].newValue?validateAppearance(changes[APPEARANCE_KEY].newValue):defaultAppearance;manualVideo=readContext().videoId;}
      if(changes[PRESETS_KEY]){library=changes[PRESETS_KEY].newValue?validatePresetLibrary(changes[PRESETS_KEY].newValue):emptyLibrary;manualVideo=null;}
      recompute('');
    }catch{recompute('Некорректные настройки. Сохранено последнее рабочее оформление.');}
  };
  function updateContext(){const next=readContext();if(next.videoId!==context.videoId || next.channel!==context.channel)recompute();}
  chrome.storage.onChanged.addListener(listener);
  const timer=window.setInterval(updateContext,1000);
  document.addEventListener('yt-navigate-finish',updateContext);
  return () => { active = false; clearInterval(timer);document.removeEventListener('yt-navigate-finish',updateContext);chrome.storage.onChanged.removeListener(listener); };
}

export function skinStyles(appearance: Appearance): string {
  const { skin } = appearance; const c=skin.colors;const l={...skin.layout,scale:skin.site?.enabled?skin.site.uiScale:skin.layout.scale};
  if (!appearance.enabled) return '';
  const launcherText=contrastRatio(c.text,c.surface)>=4.5?c.text:readableText(c.surface);
  const assets = Object.entries(skin.assets ?? {}).map(([slot, url]) => `--yte-asset-${slot}:url("${url}");`).join('');
  const effects=skin.site?.enabled?{surfaceOpacity:skin.site.surfaceOpacity,blur:skin.site.blur}:skin.effects;
  return `:host { color-scheme:${nativeColorScheme(c.background)};--yte-accent:${c.accent};--yte-surface:${c.surface};--yte-text:${c.text};--yte-muted:${c.muted};--yte-radius:${l.radius}px;--yte-row:${l.rowHeight}px;--yte-control:${l.controlSize}px;--yte-track:${l.timelineHeight}px;${assets} }
    .enhance{color-scheme:${nativeColorScheme(c.background)};color:${c.text};zoom:${l.scale};${l.side === 'left' ? 'left:24px;right:auto;' : ''}}
    .launcher{background:${c.surface};color:${launcherText};border-color:color-mix(in srgb,${launcherText} 35%,transparent)}
    :is(.enhance,.editor-page) :is(select,textarea,input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=button],[type=submit])){background:${c.surface};color:${c.text};border-color:color-mix(in srgb,${c.text} 22%,transparent)}
    :is(.enhance,.editor-page) input::file-selector-button{background:${c.surface};color:${c.text};border:1px solid color-mix(in srgb,${c.text} 30%,transparent);border-radius:6px;padding:5px 8px;cursor:pointer}
    .pt-menu,.pt-tools{zoom:${l.scale}}.pt-segment span{font-size:${11 * l.scale}px}
    .panel{width:${l.panelWidth}px;background:${c.surface};background-image:var(--yte-asset-panel,none);background-size:cover;border-radius:${l.radius}px;color:${c.text}}
    ${effects?`.panel,.pt-menu{background-color:${appearance.reduceEffects?c.surface:`color-mix(in srgb,${c.surface} ${effects.surfaceOpacity*100}%,transparent)`};backdrop-filter:${appearance.reduceEffects?'none':`blur(${effects.blur}px)`}}`:''}
    ${appearance.workspace?.compact ? '.header{padding:10px 12px}.content{padding:12px 12px 0}.panel{box-shadow:0 6px 24px #0005}' : ''}
    .primary-button{background:${c.accent};color:${luminance(c.accent) > .179 ? '#10131a' : '#ffffff'}}
    .accent,.text-button,.timestamp,.focus-back,.chapter-focus{color:${c.accent}}
    .chapter-row{min-height:${l.rowHeight}px}.icon-button{width:${l.controlSize}px!important;height:${l.controlSize}px!important}
    .helper,.video-title,.timeline-hint{color:${c.muted}}.chapter-title{color:${c.text}}
    .chapter-node.current>.chapter-row{box-shadow:inset 2px 0 ${c.accent};background:color-mix(in srgb,${c.accent} 10%,transparent)}
    .timeline-segment.segment-current,.focus-timeline.is-focused{border-color:${c.accent}}
    input[type=range],input[type=checkbox]{accent-color:${c.accent}}
    ${skin.assets?.bookmark ? '.icon-button[aria-label="Сохранить момент"]{background:var(--yte-asset-bookmark) center/contain no-repeat}.icon-button[aria-label="Сохранить момент"] svg{visibility:hidden}' : ''}
    ${skin.assets?.close ? '.icon-button[aria-label="Свернуть панель"]{background:var(--yte-asset-close) center/contain no-repeat}.icon-button[aria-label="Свернуть панель"] svg{visibility:hidden}' : ''}
    ${skin.assets?.zoom ? '.chapter-focus{background:var(--yte-asset-zoom) center/contain no-repeat;font-size:0}' : ''}
    ${skin.assets?.chevron ? '.tree-toggle{background:var(--yte-asset-chevron) center/contain no-repeat;font-size:0}.tree-toggle[aria-expanded=true]{transform:rotate(90deg)}' : ''}
    ${visualEffectStyles(appearance)}
    ${skin.css ?? ''}
    ${appearance.reduceEffects ? '*{animation:none!important;transition:none!important;backdrop-filter:none!important}' : ''}`;
}
