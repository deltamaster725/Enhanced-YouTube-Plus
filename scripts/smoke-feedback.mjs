import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';import {mkdtemp,readFile,rm} from 'node:fs/promises';import {resolve} from 'node:path';import {tmpdir} from 'node:os';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright'),profile=await mkdtemp(resolve(tmpdir(),'yte-feedback-'));let context;
try{
 context=await chromium.launchPersistentContext(profile,{channel:browserChannel,headless:true,viewport:{width:1100,height:850},args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`]});await reportBrowser(context);context.setDefaultTimeout(12000);
 const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
 const personal={'yte:onboarding:v1':{viewer:true,creator:true},'yte:note:v1:private':{body:'private-note-never-export'},'yte:publication-auth:v1':{token:'private-token-never-export'}};
 await worker.evaluate(data=>chrome.storage.local.set(data),personal);
 await context.route('https://www.youtube.com/**',route=>route.fulfill({contentType:'text/html',body:'<html><body><ytd-watch-metadata><h1>Feedback fixture</h1></ytd-watch-metadata></body></html>'}));
 const page=context.pages()[0];await page.goto('https://www.youtube.com/watch?v=abcdefghijk&private=secret-url-never-export');await page.getByRole('button',{name:'Открыть Enhanced YouTube+',exact:true}).click();await page.getByRole('button',{name:'Ещё',exact:true}).click();await page.getByRole('button',{name:'Сообщить об ошибке',exact:true}).click();
 const panel=page.getByRole('region',{name:'Сообщить об ошибке',exact:true}),prepare=panel.getByRole('button',{name:'Подготовить отчёт',exact:true});assert.equal(await prepare.isDisabled(),true);
 await panel.getByLabel('Как повторить ошибку',{exact:true}).fill('Открыл главу → включил зум');await panel.getByLabel('Ожидаемый результат',{exact:true}).fill('Видна подглава');await panel.getByLabel('Фактический результат',{exact:true}).fill('Подглава скрыта');await prepare.click();
 const preview=panel.getByLabel('Содержимое отчёта об ошибке',{exact:true}),raw=await preview.inputValue(),report=JSON.parse(raw);assert.equal(report.version,(await worker.evaluate(()=>chrome.runtime.getManifest())).version);assert.equal(report.steps,'Открыл главу → включил зум');assert.equal(report.page,'youtube');assert.equal(report.viewport.width,1100);
 assert.deepEqual(Object.keys(report).sort(),['product','schemaVersion','createdAt','version','browser','language','viewport','page','steps','expected','actual'].sort());for(const secret of ['private-note','private-token','secret-url','abcdefghijk'])assert.ok(!raw.includes(secret));
 const downloading=page.waitForEvent('download');await panel.getByRole('button',{name:'Скачать отчёт об ошибке',exact:true}).click();const download=await downloading;assert.ok(download.suggestedFilename().startsWith('enhanced-youtube-feedback-'));assert.deepEqual(JSON.parse(await readFile(await download.path(),'utf8')),report);
 await panel.getByLabel('Фактический результат',{exact:true}).fill('Новое описание');assert.equal(await preview.count(),0,'Changing the report must invalidate the old preview');
 const stored=await worker.evaluate(()=>chrome.storage.local.get(null));for(const [key,value]of Object.entries(personal))assert.deepEqual(stored[key],value);
 console.log('PASS: feedback menu/form/validation/preview/download, exact diagnostic whitelist, no stored secrets or URL, stale preview invalidation and unchanged personal data.');
}finally{await context?.close();if(profile.startsWith(resolve(tmpdir(),'yte-feedback-')))await rm(profile,{recursive:true,force:true});}
