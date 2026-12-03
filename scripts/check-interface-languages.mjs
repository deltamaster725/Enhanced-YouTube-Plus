import ts from 'typescript';
import {build} from 'esbuild';
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
const bundle=await build({stdin:{contents:"export * from './src/interface-language';export * from './src/interface-catalog';export * from './src/interface-messages';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});
const api=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const keys=new Set(Object.entries(api).filter(([name])=>name.startsWith('english')).flatMap(([,catalog])=>Object.keys(catalog).map(key=>key.trim())));
async function scan(folder){
 for(const entry of await readdir(folder,{withFileTypes:true})){
  const file=folder+'/'+entry.name;if(entry.isDirectory()){await scan(file);continue;}
  if(!/\.tsx?$/.test(file)||file.endsWith('/interface-messages.ts'))continue;
  const ast=ts.createSourceFile(file,await readFile(file,'utf8'),ts.ScriptTarget.Latest,true);
  function visit(node){
   if((ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node)||ts.isJsxText(node))&&/[А-Яа-яЁё]/.test(node.text))keys.add(node.text.trim());
   if(ts.isCallExpression(node)&&node.expression.getText(ast)==='t'&&node.arguments[0]&&ts.isStringLiteral(node.arguments[0]))keys.add(node.arguments[0].text.trim());
   ts.forEachChild(node,visit);
  }visit(ast);
 }
}
await scan('src');keys.delete('');
if(process.argv.includes('--export')){
 const english=Object.fromEntries(Object.entries(Object.assign({},...Object.entries(api).filter(([name])=>name.startsWith('english')).map(([,catalog])=>catalog))).map(([key,text])=>[key.trim(),text.trim()]));
 await mkdir('store-output/i18n',{recursive:true});
 await writeFile('store-output/i18n/translation-input.json',JSON.stringify({sources:[...keys].sort(),english},null,2));
 console.log('Exported translation source messages.');
}
let complete=1,available=0;const incomplete=[];
for(const language of api.interfaceLanguages){
 if(language==='ru')continue;
 let data;try{data=JSON.parse(await readFile(`public/locales/${language}.json`,'utf8'));}catch(error){if(error.code==='ENOENT'){incomplete.push({language,missing:keys.size});continue;}throw error;}
 data=api.validateInterfaceCatalog(data,language);available++;
 for(const [source,text] of Object.entries(data.messages)){
  if(/(.)\1{29,}/u.test(text))throw Error(`Repeated characters in interface pack: ${language}`);
  if(source.includes('\n  ›')&&JSON.stringify(source.match(/\b\d+:\d\d\b/g))!==JSON.stringify(text.match(/\b\d+:\d\d\b/g)))throw Error(`Timestamp example changed in interface pack: ${language}`);
 }
 const missing=[...keys].filter(key=>!Object.hasOwn(data.messages,key));
 if(process.argv.includes('--missing='+language))console.log(JSON.stringify({language,missingMessages:missing},null,2));
 if(missing.length)incomplete.push({language,missing:missing.length});else complete++;
}
console.log(JSON.stringify({requiredMessages:keys.size,languageChoices:api.interfaceLanguages.length,availablePacks:available,completeLanguages:complete,incomplete:process.argv.includes('--verbose')?incomplete:incomplete.filter(item=>item.missing!==keys.size),missingPacks:api.interfaceLanguages.length-1-available},null,2));
if(process.argv.includes('--release')&&incomplete.length)throw Error('Release requires complete bundled translations for every language offered by the picker.');
