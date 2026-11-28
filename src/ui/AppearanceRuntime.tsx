import { createPortal } from 'react-dom';
import { useState } from 'react';
import { siteStyles } from '../site-styles';
import { SiteBackdrop } from './SiteBackdrop';
import { useEffect } from 'react';
import { skinStyles,appearanceWorkspace,useAppearance } from '../appearance';
import {PlayerFrame} from './PlayerFrame';
import {useCleanPreview} from '../clean-preview';
import {AmbientNotice} from './AmbientNotice';

export function AppearanceRuntime({ shadow }: { shadow: ShadowRoot }) {
  const appearance = useAppearance();
  const clean=useCleanPreview();
  useEffect(()=>{if(!clean)return;const style=document.createElement('style');style.dataset.yteCleanPreview='true';style.textContent='ytd-rich-item-renderer,ytd-video-renderer,ytd-grid-video-renderer,yt-lockup-view-model,ytd-reel-shelf-renderer,ytd-watch-flexy #related{visibility:hidden!important;pointer-events:none!important}';document.head.append(style);return()=>style.remove();},[clean]);
  const [backdrop,setBackdrop]=useState<HTMLElement|null>(null);
  useEffect(()=>{
    if(!appearance.enabled)return;
    const repaired=new Map<HTMLAnchorElement,string|null>();let timer:number|undefined;
    const repair=()=>{for(const logo of document.querySelectorAll<HTMLAnchorElement>('ytd-masthead a#logo,ytd-topbar-logo-renderer a#logo')){if(!logo.getAttribute('href')){if(!repaired.has(logo))repaired.set(logo,logo.getAttribute('href'));logo.setAttribute('href','/');}}};
    repair();const observer=new MutationObserver(()=>{if(timer===undefined)timer=window.setTimeout(()=>{timer=undefined;repair();},250);});observer.observe(document.body,{childList:true,subtree:true});
    return()=>{observer.disconnect();clearTimeout(timer);for(const [logo,href] of repaired){if(logo.getAttribute('href')==='/'){if(href===null)logo.removeAttribute('href');else logo.setAttribute('href',href);}}};
  },[appearance.enabled]);
  useEffect(() => {
    const css = document.createElement('style'); css.dataset.yteSkin = 'true'; css.textContent = skinStyles(appearance); shadow.append(css);
    const native = document.createElement('style'); native.id = 'yte-youtube-appearance';
    document.getElementById(native.id)?.remove();
    const c = appearance.skin.colors;
    if (appearance.enabled) native.textContent = `
      ${appearance.youtubeAccent || appearance.skin.site?.enabled ? `html{--yt-spec-call-to-action:${c.accent}!important;--yt-spec-themed-blue:${c.accent}!important;--yt-spec-brand-button-background:${c.accent}!important;--yte-accent:${c.accent}}
      .ytp-play-progress,.ytp-scrubber-button,.ytp-swatch-background-color,.ytp-volume-slider-handle:before{background:${c.accent}!important}
      .ytp-menuitem[aria-checked=true] .ytp-menuitem-toggle-checkbox{background:${c.accent}!important}
      ytd-app{--yt-spec-call-to-action:${c.accent};--yt-spec-themed-blue:${c.accent}}
      yt-chip-cloud-chip-renderer[selected]{--yt-spec-text-primary:${appearance.skin.site?.enabled?c.text:c.background};--yt-spec-text-primary-inverse:${c.accent}}
      ` : ''}
      ${siteStyles(appearance)}
      ${appearanceWorkspace(appearance).hideRelated ? 'ytd-watch-flexy #secondary{display:none!important}' : ''}
      ${appearanceWorkspace(appearance).hideComments ? 'ytd-watch-flexy #comments{display:none!important}' : ''}
    `;
    document.head.append(native);
    return () => { css.remove(); native.remove(); };
  }, [appearance, shadow]);
  useEffect(()=>{
    if(!appearance.enabled || !appearance.skin.site?.enabled)return;
    document.getElementById('yte-site-backdrop')?.remove();
    const host=document.createElement('div');host.id='yte-site-backdrop';host.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:-1;';
    const shadow=host.attachShadow({mode:'open'});const node=document.createElement('div');shadow.append(node);document.body.prepend(host);setBackdrop(node);
    return()=>{host.remove();setBackdrop(null);};
  },[appearance.enabled,appearance.skin.site?.enabled]);
  return <><AmbientNotice shadow={shadow} enabled={Boolean(appearance.enabled&&appearance.skin.site?.enabled)}/>{appearance.enabled&&appearance.skin.site?.enabled&&<PlayerFrame frame={appearance.skin.site.frame}/ >}{backdrop && appearance.enabled && appearance.skin.site?.enabled?createPortal(<SiteBackdrop site={appearance.skin.site} color={appearance.skin.colors.background}/>,backdrop):null}</>;
}
