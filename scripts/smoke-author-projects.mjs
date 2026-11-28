import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const profile=await mkdtemp(resolve(tmpdir(),'yte-author-projects-'));let context;
try{
 context=await chromium.launchPersistentContext(profile,{channel:browserChannel,headless:true,viewport:{width:1440,height:1050},args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`]});await reportBrowser(context);context.setDefaultTimeout(12000);
 const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');const source='abcdefghijk',target='lmnopqrstuv';
 await worker.evaluate(({source})=>chrome.storage.local.set({
  [`yte:chapters:v1:${source}`]:{schemaVersion:1,videoId:source,chapters:[{id:'topic',title:'Тема',start:0,children:[]}]},
  [`yte:localization:v1:${source}`]:{schemaVersion:1,videoId:source,defaultLanguage:'ru',aspect:16/9,chapters:{topic:{ru:{title:'Тема'},en:{title:'Existing translation'}}},elements:[{id:'caption',kind:'text',start:0,end:10,x:.1,y:.1,width:.4,height:.15,style:{color:'#ffffff',background:'#111827',backgroundOpacity:1,opacity:1,fontSize:.045,borderColor:'#ffffff',borderWidth:0,align:'center'},variants:{ru:{text:'Авторская подпись'}}}]},
  'yte:author-token:v1:private:abcdefghijk':{token:'never exported'},'personal-note':'never exported',
 }),{source});
 const editor=context.pages()[0],errors=[];editor.on('pageerror',error=>errors.push(error.message));
 await editor.goto(worker.url().replace('background.js',`editor.html?videoId=${target}`));
 await editor.getByText('Мои проекты и перенос',{exact:true}).click();
 await editor.getByLabel('Найти авторский проект',{exact:true}).fill(source);
 await editor.locator('.author-project-row').filter({hasText:source}).getByRole('button',{name:'Копировать сюда',exact:true}).click();
 await editor.getByText('Проект скопирован в редактор. Сохрани главы и локализацию в их разделах.',{exact:true}).waitFor();
 assert.equal((await worker.evaluate(target=>chrome.storage.local.get(`yte:chapters:v1:${target}`),target))[`yte:chapters:v1:${target}`],undefined);
 const save=editor.getByRole('button',{name:'Сохранить весь проект',exact:true});await save.click();
 await editor.getByText('Главы и локализация проекта сохранены на устройстве.',{exact:true}).waitFor();
 const stored=()=>worker.evaluate(async target=>{const values=await chrome.storage.local.get([`yte:chapters:v1:${target}`,`yte:localization:v1:${target}`]);return {chapters:values[`yte:chapters:v1:${target}`],localization:values[`yte:localization:v1:${target}`]};},target);
 let data=await stored();assert.equal(data.chapters.chapters[0].id,'topic');assert.equal(data.localization.chapters.topic.en.title,'Existing translation');
 await editor.getByRole('button',{name:'Визуальная локализация',exact:true}).click();
 await editor.getByRole('heading',{name:'Визуальная локализация',exact:true}).waitFor();
 await editor.getByText('Заготовки и перевод всего проекта',{exact:true}).click();
 await editor.getByLabel('Заготовка визуального элемента',{exact:true}).selectOption('arrow');await editor.getByRole('button',{name:'Добавить заготовку',exact:true}).click();
 await editor.getByRole('button',{name:'Дублировать элемент со всеми языками',exact:true}).click();
 assert.equal(await editor.locator('.visual-element-list .editor-node').count(),3);
 await editor.getByRole('button',{name:'Отменить правку локализации',exact:true}).click();assert.equal(await editor.locator('.visual-element-list .editor-node').count(),2);
 await editor.getByRole('button',{name:'Повторить правку локализации',exact:true}).click();assert.equal(await editor.locator('.visual-element-list .editor-node').count(),3);
 await editor.getByLabel('Новый язык локализации',{exact:true}).fill('en');await editor.getByRole('button',{name:'Создать новый язык для всего проекта',exact:true}).click();await save.click();
 await editor.getByText('Главы и локализация проекта сохранены на устройстве.',{exact:true}).waitFor();data=await stored();assert.equal(data.localization.elements.length,3);assert.ok(data.localization.elements.every(element=>element.variants.en));assert.equal(data.localization.chapters.topic.en.title,'Existing translation');
 const before=JSON.stringify(data);await editor.locator('.visual-element-list .editor-node').first().click();await editor.getByLabel('Конец визуального элемента',{exact:true}).fill('0');await save.click();
 await editor.getByRole('alert').filter({hasText:'Проект не сохранён:'}).first().waitFor();assert.equal(JSON.stringify(await stored()),before);
 const downloadPromise=editor.waitForEvent('download');await editor.getByRole('button',{name:'Экспорт сохранённого проекта',exact:true}).click();
 const downloaded=JSON.parse(await readFile(await (await downloadPromise).path(),'utf8'));assert.equal(downloaded.product,'YT Enhance+ Author Project');assert.equal(downloaded.localization.elements.length,3);assert.equal(downloaded.chapters.videoId,target);assert.ok(!JSON.stringify(downloaded).includes('never exported'));
 await editor.reload();await editor.getByRole('button',{name:'Визуальная локализация',exact:true}).click();await editor.locator('.visual-element-list .editor-node').first().waitFor();assert.equal(await editor.locator('.visual-element-list .editor-node').count(),3);assert.deepEqual(errors,[]);
 await editor.getByText('Поиск элементов · 3/3',{exact:true}).click();await editor.getByLabel('Текст, ссылка или вид элемента',{exact:true}).fill('Авторская подпись');assert.equal(await editor.locator('.visual-element-list .editor-node').count(),1);await editor.getByLabel('Текст, ссылка или вид элемента',{exact:true}).fill('');
 await editor.getByText('Временная шкала элементов · 3',{exact:true}).click();await editor.getByRole('slider',{name:'Момент на шкале локализации',exact:true}).waitFor();assert.equal(await editor.locator('.visual-time-lane').count(),3);
 await editor.getByText('Переводы названий и описаний глав · ru',{exact:true}).click();await editor.getByText('Описание главы',{exact:true}).click();await editor.getByLabel('Перевод описания главы Тема',{exact:true}).fill('Описание на русском');await save.click();assert.equal((await stored()).localization.chapters.topic.ru.description,'Описание на русском');
 await worker.evaluate(async source=>{const values=await chrome.storage.local.get([`yte:chapters:v1:${source}`,`yte:localization:v1:${source}`]);await chrome.storage.local.set({'yte:chapters:v1:draft':{...values[`yte:chapters:v1:${source}`],videoId:'draft'},'yte:localization:v1:draft':{...values[`yte:localization:v1:${source}`],videoId:'draft'}});},source);
 await editor.goto(worker.url().replace('background.js','editor.html'));await editor.locator('.visual-element-list .editor-node').first().waitFor({state:'attached'});await editor.getByText('Видео и длительность предпросмотра',{exact:true}).click();await editor.getByLabel('Видео для редактирования',{exact:true}).fill('zzzzzzzzzzz');await editor.getByRole('button',{name:'Сохранить черновик и привязать к видео',exact:true}).click();await editor.getByText('Черновик сохранён и привязан к видео. Оригинал остаётся в проекте «Новый ролик». Публикация выполняется отдельно.',{exact:true}).waitFor();
 const bound=await worker.evaluate(()=>chrome.storage.local.get(['yte:chapters:v1:zzzzzzzzzzz','yte:localization:v1:zzzzzzzzzzz','yte:chapters:v1:draft']));assert.equal(bound['yte:chapters:v1:zzzzzzzzzzz'].chapters[0].id,'topic');assert.equal(bound['yte:localization:v1:zzzzzzzzzzz'].chapters.topic.en.title,'Existing translation');assert.ok(bound['yte:chapters:v1:draft']);assert.deepEqual(errors,[]);
 console.log('PASS: project library, staged copy, whole save, templates, undo/redo, languages, export/reload, visual search/timeline, chapter description translation and draft binding with preserved IDs.');
}finally{await context?.close();if(profile.startsWith(resolve(tmpdir(),'yte-author-projects-')))await rm(profile,{recursive:true,force:true});}
