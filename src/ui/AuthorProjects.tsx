import {t} from '../interface-locale';
import {useEffect,useState} from 'react';
import {chapterKey,flatten,loadChapters} from '../chapters';
import {localizationKey,loadLocalization} from '../localization';
import {validateAuthorProject,type AuthorProject} from '../author-project';

export function AuthorProjects({videoId,duration,onOpen,onImport}:{videoId:string;duration:number;onOpen:(id:string)=>void;onImport:(project:AuthorProject)=>void}){
  const [projects,setProjects]=useState<{id:string;chapters:number;elements:number}[]>([]);
  const [query,setQuery]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');
  useEffect(()=>{
    let active=true;let revision=0;
    async function read(){const request=++revision;try{
      const values=await chrome.storage.local.get(null);const ids=new Set<string>();
      for(const key of Object.keys(values)){
        const match=/^yte:(?:chapters|localization):v1:(draft|[\w-]{11})$/.exec(key);
        if(match)ids.add(match[1]);
      }
      const items=[...ids].sort().map(id=>{const chapters=values[chapterKey(id)],localization=values[localizationKey(id)];
        try{const project=validateAuthorProject({product:'YT Enhance+ Author Project',schemaVersion:1,videoId:id,chapters:chapters??null,localization:localization??null});return {id,chapters:flatten(project.chapters?.chapters??[]).length,elements:project.localization?.elements.length??0};}catch{return null;}
      }).filter((item):item is {id:string;chapters:number;elements:number}=>item!==null);
      if(active&&request===revision)setProjects(items);
    }catch{if(active&&request===revision)setError(t('Не удалось прочитать сохранённые проекты.'));}}
    void read();const listener=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{if(area==='local'&&Object.keys(changes).some(key=>/^yte:(chapters|localization):v1:/.test(key)))void read();};
    chrome.storage.onChanged.addListener(listener);return()=>{active=false;revision++;chrome.storage.onChanged.removeListener(listener);};
  },[]);
  async function saved(id:string){const [chapters,localization]=await Promise.all([loadChapters(id),loadLocalization(id)]);return validateAuthorProject({product:'YT Enhance+ Author Project',schemaVersion:1,videoId:id,chapters,localization});}
  async function transfer(id:string,download=false){setBusy(true);setError('');setNotice('');try{
    const project=await saved(id);
    if(download){const url=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`enhanced-youtube-author-${id}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    else{onImport(validateAuthorProject(project,videoId,duration));setNotice(t('Проект скопирован в редактор. Сохрани главы и локализацию в их разделах.'));}
  }catch(reason){setError((reason as Error).message);}finally{setBusy(false);}}
  async function upload(file?:File){if(!file)return;setBusy(true);setError('');setNotice('');try{
    if(file.size>6_000_000)throw new Error(t('Файл проекта больше 6 МБ.'));
    onImport(validateAuthorProject(JSON.parse(await file.text()),videoId,duration));setNotice(t('Файл открыт в редакторе. Сохрани главы и локализацию в их разделах.'));
  }catch(reason){setError((reason as Error).message);}finally{setBusy(false);}}
  const visible=projects.filter(project=>(project.id==='draft'?t('Новый ролик draft'):project.id).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  return <details className="author-projects"><summary>{t("Мои проекты и перенос")}</summary>
    <p className="helper">{t("Единый файл содержит главы, переводы и экранные элементы. Скопированные данные сначала открываются в редакторе; сохранение выполняется отдельно. Экспорт включает сохранённую версию.")}</p>
    <div className="button-row"><button className="secondary-button" disabled={busy} onClick={()=>{void transfer(videoId,true);}}>{t("Экспорт сохранённого проекта")}</button><label className="file-label">{t("Импорт полного проекта")}<input aria-label={t("Импорт полного авторского проекта")} disabled={busy} type="file" accept=".json,application/json" onChange={event=>{void upload(event.target.files?.[0]);event.target.value='';}}/></label></div>
    <input aria-label={t("Найти авторский проект")} placeholder={t("ID видео или draft")} value={query} onChange={event=>setQuery(event.target.value)}/>
    <div className="author-project-list">{visible.slice(0,50).map(project=><div className="author-project-row" key={project.id}><div><strong>{project.id==='draft'?t('Новый ролик'):project.id}</strong><span className="helper">{t(" · глав: ")}{project.chapters}{t(" · элементов: ")}{project.elements}</span></div><div className="button-row"><button disabled={busy||project.id===videoId} onClick={()=>onOpen(project.id)}>{t("Открыть")}</button><button disabled={busy||project.id===videoId} onClick={()=>{void transfer(project.id);}}>{t("Копировать сюда")}</button></div></div>)}</div>
    {!visible.length&&<p className="helper">{t("Сохранённых проектов по этому запросу нет.")}</p>}{visible.length>50&&<p className="helper">{t("Показаны первые 50 проектов. Уточни поиск.")}</p>}
    {error&&<p className="error" role="alert">{t(error)}</p>}{notice&&<p className="notice" role="status">{t(notice)}</p>}
  </details>;
}
