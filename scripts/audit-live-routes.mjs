import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const skin=JSON.parse(await readFile('public/examples/purple-youtube.json','utf8'));
const reports=[];await mkdir('test-results',{recursive:true});
for(const mobile of [false,true]){
 const profile=await mkdtemp(resolve(tmpdir(),'yte-live-routes-'));let context;
 try{
  context=await chromium.launchPersistentContext(profile,{channel:browserChannel,headless:true,viewport:mobile?{width:390,height:844}:{width:1440,height:1000},...(mobile?{isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}:{}),args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`]});
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');await worker.evaluate(skin=>chrome.storage.local.set({'yte:appearance:v1':{enabled:true,youtubeAccent:true,reduceEffects:true,profile:'Classic+',skin}}),skin);
  const page=context.pages()[0];page.setDefaultTimeout(8000);
  const routes=mobile?[['mobile-search','https://m.youtube.com/results?search_query=physics']]:[['shorts','https://www.youtube.com/shorts'],['channel-playlists','https://www.youtube.com/@YouTube/playlists'],['subscriptions','https://www.youtube.com/feed/subscriptions']];
  for(const [name,url]of routes){
   let stage='navigate';try{
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:25000});
    if(mobile)await page.locator('ytm-consent-bump-v2-renderer').waitFor({state:'visible',timeout:8000}).catch(()=>{});
    console.log('CONSENT DOM',name,JSON.stringify(await page.evaluate(()=>({host:location.hostname,tags:[...new Set([...document.querySelectorAll('*')].filter(el=>el.tagName.toLowerCase().includes('consent')).map(el=>el.tagName))],buttons:[...document.querySelectorAll('button')].map(el=>el.textContent?.trim()).filter(Boolean).slice(-15)}))));
    if(mobile){const more=page.getByRole('button',{name:/^(Читать дальше|Read more)$/i}).first();if(await more.isVisible().catch(()=>false))await more.click();}
    const reject=page.getByRole('button',{name:/^(Отклонить все|Reject all|Tout refuser|Alle ablehnen)$/i}).first();if(await reject.isVisible().catch(()=>false)){await reject.click();await page.waitForTimeout(700);}
    const dialog=page.locator('ytd-consent-bump-v2-lightbox');await dialog.locator('.body').waitFor({state:'visible',timeout:3000}).catch(()=>{});
    if(await dialog.locator('.body').isVisible()){const buttons=await dialog.getByRole('button').allTextContents();const index=buttons.findIndex(text=>/reject\s+all|отклонить\s+все|tout refuser|alle ablehnen/i.test(text));if(index<0)throw new Error('Unrecognized consent choice');await dialog.getByRole('button').nth(index).click();await dialog.waitFor({state:'hidden'});}
    stage='extension UI';await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root'),{},{timeout:10000});
    stage='site palette';await page.waitForFunction(()=>getComputedStyle(document.body).backgroundColor==='rgb(21, 16, 30)',{},{timeout:10000});
    const actual=await page.evaluate(()=>{
      const root=document.querySelector('ytm-app,ytd-app');const text=(document.querySelector('main,ytd-page-manager,ytm-app')?.textContent??'').slice(0,6000);
      const colors=root?{accent:getComputedStyle(root).getPropertyValue('--yt-spec-call-to-action').trim(),text:getComputedStyle(root).getPropertyValue('--yt-spec-text-primary').trim()}:null;
      return {url:location.href,root:root?.tagName??null,colors,shorts:Boolean(document.querySelector('ytd-shorts,ytd-reel-video-renderer,ytm-shorts-page')),mobile:Boolean(document.querySelector('ytm-app')),consentVisible:Boolean(document.querySelector('ytm-consent-bump-v2-renderer')?.getClientRects().length),loginGate:/sign in to|войдите.*аккаунт|войти.*подписк/i.test(text),title:document.title,body:getComputedStyle(document.body).backgroundColor};
    });
    await page.screenshot({path:`test-results/live-route-${name}.png`});
    const verified=Boolean(actual.root&&actual.colors?.accent==='#a855f7'&&actual.colors?.text==='#f4f0fa'&&(!mobile||actual.mobile)&&(name!=='shorts'||actual.shorts)&&!actual.consentVisible);
    reports.push({name,verified,...actual,scope:'Actual public YouTube DOM, no login/account changes; palette proof only, no playback or authoring claim.'});console.log(JSON.stringify(reports.at(-1)));
   }catch(error){const diagnostic=await page.evaluate(()=>({url:location.href,title:document.title,text:document.body?.innerText.slice(0,500),root:Boolean(document.querySelector('#yt-enhance-plus-root')),nativeStyle:Boolean(document.querySelector('#yte-youtube-appearance')),body:document.body?getComputedStyle(document.body).backgroundColor:''})).catch(()=>null);await page.screenshot({path:`test-results/live-route-${name}-failed.png`,timeout:3000}).catch(()=>{});reports.push({name,verified:false,stage,diagnostic,error:error.message});console.log(JSON.stringify(reports.at(-1)));}
  }
 }finally{await context?.close();await rm(profile,{recursive:true,force:true});}
}
await writeFile('test-results/live-routes-report.json',JSON.stringify(reports,null,2));
