import {t} from '../interface-locale';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {useVideoRuntime} from '../video-runtime';
export function AmbientNotice({shadow,enabled}:{shadow:ShadowRoot;enabled:boolean}){
 const {player}=useVideoRuntime();const [visible,setVisible]=useState(false);
 useEffect(()=>{
  if(!enabled||!player.videoId)return;let disposed=false,requested=false;let timer:ReturnType<typeof setTimeout>|undefined;
  const claim=async()=>{if(disposed||requested)return;requested=true;try{const response=await chrome.runtime.sendMessage({type:'AMBIENT_NOTICE_CLAIM'});if(!disposed&&response?.ok&&response.show){setVisible(true);timer=setTimeout(()=>setVisible(false),20000);}}catch{/* Styling does not depend on the notice. */}};
  const changed=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{const completed=changes['yte:onboarding:v1']?.newValue as {viewer?:boolean}|undefined;if(area==='local'&&completed?.viewer)void claim();};
  void chrome.storage.local.get('yte:onboarding:v1').then(data=>{const completed=data['yte:onboarding:v1'] as {viewer?:boolean}|undefined;if(completed?.viewer)void claim();}).catch(()=>{});chrome.storage.onChanged.addListener(changed);
  return()=>{disposed=true;clearTimeout(timer);chrome.storage.onChanged.removeListener(changed);setVisible(false);};
 },[enabled,player.videoId]);
 return visible?createPortal(<aside className="ambient-notice" role="status"><button aria-label={t("Закрыть уведомление о подсветке")} onClick={()=>setVisible(false)}>×</button><strong>{t("Фоновая подсветка YouTube отключена")}</strong><p>{t("Этот эффект может конфликтовать с пользовательским оформлением Enhanced YouTube+. Мы отключили его, чтобы выбранная тема отображалась корректно.")}</p><small>{t("Настройка YouTube не меняется. При отключении нашей темы ограничение снимается.")}</small></aside>,shadow):null;
}
