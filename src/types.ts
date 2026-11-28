export interface Bookmark {
  id: string;
  videoId: string;
  time: number;
  title: string;
  createdAt: number;
  updatedAt?: number;
  end?: number;
  description?: string;
}

export interface PlayerState {
  videoId: string | null;
  title: string;
  time: number;
  duration: number;
  available: boolean;
  live: boolean;
  ad: boolean;
  rate: number;
  paused: boolean;
}

export interface VideoNote {
  id: string;
  videoId: string;
  time: number;
  body: string;
  createdAt: number;
  updatedAt: number;
  end?: number;
}

export interface SavedPosition { videoId: string; time: number; duration: number; updatedAt: number }

export interface PlaybackRange {
  videoId: string;
  start: number;
  end: number;
}
