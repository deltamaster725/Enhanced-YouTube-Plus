import {t} from '../interface-locale';
import { useEffect, useRef,useState } from 'react';
import { subscribePanelOpen } from '../panel';
import {readStudioContext} from '../studio-context';
import {useLauncherDrag} from './useLauncherDrag';
import {useAppearance} from '../appearance';
import {useModules} from '../modules';

export function StudioApp() {
  const [error, setError] = useState('');
  const launcher=useRef<HTMLButtonElement>(null),appearance=useAppearance(),{settings:modules}=useModules();
  const drag=useLauncherDrag(launcher,modules.appearance&&appearance.enabled?(appearance.skin.site?.uiScale??appearance.skin.layout.scale):1);
  const [context,setContext]=useState(readStudioContext);const [expanded,setExpanded]=useState(false);const [chosen,setChosen]=useState('');const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let timer:number|undefined;
    const refresh=()=>{const next=readStudioContext();setContext(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);};
    const observer=new MutationObserver(()=>{if(timer===undefined)timer=window.setTimeout(()=>{timer=undefined;refresh();},300);});
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['href','hidden','open','aria-hidden','style','class']});
    window.addEventListener('popstate',refresh);document.addEventListener('yt-navigate-finish',refresh);refresh();
    return()=>{observer.disconnect();window.clearTimeout(timer);window.removeEventListener('popstate',refresh);document.removeEventListener('yt-navigate-finish',refresh);};
  },[]);
  useEffect(()=>setChosen(previous=>context.ids.includes(previous)?previous:context.ids.length===1?context.ids[0]:''),[context]);
  useEffect(() => {
    return subscribePanelOpen(() => {setExpanded(true);setError('');});
  }, []);
  async function open(videoId:string) {
    if(busy)return;setBusy(true);setError('');
    try { const result=await chrome.runtime.sendMessage({ type: 'OPEN_EDITOR', videoId });if(result?.ok===false)throw new Error();setExpanded(false); }
    catch { setError(t('Обнови расширение и перезагрузи Studio.')); }
    finally{setBusy(false);}
  }
  return <div className="enhance" lang="ru">{expanded&&<section className="panel studio-author-panel" aria-label={t("Инструменты автора")}><header className="header"><strong>{t("Главы и локализация")}</strong><button className="icon-button" aria-label={t("Закрыть инструменты автора")} onClick={()=>setExpanded(false)}>×</button></header><div className="content"><p className="helper">{context.upload?t('Подготовь разметку во время загрузки ролика.'):t('Открой проект видео или подготовь новый ролик заранее.')}</p>{context.ids.length>0?<><label className="appearance-field" htmlFor="studio-author-video">{t("Видео")}</label><select id="studio-author-video" value={chosen} disabled={busy} onChange={event=>setChosen(event.target.value)}>{!chosen&&<option value="">{t("Выбери ролик")}</option>}{context.ids.map(id=><option key={id} value={id}>{id}</option>)}</select><button className="primary-button" disabled={busy||!chosen} onClick={()=>{void open(chosen);}}>{t("Настроить это видео")}</button></>:<p className="helper">{t("Ссылка на видео пока не появилась. Можно начать с черновика, затем перенести его в проект с ID ролика.")}</p>}<button className="secondary-button" disabled={busy} onClick={()=>{void open('');}}>{t("Черновик нового ролика")}</button><p className="helper">{t("Редактор открывается отдельно. Описание и публикацию видео ты сохраняешь в YouTube Studio.")}</p>{error&&<p className="error" role="alert">{t(error)}</p>}</div></section>}<button ref={launcher} className="launcher" style={drag.style} onPointerDown={drag.down} onPointerMove={drag.move} onPointerUp={drag.up} onPointerCancel={drag.cancel} aria-expanded={expanded} onClick={()=>{if(drag.consume())return;setExpanded(value=>!value);setError('');}}>{t("Enhanced YouTube+ · Главы и локализация")}</button></div>;
}
