import {readPageChapterSource} from './native-chapters';
import { getModules, subscribeModules } from './modules';
import { useSyncExternalStore } from 'react';
import { chapterKey, loadChapters, type Chapter } from './chapters';
import { readPlayer } from './player';
import {getPublication,subscribePublicationData} from './publication-store';

import {observePageChapterSources} from './page-chapter-observer';
import {NAVIGATION_KEY,validateNavigationSettings} from './navigation-settings';

type Snapshot = { player: ReturnType<typeof readPlayer>; chapters: Chapter[]; source: string; sourceKind?:'local'|'published'|'description'|'native'|'comment';sourceLink?:string; error: string; loading: boolean };
let snapshot: Snapshot = { player: readPlayer(), chapters: [], source: '', error: '', loading: true };
const listeners = new Set<() => void>();
let revision = 0;
let commentsEnabled=true;
function publish(patch: Partial<Snapshot>) { snapshot = { ...snapshot, ...patch }; listeners.forEach(listener => listener()); }
export const useVideoRuntime = () => useSyncExternalStore(callback => { listeners.add(callback); return () => { listeners.delete(callback); }; }, () => snapshot);
export const getVideoSnapshot = () => snapshot;
export function subscribeVideoRuntime(callback: () => void): () => void { listeners.add(callback); return () => { listeners.delete(callback); }; }

export async function refreshChapters() {
  const modules=getModules().settings;
  if(!modules.navigation && !modules.speed){revision++;publish({chapters:[],source:'',sourceKind:undefined,sourceLink:undefined,error:'',loading:false});return;}
  const request = ++revision;
  const id = snapshot.player.videoId;
  if (!id) { publish({ chapters: [], loading: false, source: '',sourceKind:undefined,sourceLink:undefined, error: '' }); return; }
  try {
    const local = await loadChapters(id);
    const remote=getPublication().publication;
    const published=remote?.videoId===id?remote.chapters:null;
    const page=!local&&!published?readPageChapterSource(id,snapshot.player.duration,commentsEnabled):null;
    const doc=local||published||page?.doc;
    if (request !== revision || snapshot.player.videoId !== id) return;
    const next = doc?.chapters ?? [];
    publish({chapters:JSON.stringify(next)===JSON.stringify(snapshot.chapters)?snapshot.chapters:next,sourceKind:local?'local':published?'published':page?.kind,sourceLink:page?.link,source:local?'Локальная разметка':published?'Опубликованная разметка автора':page?.source??'',error:page?.error??'',loading:false});
  } catch (reason) {
    if (request === revision) publish({ chapters: [],source:'',sourceKind:undefined,sourceLink:undefined, error: (reason as Error).message, loading: false });
  }
}

export function startVideoRuntime(): () => void {
  let retries: ReturnType<typeof setTimeout>[] = [];
  let disposed=false,settingsRevision=0;
  const settingsRequest=settingsRevision;void chrome.storage.local.get(NAVIGATION_KEY).then(data=>{if(disposed||settingsRequest!==settingsRevision)return;try{commentsEnabled=data[NAVIGATION_KEY]?validateNavigationSettings(data[NAVIGATION_KEY]).commentChapters!==false:true;}catch{commentsEnabled=true;}void refreshChapters();}).catch(()=>{});
  function scheduleChapters() {
    retries.forEach(clearTimeout); retries=[];
    void refreshChapters();
    const modules=getModules().settings;
    if(modules.navigation || modules.speed)retries=[1000,3000,6000].map(delay=>setTimeout(()=>{void refreshChapters();},delay));
  }
  let needsChapters=getModules().settings.navigation || getModules().settings.speed;
  const unsubscribeModules=subscribeModules(()=>{
    const settings=getModules().settings;const next=settings.navigation || settings.speed;
    if(next!==needsChapters){needsChapters=next;scheduleChapters();}
  });
  const unsubscribePublication=subscribePublicationData(()=>{void refreshChapters();});
  function update() {
    const next = readPlayer();
    const changedVideo = next.videoId !== snapshot.player.videoId;
    if (document.hidden && !changedVideo) return;
    const compare = (player: typeof next) => JSON.stringify({ ...player, time: Math.floor(player.time) });
    if (changedVideo) {
      revision++; retries.forEach(clearTimeout);
      publish({ player: next, chapters: [], source: '',sourceKind:undefined,sourceLink:undefined, error: '', loading: true });
      scheduleChapters();
    } else {
      const durationChanged=next.duration!==snapshot.player.duration;
      const becameAvailable=next.available&&!snapshot.player.available;
      if (compare(next) !== compare(snapshot.player)) publish({ player: next });
      if (needsChapters&&(durationChanged||becameAvailable))void refreshChapters();
    }
  }
  const storageListener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if(area==='local'&&changes[NAVIGATION_KEY]){settingsRevision++;try{commentsEnabled=changes[NAVIGATION_KEY].newValue?validateNavigationSettings(changes[NAVIGATION_KEY].newValue).commentChapters!==false:true;}catch{/* Keep the last valid choice. */}void refreshChapters();}
    if (area === 'local' && snapshot.player.videoId && changes[chapterKey(snapshot.player.videoId)]) void refreshChapters();
  };
  const stopSources=observePageChapterSources(()=>{if(needsChapters&&snapshot.player.videoId&&!document.hidden&&snapshot.sourceKind!=='local'&&snapshot.sourceKind!=='published')void refreshChapters();});
  const visible=()=>{update();if(!document.hidden&&needsChapters)void refreshChapters();};
  const timer = window.setInterval(update, 500);
  document.addEventListener('yt-navigate-finish', update);
  document.addEventListener('visibilitychange', visible);
  const mediaEvents = ['timeupdate', 'seeking', 'seeked', 'loadedmetadata', 'durationchange', 'ratechange', 'play', 'pause'];
  mediaEvents.forEach(event => document.addEventListener(event, update, true));
  chrome.storage.onChanged.addListener(storageListener);
  update(); scheduleChapters();
  return () => {
    disposed=true;stopSources();unsubscribePublication();unsubscribeModules(); revision++; clearInterval(timer); retries.forEach(clearTimeout);
    document.removeEventListener('yt-navigate-finish', update);
    document.removeEventListener('visibilitychange', visible);
    mediaEvents.forEach(event => document.removeEventListener(event, update, true));
    chrome.storage.onChanged.removeListener(storageListener);
  };
}
