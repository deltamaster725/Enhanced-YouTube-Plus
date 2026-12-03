import {interfaceLanguages} from './interface-language';
export type InterfaceCatalog={schemaVersion:1;language:string;messages:Record<string,string>};
export function validateInterfaceCatalog(value:unknown,language:string):InterfaceCatalog{
 const data=value as Partial<InterfaceCatalog>|null;
 if(!interfaceLanguages.includes(language)||!data||data.schemaVersion!==1||data.language!==language||!data.messages||typeof data.messages!=='object'||Array.isArray(data.messages))throw new Error('Invalid interface catalog.');
 const placeholders=(text:string)=>JSON.stringify((text.match(/\{[A-Za-z][A-Za-z0-9_]*\}/g)||[]).sort());
 const messages:Record<string,string>=Object.create(null);
 const entries=Object.entries(data.messages);if(entries.length>10000)throw new Error('Interface catalog is too large.');
 for(const [key,text] of entries){if(['__proto__','constructor','prototype'].includes(key.trim())||!key.trim()||key.length>10000||typeof text!=='string'||!text.trim()||text.length>20000)throw new Error('Invalid interface message.');if(placeholders(key)!==placeholders(text))throw new Error('Interface message placeholders do not match.');messages[key.trim()]=text.trim();}
 return {schemaVersion:1,language,messages};
}
const pending=new Map<string,Promise<InterfaceCatalog|null>>();
export function packagedInterfaceCatalog(language:string):Promise<InterfaceCatalog|null>{
 if(!interfaceLanguages.includes(language))return Promise.resolve(null);
 let request=pending.get(language);if(request)return request;
 request=(async()=>{try{const response=await fetch(chrome.runtime.getURL(`locales/${language}.json`),{credentials:'omit'});if(!response.ok)return null;const text=await response.text();if(text.length>1_000_000)return null;return validateInterfaceCatalog(JSON.parse(text),language);}catch{return null;}})();
 pending.set(language,request);return request;
}
