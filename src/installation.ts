import {APPEARANCE_KEY,standardAppearance} from './appearance-model';
export const STARTUP_KEY='yte:startup:v1';
export type Startup={schemaVersion:1;welcome:'offered'|'dismissed';version:string};
export function startupRecord(value:unknown):Startup|null{const item=value as Startup;return item?.schemaVersion===1&&['offered','dismissed'].includes(item.welcome)&&typeof item.version==='string'?item:null;}
export async function initializeInstallation(reason:string,version:string){
 if(reason!=='install'&&reason!=='update')return;
 const data=await chrome.storage.local.get(null),previous=startupRecord(data[STARTUP_KEY]);
 const existing=Object.keys(data).some(key=>key.startsWith('yte:')&&key!==STARTUP_KEY);
 // An update (including an unpacked reload) never overwrites personal choices.
 if(reason==='install'&&!existing&&!previous){await chrome.storage.local.set({[APPEARANCE_KEY]:structuredClone(standardAppearance),[STARTUP_KEY]:{schemaVersion:1,welcome:'offered',version} satisfies Startup});return;}
 if(previous)await chrome.storage.local.set({[STARTUP_KEY]:{...previous,version}});
}
export async function dismissWelcome(){const data=await chrome.storage.local.get(STARTUP_KEY),record=startupRecord(data[STARTUP_KEY]);if(record)await chrome.storage.local.set({[STARTUP_KEY]:{...record,welcome:'dismissed'}});}
