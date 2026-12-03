import {t} from '../interface-locale';
import { useEffect, useState } from 'react';
import { bookmarkLink, deleteBookmark, loadBookmarks, onBookmarkChange, saveBookmark } from '../storage';
import { readPlayer } from '../player';
import { formatTime, parseTime } from '../time';
import type { Bookmark, PlaybackRange, PlayerState } from '../types';

export function BookmarksPanel({player,range,onSeek,onReplay}:{player:PlayerState;range:PlaybackRange|null;onSeek:(time:number)=>void;onReplay:(range:PlaybackRange)=>void}){
  const [items,setItems]=useState<Bookmark[]>([]);const [label,setLabel]=useState('');const [editing,setEditing]=useState<Bookmark|null>(null);const [asRange,setAsRange]=useState(false);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');const [fallback,setFallback]=useState('');
  const [description,setDescription]=useState('');const [editStart,setEditStart]=useState('');const [editEnd,setEditEnd]=useState('');
  useEffect(()=>{let active=true;let revision=0;const id=player.videoId;if(!id){setLoading(false);return;}
    async function refresh(){const request=++revision;try{const result=await loadBookmarks(id!);if(active&&request===revision)setItems(result);}catch{if(active)setError(t('Не удалось прочитать закладки.'));}finally{if(active&&request===revision)setLoading(false);}}
    void refresh();const unsubscribe=onBookmarkChange(()=>{void refresh();});return()=>{active=false;unsubscribe();};
  },[player.videoId]);
  async function persist(){
    const current=readPlayer();if(!current.videoId || current.videoId!==player.videoId || busy)return;
    if(!editing && !current.available)return;
    const chosen=asRange && range?.videoId===current.videoId?range:null;
    if(asRange&&!editing&&!chosen){setError(t('Сначала выбери фрагмент A–B.'));return;}
    const time=editing?parseTime(editStart):chosen?.start??Math.floor(current.time);
    const editedEnd=editEnd?parseTime(editEnd):undefined;
    if(time===null || (editing && editedEnd===null)){setError(t('Проверь время закладки.'));return;}
    const item:Bookmark=editing?{...editing,time,title:label.trim()||editing.title,updatedAt:Date.now()}:{id:crypto.randomUUID(),videoId:current.videoId,time,title:label.trim()||t("Момент {value0}",{value0:String(formatTime(time))}),createdAt:Date.now(),...(chosen?{end:chosen.end}:{})};
    if(editing){if(editedEnd===null){setError(t('Проверь конец диапазона.'));return;}if(editedEnd===undefined)delete item.end;else item.end=editedEnd;}
    if(description.trim())item.description=description.trim();else delete item.description;
    if(current.duration>0 && (item.time>current.duration || (item.end!==undefined&&item.end>current.duration))){setError(t('Закладка должна находиться внутри видео.'));return;}
    setBusy(true);setError('');try{await saveBookmark(item);setLabel('');setDescription('');setEditing(null);setAsRange(false);setNotice(t('Закладка сохранена'));}catch(reason){setError((reason as Error).message);}finally{setBusy(false);}
  }
  async function erase(item:Bookmark){setBusy(true);setError('');try{await deleteBookmark(item.id);if(editing?.id===item.id){setEditing(null);setLabel('');setDescription('');setEditStart('');setEditEnd('');}setNotice(t('Закладка удалена'));}catch{setError(t('Не удалось удалить закладку.'));}finally{setBusy(false);}}
  async function copy(item:Bookmark){const link=bookmarkLink(item);try{await navigator.clipboard.writeText(link);setNotice(t('Ссылка на начало скопирована'));}catch{setFallback(link);}}
  if(!player.videoId)return <p className="helper">{t("Открой видео, чтобы сохранить момент.")}</p>;
  return <section aria-label={t("Закладки видео")}><div className="section-line"><h3>{t("Мои закладки")}</h3><span className="count">{items.length}</span></div>
    <form className="bookmark-form" onSubmit={event=>{event.preventDefault();void persist();}}><label className="sr-only" htmlFor="yte-label">{t("Название закладки")}</label><input id="yte-label" value={label} disabled={busy} onChange={event=>setLabel(event.target.value)} placeholder={t("Название момента · необязательно")} maxLength={120}/>
    {!editing && range && <label className="toggle-setting"><span>{t("Фрагмент ")}{formatTime(range.start)}–{formatTime(range.end)}</span><input aria-label={t("Закладка диапазона")} type="checkbox" checked={asRange} onChange={event=>setAsRange(event.target.checked)}/></label>}
    <details><summary>{t("Описание")}{editing?t(' и время'):''}</summary><label className="appearance-field" htmlFor="bookmark-description">{t("Описание закладки")}</label><textarea id="bookmark-description" value={description} maxLength={2000} onChange={event=>setDescription(event.target.value)} rows={2}/>{editing&&<><label className="appearance-field" htmlFor="bookmark-start">{t("Начало закладки")}</label><input id="bookmark-start" value={editStart} onChange={event=>setEditStart(event.target.value)}/><label className="appearance-field" htmlFor="bookmark-end">{t("Конец диапазона · необязательно")}</label><input id="bookmark-end" value={editEnd} onChange={event=>setEditEnd(event.target.value)} placeholder={t("Пусто — отдельный момент")}/></>}</details>
    <div className="button-row"><button className="primary-button" disabled={busy||loading||(!editing&&!player.available)}>{editing?t('Обновить закладку'):t("Сохранить {value0}",{value0:String(formatTime(asRange&&range?range.start:player.time))})}</button>{editing&&<button className="text-button" type="button" onClick={()=>{setEditing(null);setLabel('');setDescription('');setEditStart('');setEditEnd('');}}>{t("Отмена")}</button>}</div></form>
    <div className="messages" aria-live="polite">{error&&<p className="error" role="alert">{t(error)}</p>}{notice&&<p className="notice">{t(notice)}</p>}</div>
    {fallback&&<label className="helper">{t("Скопируй ссылку")}<input aria-label={t("Ссылка на момент")} readOnly value={fallback} onFocus={event=>event.target.select()}/></label>}
    <div className="bookmarks">{loading?<p className="helper">{t("Загружаем закладки…")}</p>:items.length?<ul>{items.map(item=><li key={item.id} className="saved-bookmark"><div className="saved-bookmark-main"><button className="bookmark-jump" disabled={!player.available} title={item.title} onClick={()=>onSeek(item.time)}><span className="timestamp">{formatTime(item.time)}{item.end===undefined?'':'–'+formatTime(item.end)}</span><span className="bookmark-title">{item.title}</span></button><button className="icon-button delete-button" disabled={busy} title={t("Удалить закладку")} aria-label={t("Удалить закладку «{value0}»",{value0:String(item.title)})} onClick={()=>{void erase(item);}}>×</button></div>{item.description&&<p className="saved-description">{item.description}</p>}<div className="bookmark-actions"><button className="text-button" disabled={busy} onClick={()=>{setEditing(item);setLabel(item.title);setDescription(item.description??'');setEditStart(formatTime(item.time));setEditEnd(item.end===undefined?'':formatTime(item.end));setNotice('');}}>{t("Изменить закладку")}</button><button className="text-button" onClick={()=>{void copy(item);}}>{t("Ссылка")}</button>{item.end!==undefined&&<button className="text-button" disabled={!player.available} onClick={()=>onReplay({videoId:item.videoId,start:item.time,end:item.end!})}>{t("Повторять")}</button>}</div></li>)}</ul>:<div className="empty"><p>{t("Хороший момент? Сохрани его.")}</p><span>{t("Закладки этого видео появятся здесь.")}</span></div>}</div>
  </section>;
}
