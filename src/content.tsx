import {t} from './interface-locale';
import {SiteNavigationRuntime} from './ui/SiteNavigationRuntime';
import {useEffect} from 'react';
import {useInterfaceLocale} from './ui/InterfaceLanguagePicker';
import {languageDirection} from './interface-language';
import { VisualLayer } from './visual-layer';
import {startPublicationRuntime} from './publication-runtime';
import { readPageChapters } from './native-chapters';
import { readPlayer } from './player';
import { startPanelPlacement } from './panel-placement';
import { useModules, startModules } from './modules';
import { ModuleBoundary } from './ui/ModuleBoundary';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import styles from './ui/styles.css';
import { StudioApp } from './ui/StudioApp';
import { requestPanelOpen } from './panel';
import { startVideoRuntime, subscribeVideoRuntime } from './video-runtime';
import { startAppearance } from './appearance';
import { AppearanceRuntime } from './ui/AppearanceRuntime';
import { PlayerTimeline } from './player-timeline';
import { startPlaybackSettings } from './viewer-settings';


function ManagedUI({shadow, studio}: {shadow: ShadowRoot; studio: boolean}) {
  const locale=useInterfaceLocale();
  useEffect(()=>{shadow.host.setAttribute('lang',locale.language);shadow.host.setAttribute('dir',languageDirection(locale.language));},[shadow,locale.language]);
  const {settings: modules} = useModules();
  if(!locale.ready)return null;
  return <>{modules.appearance && <ModuleBoundary name={t("Оформление")} quiet><AppearanceRuntime shadow={shadow} /></ModuleBoundary>}{studio ? modules.creator && <ModuleBoundary name={t("Кнопка редактора")}><StudioApp /></ModuleBoundary> : <><ModuleBoundary name={t("Панель зрителя")}><App /></ModuleBoundary>{modules.localization&&<ModuleBoundary name={t("Локализация")} quiet><VisualLayer/></ModuleBoundary>}{modules.navigation && <><SiteNavigationRuntime/><ModuleBoundary name={t("Полоса плеера")} quiet><PlayerTimeline /></ModuleBoundary></>}</>}</>;
}

const hostId = 'yt-enhance-plus-root';
const session = globalThis as typeof globalThis & { __yteDispose?: () => void };
// После обновления расширения в DOM может остаться узел старого isolated world.
if (!session.__yteDispose) {
  document.getElementById(hostId)?.remove();
  const host = document.createElement('div');
  host.id = hostId;
  host.style.setProperty('all', 'initial', 'important');
  for (const [key, value] of Object.entries({ position: 'fixed', inset: '0', 'z-index': '2147483647', 'pointer-events': 'none', display: 'block' })) host.style.setProperty(key, value, 'important');
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles;
  const container = document.createElement('div');
  shadow.append(style, container);
  const placement = startPanelPlacement(host);
  const root = createRoot(container);
  const stopModules = startModules();
  const stopAppearance = startAppearance();
  const stopPlaybackSettings = startPlaybackSettings();
  const studio = location.hostname === 'studio.youtube.com';
  const stopVideo = studio ? () => {} : startVideoRuntime();
  const stopPublication=studio?()=>{}:startPublicationRuntime();
  let registeredId:string|null|undefined;
  const registerPage=()=>{const id=readPlayer().videoId;if(id===registeredId)return;registeredId=id;void chrome.runtime.sendMessage({type:'REGISTER_VIDEO_PAGE',videoId:id}).then(result=>{if(!result?.ok)registeredId=undefined;},()=>{registeredId=undefined;});};
  const stopRegistration=studio?()=>{}:subscribeVideoRuntime(registerPage);
  if(!studio)registerPage();
  root.render(<ManagedUI shadow={shadow} studio={studio} />);
  const listener: Parameters<typeof chrome.runtime.onMessage.addListener>[0] = (message, _sender, respond) => {
    if(message?.type==='READ_PAGE_CHAPTERS'){try{const player=readPlayer();if(!player.videoId || player.videoId!==message.videoId)throw new Error(t('Открыто другое видео.'));respond({ok:true,doc:readPageChapters(player.videoId,player.duration)});}catch(reason){respond({ok:false,error:(reason as Error).message});}return;}
    if (message?.type === 'PING' || message?.type === 'OPEN_PANEL') {
      placement.place();
      if (message.type === 'OPEN_PANEL') requestPanelOpen();
      respond({ ok: true, version: chrome.runtime.getManifest().version, url: location.href });
    }
  };
  chrome.runtime.onMessage.addListener(listener);
  session.__yteDispose = () => {
    root.unmount(); stopPublication(); stopModules(); stopAppearance(); stopPlaybackSettings(); stopRegistration(); stopVideo(); host.remove(); placement.stop();
    chrome.runtime.onMessage.removeListener(listener); delete session.__yteDispose;
  };
}
