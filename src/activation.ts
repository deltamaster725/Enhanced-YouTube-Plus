/** Activation follows the sites included in this build. */
export function supportedYouTube(url = '') {
  try { const page=new URL(url);return chrome.runtime.getManifest().content_scripts?.some(entry=>entry.matches?.includes(`${page.origin}/*`))??false; }
  catch { return false; }
}
export async function connectYouTube(tab:chrome.tabs.Tab) {
  if(tab.id===undefined||!supportedYouTube(tab.url))throw Error('Открой YouTube.');
  const version=chrome.runtime.getManifest().version;
  let current:{ok?:boolean;version?:string}|undefined;
  try{current=await chrome.tabs.sendMessage(tab.id,{type:'PING'});}catch{/* Existing tabs may predate installation. */}
  if(current?.ok)return {needsReload:current.version!==version};
  if(new URL(tab.url!).hostname!=='studio.youtube.com')await chrome.scripting.executeScript({target:{tabId:tab.id},files:['preview-main.js'],world:'MAIN'});
  await chrome.scripting.executeScript({target:{tabId:tab.id},files:['content.js']});
  const connected=await chrome.tabs.sendMessage(tab.id,{type:'PING'});
  if(!connected?.ok)throw Error('Не удалось подключиться к странице.');
  return {needsReload:connected.version!==version};
}
