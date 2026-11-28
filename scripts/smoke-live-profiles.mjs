import {browserChannel,reportBrowser} from './browser-channel.mjs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)(process.argv[2] || 'playwright');
const profile = await mkdtemp(resolve(tmpdir(), 'yte-live-profiles-'));
let context;
try {
  context = await chromium.launchPersistentContext(profile, { channel:browserChannel, headless:true, viewport:{width:1440,height:1000}, args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`] });
  const page = context.pages()[0];
  page.on('pageerror', error => console.log('PAGE ERROR:', error.message));
  await page.goto('https://www.youtube.com/watch?v=OzybUUhJNcs', { waitUntil:'domcontentloaded', timeout:30000 });
  await page.locator('#movie_player .ytp-progress-bar-container').waitFor({ state:'attached', timeout:25000 });
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  async function consent() {
    const dialog = page.locator('ytd-consent-bump-v2-lightbox');
    if (await dialog.locator('.body').isVisible()) {
      const buttons = await dialog.getByRole('button').allTextContents();
      console.log('CONSENT BUTTONS:', JSON.stringify(buttons));
      const index = buttons.findIndex(text => /отклонить все|reject all/i.test(text));
      if (index < 0) throw new Error('Consent dialog requires manual choice');
      await dialog.getByRole('button').nth(index).click();
    }
  }
  await page.locator('ytd-consent-bump-v2-lightbox .body').waitFor({state:'visible',timeout:8000}).catch(()=>{});await consent();
  const ui=page.locator('#yt-enhance-plus-root');
  await ui.getByRole('button',{name:'Открыть YT Enhance+',exact:true}).click();
  await ui.getByRole('button',{name:'Ещё',exact:true}).click();await ui.getByRole('button',{name:'Настройки зрителя',exact:true}).click();
  await page.getByText('Оформление и свой UI',{exact:true}).click();await page.getByLabel('Профиль',{exact:true}).selectOption('Study');
  await page.waitForFunction(()=>Boolean(document.querySelector('#yt-enhance-plus-root')?.dataset.yteDocked),{},{timeout:15000});
  await page.getByLabel('Текст заметки',{exact:true}).fill('Демо-черновик в отдельном тестовом профиле');
  const geometry=await page.evaluate(()=>{const host=document.querySelector('#yt-enhance-plus-root');const panel=host.shadowRoot.querySelector('#yte-panel').getBoundingClientRect();const video=document.querySelector('#movie_player').getBoundingClientRect();return {dock:host.dataset.yteDocked,panel:{x:panel.x,y:panel.y,width:panel.width},video:{x:video.x,y:video.y,width:video.width,height:video.height}};});
  if(geometry.dock==='sidebar' && geometry.panel.x<geometry.video.x+geometry.video.width-2)throw Error('Panel overlaps video');
  await page.screenshot({path:'test-results/live-study.png'});
  await page.setViewportSize({width:950,height:1000});
  await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root')?.dataset.yteDocked==='below',{},{timeout:15000});
  if(await page.getByLabel('Текст заметки',{exact:true}).inputValue()!=='Демо-черновик в отдельном тестовом профиле')throw Error('Draft lost');
  await page.setViewportSize({width:1440,height:1000});
  await page.waitForFunction(()=>document.querySelector('#yt-enhance-plus-root')?.dataset.yteDocked==='sidebar');
  async function changeProfile(profile){await worker.evaluate(async profile=>{const key='yte:appearance:v1';const data=await chrome.storage.local.get(key);await chrome.storage.local.set({[key]:{...data[key],profile}});},profile);}
  await changeProfile('Cinema');
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('ytd-watch-flexy #secondary')).display==='none');
  await page.waitForFunction(width=>document.querySelector('#movie_player').getBoundingClientRect().width>width+100,geometry.video.width,{timeout:12000});
  const cinemaWidth=await page.locator('#movie_player').evaluate(el=>el.getBoundingClientRect().width);
  await changeProfile('Classic+');
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('ytd-watch-flexy #secondary')).display!=='none');
  const restoredWidth=await page.locator('#movie_player').evaluate(el=>el.getBoundingClientRect().width);
  console.log(JSON.stringify({verified:true,geometry,cinemaWidth,restoredWidth,narrow:'below',draftPreserved:true,url:page.url(),source:'TEMP PROFILE; no publication or real account data'}));
} catch(error) { console.log('LIVE STUDY NOT VERIFIED:',error.message);process.exitCode=1; }
finally { await context?.close(); if(profile.startsWith(resolve(tmpdir(),'yte-live-profiles-'))) await rm(profile,{recursive:true,force:true}); }
