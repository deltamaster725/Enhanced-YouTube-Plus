import {interfaceAssets} from './interface-assets.mjs';
import {build} from 'esbuild';
import {mkdir,copyFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function bundleExtension(directory,manifest,releaseConfiguration){
 await mkdir(join(directory,'icons'),{recursive:true});
 const locales=await interfaceAssets();
 if(locales.length)await mkdir(join(directory,'locales'),{recursive:true});
 for(const name of locales)await copyFile('public/'+name,join(directory,name));
 for(const size of [16,32,48,128])await copyFile(`public/icons/icon-${size}.png`,join(directory,`icons/icon-${size}.png`));
 for(const name of ['LICENSE','THIRD-PARTY-NOTICES.txt'])await copyFile(name,join(directory,name));
 const define={'process.env.NODE_ENV':'"production"',...(releaseConfiguration?{__YTE_RELEASE__:JSON.stringify(releaseConfiguration)}:{})};
 for(const [entry,name]of [['content.tsx','content'],['popup.ts','popup'],['background.ts','background'],['editor.tsx','editor'],['theme.tsx','theme'],['preview-main.ts','preview-main'],['transfer.tsx','transfer']])await build({entryPoints:['src/'+entry],outfile:join(directory,name+'.js'),bundle:true,format:'iife',target:'chrome120',minify:true,legalComments:'eof',define,loader:{'.css':'text'}});
 await writeFile(join(directory,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 for(const name of ['popup.html','popup.css','editor.html','ui-guide.html','theme.html','privacy.html','transfer.html'])await copyFile('public/'+name,join(directory,name));
 await mkdir(join(directory,'examples'),{recursive:true});
 for(const name of ['purple-ui.json','purple-youtube.json','localization-demo.mp4'])await copyFile('public/examples/'+name,join(directory,'examples',name));
}
