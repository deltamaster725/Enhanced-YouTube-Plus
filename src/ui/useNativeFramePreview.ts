import {useEffect,useRef} from 'react';
import {hideNativeFramePreview,showNativeFramePreview} from '../native-frame-preview';
export function useNativeFramePreview(duration:number){
 const owner=useRef({});useEffect(()=>()=>hideNativeFramePreview(owner.current),[]);
 return {show:(time:number,event:{clientX:number;clientY:number})=>showNativeFramePreview(owner.current,time,duration,event.clientX,event.clientY),hide:()=>hideNativeFramePreview(owner.current)};
}
