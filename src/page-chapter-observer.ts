const sources='#description-inline-expander,ytd-watch-metadata #description,#description yt-attributed-string,ytd-comments,#comments,ytd-macro-markers-list-renderer,ytd-macro-markers-list-item-renderer';
/** Batch lazy rendering and comment changes; never scan source text on timeupdate. */
export function observePageChapterSources(refresh:()=>void){
 let timer:ReturnType<typeof setTimeout>|undefined,first=0;
 const schedule=()=>{const now=Date.now();if(!first)first=now;clearTimeout(timer);timer=setTimeout(()=>{first=0;refresh();},Math.max(0,Math.min(300,1200-(now-first))));};
 const relevant=(node:Node,descendants=false)=>{const element=node.nodeType===1?node as Element:node.parentElement;return Boolean(element&&(element.closest(sources)||(descendants&&element.querySelector(sources))));};
 const observer=new MutationObserver(records=>{if(records.some(record=>relevant(record.target)||[...record.addedNodes,...record.removedNodes].some(node=>relevant(node,true))))schedule();});
 observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','author-is-channel-owner']});
 return()=>{observer.disconnect();clearTimeout(timer);};
}
