import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';
import {mkdtemp,mkdir,readFile,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const bundle=await build({stdin:{contents:"export {defaultAppearance,profiles} from './src/appearance-model';export {defaultVisualStyle} from './src/localization';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});
const {defaultAppearance,profiles,defaultVisualStyle}=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const profile=await mkdtemp(resolve(tmpdir(),'yte-modes-'));let context;
try{
  context=await chromium.launchPersistentContext(profile,{channel:process.argv[3]||browserChannel,headless:!process.argv.includes('--headed'),viewport:{width:1440,height:1000},args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`,'--autoplay-policy=no-user-gesture-required']});await reportBrowser(context);context.setDefaultTimeout(12000);
  const media=await readFile('public/examples/localization-demo.mp4');
  const html=`<!doctype html><html><style>body{margin:20px;background:#10121a;color:white;font:15px 'Segoe UI'}#columns{display:flex;gap:24px}#primary{width:900px;min-width:0}#secondary{width:420px}#below{width:100%;height:100px}#movie_player{position:relative;width:900px;height:506.25px;background:#080c13}video{width:100%;height:100%;object-fit:contain}.ytp-progress-bar-container{position:absolute;bottom:48px;left:20px;right:20px;height:6px}.ytp-progress-list{height:6px;background:#555}#movie_player:fullscreen{width:100vw!important;height:100vh!important}ytd-watch-flexy[theater] #movie_player{width:1250px;height:703.125px}ytd-watch-flexy[theater] #secondary{display:none}#native-fullscreen{position:absolute;bottom:10px;right:20px;width:64px;height:40px;z-index:100}#native-theater{margin-bottom:20px}</style><button id="native-theater">Theater</button><ytd-watch-flexy><div id="columns"><div id="primary"><div id="movie_player"><video muted src="/fixture.mp4" preload="auto"></video><div class="ytp-progress-bar-container"><div class="ytp-progress-list"></div></div><button id="native-fullscreen">Fullscreen</button></div><div id="below"><ytd-watch-metadata><h1>Display mode demo</h1></ytd-watch-metadata></div></div><div id="secondary">Sidebar</div></div></ytd-watch-flexy><script>window.nativeClicks=0;window.fullscreenError='';document.querySelector('#movie_player').addEventListener('click',event=>{if(event.target.closest('button#native-fullscreen'))return;window.nativeClicks++;const v=document.querySelector('video');v.paused?v.play():v.pause();});document.querySelector('#native-fullscreen').onclick=event=>{event.stopPropagation();(document.fullscreenElement?document.exitFullscreen():document.querySelector('#movie_player').requestFullscreen()).catch(error=>window.fullscreenError=error.message);};document.querySelector('#native-theater').onclick=()=>document.querySelector('ytd-watch-flexy').toggleAttribute('theater');</script></html>`;
  await context.route('https://www.youtube.com/**',route=>route.request().url().includes('fixture.mp4')?(()=>{const match=/bytes=(\d+)-(\d*)/.exec(route.request().headers().range||'');const start=match?Number(match[1]):0,end=match?.[2]?Number(match[2]):media.length-1;return route.fulfill({status:match?206:200,contentType:'video/mp4',body:media.subarray(start,end+1),headers:{'accept-ranges':'bytes',...(match?{'content-range':`bytes ${start}-${end}/${media.length}`}:{})}});})():route.fulfill({contentType:'text/html',body:html}));
  const page=context.pages()[0],errors=[];page.on('pageerror',error=>errors.push(error.message));const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');const id='abcdefghijk';
  await worker.evaluate(async({id,defaultVisualStyle,defaultAppearance})=>chrome.storage.local.set({'yte:onboarding:v1':{viewer:true,creator:true},'yte:appearance:v1':defaultAppearance,[`yte:chapters:v1:${id}`]:{schemaVersion:1,videoId:id,chapters:[{id:'root',title:'Topic',start:0,children:[{id:'child',title:'Detail',start:5,end:10,children:[]}]}]},[`yte:localization:v1:${id}`]:{schemaVersion:1,videoId:id,defaultLanguage:'en',aspect:16/9,elements:[{id:'caption',kind:'text',start:0,end:20,x:.1,y:.1,width:.4,height:.1,style:defaultVisualStyle,variants:{en:{text:'Mode caption'}}}],chapters:{}}}),{id,defaultVisualStyle,defaultAppearance});
  await page.goto(`https://www.youtube.com/watch?v=${id}`);await page.locator('yte-visual-layer').getByText('Mode caption',{exact:true}).waitFor();
  const slider=page.getByRole('slider',{name:'Иерархическая полоса прогресса',exact:true});
  let fullscreenAvailable=true;
  for(const [name,workspace] of [['Обычная',{}],['Рядом с видео',{dock:true}],['Переходы по темам',{topics:true}]]){
    await worker.evaluate(async workspace=>{const key='yte:appearance:v1';const data=await chrome.storage.local.get(key);await chrome.storage.local.set({[key]:{...data[key],workspace:{dock:false,topics:false,hideRelated:false,hideComments:false,compact:false,...workspace}}});},workspace);
    await page.waitForFunction(dock=>document.querySelector('#yt-enhance-plus-root')?.shadowRoot?.querySelector('.enhance')?.dataset.profile===(dock?'Study':'Unified'),Boolean(workspace.dock));
    for(const mode of ['normal','theater','fullscreen']){
      if(mode==='fullscreen'&&!fullscreenAvailable)continue;
      console.log(`Checking ${name}: ${mode}`);
      if(mode==='theater')await page.locator('#native-theater').click();
      if(mode==='fullscreen'){
        const opener=page.getByRole('button',{name:'Открыть Enhanced YouTube+',exact:true});if(await opener.isVisible())await opener.click();
        await page.bringToFront();await page.locator('#native-fullscreen').click();
        await page.waitForFunction(()=>document.fullscreenElement?.id==='movie_player'||window.fullscreenError);
        const fullscreenError=await page.evaluate(()=>window.fullscreenError);if(fullscreenError){fullscreenAvailable=false;console.log(`SKIP actual fullscreen: browser rejected request (${fullscreenError}); this remains unverified.`);continue;}assert.equal(await page.evaluate(()=>document.fullscreenElement?.id),'movie_player');
        await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root').parentElement===document.fullscreenElement);
        assert.equal(await page.locator('.launcher').isVisible(),false,'Launcher must hide in real fullscreen');
        await page.locator('video').evaluate(video=>video.play());
        await page.getByRole('button',{name:'Ещё',exact:true}).click();assert.equal(await page.evaluate(()=>window.nativeClicks),0);assert.equal(await page.locator('video').evaluate(video=>video.paused),false);await page.getByRole('button',{name:'Ещё',exact:true}).click();await page.locator('video').evaluate(video=>video.pause());
      }
      const collapse=page.getByRole('button',{name:'Свернуть панель',exact:true});if(await collapse.isVisible())await collapse.click();
      await slider.waitFor();await slider.hover();await page.getByRole('button',{name:'Главы и масштаб на полоске',exact:true}).click();await page.getByText('Подглавы · 1',{exact:true}).click();await page.getByRole('button',{name:'На полоске: масштабировать Detail',exact:true}).click();assert.equal(await slider.getAttribute('aria-valuemin'),'5');assert.equal(await slider.getAttribute('aria-valuemax'),'10');
      await page.getByRole('button',{name:'Закрыть главы на полоске',exact:true}).click();await slider.focus();await page.keyboard.press('Home');await page.waitForFunction(()=>Math.abs(document.querySelector('video').currentTime-5)<.1);
      await page.waitForFunction(()=>!document.querySelector('video').seeking);await page.locator('yte-visual-layer').getByText('Mode caption',{exact:true}).waitFor();
      const geometry=await page.locator('yte-visual-layer').locator('[data-ui="visual-localization"]').boundingBox();const frame=await page.locator('video').boundingBox();assert.ok(geometry.width<=frame.width+1&&geometry.height<=frame.height+1);
      if(mode==='fullscreen'){await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/workspace-fullscreen.png'});await page.locator('#native-fullscreen').click();await page.waitForFunction(()=>!document.fullscreenElement);}
      await page.getByRole('button',{name:'← Всё видео',exact:true}).first().click();
      if(mode==='theater')await page.locator('#native-theater').click();
    }
    console.log(`PASS: ${name}, normal/theater, chapter zoom/keyboard seek and overlay geometry. Fullscreen ${fullscreenAvailable?'verified':'NOT verified'}.`);
    if(name==='Обычная'){
      await page.evaluate(()=>document.querySelector('#movie_player').append(document.querySelector('#yt-enhance-plus-root')));
      const opener=page.getByRole('button',{name:'Открыть Enhanced YouTube+',exact:true});if(await opener.count())await opener.click();
      await page.getByRole('button',{name:'Ещё',exact:true}).click();assert.equal(await page.evaluate(()=>window.nativeClicks),0,'Panel clicks escaped while host is inside player');await page.getByRole('button',{name:'Ещё',exact:true}).click();
      await page.evaluate(()=>document.body.append(document.querySelector('#yt-enhance-plus-root')));
    }
  }
  assert.deepEqual(errors,[]);
}finally{await context?.close();if(profile.startsWith(resolve(tmpdir(),'yte-modes-')))await rm(profile,{recursive:true,force:true});}
