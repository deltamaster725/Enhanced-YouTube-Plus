import {t,interfaceLocaleSnapshot,subscribeInterfaceLocale} from '../interface-locale';
import {useMemo,useRef,useState,useSyncExternalStore,useLayoutEffect} from 'react';
import {matchesSetting,normalizedSetting,revealSetting,themeSettings} from '../settings-search';
type Result={title:string;section:string;description:string;element?:HTMLElement;remote?:boolean};
export function SettingsSearch({theme=false}:{theme?:boolean}){
  const locale=useSyncExternalStore(subscribeInterfaceLocale,interfaceLocaleSnapshot);
  const [languageRevision,setLanguageRevision]=useState(0);
  useLayoutEffect(()=>{setLanguageRevision(value=>value+1);},[locale.language]);
  const host=useRef<HTMLDivElement>(null);const [query,setQuery]=useState('');const [error,setError]=useState('');
  const results=useMemo(()=>{
    if(!query.trim())return [];
    const scope=host.current?.closest(theme?'main':'.viewer-settings');if(!scope)return [];
    const seen=new Set<string>(),items:Result[]=[];
    for(const element of scope.querySelectorAll<HTMLElement>('label,summary,button')){
      if(host.current?.contains(element)||element.closest('.help-hint'))continue;
      const title=(element.getAttribute('aria-label')||element.textContent||'').replace(/\s+/g,' ').trim().slice(0,180);if(!title)continue;
      const path:string[]=[];for(let ancestor=element.parentElement;ancestor&&ancestor!==scope;ancestor=ancestor.parentElement)if(ancestor instanceof HTMLDetailsElement){const summary=ancestor.querySelector(':scope > summary');if(summary)path.unshift(summary.textContent?.trim()||'');}
      const section=path.join(' → ')||(theme?t('Оформление YouTube'):t('Основные настройки'));const signature=`${section}:${title}`;if(seen.has(signature))continue;seen.add(signature);
      const description=element.parentElement?.querySelector(':scope > .helper,:scope > .hint')?.textContent||'';
      if(matchesSetting(query,`${title} ${section} ${description}`))items.push({title,section,description,element});
    }
    if(!theme)for(const entry of themeSettings)if(matchesSetting(query,`${t(entry.title)} ${t(entry.description)}`))items.push({...entry,title:t(entry.title),description:t(entry.description),section:t('Оформление всего YouTube ↗'),remote:true});
    return items;
  },[query,theme,languageRevision]);
  async function choose(result:Result){setError('');if(result.remote){try{const response=await chrome.runtime.sendMessage({type:'OPEN_THEME_EDITOR',setting:result.title});if(!response?.ok)throw new Error();}catch{setError(t('Не удалось открыть редактор оформления.'));}}else if(result.element){const target=result.element;if(target instanceof HTMLLabelElement&&target.htmlFor){const root=target.getRootNode() as Document|ShadowRoot;const input=root.querySelector<HTMLElement>(`#${CSS.escape(target.htmlFor)}`);revealSetting(target);input?.focus({preventScroll:true});}else revealSetting(target);}setQuery('');}
  return <div className="settings-search" ref={host}><label>{t("Поиск по настройкам")}<input type="search" aria-label={t("Поиск по настройкам")} value={query} onChange={event=>setQuery(event.target.value)} placeholder={t("Например: стекло, главы, лупа…")}/></label>{query.trim()&&<div className="settings-results" aria-label={t("Результаты поиска настроек")}>{results.slice(0,30).map((result,index)=><button key={`${normalizedSetting(result.title)}-${index}`} onClick={()=>{void choose(result);}}><strong>{result.title}</strong><small>{result.section}</small></button>)}{!results.length&&<p className="helper">{t("Ничего не найдено. Попробуй другое название или синоним.")}</p>}{results.length>30&&<p className="helper">{t("Уточни запрос: показаны первые 30 результатов.")}</p>}</div>}{error&&<p className="error" role="alert">{t(error)}</p>}</div>;
}
