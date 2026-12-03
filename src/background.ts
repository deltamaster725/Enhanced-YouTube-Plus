import {packagedInterfaceCatalog} from './interface-catalog';
export {};
import { backupRequest } from './backup-vault';
import {publicationRequest} from './publication-background';
import {CLEAN_PREVIEW_KEY,cleanPreviewRecord} from './clean-preview';
import {onboardingRequest,releaseOnboardingTab} from './onboarding-background';
import {appearanceRecoveryRequest} from './appearance-recovery-background';
import {initializeInstallation,dismissWelcome} from './installation';
let installationReady:Promise<void>=Promise.resolve();
chrome.runtime.onInstalled.addListener(details=>{installationReady=initializeInstallation(details.reason,chrome.runtime.getManifest().version);void installationReady.catch(()=>{});});
let registryQueue=Promise.resolve();
let ambientNoticeQueue:Promise<unknown>=Promise.resolve();
const registryKey='yte:open-videos';
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if(message?.type==='INTERFACE_CATALOG'){if(sender.id!==chrome.runtime.id||typeof message.language!=='string'){respond({ok:false});return;}void packagedInterfaceCatalog(message.language).then(catalog=>respond({ok:true,catalog}),()=>respond({ok:false}));return true;}
  if(message?.type==='STARTUP_DISMISS'){if(sender.id!==chrome.runtime.id){respond({ok:false});return;}void installationReady.then(dismissWelcome).then(()=>respond({ok:true}),()=>respond({ok:false,error:'Не удалось сохранить выбор.'}));return true;}
  if(typeof message?.type==='string'&&(message.type.startsWith('APPEARANCE_RECOVERY_')||['APPEARANCE_APPLY','APPEARANCE_RESET','APPEARANCE_UNDO'].includes(message.type))){if(sender.id!==chrome.runtime.id){respond({ok:false});return;}void appearanceRecoveryRequest(message).then(respond,reason=>respond({ok:false,error:(reason as Error).message}));return true;}
  if(typeof message?.type==='string'&&message.type.startsWith('ONBOARDING_')){if(sender.id!==chrome.runtime.id){respond({ok:false});return;}void installationReady.then(()=>onboardingRequest(message,sender.tab?.id)).then(respond,reason=>respond({ok:false,error:(reason as Error).message}));return true;}
  if(message?.type==='AMBIENT_NOTICE_CLAIM'){
    if(sender.id!==chrome.runtime.id){respond({ok:false});return;}
    const claim=ambientNoticeQueue.catch(()=>{}).then(async()=>{const key='yte:ambient-notice:v1';const data=await chrome.storage.local.get(key);if(data[key]===true)return {ok:true,show:false};await chrome.storage.local.set({[key]:true});return {ok:true,show:true};});ambientNoticeQueue=claim;void claim.then(respond,()=>respond({ok:false}));return true;
  }
  if(typeof message?.type==='string'&&message.type.startsWith('PUBLICATION_')){
    const trusted=sender.id===chrome.runtime.id&&Boolean(sender.url?.startsWith(chrome.runtime.getURL('')));
    void publicationRequest(message,trusted).then(result=>respond({ok:true,...result}),reason=>respond({ok:false,error:(reason as Error).message}));return true;
  }
  if(message?.type==='REGISTER_VIDEO_PAGE'){
    if(sender.tab?.id===undefined || !sender.url)return;
    let id:string|null=null;
    try{const url=new URL(sender.url);if(!['www.youtube.com','youtube.com','m.youtube.com'].includes(url.hostname))return;const candidate=message.videoId;if(candidate!==null && (typeof candidate!=='string' || !/^[\w-]{11}$/.test(candidate)))return;id=candidate;}catch{return;}
    const tabId=sender.tab.id;
    registryQueue=registryQueue.catch(()=>{}).then(async()=>{const data=await chrome.storage.session.get(registryKey);const registry={...(data[registryKey] as Record<string,string>|undefined)};if(id)registry[String(tabId)]=id;else delete registry[String(tabId)];await chrome.storage.session.set({[registryKey]:registry});});
    void registryQueue.then(()=>respond({ok:true}),()=>respond({ok:false}));return true;
  }
  if(typeof message?.type==='string' && message.type.startsWith('BACKUP_')){
    void backupRequest(message).then(result=>respond({ok:true,...result as object}),reason=>respond({ok:false,error:(reason as Error).message}));return true;
  }
  if(message?.type==='READ_VIDEO_CHAPTERS'){
    void (async()=>{
      if(typeof message.videoId!=='string' || !/^[\w-]{11}$/.test(message.videoId))throw new Error('Для импорта открой редактор конкретного видео.');
      await registryQueue.catch(()=>{});
      const data=await chrome.storage.session.get(registryKey);const registry=data[registryKey] as Record<string,string>|undefined;
      const tabs=await chrome.tabs.query({});
      for(const tab of tabs){
        if(tab.id===undefined || registry?.[String(tab.id)]!==message.videoId)continue;
        try{const result=await chrome.tabs.sendMessage(tab.id,{type:'READ_PAGE_CHAPTERS',videoId:message.videoId});if(result?.ok && result.doc)return result;}
        catch{/* inaccessible tab; try other matching tabs */}
      }
      throw new Error('Открой это видео в YouTube и раскрой описание, список глав или комментарии с таймкодами. Затем повтори импорт.');
    })().then(respond,reason=>respond({ok:false,error:(reason as Error).message}));return true;
  }
  if(message?.type==='OPEN_THEME_EDITOR'){const setting=typeof message.setting==='string'?message.setting.slice(0,180):'';void chrome.tabs.create({url:chrome.runtime.getURL(`theme.html${setting?`?setting=${encodeURIComponent(setting)}`:''}`)}).then(()=>respond({ok:true}),()=>respond({ok:false}));return true;}
  if(message?.type==='OPEN_DATA_TRANSFER'){void chrome.tabs.create({url:chrome.runtime.getURL('transfer.html')}).then(()=>respond({ok:true}),()=>respond({ok:false}));return true;}
  if (message?.type === 'OPEN_UI_GUIDE') {
    void chrome.tabs.create({ url: chrome.runtime.getURL('ui-guide.html') }).then(() => respond({ ok:true }), () => respond({ ok:false }));
    return true;
  }
  if (message?.type !== 'OPEN_EDITOR') return;
  const videoId = typeof message.videoId === 'string' && /^[\w-]{11}$/.test(message.videoId) ? message.videoId : '';
  void chrome.tabs.create({ url: chrome.runtime.getURL(`editor.html${videoId ? `?videoId=${videoId}` : ''}`) }).then(() => respond({ ok: true }), () => respond({ ok: false }));
  return true;
});

chrome.tabs.onRemoved.addListener(tabId=>{
  releaseOnboardingTab(tabId);
  void chrome.storage.local.get(CLEAN_PREVIEW_KEY).then(data=>{if(cleanPreviewRecord(data[CLEAN_PREVIEW_KEY])?.owner===tabId)return chrome.storage.local.remove(CLEAN_PREVIEW_KEY);}).catch(()=>{});
  registryQueue=registryQueue.catch(()=>{}).then(async()=>{const data=await chrome.storage.session.get(registryKey);const registry={...(data[registryKey] as Record<string,string>|undefined)};delete registry[String(tabId)];await chrome.storage.session.set({[registryKey]:registry});});
});
chrome.tabs.onUpdated.addListener((tabId,change)=>{if(!change.url||change.url.startsWith(chrome.runtime.getURL('theme.html')))return;void chrome.storage.local.get(CLEAN_PREVIEW_KEY).then(data=>{if(cleanPreviewRecord(data[CLEAN_PREVIEW_KEY])?.owner===tabId)return chrome.storage.local.remove(CLEAN_PREVIEW_KEY);}).catch(()=>{});});
