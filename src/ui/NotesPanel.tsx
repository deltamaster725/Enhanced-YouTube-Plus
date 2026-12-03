import {t} from '../interface-locale';
import { useEffect, useState } from 'react';
import { loadNotes, notesMarkdown, notesPlainText,onNotesChange, removeNote, saveNote } from '../notes';
import { readPlayer } from '../player';
import { formatTime, parseTime } from '../time';
import type { PlaybackRange, PlayerState, VideoNote } from '../types';

export function NotesPanel({ player, onSeek, range, onReplay }: { player: PlayerState; onSeek: (time: number) => void; range: PlaybackRange|null; onReplay: (range: PlaybackRange)=>void }) {
  const [notes, setNotes] = useState<VideoNote[]>([]);
  const [body, setBody] = useState('');
  const [editing, setEditing] = useState<VideoNote | null>(null);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedRange,setSelectedRange]=useState<PlaybackRange|null>(null);
  const [customTiming,setCustomTiming]=useState(false);const [startText,setStartText]=useState('');const [endText,setEndText]=useState('');

  useEffect(() => {
    let active = true;
    let revision = 0;
    const videoId = player.videoId;
    if (!videoId) { setLoading(false); return; }
    async function refresh() {
      const request = ++revision;
      try { const values = await loadNotes(videoId!); if (active && request === revision) setNotes(values); }
      catch { if (active) setError(t('Не удалось прочитать заметки. Перезагрузи страницу после обновления расширения.')); }
      finally { if (active && request === revision) setLoading(false); }
    }
    void refresh();
    const unsubscribe = onNotesChange(() => { void refresh(); });
    return () => { active = false; unsubscribe(); };
  }, [player.videoId]);

  async function persist() {
    const current = readPlayer();
    if (!current.videoId || current.videoId !== player.videoId || !body.trim() || busy) return;
    if (!editing && !current.available) { setError(t('Дождись загрузки видео или окончания рекламы.')); return; }
    const now = Date.now();
    const explicit=Boolean(editing)||customTiming;
    const start=explicit?parseTime(startText):selectedRange?.start??Math.floor(current.time);
    const end=explicit?(endText.trim()?parseTime(endText):undefined):selectedRange?.end;
    if(start===null||end===null||start<0||(end!==undefined&&end<=start)||(current.duration>0&&(start>current.duration||(end!==undefined&&end>current.duration)))){setError(t('Проверь время заметки: конец должен быть после начала, обе границы — внутри видео.'));return;}
    const note: VideoNote = editing ? { ...editing, body: body.trim(), updatedAt: now } : {
      id: crypto.randomUUID(), videoId: current.videoId, time: selectedRange?.start??Math.floor(current.time), ...(selectedRange?{end:selectedRange.end}:{}),
      body: body.trim(), createdAt: now, updatedAt: now,
    };
    note.time=start;if(end===undefined)delete note.end;else note.end=end;
    setBusy(true); setError(''); setNotice('');
    try { await saveNote(note); setBody(''); setEditing(null); setSelectedRange(null);setCustomTiming(false);setStartText('');setEndText(''); setNotice(t('Заметка сохранена')); }
    catch (reason) { setError(t("Не удалось сохранить: {value0}",{value0:String((reason as Error).message)})); }
    finally { setBusy(false); }
  }

  async function erase(note: VideoNote) {
    if (busy) return;
    setBusy(true); setError('');
    try { await removeNote(note.id); if (editing?.id === note.id) { setEditing(null); setBody(''); } setNotice(t('Заметка удалена')); }
    catch { setError(t('Не удалось удалить заметку. Попробуй перезагрузить страницу.')); }
    finally { setBusy(false); }
  }

  function exportNotes(format:'md'|'txt') {
    if (!player.videoId) return;
    const text=format==='md'?notesMarkdown(player.videoId,notes):notesPlainText(player.videoId,notes);
    const url = URL.createObjectURL(new Blob([...(format==='txt'?['\uFEFF']:[]),text], { type: `${format==='md'?'text/markdown':'text/plain'};charset=utf-8` }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `yt-notes-${player.videoId}.${format}`; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!player.videoId) return <p className="helper">{t("Открой видео, чтобы добавить заметку.")}</p>;
  const filtered = notes.filter(note => `${note.body} ${formatTime(note.time)}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const timingLabel=editing||customTiming?`${startText}${endText.trim()?'–'+endText:''}`:`${formatTime(selectedRange?.start??player.time)}${selectedRange?'–'+formatTime(selectedRange.end):''}`;
  return <section className="notes-panel" aria-label={t("Заметки к видео")}>
    <div className="section-line"><h3>{t("Заметки")}</h3><button className="text-button" onClick={() => { setSearchOpen(value => !value); setQuery(''); }}>{t("Поиск заметок")}</button></div>
    {searchOpen && <input aria-label={t("Найти заметку")} placeholder={t("Текст или время…")} value={query} onChange={event => setQuery(event.target.value)} className="notes-search" />}
    <form onSubmit={event => { event.preventDefault(); void persist(); }} className="note-form">
      <label htmlFor="note-body" className="sr-only">{t("Текст заметки")}</label>
      <textarea id="note-body" value={body} onChange={event => { setBody(event.target.value); setNotice(''); }} disabled={busy} maxLength={4000} placeholder={t("Запиши важное из этого момента…")} rows={3} />
      {!editing&&!customTiming&&(range||selectedRange)&&<label className="toggle-setting"><span>{t("К фрагменту ")}{formatTime((selectedRange??range)!.start)}–{formatTime((selectedRange??range)!.end)}</span><input aria-label={t("Заметка к диапазону")} type="checkbox" checked={!!selectedRange} onChange={event=>setSelectedRange(event.target.checked?range:null)}/></label>}
      {!editing&&<label className="toggle-setting"><span>{t("Указать другое время или диапазон")}</span><input type="checkbox" checked={customTiming} disabled={busy} onChange={event=>{setCustomTiming(event.target.checked);if(event.target.checked){setStartText(formatTime(selectedRange?.start??readPlayer().time));setEndText(selectedRange?formatTime(selectedRange.end):'');setSelectedRange(null);}}}/></label>}
      {(editing||customTiming)&&<div className="note-timing"><label>{t("Начало")}<input aria-label={t("Начало заметки")} value={startText} maxLength={12} disabled={busy} placeholder="1:30" onChange={event=>setStartText(event.target.value)}/></label><label>{t("Конец · необязательно")}<input aria-label={t("Конец заметки")} value={endText} maxLength={12} disabled={busy} placeholder={t("Пусто — один момент")} onChange={event=>setEndText(event.target.value)}/></label></div>}
      <div className="note-form-actions"><button type="submit" className="primary-button" disabled={busy || loading || !body.trim() || (!editing && !player.available)}>{editing?t('Обновить заметку'):t('Сохранить заметку')} {timingLabel}</button>{editing && <button type="button" className="text-button" onClick={() => { setEditing(null); setBody(''); setSelectedRange(null);setCustomTiming(false);setStartText('');setEndText(''); }}>{t("Отмена")}</button>}</div>
    </form>
    <div className="messages" aria-live="polite">{error && <p className="error" role="alert">{t(error)}</p>}{notice && <p className="notice">{t(notice)}</p>}</div>
    {loading ? <p className="helper">{t("Загружаем заметки…")}</p> : filtered.length ? <ul className="note-list">{filtered.map(note => <li className="note-card" key={note.id}>
      <div className="note-card-header"><button className="timestamp note-time" disabled={!player.available} onClick={() => onSeek(note.time)} aria-label={t("Перейти к заметке {value0}",{value0:String(formatTime(note.time))})}>{formatTime(note.time)}{note.end===undefined?'':'–'+formatTime(note.end)}</button><div><button className="text-button" disabled={busy} onClick={() => { setEditing(note); setBody(note.body); setStartText(formatTime(note.time));setEndText(note.end===undefined?'':formatTime(note.end));setCustomTiming(false);setSelectedRange(null);setNotice(''); }}>{t("Изменить")}</button><button className="text-button note-delete" disabled={busy} onClick={() => { void erase(note); }} aria-label={t("Удалить заметку {value0}",{value0:String(formatTime(note.time))})}>{t("Удалить")}</button></div></div>
      <p>{note.body}</p>
      {note.end!==undefined&&<button className="text-button" disabled={!player.available} onClick={()=>onReplay({videoId:note.videoId,start:note.time,end:note.end!})}>{t("Повторять этот фрагмент")}</button>}
    </li>)}</ul> : <p className="helper">{query ? t('Ничего не найдено.') : t('Здесь будут заметки к этому видео.')}</p>}
    {notes.length > 0 && <details className="export-notes"><summary>{t("Экспорт заметок")}</summary><div className="button-row"><button className="text-button" onClick={()=>exportNotes('md')}>Markdown · .md</button><button className="text-button" onClick={()=>exportNotes('txt')}>{t("Обычный текст · .txt")}</button></div><p className="helper">{t("Экспортируются все заметки этого видео, включая диапазоны и ссылки на начало.")}</p></details>}
    {body.trim() && <p className="helper">{t("Сохрани текст перед закрытием панели.")}</p>}
  </section>;
}
