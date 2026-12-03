import {useEffect,useState,useSyncExternalStore} from 'react';
import {interfaceLanguages,languageName,languageDirection} from '../interface-language';
import {interfaceLocaleSnapshot,subscribeInterfaceLocale,startInterfaceLocale,setInterfaceLanguage,t} from '../interface-locale';
export function useInterfaceLocale(){
 const state=useSyncExternalStore(subscribeInterfaceLocale,interfaceLocaleSnapshot);
 useEffect(()=>{void startInterfaceLocale();},[]);
 useEffect(()=>{
  if(location.protocol!=='chrome-extension:')return;
  document.documentElement.lang=state.language;document.documentElement.dir=languageDirection(state.language);
  const titles:Record<string,string>={'editor.html':'Редактор автора','theme.html':'Оформление','transfer.html':'Перенос данных'};
  const title=titles[location.pathname.split('/').pop()||''];
  document.title=title?'Enhanced YouTube+ — '+t(title):'Enhanced YouTube+';
 },[state.language,state.ready]);
 return state;
}
export function InterfaceLanguagePicker({compact=false}:{compact?:boolean}){
 const locale=useInterfaceLocale();const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 return <section className="interface-language-picker" lang={locale.language} dir={languageDirection(locale.language)} style={{marginBlock:'12px'}}>
  <label style={{display:'grid',gap:6}}><span><span aria-hidden="true">🌐 </span>{t('Язык интерфейса')}</span><select aria-label={t('Язык интерфейса')} value={locale.preference} disabled={busy||!locale.ready} onChange={event=>{const next=event.target.value;setBusy(true);setError('');void setInterfaceLanguage(next).catch(()=>setError(t('Не удалось сохранить язык. Попробуй ещё раз.'))).finally(()=>setBusy(false));}} style={{font:'inherit',maxWidth:'100%',padding:8}}>
   <option value="system">{t('Язык системы')}</option>
   {interfaceLanguages.map(code=>{const native=languageName(code,code),localized=languageName(code,locale.language);return <option key={code} value={code} lang={code}>{native.toLowerCase()===localized.toLowerCase()?native:`${native} · ${localized}`}</option>;})}
  </select></label>
  {!compact&&<p className="helper">{t('Язык интерфейса не меняет язык видео и авторских переводов.')}</p>}
  {!locale.catalogAvailable&&locale.ready&&<p className="helper" role="status">{t('Для этого языка ещё не все строки переведены; недостающие переводы показаны на английском.')}</p>}
  {error&&<p role="alert">{t(error)}</p>}
 </section>;
}
