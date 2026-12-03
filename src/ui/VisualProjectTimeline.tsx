import {t} from '../interface-locale';
import { useEffect, useRef, useState } from 'react';
import type { LocalizationProject } from '../localization';
import { formatTime } from '../time';

export function VisualProjectTimeline({project,duration,time,selected,onSeek,onSelect}:{project:LocalizationProject;duration:number;time:number;selected:string;onSeek:(time:number)=>void;onSelect:(id:string)=>void}){
  const [focus,setFocus]=useState<{start:number;end:number}|null>(null);
  const pointer=useRef<number|null>(null);
  useEffect(()=>setFocus(null),[project.videoId]);
  const endOfVideo=duration||Math.max(60,time,...project.elements.map(item=>item.end));
  const start=Math.min(focus?.start??0,Math.max(0,endOfVideo-.1));
  const end=Math.max(start+.1,Math.min(focus?.end??endOfVideo,endOfVideo));
  const span=end-start;
  const current=project.elements.find(item=>item.id===selected);
  const elements=project.elements.filter(item=>item.end>start&&item.start<end);
  function seek(event:React.PointerEvent<HTMLDivElement>){const rect=event.currentTarget.getBoundingClientRect();onSeek(start+Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width))*span);}
  return <details className="visual-project-timeline"><summary>{t("Временная шкала элементов · ")}{project.elements.length}</summary>
    <div className="button-row"><button type="button" disabled={!current} onClick={()=>{if(current){const margin=Math.max(1,(current.end-current.start)*.15);setFocus({start:Math.max(0,current.start-margin),end:Math.min(endOfVideo,current.end+margin)});}}}>{t("Приблизить выбранный элемент")}</button><button type="button" disabled={!focus} onClick={()=>setFocus(null)}>{t("Всё видео")}</button></div>
    <div className="visual-time-ruler" role="slider" tabIndex={0} aria-label={t("Момент на шкале локализации")} aria-valuemin={start} aria-valuemax={end} aria-valuenow={Math.max(start,Math.min(end,time))} aria-valuetext={formatTime(time)}
      onPointerDown={event=>{if(event.button!==0)return;event.preventDefault();event.currentTarget.focus();pointer.current=event.pointerId;event.currentTarget.setPointerCapture(event.pointerId);seek(event);}}
      onPointerMove={event=>{if(pointer.current===event.pointerId)seek(event);}}
      onPointerUp={event=>{if(pointer.current===event.pointerId){seek(event);pointer.current=null;event.currentTarget.releasePointerCapture(event.pointerId);}}}
      onPointerCancel={()=>{pointer.current=null;}}
      onKeyDown={event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();onSeek(event.key==='Home'?start:event.key==='End'?end:Math.max(start,Math.min(end,time+(event.key==='ArrowRight'?1:-1)*(event.shiftKey?10:1))));}}}>
      <span>{formatTime(start)}</span><span>{formatTime(end)}</span><i style={{left:`${Math.max(0,Math.min(100,(time-start)/span*100))}%`}}/>
    </div>
    <div className="visual-time-lanes">{elements.map(item=>{const left=Math.max(start,item.start),right=Math.min(end,item.end);return <div className="visual-time-lane" key={item.id}><button type="button" className={item.id===selected?'selected':''} style={{left:`${(left-start)/span*100}%`,width:`${(right-left)/span*100}%`}} title={`${formatTime(item.start)}–${formatTime(item.end)} · ${Object.values(item.variants).find(value=>value.text)?.text??item.kind}`} aria-label={t("Выбрать на шкале: {value0}, {value1}–{value2}",{value0:String(Object.values(item.variants).find(value=>value.text)?.text??item.kind),value1:String(formatTime(item.start)),value2:String(formatTime(item.end))})} onClick={()=>{onSelect(item.id);onSeek(left);}}>{Object.values(item.variants).find(value=>value.text)?.text??item.kind}</button></div>;})}</div>
    {!elements.length&&<p className="helper">{t("В этом диапазоне нет элементов.")}</p>}
    <p className="helper">{t("Нажми на шкалу или перетащи бегунок. Стрелки — по секунде, Shift + стрелки — по 10 секунд. Порядок строк соответствует слоям кадра.")}</p>
  </details>;
}
