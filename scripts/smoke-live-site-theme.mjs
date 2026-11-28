import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const profile=await mkdtemp(resolve(tmpdir(),'yte-live-site-'));let context;
try{
 context=await chromium.launchPersistentContext(profile,{channel:browserChannel,headless:true,viewport:{width:1440,height:1000},args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`]});
 const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
 const data=JSON.parse(await readFile('test-results/youtube-theme-export.json','utf8'));
 await worker.evaluate(async appearance=>chrome.storage.local.set({'yte:appearance:v1':appearance}),data.appearance);
 const page=context.pages()[0];
 for(const [name,url] of [['home','https://www.youtube.com/'],['search','https://www.youtube.com/results?search_query=научный+подкаст'],['channel','https://www.youtube.com/@YouTube'],['watch','https://www.youtube.com/watch?v=OzybUUhJNcs']]){
  try{await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});}catch(error){if(!error.message.includes('ERR_ABORTED'))throw error;await page.waitForLoadState('domcontentloaded');await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});}
  if(name==='home'){
   const dialog=page.locator('ytd-consent-bump-v2-lightbox');await dialog.locator('.body').waitFor({state:'visible',timeout:8000}).catch(()=>{});
   if(await dialog.locator('.body').isVisible()){const buttons=await dialog.getByRole('button',{includeHidden:true}).allTextContents();console.log('CONSENT BUTTONS',JSON.stringify(buttons));await page.screenshot({path:'test-results/live-site-consent.png'});const index=buttons.findIndex(text=>/отклонить\s+все|reject\s+all|tout refuser|alle ablehnen/i.test(text));if(index<0)throw Error('Consent choice not recognized');await dialog.getByRole('button',{includeHidden:true}).nth(index).click();await dialog.waitFor({state:'hidden',timeout:10000});await page.waitForTimeout(1000);}
  }
  await page.waitForFunction(()=>getComputedStyle(document.body).backgroundColor==='rgb(23, 16, 32)',{},{timeout:15000});
  await page.waitForFunction(()=>{const root=document.querySelector('#yte-site-backdrop')?.shadowRoot;return root?.querySelectorAll('img').length===2 && [...root.querySelectorAll('img')].every(image=>image.complete&&image.naturalWidth>0);},{},{timeout:15000});
  if(data.appearance.skin.assets?.youtubeLogo){await page.waitForFunction(()=>{const logo=document.querySelector('ytd-topbar-logo-renderer #logo');return logo&&getComputedStyle(logo).backgroundImage.includes('data:image/webp');},{},{timeout:15000});}
  const sidebar=await page.evaluate(()=>({persistent:document.querySelector('ytd-app')?.hasAttribute('guide-persistent-and-visible'),margin:document.querySelector('ytd-page-manager')?getComputedStyle(document.querySelector('ytd-page-manager')).marginInlineStart:''}));if(sidebar.persistent)assert.equal(sidebar.margin,`${data.appearance.skin.site.sidebarWidth}px`);
  const actual=await page.evaluate(()=>({app:getComputedStyle(document.querySelector('ytd-app')).backgroundColor,accent:getComputedStyle(document.querySelector('ytd-app')).getPropertyValue('--yt-spec-call-to-action').trim(),text:getComputedStyle(document.querySelector('ytd-app')).getPropertyValue('--yt-spec-text-primary').trim(),header:getComputedStyle(document.querySelector('ytd-masthead #background')).backgroundColor,images:document.querySelector('#yte-site-backdrop').shadowRoot.querySelectorAll('img').length,body:getComputedStyle(document.body).backgroundColor}));
  assert.equal(actual.app,'rgba(0, 0, 0, 0)');assert.equal(actual.accent,'#a855f7');assert.equal(actual.text,'#edf0f9');
  if(name==='search'||name==='watch'){
    const title=page.locator(name==='search'?'#video-title yt-formatted-string':'ytd-watch-metadata h1').first();await title.waitFor({timeout:15000});
    const color=await title.evaluate(el=>getComputedStyle(el).color);assert.equal(color,'rgb(237, 240, 249)');console.log(JSON.stringify({route:name,visibleTitleColor:color,verified:true}));
  }
  await page.waitForTimeout(800);await page.screenshot({path:`test-results/live-site-${name}.png`});console.log(JSON.stringify({verified:true,route:name,url:page.url(),...actual,source:'TEMP PROFILE; no account or channel modifications'}));
 }
}catch(error){console.log('LIVE SITE NOT VERIFIED:',error.message);process.exitCode=1;}
finally{await context?.close();if(profile.startsWith(resolve(tmpdir(),'yte-live-site-')))await rm(profile,{recursive:true,force:true});}
