import { useState } from 'react';
import { elementVariant } from '../localization';
import { useLocalizationChoice } from '../localization-runtime';
import { useVideoRuntime } from '../video-runtime';
import { formatTime } from '../time';

export function AuthorInfoPanel({onSeek}:{onSeek:(time:number)=>void}){
  const {project,language,settings}=useLocalizationChoice();const {player}=useVideoRuntime();
  const [query,setQuery]=useState('');const [activeOnly,setActiveOnly]=useState(false);
  const cards=project?.videoId===player.videoId&&language?project.elements.filter(item=>item.kind==='card').map(item=>({item,variant:elementVariant(item,language,project,settings.fallback)})).filter(({item,variant})=>variant&&(!activeOnly||(player.time>=item.start&&player.time<item.end))&&`${variant.text??''} ${variant.link??''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a,b)=>a.item.start-b.item.start):[];
  return <section className="author-info-panel" aria-label="Пояснения и источники автора"><h3>Пояснения и источники</h3>
    <input aria-label="Поиск пояснений автора" type="search" value={query} placeholder="Термин, исправление или источник" onChange={event=>setQuery(event.target.value)}/>
    <label className="toggle-setting"><span>Только к текущему моменту</span><input type="checkbox" checked={activeOnly} onChange={event=>setActiveOnly(event.target.checked)}/></label>
    <div className="author-info-list">{cards.map(({item,variant})=><article key={item.id} className="author-info-card"><div className="section-line"><button className="text-button" disabled={!player.available} onClick={()=>onSeek(item.start)}>{formatTime(item.start)}–{formatTime(item.end)}</button>{player.time>=item.start&&player.time<item.end&&<span className="helper">Сейчас</span>}</div><details><summary>{variant?.text?.split('\n')[0].slice(0,100)||'Пояснение автора'}</summary><p>{variant?.text}</p>{variant?.link&&<a href={variant.link} target="_blank" rel="noopener noreferrer">Открыть источник ↗</a>}</details></article>)}</div>
    {!cards.length&&<p className="helper">{language?'По выбранным условиям пояснений нет.':'Выбери язык экранных элементов, чтобы увидеть пояснения автора.'}</p>}
    <p className="helper">Открываются по твоему запросу и не прерывают видео. Материалы берутся из текущего проекта разметки; содержание внешних ссылок задаёт его автор.</p>
  </section>;
}
