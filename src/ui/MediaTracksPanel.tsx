import {t} from '../interface-locale';
import { useEffect, useState } from 'react';
import { openNativePlayerSettings, readMediaTracks, selectAudio, selectSubtitle } from '../media-tracks';
import { subscribeVideoRuntime } from '../video-runtime';
import { MediaLanguagePreferences } from './MediaLanguagePreferences';
import { useModules } from '../modules';

function TrackControls(){
  const {settings:modules}=useModules();
  const [snapshot,setSnapshot]=useState(readMediaTracks);
  const [error,setError]=useState('');
  useEffect(()=>{
    let stopTracks=()=>{};let signature='';let disposed=false;
    const refresh=()=>{
      if(disposed)return;
      const next=readMediaTracks();
      const key=JSON.stringify([next.subtitles.map(track=>[track.id,track.label,track.language,track.mode]),next.audio.map(track=>[track.id,track.label,track.language,track.enabled])]);
      setSnapshot(previous=>{
        if(previous.video===next.video&&previous.audioList===next.audioList&&signature===key&&previous.subtitles.every((track,index)=>track===next.subtitles[index])&&previous.audio.every((track,index)=>track===next.audio[index]))return previous;
        signature=key;return next;
      });
    };
    let video:HTMLVideoElement|null|undefined;let audio:ReturnType<typeof readMediaTracks>['audioList'];
    const locate=()=>{
      const next=readMediaTracks();
      if(next.video!==video||next.audioList!==audio){
        stopTracks();video=next.video;audio=next.audioList;
        const lists=[next.video?.textTracks,next.audioList].filter((list):list is NonNullable<typeof list>=>Boolean(list));
        const events=['addtrack','removetrack','change'];
        lists.forEach(list=>events.forEach(event=>list.addEventListener(event,refresh)));
        stopTracks=()=>lists.forEach(list=>events.forEach(event=>list.removeEventListener(event,refresh)));
      }
      refresh();
    };
    locate();const stopRuntime=subscribeVideoRuntime(locate);
    return()=>{disposed=true;stopTracks();stopRuntime();};
  },[]);
  function change(action:()=>void){setError('');try{action();setSnapshot(readMediaTracks());}catch(reason){setError((reason as Error).message);}}
  const subtitle=snapshot.subtitles.findIndex(track=>track.mode==='showing');
  const audio=snapshot.audio.findIndex(track=>track.enabled);
  const label=(track:{label:string;language:string},index:number)=>track.label||track.language||t("Дорожка {value0}",{value0:String(index+1)});
  return <div aria-label={t("Субтитры и озвучка")}>
    {snapshot.subtitles.length?<><label className="appearance-field" htmlFor="native-subtitle-language">{t("Субтитры")}</label><select id="native-subtitle-language" value={subtitle<0?'off':String(subtitle)} onChange={event=>change(()=>selectSubtitle(snapshot,event.target.value==='off'?null:snapshot.subtitles[Number(event.target.value)]))}><option value="off">{t("Выключены")}</option>{snapshot.subtitles.map((track,index)=><option key={index} value={index}>{label(track,index)}{track.language&&track.label?` · ${track.language}`:''}</option>)}</select></>:<p className="helper">{t("YouTube не передаёт список субтитров через браузер. Выбери их в настройках плеера.")}</p>}
    {snapshot.audio.length?<><label className="appearance-field" htmlFor="native-audio-language">{t("Озвучка")}</label><select id="native-audio-language" value={audio<0?'':String(audio)} onChange={event=>change(()=>selectAudio(snapshot,snapshot.audio[Number(event.target.value)]))}>{audio<0&&<option value="" disabled>{t("Выбери дорожку")}</option>}{snapshot.audio.map((track,index)=><option key={index} value={index}>{label(track,index)}{track.language&&track.label?` · ${track.language}`:''}</option>)}</select></>:<p className="helper">{t("Список озвучек недоступен через браузер. Доступные дорожки можно выбрать в YouTube.")}</p>}
    <button className="secondary-button" onClick={()=>change(openNativePlayerSettings)}>{t("Настройки плеера YouTube")}</button>
    <p className="helper">{t("Экранный перевод, субтитры и озвучка выбираются независимо. Эти списки показывают только дорожки, которые плеер передал браузеру.")}</p>
    {modules.localization&&<MediaLanguagePreferences available={[...snapshot.audio,...snapshot.subtitles].map(track=>track.language)}/>}
    {error&&<p className="error" role="alert">{t(error)}</p>}
  </div>;
}

export function MediaTracksPanel(){
  const [open,setOpen]=useState(false);
  return <details onToggle={event=>setOpen(event.currentTarget.open)}><summary>{t("Субтитры и озвучка")}</summary>{open&&<TrackControls/>}</details>;
}
