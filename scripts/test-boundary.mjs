import {browserChannel} from './browser-channel.mjs';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.argv[2] || 'playwright');
const bundle = await build({ stdin: { contents: `
import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ModuleBoundary} from './src/ui/ModuleBoundary';
window.cleaned=0; window.fail=true;
function Tool(){const [crash,setCrash]=useState(false);useEffect(()=>()=>{window.cleaned++},[]);if(crash)throw Error('Intentional fault');return <button onClick={()=>{if(window.fail)setCrash(true)}}>Tool</button>}
function Sibling(){const [n,setN]=useState(0);return <button onClick={()=>setN(n+1)}>Sibling {n}</button>}
createRoot(document.body.appendChild(document.createElement('div'))).render(<><ModuleBoundary name="Test"><Tool/></ModuleBoundary><Sibling/></>);
`, resolveDir: process.cwd(), loader: 'tsx' }, bundle: true, format: 'iife', write: false });
const browser = await chromium.launch({ channel: browserChannel, headless: true });
try {
  console.log('BROWSER: '+browser.version()+' (requested '+browserChannel+')');
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.getByRole('button', { name: 'Tool', exact: true }).click();
  await page.getByRole('alert').waitFor();
  await page.waitForFunction(() => window.cleaned === 1);
  await page.getByRole('button', { name: 'Sibling 0', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Sibling 1', exact: true }).count(), 1);
  await page.evaluate(() => { window.fail = false; });
  await page.getByRole('button', { name: 'Попробовать снова' }).click();
  await page.getByRole('button', { name: 'Tool', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Sibling 1', exact: true }).count(), 1);
  console.log('PASS: render fault isolated, effect released, sibling retained, retry remounted.');
} finally { await browser.close(); }
