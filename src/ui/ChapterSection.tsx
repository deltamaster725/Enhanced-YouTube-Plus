import {t} from '../interface-locale';
import { useModules } from '../modules';
import { useState } from 'react';
import { loadChapters, storeChapters } from '../chapters';
import type { PlayerState } from '../types';
import { ChapterEditor } from './ChapterEditor';
import { ChapterTree } from './ChapterTree';
import { refreshChapters } from '../video-runtime';
import { useLocalizedVideoRuntime as useVideoRuntime } from '../localization-runtime';

export function ChapterSection({ player, onSeek, preferences, allowCreator=true }: { player: PlayerState; onSeek: (time: number) => void; preferences: { showTimeline: boolean; expandAll: boolean }; allowCreator?: boolean }) {
  const {settings: modules}=useModules();
  const creator=modules.creator && allowCreator;
  const { chapters, source,sourceKind,sourceLink, error: chapterError, loading } = useVideoRuntime();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  if (!player.videoId) return <p className="helper">{t("Открой обычное видео YouTube, чтобы увидеть дерево глав.")}</p>;
  return <section className="chapters-section" aria-label={t("Дерево таймкодов")}>
    {(error || chapterError) && <p className="error" role="alert">{error || chapterError}</p>}
    {loading ? <p className="helper">{t("Загружаем…")}</p> : <>
      {sourceKind==='comment'&&<p className="helper" data-chapter-source="comment">{source}{t(". Это список из комментария, а не подтверждённая публикация разметки.")}{sourceLink&&<> <a href={sourceLink} target="_blank" rel="noopener noreferrer">{t("Открыть комментарий ↗")}</a></>}</p>}
      {(!editing || !creator) && <ChapterTree chapters={chapters} time={player.time} duration={player.duration} onSeek={onSeek} disabled={!player.available} showTimeline={false} expandAll={preferences.expandAll} />}
      <details className="chapter-actions"><summary>{t("Действия с главами")}</summary><p className="helper">{source}</p><button className="text-button" onClick={() => { void refreshChapters(); }} disabled={editing && creator}>{t("Обновить")}</button>
      {creator && <div className="button-row"><button className="secondary-button" onClick={() => setEditing(value => !value)}>{editing ? t('Закрыть редактор') : t('Настроить дерево')}</button><button className="secondary-button" onClick={() => {
        void (async () => {
          const videoId = player.videoId!;
          if (chapters.length && !(await loadChapters(videoId))) await storeChapters({ schemaVersion: 1, videoId, chapters }, player.duration);
          await chrome.runtime.sendMessage({ type: 'OPEN_EDITOR', videoId });
        })().catch(() => setError(t('Не удалось открыть редактор. Обнови расширение и перезагрузи YouTube.')));
      }}>{t("Большой редактор ↗")}</button></div>}</details>
      {editing && creator && <ChapterEditor videoId={player.videoId} initial={chapters} duration={player.duration} time={player.time} connected={player.available} onSaved={() => { void refreshChapters(); }} />}
      {!editing && !chapters.length && <p className="helper">{t("Раскрой описание или прокрути к комментариям с таймкодами — дерево обновится автоматически. Чтение комментариев можно выключить в настройках навигации.")}</p>}
    </>}
  </section>;
}
