/* Public website localization. No visitor text is sent to a translation service. */
(function(){
 'use strict';
 const messages=window.ENHANCED_YOUTUBE_SITE_TRANSLATIONS||{};
 const languages=['ru','en','es'],key='enhanced-youtube-site-language';
 const normalize=value=>String(value||'').replace(/\s+/g,' ').trim();
 const sourceText=new WeakMap(),sourceAttributes=new WeakMap();
 let preference='system';try{preference=localStorage.getItem(key)||'system';}catch{}
 if(!['system',...languages].includes(preference))preference='system';
 const detected=()=>{for(const locale of navigator.languages||[navigator.language]){const code=locale.split('-')[0].toLowerCase();if(languages.includes(code))return code;}return 'en';};
 let language=preference==='system'?detected():preference;
 let picker,scheduled=false,observer;
 const translate=value=>{const message=messages[normalize(value)];return message?.[language]||(language==='ru'?value:(message?.en||value));};
 const updateText=node=>{
  const current=node.nodeValue||'',record=sourceText.get(node);
  const original=record&&current===record.last?record.source:current;
  if(!normalize(original))return;
  const translated=translate(original);
  const next=translated===original?original:(original.match(/^\s*/)?.[0]||'')+translated+(original.match(/\s*$/)?.[0]||'');
  sourceText.set(node,{source:original,last:next});if(current!==next)node.nodeValue=next;
 };
 function render(){
  scheduled=false;const root=document.getElementById('allrecords')||document.body;
  observer?.disconnect();
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){const node=walker.currentNode;if(!node.parentElement?.closest('script,style,noscript,input,textarea,[contenteditable],#enhanced-site-language'))updateText(node);}
  for(const element of root.querySelectorAll('[aria-label],[title],[alt]')){
   if(element.closest('#enhanced-site-language'))continue;
   let records=sourceAttributes.get(element);if(!records){records={};sourceAttributes.set(element,records);}
   for(const name of ['aria-label','title','alt']){if(!element.hasAttribute(name))continue;const current=element.getAttribute(name),record=records[name],original=record&&current===record.last?record.source:current,next=translate(original);records[name]={source:original,last:next};if(current!==next)element.setAttribute(name,next);}
  }
  document.documentElement.lang=language;
  const page=location.pathname.replace(/\/$/,'');
  document.title=page==='/help'?(language==='ru'?'Помощь — Enhanced YouTube+':language==='es'?'Ayuda — Enhanced YouTube+':'Help — Enhanced YouTube+'):page==='/privacy'?(language==='ru'?'Конфиденциальность — Enhanced YouTube+':language==='es'?'Privacidad — Enhanced YouTube+':'Privacy — Enhanced YouTube+'):(language==='ru'?'Enhanced YouTube+ — главы, заметки и оформление':language==='es'?'Enhanced YouTube+ — capítulos, notas y diseño':'Enhanced YouTube+ — chapters, notes and appearance');
  if(picker){picker.value=preference;picker.setAttribute('aria-label',language==='ru'?'Язык сайта':language==='es'?'Idioma del sitio':'Website language');picker.options[0].textContent=language==='ru'?'Язык системы':language==='es'?'Idioma del sistema':'System language';}
  observer?.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','alt']});
 }
 function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(render);}}
 function start(){
  if(document.getElementById('enhanced-site-language'))return;
  const holder=document.createElement('label');holder.id='enhanced-site-language';holder.style.cssText='position:fixed;right:16px;bottom:16px;z-index:99999;background:#171b28ee;border:1px solid #ffffff44;border-radius:12px;padding:8px 12px;color:#eef1ff;box-shadow:0 6px 24px #0005;font:14px/1.5 system-ui,sans-serif;backdrop-filter:blur(12px)';
  const icon=document.createElement('span');icon.textContent='🌐 ';icon.setAttribute('aria-hidden','true');holder.append(icon);
  picker=document.createElement('select');picker.style.cssText='font:inherit;background:#171b28;color:#eef1ff;border:0;max-width:180px;padding:4px;cursor:pointer';
  for(const [code,label] of [['system','System language'],['ru','Русский'],['en','English'],['es','Español']]){const option=document.createElement('option');option.value=code;option.textContent=label;picker.append(option);}
  picker.addEventListener('change',()=>{preference=picker.value;language=preference==='system'?detected():preference;try{localStorage.setItem(key,preference);}catch{}render();});holder.append(picker);document.body.append(holder);
  observer=new MutationObserver(schedule);render();
  window.addEventListener('languagechange',()=>{if(preference==='system'){language=detected();render();}});
  window.addEventListener('storage',event=>{if(event.key===key){preference=['system',...languages].includes(event.newValue)?event.newValue:'system';language=preference==='system'?detected():preference;render();}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
