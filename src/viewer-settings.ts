import { useSyncExternalStore } from 'react';
export const PLAYBACK_SETTINGS_KEY = 'yte:playback-settings:v1';
export const hotkeyActions = ['panel','bookmark','note','markA','markB','loop','previousBookmark','nextBookmark','copyLink'] as const;
export type HotkeyAction = typeof hotkeyActions[number];
export interface PlaybackSettings { rememberPosition: boolean; restorePosition: 'ask' | 'auto' | 'off'; hotkeys: boolean; bindings: Record<HotkeyAction,string> }
export const defaultPlaybackSettings: PlaybackSettings = {
  rememberPosition:true,restorePosition:'ask',hotkeys:true,
  bindings:{panel:'Alt+KeyE',bookmark:'Alt+KeyB',note:'Alt+KeyN',markA:'Alt+BracketLeft',markB:'Alt+BracketRight',loop:'Alt+KeyL',previousBookmark:'Alt+Shift+ArrowLeft',nextBookmark:'Alt+Shift+ArrowRight',copyLink:'Alt+KeyC'},
};
export function validatePlaybackSettings(value:unknown): PlaybackSettings {
  if(!value || typeof value!=='object') throw new Error('Некорректные настройки воспроизведения.');
  const data=value as Record<string,unknown>;
  if(typeof data.rememberPosition!=='boolean' || typeof data.hotkeys!=='boolean' || !['ask','auto','off'].includes(String(data.restorePosition)) || !data.bindings || typeof data.bindings!=='object') throw new Error('Некорректные настройки воспроизведения.');
  const used=new Set<string>();const bindings={} as PlaybackSettings['bindings'];
  for(const action of hotkeyActions) {
    const chord=(data.bindings as Record<string,unknown>)[action];
    if(typeof chord!=='string' || chord.length>60 || (chord && (!/^(Ctrl\+)?(Alt\+)?(Shift\+)?(Key[A-Z]|Digit[0-9]|ArrowLeft|ArrowRight|ArrowUp|ArrowDown|BracketLeft|BracketRight|Space|Home|End)$/.test(chord) || !/^(Ctrl|Alt)\+/.test(chord)))) throw new Error('Комбинация должна содержать Ctrl или Alt и обычную клавишу.');
    if(chord && used.has(chord)) throw new Error('Эта комбинация уже назначена другому действию.');
    if(chord) used.add(chord);bindings[action]=chord;
  }
  return {rememberPosition:data.rememberPosition,hotkeys:data.hotkeys,restorePosition:data.restorePosition as PlaybackSettings['restorePosition'],bindings};
}
export function eventChord(event:Pick<KeyboardEvent,'ctrlKey'|'altKey'|'shiftKey'|'metaKey'|'code'>):string {
  if(event.metaKey) return '';
  return `${event.ctrlKey?'Ctrl+':''}${event.altKey?'Alt+':''}${event.shiftKey?'Shift+':''}${event.code}`;
}
export function readableChord(chord:string) { return chord.replace(/Key(?=[A-Z])/g,'').replace('BracketLeft','[').replace('BracketRight',']').replace('ArrowLeft','←').replace('ArrowRight','→') || 'Не назначено'; }
let settings=defaultPlaybackSettings;
let ready=false;
let warning='';
export const playbackSettingsWarning=()=>warning;
export const playbackSettingsReady=()=>ready;
const listeners=new Set<()=>void>();
export const getPlaybackSettings=()=>settings;
export const usePlaybackSettings=()=>useSyncExternalStore(callback=>{listeners.add(callback);return()=>{listeners.delete(callback);};},()=>settings);
export function subscribePlaybackSettings(callback:()=>void) {listeners.add(callback);return()=>{listeners.delete(callback);};}
const notify=()=>listeners.forEach(callback=>callback());
export async function setPlaybackSettings(value:PlaybackSettings) {const safe=validatePlaybackSettings(value);await chrome.storage.local.set({[PLAYBACK_SETTINGS_KEY]:safe});settings=safe;ready=true;warning='';notify();}
export function startPlaybackSettings() {
  let active=true;ready=false;
  function unavailable(){settings={...defaultPlaybackSettings,rememberPosition:false,restorePosition:'off',hotkeys:false};ready=true;warning='Настройки не прочитаны. Запоминание позиции и комбинации временно отключены. Перезагрузи страницу или сохрани настройки заново.';notify();}
  void chrome.storage.local.get(PLAYBACK_SETTINGS_KEY).then(data=>{if(active){if(data[PLAYBACK_SETTINGS_KEY]){try{settings=validatePlaybackSettings(data[PLAYBACK_SETTINGS_KEY]);warning='';}catch{unavailable();return;}}ready=true;notify();}}).catch(()=>{if(active)unavailable();});
  const listener=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{if(area==='local' && changes[PLAYBACK_SETTINGS_KEY]){try{settings=changes[PLAYBACK_SETTINGS_KEY].newValue?validatePlaybackSettings(changes[PLAYBACK_SETTINGS_KEY].newValue):defaultPlaybackSettings;ready=true;warning='';notify();}catch{/*preserve*/}}};
  chrome.storage.onChanged.addListener(listener);return()=>{active=false;chrome.storage.onChanged.removeListener(listener);};
}
