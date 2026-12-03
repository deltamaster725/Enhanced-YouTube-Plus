import {t,interfaceLocaleSnapshot,subscribeInterfaceLocale} from '../interface-locale';
import { memo,useCallback,useEffect,useRef,useState ,useSyncExternalStore} from 'react';
import {useNavigationSettings} from '../navigation-settings';
import { activeChapter, findChapterRange, type Chapter } from '../chapters';
import { formatTime } from '../time';
import { FocusTimeline } from './FocusTimeline';


const ChapterRow=memo(function ChapterRow({chapter,end,depth,expanded,disabled,showTimeline,active,progress,inside,elapsed,onSeek,onToggle,onFocus}:{chapter:Chapter;end:number;depth:number;expanded:boolean;disabled:boolean;showTimeline:boolean;active:boolean;progress:number;inside:boolean;elapsed:number;onSeek:(time:number)=>void;onToggle:(id:string,value:boolean)=>void;onFocus:(id:string)=>void}){
 useSyncExternalStore(subscribeInterfaceLocale,interfaceLocaleSnapshot);
 const finite=Number.isFinite(end)&&end>chapter.start;
 return <>        <div className="chapter-row" style={{ paddingInlineStart: depth * 12 }}>
          {chapter.children.length ? <button className="tree-toggle" aria-label={t("{value0} {value1}",{value0:String(expanded ? t('Свернуть') : t('Раскрыть')),value1:String(chapter.title)})} aria-expanded={expanded} onClick={() => onToggle(chapter.id,!expanded)}>{expanded ? '⌄' : '›'}</button> : <span className="tree-spacer" />}
          <button className="chapter-jump" disabled={disabled} aria-current={active ? 'true' : undefined} onClick={() => onSeek(chapter.start)} title={chapter.start>=end?t("{value0} — за пределами текущей длительности видео",{value0:String(chapter.title)}):chapter.title}>
            <span className="timestamp">{formatTime(chapter.start)}</span><span className="chapter-title">{chapter.title}</span>
          </button>
          {showTimeline && Number.isFinite(end) && end > chapter.start && <button className="chapter-focus" aria-label={t("Масштабировать главу {value0}",{value0:String(chapter.title)})} title={t("Focus Zoom — масштабировать главу")} onClick={() => onFocus(chapter.id)}>⤢</button>}
        </div>
        {inside&&<div className="chapter-progress" role="progressbar" aria-label={t("Позиция в главе {value0}",{value0:String(chapter.title)})} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} aria-valuetext={t("{value0}% · {value1} из {value2}",{value0:String(Math.round(progress)),value1:String(formatTime(elapsed)),value2:String(formatTime(end-chapter.start))})}><span style={{width:`${progress}%`}}/></div>}
        <details className="chapter-description"><summary>{chapter.start>=end?t('За пределами текущей длительности видео'):finite?`${formatTime(chapter.start)}–${formatTime(end)} · ${formatTime(end-chapter.start)}`:t('Подробнее о главе')}</summary>{chapter.description&&<p>{chapter.description}</p>}{finite&&<p className="helper">{t("Начало ")}{formatTime(chapter.start)}{t(", конец ")}{formatTime(end)}{t(". Длительность ")}{formatTime(end-chapter.start)}{t(". Позиция воспроизведения: ")}{Math.round(progress)}%.</p>}</details>
</>;
});

export function ChapterTree({ chapters, time, duration, onSeek, disabled = false, showTimeline = true, expandAll = false }: {
  chapters: Chapter[]; time: number; duration: number; onSeek: (time: number) => void; disabled?: boolean; showTimeline?: boolean; expandAll?: boolean;
}) {
  const seekRef=useRef(onSeek);seekRef.current=onSeek;const seek=useCallback((time:number)=>seekRef.current(time),[]);
  const toggle=useCallback((id:string,value:boolean)=>setExpandedOverrides(previous=>({...previous,[id]:value})),[]);
  const focusChapter=useCallback((id:string)=>{setFocusId(id);setQuery('');},[]);
  const [query, setQuery] = useState('');
  const navigation=useNavigationSettings();
  const [expandedOverrides, setExpandedOverrides] = useState<Record<string, boolean>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const selected = focusId ? findChapterRange(chapters, focusId, duration || Infinity) : null;
  const focus = selected && Number.isFinite(selected.end) ? selected : null;
  const visible = focus ? [focus.chapter] : chapters;
  const current = activeChapter(chapters, time, duration || Infinity);
  const activePath=new Set(current?findChapterRange(chapters,current,duration||Infinity)?.path.map(chapter=>chapter.id):[]);
  useEffect(()=>setExpandedOverrides({}),[navigation.chapterMode]);
  const matches = (chapter: Chapter): boolean => `${chapter.title} ${chapter.description??''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()) || chapter.children.some(matches);
  function render(items: Chapter[], until: number, depth = 0) {
    return <ul className="chapter-list">{items.filter(item => !query || matches(item)).map(chapter => {
      const index = items.indexOf(chapter);
      const end = Math.min(chapter.end??items[index + 1]?.start ?? until,until);
      const expanded = Boolean(query) || (expandedOverrides[chapter.id] ?? (navigation.chapterMode==='expanded'||focusId===chapter.id||(navigation.chapterMode==='auto'&&activePath.has(chapter.id))));
      const finite=Number.isFinite(end)&&end>chapter.start;
      const progress=finite?Math.max(0,Math.min(100,(time-chapter.start)/(end-chapter.start)*100)):0;
      return <li className={`chapter-node ${current === chapter.id ? 'current' : ''}`} key={chapter.id}>
        <ChapterRow chapter={chapter} end={end} depth={depth} expanded={expanded} disabled={disabled||chapter.start>=until} showTimeline={showTimeline} active={current===chapter.id} progress={progress} inside={finite&&time>=chapter.start&&time<end} elapsed={Math.max(0,Math.min(end-chapter.start,time-chapter.start))} onSeek={seek} onToggle={toggle} onFocus={focusChapter}/>
        {expanded && chapter.children.length > 0 && render(chapter.children, end, depth + 1)}
      </li>;
    })}</ul>;
  }
  return <div className="chapter-tree">
    {chapters.length > 0 && showTimeline && <FocusTimeline chapters={chapters} focus={focus} time={time} duration={duration} onSeek={onSeek} onFocus={id => { setFocusId(id); setQuery(''); }} disabled={disabled} />}
    <div className="tree-toolbar"><h3>{t("Главы")}</h3><button className="text-button" aria-expanded={searchOpen} onClick={() => { setSearchOpen(value => !value); setQuery(''); }}>{t("Поиск")}</button></div>
    {searchOpen && <>
    <label className="sr-only" htmlFor="yte-chapter-search">{t("Поиск по главам")}</label>
    <input id="yte-chapter-search" placeholder={t("Найти тему в видео…")} value={query} onChange={event => setQuery(event.target.value)} />
    </>}
    {chapters.length ? render(visible, focus?.end ?? (duration || Infinity)) : <p className="helper">{t("Глав пока нет. Открой редактор или загрузи главы из описания.")}</p>}
    {query && !visible.some(matches) && <p className="helper">{t("Ничего не найдено в выбранном диапазоне.")}</p>}
  </div>;
}
