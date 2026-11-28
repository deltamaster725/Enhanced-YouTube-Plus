// Fixed DOM-only bridge: no YouTube internals, storage, network or playback calls.
// Native MouseEventInit uses integer pixels; creating the hover in this world
// lets the player read fractional coordinates for a zoomed part of a long video.
const hoverSession=globalThis as typeof globalThis&{__yteNativeHoverBridgeV1?:boolean};
if(!hoverSession.__yteNativeHoverBridgeV1){hoverSession.__yteNativeHoverBridgeV1=true;document.addEventListener('yte:native-frame-hover',event=>{
 if(!(event instanceof CustomEvent)||typeof event.detail!=='string'||event.detail.length>400)return;
 try{
  const data=JSON.parse(event.detail) as {type:string;x:number;y:number};
  if(!['mouseover','mouseenter','mousemove','mouseout','mouseleave'].includes(data.type)||!Number.isFinite(data.x)||!Number.isFinite(data.y)||Math.abs(data.x)>100_000||Math.abs(data.y)>100_000)return;
  const node=event.target;if(!(node instanceof HTMLElement)||!node.matches('#movie_player .ytp-progress-bar'))return;
  const rect=node.getBoundingClientRect(),native=new MouseEvent(data.type,{bubbles:data.type!=='mouseenter'&&data.type!=='mouseleave',clientX:data.x,clientY:data.y,view:window,relatedTarget:data.type==='mouseout'||data.type==='mouseleave'?document.body:null});
  Object.defineProperties(native,{clientX:{value:data.x},clientY:{value:data.y},pageX:{value:data.x+scrollX},pageY:{value:data.y+scrollY},offsetX:{value:data.x-rect.left},offsetY:{value:data.y-rect.top}});
  event.preventDefault();node.dispatchEvent(native);
 }catch{/* Malformed page events cannot affect the extension or player. */}
});
}
