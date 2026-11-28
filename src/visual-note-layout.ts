export function noteRegions(width:number,left:boolean,right:boolean){
 const count=Number(left)+Number(right),total=count?Math.min(320,Math.max(100,width*.3),width*.4):0;
 return {left:left?total/count:0,right:right?total/count:0};
}
/** Every mutation is reversible, including original !important priorities. */
export function fitVideoBesideNotes(video:HTMLVideoElement,parent:HTMLElement,left:boolean,right:boolean){
 const saved=new Map<string,{value:string;priority:string;ours:string}>();
 const set=(key:string,value:string)=>{const current=video.style.getPropertyValue(key),priority=video.style.getPropertyPriority(key),prior=saved.get(key);if(!prior)saved.set(key,{value:current,priority,ours:value});else{if(current!==prior.ours||priority!=='important'){prior.value=current;prior.priority=priority;}prior.ours=value;}if(current!==value||priority!=='important')video.style.setProperty(key,value,'important');};
 const measure=()=>{const width=parent.clientWidth,height=parent.clientHeight;if(!width||!height)return;const regions=noteRegions(width,left,right);for(const [key,value] of Object.entries({position:'absolute',width:`${width-regions.left-regions.right}px`,height:`${height}px`,left:`${regions.left}px`,top:'0px','margin-left':'0px','margin-right':'0px','margin-top':'0px','margin-bottom':'0px',transform:'none','max-width':'none','max-height':'none','object-fit':'contain'}))set(key,value);};
 const observer=new ResizeObserver(measure);observer.observe(parent);measure();const nativeStyles=new MutationObserver(measure);nativeStyles.observe(video,{attributes:true,attributeFilter:['style']});
 return()=>{observer.disconnect();nativeStyles.disconnect();for(const [key,prior] of saved)if(video.style.getPropertyValue(key)===prior.ours&&video.style.getPropertyPriority(key)==='important'){if(prior.value)video.style.setProperty(key,prior.value,prior.priority);else video.style.removeProperty(key);}};
}
