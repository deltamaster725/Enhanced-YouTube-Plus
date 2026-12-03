import {t} from './interface-locale';
import {useInterfaceLocale} from './ui/InterfaceLanguagePicker';
import {languageDirection} from './interface-language';
import { useModules } from './modules';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { findChapterRange, flatten, timelineSegments, type Chapter } from './chapters';
import { useLocalizedVideoRuntime as useVideoRuntime } from './localization-runtime';
import { getVideoId, seekTo } from './player';
import { formatTime } from './time';
import { defaultAppearance, skinStyles, useAppearance } from './appearance';
import timelineStyles from './ui/player-timeline.css';
import { loadBookmarks, onBookmarkChange } from './storage';
import type { Bookmark } from './types';
import {saveNavigationSettings,useNavigationSettings,type ChapterMode,type ZoomMode} from './navigation-settings';
import {HoverZoom,useLowerZoomLayer} from './ui/HoverZoom';
import {useNativeFramePreview} from './ui/useNativeFramePreview';
import {isNativePreviewEvent} from './native-frame-preview';

function BookmarkMarks({videoId,start,end}:{videoId:string;start:number;end:number}) {
  const [items,setItems]=useState<Bookmark[]>([]);
  useEffect(()=>{
    let disposed=false;let revision=0;
    const load=()=>{const request=++revision;void loadBookmarks(videoId).then(values=>{if(!disposed&&request===revision)setItems(values);}).catch(()=>{if(!disposed&&request===revision)setItems([]);});};
    load();const stop=onBookmarkChange(load);
    return()=>{disposed=true;revision++;stop();};
  },[videoId]);
  const span=Math.max(.001,end-start);
  return <div className="pt-bookmarks" aria-label={t("Закладки на полосе")}>{items.filter(item=>item.time<=end&&(item.end??item.time)>=start).map(item=>{
    const left=Math.max(start,item.time),right=Math.min(end,item.end??item.time);
    const label=`${item.title} · ${formatTime(item.time)}${item.end?`–${formatTime(item.end)}`:''}${item.description?` · ${item.description}`:''}`;
    return <button key={item.id} className={`pt-bookmark ${item.end?'pt-bookmark-range':''}`} style={{left:`${(left-start)/span*100}%`,...(item.end?{width:`${Math.max(0,(right-left)/span*100)}%`}:{})}} title={label} aria-label={t("Закладка: {value0}",{value0:label})} onPointerDown={event=>event.stopPropagation()} onDoubleClick={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();seekTo(left);}}><span aria-hidden="true">◆</span></button>;
  })}</div>;
}

type View = { start: number; end: number; id: string | null };
function split(chapters: Chapter[], start: number, end: number, depth: number): ReturnType<typeof timelineSegments> {
  return timelineSegments(chapters, start, end).flatMap(segment => depth > 0 && segment.chapter?.children.length ? split(segment.chapter.children, segment.start, segment.end, depth - 1).map(item => item.chapter ? item : { ...item, title: segment.title, chapter: segment.chapter, id: `${segment.id}-${item.id}` }) : [segment]);
}

function Timeline() {
  const locale=useInterfaceLocale();
  const navigation=useNavigationSettings();const [settingsError,setSettingsError]=useState('');
  const { player, chapters } = useVideoRuntime();
  const nativePreview=useNativeFramePreview(player.duration);
  const savedAppearance = useAppearance();
  const {settings: modules}=useModules();
  const appearance=modules.appearance?savedAppearance:defaultAppearance;
  const [view, setView] = useState<View | null>(null);
  const [menu, setMenu] = useState(false);
  const [depth, setDepth] = useState(0);
  const [width, setWidth] = useState(700);
  const [hoverId,setHoverId]=useState<string|null>(null);
  const [nativeSeeking,setNativeSeeking]=useState(false);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const leaveTimer=useRef<number|undefined>(undefined);const keepHover=()=>{clearTimeout(leaveTimer.current);};const leaveHover=()=>{clearTimeout(leaveTimer.current);leaveTimer.current=window.setTimeout(()=>setHoverId(null),450);};
  useEffect(()=>()=>clearTimeout(leaveTimer.current),[]);
  const structure=useMemo(()=>JSON.stringify(flatten(chapters).map(({chapter,depth})=>[chapter.id,depth,chapter.start,chapter.end])),[chapters]);
  useEffect(() => { setView(null); setDepth(0); setMenu(false);setHoverId(null); }, [player.videoId, structure]);
  useEffect(()=>{setView(null);setHoverId(null);},[navigation.zoomMode]);
  useEffect(() => {
    if (!track.current) return;
    const observer = new ResizeObserver(entries => setWidth(entries[0].contentRect.width)); observer.observe(track.current);
    return () => observer.disconnect();
  }, []);
  const focus = view?.id ? findChapterRange(chapters, view.id, player.duration) : null;
  useEffect(()=>{if(view?.id&&!focus)setView(null);},[view?.id,focus?.chapter.id]);
  const manual=view&&!view.id?view:null;
  const manualSpan=manual?Math.min(player.duration,Math.max(.001,manual.end-manual.start)):0;
  const start = focus?.start??(manual?Math.max(0,Math.min(manual.start,player.duration-manualSpan)):0);
  const end = focus?.end??(manual?start+manualSpan:player.duration);
  const span = Math.max(.001, end - start);
  const nodes = focus ? focus.chapter.children.length ? focus.chapter.children : [focus.chapter] : chapters;
  const segments = split(nodes, start, end, depth);
  const progress = Math.min(100, Math.max(0, (player.time - start) / span * 100));
  const hover=hoverId?findChapterRange(chapters,hoverId,player.duration):null;
  const lowerLayer=useLowerZoomLayer(navigation.zoomMode==='lower'&&Boolean(hover)&&!menu);
  const subchapters=useMemo(()=>flatten(nodes).filter(node=>node.depth===1&&node.chapter.start>=start&&node.chapter.start<end).map(node=>({...node,range:findChapterRange(chapters,node.chapter.id,player.duration)})),[chapters,focus?.chapter.id,start,end,structure]);
  const shownSubchapters=navigation.chapterMode==='collapsed'?[]:subchapters.filter(node=>navigation.chapterMode==='expanded'||(hover&&node.chapter.start>=hover.start&&node.chapter.start<hover.end)||focus);
  function changeNavigation(patch:Partial<typeof navigation>){setSettingsError('');void saveNavigationSettings({...navigation,...patch}).catch(()=>setSettingsError(t('Не удалось сохранить вид навигации.')));}
  useEffect(()=>{
    const host=track.current?.getRootNode();const container=host instanceof ShadowRoot?host.host.parentElement:null;
    const native=container?.querySelector<HTMLElement>('.ytp-progress-bar');setNativeSeeking(Boolean(native)&&!view);
    if(!container||!native||view)return;
    const hover=(event:MouseEvent)=>{if(isNativePreviewEvent(event)||event.composedPath().some(node=>node instanceof HTMLElement&&node.tagName==='YTE-PLAYER-TIMELINE'))return;keepHover();const rect=native.getBoundingClientRect();if(!rect.width)return;const at=(event.clientX-rect.left)/rect.width*player.duration;nativePreview.show(Math.max(0,Math.min(player.duration,at)),event);const item=segments.find(segment=>at>=segment.start&&at<segment.end);setHoverId(item?.chapter?.id??null);};
    const leave=()=>{nativePreview.hide();leaveHover();};container.addEventListener('mousemove',hover);container.addEventListener('mouseleave',leave);return()=>{nativePreview.hide();container.removeEventListener('mousemove',hover);container.removeEventListener('mouseleave',leave);};
  },[view,structure,player.duration,depth]);
  function zoom(id: string | null) {
    if (!id) { setView(null); setDepth(0); return; }
    const range = findChapterRange(chapters, id, player.duration);
    if (range) { setView({ start: range.start, end: range.end, id }); setDepth(0); }
  }
  function manualZoom(factor: number) {
    if (factor <= 1) { setView(null); return; }
    const size = player.duration / factor;
    const center = player.time >= start && player.time <= end ? player.time : (start + end) / 2;
    const left = Math.max(0, Math.min(player.duration - size, center - size / 2));
    setView({ start: left, end: left + size, id: null });
  }
  function point(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    seekTo(start + Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * span);
  }
  function branch(items: Chapter[], level = 0) {
    return items.map(chapter => <div className="pt-branch" key={chapter.id} style={{ paddingInlineStart: level * 10 }}>
      <button className="pt-chapter" disabled={chapter.start>=player.duration} title={chapter.start>=player.duration?t('За пределами текущей длительности видео'):chapter.description} onClick={() => { seekTo(chapter.start); setMenu(false); }}><span>{formatTime(chapter.start)}</span>{chapter.title}</button>
      <button className="pt-zoom" disabled={chapter.start>=player.duration} aria-label={t("На полоске: масштабировать {value0}",{value0:chapter.title})} title={t("Раскрыть на полосе")} onClick={() => zoom(chapter.id)}>⤢</button>
      {chapter.children.length > 0 && <details><summary>{t("Подглавы · ")}{chapter.children.length}</summary>{branch(chapter.children, level + 1)}</details>}
    </div>);
  }
  return <div className={`player-timeline ${menu ? 'pt-open' : ''} ${hover?'pt-hovered':''} ${nativeSeeking?'pt-native-seeking':''}`} data-ui="player-timeline" lang={locale.language} dir={languageDirection(locale.language)}
    onMouseLeave={leaveHover} onMouseEnter={keepHover}
    onPointerDown={event=>event.stopPropagation()} onPointerUp={event=>event.stopPropagation()}
    onMouseDown={event => event.stopPropagation()} onMouseUp={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()} onMouseMove={event => event.stopPropagation()}
    onKeyDown={event => { event.stopPropagation(); if (event.key === 'Escape') setMenu(false); }} onKeyUp={event => event.stopPropagation()}>
    <style>{timelineStyles + skinStyles(appearance)}</style>
    {hover&&!menu&&navigation.zoomMode!=='focus'&&<HoverZoom range={hover} time={player.time} duration={player.duration} lower={navigation.zoomMode==='lower'} target={lowerLayer.target} position={lowerLayer.position} styles={timelineStyles+skinStyles(appearance)} onChapter={setHoverId} onPin={id=>{zoom(id);setHoverId(null);}} onKeep={keepHover} onLeave={leaveHover}/>}
    <div className="pt-tools">{view && <button onClick={() => zoom(null)}>{t("← Всё видео")}</button>}<button aria-label={t("Главы и масштаб на полоске")} aria-expanded={menu} onClick={() => setMenu(value => !value)}>{view ? `${focus?.chapter.title || t('Масштаб')} · ×${(player.duration / span).toFixed(1)}` : chapters.length ? t('Главы ⌄') : t('Масштаб ⌄')}</button></div>
    {menu && <section className="pt-menu" aria-label={t("Главы на полосе плеера")}>
      <div className="pt-menu-header"><strong>{chapters.length ? t('Главы видео') : t('Навигация по видео')}</strong><button aria-label={t("Закрыть главы на полоске")} onClick={() => setMenu(false)}>×</button></div>
      <label className="pt-depth">Focus Zoom<select aria-label={t("Вариант Focus Zoom")} value={navigation.zoomMode} onChange={event=>changeNavigation({zoomMode:event.target.value as ZoomMode})}><option value="upper">{t("Шкала сверху")}</option><option value="focus">{t("Увеличить основную шкалу")}</option><option value="lower">{t("Нижняя лупа")}</option></select></label>
      <label className="pt-depth">{t("Подглавы")}<select aria-label={t("Отображение подглав")} value={navigation.chapterMode} onChange={event=>changeNavigation({chapterMode:event.target.value as ChapterMode})}><option value="collapsed">{t("Свёрнуто")}</option><option value="expanded">{t("Раскрыто")}</option><option value="auto">{t("Автоматически")}</option></select></label>
      {settingsError&&<p role="alert">{settingsError}</p>}
      {view && <button className="pt-reset" onClick={() => zoom(null)}>{t("← Всё видео")}</button>}
      {focus && <nav aria-label={t("Путь глав на полоске")}>{focus.path.map(chapter => <button key={chapter.id} onClick={() => zoom(chapter.id)}>{chapter.title} ›</button>)}</nav>}
      <label className="pt-zoom-control">{t("Масштаб ×")}{(player.duration / span).toFixed(1)}<input aria-label={t("Масштаб полоски")} type="range" min="1" max="32" step="0.5" value={Math.min(32, player.duration / span)} onChange={event => manualZoom(Number(event.target.value))} /></label>
      <label className="pt-depth">{t("Детализация")}<select aria-label={t("Уровень глав на полоске")} value={depth} onChange={event => setDepth(Number(event.target.value))}><option value="0">{t("Основные разделы")}</option><option value="1">{t("Подглавы")}</option><option value="2">{t("Подробно")}</option><option value="3">{t("Все уровни")}</option></select></label>
      <div className="pt-tree">{chapters.length ? branch(chapters) : <p>{t("У видео нет глав. Можно увеличивать шкалу вокруг текущего момента и переходить по личным закладкам.")}</p>}</div>
      <p>{formatTime(start)} — {formatTime(end)}{t(" · двойной щелчок на сегменте увеличивает главу")}</p>
    </section>}
    <div ref={track} className="pt-track" dir="ltr" role="slider" tabIndex={0} aria-label={t("Иерархическая полоса прогресса")} aria-valuemin={start} aria-valuemax={end} aria-valuenow={Math.max(start, Math.min(end, player.time))} aria-valuetext={formatTime(player.time)}
      onPointerDown={event => { if (event.button !== 0) return; event.stopPropagation(); event.preventDefault(); event.currentTarget.focus({ preventScroll: true }); drag.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); point(event); }}
      onPointerLeave={()=>nativePreview.hide()} onPointerMove={event => { event.stopPropagation();if(view){const bounds=event.currentTarget.getBoundingClientRect();nativePreview.show(start+Math.max(0,Math.min(1,(event.clientX-bounds.left)/bounds.width))*span,event);} if (drag.current === event.pointerId) point(event);else if(event.pointerType==='mouse'){const rect=event.currentTarget.getBoundingClientRect();const at=start+(event.clientX-rect.left)/rect.width*span;const segment=segments.find(segment=>at>=segment.start&&at<segment.end);setHoverId(segment?.chapter?.id??null);} }}
      onPointerUp={event => { event.stopPropagation(); if (drag.current === event.pointerId) { point(event); drag.current = null; event.currentTarget.releasePointerCapture(event.pointerId); } }} onPointerCancel={() => { drag.current = null; }}
      onDoubleClick={event => { const rect = event.currentTarget.getBoundingClientRect(); const time = start + (event.clientX - rect.left) / rect.width * span; const selected = segments.find(segment => time >= segment.start && time < segment.end); if (selected?.chapter) zoom(selected.chapter.id); }}
      onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); event.stopPropagation(); seekTo(event.key === 'Home' ? start : event.key === 'End' ? end : player.time + (event.key === 'ArrowRight' ? 1 : -1) * Math.max(1, span / 100)); } }}>
      <div className="pt-segments">{segments.map(segment => {
        const proportion = (segment.end - segment.start) / span;
        return <div key={segment.id} className={`pt-segment ${player.time >= segment.start && player.time < segment.end ? 'pt-active' : ''}`} style={{ left:`${(segment.start-start)/span*100}%`,width: `${proportion * 100}%` }} title={`${segment.title} · ${formatTime(segment.start)}–${formatTime(segment.end)}`}>
          {proportion * width >= 65 && <span>{segment.title}</span>}
        </div>;
      })}</div>
      <div className="pt-fill" style={{ width: `${progress}%` }} /><div className="pt-playhead" style={{ left: `${progress}%` }} />
      <div className="pt-subchapter-marks">{shownSubchapters.map(({chapter,range})=><i key={chapter.id} title={`${chapter.title} · ${formatTime(chapter.start)}–${formatTime(range?.end??end)}`} style={{left:`${(chapter.start-start)/span*100}%`}}/>)}</div>
    </div>
    {shownSubchapters.length>0&&<div className="pt-child-lane" dir="ltr" aria-label={t("Подглавы на полосе")}>{shownSubchapters.map(({chapter,range})=><button key={chapter.id} title={`${chapter.title} · ${formatTime(chapter.start)}–${formatTime(range?.end??end)}`} style={{left:`${(chapter.start-start)/span*100}%`,width:`${((range?.end??end)-chapter.start)/span*100}%`}} onPointerEnter={()=>{keepHover();setHoverId(chapter.id);}} onClick={()=>seekTo(chapter.start)}>{chapter.title}</button>)}</div>}
    {modules.bookmarks&&player.videoId&&<BookmarkMarks key={player.videoId} videoId={player.videoId} start={start} end={end}/>}
  </div>;
}

export function PlayerTimeline() {
  const { player, chapters } = useVideoRuntime();
  const savedAppearance = useAppearance();
  const {settings: modules}=useModules();
  const appearance=modules.appearance?savedAppearance:defaultAppearance;
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    void chrome.storage.local.get('yte:viewer-preferences').then(data => { const value = data['yte:viewer-preferences'] as { showTimeline?: boolean } | undefined; if (typeof value?.showTimeline === 'boolean') setEnabled(value.showTimeline); }).catch(() => {});
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => { const value = changes['yte:viewer-preferences']?.newValue as { showTimeline?: boolean } | undefined; if (area === 'local' && typeof value?.showTimeline === 'boolean') setEnabled(value.showTimeline); };
    chrome.storage.onChanged.addListener(listener); return () => chrome.storage.onChanged.removeListener(listener);
  }, []);
  useEffect(() => {
    if (!enabled || !player.available || !player.videoId) return;
    let host: HTMLElement | null = null; let playerNode: HTMLElement | null = null;
    const markerStyle = document.createElement('style');
    markerStyle.textContent = '#movie_player[data-yte-native-timeline] .ytp-progress-list,#movie_player[data-yte-native-timeline] .ytp-scrubber-container{opacity:0!important} #movie_player:has(yte-player-timeline:focus-within) .ytp-chrome-bottom,#movie_player:has(yte-player-timeline:hover) .ytp-chrome-bottom{opacity:1!important}';
    document.head.append(markerStyle);
    function locate() {
      if (getVideoId() !== player.videoId) return;
      const container = document.querySelector<HTMLElement>('#movie_player .ytp-progress-bar-container');
      if (host?.parentElement === container) return;
      playerNode?.removeAttribute('data-yte-native-timeline'); host?.remove(); host = null; setTarget(null);
      if (!container) return;
      playerNode = container.closest<HTMLElement>('#movie_player');
      host = document.createElement('yte-player-timeline');
      host.style.cssText = 'position:absolute;inset:0;display:block;z-index:45;pointer-events:none;';
      const shadow = host.attachShadow({ mode: 'open' }); const root = document.createElement('div'); shadow.append(root);
      container.append(host); playerNode?.setAttribute('data-yte-native-timeline', 'true'); setTarget(root);
    }
    locate(); const timer = setInterval(locate, 1000);
    return () => { clearInterval(timer); host?.remove(); playerNode?.removeAttribute('data-yte-native-timeline'); markerStyle.remove(); setTarget(null); };
  }, [enabled, player.available, player.videoId]);
  return target && player.available ? createPortal(<Timeline />, target) : null;
}
