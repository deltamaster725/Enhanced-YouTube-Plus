import {build} from 'esbuild';import assert from 'node:assert/strict';
const bundle=await build({stdin:{contents:"export * from './src/installation';export * from './src/onboarding-background';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false}),api=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
let values={};globalThis.chrome={storage:{local:{async get(keys){return keys===null?structuredClone(values):Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(key=>key in values).map(key=>[key,structuredClone(values[key])]));},async set(patch){Object.assign(values,structuredClone(patch));},async remove(key){delete values[key];}}}};
await api.initializeInstallation('install','0.18.0');assert.equal(values['yte:appearance:v1'].enabled,false);assert.equal(values[api.STARTUP_KEY].welcome,'offered');assert.equal((await api.onboardingRequest({type:'ONBOARDING_CLAIM'},1)).invitation,true);assert.equal(values['yte:onboarding-lock:v1'],undefined);
await api.dismissWelcome();assert.equal((await api.onboardingRequest({type:'ONBOARDING_CLAIM'},1)).open,false);assert.equal((await api.onboardingRequest({type:'ONBOARDING_CLAIM'},1)).invitation,false);const manual=await api.onboardingRequest({type:'ONBOARDING_CLAIM',manual:true},1);assert.equal(manual.open,true);await api.onboardingRequest({type:'ONBOARDING_RELEASE',draft:manual.draft},1);
values['yte:appearance:v1'].enabled=true;values['yte:note:v1:n']={body:'Keep me'};const old=structuredClone(values);await api.initializeInstallation('update','0.18.1');for(const key of Object.keys(old).filter(key=>key!==api.STARTUP_KEY))assert.deepEqual(values[key],old[key]);assert.equal(values[api.STARTUP_KEY].version,'0.18.1');assert.equal(values[api.STARTUP_KEY].welcome,'dismissed');
values={'yte:appearance:v1':{custom:'existing'},'yte:note:v1:n':{body:'legacy'}};const legacy=structuredClone(values);await api.initializeInstallation('install','0.18.0');assert.deepEqual(values,legacy);await api.initializeInstallation('update','0.18.1');assert.deepEqual(values,legacy);
values={
 [api.STARTUP_KEY]:{schemaVersion:1,welcome:'dismissed',version:'2.0.0'},
 'yte:interface-language:v1':'es',
 'yte:site-navigation:v1':{hideShorts:true,compact:true,hidden:['kids','lab','premium']},
 'yte:navigation-settings:v1':{zoomMode:'lower',chapterMode:'expanded',commentChapters:false},
 'yte:viewer-preferences':{showTimeline:false,expandAll:true},
 'yte:appearance:v1':{enabled:true,custom:'personal theme'},
 'yte:modules:v1':{appearance:false},
 'yte:note:v1:personal':{body:'Personal note'},
 'yte:publication-settings:v1':{enabled:true,endpoint:'https://example.com'}
};
const sameVersion=structuredClone(values);
await api.initializeInstallation('update','2.0.0');assert.deepEqual(values,sameVersion);
await api.initializeInstallation('install','2.0.0');assert.deepEqual(values,sameVersion);
await api.initializeInstallation('chrome_update','2.0.0');assert.deepEqual(values,sameVersion);
console.log('PASS: clean installation, persisted welcome, update/reload/repeated install preserve all saved settings and personal data.');
