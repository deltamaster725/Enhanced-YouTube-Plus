import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {getVideo,readPlayer} from '../player';
import {videoContentRect} from '../localization';
import type {SiteTheme} from '../site-theme';
import {frameBackground} from '../frame-background';

export function PlayerFrame({frame}:{frame:SiteTheme['frame']}){
  const [target,setTarget]=useState<HTMLElement|null>(null);const [bars,setBars]=useState<{left:number;top:number;width:number;height:number}[]>([]);
  useEffect(()=>{
    if(!frame?.enabled)return;
    let host:HTMLElement|null=null;let stopMeasure=()=>{};let video:HTMLVideoElement|null=null;let parent:HTMLElement|null=null;
    const measure=()=>{
      if(!video||!parent||!readPlayer().available){setBars([]);return;}
      const bounds=parent.getBoundingClientRect(),rect=video.getBoundingClientRect();const sx=bounds.width/(parent.offsetWidth||bounds.width)||1,sy=bounds.height/(parent.offsetHeight||bounds.height)||1;
      const fit=getComputedStyle(video).objectFit;const content=videoContentRect(rect.width/sx,rect.height/sy,video.videoWidth/(video.videoHeight||1),fit==='cover'||fit==='fill'?fit:'contain');
      const width=parent.clientWidth,height=parent.clientHeight;const x=Math.max(0,Math.min(width,(rect.left-bounds.left)/sx-parent.clientLeft+content.left));const y=Math.max(0,Math.min(height,(rect.top-bounds.top)/sy-parent.clientTop+content.top));const right=Math.max(x,Math.min(width,x+content.width)),bottom=Math.max(y,Math.min(height,y+content.height));
      const next=[{left:0,top:0,width,height:y},{left:0,top:bottom,width,height:height-bottom},{left:0,top:y,width:x,height:bottom-y},{left:right,top:y,width:width-right,height:bottom-y}].filter(rect=>rect.width>.5&&rect.height>.5);
      setBars(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
    };
    const locate=()=>{const next=getVideo(),container=document.querySelector<HTMLElement>('#movie_player');if(next===video&&container===parent){measure();return;}stopMeasure();host?.remove();video=next;parent=container;setTarget(null);if(!video||!parent)return;host=document.createElement('yte-player-frame');host.style.cssText='position:absolute;inset:0;z-index:2;pointer-events:none;overflow:hidden;';const root=document.createElement('div');host.attachShadow({mode:'open'}).append(root);parent.append(host);setTarget(root);const observer=new ResizeObserver(measure);observer.observe(video);observer.observe(parent);video.addEventListener('loadedmetadata',measure);video.addEventListener('resize',measure);const observed=video;stopMeasure=()=>{observer.disconnect();observed.removeEventListener('loadedmetadata',measure);observed.removeEventListener('resize',measure);};measure();};
    locate();const timer=window.setInterval(locate,1000);return()=>{clearInterval(timer);stopMeasure();host?.remove();setTarget(null);setBars([]);};
  },[frame?.enabled]);
  return target&&frame?.enabled?createPortal(<>{bars.map((bar,index)=><div key={index} data-frame-bar="" style={{position:'absolute',...bar,...frameBackground(frame),pointerEvents:'none'}}/>)}</>,target):null;
}
