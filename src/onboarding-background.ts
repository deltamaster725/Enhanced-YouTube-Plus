import {ONBOARDING_KEY,ONBOARDING_LOCK_KEY,createOnboardingDraft,onboardingDataKeys,onboardingRecord,onboardingWrites,validateOnboardingDraft} from './onboarding-model';
import {STARTUP_KEY,startupRecord} from './installation';
let queue:Promise<unknown>=Promise.resolve();
type Lease={owner:number;expires:number};
const lease=(value:unknown)=>{const item=value as Lease;return item&&Number.isSafeInteger(item.owner)&&Number.isFinite(item.expires)?item:null;};
export function onboardingRequest(message:Record<string,unknown>,tabId:number|undefined){
 const run=queue.catch(()=>{}).then(async()=>{
  const values=await chrome.storage.local.get([...onboardingDataKeys,ONBOARDING_LOCK_KEY,STARTUP_KEY]);const record=onboardingRecord(values[ONBOARDING_KEY]),lock=lease(values[ONBOARDING_LOCK_KEY]);
  if(message.type==='ONBOARDING_CREATOR_DONE'){await chrome.storage.local.set({[ONBOARDING_KEY]:{...record,creator:true}});return {ok:true};}
  if(tabId===undefined)throw new Error('Открой настройку на странице YouTube.');
  if(message.type==='ONBOARDING_CLAIM'){
   if(message.manual!==true&&record.viewer)return {ok:true,open:false};
   const startup=startupRecord(values[STARTUP_KEY]);if(message.manual!==true&&startup)return {ok:true,open:false,invitation:startup.welcome==='offered'};
   if(lock&&lock.owner!==tabId&&lock.expires>Date.now())return {ok:true,open:false,inOtherTab:true};
   const draft=record.viewerDraft??createOnboardingDraft(values);await chrome.storage.local.set({[ONBOARDING_LOCK_KEY]:{owner:tabId,expires:Date.now()+300_000}});return {ok:true,open:true,draft,owner:tabId};
  }
  if(!lock||lock.owner!==tabId)throw new Error('Настройка уже открыта в другой вкладке.');
  if(message.type==='ONBOARDING_PING'){await chrome.storage.local.set({[ONBOARDING_LOCK_KEY]:{owner:tabId,expires:Date.now()+300_000}});return {ok:true};}
  if(message.type==='ONBOARDING_SAVE'||message.type==='ONBOARDING_RELEASE'){
   const draft=validateOnboardingDraft(message.draft);await chrome.storage.local.set({[ONBOARDING_KEY]:{...record,viewerDraft:draft},[ONBOARDING_LOCK_KEY]:{owner:tabId,expires:Date.now()+300_000}});
   if(message.type==='ONBOARDING_RELEASE')await chrome.storage.local.remove(ONBOARDING_LOCK_KEY);return {ok:true};
  }
  if(message.type==='ONBOARDING_FINISH'){const writes=onboardingWrites(validateOnboardingDraft(message.draft),record,message.apply===true);await chrome.storage.local.set(writes);await chrome.storage.local.remove(ONBOARDING_LOCK_KEY);return {ok:true};}
  if(message.type==='ONBOARDING_RESTART')return {ok:true,draft:createOnboardingDraft(values)};
  throw new Error('Неизвестное действие первоначальной настройки.');
 });queue=run;return run;
}
export function releaseOnboardingTab(tabId:number){const run=queue.catch(()=>{}).then(async()=>{const data=await chrome.storage.local.get(ONBOARDING_LOCK_KEY);if(lease(data[ONBOARDING_LOCK_KEY])?.owner===tabId)await chrome.storage.local.remove(ONBOARDING_LOCK_KEY);});queue=run;void run.catch(()=>{});}
