import {t} from '../interface-locale';
import { useState } from 'react';
import { flatten, type Chapter } from '../chapters';
import type { LocalizationProject } from '../localization';

export function ChapterTranslations({chapters,project,language,onChange}:{chapters:Chapter[];project:LocalizationProject;language:string;onChange:(project:LocalizationProject)=>void}){
  const [query,setQuery]=useState('');const [missing,setMissing]=useState(false);
  const all=flatten(chapters);
  const items=all.filter(({chapter})=>{
    const translation=project.chapters[chapter.id]?.[language];
    return (!missing||!translation)&&(!query.trim()||`${chapter.title} ${chapter.description??''} ${translation?.title??''} ${translation?.description??''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  });
  function update(chapter:Chapter,field:'title'|'description',value:string){
    const translations=structuredClone(project.chapters);const versions=translations[chapter.id]??{};
    if(field==='title'&&!value.trim())delete versions[language];
    else if(field==='description'){
      if(value){versions[language]={...versions[language],title:versions[language]?.title||chapter.title,description:value};}
      else if(versions[language])delete versions[language].description;
    } else versions[language]={...versions[language],title:value};
    if(Object.keys(versions).length)translations[chapter.id]=versions;else delete translations[chapter.id];
    onChange({...project,chapters:translations});
  }
  return <details><summary>{t("Переводы названий и описаний глав · ")}{language}</summary>
    <label className="appearance-field" htmlFor="chapter-translation-search">{t("Поиск главы")}</label><input id="chapter-translation-search" type="search" value={query} onChange={event=>setQuery(event.target.value)}/>
    <label className="toggle-setting"><span>{t("Без перевода на ")}{language}</span><input type="checkbox" checked={missing} onChange={event=>setMissing(event.target.checked)}/></label>
    {items.map(({chapter,depth})=><div key={chapter.id} className="visual-chapter-translation" style={{marginLeft:depth*12}}><label>{chapter.title}<input aria-label={t("Перевод главы {value0}",{value0:String(chapter.title)})} maxLength={120} value={project.chapters[chapter.id]?.[language]?.title??''} onChange={event=>update(chapter,'title',event.target.value)}/></label><details><summary>{t("Описание главы")}</summary>{chapter.description&&<p className="helper">{t("Оригинал: ")}{chapter.description}</p>}<textarea aria-label={t("Перевод описания главы {value0}",{value0:String(chapter.title)})} rows={3} maxLength={2000} value={project.chapters[chapter.id]?.[language]?.description??''} onChange={event=>update(chapter,'description',event.target.value)}/><p className="helper">{t("Если название ещё не переведено, для этой версии сохранится исходное название. Очистка названия удаляет перевод главы целиком.")}</p></details></div>)}
    {!all.length&&<p className="helper">{t("Сначала сохрани главы в соседнем разделе.")}</p>}{all.length>0&&!items.length&&<p className="helper">{t("Нет глав по выбранным условиям.")}</p>}
  </details>;
}
