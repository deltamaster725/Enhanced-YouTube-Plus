import {t} from '../interface-locale';
import type { CSSProperties } from 'react';
import { timelineSegments, type Chapter, type ChapterRange } from '../chapters';
import { formatTime } from '../time';

export function FocusTimeline({ chapters, focus, time, duration, onSeek, onFocus, disabled }: {
  chapters: Chapter[]; focus: ChapterRange | null; time: number; duration: number;
  onSeek: (time: number) => void; onFocus: (id: string | null) => void; disabled: boolean;
}) {
  const start = focus?.start ?? 0;
  const end = focus?.end ?? duration;
  const valid = Number.isFinite(end) && end > start;
  const items = focus ? focus.chapter.children.length ? focus.chapter.children : [focus.chapter] : chapters;
  const segments = timelineSegments(items, start, end);
  const progress = valid ? Math.min(100, Math.max(0, (time - start) / (end - start) * 100)) : 0;
  const inside = time >= start && time <= end;

  return <section className={`focus-timeline ${focus ? 'is-focused' : ''}`} aria-label={t("Многоуровневый таймлайн")}>
    <div className="focus-heading"><span className="section-label">{focus ? 'FOCUS ZOOM' : t('ТАЙМЛАЙН ВИДЕО')}</span><span className="focus-scale">{focus ? duration > 0 ? `×${(duration / (end - start)).toFixed(1)}` : t('РАЗДЕЛ') : t('ОБЩИЙ ВИД')}</span></div>
    {focus ? <>
      <button className="focus-back" onClick={() => onFocus(null)}>{t("← Всё видео")}</button>
      <nav className="focus-breadcrumbs" aria-label={t("Путь выбранной главы")}>{focus.path.map((chapter, index) => <span key={chapter.id}>{index > 0 && <span className="crumb-separator">/</span>}<button aria-current={chapter.id === focus.chapter.id ? 'location' : undefined} onClick={() => onFocus(chapter.id)}>{chapter.title}</button></span>)}</nav>
    </> : null}
    {valid ? <>
      <div className="timeline-segments">{segments.map((segment, index) => {
        const width = (segment.end - segment.start) / (end - start) * 100;
        return <button key={segment.id} className={`timeline-segment ${time >= segment.start && time < segment.end ? 'segment-current' : ''} ${segment.chapter ? '' : 'segment-gap'}`} style={{ flexBasis: `${width}%`, '--segment-index': index % 4 } as CSSProperties}
          disabled={disabled} title={`${segment.title} · ${formatTime(segment.start)}–${formatTime(segment.end)}`} aria-label={t("Перейти к главе {value0}, {value1}",{value0:String(segment.title),value1:String(formatTime(segment.start))})} onClick={() => onSeek(segment.start)}>
          {width >= 14 && <span>{segment.title}</span>}
        </button>;
      })}{inside && <span className="timeline-playhead" style={{ left: `${progress}%` }} aria-hidden="true" />}</div>
      <label className="sr-only" htmlFor="yte-focus-seek">{t("Перемотка в выбранном диапазоне")}</label>
      <input id="yte-focus-seek" className="focus-slider" type="range" min={start} max={end} step="any" value={Math.min(end, Math.max(start, time))} aria-valuetext={formatTime(Math.min(end, Math.max(start, time)))} disabled={disabled} onChange={event => onSeek(Number(event.target.value))} />
      <div className="timeline-bounds"><span>{formatTime(start)}</span><span>{focus ? t("{value0} · длительность раздела",{value0:String(formatTime(end - start))}) : t("{value0} раздела",{value0:String(chapters.length)})}</span><span>{formatTime(end)}</span></div>
      {focus && !inside && <p className="timeline-hint">{t("Текущая позиция вне выбранной главы. Нажми на шкалу, чтобы перейти в неё.")}</p>}
    </> : <p className="helper">{t("Шкала появится, когда станет доступна длительность видео.")}</p>}
  </section>;
}
