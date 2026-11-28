import { getAppearance,appearanceWorkspace,subscribeAppearance } from './appearance';
import { getModules, subscribeModules } from './modules';
import { getVideoId } from './player';

/** Move the existing host, retaining React state and unsaved input. */
export function startPanelPlacement(host: HTMLElement) {
  // In fullscreen the host is a child of the native player. Keep UI gestures
  // from reaching its playback/fullscreen handlers without cancelling controls.
  const gestureEvents=['click','dblclick','contextmenu','mousedown','mouseup','pointerdown','pointerup','touchstart','touchend','wheel'];
  const isolateGesture=(event:Event)=>event.stopPropagation();
  gestureEvents.forEach(event=>host.addEventListener(event,isolateGesture,{passive:true}));
  let lastFocused: HTMLElement | null=null;
  const rememberFocus=(event:Event)=>{if(event.target instanceof HTMLElement)lastFocused=event.target;};
  const forgetFocus=(event:Event)=>{if(!event.composedPath().includes(host) && (event.type==='pointerdown' || event.target!==document.body))lastFocused=null;};
  host.shadowRoot?.addEventListener('focusin',rememberFocus);
  document.addEventListener('focusin',forgetFocus,true);
  document.addEventListener('pointerdown',forgetFocus,true);
  let timer: ReturnType<typeof setInterval> | null = null;
  function study() {
    const appearance=getAppearance();
    return getModules().settings.appearance && appearance.enabled && appearanceWorkspace(appearance).dock && Boolean(getVideoId());
  }
  function visible(node: HTMLElement | null): node is HTMLElement {
    return Boolean(node && node.getBoundingClientRect().width>=280 && getComputedStyle(node).display!=='none' && getComputedStyle(node).visibility!=='hidden');
  }
  function place() {
    let dock: HTMLElement | null=null;
    let mode='';
    if(study() && !document.fullscreenElement){
      const sidebar=document.querySelector<HTMLElement>('ytd-watch-flexy #secondary');
      const video=document.querySelector('#movie_player')?.getBoundingClientRect();
      if(visible(sidebar) && video && sidebar.getBoundingClientRect().left>=video.right-16 && sidebar.getBoundingClientRect().top<video.bottom){dock=sidebar;mode='sidebar';}
      else {
        const below=document.querySelector<HTMLElement>('ytd-watch-flexy #below');
        if(visible(below)){dock=below;mode='below';}
      }
    }
    const parent=dock || document.fullscreenElement || document.body || document.documentElement;
    if(host.parentElement!==parent){
      const focused=host.shadowRoot?.activeElement ?? ((document.activeElement===document.body || document.activeElement===host)?lastFocused:null);
      if(dock)parent.prepend(host);else parent.append(host);
      if(focused instanceof HTMLElement && focused.getClientRects().length)focused.focus({preventScroll:true});
    }
    if(dock)host.dataset.yteDocked=mode;else delete host.dataset.yteDocked;
    if(document.fullscreenElement)host.dataset.yteFullscreen='true';else delete host.dataset.yteFullscreen;
    host.style.setProperty('position',dock?'relative':'fixed','important');
    host.style.setProperty('inset',dock?'auto':'0','important');
    host.style.setProperty('width',dock?'100%':'auto','important');
    host.style.setProperty('z-index',dock?'1':'2147483647','important');
  }
  function update(){
    place();
    if(study() && !timer)timer=setInterval(place,1000);
    if(!study() && timer){clearInterval(timer);timer=null;}
  }
  const unsubscribeAppearance=subscribeAppearance(update);
  const unsubscribeModules=subscribeModules(update);
  const events=['fullscreenchange','yt-navigate-finish'];
  events.forEach(event=>document.addEventListener(event,update));
  window.addEventListener('resize',update);
  update();
  return {place:update,stop(){
    gestureEvents.forEach(event=>host.removeEventListener(event,isolateGesture));
    if(timer)clearInterval(timer);
    host.shadowRoot?.removeEventListener('focusin',rememberFocus);document.removeEventListener('focusin',forgetFocus,true);document.removeEventListener('pointerdown',forgetFocus,true);
    unsubscribeAppearance();unsubscribeModules();
    events.forEach(event=>document.removeEventListener(event,update));window.removeEventListener('resize',update);
  }};
}
