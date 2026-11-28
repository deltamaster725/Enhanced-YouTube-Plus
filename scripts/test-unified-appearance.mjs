import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/appearance-model';export * from './src/appearance-presets';export * from './src/backup';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});
const api=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
for(const profile of api.profiles){
 const original={...structuredClone(api.defaultAppearance),profile,workspace:undefined,skin:{...structuredClone(api.defaultSkin),name:'My saved skin',colors:{...api.defaultSkin.colors,accent:'#22d3ee'}}};
 const snapshot=JSON.stringify(original);const migrated=api.validateAppearance(original);
 assert.equal(migrated.profile,'Custom');assert.equal(migrated.workspace.dock,profile==='Study');assert.equal(migrated.workspace.topics,profile==='Podcast');assert.equal(migrated.workspace.hideRelated,['Minimal','Cinema'].includes(profile));assert.equal(migrated.skin.colors.accent,'#22d3ee');assert.equal(migrated.skin.name,'My saved skin');assert.ok(migrated.skin.site.enabled);assert.equal(JSON.stringify(original),snapshot);assert.deepEqual(api.validateAppearance(migrated),migrated);
 const presets=api.validatePresetLibrary({schemaVersion:1,enabled:true,presets:[{id:'saved',name:'Saved',appearance:original}],rules:[{scope:'video',target:'abcdefghijk',presetId:'saved'}]});assert.equal(presets.presets[0].appearance.workspace.dock,profile==='Study');assert.equal(presets.rules[0].target,'abcdefghijk');
}
const note={id:'n',videoId:'abcdefghijk',time:5,body:'Personal note',createdAt:1,updatedAt:1};
const imported=api.validateBackup({product:'YT Enhance+',schemaVersion:1,exportedAt:1,entries:{[api.APPEARANCE_KEY]:{...structuredClone(api.defaultAppearance),profile:'Study',workspace:undefined},'yte:note:v1:n':note}});
assert.deepEqual(imported.entries['yte:note:v1:n'],note);assert.equal(imported.entries[api.APPEARANCE_KEY].workspace.dock,true);assert.throws(()=>api.validateAppearance({...api.defaultAppearance,workspace:{dock:'yes'}}));
console.log('PASS: all seven legacy profiles migrate idempotently to unified workspace; colors/names/input preserved; preset rules and personal backup data retained.');
