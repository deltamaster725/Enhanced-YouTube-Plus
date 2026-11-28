import {browserChannel} from './browser-channel.mjs';import {build} from 'esbuild';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import React,{useState} from 'react';import {createRoot} from 'react-dom/client';import {useVisualNotes} from './src/ui/useVisualNotes';
window.pending=[];window.listeners=new Set();window.initial=[];
window.chrome={storage:{local:{get:key=>new Promise(resolve=>window.initial.push(()=>resolve({[key]:{enabled:true,dismissed:[]}}))),set:()=>new Promise((resolve,reject)=>window.pending.push({resolve,reject}))},onChanged:{addListener:fn=>window.listeners.add(fn),removeListener:fn=>window.listeners.delete(fn)}}};
function Harness(){const [id,setId]=useState('abcdefghijk'),[error,setError]=useState('');const notes=useVisualNotes(id);return <><input aria-label="Notes" type="checkbox" checked={notes.preferences.enabled} onChange={event=>{void notes.save({...notes.preferences,enabled:event.target.checked}).catch(()=>setError('Save failed'));}}/><button onClick={()=>setId('lmnopqrstuv')}>Next video</button><output>{error}</output></>;}
createRoot(document.body.appendChild(document.createElement('div'))).render(<Harness/>);
`},bundle:true,format:'iife',write:false});
const browser=await chromium.launch({channel:browserChannel,headless:true});
try{
 const page=await browser.newPage();await page.setContent('<!doctype html><body></body>');await page.addScriptTag({content:bundle.outputFiles[0].text});const checkbox=page.getByLabel('Notes',{exact:true});await checkbox.waitFor();await page.waitForFunction(()=>window.initial.length===1);
 await checkbox.uncheck();assert.equal(await checkbox.isChecked(),false,'Immediate response must not wait for storage');await page.evaluate(()=>window.initial.shift()());await page.waitForTimeout(30);assert.equal(await checkbox.isChecked(),false,'Stale initial read must not undo user input');
 await page.evaluate(()=>window.pending.shift().reject(Error('storage failure')));await page.getByText('Save failed',{exact:true}).waitFor();assert.equal(await checkbox.isChecked(),true,'Failed persistence must roll back current optimistic value');
 await checkbox.uncheck();await page.evaluate(()=>{for(const listener of window.listeners)listener({'yte:visual-notes:v1:abcdefghijk':{newValue:{enabled:false,dismissed:['external']}}},'local');window.pending.shift().reject(Error('late failure'));});await page.waitForTimeout(30);assert.equal(await checkbox.isChecked(),false,'New external state must survive stale failure');
 await checkbox.check();await page.getByRole('button',{name:'Next video',exact:true}).click();await page.waitForFunction(()=>window.initial.length===1);await page.evaluate(()=>{window.initial.shift()();window.pending.shift().reject(Error('old video failure'));});await page.waitForTimeout(30);assert.equal(await checkbox.isChecked(),true,'Old video completion must not mutate the new video');
 console.log('PASS: visual-note checkbox responds before storage, ignores stale initial load, rolls back failures and preserves external/new-video changes.');
}finally{await browser.close();}
