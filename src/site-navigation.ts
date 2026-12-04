export const SITE_NAVIGATION_KEY='yte:site-navigation:v1';
export const sidebarItems=['kids','lab','premium','music','gaming','news','sports','courses','podcasts','live','shopping','trending'] as const;
export type SidebarItem=typeof sidebarItems[number];
export type SiteNavigation={hideShorts:boolean;hidden:SidebarItem[];compact:boolean};
export const defaultSiteNavigation:SiteNavigation={hideShorts:false,hidden:['kids','lab'],compact:false};
export function validateSiteNavigation(value:unknown):SiteNavigation{
 const data=value as SiteNavigation;
 if(!data||typeof data.hideShorts!=='boolean'||typeof data.compact!=='boolean'||!Array.isArray(data.hidden)||data.hidden.some(item=>!sidebarItems.includes(item)))throw Error('Некорректные настройки меню.');
 return {hideShorts:data.hideShorts,compact:data.compact,hidden:[...new Set(data.hidden)]};
}
export function classifySidebarLink(href:string):SidebarItem|'shorts'|null{
 let url:URL;try{url=new URL(href,'https://www.youtube.com');}catch{return null;}
 const host=url.hostname.toLowerCase(),path=url.pathname.replace(/\/$/,'');
 if(host==='youtubekids.com'||host.endsWith('.youtubekids.com'))return 'kids';
 if(host==='music.youtube.com')return 'music';
 if(!['youtube.com','www.youtube.com','m.youtube.com'].includes(host))return null;
 if(/^\/shorts(?:\/|$)/.test(path))return 'shorts';
 if(path==='/kids')return 'kids';
 if(/^\/(?:new|testtube|labs|experiments|experimental)(?:\/|$)/.test(path))return 'lab';
 if(path==='/premium')return 'premium';
 if(path==='/gaming')return 'gaming';
 const browse:Record<string,SidebarItem>={'/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ':'music','/channel/UCYfdidRxbB8Qhf0Nx7ioOYw':'news','/channel/UCEgdi0XIXXZ-qJOFPf4JSKw':'sports','/channel/UC4R8DWoMoI7CAwX8_LjQHig':'live','/feed/courses':'courses','/podcasts':'podcasts','/feed/storefront':'shopping','/feed/trending':'trending'};
 return browse[path]??null;
}
