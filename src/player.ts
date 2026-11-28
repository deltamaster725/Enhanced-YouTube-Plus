import type { PlayerState } from './types';

export function getVideoId(): string | null {
  const url = new URL(location.href);
  const id = url.pathname === '/watch' ? url.searchParams.get('v') : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export function getVideo(): HTMLVideoElement | null {
  return document.querySelector<HTMLVideoElement>('#movie_player video.html5-main-video, #movie_player video, video.html5-main-video, video');
}

export function readPlayer(): PlayerState {
  const videoId = getVideoId();
  const video = videoId ? getVideo() : null;
  const ad = Boolean(document.querySelector('#movie_player.ad-showing'));
  const live = Boolean(video && video.duration === Infinity);
  const pageVideoId=document.querySelector('ytd-watch-flexy[video-id]')?.getAttribute('video-id');
  return {
    videoId,
    title: document.querySelector('ytd-watch-metadata h1')?.textContent?.trim() || 'Текущее видео',
    time: video && Number.isFinite(video.currentTime) ? video.currentTime : 0,
    duration: video && Number.isFinite(video.duration) ? video.duration : 0,
    available: Boolean(video && video.readyState >= 1 && video.duration > 0 && !live && !ad && (!pageVideoId || pageVideoId===videoId)),
    live,
    ad,
    rate: video?.playbackRate ?? 1,
    paused: video?.paused ?? true,
  };
}

export function seekTo(time: number): boolean {
  const state = readPlayer();
  const video = getVideo();
  if (!video || !state.available || !Number.isFinite(time)) return false;
  try {
    video.currentTime = Math.min(Math.max(0, time), state.duration);
    return true;
  } catch {
    return false;
  }
}

export function stepPlayer(seconds:number):boolean {
  const state=readPlayer(),video=getVideo();
  if(!state.available||!video||!Number.isFinite(seconds))return false;
  video.pause();
  return seekTo(state.time+seconds);
}
