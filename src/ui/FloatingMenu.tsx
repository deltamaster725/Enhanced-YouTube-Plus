import {useLayoutEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {createPortal} from 'react-dom';
export function FloatingMenu({anchor,onClose,children}:{anchor:RefObject<HTMLButtonElement|null>;onClose:()=>void;children:ReactNode}){
  const menu=useRef<HTMLDivElement>(null);const [position,setPosition]=useState({left:8,top:8});const root=anchor.current?.getRootNode();
  const close=useRef(onClose);close.current=onClose;
  useLayoutEffect(()=>{
    const measure=()=>{if(!anchor.current||!menu.current)return;const rect=anchor.current.getBoundingClientRect(),box=menu.current.getBoundingClientRect();const below=innerHeight-rect.bottom-8,above=rect.top-8;const top=below>=box.height||below>=above?rect.bottom+4:rect.top-box.height-4;setPosition({left:Math.max(8,Math.min(innerWidth-box.width-8,rect.right-box.width)),top:Math.max(8,Math.min(innerHeight-box.height-8,top))});};
    const closeOutside=(event:Event)=>{if(!event.composedPath().includes(menu.current!)&&!event.composedPath().includes(anchor.current!))close.current();};
    measure();menu.current?.querySelector<HTMLButtonElement>('button')?.focus();const observer=new ResizeObserver(measure);if(menu.current)observer.observe(menu.current);window.addEventListener('resize',measure);document.addEventListener('scroll',measure,true);document.addEventListener('pointerdown',closeOutside,true);
    return()=>{observer.disconnect();window.removeEventListener('resize',measure);document.removeEventListener('scroll',measure,true);document.removeEventListener('pointerdown',closeOutside,true);};
  },[anchor]);
  return root instanceof ShadowRoot?createPortal(<div ref={menu} className="more-menu floating-menu" style={{...position,position:'fixed',maxHeight:'calc(100dvh - 16px)',overflowY:'auto',pointerEvents:'auto',zIndex:2147483647}} onKeyDown={event=>{event.stopPropagation();if(event.key==='Escape'){onClose();anchor.current?.focus();}}}>{children}</div>,root):null;
}
