import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { fetchAndDecodeAmrToWavUrl, isLikelyAmrUrl } from '../lib/amrAudio';
import {
  cacheAudioOffline,
  clearAudioPlaybackPosition,
  detectUnplayableShareLink,
  getAudioPlaybackPosition,
  getMediaUrlCandidates,
  getOfflineAudioObjectUrl,
  getSavedOfflineAudioIds,
  isAudioSavedOffline,
  isAutoOfflineEnabled,
  removeOfflineAudio,
  saveAudioPlaybackPosition,
  setAutoOfflineEnabled,
} from '../lib/offlineAudio';
import { recordAudioLessonPlayed } from '../lib/ibadahTracker';
import { supabase } from '../lib/supabase';
import type { AudioItem } from '../types/database';
import { useAuth } from './AuthContext';

export type PlaybackSpeed = 1 | 1.25 | 1.5 | 2;
export type RepeatMode = 'off' | 'all' | 'one';

interface PlayerContextValue {
  currentAudio: AudioItem | null;
  queue: AudioItem[];
  isPlaying: boolean;
  isBuffering: boolean;
  playbackError: string | null;
  currentTime: number;
  duration: number;
  speed: PlaybackSpeed;
  shuffle: boolean;
  repeatMode: RepeatMode;
  isFullPlayerOpen: boolean;
  setIsFullPlayerOpen: (open: boolean) => void;
  playAudio: (audio: AudioItem, nextQueue?: AudioItem[]) => void;
  togglePlay: () => void;
  retryPlayback: () => void;
  seekTo: (seconds: number) => void;
  skipBy: (deltaSeconds: number) => void;
  playNext: () => void;
  playPrevious: () => void;
  setSpeed: (speed: PlaybackSpeed) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  closePlayer: () => void;
  sleepRemainingSec: number;
  setSleepTimerMinutes: (minutes: number) => void;
  autoSaveOffline: boolean;
  setAutoSaveOffline: (enabled: boolean) => void;
  offlineSavedIds: Set<string>;
  savingOfflineId: string | null;
  saveAudioForOffline: (audio: AudioItem) => Promise<boolean>;
  removeAudioFromOffline: (audioId: string) => Promise<void>;
  refreshOfflineState: () => void;
  resumedFromSec: number | null;
  restartFromBeginning: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const playRequestIdRef = useRef(0);
  const isResolvingSourceRef = useRef(false);
  const amrAbortRef = useRef<AbortController | null>(null);
  const currentAudioRef = useRef<AudioItem | null>(null);
  const speedRef = useRef<PlaybackSpeed>(1);

  const [currentAudio, setCurrentAudio] = useState<AudioItem | null>(null);
  const [queue, setQueue] = useState<AudioItem[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeedState] = useState<PlaybackSpeed>(1);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState(false);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);

  const [autoSaveOffline, setAutoSaveOfflineState] = useState<boolean>(() => isAutoOfflineEnabled());
  const [offlineSavedIds, setOfflineSavedIds] = useState<Set<string>>(() => getSavedOfflineAudioIds());
  const [savingOfflineId, setSavingOfflineId] = useState<string | null>(null);
  const [resumedFromSec, setResumedFromSec] = useState<number | null>(null);

  currentAudioRef.current = currentAudio;
  speedRef.current = speed;

  const playNextRef = useRef<() => void>(() => {});
  const lastSavedResumeRef = useRef<number>(0);

  const revokeActiveBlobUrl = useCallback(() => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  }, []);

  const refreshOfflineState = useCallback(() => {
    setOfflineSavedIds(getSavedOfflineAudioIds());
    setAutoSaveOfflineState(isAutoOfflineEnabled());
  }, []);

  const setAutoSaveOffline = useCallback((enabled: boolean) => {
    setAutoOfflineEnabled(enabled);
    setAutoSaveOfflineState(enabled);
  }, []);

  const saveAudioForOffline = useCallback(async (audio: AudioItem): Promise<boolean> => {
    setSavingOfflineId(audio.id);
    const res = await cacheAudioOffline(audio);
    setSavingOfflineId((prev) => (prev === audio.id ? null : prev));
    if (res.ok) {
      setOfflineSavedIds(getSavedOfflineAudioIds());
      return true;
    }
    return false;
  }, []);

  const removeAudioFromOffline = useCallback(async (audioId: string) => {
    await removeOfflineAudio(audioId);
    setOfflineSavedIds(getSavedOfflineAudioIds());
  }, []);

  const recordRecentlyPlayed = useCallback(
    async (audio: AudioItem, progressSeconds: number) => {
      if (!user || !navigator.onLine) return;
      try {
        const { data: existing } = await supabase
          .from('recently_played')
          .select('id')
          .eq('user_id', user.id)
          .eq('audio_id', audio.id)
          .maybeSingle();

        const payload = {
          progress_seconds: Math.floor(progressSeconds),
          duration_seconds: Math.floor(audio.duration_seconds || 0),
          last_played_at: new Date().toISOString(),
        };

        if (existing?.id) {
          await supabase.from('recently_played').update(payload).eq('id', existing.id);
        } else {
          await supabase.from('recently_played').insert({
            user_id: user.id,
            media_type: 'audio',
            audio_id: audio.id,
            ...payload,
          });
        }
      } catch {
        // Never block audio playback when history sync fails
      }
    },
    [user]
  );

  const loadAndStartAudio = useCallback(
    async (audio: AudioItem, reqId: number) => {
      const el = audioRef.current;
      if (!el) return;

      if (amrAbortRef.current) {
        amrAbortRef.current.abort();
        amrAbortRef.current = null;
      }

      const unplayableMsg = detectUnplayableShareLink(audio.audio_url);
      if (unplayableMsg) {
        isResolvingSourceRef.current = false;
        setPlaybackError(unplayableMsg);
        setIsBuffering(false);
        setIsPlaying(false);
        return;
      }

      const candidates = getMediaUrlCandidates(audio.audio_url);
      if (candidates.length === 0) {
        isResolvingSourceRef.current = false;
        setPlaybackError('Audio file link is missing or invalid.');
        setIsBuffering(false);
        setIsPlaying(false);
        return;
      }

      isResolvingSourceRef.current = true;
      setIsBuffering(true);
      setPlaybackError(null);
      setResumedFromSec(null);

      const savedResume = getAudioPlaybackPosition(audio.id);
      const applySavedResume = () => {
        if (savedResume < 4) return;
        const maxDur =
          Number.isFinite(el.duration) && el.duration > 0 ? el.duration : audio.duration_seconds || 0;
        if (maxDur > 0 && savedResume >= maxDur - 5) return;
        try {
          el.currentTime = savedResume;
          setCurrentTime(savedResume);
          setResumedFromSec(savedResume);
        } catch {
          // Ignore seek errors before metadata is ready
        }
      };

      const tryPlaySource = async (
        srcUrl: string,
        skipLoadCall = false
      ): Promise<'ok' | 'aborted' | 'not_allowed' | 'failed'> => {
        try {
          if (!skipLoadCall) {
            el.pause();
          }
          el.src = srcUrl;
          el.playbackRate = speedRef.current;
          if (!skipLoadCall) {
            el.load();
          }

          const playPromise = el.play();
          if (playPromise) {
            await playPromise;
          }
          if (playRequestIdRef.current !== reqId) return 'aborted';
          applySavedResume();
          return 'ok';
        } catch (err) {
          if (playRequestIdRef.current !== reqId) return 'aborted';
          const name = err instanceof Error ? err.name : '';
          if (name === 'AbortError') return 'aborted';
          if (name === 'NotAllowedError') return 'not_allowed';
          return 'failed';
        }
      };

      const finishSuccess = (wasCached: boolean) => {
        isResolvingSourceRef.current = false;
        setIsBuffering(false);
        setIsPlaying(true);
        setPlaybackError(null);
        recordAudioLessonPlayed(audio.id);
        if (autoSaveOffline && !wasCached && navigator.onLine) {
          void saveAudioForOffline(audio);
        }
      };

      const likelyAmr = isLikelyAmrUrl(audio.audio_url) || candidates.some((c) => isLikelyAmrUrl(c));
      const hasOfflineEntry = isAudioSavedOffline(audio.id);

      // 1. Check local offline cache ONLY when entry exists (or browser is offline) so remote streams keep synchronous user-tap gesture!
      let cachedBlobUrl: string | null = null;
      if (hasOfflineEntry || !navigator.onLine) {
        cachedBlobUrl = await getOfflineAudioObjectUrl(audio.audio_url);
        if (playRequestIdRef.current !== reqId) {
          if (cachedBlobUrl) URL.revokeObjectURL(cachedBlobUrl);
          return;
        }
        revokeActiveBlobUrl();
        if (cachedBlobUrl) {
          activeObjectUrlRef.current = cachedBlobUrl;
          const res = await tryPlaySource(cachedBlobUrl);
          if (res === 'ok') {
            finishSuccess(true);
            return;
          }
          if (res === 'aborted') return;
          if (res === 'not_allowed') {
            isResolvingSourceRef.current = false;
            setIsBuffering(false);
            setIsPlaying(false);
            setPlaybackError('Audio ready. Tap Play to listen.');
            return;
          }
          revokeActiveBlobUrl();
        }
      } else {
        revokeActiveBlobUrl();
      }

      if (!navigator.onLine) {
        isResolvingSourceRef.current = false;
        setIsBuffering(false);
        setIsPlaying(false);
        setPlaybackError('You are offline and this audio is not saved on your device yet.');
        return;
      }

      // 2. If NOT explicitly .amr, attempt standard native HTML5 streaming across all URL candidates immediately
      if (!likelyAmr) {
        for (let i = 0; i < candidates.length; i += 1) {
          const candidate = candidates[i];
          const res = await tryPlaySource(candidate, i === 0);
          if (res === 'aborted') return;
          if (res === 'not_allowed') {
            isResolvingSourceRef.current = false;
            setIsBuffering(false);
            setIsPlaying(false);
            setPlaybackError('Tap Play to start audio playback.');
            return;
          }
          if (res === 'ok') {
            finishSuccess(false);
            return;
          }
        }
      }

      // 3. AMR / Voice-Recording Fallback: download via CORS & decode #!AMR / #!AMR-WB into standard PCM WAV Blob
      const controller = new AbortController();
      amrAbortRef.current = controller;
      const decodedAmr = await fetchAndDecodeAmrToWavUrl(candidates, controller.signal);
      if (amrAbortRef.current === controller) {
        amrAbortRef.current = null;
      }
      if (playRequestIdRef.current !== reqId) {
        if (decodedAmr?.blobUrl) URL.revokeObjectURL(decodedAmr.blobUrl);
        return;
      }

      if (decodedAmr?.blobUrl) {
        revokeActiveBlobUrl();
        activeObjectUrlRef.current = decodedAmr.blobUrl;
        if (decodedAmr.durationSec > 0) {
          setDuration(decodedAmr.durationSec);
        }
        const res = await tryPlaySource(decodedAmr.blobUrl);
        if (res === 'ok') {
          finishSuccess(false);
          return;
        }
        if (res === 'aborted') return;
        if (res === 'not_allowed') {
          isResolvingSourceRef.current = false;
          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackError('Audio decoded and ready. Tap Play to listen.');
          return;
        }
      }

      // 4. Final fallback: if likelyAmr wasn't actually AMR (misnamed MP3/M4A), try native HTML5 candidates
      if (likelyAmr) {
        for (const candidate of candidates) {
          const res = await tryPlaySource(candidate);
          if (res === 'aborted') return;
          if (res === 'not_allowed') {
            isResolvingSourceRef.current = false;
            setIsBuffering(false);
            setIsPlaying(false);
            setPlaybackError('Tap Play to start audio playback.');
            return;
          }
          if (res === 'ok') {
            finishSuccess(false);
            return;
          }
        }
      }

      isResolvingSourceRef.current = false;
      setIsBuffering(false);
      setIsPlaying(false);
      setPlaybackError(
        'Unable to play this audio stream. Check that the link is public (MP3, M4A, or AMR) or tap Retry.'
      );
    },
    [autoSaveOffline, revokeActiveBlobUrl, saveAudioForOffline]
  );

  const playAudio = useCallback(
    (audio: AudioItem, nextQueue?: AudioItem[]) => {
      if (nextQueue && nextQueue.length > 0) {
        setQueue(nextQueue);
      } else {
        setQueue((prev) => (prev.some((q) => q.id === audio.id) ? prev : [audio, ...prev]));
      }

      setCurrentAudio(audio);
      currentAudioRef.current = audio;
      setCurrentTime(0);
      setDuration(audio.duration_seconds || 0);
      setPlaybackError(null);
      setResumedFromSec(null);
      lastSavedResumeRef.current = 0;

      const reqId = ++playRequestIdRef.current;
      void loadAndStartAudio(audio, reqId);

      if (navigator.onLine) {
        void supabase.rpc('increment_media_counter', {
          p_entity_type: 'audio',
          p_entity_id: audio.id,
        });
        void recordRecentlyPlayed(audio, 0);
      }
    },
    [loadAndStartAudio, recordRecentlyPlayed]
  );

  const retryPlayback = useCallback(() => {
    const audio = currentAudioRef.current;
    if (!audio) return;
    const reqId = ++playRequestIdRef.current;
    void loadAndStartAudio(audio, reqId);
  }, [loadAndStartAudio]);

  const togglePlay = useCallback(() => {
    const el = audioRef.current;
    const audio = currentAudioRef.current;
    if (!el || !audio) return;

    if (el.paused) {
      if (!el.src || (playbackError && el.error)) {
        retryPlayback();
        return;
      }
      setPlaybackError(null);
      void el
        .play()
        .then(() => setIsPlaying(true))
        .catch((err) => {
          const name = err instanceof Error ? err.name : '';
          if (name !== 'AbortError') {
            retryPlayback();
          }
        });
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [playbackError, retryPlayback]);

  const seekTo = useCallback((seconds: number) => {
    const el = audioRef.current;
    if (!el) return;
    const maxVal = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : seconds;
    const clamped = Math.max(0, Math.min(seconds, maxVal));
    el.currentTime = clamped;
    setCurrentTime(clamped);
    if (currentAudioRef.current) {
      saveAudioPlaybackPosition(
        currentAudioRef.current.id,
        clamped,
        Number.isFinite(el.duration) && el.duration > 0
          ? el.duration
          : currentAudioRef.current.duration_seconds || 0
      );
    }
  }, []);

  const restartFromBeginning = useCallback(() => {
    setResumedFromSec(null);
    if (currentAudioRef.current) {
      clearAudioPlaybackPosition(currentAudioRef.current.id);
    }
    seekTo(0);
  }, [seekTo]);

  const skipBy = useCallback(
    (deltaSeconds: number) => {
      const el = audioRef.current;
      if (!el) return;
      seekTo((el.currentTime || 0) + deltaSeconds);
    },
    [seekTo]
  );

  const playNext = useCallback(() => {
    if (!currentAudio || queue.length === 0) return;
    if (repeatMode === 'one') {
      seekTo(0);
      void audioRef.current?.play().catch(() => {});
      return;
    }
    if (shuffle && queue.length > 1) {
      const others = queue.filter((a) => a.id !== currentAudio.id);
      const next = others[Math.floor(Math.random() * others.length)];
      if (next) playAudio(next);
      return;
    }
    const idx = queue.findIndex((a) => a.id === currentAudio.id);
    if (idx >= 0 && idx + 1 < queue.length) {
      playAudio(queue[idx + 1]);
    } else if (repeatMode === 'all' && queue.length > 0) {
      playAudio(queue[0]);
    } else {
      setIsPlaying(false);
    }
  }, [currentAudio, queue, repeatMode, shuffle, playAudio, seekTo]);

  useEffect(() => {
    playNextRef.current = playNext;
  }, [playNext]);

  const playPrevious = useCallback(() => {
    if (!currentAudio || queue.length === 0) return;
    if ((audioRef.current?.currentTime || 0) > 4) {
      seekTo(0);
      return;
    }
    const idx = queue.findIndex((a) => a.id === currentAudio.id);
    if (idx > 0) {
      playAudio(queue[idx - 1]);
    } else if (repeatMode === 'all' && queue.length > 0) {
      playAudio(queue[queue.length - 1]);
    }
  }, [currentAudio, queue, repeatMode, playAudio, seekTo]);

  const setSpeed = useCallback((nextSpeed: PlaybackSpeed) => {
    setSpeedState(nextSpeed);
    speedRef.current = nextSpeed;
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  }, []);

  const toggleShuffle = useCallback(() => setShuffle((prev) => !prev), []);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const setSleepTimerMinutes = useCallback((minutes: number) => {
    setSleepRemainingSec(Math.max(0, Math.round(minutes * 60)));
  }, []);

  const closePlayer = useCallback(() => {
    playRequestIdRef.current += 1;
    isResolvingSourceRef.current = false;
    if (amrAbortRef.current) {
      amrAbortRef.current.abort();
      amrAbortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    revokeActiveBlobUrl();
    setCurrentAudio(null);
    currentAudioRef.current = null;
    setIsPlaying(false);
    setIsBuffering(false);
    setPlaybackError(null);
    setIsFullPlayerOpen(false);
    setCurrentTime(0);
    setSleepRemainingSec(0);
  }, [revokeActiveBlobUrl]);

  // Active Sleep Timer countdown
  useEffect(() => {
    if (sleepRemainingSec <= 0) return;
    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          if (audioRef.current && !audioRef.current.paused) {
            audioRef.current.pause();
          }
          setIsPlaying(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepRemainingSec]);

  const togglePlayRef = useRef<() => void>(() => {});
  const playPreviousRef = useRef<() => void>(() => {});
  const skipByRef = useRef<(d: number) => void>(() => {});
  const seekToRef = useRef<(s: number) => void>(() => {});

  useEffect(() => {
    togglePlayRef.current = togglePlay;
    playPreviousRef.current = playPrevious;
    skipByRef.current = skipBy;
    seekToRef.current = seekTo;
  }, [togglePlay, playPrevious, skipBy, seekTo]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (!currentAudio) {
      ms.metadata = null;
      ms.playbackState = 'none';
      return;
    }

    const fallbackArt = new URL(
      `${import.meta.env.BASE_URL}pwa-512x512.png`,
      window.location.href
    ).toString();
    const artUrl =
      currentAudio.scholar?.profile_image_url || currentAudio.cover_image_url || fallbackArt;

    try {
      ms.metadata = new MediaMetadata({
        title: currentAudio.title,
        artist: currentAudio.scholar?.full_name || 'Hanyar Tsira',
        album: 'Hanyar Tsira',
        artwork: [{ src: artUrl, sizes: '512x512' }],
      });
    } catch {
      // Ignore environments with restricted MediaMetadata
    }

    ms.playbackState = isPlaying ? 'playing' : 'paused';

    const safeHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Unsupported action on platform
      }
    };

    safeHandler('play', () => {
      if (audioRef.current?.paused) togglePlayRef.current();
    });
    safeHandler('pause', () => {
      if (audioRef.current && !audioRef.current.paused) togglePlayRef.current();
    });
    safeHandler('previoustrack', () => playPreviousRef.current());
    safeHandler('nexttrack', () => playNextRef.current());
    safeHandler('seekbackward', (details) => skipByRef.current(-(details.seekOffset || 10)));
    safeHandler('seekforward', (details) => skipByRef.current(details.seekOffset || 10));
    safeHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') seekToRef.current(details.seekTime);
    });
  }, [currentAudio, isPlaying]);

  useEffect(() => {
    if (
      typeof navigator === 'undefined' ||
      !('mediaSession' in navigator) ||
      typeof navigator.mediaSession.setPositionState !== 'function' ||
      !currentAudio
    ) {
      return;
    }
    const safeDuration = Math.max(duration || currentAudio.duration_seconds || 0, 0);
    if (safeDuration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: safeDuration,
        playbackRate: speed,
        position: Math.min(currentTime, safeDuration),
      });
    } catch {
      // Ignore position state sync error
    }
  }, [currentAudio, currentTime, duration, speed]);

  useEffect(() => {
    const el = new Audio();
    el.preload = 'auto';
    el.setAttribute('referrerpolicy', 'no-referrer');
    audioRef.current = el;

    const onTime = () => {
      const now = el.currentTime || 0;
      setCurrentTime(now);
      const au = currentAudioRef.current;
      if (au && Math.abs(now - lastSavedResumeRef.current) >= 4) {
        lastSavedResumeRef.current = now;
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : au.duration_seconds || 0;
        saveAudioPlaybackPosition(au.id, now, dur);
      }
    };
    const onMeta = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    };
    const onWaiting = () => setIsBuffering(true);
    const onCanPlay = () => {
      setIsBuffering(false);
      setPlaybackError(null);
    };
    const onPlay = () => {
      setIsPlaying(true);
      setPlaybackError(null);
    };
    const onPlaying = () => {
      setIsBuffering(false);
      setIsPlaying(true);
      setPlaybackError(null);
    };
    const onPause = () => {
      setIsPlaying(false);
      const au = currentAudioRef.current;
      if (au) {
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : au.duration_seconds || 0;
        saveAudioPlaybackPosition(au.id, el.currentTime || 0, dur);
      }
    };
    const onEnded = () => {
      if (currentAudioRef.current) {
        clearAudioPlaybackPosition(currentAudioRef.current.id);
      }
      setResumedFromSec(null);
      playNextRef.current();
    };
    const onError = () => {
      if (!currentAudioRef.current || !el.src || isResolvingSourceRef.current) return;
      setIsBuffering(false);
      setIsPlaying(false);
      setPlaybackError(
        !navigator.onLine
          ? 'Offline: audio could not be loaded.'
          : 'Audio stream could not be loaded. Tap Retry.'
      );
    };

    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onMeta);
    el.addEventListener('waiting', onWaiting);
    el.addEventListener('canplay', onCanPlay);
    el.addEventListener('play', onPlay);
    el.addEventListener('playing', onPlaying);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);

    return () => {
      if (amrAbortRef.current) {
        amrAbortRef.current.abort();
        amrAbortRef.current = null;
      }
      el.pause();
      revokeActiveBlobUrl();
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onMeta);
      el.removeEventListener('waiting', onWaiting);
      el.removeEventListener('canplay', onCanPlay);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };
  }, [revokeActiveBlobUrl]);

  return (
    <PlayerContext.Provider
      value={{
        currentAudio,
        queue,
        isPlaying,
        isBuffering,
        playbackError,
        currentTime,
        duration,
        speed,
        shuffle,
        repeatMode,
        isFullPlayerOpen,
        setIsFullPlayerOpen,
        playAudio,
        togglePlay,
        retryPlayback,
        seekTo,
        skipBy,
        playNext,
        playPrevious,
        setSpeed,
        toggleShuffle,
        cycleRepeat,
        closePlayer,
        sleepRemainingSec,
        setSleepTimerMinutes,
        autoSaveOffline,
        setAutoSaveOffline,
        offlineSavedIds,
        savingOfflineId,
        saveAudioForOffline,
        removeAudioFromOffline,
        refreshOfflineState,
        resumedFromSec,
        restartFromBeginning,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
