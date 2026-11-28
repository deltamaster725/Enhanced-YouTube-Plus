import {browserChannel,reportBrowser} from './browser-channel.mjs';
import {createRequire} from 'node:module';
import {mkdtemp,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');const profile=await mkdtemp(resolve(tmpdir(),'yte-settings-search-'));let context;
try{
 context=await chromium.launchPersistentContext(profile,{channel:browserChannel,headless:true,viewport:{width:1440,height:1000},args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`]});await reportBrowser(context);context.setDefaultTimeout(12000);
 const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');await worker.evaluate(()=>chrome.storage.local.set({'yte:onboarding:v1':{viewer:true,creator:true}}));
 await context.route('https://www.youtube.com/**',route=>route.fulfill({contentType:'text/html',body:'<html><body><ytd-watch-metadata><h1>Settings fixture</h1></ytd-watch-metadata><div id="movie_player"></div></body></html>'}));
 const page=context.pages()[0],errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('https://www.youtube.com/watch?v=abcdefghijk');await page.getByRole('button',{name:'Открыть Enhanced YouTube+',exact:true}).click();await page.getByRole('button',{name:'Ещё',exact:true}).click();await page.getByRole('button',{name:'Настройки зрителя',exact:true}).click();const search=page.getByRole('searchbox',{name:'Поиск по настройкам',exact:true});
 await search.fill('горячие');await page.locator('.settings-results').getByRole('button').filter({hasText:'Включить комбинации'}).click();await page.getByLabel('Включить комбинации',{exact:true}).waitFor();assert.equal(await search.inputValue(),'');
 await search.fill('фон');const newPage=context.waitForEvent('page');await page.locator('.settings-results').getByRole('button').filter({hasText:'Фон страницы'}).click();const theme=await newPage;theme.on('pageerror',error=>errors.push(error.message));await theme.waitForLoadState();assert.ok(theme.url().includes('setting='));await theme.getByText('Фон страницы',{exact:true}).waitFor();assert.equal(await theme.getByText('Фон страницы',{exact:true}).evaluate(node=>node.parentElement.open),true);
 const themeSearch=theme.getByRole('searchbox',{name:'Поиск по настройкам',exact:true});await themeSearch.fill('рисунок');await theme.locator('.settings-results').getByRole('button').filter({hasText:'Свой рисунок элемента'}).click();await theme.getByLabel('Загрузить графику YouTube',{exact:true}).waitFor();assert.equal(await theme.locator('.theme-advanced').evaluate(node=>node.open),true);
 await themeSearch.fill('навeд');await themeSearch.fill('Открывать панель');await theme.locator('.settings-results').getByRole('button').filter({hasText:'Открывать панель'}).click();await theme.getByLabel('Открывать панель',{exact:true}).waitFor();
 assert.equal(await page.locator('#ui-profile').count(),0);assert.equal(await page.locator('#ui-opacity').count(),0);assert.equal(await page.locator('#yte-time').count(),0);await page.getByRole('button',{name:'Открыть точную перемотку',exact:true}).click();assert.equal(await page.locator('#yte-time').count(),1);assert.deepEqual(errors,[]);
 console.log('PASS: advanced settings found/revealed, search links to actual theme section, hidden art/panel controls reachable, no profile or duplicate appearance/time inputs.');
}finally{await context?.close();if(profile.startsWith(resolve(tmpdir(),'yte-settings-search-')))await rm(profile,{recursive:true,force:true});}
