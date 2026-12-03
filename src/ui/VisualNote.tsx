import {t} from '../interface-locale';
import type {CSSProperties} from 'react';
import {elementVariant,visualStyle,type LocalizationProject,type VisualElement} from '../localization';
const stop=(event:{stopPropagation:()=>void})=>event.stopPropagation();
export function VisualNote({item,project,language,fallback,height,onDismiss,side=false}:{item:VisualElement;project:LocalizationProject;language:string;fallback:boolean;height:number;onDismiss:()=>void;side?:boolean}){
 const variant=elementVariant(item,language,project,fallback);if(!variant)return null;const design=visualStyle(item,variant);
 const style:CSSProperties={position:'relative',boxSizing:'border-box',color:design.color,background:`color-mix(in srgb,${design.background} ${(design.backgroundOpacity??1)*100}%,transparent)`,opacity:design.opacity,fontSize:Math.max(side?13:10,height*design.fontSize),border:`${height*design.borderWidth}px solid ${design.borderColor}`,textAlign:design.align,whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontFamily:design.fontFamily??'Arial,sans-serif',lineHeight:1.4,padding:'34px 10px 12px',pointerEvents:'auto',borderRadius:8,minHeight:50,overflow:'auto',maxHeight:side?undefined:'100%'};
 return <article data-element-id={item.id} data-kind={item.kind} data-visual-note="" style={style} onClick={stop} onDoubleClick={stop} onPointerDown={stop} onPointerUp={stop} onMouseDown={stop} onMouseUp={stop} onKeyDown={stop} onKeyUp={stop} onContextMenu={stop}>
  <button type="button" aria-label={t("Закрыть заметку")} title={t("Закрыть эту заметку")} onClick={event=>{event.stopPropagation();onDismiss();}} style={{position:'absolute',right:4,top:4,width:28,height:28,padding:0,border:'1px solid currentColor',borderRadius:6,background:'#10131a',color:'#fff',font:'20px Arial',cursor:'pointer'}}>×</button>
  {item.kind==='image'?<img src={variant.image} alt={variant.text??''} style={{width:'100%',maxHeight:240,objectFit:'contain'}}/>:<p style={{margin:0}}>{variant.text}</p>}
  {variant.link&&<p style={{margin:'8px 0 0'}}><a href={variant.link} target="_blank" rel="noopener noreferrer" style={{color:'inherit',textDecoration:'underline'}}>{t("Открыть источник ↗")}</a></p>}
 </article>;
}
