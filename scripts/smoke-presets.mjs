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
  const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><style>body{background:#10121a;color:white;font:16px 'Segoe UI';padding:30px}#movie_player{position:relative;background:#182132;width:950px;height:530px}video{width:100%;height:100%}.ytp-progress-bar-container{position:absolute;bottom:40px;left:20px;right:20px;height:6px}.ytp-progress-list{height:6px;background:#555}.ytp-play-progress{height:6px;width:10%;background:red}</style><body><ytd-watch-metadata><h1>Данные и инструменты · демонстрационная страница</h1><div id="owner"><a href="/@demo">Demo channel</a></div></ytd-watch-metadata><div id="movie_player"><video muted class="html5-main-video" preload="auto" src="/fixture.wav"></video><div class="ytp-progress-bar-container"><div class="ytp-progress-list"><div class="ytp-play-progress"></div></div></div></div><div id="description-inline-expander" style="white-space:pre-line">YT Enhance+ [v1]\n0:00 Раздел A\n  › 0:20 Подтема\n1:00 Раздел B\nYT Enhance+ [/v1]</div><script>document.querySelector('video').addEventListener('loadedmetadata',()=>{const t=new URL(location.href).searchParams.get('t');if(t)document.querySelector('video').currentTime=parseFloat(t)||0},{once:true});</script></body></html>`;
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

  const accent=rgb=>page.waitForFunction(rgb=>getComputedStyle(document.querySelector('.ytp-play-progress')).backgroundColor===rgb,rgb);
  async function appearance(){await open();await settings();await page.getByText('Оформление и свой UI',{exact:true}).click();await page.getByText('Пресеты и правила',{exact:true}).click();}
  await page.goto(base);await appearance();
  await page.getByLabel('Оформлять весь YouTube',{exact:true}).check();
  await page.getByRole('button',{name:'Акцент #a855f7',exact:true}).click();
  await page.getByLabel('Название пресета',{exact:true}).fill('Фиолетовый канал');
  await page.getByRole('button',{name:'Сохранить текущий вид как пресет',exact:true}).click();
  await stored(data=>data['yte:appearance-presets:v1']?.presets.length===1);
  await page.getByRole('button',{name:'Для этого канала',exact:true}).click();await accent('rgb(168, 85, 247)');
  await page.getByRole('button',{name:'Акцент #fb923c',exact:true}).click();await accent('rgb(251, 146, 60)');
  await page.getByRole('button',{name:'Вернуться к автоматическому правилу',exact:true}).click();await accent('rgb(168, 85, 247)');
  await page.getByRole('button',{name:'Акцент #fb923c',exact:true}).click();
  await page.getByLabel('Название пресета',{exact:true}).fill('Оранжевое видео');
  await page.getByRole('button',{name:'Сохранить текущий вид как пресет',exact:true}).click();
  await stored(data=>data['yte:appearance-presets:v1']?.presets.length===2);
  await page.getByRole('button',{name:'Для этого видео',exact:true}).click();await accent('rgb(251, 146, 60)');
  await page.evaluate(()=>{history.pushState({},'','/watch?v=lmnopqrstuv');document.dispatchEvent(new Event('yt-navigate-finish'));});
  await accent('rgb(168, 85, 247)');
  await page.evaluate(()=>{document.querySelector('#owner a').href='/@other';document.dispatchEvent(new Event('yt-navigate-finish'));});
  await accent('rgb(251, 146, 60)');
  await page.evaluate(()=>{history.pushState({},'','/watch?v=abcdefghijk');document.querySelector('#owner a').href='/@demo';document.dispatchEvent(new Event('yt-navigate-finish'));});
  await accent('rgb(251, 146, 60)');
  await page.reload();await accent('rgb(251, 146, 60)');await appearance();
  await page.locator('summary').filter({hasText:/^Автоматические правила ·/}).click();
  await page.getByRole('button',{name:'Удалить правило abcdefghijk',exact:true}).click();await accent('rgb(168, 85, 247)');
  const library=(await all())['yte:appearance-presets:v1'];const purple=library.presets.find(item=>item.name==='Фиолетовый канал');
  await page.getByLabel('Сохранённый пресет',{exact:true}).selectOption(purple.id);
  await page.getByLabel('Название пресета',{exact:true}).fill('Переименованный');
  await page.getByRole('button',{name:'Переименовать',exact:true}).click();
  await stored(data=>data['yte:appearance-presets:v1'].presets.some(p=>p.name==='Переименованный'));
  const popup=await context.newPage();await popup.goto(worker.url().replace('background.js','popup.html'));
  await popup.getByRole('button',{name:'Сбросить свой UI',exact:true}).click();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.ytp-play-progress')).backgroundColor==='rgb(255, 0, 0)');
  await popup.close();await page.reload();
  assert.equal((await all())['yte:appearance-presets:v1'].enabled,false);
  assert.equal((await all())['yte:appearance-presets:v1'].presets.length,2);
  await appearance();await page.getByLabel('Автоматические правила',{exact:true}).check();await accent('rgb(168, 85, 247)');
  await page.getByLabel('Сохранённый пресет',{exact:true}).selectOption(purple.id);
  await page.getByRole('button',{name:'Удалить пресет и его правила',exact:true}).click();
  await stored(data=>data['yte:appearance-presets:v1'].presets.length===1 && data['yte:appearance-presets:v1'].rules.length===0);
  assert.deepEqual(errors,[]);
  console.log('PASS: save and rename presets, channel rule, video priority, SPA/channel fallback, manual override/reset, reload, emergency reset retains presets and disables rules, deletion removes references.');
}finally{await context?.close();if(profile.startsWith(resolve(tmpdir(),'yte-data-')))await rm(profile,{recursive:true,force:true});}
