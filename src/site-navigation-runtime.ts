import {SITE_NAVIGATION_KEY,defaultSiteNavigation,validateSiteNavigation,classifySidebarLink,type SiteNavigation} from './site-navigation';
import {requestPanelOpen} from './panel';
const marker='data-yte-navigation-hidden';
const guide='ytd-guide-entry-renderer,ytd-mini-guide-entry-renderer';
function createLogo(){
 const node=(name:string,attributes:Record<string,string>)=>{const element=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [key,value] of Object.entries(attributes))element.setAttribute(key,value);return element;};
 const svg=node('svg',{viewBox:'0 0 128 128',width:'24',height:'24','aria-hidden':'true',focusable:'false'});
 svg.append(node('rect',{x:'4',y:'4',width:'120',height:'120',rx:'28',fill:'#211832'}),node('path',{d:'M35 36v56M35 64h43M35 92h60',fill:'none',stroke:'#bca5ff','stroke-width':'9','stroke-linecap':'round','stroke-linejoin':'round'}),node('circle',{cx:'35',cy:'36',r:'10',fill:'#a855f7'}),node('circle',{cx:'78',cy:'64',r:'10',fill:'#22d3ee'}),node('path',{d:'m88 82 18 10-18 10z',fill:'#f4f0fa'}));return svg;
}
export function startSiteNavigation(){
 let settings:SiteNavigation|null=null,disposed=false,timer:number|undefined,revision=0;
 const owned=new Set<Element>(),replacements=new Map<Element,HTMLButtonElement>();
 const style=document.createElement('style');style.dataset.yteNavigation='true';document.head.append(style);
 const restore=()=>{for(const element of owned)element.removeAttribute(marker);owned.clear();for(const button of replacements.values())button.remove();replacements.clear();};
 const update=()=>{timer=undefined;if(disposed||!settings)return;
  style.textContent=`[${marker}]{display:none!important}.yte-guide-launcher{display:flex;align-items:center;gap:24px;width:100%;min-height:40px;padding:0 12px;border:0;border-radius:10px;background:transparent;color:var(--yt-spec-text-primary,#f1f1f1);font:inherit;text-align:start;cursor:pointer;box-sizing:border-box}.yte-guide-launcher:hover{background:var(--yt-spec-badge-chip-background,#8883)}.yte-guide-launcher:focus-visible{outline:2px solid #bca5ff;outline-offset:-2px}.yte-guide-launcher svg{width:24px;height:24px;flex-shrink:0}.yte-guide-launcher[data-mini]{flex-direction:column;gap:5px;padding:12px 0;font-size:10px;min-height:74px}${settings.compact?'ytd-guide-entry-renderer #endpoint{min-height:32px!important;height:32px!important}ytd-guide-entry-renderer tp-yt-paper-item{min-height:32px!important}ytd-guide-section-renderer{padding-block:6px!important}.yte-guide-launcher:not([data-mini]){min-height:32px}':''}`;
  const hidden=new Set<Element>(),slots=new Set<Element>();
  for(const entry of document.querySelectorAll(guide)){
   const links=entry.querySelectorAll<HTMLAnchorElement>('a[href]');let kind:ReturnType<typeof classifySidebarLink>=null;
   for(const link of links){kind=classifySidebarLink(link.getAttribute('href')||'');if(kind)break;}
   if(kind==='shorts'&&settings.hideShorts){hidden.add(entry);slots.add(entry);
    let button=replacements.get(entry);if(!button){button=document.createElement('button');button.type='button';button.className='yte-guide-launcher';button.title='Enhanced YouTube+';button.setAttribute('aria-label','Enhanced YouTube+');
     button.append(createLogo());const text=document.createElement('span');text.textContent=entry.tagName==='YTD-MINI-GUIDE-ENTRY-RENDERER'?'EY+':'Enhanced YouTube+';button.append(text);if(entry.tagName==='YTD-MINI-GUIDE-ENTRY-RENDERER')button.dataset.mini='true';button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();requestPanelOpen();});replacements.set(entry,button);}
    if(entry.nextSibling!==button)entry.after(button);
   }else if(kind&&kind!=='shorts'&&settings.hidden.includes(kind))hidden.add(entry);
  }
  if(settings.hideShorts){
   for(const shelf of document.querySelectorAll('ytd-reel-shelf-renderer,ytd-rich-shelf-renderer[is-shorts],ytd-rich-shelf-renderer:has(yt-shorts-lockup-view-model),ytd-rich-section-renderer:has(ytd-reel-shelf-renderer),ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts]),ytd-reel-item-renderer,ytm-reel-shelf-renderer,yt-shorts-lockup-view-model,ytm-shorts-lockup-view-model'))hidden.add(shelf);
   for(const link of document.querySelectorAll<HTMLAnchorElement>('a[href^="/shorts/"],a[href^="https://www.youtube.com/shorts/"]')){
    if(link.closest(guide))continue;
    const card=link.closest('ytd-rich-section-renderer:has(ytd-reel-shelf-renderer),ytd-rich-item-renderer,ytd-video-renderer,ytd-grid-video-renderer,yt-lockup-view-model,yt-shorts-lockup-view-model,ytm-shorts-lockup-view-model');if(card)hidden.add(card);
   }
  }
  for(const section of document.querySelectorAll('ytd-guide-section-renderer')){const entries=[...section.querySelectorAll(guide)];if(entries.length&&entries.every(entry=>hidden.has(entry)&&!slots.has(entry)))hidden.add(section);}
  for(const element of owned)if(!hidden.has(element)){element.removeAttribute(marker);owned.delete(element);}
  for(const element of hidden)if(!owned.has(element)){element.setAttribute(marker,'');owned.add(element);}
  for(const [entry,button] of replacements)if(!entry.isConnected||!slots.has(entry)){button.remove();replacements.delete(entry);}
 };
 const schedule=()=>{if(timer===undefined&&!disposed)timer=window.setTimeout(update,100);};
 const apply=(value:unknown)=>{try{settings=value?validateSiteNavigation(value):defaultSiteNavigation;}catch{settings=defaultSiteNavigation;}schedule();};
 const changed=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{if(area==='local'&&changes[SITE_NAVIGATION_KEY]){revision++;apply(changes[SITE_NAVIGATION_KEY].newValue);}};
 chrome.storage.onChanged.addListener(changed);void chrome.storage.local.get(SITE_NAVIGATION_KEY).then(data=>{if(!disposed&&revision===0)apply(data[SITE_NAVIGATION_KEY]);},()=>{if(!disposed&&revision===0)apply(null);});
 const observer=new MutationObserver(schedule);observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});document.addEventListener('yt-navigate-finish',schedule);
 return()=>{disposed=true;clearTimeout(timer);observer.disconnect();chrome.storage.onChanged.removeListener(changed);document.removeEventListener('yt-navigate-finish',schedule);restore();style.remove();};
}
