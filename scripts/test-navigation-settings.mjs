import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/navigation-settings';export * from './src/backup';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});const api=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
for(const zoomMode of ['upper','focus','lower'])for(const chapterMode of ['collapsed','expanded','auto'])assert.deepEqual(api.validateNavigationSettings({zoomMode,chapterMode,extra:'discarded'}),{zoomMode,chapterMode,commentChapters:true});
assert.throws(()=>api.validateNavigationSettings({zoomMode:'unknown',chapterMode:'auto'}));assert.throws(()=>api.validateNavigationSettings({zoomMode:'upper',chapterMode:'unknown'}));
const backup=api.validateBackup({product:'YT Enhance+',schemaVersion:1,exportedAt:1,entries:{[api.NAVIGATION_KEY]:{zoomMode:'lower',chapterMode:'expanded'}}});assert.deepEqual(backup.entries[api.NAVIGATION_KEY],{zoomMode:'lower',chapterMode:'expanded',commentChapters:true});
console.log('PASS: all nine zoom/chapter-mode combinations, invalid values, safe projection and navigation backup.');
