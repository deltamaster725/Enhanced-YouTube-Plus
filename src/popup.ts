import {restoreStandardAppearance} from './appearance-recovery-client';
import {connectYouTube,supportedYouTube} from './activation';
document.querySelector('.version')!.textContent=chrome.runtime.getManifest().version_name||chrome.runtime.getManifest().version;
const status=document.querySelector<HTMLElement>('#status')!;
const openButton=document.querySelector<HTMLButtonElement>('#open')!;
let activeTab:chrome.tabs.Tab|undefined;
let needsReload=false;
const ready=chrome.tabs.query({active:true,currentWindow:true}).then(async tabs=>{
  activeTab=tabs[0];
  if(activeTab?.id===undefined||!supportedYouTube(activeTab.url)){
    status.textContent='Начни с YouTube. Аккаунт расширения и ключи не нужны.';
    openButton.textContent='Открыть YouTube';return;
  }
  try{
    ({needsReload}=await connectYouTube(activeTab));
    status.textContent=needsReload?'Доступна новая версия. Сохрани правки на странице перед обновлением.':'Готово к работе. Настройка оформления — по желанию.';
    openButton.textContent=needsReload?'Обновить страницу YouTube':'Открыть панель';
  }catch{
    status.textContent='Не удалось подключиться. Нажми «Открыть панель», чтобы повторить. Если браузер ограничил доступ, разреши его для YouTube в настройках расширения.';
    openButton.textContent='Открыть панель';
  }
}).catch(()=>{status.textContent='Открой YouTube кнопкой ниже.';openButton.textContent='Открыть YouTube';});
void ready.finally(()=>{openButton.disabled=false;});
openButton.addEventListener('click',()=>{void(async()=>{
  openButton.disabled=true;
  try{
    await ready;
    if(activeTab?.id===undefined||!supportedYouTube(activeTab.url)){
      await chrome.tabs.create({url:'https://www.youtube.com/'});window.close();return;
    }
    if(needsReload){await chrome.tabs.reload(activeTab.id);window.close();return;}
    const connected=await connectYouTube(activeTab);
    if(connected.needsReload){needsReload=true;status.textContent='Сохрани правки на странице и обнови её.';openButton.textContent='Обновить страницу YouTube';return;}
    await chrome.tabs.sendMessage(activeTab.id,{type:'OPEN_PANEL'});window.close();
  }catch{status.textContent='Браузер не дал открыть панель. Разреши доступ к YouTube в настройках расширения и повтори.';}
  finally{openButton.disabled=false;}
})();});
document.querySelector('#editor')!.addEventListener('click',()=>{
  let videoId='';
  if(activeTab?.url&&supportedYouTube(activeTab.url)){const url=new URL(activeTab.url);videoId=url.searchParams.get('v')||/^\/video\/([\w-]{11})(?:\/|$)/.exec(url.pathname)?.[1]||'';}
  void chrome.runtime.sendMessage({type:'OPEN_EDITOR',videoId}).then(()=>window.close()).catch(()=>{status.textContent='Не удалось открыть редактор. Попробуй ещё раз.';});
});
document.querySelector('#reset-ui')?.addEventListener('click',()=>{void restoreStandardAppearance().then(result=>{status.textContent=result.warning||'Стандартное оформление восстановлено. Личные данные сохранены.';}).catch(()=>{status.textContent='Не удалось восстановить оформление. Попробуй ещё раз.';});});
document.querySelector('#theme')?.addEventListener('click',()=>{void chrome.runtime.sendMessage({type:'OPEN_THEME_EDITOR'}).then(()=>window.close(),()=>{status.textContent='Не удалось открыть настройки оформления.';});});
document.querySelector('#transfer')?.addEventListener('click',()=>{void chrome.runtime.sendMessage({type:'OPEN_DATA_TRANSFER'}).then(()=>window.close(),()=>{status.textContent='Не удалось открыть перенос данных.';});});
