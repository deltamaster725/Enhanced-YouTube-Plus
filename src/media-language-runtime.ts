import { useEffect } from 'react';
import { defaultMediaLanguages, matchLanguage, type LanguageSettings } from './localization';
import { readMediaTracks, selectAudio, selectSubtitle, type TrackSnapshot } from './media-tracks';
import { subscribeVideoRuntime } from './video-runtime';

export function useMediaLanguagePreferences(settings:LanguageSettings,channel:string|null){
  const media=settings.media??defaultMediaLanguages;
  const audio=channel?media.channels[channel]?.audio??media.audio:media.audio;
  const subtitles=channel?media.channels[channel]?.subtitles??media.subtitles:media.subtitles;
  useEffect(()=>{
    if(audio==='player'&&subtitles==='player')return;
    let disposed=false;let previous:TrackSnapshot|null=null;let signature='';let stopTracks=()=>{};
    const refresh=()=>{
      if(disposed)return;
      const next=readMediaTracks();
      const key=JSON.stringify([next.audio.map(track=>[track.id,track.language]),next.subtitles.map(track=>[track.id,track.language])]);
      if(previous?.video===next.video&&previous.audioList===next.audioList&&signature===key&&previous.audio.every((track,index)=>track===next.audio[index])&&previous.subtitles.every((track,index)=>track===next.subtitles[index]))return;
      stopTracks();previous=next;signature=key;
      const lists=[next.video?.textTracks,next.audioList].filter((list):list is NonNullable<typeof list>=>Boolean(list));
      lists.forEach(list=>{list.addEventListener('addtrack',refresh);list.addEventListener('removetrack',refresh);});
      stopTracks=()=>lists.forEach(list=>{list.removeEventListener('addtrack',refresh);list.removeEventListener('removetrack',refresh);});
      if(!next.video)return;
      // Apply once to each available list. A subsequent manual player choice wins
      // until the video, available tracks, or saved preference changes.
      if(audio!=='player'){
        const language=matchLanguage(audio,next.audio.map(track=>track.language));const track=next.audio.find(track=>track.language===language);
        if(track)try{selectAudio(next,track);}catch{/* Native controls remain available. */}
      }
      if(subtitles==='off'){try{selectSubtitle(next,null);}catch{/* Native controls remain available. */}}
      else if(subtitles!=='player'){
        const language=matchLanguage(subtitles,next.subtitles.map(track=>track.language));const track=next.subtitles.find(track=>track.language===language);
        if(track)try{selectSubtitle(next,track);}catch{/* Native controls remain available. */}
      }
    };
    refresh();const stop=subscribeVideoRuntime(refresh);
    return()=>{disposed=true;stop();stopTracks();};
  },[audio,subtitles,channel]);
}
