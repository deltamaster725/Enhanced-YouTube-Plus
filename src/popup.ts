import {restoreStandardAppearance} from './appearance-recovery-client';
export {};
document.querySelector('.version')!.textContent=chrome.runtime.getManifest().version_name||chrome.runtime.getManifest().version;
const status = document.querySelector<HTMLElement>('#status')!;
const openButton = document.querySelector<HTMLButtonElement>('#open')!;
let activeTab: chrome.tabs.Tab | undefined;
let needsReload=false;
function supported(url = '') { return /^https:\/\/(www\.|m\.|studio\.)?youtube\.com\//.test(url); }
void chrome.tabs.query({ active: true, currentWindow: true }).then(async tabs => {
  activeTab = tabs[0];
  if (!activeTab?.id || !supported(activeTab.url)) { status.textContent = 'Открой видео YouTube или YouTube Studio. Редактор можно открыть прямо сейчас.'; openButton.disabled = true; return; }
  try { const result = await chrome.tabs.sendMessage(activeTab.id, { type: 'PING' });needsReload=Boolean(result?.ok&&result.version!==chrome.runtime.getManifest().version);if(needsReload){status.textContent='Расширение обновилось. Сохрани незавершённые правки в Studio, затем обнови страницу.';openButton.textContent='Обновить страницу YouTube';}else status.textContent = result?.ok ? `Подключено · версия ${result.version}` : 'Нажми кнопку ниже, чтобы подключить панель.'; }
  catch { status.textContent = 'Панель не подключена. Нажми кнопку ниже — попробуем подключить её заново.'; }
}).catch(() => { status.textContent = 'Не удалось определить вкладку. Перезагрузи YouTube и открой это окно снова.'; });
openButton.addEventListener('click', () => { void (async () => {
  if (!activeTab?.id || !supported(activeTab.url)) return;
  openButton.disabled = true;
  try {
    if(needsReload){await chrome.tabs.reload(activeTab.id);window.close();return;}
    try { await chrome.tabs.sendMessage(activeTab.id, { type: 'PING' }); }
    catch { if(!activeTab.url?.startsWith('https://studio.youtube.com/'))await chrome.scripting.executeScript({target:{tabId:activeTab.id},files:['preview-main.js'],world:'MAIN'});await chrome.scripting.executeScript({ target: { tabId: activeTab.id }, files: ['content.js'] }); }
    await chrome.tabs.sendMessage(activeTab.id, { type: 'OPEN_PANEL' }); window.close();
  } catch { status.textContent = 'Браузер не дал доступ к вкладке. Разреши расширению доступ к YouTube в его настройках, затем перезагрузи страницу.'; }
  finally { openButton.disabled = false; }
})(); });
document.querySelector('#editor')!.addEventListener('click', () => {
  let videoId = '';
  if (activeTab?.url && supported(activeTab.url)) { const url = new URL(activeTab.url); videoId = url.searchParams.get('v') || /^\/video\/([\w-]{11})(?:\/|$)/.exec(url.pathname)?.[1] || ''; }
  void chrome.runtime.sendMessage({ type: 'OPEN_EDITOR', videoId }).then(() => window.close()).catch(() => { status.textContent = 'Не удалось открыть редактор. Обнови расширение.'; });
});
document.querySelector('#reset-ui')?.addEventListener('click', () => {
  void restoreStandardAppearance().then(result => { status.textContent = result.warning||'Стандартное оформление восстановлено на открытых страницах. Наборы и личные данные сохранены.'; }).catch(reason => { status.textContent = `Не удалось восстановить оформление: ${reason.message}`; });
});

document.querySelector('#theme')?.addEventListener('click',()=>{void chrome.runtime.sendMessage({type:'OPEN_THEME_EDITOR'}).then(()=>window.close(),()=>{status.textContent='Не удалось открыть редактор оформления.';});});
document.querySelector('#transfer')?.addEventListener('click',()=>{void chrome.runtime.sendMessage({type:'OPEN_DATA_TRANSFER'}).then(()=>window.close(),()=>{status.textContent='Не удалось открыть перенос данных.';});});
