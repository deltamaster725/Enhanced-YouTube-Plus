// Render the repository's code-native SVG. Required only when changing the icon.
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {browserChannel} from './browser-channel.mjs';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const browser=await chromium.launch({channel:browserChannel,headless:true});
try{
 const svg=await readFile('public/icons/icon.svg','utf8');await mkdir('public/icons',{recursive:true});
 const page=await browser.newPage({deviceScaleFactor:1});
 for(const size of [16,32,48,128]){
  await page.setViewportSize({width:size,height:size});
  await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;background:transparent}svg{display:block;width:100%;height:100%}</style>${svg}`);
  await page.screenshot({path:`public/icons/icon-${size}.png`,omitBackground:true});
 }
 console.log('Rendered extension PNG icons: 16, 32, 48, 128.');
}finally{await browser.close();}
