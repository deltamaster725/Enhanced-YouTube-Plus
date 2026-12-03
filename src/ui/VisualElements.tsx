import {t} from '../interface-locale';
import {VisualNote} from './VisualNote';
import { elementVariant,visualStyle, type LocalizationProject, type VisualElement } from '../localization';

export function VisualElements({project,language,time,height,fallback=true,selected,onSelect,onDismiss}:{project:LocalizationProject;language:string;time:number;height:number;fallback?:boolean;selected?:string;onSelect?:(id:string)=>void;onDismiss?:(id:string)=>void}){
  return <>{project.elements.filter(item=>time>=item.start && time<item.end).map(item=>{
    const variant=elementVariant(item,language,project,fallback);if(!variant)return null;const design=visualStyle(item,variant);
    const style:React.CSSProperties={position:'absolute',left:`${item.x*100}%`,top:`${item.y*100}%`,width:`${item.width*100}%`,height:`${item.height*100}%`,boxSizing:'border-box',color:design.color,background:`color-mix(in srgb,${design.background} ${(design.backgroundOpacity??1)*100}%,transparent)`,opacity:design.opacity,fontSize:`${height*design.fontSize}px`,border:`${height*design.borderWidth}px solid ${design.borderColor}`,textAlign:design.align,whiteSpace:'pre-wrap',overflowWrap:'anywhere',overflow:'hidden',fontFamily:design.fontFamily??'Arial,sans-serif',lineHeight:1.15,padding:item.kind==='mask'?'0':'4px',pointerEvents:onSelect?'auto':'none',outline:selected===item.id?'2px dashed #a5b4fc':undefined};
    const content=item.kind==='image'?<img src={variant.image} alt={variant.text??''} draggable={false} style={{width:'100%',height:'100%',objectFit:'contain'}} onLoad={event=>{if(event.currentTarget.parentElement)event.currentTarget.parentElement.style.visibility='visible';}} onError={event=>{if(event.currentTarget.parentElement)event.currentTarget.parentElement.style.visibility='hidden';}}/>:item.kind==='mask'?null:variant.text;
    if(item.kind==='card'&&!onSelect)return <div key={item.id} style={{...style,padding:0,background:'transparent',border:0,opacity:1,pointerEvents:'auto'}}><VisualNote item={item} project={project} language={language} fallback={fallback} height={height} onDismiss={()=>onDismiss?.(item.id)}/></div>;
    return <div key={item.id} data-element-id={item.id} data-kind={item.kind} role={onSelect?'button':undefined} tabIndex={onSelect?0:undefined} aria-label={onSelect?t("Выбрать элемент {value0}",{value0:String(item.id)}):undefined} onClick={onSelect?()=>onSelect(item.id):undefined} onKeyDown={onSelect?event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelect(item.id);}}:undefined} style={style}>{content}</div>;
  })}</>;
}
