import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';
import {mkdtemp,mkdir,readFile,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const profile=await mkdtemp(resolve(tmpdir(),'yte-data-'));
let context;
try{
  context=await chromium.launchPersistentContext(profile,{channel:browserChannel,headless:true,viewport:{width:1440,height:1050},args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`,'--autoplay-policy=no-user-gesture-required']});
  await reportBrowser(context);context.setDefaultTimeout(12000);
  const wav=Buffer.alloc(44+180*8000,128);wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(8000,28);wav.writeUInt16LE(1,32);wav.writeUInt16LE(8,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
  const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><style>body{background:#10121a;color:white;font:16px 'Segoe UI';padding:30px}#movie_player{position:relative;background:#182132;width:950px;height:530px}video{width:100%;height:100%}.ytp-progress-bar-container{position:absolute;bottom:40px;left:20px;right:20px;height:6px}.ytp-progress-list{height:6px;background:#555}.ytp-play-progress{height:6px;width:10%;background:red}</style><body><ytd-watch-metadata><h1>Данные и инструменты · демонстрационная страница</h1></ytd-watch-metadata><div id="movie_player"><video muted class="html5-main-video" preload="auto" src="/fixture.wav"></video><div class="ytp-progress-bar-container"><div class="ytp-progress-list"><div class="ytp-play-progress"></div></div></div></div><div id="description-inline-expander" style="white-space:pre-line">YT Enhance+ [v1]\n0:00 Раздел A\n  › 0:20 Подтема\n1:00 Раздел B\nYT Enhance+ [/v1]</div><script>document.querySelector('video').addEventListener('loadedmetadata',()=>{const t=new URL(location.href).searchParams.get('t');if(t)document.querySelector('video').currentTime=parseFloat(t)||0},{once:true});</script></body></html>`;
  await context.route('https://www.youtube.com/**',route=>{if(!route.request().url().endsWith('fixture.wav'))return route.fulfill({contentType:'text/html',body:html});const range=/bytes=(\d+)-(\d*)/.exec(route.request().headers().range||'');const start=range?Number(range[1]):0;const end=range?.[2]?Number(range[2]):wav.length-1;return route.fulfill({status:range?206:200,contentType:'audio/wav',body:wav.subarray(start,end+1),headers:{'accept-ranges':'bytes',...(range?{'content-range':`bytes ${start}-${end}/${wav.length}`}:{})}});});
  const page=context.pages()[0];const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  const id='abcdefghijk';const base=`https://www.youtube.com/watch?v=${id}`;
  const all=()=>worker.evaluate(()=>chrome.storage.local.get(null));
  async function stored(predicate){for(let i=0;i<50;i++){const data=await all();if(predicate(data))return data;await page.waitForTimeout(100);}throw Error('Expected stored condition was not met');}
  async function open(){await page.getByRole('button',{name:'Открыть YT Enhance+',exact:true}).click();}
  async function menu(name){await page.getByRole('button',{name:'Ещё',exact:true}).click();await page.getByRole('button',{name,exact:true}).click();}
  async function settings(){await menu('Настройки зрителя');}
  async function seek(time){await page.locator('video').evaluate((video,time)=>{video.currentTime=time;},time);await page.waitForFunction(time=>Math.abs(document.querySelector('video').currentTime-time)<.05,time);}

  await page.goto(base);
  await page.getByRole('slider',{name:'Иерархическая полоса прогресса'}).waitFor();
  await open();
  await seek(10);await page.keyboard.press('Alt+[');
  await seek(15);await page.keyboard.press('Alt+]');
  await page.getByRole('button',{name:'Повторять фрагмент',exact:true}).click();
  await page.getByRole('button',{name:'Остановить повтор',exact:true}).waitFor();
  await settings();
  await page.getByText('Модули расширения',{exact:true}).click();
  const modules=page.getByRole('region',{name:'Модули расширения',exact:true});
  const toggle=async(label,on)=>{const box=modules.getByLabel(label,{exact:true});await box.setChecked(on);await page.waitForFunction(()=>true);};
  await toggle('Повтор A–B',false);
  assert.equal(await page.getByRole('button',{name:'Остановить повтор',exact:true}).count(),0);
  await seek(14.9);await page.locator('video').evaluate(v=>v.play());
  await page.waitForFunction(()=>document.querySelector('video').currentTime>16);
  await page.locator('video').evaluate(v=>v.pause());
  await toggle('Навигация: главы и полоса плеера',false);
  await page.waitForFunction(()=>!document.querySelector('yte-player-timeline')&&!document.querySelector('#movie_player').hasAttribute('data-yte-native-timeline'));
  await toggle('Оформление и акцент YouTube',false);
  await page.waitForFunction(()=>!document.querySelector('#yte-youtube-appearance'));
  await toggle('Закладки',false);assert.equal(await page.getByRole('button',{name:'Сохранить момент',exact:true}).isDisabled(),true);
  const before=Object.keys(await all()).filter(k=>k.startsWith('yte:bookmark:')).length;
  await page.keyboard.press('Alt+b');assert.equal(Object.keys(await all()).filter(k=>k.startsWith('yte:bookmark:')).length,before);
  await worker.evaluate(async id=>chrome.storage.local.set({[`yte:speed:v1:${id}`]:{videoId:id,rate:1.5,chapters:{}}}),id);
  await page.waitForFunction(()=>document.querySelector('video').playbackRate===1.5);
  await page.locator('video').evaluate(v=>{v.playbackRate=.75;});
  await toggle('Горячие клавиши',false);await toggle('Горячие клавиши',true);
  assert.equal(await page.locator('video').evaluate(v=>v.playbackRate),.75);
  await toggle('Правила скорости',false);
  await page.waitForFunction(()=>document.querySelector('video').playbackRate===.75);
  await toggle('Позиция просмотра',false);
  const saved=JSON.stringify((await all())[`yte:position:v1:${id}`]);
  await seek(80);await page.locator('video').evaluate(v=>v.dispatchEvent(new Event('pause')));await page.waitForTimeout(700);
  assert.equal(JSON.stringify((await all())[`yte:position:v1:${id}`]),saved);
  await toggle('Горячие клавиши',false);
  await page.keyboard.press('Alt+e');assert.equal(await page.getByRole('region',{name:'YT Enhance+',exact:true}).isVisible(),true);
  await page.reload();await open();await settings();await page.getByText('Модули расширения',{exact:true}).click();
  assert.equal(await modules.getByLabel('Правила скорости',{exact:true}).isChecked(),false);
  assert.equal(await page.locator('yte-player-timeline').count(),0);
  await toggle('Навигация: главы и полоса плеера',true);
  await page.getByRole('slider',{name:'Иерархическая полоса прогресса'}).waitFor();
  await toggle('Правила скорости',true);await page.waitForFunction(()=>document.querySelector('video').playbackRate===1.5);
  await toggle('Горячие клавиши',true);await page.keyboard.press('Alt+e');await page.getByRole('button',{name:'Открыть YT Enhance+',exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: native timeline and appearance unmounted, disabled bookmark action ignored, speed restored, positions stop writing, hotkeys stop, settings survive reload and modules restart.');
}finally{await context?.close();if(profile.startsWith(resolve(tmpdir(),'yte-data-')))await rm(profile,{recursive:true,force:true});}
