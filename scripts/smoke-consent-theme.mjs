import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const profile=await mkdtemp(resolve(tmpdir(),'yte-consent-theme-'));let context;
try{
 context=await chromium.launchPersistentContext(profile,{channel:browserChannel,headless:true,args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`]});
 await reportBrowser(context);const skin=JSON.parse(await readFile('public/examples/purple-youtube.json','utf8'));const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
 await context.route('https://*.youtube.com/**',route=>{const mobile=new URL(route.request().url()).hostname==='m.youtube.com';const root=mobile?'ytm-app':'ytd-app',consent=mobile?'ytm-consent-bump-v2-renderer':'ytd-consent-bump-v2-lightbox';return route.fulfill({contentType:'text/html',body:`<!doctype html><style>body{background:#ffffff;color:#0f0f0f;font:16px Arial}h2,p,button{color:#0f0f0f}.eom-dialog{background:#fff;padding:20px}.ytSpecButtonShapeNextFilledTonal{color:#0f0f0f;background:#f2f2f2}.ytSpecButtonShapeNextFilledBlue{color:#fff;background:#065fd4}</style><${root}><h1>Search results</h1><${consent}><div class="eom-dialog"><h2><span>Consent heading</span></h2><p><span>Consent explanation</span></p><button class="ytSpecButtonShapeNextHost ytSpecButtonShapeNextFilledTonal" onclick="this.dataset.clicked='yes'"><span>Reject all</span></button><button class="ytSpecButtonShapeNextHost ytSpecButtonShapeNextFilledBlue"><span>Accept all</span></button></div></${consent}></${root}>`});});
 const page=context.pages()[0];
 for(const host of ['www.youtube.com','m.youtube.com']){
  await worker.evaluate(skin=>chrome.storage.local.set({'yte:appearance:v1':{enabled:false,youtubeAccent:true,reduceEffects:true,profile:'Classic+',skin}}),skin);
  await page.goto(`https://${host}/results?search_query=fixture`);await page.locator('#yt-enhance-plus-root').waitFor({state:'attached'});
  const read=()=>page.locator('.eom-dialog').evaluate(node=>{const h=node.querySelector('h2 span'),p=node.querySelector('p span'),reject=node.querySelector('button'),accept=node.querySelectorAll('button')[1];return {heading:getComputedStyle(h).color,paragraph:getComputedStyle(p).color,reject:getComputedStyle(reject).color,rejectBackground:getComputedStyle(reject).backgroundColor,accept:getComputedStyle(accept).color,acceptBackground:getComputedStyle(accept).backgroundColor};});const baseline=await read();
  await worker.evaluate(skin=>chrome.storage.local.set({'yte:appearance:v1':{enabled:true,youtubeAccent:true,reduceEffects:true,profile:'Classic+',skin}}),skin);await page.waitForFunction(()=>getComputedStyle(document.body).backgroundColor==='rgb(21, 16, 30)');assert.deepEqual(await read(),baseline);
  await page.getByRole('button',{name:'Reject all',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Reject all',exact:true}).getAttribute('data-clicked'),'yes');
 }
 console.log('PASS: mobile/desktop consent heading, body and button contrast preserved while site theme applies; consent controls remain clickable.');
}finally{await context?.close();await rm(profile,{recursive:true,force:true});}
