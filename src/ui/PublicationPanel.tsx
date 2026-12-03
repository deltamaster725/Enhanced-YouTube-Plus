import {t} from '../interface-locale';
import {useEffect,useState} from 'react';
import {PUBLICATION_KEY,defaultPublicationSettings,effectivePublicationSettings,normalizeEndpoint,endpointPermission} from '../publication-model';
import {usePublication} from '../publication-store';
import {requestPublicationRefresh} from '../publication-runtime';
import {validatePublication,type Publication} from '../publication-model';
import {validateAuthorProject,type AuthorProject} from '../author-project';
import {flatten} from '../chapters';
import {storeBuild,releaseConfiguration} from '../release-config';
function LocalPublicationNotice(){return <section aria-label={t("Общая публикация")}><h3>{t("Разметка на этом устройстве")}</h3><p className="helper">{t("Общий сервис публикаций пока недоступен. Главы и пояснения сохраняются локально. Чтобы передать их другому зрителю, экспортируй проект JSON; главы также можно скопировать для описания видео.")}</p></section>;}
async function send(type:string,extra:object={}){const result=await chrome.runtime.sendMessage({type,...extra});if(!result?.ok)throw new Error(result?.error??t('Сервис недоступен.'));return result;}
function ViewerServiceConnection(){
  const [settings,setSettings]=useState<ReturnType<typeof effectivePublicationSettings>|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{
    let active=true,revision=0;
    const changed=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{
      if(area==='local'&&changes[PUBLICATION_KEY]){revision++;if(active)setSettings(effectivePublicationSettings(changes[PUBLICATION_KEY].newValue));}
    };
    chrome.storage.onChanged.addListener(changed);
    const initial=revision;
    void chrome.storage.local.get(PUBLICATION_KEY).then(data=>{if(active&&initial===revision)setSettings(effectivePublicationSettings(data[PUBLICATION_KEY]));}).catch(()=>{if(active)setError(t('Сервис недоступен.'));});
    return()=>{active=false;chrome.storage.onChanged.removeListener(changed);};
  },[]);
  async function configure(enabled:boolean){
    const endpoint=releaseConfiguration.publicationEndpoint;
    if(!endpoint||!settings||busy)return;
    setBusy(true);setError('');
    // Keep the permission request in the checkbox's user gesture.
    try{
      const granted=enabled?await chrome.permissions.request({origins:[endpointPermission(endpoint)]}):true;
      if(!granted)throw new Error(t('Доступ к сервису не разрешён.'));
      const result=await send('PUBLICATION_CONFIGURE',{settings:{endpoint,enabled}});
      setSettings(result.settings);
    }catch(reason){setError((reason as Error).message);}finally{setBusy(false);}
  }
  return <div><label className="toggle-setting"><span>{t('Получать разметку из этого сервиса')}</span><input aria-label={t('Использовать сервис публикаций')} type="checkbox" checked={settings?.enabled??false} disabled={!settings||busy} onChange={event=>{void configure(event.target.checked);}}/></label><p className="helper">{t('При включении сервис получает ID просматриваемого видео и сетевой адрес. Доступ запрашивается только к указанному сайту. ')}{t('Сервис подключается только с твоего согласия.')}</p>{error&&<p role="alert" className="error">{t(error)}</p>}</div>;
}
export function PublicationStatus(){
  const state=usePublication();if(storeBuild&&!releaseConfiguration.publicationEndpoint)return <LocalPublicationNotice/>;return <section aria-label={t("Публикация автора")}>{storeBuild&&releaseConfiguration.publicationEndpoint&&<ViewerServiceConnection/>}<p className="helper">{state.loading?t('Получаем разметку…'):state.publication?t("Разметка автора · ревизия {value0}",{value0:String(state.publication.revision)}):t('Опубликованная разметка не загружена. Подключение сервиса доступно в редакторе автора.')}</p>{state.error&&<p className="helper">{t(state.error)} {state.publication?t('Показана последняя полученная разметка; обновить её сейчас не удалось.'):t('Локальные главы и описание остаются доступны.')}</p>}<button className="secondary-button" disabled={state.loading} onClick={requestPublicationRefresh}>{t("Обновить разметку автора")}</button><button className="text-button" onClick={()=>{void chrome.runtime.sendMessage({type:'OPEN_EDITOR'});}}>{t("Настроить публикацию ↗")}</button></section>;
}
export function PublicationPanel({videoId,duration=0,onImport}:{videoId:string;duration?:number;onImport?:(project:AuthorProject)=>void}){
  return storeBuild&&!releaseConfiguration.publicationEndpoint?<LocalPublicationNotice/>:<ConnectedPublicationPanel videoId={videoId} duration={duration} onImport={onImport}/>;
}
function ConnectedPublicationPanel({videoId,duration=0,onImport}:{videoId:string;duration?:number;onImport?:(project:AuthorProject)=>void}){
  const [remote,setRemote]=useState<Publication|null>(null);
  const [settings,setSettings]=useState(defaultPublicationSettings),[savedSettings,setSavedSettings]=useState(defaultPublicationSettings),[proof,setProof]=useState<{marker:string;expires:number}|null>(null),[revision,setRevision]=useState<number|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  useEffect(()=>{let alive=true;setProof(null);setRevision(null);setRemote(null);void send('PUBLICATION_SETTINGS').then(result=>{if(alive){setSettings(result.settings);setSavedSettings(result.settings);}}).catch(reason=>{if(alive)setError(reason.message);});return()=>{alive=false;};},[videoId]);
  async function action(fn:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await fn();}catch(reason){setError((reason as Error).message);}finally{setBusy(false);}}
  async function configure(){
    // Called directly from a click: Chrome requires the permission request to retain the gesture.
    try{const endpoint=settings.endpoint?normalizeEndpoint(settings.endpoint):'';const permission=endpoint&&settings.enabled?chrome.permissions.request({origins:[endpointPermission(endpoint)]}):Promise.resolve(true);await action(async()=>{if(!await permission)throw new Error(t('Доступ к сервису не разрешён.'));const result=await send('PUBLICATION_CONFIGURE',{settings:{...settings,endpoint}});setSettings(result.settings);setSavedSettings(result.settings);setProof(null);setRevision(null);setRemote(null);setNotice(t('Настройки сервиса сохранены.'));});}catch(reason){setError((reason as Error).message);}
  }
  const dirty=settings.endpoint!==savedSettings.endpoint||settings.enabled!==savedSettings.enabled;
  const available=!dirty&&settings.enabled&&/^[\w-]{11}$/.test(videoId);
  return <section className="publication-panel" aria-label={t("Серверная публикация")}><h2>{t("Публикация для зрителей")}</h2><p className="helper">{t("Отправляются только сохранённые главы и локализация. Несохранённые правки, заметки, закладки и оформление в публикацию не входят.")}</p>
    <p className="helper">{t("Сервис поддерживает видео с открытым доступом или доступом по ссылке. Закрытые видео можно редактировать и переносить локально.")}</p>
    <details><summary>{t("Подключение сервиса")}</summary>{!storeBuild&&<label className="appearance-field">{t("Адрес API")}<input aria-label={t("Адрес API публикаций")} disabled={busy} value={settings.endpoint} onChange={event=>setSettings({...settings,endpoint:event.target.value})} placeholder="https://your-service.example"/></label>}<label className="toggle-setting"><span>{t("Получать разметку из этого сервиса")}</span><input aria-label={t("Использовать сервис публикаций")} disabled={busy} type="checkbox" checked={settings.enabled} onChange={event=>setSettings({...settings,enabled:event.target.checked})}/></label><button disabled={busy} className="secondary-button" onClick={()=>{void configure();}}>{t("Сохранить подключение")}</button><p className="helper">{t("При включении сервис получает ID просматриваемого видео и сетевой адрес. Доступ запрашивается только к указанному сайту. ")}{storeBuild?t('Сервис подключается только с твоего согласия.'):t('Это подключение для разработчика к выбранному оператору.')}</p></details>
    {dirty&&<p className="helper">{t("Сначала сохрани изменённое подключение.")}</p>}
    <fieldset disabled={busy||!available}><legend>{t("Подтверждение доступа к видео")}</legend><button className="secondary-button" onClick={()=>{void action(async()=>{const result=await send('PUBLICATION_PROOF',{videoId});setProof(result.proof);setNotice(result.proof?t('Ранее полученный код восстановлен.'):t('Сохранённого кода нет. Получи новый.'));});}}>{t("Восстановить код")}</button><button className="secondary-button" onClick={()=>{void action(async()=>{const result=await send('PUBLICATION_CHALLENGE',{videoId});setProof(result.proof);});}}>{t("Получить новый код")}</button>
    {proof&&<><p className="helper">{t("Добавь эту строку в описание данного видео, сохрани описание в YouTube Studio. Не удаляй её до завершения публикации. Код действует до ")}{new Date(proof.expires).toLocaleString()}.</p><textarea aria-label={t("Код подтверждения в описании")} readOnly value={proof.marker}/><button className="text-button" onClick={()=>{void action(async()=>{await navigator.clipboard.writeText(proof.marker);setNotice(t('Код скопирован.'));});}}>{t("Скопировать код")}</button></>}
    <button className="secondary-button" onClick={()=>{void action(async()=>{const result=await send('PUBLICATION_READ',{videoId});const publication=result.publication?validatePublication(result.publication,videoId,duration):null;setRemote(publication);setRevision(result.revision);setNotice(publication?t("На сервере ревизия {value0}. Локальный проект не изменён.",{value0:String(result.revision)}):t('Публикации нет. Можно опубликовать сохранённый проект.'));});}}>{t("Проверить ревизию")}</button>
    {remote&&<details><summary>{t("Серверная версия · ревизия ")}{remote.revision}</summary><p className="helper">{t("Сохранена ")}{new Date(remote.updated).toLocaleString()}{t(". Глав: ")}{flatten(remote.chapters?.chapters??[]).length}{t(", экранных элементов: ")}{remote.localization?.elements.length??0}.</p><p className="helper">{t("Можно скачать версию для сравнения или открыть её в редакторе. Открытие заменит текущий черновик; сохранённые локальные данные изменятся только после сохранения.")}</p><button className="secondary-button" onClick={()=>{void action(async()=>{const project=validateAuthorProject({product:'YT Enhance+ Author Project',schemaVersion:1,videoId,chapters:remote.chapters,localization:remote.localization},videoId,duration);const url=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`enhanced-youtube-author-${videoId}-revision-${remote.revision}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});}}>{t("Скачать серверную версию")}</button>{onImport&&<button className="secondary-button" onClick={()=>{void action(async()=>{onImport(validateAuthorProject({product:'YT Enhance+ Author Project',schemaVersion:1,videoId,chapters:remote.chapters,localization:remote.localization},videoId,duration));setNotice(t("Ревизия {value0} открыта в редакторе. Сохранение выполняется отдельно.",{value0:String(remote.revision)}));});}}>{t("Открыть серверную версию в редакторе")}</button>}</details>}
    <p className="helper">{t("Ревизия: ")}{revision??t('ещё не проверена')}{t(". После конфликта сначала сверь изменения с другим автором: повторная проверка разрешает заменить текущую публикацию своим сохранённым проектом.")}</p>
    <button className="primary-button" disabled={!proof||revision===null} onClick={()=>{void action(async()=>{const result=await send('PUBLICATION_PUBLISH',{videoId,revision});setRevision(result.revision);setRemote(null);setNotice(t("Опубликовано · ревизия {value0}.",{value0:String(result.revision)}));});}}>{t("Опубликовать сохранённый проект")}</button>
    <details><summary>{t("Удаление публикации")}</summary><p className="helper">{t("Удаляет разметку с сервера для всех зрителей. Локальные проекты сохраняются.")}</p><button className="secondary-button" disabled={!proof||revision===null} onClick={()=>{void action(async()=>{const result=await send('PUBLICATION_DELETE',{videoId,revision});setRevision(result.revision);setRemote(null);setNotice(t('Публикация удалена с сервера.'));});}}>{t("Удалить опубликованную разметку")}</button></details></fieldset>
    {error&&<p className="error" role="alert">{t(error)}</p>}{notice&&<p className="notice" role="status">{t(notice)}</p>}
  </section>;
}
