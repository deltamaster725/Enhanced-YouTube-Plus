import {t,interfaceLocaleSnapshot,subscribeInterfaceLocale} from '../interface-locale';
import {memo,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {activeChapter,findChapterRange,type Chapter} from '../chapters';
import {FocusTimeline} from './FocusTimeline';
export const ChapterMediaPreview=memo(function ChapterMediaPreview({chapters,duration,time,onTime,active=true}:{chapters:Chapter[];duration:number;time:number;onTime:(time:number)=>void;active?:boolean}){
 useSyncExternalStore(subscribeInterfaceLocale,interfaceLocaleSnapshot);
 const video=useRef<HTMLVideoElement>(null),url=useRef('');const [source,setSource]=useState(''),[mediaDuration,setMediaDuration]=useState(0),[error,setError]=useState('');
 const [focusId,setFocusId]=useState<string|null>(null);const limit=duration||mediaDuration;
 const currentId=activeChapter(chapters,time,limit||Infinity),current=currentId?findChapterRange(chapters,currentId,limit||Infinity):null;
 const selected=focusId?findChapterRange(chapters,focusId,limit||Infinity):null,focus=selected&&Number.isFinite(selected.end)?selected:null;
 useEffect(()=>()=>{if(url.current)URL.revokeObjectURL(url.current);},[]);
 useEffect(()=>{if(!active)video.current?.pause();},[active]);
 useEffect(()=>{const node=video.current;if(node&&node.readyState&&Math.abs(node.currentTime-time)>.25&&time<=node.duration)node.currentTime=time;},[time]);
 const seek=(value:number)=>{onTime(value);if(video.current)video.current.currentTime=value;};
 return <div className="creator-chapter-media"><details><summary>{t("Видео для проверки глав")}</summary><label className="file-label">{t("Локальный файл видео")}<input aria-label={t("Видео для проверки глав")} type="file" accept="video/*" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;if(url.current)URL.revokeObjectURL(url.current);url.current=URL.createObjectURL(file);setSource(url.current);setError('');}}/></label><button className="text-button" onClick={()=>{if(url.current)URL.revokeObjectURL(url.current);url.current='';setSource(chrome.runtime.getURL('examples/localization-demo.mp4'));setError('');}}>{t("Демо для проверки глав")}</button><p className="helper">{t("Файл остаётся на этом устройстве и не входит в проект. Демо показывает механику на коротком примере.")}</p></details>
 {source?<video ref={video} src={source} controls onLoadedMetadata={e=>{setMediaDuration(e.currentTarget.duration);if(time<e.currentTarget.duration)e.currentTarget.currentTime=time;}} onTimeUpdate={e=>onTime(e.currentTarget.currentTime)} onError={()=>setError(t('Не удалось открыть видео. Выбери поддерживаемый локальный файл.'))}/>:<div className="creator-preview-placeholder"><strong>{t("Предпросмотр структуры")}</strong><p>{t("Загрузи видео выше, выбери главу слева или используй шкалу ниже.")}</p></div>}
 {error&&<p role="alert" className="error">{t(error)}</p>}
 <p className="helper">{current?t("Сейчас: {value0}",{value0:String(current.chapter.title)}):t('Выбери главу в дереве слева.')}</p>
 <button className="text-button" disabled={!current||!Number.isFinite(current.end)} onClick={()=>setFocusId(currentId)}>{t("Масштаб текущей главы")}</button>
 <FocusTimeline chapters={chapters} focus={focus} time={time} duration={limit} onSeek={seek} onFocus={setFocusId} disabled={!chapters.length}/>
 </div>;
});
