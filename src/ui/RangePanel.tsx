import {t} from '../interface-locale';
import { useModules } from '../modules';
import { useState } from 'react';
import { readPlayer } from '../player';
import { validateRange } from '../range-loop';
import { formatTime, parseTime } from '../time';
import type { PlaybackRange, PlayerState } from '../types';
import { saveBookmark } from '../storage';

export function RangePanel({ player, active, onStart, onStop, draft, onDraft }: {
  player: PlayerState; active: PlaybackRange | null; onStart: (range: PlaybackRange) => void; onStop: () => void; draft: { start: string; end: string } | null; onDraft: (draft: { start: string; end: string }) => void;
}) {
  const {settings: modules}=useModules();
  const start = draft?.start ?? formatTime(active?.start ?? player.time);
  const end = draft?.end ?? formatTime(active?.end ?? Math.min(player.time + 15, player.duration));
  const [error, setError] = useState('');
  const [notice,setNotice]=useState('');
  function change(which: 'start' | 'end', value: string) { onStop(); setError(''); onDraft({ start, end, [which]: value }); }
  function begin() {
    const state = readPlayer();
    const a = parseTime(start); const b = parseTime(end);
    if (!state.available || !state.videoId || state.videoId !== player.videoId) { setError(t('Дождись готовности видео или окончания рекламы.')); return; }
    if (a === null || b === null) { setError(t('Введи время A и B: например, 1:00 и 1:15.')); return; }
    const range: PlaybackRange = { videoId: state.videoId, start: a, end: b };
    const reason = validateRange(range, state.duration);
    if (reason) { setError(reason); return; }
    setError(''); onDraft({ start, end }); onStart(range);
  }
  async function saveFragment(){
    if(!modules.bookmarks)return;
    const state=readPlayer();const a=parseTime(start);const b=parseTime(end);
    if(!state.available||!state.videoId||state.videoId!==player.videoId||a===null||b===null){setError(t('Укажи корректные границы фрагмента.'));return;}
    const range={videoId:state.videoId,start:a,end:b};const reason=validateRange(range,state.duration);if(reason){setError(reason);return;}
    try{await saveBookmark({id:crypto.randomUUID(),videoId:state.videoId,time:a,end:b,title:t("Фрагмент {value0}–{value1}",{value0:String(formatTime(a)),value1:String(formatTime(b))}),createdAt:Date.now()});setNotice(t('Фрагмент сохранён в закладках'));setError('');}catch{setError(t('Не удалось сохранить фрагмент.'));}
  }
  if (!player.videoId) return <p className="helper">{t("Открой видео, чтобы выбрать фрагмент.")}</p>;
  return <section className="range-panel" aria-label={t("Повтор фрагмента")}>
    <h3>{t("Повтор фрагмента")}</h3><p className="helper">{t("Выбери начало A и конец B. Видео будет возвращаться к A, пока повтор включён.")}</p>
    <div className="range-fields">
      <label htmlFor="range-a">{t("Начало A")}</label><div><input id="range-a" value={start} onChange={event => change('start', event.target.value)} placeholder="1:00" maxLength={12} /><button className="secondary-button" disabled={!player.available} onClick={() => change('start', formatTime(readPlayer().time))}>{t("A — сейчас")}</button></div>
      <label htmlFor="range-b">{t("Конец B")}</label><div><input id="range-b" value={end} onChange={event => change('end', event.target.value)} placeholder="1:15" maxLength={12} /><button className="secondary-button" disabled={!player.available} onClick={() => change('end', formatTime(readPlayer().time))}>{t("B — сейчас")}</button></div>
    </div>
    <button className="primary-button" disabled={!player.available && !active} onClick={active ? onStop : begin}>{active ? t('Выключить повтор') : t('Повторять фрагмент')}</button>
    <button className="text-button" disabled={!modules.bookmarks || !player.available} onClick={()=>{void saveFragment();}}>{t("Сохранить фрагмент")}</button>
    {notice&&<p className="notice">{t(notice)}</p>}
    {error && <p className="error" role="alert">{t(error)}</p>}
    <p className="helper">{t("Работает и со свёрнутой панелью. Перемотка за границы, реклама или смена ролика выключают повтор.")}</p>
  </section>;
}
