import {build} from 'esbuild';
import assert from 'node:assert/strict';
const bundle=await build({stdin:{contents:"export * from './src/appearance-model';export * from './src/site-theme';export * from './src/site-styles';export * from './src/backup';export * from './src/appearance-presets';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});
const api=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j9xkAAAAASUVORK5CYII=';
const appearance={...api.defaultAppearance,skin:{...api.defaultSkin,assets:{youtubeLogo:image,youtubeSearch:image},site:{...api.defaultSiteTheme,enabled:true,backgroundImage:image,character:image},youtubeCss:'ytd-masthead { border-bottom: 2px solid #a855f7; }'}};
assert.deepEqual(api.validateAppearance(appearance),appearance);
assert.deepEqual(api.makeBackup({[api.APPEARANCE_KEY]:appearance}).entries[api.APPEARANCE_KEY],appearance);
assert.deepEqual(api.validatePresetLibrary({...api.emptyLibrary,presets:[{id:'theme',name:'Полный YouTube',appearance}]}).presets[0].appearance,appearance);
assert.throws(()=>api.validateAppearance({...appearance,skin:{...appearance.skin,site:{...appearance.skin.site,character:'https://example.com/p.png'}}}));
for(const patch of [{characterX:2},{characterWidth:0},{backgroundScale:9},{surfaceOpacity:.1},{enabled:'yes'},{density:'anything'}])assert.throws(()=>api.validateAppearance({...appearance,skin:{...appearance.skin,site:{...appearance.skin.site,...patch}}}));
for(const youtubeCss of ['@import "bad.css";','body{background:url(https://example.com)}','.x{background:u\\72l(x)}'])assert.throws(()=>api.validateSkin({...appearance.skin,youtubeCss}));
assert.equal(api.siteStyles({...appearance,enabled:false}),'');
assert.equal(api.siteStyles({...appearance,skin:{...appearance.skin,site:{...appearance.skin.site,enabled:false}}}),'');
assert.deepEqual(api.validateSkin(api.defaultSkin),api.defaultSkin);
console.log('PASS: whole-site theme/images and CSS validation, geometry bounds, legacy compatibility, disabled restoration, presets and backup preservation.');

assert.equal(api.validateSkin({...api.defaultSkin,site:{enabled:true}}).site.backgroundScale,1);
