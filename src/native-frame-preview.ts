/** Forward only hover to YouTube's own preview; never touch playback or fetch sprites. */
const forwarded=new WeakSet<Event>();let forwardingDepth=0;
export const isNativePreviewEvent=(event:Event)=>forwardingDepth>0||forwarded.has(event);
type Session={owner:object;native:HTMLElement;player:HTMLElement;tooltip:HTMLElement|null;saved:string;priority:string;applied:string;x:number;y:number;frame:number};
let session:Session|null=null;
function dispatch(node:HTMLElement,type:string,x:number,y:number){
 forwardingDepth++;try{const request=new CustomEvent('yte:native-frame-hover',{detail:JSON.stringify({type,x,y}),cancelable:true,bubbles:true});if(node.isConnected&&!node.dispatchEvent(request))return;const event=new MouseEvent(type,{bubbles:type!=='mouseenter'&&type!=='mouseleave',clientX:x,clientY:y,view:window,relatedTarget:type==='mouseout'||type==='mouseleave'?document.body:null});forwarded.add(event);node.dispatchEvent(event);}finally{forwardingDepth--;}
}
function restore(value:Session){cancelAnimationFrame(value.frame);if(value.tooltip&&value.tooltip.style.getPropertyValue('translate')===value.applied&&value.tooltip.style.getPropertyPriority('translate')==='important'){if(value.saved)value.tooltip.style.setProperty('translate',value.saved,value.priority);else value.tooltip.style.removeProperty('translate');}value.tooltip=null;}
export function hideNativeFramePreview(owner:object){if(session?.owner!==owner)return;const value=session;session=null;restore(value);dispatch(value.native,'mouseout',0,0);dispatch(value.native,'mouseleave',0,0);}
export function showNativeFramePreview(owner:object,time:number,duration:number,clientX:number,clientY:number){
 const player=document.querySelector<HTMLElement>('#movie_player'),native=player?.querySelector<HTMLElement>('.ytp-progress-bar');if(!player||!native||!Number.isFinite(duration)||duration<=0)return;
 if(session&&(session.owner!==owner||session.native!==native))hideNativeFramePreview(session.owner);
 const rect=native.getBoundingClientRect();if(!rect.width)return;const x=rect.left+Math.max(0,Math.min(1,time/duration))*rect.width,y=rect.top+rect.height/2;
 if(!session){session={owner,native,player,tooltip:null,saved:'',priority:'',applied:'',x:0,y:0,frame:0};dispatch(native,'mouseover',x,y);dispatch(native,'mouseenter',x,y);}
 const value=session;dispatch(native,'mousemove',x,y);cancelAnimationFrame(value.frame);
 const align=(attempt=0)=>{if(session!==value)return;const tooltip=player.querySelector<HTMLElement>('.ytp-tooltip.ytp-preview');if(!tooltip||!tooltip.offsetWidth){if(attempt<3)value.frame=requestAnimationFrame(()=>align(attempt+1));return;}
  if(value.tooltip!==tooltip){restore(value);value.tooltip=tooltip;value.saved=tooltip.style.getPropertyValue('translate');value.priority=tooltip.style.getPropertyPriority('translate');value.x=0;value.y=0;const existing=getComputedStyle(tooltip).translate;if(existing&&existing!=='none'&&existing!=='0px'){value.tooltip=null;return;}}
  const bounds=tooltip.getBoundingClientRect(),playerBounds=player.getBoundingClientRect();if(!bounds.width||!bounds.height)return;
  const sx=bounds.width/tooltip.offsetWidth||1,sy=bounds.height/tooltip.offsetHeight||1;
  const left=Math.max(playerBounds.left+6,Math.min(playerBounds.right-bounds.width-6,clientX-bounds.width/2));
  // Keep the stock preview above the bar; an upper zoom strip needs extra space.
  const top=clientY<rect.top-12?Math.max(playerBounds.top+6,Math.min(bounds.top-value.y*sy,clientY-bounds.height-30)):bounds.top-value.y*sy;
  value.x+=(left-bounds.left)/sx;value.y+=(top-bounds.top)/sy;value.applied=`${value.x}px ${value.y}px`;tooltip.style.setProperty('translate',value.applied,'important');value.applied=tooltip.style.getPropertyValue('translate');
 };value.frame=requestAnimationFrame(()=>align());
}
