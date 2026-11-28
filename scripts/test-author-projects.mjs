import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/author-project';export * from './src/localization-tools';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});
const api=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const source='abcdefghijk',target='lmnopqrstuv';
const element=api.templateElement('lowerThird','ru',2,60);
const original={product:'YT Enhance+ Author Project',schemaVersion:1,videoId:source,chapters:{schemaVersion:1,videoId:source,chapters:[{id:'topic',title:'Тема',start:0,children:[]}]},localization:{schemaVersion:1,videoId:source,defaultLanguage:'ru',aspect:16/9,elements:[element],chapters:{topic:{ru:{title:'Тема'},en:{title:'Existing translation'}}}},privateNotes:'not for export'};
const moved=api.validateAuthorProject(original,target,60);
assert.equal(moved.videoId,target);assert.equal(moved.chapters.videoId,target);assert.equal(moved.localization.videoId,target);
assert.equal(moved.chapters.chapters[0].id,'topic');assert.equal(moved.localization.chapters.topic.en.title,'Existing translation');assert.equal(moved.privateNotes,undefined);
assert.equal(original.videoId,source);assert.throws(()=>api.validateAuthorProject({...original,localization:{...original.localization,videoId:target}},target));
assert.throws(()=>api.validateAuthorProject(original,target,5));assert.throws(()=>api.validateAuthorProject({...original,schemaVersion:2}));
const english=api.createProjectLanguage(moved.localization,'ru','en');
assert.equal(english.elements[0].variants.en.text,element.variants.ru.text);assert.equal(english.chapters.topic.en.title,'Existing translation');
assert.equal(moved.localization.elements[0].variants.en,undefined);
english.elements[0].variants.en.text='Edited English';assert.notEqual(english.elements[0].variants.ru.text,'Edited English');
const copied=api.duplicateVisualElement(english,element.id);assert.equal(copied.project.elements.length,2);assert.notEqual(copied.id,element.id);
copied.project.elements[1].variants.en.text='Independent clone';assert.equal(english.elements[0].variants.en.text,'Edited English');
for(const template of Object.keys(api.visualTemplates)){
 const item=api.templateElement(template,'en',59.95,60);assert.ok(item.start<item.end&&item.end<=60);assert.ok(item.x+item.width<=1&&item.y+item.height<=1);
 api.validateAuthorProject({...original,localization:{...original.localization,elements:[item]}},target,60);
}
assert.throws(()=>api.createProjectLanguage(english,'en','en'));
assert.throws(()=>api.duplicateVisualElement({...english,elements:Array.from({length:300},(_,i)=>({...element,id:`e${i}`}))},'e0'));
console.log('PASS: full project transfer preserves chapter translations; validation, language preparation, independent duplicates and all visual templates.');
