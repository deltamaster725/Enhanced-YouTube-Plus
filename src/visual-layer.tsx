import {t} from './interface-locale';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { getVideo, readPlayer } from './player';
import { useVideoRuntime } from './video-runtime';
import { startLocalizationRuntime, useLocalizationChoice } from './localization-runtime';
import { elementVariant,videoContentRect } from './localization';
import { VisualElements } from './ui/VisualElements';
import {useMediaLanguagePreferences} from './media-language-runtime';
import {useVisualNotes} from './ui/useVisualNotes';
import {VisualNote} from './ui/VisualNote';
import {fitVideoBesideNotes,noteRegions} from './visual-note-layout';

export function VisualLayer(){
  useEffect(()=>startLocalizationRuntime(),[]);
  const {project,language,settings,channel}=useLocalizationChoice();const {player}=useVideoRuntime();
  const {preferences,dismiss}=useVisualNotes(player.videoId);
  useMediaLanguagePreferences(settings,channel);
  const [target,setTarget]=useState<HTMLElement|null>(null);const [video,setVideo]=useState<HTMLVideoElement|null>(null);
  const [geometry,setGeometry]=useState({left:0,top:0,width:0,height:0});
  const [clock,setClock]=useState({time:0,available:false});
  const visible=preferences.enabled&&project&&project.videoId===player.videoId&&language&&clock.available?project.elements.filter(item=>clock.time>=item.start&&clock.time<item.end&&!preferences.dismissed.includes(item.id)&&elementVariant(item,language,project,settings.fallback)):[];
  const left=visible.some(item=>item.placement==='left'),right=visible.some(item=>item.placement==='right');
  const [regions,setRegions]=useState({left:0,right:0});
  useEffect(()=>{const parent=video?.closest<HTMLElement>('#movie_player');if(!video||!parent||(!left&&!right))return;const measure=()=>setRegions(noteRegions(parent.clientWidth,left,right));const observer=new ResizeObserver(measure);observer.observe(parent);measure();const restore=fitVideoBesideNotes(video,parent,left,right);return()=>{observer.disconnect();restore();setRegions({left:0,right:0});};},[video,left,right]);
  useEffect(()=>{
    if(!project || !language || !project.elements.length || !player.videoId)return;
    let host:HTMLElement|null=null;
    const locate=()=>{const next=getVideo();const parent=document.querySelector<HTMLElement>('#movie_player');if(!next||!parent)return;
      if(host?.parentElement!==parent){host?.remove();host=document.createElement('yte-visual-layer');host.style.cssText='position:absolute;inset:0;display:block;pointer-events:none;z-index:25;overflow:hidden;';const shadow=host.attachShadow({mode:'open'});const node=document.createElement('div');shadow.append(node);parent.append(host);setTarget(node);}
      setVideo(previous=>previous===next?previous:next);
    };
    locate();const timer=setInterval(locate,1000);
    return()=>{clearInterval(timer);host?.remove();setTarget(null);setVideo(null);};
  },[project?.videoId,Boolean(project?.elements.length),language,player.videoId]);
  useEffect(()=>{
    if(!video || !project)return;
    const parent=document.querySelector<HTMLElement>('#movie_player');if(!parent)return;
    let frame=0;let signature='';
    const measure=()=>{const rect=video.getBoundingClientRect();const origin=parent.getBoundingClientRect();const sx=origin.width/(parent.offsetWidth||origin.width)||1;const sy=origin.height/(parent.offsetHeight||origin.height)||1;const fit=getComputedStyle(video).objectFit;const content=videoContentRect(rect.width/sx,rect.height/sy,video.videoWidth&&video.videoHeight?video.videoWidth/video.videoHeight:project.aspect,fit==='cover'||fit==='fill'?fit:'contain');setGeometry({left:(rect.left-origin.left)/sx-parent.clientLeft+content.left,top:(rect.top-origin.top)/sy-parent.clientTop+content.top,width:content.width,height:content.height});};
    const update=()=>{const state=readPlayer();const available=state.available && !video.seeking && state.videoId===project.videoId && getVideo()===video;const active=available?project.elements.filter(item=>state.time>=item.start&&state.time<item.end).map(item=>item.id).join('|'):'';const next=`${available}:${active}`;if(next!==signature){signature=next;setClock({time:state.time,available});}if(available&&!video.paused&&!frame)frame=requestAnimationFrame(()=>{frame=0;update();});};
    const media=['timeupdate','seeking','seeked','play','pause','ended','loadedmetadata','durationchange'];
    media.forEach(event=>video.addEventListener(event,update));video.addEventListener('loadedmetadata',measure);video.addEventListener('resize',measure);
    const resize=new ResizeObserver(measure);resize.observe(video);resize.observe(parent);
    const ads=new MutationObserver(update);ads.observe(parent,{attributes:true,attributeFilter:['class']});
    measure();update();
    return()=>{cancelAnimationFrame(frame);resize.disconnect();ads.disconnect();media.forEach(event=>video.removeEventListener(event,update));video.removeEventListener('loadedmetadata',measure);video.removeEventListener('resize',measure);};
  },[video,project,player.videoId]);
  const overlay=project?{...project,elements:visible.filter(item=>!item.placement||item.placement==='overlay')}:null;
  return target && project && project.videoId===player.videoId && language && clock.available && geometry.width>0?createPortal(<>
    <div data-ui="visual-localization" lang={language} style={{position:'absolute',...geometry,pointerEvents:'none'}}><VisualElements project={overlay!} language={language} time={clock.time} height={geometry.height} fallback={settings.fallback} onDismiss={id=>void dismiss(id)}/></div>
    {(['left','right'] as const).map(side=>regions[side]>0&&<aside key={side} data-note-side={side} aria-label={side==='left'?t('Пояснения слева от видео'):t('Пояснения справа от видео')} lang={language} style={{position:'absolute',[side]:0,top:8,bottom:76,width:regions[side],overflow:'auto',boxSizing:'border-box',padding:6,pointerEvents:'auto',display:'flex',flexDirection:'column',gap:8}}>{visible.filter(item=>item.placement===side).map(item=><VisualNote key={item.id} item={item} project={project} language={language} fallback={settings.fallback} height={geometry.height} side onDismiss={()=>void dismiss(item.id)}/>)}</aside>)}
  </>,target):null;
}