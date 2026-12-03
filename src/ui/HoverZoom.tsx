import {t} from '../interface-locale';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
import {timelineSegments,type ChapterRange} from '../chapters';
import {seekTo} from '../player';
import {formatTime} from '../time';
import {useNativeFramePreview} from './useNativeFramePreview';

export function useLowerZoomLayer(enabled:boolean){
 const [target,setTarget]=useState<HTMLElement|null>(null);const [position,setPosition]=useState<CSSProperties>({});
 useEffect(()=>{
  if(!enabled)return;const host=document.createElement('yte-lower-zoom');host.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:80;';const node=document.createElement('div');host.attachShadow({mode:'open'}).append(node);
  let chrome:HTMLElement|null=null,observed:HTMLElement|null=null,original='',priority='',applied='',base='';
  const restore=()=>{if(chrome&&chrome.style.getPropertyValue('transform')===applied&&chrome.style.getPropertyPriority('transform')==='important'){if(original)chrome.style.setProperty('transform',original,priority);else chrome.style.removeProperty('transform');}chrome=null;};
  const observer=new ResizeObserver(()=>measure());
  function measure(){const player=document.querySelector<HTMLElement>('#movie_player');if(!player)return;const fullscreen=document.fullscreenElement,parent=fullscreen??document.body;if(host.parentElement!==parent)parent.append(host);const controls=player.querySelector<HTMLElement>('.ytp-chrome-bottom');if(observed!==controls){if(observed)observer.unobserve(observed);observed=controls;if(observed)observer.observe(observed);}
   const rect=player.getBoundingClientRect();if(rect.bottom<=0||rect.top>=innerHeight){restore();setPosition({display:'none'});return;}
   const reserve=Boolean(controls&&(fullscreen||rect.bottom+110>innerHeight));
   if(reserve&&controls){if(chrome!==controls){restore();chrome=controls;original=chrome.style.getPropertyValue('transform');priority=chrome.style.getPropertyPriority('transform');base=getComputedStyle(chrome).transform;}else if(chrome.style.getPropertyValue('transform')!==applied||chrome.style.getPropertyPriority('transform')!=='important'){original=chrome.style.getPropertyValue('transform');priority=chrome.style.getPropertyPriority('transform');base=getComputedStyle(chrome).transform;}
    const sy=rect.height/(player.offsetHeight||rect.height)||1,space=Math.min(110,Math.max(0,rect.height-controls.getBoundingClientRect().height-12))/sy;applied=((base==='none'?'':base)+' translateY(-'+space+'px)').trim();if(chrome!.style.getPropertyValue('transform')!==applied)chrome!.style.setProperty('transform',applied,'important');applied=chrome!.style.getPropertyValue('transform');
   }else if(chrome)restore();
   const top=(reserve&&controls?controls.getBoundingClientRect().bottom:rect.bottom)+6,left=Math.max(8,rect.left+12),right=Math.min(innerWidth-8,rect.right-12);
   const next:CSSProperties={position:'fixed',left,top,width:Math.max(1,right-left),maxHeight:Math.max(0,innerHeight-top-8),boxSizing:'border-box',overflowY:'auto',overflowX:'hidden',bottom:'auto'};setPosition(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
  }
  measure();setTarget(node);const player=document.querySelector('#movie_player');if(player)observer.observe(player);const replacements=new MutationObserver(()=>{if(player?.querySelector('.ytp-chrome-bottom')!==observed)measure();});if(player)replacements.observe(player,{childList:true,subtree:true});
  window.addEventListener('resize',measure);document.addEventListener('fullscreenchange',measure);document.addEventListener('scroll',measure,true);
  return()=>{restore();replacements.disconnect();observer.disconnect();window.removeEventListener('resize',measure);document.removeEventListener('fullscreenchange',measure);document.removeEventListener('scroll',measure,true);host.remove();setTarget(null);};
 },[enabled]);return {target,position};
}

export function HoverZoom({range,time,duration,lower,target,position,styles,onChapter,onPin,onKeep,onLeave}:{range:ChapterRange;time:number;duration:number;lower:boolean;target:HTMLElement|null;position:CSSProperties;styles:string;onChapter:(id:string)=>void;onPin:(id:string)=>void;onKeep:()=>void;onLeave:()=>void}){
 const nativePreview=useNativeFramePreview(duration);
 const pointer=useRef<number|null>(null);const span=range.end-range.start;const segments=timelineSegments(range.chapter.children.length?range.chapter.children:[range.chapter],range.start,range.end);
 const point=(event:React.PointerEvent<HTMLDivElement>)=>{const rect=event.currentTarget.getBoundingClientRect();seekTo(range.start+Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width))*span);};
 const content=<section className={`pt-hover-preview ${lower?'pt-lower-preview':''}`} style={lower?position:undefined} aria-label={lower?t('Нижняя лупа'):t('Подглавы при наведении')} onPointerEnter={onKeep} onPointerLeave={onLeave} onPointerDown={event=>event.stopPropagation()} onMouseDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()} onDoubleClick={event=>event.stopPropagation()} onKeyDown={event=>event.stopPropagation()}>
  {lower&&<style>{styles}</style>}<div className="pt-hover-heading"><nav>{range.path.map(chapter=><button key={chapter.id} onClick={()=>onChapter(chapter.id)}>{chapter.title} ›</button>)}</nav><button onClick={()=>onPin(range.chapter.id)}>{t("Закрепить зум ⤢")}</button></div>
  <div className="pt-hover-track" role="slider" tabIndex={0} aria-label={lower?t('Перемотка в нижней лупе'):t('Перемотка в верхней шкале')} aria-valuemin={range.start} aria-valuemax={range.end} aria-valuenow={Math.max(range.start,Math.min(range.end,time))} aria-valuetext={formatTime(time)} onPointerDown={event=>{if(event.button!==0)return;event.preventDefault();event.stopPropagation();pointer.current=event.pointerId;event.currentTarget.setPointerCapture(event.pointerId);point(event);}} onPointerLeave={()=>nativePreview.hide()} onPointerMove={event=>{const bounds=event.currentTarget.getBoundingClientRect();nativePreview.show(range.start+Math.max(0,Math.min(1,(event.clientX-bounds.left)/bounds.width))*span,event);if(pointer.current===event.pointerId)point(event);}} onPointerUp={event=>{if(pointer.current===event.pointerId){point(event);pointer.current=null;event.currentTarget.releasePointerCapture(event.pointerId);}}} onPointerCancel={()=>{pointer.current=null;}} onKeyDown={event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();event.stopPropagation();seekTo(event.key==='Home'?range.start:event.key==='End'?range.end:Math.max(range.start,Math.min(range.end,time+(event.key==='ArrowRight'?1:-1)*Math.max(.1,span/200))));}}}>
  {segments.map(segment=><button key={segment.id} style={{width:`${(segment.end-segment.start)/span*100}%`}} title={`${segment.title} · ${formatTime(segment.start)}–${formatTime(segment.end)}`} onPointerEnter={()=>{if(pointer.current===null&&segment.chapter?.children.length)onChapter(segment.chapter.id);}} onClick={event=>{if(event.detail===0)seekTo(segment.start);}} onDoubleClick={()=>{if(segment.chapter)onPin(segment.chapter.id);}}><span>{segment.title}</span><small>{formatTime(segment.start)}</small></button>)}
  </div>
 </section>;
 return lower?(target?createPortal(content,target):null):content;
}
