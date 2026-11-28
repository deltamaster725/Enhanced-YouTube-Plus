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
  const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><style>
body{margin:0;background:#10121a;color:#edf0f9;font:15px 'Segoe UI';padding:28px}header{margin-bottom:24px;color:#8f9bb2;font-size:12px;letter-spacing:1px}#columns{display:flex;gap:24px;max-width:1380px;margin:auto}#primary{flex:1;min-width:0}#secondary{width:420px;flex-shrink:0}#movie_player{position:relative;background:linear-gradient(135deg,#20324d,#201d38);width:100%;aspect-ratio:16/9}video{width:100%;height:100%}.scene{position:absolute;top:34%;left:8%;pointer-events:none}.scene h1{font-size:36px;margin:0}.scene p{color:#b3bed0}.ytp-progress-bar-container{position:absolute;bottom:40px;left:20px;right:20px;height:6px}.ytp-progress-list{height:6px;background:#555}.ytp-play-progress{height:6px;width:10%;background:red}#below{width:100%;padding-top:18px}.recommendations{padding:20px;background:#19202c;border-radius:12px;color:#8493aa}#comments{padding:30px;background:#181b25;margin-top:20px}@media(max-width:1100px){#columns{display:block}#secondary{display:none}}
</style><body><header>YT ENHANCE+ · ПРОВЕРКА РЕЖИМОВ · ДЕМОНСТРАЦИОННАЯ СТРАНИЦА</header><ytd-watch-flexy video-id="abcdefghijk"><div id="columns"><div id="primary"><div id="movie_player"><video muted class="html5-main-video" preload="auto" src="/fixture.wav"></video><div class="scene"><h1>Учимся по главам</h1><p>Главы на полосе · заметки рядом с видео</p></div><div class="ytp-progress-bar-container"><div class="ytp-progress-list"><div class="ytp-play-progress"></div></div></div></div><div id="below"><ytd-watch-metadata><h1>Образовательное видео · единая рабочая область</h1></ytd-watch-metadata><div id="description-inline-expander" style="white-space:pre-line">YT Enhance+ [v1]\n0:00 Раздел A\n  › 0:20 Подтема\n1:00 Раздел B\nYT Enhance+ [/v1]</div><div id="comments">Комментарии YouTube</div></div></div><div id="secondary"><div class="recommendations">Рекомендации YouTube</div></div></div></ytd-watch-flexy></body></html>`;
  await context.route('https://www.youtube.com/**',route=>{if(!route.request().url().endsWith('fixture.wav'))return route.fulfill({contentType:'text/html',body:html});const range=/bytes=(\d+)-(\d*)/.exec(route.request().headers().range||'');const start=range?Number(range[1]):0;const end=range?.[2]?Number(range[2]):wav.length-1;return route.fulfill({status:range?206:200,contentType:'audio/wav',body:wav.subarray(start,end+1),headers:{'accept-ranges':'bytes',...(range?{'content-range':`bytes ${start}-${end}/${wav.length}`}:{})}});});
  const page=context.pages()[0];const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  const id='abcdefghijk';const base=`https://www.youtube.com/watch?v=${id}`;
  const all=()=>worker.evaluate(()=>chrome.storage.local.get(null));
  async function stored(predicate){for(let i=0;i<50;i++){const data=await all();if(predicate(data))return data;await page.waitForTimeout(100);}throw Error('Expected stored condition was not met');}
  async function open(){await page.getByRole('button',{name:'Открыть Enhanced YouTube+',exact:true}).click();}
  async function menu(name){await page.getByRole('button',{name:'Ещё',exact:true}).click();await page.getByRole('button',{name,exact:true}).click();}
  async function settings(){await menu('Настройки зрителя');}
  async function seek(time){await page.locator('video').evaluate((video,time)=>{video.currentTime=time;},time);await page.waitForFunction(time=>Math.abs(document.querySelector('video').currentTime-time)<.05,time);}

  // Legacy filename retained for callers; exercise the current unified workspace.
  async function appearance(patch){await worker.evaluate(async patch=>{const key='yte:appearance:v1';const data=await chrome.storage.local.get(key),value=data[key];await chrome.storage.local.set({[key]:{...value,...patch,workspace:{...value.workspace,...patch.workspace},skin:{...value.skin,...patch.skin,site:{...value.skin.site,...patch.skin?.site}}}});},patch);}
  await worker.evaluate(()=>chrome.storage.local.set({'yte:onboarding:v1':{viewer:true,creator:true},'yte:chapters:v1:abcdefghijk':{schemaVersion:1,videoId:'abcdefghijk',chapters:[{id:'a',title:'Раздел A',start:0,children:[{id:'aa',title:'Подтема',start:20,children:[]}]},{id:'b',title:'Раздел B',start:60,children:[]}]}}));
  const theme=await context.newPage();await theme.goto(worker.url().replace('background.js','theme.html'));await theme.getByRole('button',{name:'Применить ко всему YouTube',exact:true}).click();await stored(data=>Boolean(data['yte:appearance:v1']));await theme.close();
  await page.goto(base);await open();
  await appearance({workspace:{dock:true}});
  await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root').dataset.yteDocked==='sidebar');
  await page.getByRole('navigation',{name:'Инструменты режима',exact:true}).waitFor();
  await page.getByRole('region',{name:'Заметки к видео',exact:true}).waitFor();
  await page.getByLabel('Текст заметки',{exact:true}).fill('Сверить пример из подглавы и повторить фрагмент.');
  const geometry=await page.evaluate(()=>{const root=document.querySelector('#yt-enhance-plus-root');const panel=root.shadowRoot.querySelector('#yte-panel').getBoundingClientRect();const video=document.querySelector('#movie_player').getBoundingClientRect();return {panelLeft:panel.left,videoRight:video.right,parent:root.parentElement.id};});
  assert.equal(geometry.parent,'secondary');assert.ok(geometry.panelLeft>=geometry.videoRight);
  await page.setViewportSize({width:950,height:1000});
  await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root').dataset.yteDocked==='below');
  assert.equal(await page.getByLabel('Текст заметки',{exact:true}).inputValue(),'Сверить пример из подглавы и повторить фрагмент.');
  assert.equal(await page.evaluate(()=>document.querySelector('#yt-enhance-plus-root').shadowRoot.activeElement?.id),'note-body');
  await page.setViewportSize({width:1440,height:1050});
  await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root').dataset.yteDocked==='sidebar');
  await page.getByRole('button',{name:'Точное время',exact:true}).click();
  await page.getByLabel('Время перехода',{exact:true}).fill('0:45');await page.getByRole('button',{name:'Перейти к указанному времени',exact:true}).click();
  await page.waitForFunction(()=>Math.abs(document.querySelector('video').currentTime-45)<1);
  await page.getByRole('button',{name:'Обзор',exact:true}).click();
  assert.equal(await page.getByLabel('Текст заметки',{exact:true}).inputValue(),'Сверить пример из подглавы и повторить фрагмент.');
  await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/study-sidebar.png'});
  await page.getByRole('button',{name:'Сохранить заметку 0:45',exact:true}).click();
  await stored(data=>Object.values(data).some(item=>item?.body==='Сверить пример из подглавы и повторить фрагмент.'));
  await page.reload();await page.getByRole('region',{name:'Заметки к видео',exact:true}).waitFor();
  await page.getByText('Сверить пример из подглавы и повторить фрагмент.',{exact:true}).waitFor();
  await page.getByLabel('Текст заметки',{exact:true}).fill('После потери DOM');
  await page.evaluate(()=>document.querySelector('#secondary').remove());
  await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root')?.dataset.yteDocked==='below');
  assert.equal(await page.getByLabel('Текст заметки',{exact:true}).inputValue(),'После потери DOM');
  await page.evaluate(()=>document.querySelector('#below').remove());
  await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root')?.parentElement===document.body);
  assert.equal(await page.getByLabel('Текст заметки',{exact:true}).inputValue(),'После потери DOM');
  await appearance({workspace:{dock:false,topics:true}});await page.getByRole('button',{name:'Следующая тема',exact:true}).waitFor();
  await seek(10);await page.getByRole('button',{name:'Следующая тема',exact:true}).click();await page.waitForFunction(()=>Math.abs(document.querySelector('video').currentTime-20)<1);
  await page.getByRole('button',{name:'Предыдущая тема',exact:true}).click();await page.waitForFunction(()=>document.querySelector('video').currentTime<1);
  await appearance({skin:{site:{blur:18,surfaceOpacity:.86}}});await page.waitForFunction(()=>getComputedStyle(document.querySelector('#yt-enhance-plus-root').shadowRoot.querySelector('.panel')).backdropFilter.includes('blur(18px)'));
  await appearance({reduceEffects:true});await page.waitForFunction(()=>getComputedStyle(document.querySelector('#yt-enhance-plus-root').shadowRoot.querySelector('.panel')).backdropFilter==='none');
  await page.reload();await page.getByRole('button',{name:'Следующая тема',exact:true}).waitFor();
  await appearance({workspace:{hideRelated:true,hideComments:true,compact:true}});await page.waitForFunction(()=>getComputedStyle(document.querySelector('#secondary')).display==='none'&&getComputedStyle(document.querySelector('#comments')).display==='none');
  await appearance({workspace:{hideRelated:false,hideComments:false,compact:false}});await page.waitForFunction(()=>getComputedStyle(document.querySelector('#secondary')).display!=='none'&&getComputedStyle(document.querySelector('#comments')).display!=='none');
  await appearance({tools:{metadata:false,bookmarks:false,notes:true,range:true,creator:true}});
  await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root').shadowRoot.querySelector('.video-meta').hidden);
  assert.equal(await page.getByRole('button',{name:'Сохранить момент',exact:true}).count(),0);
  assert.equal(await page.getByLabel('Профиль',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: unified workspace docking/geometry, responsive unsaved draft and focus, exact seek/note persistence, DOM-loss fallback, topic jumps, reduced effects, native content restoration and tool visibility.');
}finally{await context?.close();if(profile.startsWith(resolve(tmpdir(),'yte-data-')))await rm(profile,{recursive:true,force:true});}
