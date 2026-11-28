import { getVideo, getVideoId, readPlayer } from './player';
import type { PlaybackRange } from './types';

export function validateRange(range: PlaybackRange, duration: number): string | null {
  if (!/^[\w-]{11}$/.test(range.videoId) || !Number.isFinite(range.start) || !Number.isFinite(range.end)) return 'Укажи начало A и конец B.';
  if (range.start < 0 || range.end - range.start < 1) return 'Конец B должен быть хотя бы на секунду позже начала A.';
  if (!Number.isFinite(duration) || duration <= 0 || range.end > duration) return 'Фрагмент должен находиться внутри видео.';
  return null;
}

// Создаётся только при включённом повторе. Отключение снимает все обработчики и таймер.
export function attachRangeLoop(range: PlaybackRange, onStop: (reason: string) => void): () => void {
  const video = getVideo();
  const initial = readPlayer();
  if (!video || !initial.available || initial.videoId !== range.videoId || validateRange(range, initial.duration)) {
    onStop('Повтор не включён: плеер или границы фрагмента недоступны.'); return () => {};
  }
  let disposed = false;
  let internalSeek = false;
  let timer: number | undefined;
  function cleanup() {
    if (disposed) return;
    disposed = true;
    clearInterval(timer);
    video!.removeEventListener('timeupdate', tick);
    video!.removeEventListener('ended', ended);
    video!.removeEventListener('seeking', seeking);
    video!.removeEventListener('seeked', seeked);
    video!.removeEventListener('emptied', emptied);
    document.removeEventListener('yt-navigate-start', navigateStart);
    document.removeEventListener('yt-navigate-finish', health);
    window.removeEventListener('popstate', health);
  }
  function stop(reason: string) { if (!disposed) { cleanup(); onStop(reason); } }
  function health(): boolean {
    if (disposed) return false;
    if (getVideoId() !== range.videoId || getVideo() !== video) { stop('Повтор остановлен при смене видео.'); return false; }
    const state = readPlayer();
    if (state.ad) { stop('Повтор остановлен на время рекламы.'); return false; }
    if (!state.available || validateRange(range, state.duration)) { stop('Повтор остановлен: видео или его длительность изменились.'); return false; }
    return true;
  }
  function play() { void video!.play().catch(() => stop('Не удалось запустить видео. Нажми воспроизведение и включи повтор снова.')); }
  function rewind(resume = false) {
    if (!health()) return;
    internalSeek = true;
    try { video!.currentTime = range.start; if (resume) play(); }
    catch { stop('Не удалось перейти к началу фрагмента.'); }
  }
  function tick() { if (health() && !video!.seeking && video!.currentTime >= range.end) rewind(); }
  function ended() { rewind(true); }
  function seeking() {
    if (!internalSeek && health() && (video!.currentTime < range.start || video!.currentTime >= range.end)) stop('Повтор остановлен: выбран момент вне фрагмента.');
  }
  function seeked() { internalSeek = false; }
  function emptied() { stop('Повтор остановлен при перезагрузке плеера.'); }
  function navigateStart() { stop('Повтор остановлен при переходе на другую страницу.'); }
  video.addEventListener('timeupdate', tick);
  video.addEventListener('ended', ended);
  video.addEventListener('seeking', seeking);
  video.addEventListener('seeked', seeked);
  video.addEventListener('emptied', emptied);
  document.addEventListener('yt-navigate-start', navigateStart);
  document.addEventListener('yt-navigate-finish', health);
  window.addEventListener('popstate', health);
  timer = window.setInterval(health, 1000);
  rewind(true);
  return cleanup;
}
