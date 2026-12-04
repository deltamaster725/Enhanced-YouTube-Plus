import {t} from '../interface-locale';
import {useInterfaceLocale} from './InterfaceLanguagePicker';
import {languageDirection} from '../interface-language';
import { LanguagePanel } from './LanguagePanel';
import {GettingStarted} from './GettingStarted';
import {useLauncherDrag} from './useLauncherDrag';
import {FloatingMenu} from './FloatingMenu';
import {SettingsSearch} from './SettingsSearch';
import {NavigationOptions} from './NavigationOptions';
import {SiteNavigationOptions} from './SiteNavigationOptions';

import {AuthorInfoPanel} from './AuthorInfoPanel';
import {useLocalizationChoice} from '../localization-runtime';
import {PublicationStatus} from './PublicationPanel';
import { defaultCustomTools,appearanceWorkspace,useAppearance } from '../appearance';
import { ChapterTree } from './ChapterTree';
import { flatten } from '../chapters';
import { useModules } from '../modules';
import { ModulesPanel } from './ModulesPanel';
import { ModuleBoundary } from './ModuleBoundary';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { readPlayer, seekTo,stepPlayer } from '../player';
import { loadBookmarks, saveBookmark } from '../storage';
import { formatTime, parseTime,parsePreciseTime } from '../time';
import type { Bookmark, PlayerState, PlaybackRange } from '../types';
import { ChapterSection } from './ChapterSection';
import { subscribePanelOpen } from '../panel';
import { attachRangeLoop } from '../range-loop';
import { NotesPanel } from './NotesPanel';
import { RangePanel } from './RangePanel';
import { useLocalizedVideoRuntime as useVideoRuntime } from '../localization-runtime';
import { AppearancePanel } from './AppearancePanel';
import { BookmarksPanel } from './BookmarksPanel';
import { PlaybackPanel } from './PlaybackPanel';
import { DataPanel } from './DataPanel';
import {FeedbackPanel} from './FeedbackPanel';
import { startPlaybackServices, usePlaybackServices, resumeSavedPosition, dismissResume } from '../playback-services';
import type { HotkeyAction } from '../viewer-settings';
import { validateRange } from '../range-loop';

function Icon({ name }: { name: 'bookmark' | 'close' | 'arrow' | 'trash' | 'plus' }) {
  const paths = {
    bookmark: 'M6 4h12v17l-6-4-6 4V4Z',
    close: 'm6 6 12 12M18 6 6 18',
    arrow: 'M4 12h16m-6-6 6 6-6 6',
    trash: 'M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 10v7m4-7v7',
    plus: 'M12 5v14M5 12h14',
  };
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function App() {
 const interfaceLocale=useInterfaceLocale();
  const toggleRef = useRef<HTMLButtonElement>(null);

  const {settings: modules, ready: modulesReady} = useModules();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'study' | 'seek' | 'chapters' | 'bookmarks' | 'settings' | 'notes' | 'range'|'info'|'feedback'>('chapters');
  const [loop, setLoop] = useState<PlaybackRange | null>(null);
  const [rangeDraft, setRangeDraft] = useState<{ videoId: string | null; start: string; end: string } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [preferences, setPreferences] = useState({ showTimeline: true, expandAll: false });
  const { player, chapters } = useVideoRuntime();
  const localization=useLocalizationChoice();
  const canInfo=modules.localization&&localization.project?.videoId===player.videoId&&Boolean(localization.language)&&Boolean(localization.project?.elements.some(item=>item.kind==='card'));
  useEffect(()=>{if(tab==='info'&&!canInfo)setTab('chapters');},[tab,canInfo]);
  const appearance=useAppearance();
  const launcherDrag=useLauncherDrag(toggleRef,modules.appearance&&appearance.enabled?(appearance.skin.site?.uiScale??appearance.skin.layout.scale):1);
  const workspace=appearanceWorkspace(appearance);
  const visibleTools=appearance.tools??defaultCustomTools;
  const canNotes=modules.notes && visibleTools.notes;
  const canBookmarks=modules.bookmarks && visibleTools.bookmarks;
  const canRange=modules.range && visibleTools.range;
  const canCreator=modules.creator && visibleTools.creator;
  useEffect(()=>{if((tab==='notes'&&!canNotes)||(tab==='bookmarks'&&!canBookmarks)||(tab==='range'&&!canRange))setTab('chapters');},[canNotes,canBookmarks,canRange,tab]);
  useEffect(()=>{
    if(workspace.dock && player.videoId){setOpen(true);setTab(current=>current==='settings'?current:'study');setMenuOpen(false);}
    else if(workspace.topics && player.videoId){setOpen(true);setTab(current=>current==='settings'?current:'chapters');setMenuOpen(false);}
  },[workspace.dock,workspace.topics,player.videoId]);
  useEffect(()=>{if(!workspace.dock && tab==='study')setTab('chapters');},[workspace.dock,tab]);
  const [saving, setSaving] = useState(false);
  const [target, setTarget] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const moreRef=useRef<HTMLButtonElement>(null);
  const hoverTimer=useRef<number|undefined>(undefined);
  const openOnHover=modules.appearance&&appearance.enabled&&appearance.skin.layout.openOn==='hover';
  const cancelHover=()=>{window.clearTimeout(hoverTimer.current);hoverTimer.current=undefined;};
  useEffect(()=>()=>window.clearTimeout(hoverTimer.current),[openOnHover,player.videoId,open]);
  const actionRef=useRef<(action:HotkeyAction)=>boolean|void>(()=>{});
  const playback=usePlaybackServices();
  const [linkFallback,setLinkFallback]=useState('');
  useEffect(()=>{
    if(!modulesReady || !modules.position)return;
    return startPlaybackServices(()=>{}, {position:true,speed:false,hotkeys:false});
  },[modulesReady,modules.position]);
  useEffect(()=>{
    if(!modulesReady || !modules.speed)return;
    return startPlaybackServices(()=>{}, {position:false,speed:true,hotkeys:false});
  },[modulesReady,modules.speed]);
  useEffect(()=>{
    if(!modulesReady || !modules.hotkeys)return;
    return startPlaybackServices(action=>actionRef.current(action), {position:false,speed:false,hotkeys:true});
  },[modulesReady,modules.hotkeys]);
  useEffect(()=>{if(!modules.range)setLoop(null);},[modules.range]);
  useEffect(()=>{
    if((tab==='notes'&&!modules.notes)||(tab==='bookmarks'&&!modules.bookmarks)||(tab==='range'&&!modules.range))setTab('chapters');
  },[modules.notes,modules.bookmarks,modules.range,tab]);

  useEffect(() => {
    if (!loop || !modules.range) return;
    dismissResume();
    return attachRangeLoop(loop, reason => { setLoop(null); setNotice(reason); });
  }, [loop, modules.range]);

  useEffect(() => {
    return subscribePanelOpen(() => setOpen(true));
  }, []);

  useEffect(() => {
    const listener=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{const saved=changes['yte:viewer-preferences']?.newValue as Record<string,unknown>|undefined;if(area==='local'&&saved&&typeof saved.showTimeline==='boolean'&&typeof saved.expandAll==='boolean')setPreferences({showTimeline:saved.showTimeline,expandAll:saved.expandAll});};
    chrome.storage.onChanged.addListener(listener);
    void chrome.storage.local.get('yte:viewer-preferences').then(data => {
      const saved = data['yte:viewer-preferences'] as Record<string, unknown> | undefined;
      if (saved && typeof saved.showTimeline === 'boolean' && typeof saved.expandAll === 'boolean') setPreferences({ showTimeline: saved.showTimeline, expandAll: saved.expandAll });
    }).catch(() => {});
    return()=>chrome.storage.onChanged.removeListener(listener);
  }, []);

  function updatePreferences(next: typeof preferences) {
    setPreferences(next);
    void chrome.storage.local.set({ 'yte:viewer-preferences': next }).catch(() => setError(t('Не удалось сохранить настройки. Перезагрузи страницу и попробуй снова.')));
  }




  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  function jump(time: number) {
    setError('');
    if (!seekTo(time)) setError(t('Плеер пока недоступен. Дождись загрузки видео или окончания рекламы.'));
  }

  function handleSeek(event: FormEvent) {
    event.preventDefault();
    const seconds = parsePreciseTime(target);
    if (seconds === null) { setError(t('Введи время: 90, 1:30, 1:02:30 или 1:30.250.')); return; }
    const current = readPlayer();
    if (seconds > current.duration) { setError(t('Это время находится за концом видео.')); return; }
    jump(seconds);
  }

  async function addBookmark(event?: FormEvent) {
    event?.preventDefault();
    const current = readPlayer();
    if (!current.available || !current.videoId || current.videoId !== player.videoId || saving) return;
    const bookmark: Bookmark = {
      id: crypto.randomUUID(), videoId: current.videoId,
      time: Math.floor(current.time), title: t("Момент {value0}",{value0:String(formatTime(current.time))}),
      createdAt: Date.now(),
    };
    setSaving(true);
    setError('');
    try {
      await saveBookmark(bookmark);
      if (readPlayer().videoId === bookmark.videoId) {
        setNotice(t('Закладка сохранена'));
      }
    } catch {
      setError(t('Не удалось сохранить закладку. Перезагрузи страницу после обновления расширения и попробуй снова.'));
    } finally { setSaving(false); }
  }

  let selectedRange:PlaybackRange|null=loop?.videoId===player.videoId?loop:null;
  if(!selectedRange && player.videoId && rangeDraft?.videoId===player.videoId){
    const start=parseTime(rangeDraft.start);const end=parseTime(rangeDraft.end);
    if(start!==null&&end!==null){const range={videoId:player.videoId,start,end};if(!validateRange(range,player.duration))selectedRange=range;}
  }
  actionRef.current=action=>{
    if((['bookmark','previousBookmark','nextBookmark'].includes(action)&&!modules.bookmarks)||(action==='note'&&!modules.notes)||(['markA','markB','loop'].includes(action)&&!modules.range))return false;
    const current=readPlayer();
    if(action==='panel'){setOpen(value=>!value);setMenuOpen(false);return;}
    if(action==='note'){setOpen(true);setTab('notes');setMenuOpen(false);requestAnimationFrame(()=>document.querySelector('#yt-enhance-plus-root')?.shadowRoot?.querySelector<HTMLTextAreaElement>('#note-body')?.focus());return;}
    if(!current.available||!current.videoId)return;
    if(action==='bookmark'){void addBookmark();return;}
    if(action==='markA'||action==='markB'){
      setLoop(null);const now=Math.floor(current.time);const old=rangeDraft?.videoId===current.videoId?rangeDraft:null;
      const a=action==='markA'?now:parseTime(old?.start??'')??Math.max(0,now-15);
      const b=action==='markB'?now:Math.min(current.duration,Math.max(a+15,parseTime(old?.end??'')??0));
      setRangeDraft({videoId:current.videoId,start:formatTime(a),end:formatTime(b)});setOpen(true);setTab('range');return;
    }
    if(action==='loop'){if(loop){setLoop(null);return;}if(selectedRange){setLoop(selectedRange);}else{setOpen(true);setTab('range');setNotice(t('Выбери начало A и конец B.'));}return;}
    if(action==='previousBookmark'||action==='nextBookmark'){
      void loadBookmarks(current.videoId).then(items=>{const fresh=readPlayer();if(fresh.videoId!==current.videoId)return;const item=action==='previousBookmark'?[...items].reverse().find(item=>item.time<fresh.time-1):items.find(item=>item.time>fresh.time+1);if(item)jump(item.time);}).catch(()=>setError(t('Не удалось прочитать закладки. Перезагрузи страницу.')));return;
    }
    if(action==='copyLink'){
      const link=`https://www.youtube.com/watch?v=${current.videoId}&t=${Math.floor(current.time)}s`;
      void navigator.clipboard.writeText(link).then(()=>setNotice(t('Ссылка скопирована')),()=>{setLinkFallback(link);setOpen(true);});
    }
  };
  const status = player.ad ? t('Дождись окончания рекламы')
    : player.live ? t('Прямые эфиры пока не поддерживаются')
    : player.available ? t('Подключено к плееру') : t('Ожидаем загрузку видео');

  const seekControls=<>
        <div className="skip-row"><button disabled={!player.available} onClick={() => jump(readPlayer().time - 10)}>{t("−10 сек")}</button><button disabled={!player.available} onClick={() => jump(readPlayer().time + 10)}>{t("+10 сек")}</button></div>
        <form className="seek-row" onSubmit={handleSeek}>
          <label className="sr-only" htmlFor="yte-time">{t("Время перехода")}</label>
          <input id="yte-time" value={target} onChange={event => setTarget(event.target.value)} placeholder={t("12:34 или 12:34.250")} autoComplete="off" maxLength={18} />
          <button className="icon-button seek-button" disabled={!player.available} aria-label={t("Перейти к указанному времени")} title={t("Перейти")} type="submit"><Icon name="arrow" /></button>
        </form>
        <details><summary>{t("Точная настройка момента")}</summary><div className="skip-row">{[-1,-.1,.1,1].map(delta=><button key={delta} disabled={!player.available} onClick={()=>{setError('');if(!stepPlayer(delta))setError(t('Плеер пока недоступен.'));}}>{delta>0?'+':''}{delta}{t(" сек")}</button>)}</div><p className="helper">{t("Шаг ставит видео на паузу. Для точного перехода можно ввести миллисекунды через точку или запятую: 1:30.250.")}</p></details>
  </>;
  function topic(direction: -1 | 1){
    const points=[...new Set(flatten(chapters).map(item=>item.chapter.start))].sort((a,b)=>a-b);
    const now=readPlayer().time;
    const next=direction===1?points.find(time=>time>now+1):[...points].reverse().find(time=>time<now-1);
    if(next!==undefined)jump(next);
  }
  return <div className="enhance" data-profile={workspace.dock?'Study':'Unified'} lang={interfaceLocale.language} dir={languageDirection(interfaceLocale.language)} onKeyDown={event => {
    // Ввод в панели не должен запускать горячие клавиши плеера.
    event.stopPropagation();
    if (event.key === 'Escape') { if (menuOpen) setMenuOpen(false); else { setOpen(false); toggleRef.current?.focus(); } }
  }} onKeyUp={event => event.stopPropagation()} onKeyPress={event => event.stopPropagation()}>
    <GettingStarted kind="viewer"/>
    {open && <section className="panel" role="region" aria-label="Enhanced YouTube+" id="yte-panel">
      <header className="header">
        <div className="brand"><strong>Enhanced YouTube<span className="accent">+</span></strong></div>
        <div className="header-actions">
        <button className="icon-button" aria-label={t("Сохранить момент")} title={t("Сохранить момент")} hidden={!visibleTools.bookmarks} disabled={!modules.bookmarks || !player.available || saving} onClick={() => { void addBookmark(); }}><Icon name="bookmark" /></button>
        <button ref={moreRef} className="icon-button" aria-label={t("Ещё")} aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)}>•••</button>
        {menuOpen && <FloatingMenu anchor={moreRef} onClose={()=>setMenuOpen(false)}>
          {canBookmarks && <button onClick={() => { setTab('bookmarks'); setMenuOpen(false); }}>{t("Закладки")}</button>}
          {canNotes && <button onClick={() => { setTab('notes'); setMenuOpen(false); }}>{t("Заметки")}</button>}
          {canRange && <button onClick={() => { setTab('range'); setMenuOpen(false); }}>{t("Повтор фрагмента")}</button>}
          {canInfo&&<button onClick={()=>{setTab('info');setMenuOpen(false);}}>{t("Пояснения и источники")}</button>}
          <button onClick={() => { setTab('settings'); setMenuOpen(false); }}>{t("Настройки зрителя")}</button>
          <button onClick={()=>{setTab('feedback');setMenuOpen(false);}}>{t("Сообщить об ошибке")}</button>
          {canCreator && <button onClick={() => { setMenuOpen(false); void chrome.runtime.sendMessage({ type: 'OPEN_EDITOR', videoId: player.videoId }).catch(() => setError(t('Не удалось открыть редактор. Обнови расширение.'))); }}>{t("Редактор автора ↗")}</button>}
        </FloatingMenu>}
        <button className="icon-button" title={t("Свернуть панель")} aria-label={t("Свернуть панель")} onClick={() => { setOpen(false); toggleRef.current?.focus(); }}><Icon name="close" /></button>
        </div>
      </header>

      <div className="content">
        <div className="video-meta" hidden={!visibleTools.metadata}>
        <h2 className="video-title" title={player.title}>{player.title}</h2>
        <span className="compact-clock">{formatTime(player.time)} / {formatTime(player.duration)}</span>
        </div>
        {(workspace.dock||workspace.topics)&&<nav className="profile-tools" aria-label={t("Инструменты режима")}>
          {workspace.dock&&<button aria-pressed={tab==='study'} onClick={()=>setTab('study')}>{t("Обзор")}</button>}
          {modules.navigation&&<button aria-pressed={tab==='chapters'} onClick={()=>setTab('chapters')}>{t("Главы")}</button>}
          {modules.notes&&<button aria-pressed={tab==='notes'} onClick={()=>setTab('notes')}>{t("Заметки")}</button>}
          {modules.bookmarks&&<button aria-pressed={tab==='bookmarks'} onClick={()=>setTab('bookmarks')}>{t("Закладки")}</button>}
          {workspace.dock&&modules.range&&<button aria-pressed={tab==='range'} onClick={()=>setTab('range')}>A–B</button>}
          <button aria-pressed={tab==='seek'} onClick={()=>setTab('seek')}>{t("Точное время")}</button>
        </nav>}
        {workspace.topics&&<div className="podcast-controls"><button disabled={!player.available} onClick={()=>jump(readPlayer().time-15)}>{t("−15 сек")}</button><button disabled={!player.available||!modules.navigation} onClick={()=>topic(-1)} aria-label={t("Предыдущая тема")}>{t("← Тема")}</button><button disabled={!player.available||!modules.navigation} onClick={()=>topic(1)} aria-label={t("Следующая тема")}>{t("Тема →")}</button><button disabled={!player.available} onClick={()=>jump(readPlayer().time+15)}>{t("+15 сек")}</button></div>}
        {tab==='seek'&&<section aria-label={t("Точная перемотка")}><h3>{t("Точное время")}</h3>{seekControls}</section>}
        {tab==='feedback'&&<FeedbackPanel/>}
        {tab==='info'&&canInfo&&<ModuleBoundary key={`info-${player.videoId}`} name={t("Пояснения автора")}><AuthorInfoPanel onSeek={jump}/></ModuleBoundary>}
        {tab==='study'&&modules.navigation&&<ModuleBoundary key={`study-${player.videoId}`} name={t("Учебная навигация")}><details className="study-chapters" open><summary>{t("Главы видео")}</summary><ChapterTree chapters={chapters} time={player.time} duration={player.duration} onSeek={jump} disabled={!player.available} showTimeline={false} expandAll={preferences.expandAll}/></details></ModuleBoundary>}
        {!player.available && <p className="status">{status}</p>}
        {playback.resume&&playback.resume.videoId===player.videoId&&<div className="resume-offer"><button onClick={()=>resumeSavedPosition()}>{t("Продолжить с ")}{formatTime(playback.resume.time)}</button><button aria-label={t("Не восстанавливать позицию")} onClick={dismissResume}>×</button></div>}
        {loop && <button className="loop-status" onClick={() => setLoop(null)} aria-label={t("Остановить повтор")}>↻ {formatTime(loop.start)}–{formatTime(loop.end)}<span>{t("Остановить ×")}</span></button>}
        {tab !== 'chapters' && !workspace.dock && !workspace.topics && <button className="back-to-chapters" onClick={() => setTab('chapters')}>{t("← Главы")}</button>}
        {tab === 'settings' && <section className="viewer-settings" aria-label={t("Настройки зрителя")}>
        <h3>{t("Настройки зрителя")}</h3>
        <SettingsSearch/>
        <button className="text-button" onClick={()=>window.dispatchEvent(new Event('yte:open-onboarding'))}>{t("Пройти первичную настройку")}</button>
        <details><summary>{t("Модули расширения")}</summary><ModuleBoundary name={t("Модули")}><ModulesPanel /></ModuleBoundary></details>
        <label className="toggle-setting"><span>{t("Показывать таймлайн")}</span><input type="checkbox" checked={preferences.showTimeline} onChange={event => updatePreferences({ ...preferences, showTimeline: event.target.checked })} /></label>
        <details><summary>{t("Главы и Focus Zoom")}</summary><NavigationOptions/></details>
        <details><summary>{t('Меню YouTube и Shorts')}</summary><SiteNavigationOptions/></details>
        <details><summary>{t("Оформление и свой UI")}</summary><ModuleBoundary name={t("Оформление")}><AppearancePanel /></ModuleBoundary></details>
        <details><summary>{t("Язык и локализация")}</summary><ModuleBoundary name={t("Язык")}><LanguagePanel/></ModuleBoundary></details>
        <details><summary>{t("Для продвинутых")}</summary>
        <details><summary>{t("Разметка автора из сервиса")}</summary><ModuleBoundary name={t("Разметка автора")}><PublicationStatus/></ModuleBoundary></details>
        <details><summary>{t("Просмотр и горячие клавиши")}</summary><ModuleBoundary name={t("Просмотр и клавиши")}><PlaybackPanel /></ModuleBoundary></details>
        <details><summary>{t("Резервные копии")}</summary><ModuleBoundary name={t("Резервные копии")}><DataPanel /></ModuleBoundary></details>
        </details><button className="text-button" onClick={()=>setTab('seek')}>{t("Открыть точную перемотку")}</button><p className="helper">{t("Настройки сохраняются на этом устройстве.")}</p></section>}

        {tab === 'chapters' && modules.navigation && <ModuleBoundary key={player.videoId || 'none'} name={t("Главы")}><ChapterSection key={player.videoId || 'none'} player={player} onSeek={jump} preferences={preferences} allowCreator={canCreator} /></ModuleBoundary>}
        {tab === 'chapters' && !modules.navigation && <p className="helper">{t("Навигация отключена. Включить её можно в настройках модулей.")}</p>}
        {(tab === 'notes' || workspace.dock) && canNotes && <div hidden={tab!=='notes' && tab!=='study'}><ModuleBoundary key={player.videoId || 'none'} name={t("Заметки")}><NotesPanel key={player.videoId || 'none'} player={player} onSeek={jump} range={selectedRange} onReplay={range => { if(modules.range)setLoop(range);else setNotice(t('Включи модуль «Повтор A–B» в настройках.')); }} /></ModuleBoundary></div>}
        {tab === 'range' && canRange && <ModuleBoundary key={player.videoId || 'none'} name={t("Повтор фрагмента")}><RangePanel key={player.videoId || 'none'} player={player} active={loop} onStart={setLoop} onStop={() => setLoop(null)} draft={rangeDraft?.videoId === player.videoId ? rangeDraft : null} onDraft={draft => setRangeDraft({ videoId: player.videoId, ...draft })} /></ModuleBoundary>}
        {tab === 'bookmarks' && canBookmarks && <ModuleBoundary key={player.videoId || 'none'} name={t("Закладки")}><BookmarksPanel key={player.videoId || 'none'} player={player} range={selectedRange} onSeek={jump} onReplay={range => { if(modules.range)setLoop(range);else setNotice(t('Включи модуль «Повтор A–B» в настройках.')); }} /></ModuleBoundary>}
        {linkFallback&&<label className="helper">{t("Ссылка на текущий момент")}<input aria-label={t("Ссылка на текущий момент")} value={linkFallback} readOnly onFocus={event=>event.target.select()}/></label>}
        {playback.error&&<p className="error" role="alert">{t(playback.error)}</p>}
        <div className="messages" aria-live="polite">{error && <p className="error" role="alert">{t(error)}</p>}{notice && <p className="notice">{t(notice)}</p>}</div>
      </div>
    </section>}
    {!open&&playback.resume&&playback.resume.videoId===player.videoId&&<div className="resume-offer floating-resume"><button onClick={()=>resumeSavedPosition()}>{t("Продолжить с ")}{formatTime(playback.resume.time)}</button><button aria-label={t("Не восстанавливать позицию")} onClick={dismissResume}>×</button></div>}
    {!open && loop && <button className="loop-floating-stop" onClick={() => setLoop(null)} aria-label={t("Остановить повтор")}>↻ {formatTime(loop.start)}–{formatTime(loop.end)}{t(" · Стоп")}</button>}
    <button ref={toggleRef} style={launcherDrag.style} title={t("Перетащи кнопку в удобное место")} onPointerMove={launcherDrag.move} onPointerUp={launcherDrag.up} onPointerCancel={launcherDrag.cancel} className={`launcher ${open ? 'is-open' : ''}`} aria-label={open ? t('Свернуть Enhanced YouTube+') : t('Открыть Enhanced YouTube+')} aria-expanded={open} aria-controls="yte-panel" onPointerEnter={event=>{if(openOnHover&&!open&&event.pointerType==='mouse'){cancelHover();hoverTimer.current=window.setTimeout(()=>setOpen(true),350);}}} onPointerLeave={cancelHover} onPointerDown={event=>{cancelHover();launcherDrag.down(event);}} onClick={() => {if(launcherDrag.consume())return;cancelHover();setOpen(value => !value);}}><Icon name="bookmark" /><span>Enhanced YouTube<span className="accent">+</span></span><span className="launcher-dot" /></button>
  </div>;
}
