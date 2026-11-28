import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';
import {mkdtemp,mkdir,readFile,writeFile,cp,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const root=await mkdtemp(resolve(tmpdir(),'yte-installed-upgrade-')),profile=resolve(root,'profile'),extension=resolve(root,'extension');let context;
const quote=value=>"'"+value.replaceAll("'","''")+"'";
async function launch(){context=await chromium.launchPersistentContext(profile,{channel:browserChannel,headless:true,viewport:{width:1440,height:1050},args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`]});await reportBrowser(context);context.setDefaultTimeout(12000);return context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');}
try{
 await mkdir(extension);const archive=resolve(process.env.YTE_OLD_ARCHIVE||'release/yt-enhance-plus-0.16.0.zip');
 execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory(${quote(archive)},${quote(extension)})`],{stdio:'pipe',windowsHide:true});
 let worker=await launch();const oldId=new URL(worker.url()).hostname,oldManifest=await worker.evaluate(()=>chrome.runtime.getManifest());
 const skin=JSON.parse(await readFile('public/examples/purple-youtube.json','utf8'));
 const appearance={enabled:true,youtubeAccent:false,reduceEffects:true,profile:'Study',skin};
 const id='abcdefghijk',note={id:'upgrade-note',videoId:id,time:7,body:'Сохранить после обновления',createdAt:1,updatedAt:2};
 const personal={'yte:note:v1:upgrade-note':note,[`yte:chapters:v1:${id}`]:{schemaVersion:1,videoId:id,chapters:[{id:'c',title:'Старая глава',start:0,children:[]}]},[`yte:position:v1:${id}`]:{videoId:id,time:42,duration:180,updatedAt:2},'yte:onboarding:v1':{viewer:true,creator:true}};
 const presets={schemaVersion:1,enabled:false,presets:[{id:'old-study',name:'Мой старый набор',appearance}],rules:[]};
 await worker.evaluate(data=>chrome.storage.local.set(data),{...personal,'yte:appearance:v1':appearance,'yte:appearance-presets:v1':presets});
 const oldPage=context.pages()[0];await oldPage.goto(`chrome-extension://${oldId}/popup.html`);
 const previous=await oldPage.evaluate(()=>chrome.runtime.sendMessage({type:'BACKUP_EXPORT'}));assert.equal(previous.ok,true);assert.equal(previous.warning,undefined);
 const copies=await oldPage.evaluate(()=>chrome.runtime.sendMessage({type:'BACKUP_LIST'}));assert.equal(copies.copies.length,1);const copyId=copies.copies[0].id;
 await context.close();context=undefined;
 // Replace files in the SAME unpacked installation, never the user's installed extension.
 await cp(resolve('dist'),extension,{recursive:true,force:true});
 worker=await launch();const newId=new URL(worker.url()).hostname;assert.equal(newId,oldId,'Installation ID must survive the update');
 const newManifest=await worker.evaluate(()=>chrome.runtime.getManifest());const expectedManifest=JSON.parse(await readFile('public/manifest.json','utf8'));assert.equal(newManifest.name,'Enhanced YouTube+');assert.equal(newManifest.version,expectedManifest.version);assert.notEqual(newManifest.version,oldManifest.version,'Upgrade must change installed version');
 const page=context.pages()[0],errors=[];page.on('pageerror',error=>errors.push(error.message));
 await context.route('https://www.youtube.com/**',route=>route.fulfill({contentType:'text/html',body:'<html><style>body{margin:20px}#columns{display:flex;gap:20px}#primary{width:900px}#secondary{width:420px}#movie_player{height:500px}#below{height:100px}</style><ytd-watch-flexy video-id="abcdefghijk"><div id="columns"><div id="primary"><div id="movie_player"></div><div id="below"><ytd-watch-metadata><h1>Обновление установленной сборки</h1></ytd-watch-metadata></div></div><div id="secondary">Native sidebar</div></div></ytd-watch-flexy></html>'}));
 await page.goto(`https://www.youtube.com/watch?v=${id}`);await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root')?.dataset.yteDocked==='sidebar');
 await page.getByText(note.body,{exact:true}).waitFor();assert.equal(await page.getByLabel('Профиль',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Ещё',exact:true}).click();await page.getByRole('button',{name:'Настройки зрителя',exact:true}).click();await page.getByText('Оформление и свой UI',{exact:true}).click();await page.getByText('Рабочая область',{exact:true}).click();
 assert.equal(await page.getByLabel('Главы и заметки рядом с видео',{exact:true}).isChecked(),true);
 await page.getByLabel('Быстрые переходы между темами',{exact:true}).check();await page.getByRole('button',{name:'Следующая тема',exact:true}).waitFor();assert.equal(await page.getByLabel('Главы и заметки рядом с видео',{exact:true}).isVisible(),true,'Workspace edits must keep settings open');
 const data=await worker.evaluate(()=>chrome.storage.local.get(null));assert.equal(data['yte:appearance:v1'].profile,'Custom');assert.equal(data['yte:appearance:v1'].workspace.dock,true);assert.equal(data['yte:appearance:v1'].workspace.topics,true);assert.equal(data['yte:appearance:v1'].youtubeAccent,true);assert.deepEqual(data['yte:appearance:v1'].skin.colors,skin.colors);
 for(const [key,value]of Object.entries(personal))assert.deepEqual(data[key],value,key);assert.deepEqual(data['yte:appearance-presets:v1'],presets);
 const current=await context.newPage();await current.goto(`chrome-extension://${newId}/popup.html`);const retained=await current.evaluate(id=>chrome.runtime.sendMessage({type:'BACKUP_READ',id}),copyId);assert.equal(retained.ok,true);assert.equal(retained.backup.entries['yte:note:v1:upgrade-note'].body,note.body);assert.deepEqual(retained.backup,previous.backup);
 assert.deepEqual(errors,[]);await mkdir('test-results',{recursive:true});await writeFile(`test-results/installed-upgrade-${oldManifest.version}.json`,JSON.stringify({createdAt:new Date().toISOString(),archive,oldVersion:oldManifest.version,newVersion:newManifest.version,oldId,newId,personalKeys:Object.keys(personal),legacyWorkspaceMigrated:true,presetsRetained:true,indexedDbBackupRetained:true,kind:'same-path installed build replacement and browser restart'},null,2));
 console.log('PASS: historical installed build replaced in the same path/profile; ID, notes/chapters/position/onboarding, raw presets and IndexedDB backup retained; Study becomes unified docked workspace on edit.');
}finally{await context?.close();if(root.startsWith(resolve(tmpdir(),'yte-installed-upgrade-')))await rm(root,{recursive:true,force:true});}
