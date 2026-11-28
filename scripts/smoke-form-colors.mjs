import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';
import {mkdtemp,mkdir,readFile,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');const profile=await mkdtemp(resolve(tmpdir(),'yte-form-colors-'));let context;
try{
 context=await chromium.launchPersistentContext(profile,{channel:browserChannel,headless:true,viewport:{width:1440,height:1050},args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`]});await reportBrowser(context);context.setDefaultTimeout(12000);
 const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');const skin=JSON.parse(await readFile('public/examples/purple-youtube.json','utf8'));const id='abcdefghijk';
 const set=async(colors,enabled=true)=>worker.evaluate(({skin,colors,enabled})=>chrome.storage.local.set({'yte:appearance:v1':{enabled,youtubeAccent:true,reduceEffects:true,profile:'Custom',skin:{...skin,colors}}}),{skin,colors,enabled});
 await worker.evaluate(()=>chrome.storage.local.set({'yte:onboarding:v1':{viewer:true,creator:true}}));await set(skin.colors);
 const editor=context.pages()[0];await editor.goto(worker.url().replace('background.js',`editor.html?videoId=${id}`));await editor.getByRole('button',{name:'Визуальная локализация',exact:true}).click();await editor.getByRole('button',{name:'Добавить элемент',exact:true}).click();
 const textarea=editor.getByLabel('Текст визуального элемента',{exact:true}),select=editor.getByLabel('Вид нового элемента',{exact:true});
 await editor.waitForFunction(()=>getComputedStyle(document.documentElement).colorScheme==='dark');
 async function check(field,color,background){await field.evaluate((el,{color,background})=>new Promise((resolve,reject)=>{let attempts=0;const check=()=>{const css=getComputedStyle(el);if(css.color===color&&css.backgroundColor===background)resolve();else if(++attempts>60)reject(new Error(`Unexpected colors ${css.color} / ${css.backgroundColor}`));else setTimeout(check,20);};check();}),{color,background});}
 await check(textarea,'rgb(244, 240, 250)','rgb(33, 24, 44)');await check(select,'rgb(244, 240, 250)','rgb(33, 24, 44)');await textarea.fill('Читаемый текст');
 const light={...skin.colors,background:'#fafafa',surface:'#ffffff',text:'#161616',muted:'#555555'};await set(light);await editor.waitForFunction(()=>getComputedStyle(document.documentElement).colorScheme==='light');await check(textarea,'rgb(22, 22, 22)','rgb(255, 255, 255)');await check(select,'rgb(22, 22, 22)','rgb(255, 255, 255)');assert.equal(await textarea.inputValue(),'Читаемый текст');
 await set(skin.colors);await check(textarea,'rgb(244, 240, 250)','rgb(33, 24, 44)');await mkdir('test-results',{recursive:true});await editor.getByRole('region',{name:'Редактор визуальной локализации',exact:true}).screenshot({path:'test-results/form-colors-editor.png'});
 await context.route('https://www.youtube.com/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html dark><style>html[dark]{color-scheme:dark}body{background:#0f0f0f;color:#eee}</style><ytd-app><label>Native select <select id="native-select"><option>One</option><option>Two</option></select></label><input id="native-input" value="YouTube field"></ytd-app></html>'}));
 const page=await context.newPage();await page.goto('https://www.youtube.com/');await page.waitForFunction(()=>getComputedStyle(document.documentElement).colorScheme==='dark');await set(light);await page.waitForFunction(()=>getComputedStyle(document.documentElement).colorScheme==='light');await page.locator('#native-select').selectOption({label:'Two'});assert.equal(await page.locator('#native-select').inputValue(),'Two');
 await page.evaluate(()=>{const button=document.createElement('button');button.id='filled-action';button.className='ytSpecButtonShapeNextHost ytSpecButtonShapeNextFilledBlue';button.innerHTML='<span>Подписаться</span>';button.style.cssText='background:white;color:black';document.querySelector('ytd-app').append(button);});
 const action=page.locator('#filled-action');
 await set({...light,accent:'#4c1d95'});await check(action,'rgb(255, 255, 255)','rgb(76, 29, 149)');await check(action.locator('span'),'rgb(255, 255, 255)','rgba(0, 0, 0, 0)');
 await set({...skin.colors,accent:'#facc15'});await check(action,'rgb(16, 19, 26)','rgb(250, 204, 21)');await check(action.locator('span'),'rgb(16, 19, 26)','rgba(0, 0, 0, 0)');
 await set(light,false);await page.waitForFunction(()=>!document.querySelector('#yte-youtube-appearance')?.textContent);assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).colorScheme),'dark');assert.equal(await page.locator('#native-input').inputValue(),'YouTube field');await check(action,'rgb(0, 0, 0)','rgb(255, 255, 255)');
 console.log('PASS: editor text/select colors follow dark/light palette without losing input; native YouTube controls follow site scheme despite original dark CSS, remain functional and restore on disable.');
}finally{await context?.close();await rm(profile,{recursive:true,force:true});}
