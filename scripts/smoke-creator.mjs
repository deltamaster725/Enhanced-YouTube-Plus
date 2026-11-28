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
  await worker.evaluate(()=>chrome.storage.local.set({'yte:onboarding:v1':{viewer:true,creator:true}}));
  const id='abcdefghijk';const base=`https://www.youtube.com/watch?v=${id}`;
  const all=()=>worker.evaluate(()=>chrome.storage.local.get(null));
  async function stored(predicate){for(let i=0;i<50;i++){const data=await all();if(predicate(data))return data;await page.waitForTimeout(100);}throw Error('Expected stored condition was not met');}
  async function open(){await page.getByRole('button',{name:'Открыть Enhanced YouTube+',exact:true}).click();}
  async function menu(name){await page.getByRole('button',{name:'Ещё',exact:true}).click();await page.getByRole('button',{name,exact:true}).click();}
  async function settings(){await menu('Настройки зрителя');}
  async function seek(time){await page.locator('video').evaluate((video,time)=>{video.currentTime=time;},time);await page.waitForFunction(time=>Math.abs(document.querySelector('video').currentTime-time)<.05,time);}

  await page.goto(base);
  await page.evaluate(()=>{document.querySelector('#description-inline-expander').remove();const list=document.createElement('div');list.innerHTML='<ytd-macro-markers-list-item-renderer><span id="time">0:00</span><span id="title">Native A</span></ytd-macro-markers-list-item-renderer><ytd-macro-markers-list-item-renderer><span id="time">1:30</span><span id="title">Native B</span></ytd-macro-markers-list-item-renderer>';document.body.append(list);});
  await stored(()=>true);
  const editor=await context.newPage();await editor.goto(worker.url().replace('background.js',`editor.html?videoId=${id}`));
  await editor.getByRole('button',{name:'Сохранить дерево',exact:true}).waitFor();
  await editor.getByText('Видео и длительность предпросмотра',{exact:true}).click();
  await editor.getByLabel('Длительность видео для предпросмотра · необязательно',{exact:true}).fill('3:00');
  await editor.getByText('Шаблоны, копирование и импорт',{exact:true}).click();
  await editor.getByRole('button',{name:'Импорт глав из открытого YouTube',exact:true}).click();
  await editor.locator('.editor-node').filter({hasText:'Native A'}).waitFor();
  await editor.locator('.editor-node').filter({hasText:'Native A'}).click();
  await editor.getByText('Описание и конец главы',{exact:true}).click();
  await editor.getByLabel('Описание главы',{exact:true}).fill('Объяснение автора для первого раздела');
  await editor.getByLabel('Конец главы',{exact:true}).fill('1:20');
  await editor.getByRole('button',{name:'Применить правку',exact:true}).click();
  await editor.getByRole('button',{name:'＋ Новая глава',exact:true}).click();
  await editor.getByLabel('Название главы',{exact:true}).fill('Разбор');await editor.getByLabel('Начало',{exact:true}).fill('0:20');
  const parent=await editor.locator('#yte-parent option').filter({hasText:'Внутри: Native A'}).getAttribute('value');await editor.getByLabel('Вложенность',{exact:true}).selectOption(parent);
  await editor.getByText('Описание и конец главы',{exact:true}).click();await editor.getByLabel('Конец главы',{exact:true}).fill('0:30');
  await editor.getByRole('button',{name:'Добавить главу',exact:true}).click();
  await editor.getByRole('button',{name:'Сохранить дерево',exact:true}).click();
  let data=await stored(data=>data[`yte:chapters:v1:${id}`]?.schemaVersion===2);
  const rich=data[`yte:chapters:v1:${id}`];assert.equal(rich.chapters[0].end,80);assert.equal(rich.chapters[0].children[0].end,30);
  await page.bringToFront();await open();await page.locator('.chapter-description > summary').first().click();await page.getByText('Объяснение автора для первого раздела',{exact:true}).waitFor();
  const bar=page.getByRole('slider',{name:'Иерархическая полоса прогресса',exact:true});await bar.hover();await page.getByRole('button',{name:'Главы и масштаб на полоске',exact:true}).click();
  await page.getByText('Подглавы · 1',{exact:true}).click();await page.getByRole('button',{name:'На полоске: масштабировать Разбор',exact:true}).click();
  assert.equal(await bar.getAttribute('aria-valuemin'),'20');assert.equal(await bar.getAttribute('aria-valuemax'),'30');
  await editor.bringToFront();await editor.locator('.editor-node').filter({hasText:'Native A'}).click();await editor.getByText('Описание и конец главы',{exact:true}).click();await editor.getByText('Шаблоны, копирование и импорт',{exact:true}).click();await editor.getByText('Видео и длительность предпросмотра',{exact:true}).click();await editor.evaluate(()=>window.scrollTo(0,0));await mkdir('test-results',{recursive:true});await editor.screenshot({path:'test-results/creator-v2.png',fullPage:true});
  await editor.getByRole('tab',{name:'3. Публикация',exact:true}).click();await editor.getByRole('button',{name:'Скопировать для описания',exact:true}).click();
  const block=await editor.getByLabel('Блок для описания',{exact:true}).inputValue();assert.ok(block.includes('YT Enhance+ [v2]'));assert.ok(block.includes('"end":80'));
  await editor.getByText('Импорт и экспорт',{exact:true}).click();
  const downloadPromise=editor.waitForEvent('download');await editor.getByRole('button',{name:'Экспорт JSON',exact:true}).click();const download=await downloadPromise;const exported=JSON.parse(await readFile(await download.path(),'utf8'));assert.equal(exported.schemaVersion,2);assert.equal(exported.chapters[0].description,rich.chapters[0].description);
  const copy=await context.newPage();await copy.goto(worker.url().replace('background.js','editor.html?videoId=lmnopqrstuv'));await copy.getByRole('button',{name:'Сохранить дерево',exact:true}).waitFor();
  await copy.getByRole('tab',{name:'3. Публикация',exact:true}).click();await copy.getByText('Импорт и экспорт',{exact:true}).click();
  await copy.getByLabel('Импорт JSON',{exact:true}).setInputFiles({name:'source.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});await copy.getByRole('alert').filter({hasText:'ID видео'}).waitFor();
  await copy.getByLabel('Копировать JSON другого видео в этот проект',{exact:true}).check();await copy.getByLabel('Импорт JSON',{exact:true}).setInputFiles({name:'source.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
  await copy.getByRole('tab',{name:'1. Главы',exact:true}).click();await copy.getByRole('button',{name:'Сохранить дерево',exact:true}).click();
  data=await stored(data=>!!data['yte:chapters:v1:lmnopqrstuv']);assert.notEqual(data['yte:chapters:v1:lmnopqrstuv'].chapters[0].id,rich.chapters[0].id);
  await copy.getByText('Шаблоны, копирование и импорт',{exact:true}).click();await copy.getByLabel('Из сохранённого проекта',{exact:true}).fill(id);await copy.getByRole('button',{name:'Копировать проект в черновик',exact:true}).click();await copy.getByText('Проект скопирован в черновик с новыми ID глав. Проверь время и сохрани.',{exact:true}).waitFor();
  await copy.getByRole('button',{name:'Применить шаблон',exact:true}).click();assert.equal(await copy.locator('.editor-node').count(),4);await copy.getByRole('button',{name:'Отменить изменение',exact:true}).click();assert.equal(await copy.locator('.editor-node').count(),3);await copy.getByRole('button',{name:'Повторить изменение',exact:true}).click();assert.equal(await copy.locator('.editor-node').count(),4);
  await editor.getByRole('tab',{name:'1. Главы',exact:true}).click();await editor.locator('.editor-node').filter({hasText:'Native A'}).click();await editor.getByText('Описание и конец главы',{exact:true}).click();await editor.getByLabel('Конец главы',{exact:true}).fill('');await editor.getByRole('button',{name:'Применить правку',exact:true}).click();
  await editor.locator('.editor-node').filter({hasText:'Native B'}).dragTo(editor.locator('.editor-node').filter({hasText:'Native A'}));
  await editor.getByRole('button',{name:'Сохранить дерево',exact:true}).click();data=await stored(data=>data[`yte:chapters:v1:${id}`]?.chapters.length===1);assert.equal(data[`yte:chapters:v1:${id}`].chapters[0].children.length,2);
  await editor.locator('.editor-node').filter({hasText:'Native A'}).dragTo(editor.locator('.editor-node').filter({hasText:'Native B'}));await editor.getByRole('alert').filter({hasText:'самой себя'}).waitFor();
  await page.evaluate(()=>{history.pushState({},'','/watch?v=zzzzzzzzzzz');document.dispatchEvent(new Event('yt-navigate-finish'));});
  for(let i=0;i<50;i++){const registered=await worker.evaluate(()=>chrome.storage.session.get('yte:open-videos'));if(Object.values(registered['yte:open-videos']??{}).includes('zzzzzzzzzzz'))break;await page.waitForTimeout(100);}
  const afterNavigation=await copy.evaluate(()=>chrome.runtime.sendMessage({type:'READ_VIDEO_CHAPTERS',videoId:'zzzzzzzzzzz'}));assert.equal(afterNavigation.ok,true);assert.equal(afterNavigation.doc.videoId,'zzzzzzzzzzz');
  await page.close();
  let remaining;for(let i=0;i<50;i++){remaining=await worker.evaluate(()=>chrome.storage.session.get('yte:open-videos'));if(!Object.values(remaining['yte:open-videos']??{}).includes('zzzzzzzzzzz'))break;await editor.waitForTimeout(100);}
  assert.equal(Object.values(remaining['yte:open-videos']??{}).includes('zzzzzzzzzzz'),false);
  assert.deepEqual(errors,[]);
  console.log('PASS: rendered native chapter import via registered tab, author description/end, saved v2, viewer details/native zoom bounds, v2 block+JSON, cross-project guard/copy, templates undo/redo and real drag/drop with cycle rejection.');
}catch(error){const editor=context?.pages().find(p=>p.url().includes('editor.html'));await editor?.screenshot({path:'test-results/creator-error.png'}).catch(()=>{});throw error;}finally{await context?.close();if(profile.startsWith(resolve(tmpdir(),'yte-data-')))await rm(profile,{recursive:true,force:true});}
