import {readFile,mkdir,writeFile} from 'node:fs/promises';
const messages=JSON.parse(await readFile('website/translations.json','utf8'));
for(const [key,value] of Object.entries(messages))if(!key||!value.en||!value.es)throw Error('Missing website translation: '+key);
const documents=JSON.parse(await readFile('website/documents.json','utf8'));
const labels=[['Главная','Home','Inicio'],['Помощь','Help','Ayuda'],['Конфиденциальность','Privacy','Privacidad'],['Конфиденциальность Tilda','Tilda privacy','Privacidad de Tilda'],['Cookies Tilda','Tilda cookies','Cookies de Tilda'],['Конфиденциальность Cloudflare','Cloudflare privacy','Privacidad de Cloudflare']];
const add=([ru,en,es])=>{messages[ru]={en,es};};
labels.forEach(add);
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\"','&quot;');
await mkdir('store-output/website/source',{recursive:true});
for(const [page,doc] of Object.entries(documents)){
 add(doc.title);add(doc.intro);
 let html='<h1>'+escape(doc.title[0])+'</h1><p>'+escape(doc.intro[0])+'</p>';
 for(const [heading,paragraphs] of doc.sections){add(heading);html+='<h2>'+escape(heading[0])+'</h2>';for(const paragraph of paragraphs){add(paragraph);html+='<p>'+escape(paragraph[0])+'</p>';}}
 html+='<p><a href="/">Главная</a> · <a href="https://github.com/deltamaster725/Enhanced-YouTube-Plus">GitHub ↗</a> · <a href="/help">Помощь</a> · <a href="/privacy">Конфиденциальность</a> · <a href="mailto:enhancedyoutube@gmail.com">enhancedyoutube@gmail.com</a></p>';
 if(page==='privacy')html+='<p><a href="https://tilda.ru/ru/privacy/">Конфиденциальность Tilda</a> · <a href="https://tilda.ru/ru/cookie-policy/">Cookies Tilda</a> · <a href="https://www.cloudflare.com/privacypolicy/">Конфиденциальность Cloudflare</a></p>';
 await writeFile('store-output/website/source/'+page+'.txt',html);
}
const runtime=await readFile('website/locale-runtime.js','utf8');
const block='<script>window.ENHANCED_YOUTUBE_SITE_TRANSLATIONS='+JSON.stringify(messages).replaceAll('</','<\\/')+';</script>\n<script>'+runtime+'</script>\n';
await mkdir('store-output/website',{recursive:true});
await writeFile('store-output/website/tilda-language-block.html',block);
await writeFile('store-output/website/source/language-block.txt',block);
console.log('Generated store-output/website/tilda-language-block.html');
