import { getVideo, readPlayer } from './player';

export type AudioTrack = { id:string; label:string; language:string; enabled:boolean };
export type AudioTrackList = EventTarget & { readonly length:number; [index:number]:AudioTrack };
export type TrackSnapshot = { video:HTMLVideoElement|null; subtitles:TextTrack[]; audio:AudioTrack[]; audioList:AudioTrackList|null };

export function readMediaTracks():TrackSnapshot {
  const video=getVideo();
  if(!video||!readPlayer().available)return {video:null,subtitles:[],audio:[],audioList:null};
  const subtitles=Array.from(video.textTracks).filter(track=>track.kind==='subtitles'||track.kind==='captions');
  const audioList=(video as HTMLVideoElement&{audioTracks?:AudioTrackList}).audioTracks??null;
  const audio=audioList?Array.from({length:audioList.length},(_,index)=>audioList[index]):[];
  return {video,subtitles,audio,audioList};
}

export function selectSubtitle(snapshot:TrackSnapshot,track:TextTrack|null) {
  const current=readMediaTracks();
  if(!snapshot.video||snapshot.video!==current.video||(track&&!current.subtitles.includes(track)))throw new Error('Список субтитров изменился. Выбери дорожку ещё раз.');
  const previous=current.subtitles.map(item=>item.mode);
  try { current.subtitles.forEach(item=>{item.mode=item===track?'showing':'disabled';}); }
  catch { current.subtitles.forEach((item,index)=>{try{item.mode=previous[index];}catch{/* Player may have removed this track. */}});throw new Error('Плеер не разрешил переключить субтитры. Используй настройки YouTube.'); }
}

export function selectAudio(snapshot:TrackSnapshot,track:AudioTrack) {
  const current=readMediaTracks();
  if(!snapshot.video||snapshot.video!==current.video||!current.audio.includes(track))throw new Error('Список озвучек изменился. Выбери дорожку ещё раз.');
  const previous=current.audio.map(item=>item.enabled);
  try {
    current.audio.forEach(item=>{item.enabled=item===track;});
    if(!track.enabled)throw new Error();
  } catch {
    current.audio.forEach((item,index)=>{try{item.enabled=previous[index];}catch{/* Player may have removed this track. */}});
    throw new Error('Плеер не разрешил переключить озвучку. Используй настройки YouTube.');
  }
}

export function openNativePlayerSettings() {
  const button=document.querySelector<HTMLButtonElement>('#movie_player .ytp-settings-button');
  if(!button||button.disabled)throw new Error('Настройки плеера пока недоступны. Открой меню шестерёнки в YouTube.');
  button.click();button.focus();
}
