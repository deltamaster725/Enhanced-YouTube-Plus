import {storeBuild,releaseConfiguration} from '../release-config';
import {useEffect,useRef,useState} from 'react';
import {restoreStandardAppearance} from '../appearance-recovery-client';
import {connectYouTube,supportedYouTube} from '../activation';
import {t} from '../interface-locale';
import {languageDirection} from '../interface-language';
import {InterfaceLanguagePicker,useInterfaceLocale} from './InterfaceLanguagePicker';
export function PopupApp(){
 const locale=useInterfaceLocale();
 const activeTab=useRef<chrome.tabs.Tab|undefined>(undefined);
 const [busy,setBusy]=useState(true),[reload,setReload]=useState(false),[onYouTube,setOnYouTube]=useState(false);
 const [status,setStatus]=useState('Подключаемся к YouTube…');
 useEffect(()=>{let alive=true;void(async()=>{
  try{
   const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!alive)return;activeTab.current=tab;
   if(tab?.id===undefined||!supportedYouTube(tab.url)){setStatus('Начни с YouTube. Аккаунт расширения и ключи не нужны.');return;}
   setOnYouTube(true);
   try{const connected=await connectYouTube(tab);if(!alive)return;setReload(connected.needsReload);setStatus(connected.needsReload?'Доступна новая версия. Сохрани правки на странице перед обновлением.':'Готово к работе. Настройка оформления — по желанию.');}
   catch{if(alive)setStatus('Не удалось подключиться. Нажми «Открыть панель», чтобы повторить. Если браузер ограничил доступ, разреши его для YouTube в настройках расширения.');}
  }catch{if(alive)setStatus('Открой YouTube кнопкой ниже.');}
  finally{if(alive)setBusy(false);}
 })();return()=>{alive=false;};},[]);
 async function open(){setBusy(true);try{
  const tab=activeTab.current;
  if(tab?.id===undefined||!supportedYouTube(tab.url)){await chrome.tabs.create({url:'https://www.youtube.com/'});window.close();return;}
  if(reload){await chrome.tabs.reload(tab.id);window.close();return;}
  const connected=await connectYouTube(tab);
  if(connected.needsReload){setReload(true);setStatus('Сохрани правки на странице и обнови её.');return;}
  await chrome.tabs.sendMessage(tab.id,{type:'OPEN_PANEL'});window.close();
 }catch{setStatus('Браузер не дал открыть панель. Разреши доступ к YouTube в настройках расширения и повтори.');}finally{setBusy(false);}}
 async function openPage(type:string,error:string){setBusy(true);try{
  const url=activeTab.current?.url;let videoId='';
  if(type==='OPEN_EDITOR'&&url&&supportedYouTube(url)){const parsed=new URL(url);videoId=parsed.searchParams.get('v')||/^\/video\/([\w-]{11})(?:\/|$)/.exec(parsed.pathname)?.[1]||'';}
  await chrome.runtime.sendMessage({type,videoId});window.close();
 }catch{setStatus(error);}finally{setBusy(false);}}
 const version=chrome.runtime.getManifest();
 return <main lang={locale.language} dir={languageDirection(locale.language)}>
  <h1>Enhanced YouTube<span>+</span></h1><p className="version">{version.version_name||version.version}</p>
  <InterfaceLanguagePicker compact/>
  <p id="status" role="status">{t(status)}</p>
  <button id="open" disabled={busy} onClick={()=>{void open();}}>{t(reload?'Обновить страницу YouTube':onYouTube?'Открыть панель':'Открыть YouTube')}</button>
  <button id="editor" className="secondary" disabled={busy} onClick={()=>{void openPage('OPEN_EDITOR','Не удалось открыть редактор. Попробуй ещё раз.');}}>{t('Создать главы и пояснения ↗')}</button>
  <button id="theme" className="secondary" disabled={busy} onClick={()=>{void openPage('OPEN_THEME_EDITOR','Не удалось открыть настройки оформления.');}}>{t('Настроить вид YouTube ↗')}</button>
  <details><summary>{t('Данные и восстановление')}</summary>
   <button id="transfer" className="secondary" disabled={busy} onClick={()=>{void openPage('OPEN_DATA_TRANSFER','Не удалось открыть перенос данных.');}}>{t('Перенести данные из другой версии ↗')}</button>
   <button id="reset-ui" className="secondary" disabled={busy} onClick={()=>{setBusy(true);void restoreStandardAppearance().then(result=>setStatus(result.warning||'Стандартное оформление восстановлено. Личные данные сохранены.'),()=>setStatus('Не удалось восстановить оформление. Попробуй ещё раз.')).finally(()=>setBusy(false));}}>{t('Вернуть стандартный вид YouTube')}</button>
  </details>
  <p className="hint">{t('Открой видео — инструменты появятся на странице. Оформление YouTube меняется только по твоему выбору.')}</p>
  <p className="hint"><a href={releaseConfiguration.helpUrl||(storeBuild?"help.html":"ui-guide.html")} target="_blank" rel="noopener noreferrer">{t('Помощь и поддержка')}</a></p>
  <p className="hint"><a href={releaseConfiguration.privacyUrl||"privacy.html"} target="_blank" rel="noopener noreferrer">{t('Данные и приватность')}</a></p>
 </main>;
}
