import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const profile=await mkdtemp(resolve(tmpdir(),'yte-live-contrast-'));let context;
const bundle=await build({stdin:{contents:"export {defaultAppearance} from './src/appearance-model';export {contrastRatio} from './src/colors';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});
const {defaultAppearance,contrastRatio}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const rgbHex=value=>'#'+value.match(/\d+/g).slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join('');
try{
 context=await chromium.launchPersistentContext(profile,{channel:browserChannel,headless:true,viewport:{width:1440,height:1050},args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`]});await reportBrowser(context);context.setDefaultTimeout(15000);
 const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker'),base=worker.url().replace('background.js','');
 const note={id:'contrast-note',videoId:'OzybUUhJNcs',time:0,body:'Сохранить при восстановлении',createdAt:1,updatedAt:1};
 await worker.evaluate(data=>chrome.storage.local.set(data),{'yte:onboarding:v1':{viewer:true,creator:true},'yte:ambient-notice:v1':true,'yte:note:v1:contrast-note':note});
 const page=context.pages()[0];await page.goto('https://www.youtube.com/watch?v=OzybUUhJNcs',{waitUntil:'domcontentloaded',timeout:45000});
 const reject=page.getByRole('button',{name:/Reject all|Отклонить все/i}).first();if(await reject.isVisible().catch(()=>false))await reject.click();await page.locator('#movie_player video').waitFor();
 const editor=await context.newPage(),evidence=[];await mkdir('test-results',{recursive:true});
 for(const surface of ['#ffffff','#000000']){
  const appearance=structuredClone(defaultAppearance);appearance.skin.colors={accent:surface,surface,background:surface,text:surface,muted:surface};
  await worker.evaluate(value=>chrome.storage.local.set({'yte:appearance:v1':value}),appearance);
  await page.waitForFunction(color=>getComputedStyle(document.documentElement).getPropertyValue('--yte-site-accent').trim()===color,surface);
  const launcher=page.getByRole('button',{name:'Открыть Enhanced YouTube+',exact:true});await launcher.waitFor();
  const styles=await launcher.evaluate(node=>{const s=getComputedStyle(node);return {color:s.color,background:s.backgroundColor};});
  const ratio=contrastRatio(rgbHex(styles.color),rgbHex(styles.background));assert.ok(ratio>=4.5,'Launcher must remain readable even with identical palette colors');
  await launcher.focus();const focus=await launcher.evaluate(node=>{const s=getComputedStyle(node);return {active:node.getRootNode().activeElement===node,outlineStyle:s.outlineStyle,outlineWidth:s.outlineWidth,outlineColor:s.outlineColor};});
  assert.ok(focus.active);assert.notEqual(focus.outlineStyle,'none');assert.ok(parseFloat(focus.outlineWidth)>0);
  await editor.goto(base+'theme.html');const colors=editor.locator('details').filter({has:editor.locator('summary').getByText('Цвета и интерфейс',{exact:true})});if(!await colors.evaluate(node=>node.open))await editor.getByText('Цвета и интерфейс',{exact:true}).click();await editor.getByText('Текст может плохо читаться',{exact:true}).waitFor();
  await page.screenshot({path:'test-results/live-contrast-'+surface.slice(1)+'.png'});evidence.push({surface,launcherContrast:ratio,focus,warning:true});
 }
 const popup=await context.newPage();await popup.goto(base+'popup.html');const reset=popup.getByRole('button',{name:'Восстановить стандартный YouTube',exact:true});await reset.focus();await reset.press('Enter');await popup.getByText(/Стандартное оформление восстановлено/).waitFor();
 await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--yte-site-accent').trim()==='');
 assert.deepEqual((await worker.evaluate(()=>chrome.storage.local.get('yte:note:v1:contrast-note')))['yte:note:v1:contrast-note'],note);
 await page.screenshot({path:'test-results/live-contrast-recovered.png'});
 await writeFile('test-results/live-contrast-'+browserChannel+'.json',JSON.stringify({browser:context.browser().version(),evidence,keyboardPopupRecovery:true,notePreserved:true},null,2));
 console.log('PASS: real YouTube white/black low-contrast palettes, readable launcher, visible keyboard focus, warning and keyboard recovery without losing note.');
}catch(error){await context?.pages()[0]?.screenshot({path:'test-results/live-contrast-error.png'}).catch(()=>{});throw error;}
finally{await context?.close();if(profile.startsWith(resolve(tmpdir(),'yte-live-contrast-')))await rm(profile,{recursive:true,force:true});}
