export function validateStoreConfiguration(value){
 if(!value||!['edge','chrome'].includes(value.channel))throw Error('Store channel must be edge or chrome.');
 const https=(field,api=false)=>{if(value[field]==null||value[field]==='')return null;if(typeof value[field]!=='string')throw Error('Invalid '+field);const u=new URL(value[field]);if(u.protocol!=='https:'||u.username||u.password||u.hostname.includes('*')||['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.hostname.endsWith('.localhost')||(api&&(u.search||u.hash)))throw Error(field+' must be a fixed public HTTPS URL.');return api?u.href.replace(/\/+$/,''):u.href;};
 const supportEmail=value.supportEmail||null;if(supportEmail&&(typeof supportEmail!=='string'||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(supportEmail)||/[?&#]/.test(supportEmail)))throw Error('Invalid supportEmail.');
 return {channel:value.channel,publicationEndpoint:https('publicationEndpoint',true),privacyUrl:https('privacyUrl'),helpUrl:https('helpUrl'),supportUrl:https('supportUrl'),supportEmail,homepageUrl:https('homepageUrl')};
}
export function storeManifest(base,config){
 const manifest=structuredClone(base);delete manifest.optional_host_permissions;delete manifest.host_permissions;delete manifest.homepage_url;
 manifest.permissions=['storage','activeTab','scripting'];manifest.version_name=manifest.version;
 for(const entry of manifest.content_scripts)entry.matches=entry.matches.filter(pattern=>pattern!=='https://m.youtube.com/*');
 if(config.publicationEndpoint)manifest.optional_host_permissions=[`https://${new URL(config.publicationEndpoint).hostname}/*`];
 if(config.homepageUrl)manifest.homepage_url=config.homepageUrl;
 return manifest;
}
export function submissionBlockers(config){const missing=[];if(!config.privacyUrl)missing.push('Публичный HTTPS-адрес политики конфиденциальности');if(!config.supportUrl&&!config.supportEmail)missing.push('Контакт поддержки: сайт или почта');return missing;}
