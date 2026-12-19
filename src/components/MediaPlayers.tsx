import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  CloudDownload,
  Download,
  ExternalLink,
  Heart,
  ListMusic,
  Loader2,
  Maximize,
  Minimize,
  NotebookPen,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { type PlaybackSpeed, usePlayer } from '../context/PlayerContext';
import { addStudyNote } from '../lib/communityTools';
import { nativeShare, triggerHaptic } from '../lib/native';
import { getMediaUrlCandidates, normalizeMediaUrl } from '../lib/offlineAudio';
import { resolveSocialVideoUrl } from '../lib/socialMedia';
import { formatDuration, isSafeHttpUrl, supabase } from '../lib/supabase';
import type { Playlist } from '../types/database';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png`;
const SPEEDS: PlaybackSpeed[] = [1, 1.25, 1.5, 2];
const SLEEP_OPTIONS = [0, 15, 30, 60] as const;

export function AddToPlaylistModal({
  mediaType,
  mediaId,
  onClose,
}: {
  mediaType: 'audio' | 'video';
  mediaId: string;
  onClose: () => void;
}) {
  const { user, t } = useAuth();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    supabase
      .from('playlists')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (active) {
          setPlaylists((data as Playlist[]) || []);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleAdd = async (playlistId: string) => {
    if (!user) return;
    setSaving(true);
    const { error } =
      mediaType === 'audio'
        ? await supabase
            .from('playlist_items')
            .insert({ playlist_id: playlistId, audio_id: mediaId, added_by: user.id })
        : await supabase
            .from('playlist_items')
            .insert({ playlist_id: playlistId, video_id: mediaId, added_by: user.id });
    setSaving(false);
    if (error) {
      setFeedback(error.message.includes('duplicate') ? 'Already in playlist.' : error.message);
    } else {
      setFeedback('Added to playlist.');
      window.setTimeout(onClose, 700);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newTitle.trim()) return;
    setSaving(true);
    const { data, error } = await supabase
      .from('playlists')
      .insert({
        owner_id: user.id,
        title: newTitle.trim(),
        media_type: mediaType,
        is_public: true,
        is_official: false,
      })
      .select('*')
      .single();
    if (!error && data) {
      await handleAdd((data as Playlist).id);
    } else {
      setSaving(false);
      setFeedback(error?.message || 'Unable to create playlist.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 ht-fade-in">
      <div className="ht-modal-in w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-6 space-y-4 shadow-md">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            {t.media.addToPlaylist}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            size={1}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={t.media.playlistTitlePlaceholder}
            className="w-0 min-w-0 flex-1 rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving || !newTitle.trim()}
            className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{t.media.createPlaylist}</span>
          </button>
        </form>

        {feedback && (
          <p className="text-xs font-medium text-[#2563EB] dark:text-[#FFA500]">{feedback}</p>
        )}

        <div className="max-h-56 overflow-y-auto space-y-2">
          {loading ? (
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">Loading...</p>
          ) : playlists.length === 0 ? (
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
              No playlists yet. Create one above.
            </p>
          ) : (
            playlists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                disabled={saving}
                onClick={() => void handleAdd(pl.id)}
                className="w-full flex items-center justify-between rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-4 py-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                    {pl.title}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                    {pl.items_count} items
                  </p>
                </div>
                <Plus className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function AudioEqualizer({ active, bars = 4 }: { active: boolean; bars?: 3 | 4 | 5 }) {
  const heights =
    bars === 3 ? ['h-2.5', 'h-3.5', 'h-2'] : bars === 5 ? ['h-3', 'h-5', 'h-4', 'h-6', 'h-3.5'] : ['h-3', 'h-4', 'h-2.5', 'h-4'];
  const anims = ['ht-eq-bar-1', 'ht-eq-bar-2', 'ht-eq-bar-3', 'ht-eq-bar-4', 'ht-eq-bar-2'];

  return (
    <span className="inline-flex items-end gap-[3px] h-5" aria-hidden="true">
      {heights.map((hCls, idx) => (
        <span
          key={idx}
          className={`w-[3px] rounded-full bg-[#2563EB] dark:bg-[#FFA500] transition-transform ${hCls} ${
            active ? anims[idx] : 'scale-y-30 opacity-50'
          }`}
        />
      ))}
    </span>
  );
}

export function PersistentAudioPlayer({
  onSelectScholar,
}: {
  onSelectScholar?: (scholarId: string) => void;
}) {
  const { t, user, requireAuth } = useAuth();
  const {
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
    offlineSavedIds,
    savingOfflineId,
    saveAudioForOffline,
    removeAudioFromOffline,
    resumedFromSec,
    restartFromBeginning,
  } = usePlayer();

  const [isFavorite, setIsFavorite] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [offlineFeedback, setOfflineFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!currentAudio) {
      setNoteText('');
      setOfflineFeedback(null);
      return;
    }
    try {
      setNoteText(localStorage.getItem(`ht_notes_audio_${currentAudio.id}`) || '');
    } catch {
      setNoteText('');
    }
    setOfflineFeedback(null);
  }, [currentAudio]);

  useEffect(() => {
    if (!currentAudio || !user) {
      setIsFavorite(false);
      setIsBookmarked(false);
      return;
    }
    let active = true;
    Promise.all([
      supabase
        .from('media_favorites')
        .select('id')
        .eq('user_id', user.id)
        .eq('audio_id', currentAudio.id)
        .maybeSingle(),
      supabase
        .from('bookmarks')
        .select('id')
        .eq('user_id', user.id)
        .eq('audio_id', currentAudio.id)
        .maybeSingle(),
    ]).then(([favRes, bmRes]) => {
      if (!active) return;
      setIsFavorite(Boolean(favRes.data));
      setIsBookmarked(Boolean(bmRes.data));
    });
    return () => {
      active = false;
    };
  }, [currentAudio, user]);

  if (!currentAudio) return null;

  const scholarArtwork =
    currentAudio.scholar?.profile_image_url || currentAudio.cover_image_url || LOGO_SRC;
  const isSavedOffline = offlineSavedIds.has(currentAudio.id);
  const isSavingOffline = savingOfflineId === currentAudio.id;
  const progressMax = Math.max(duration || currentAudio.duration_seconds || 1, 1);
  const progressPct = Math.min(100, Math.max(0, (currentTime / progressMax) * 100));

  const toggleFavorite = async () => {
    if (!requireAuth() || !user) return;
    if (isFavorite) {
      await supabase
        .from('media_favorites')
        .delete()
        .eq('user_id', user.id)
        .eq('audio_id', currentAudio.id);
      setIsFavorite(false);
    } else {
      await supabase.from('media_favorites').insert({
        user_id: user.id,
        media_type: 'audio',
        audio_id: currentAudio.id,
      });
      setIsFavorite(true);
    }
  };

  const toggleBookmark = async () => {
    if (!requireAuth() || !user) return;
    if (isBookmarked) {
      await supabase
        .from('bookmarks')
        .delete()
        .eq('user_id', user.id)
        .eq('audio_id', currentAudio.id);
      setIsBookmarked(false);
    } else {
      await supabase.from('bookmarks').insert({
        user_id: user.id,
        item_type: 'audio',
        audio_id: currentAudio.id,
      });
      setIsBookmarked(true);
    }
  };

  const handleToggleOfflineSave = async () => {
    void triggerHaptic('light');
    if (isSavedOffline) {
      await removeAudioFromOffline(currentAudio.id);
      return;
    }
    const ok = await saveAudioForOffline(currentAudio);
    if (!ok) {
      setOfflineFeedback('Could not save offline from this audio host.');
      window.setTimeout(() => setOfflineFeedback(null), 3500);
    }
  };

  const handleShareAudio = async () => {
    const baseUrl = `${window.location.origin}${window.location.pathname.replace(/index\.html$/, '')}`;
    const text = `${currentAudio.title}${currentAudio.scholar?.full_name ? ` — ${currentAudio.scholar.full_name}` : ''}`;
    const res = await nativeShare({ title: currentAudio.title, text, url: baseUrl });
    if (res === 'copied') {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 1800);
    }
  };

  return (
    <>
      {/* Persistent Floating Mini Audio Player */}
      {!isFullPlayerOpen && (
        <div className="ht-sheet-up fixed bottom-[calc(4.15rem+env(safe-area-inset-bottom)+var(--ht-admob-height,0px))] lg:bottom-4 left-2.5 right-2.5 sm:left-3 sm:right-3 lg:left-auto lg:right-6 lg:w-[430px] z-30 rounded-2xl border border-[#BFDBFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#0F172A] dark:text-[#FFFFFF] shadow-md overflow-hidden">
          <div className="h-1 w-full bg-[#DBEAFE] dark:bg-[#2A2A2A] overflow-hidden">
            <div
              className="h-full bg-[#2563EB] dark:bg-[#FFA500] transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center gap-2.5 px-3 py-2">
            <button
              type="button"
              onClick={() => setIsFullPlayerOpen(true)}
              className="flex flex-1 min-w-0 items-center gap-3 text-start cursor-pointer"
            >
              <div className="relative h-11 w-11 shrink-0">
                <div
                  className={`absolute -inset-0.5 rounded-full border-2 border-dashed border-[#2563EB]/60 dark:border-[#FFA500]/65 ${
                    isPlaying ? 'ht-spin-slow opacity-100' : 'opacity-0'
                  } transition-opacity`}
                />
                <img
                  src={scholarArtwork}
                  alt={currentAudio.scholar?.full_name || currentAudio.title}
                  className="relative h-11 w-11 rounded-full object-cover bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333]"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    {currentAudio.title}
                  </p>
                  {isPlaying && <AudioEqualizer active bars={3} />}
                </div>
                <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD]">
                  {playbackError ? (
                    <span className="text-[#DC2626] dark:text-[#FFA500] font-semibold">
                      {t.media.playbackFailed}
                    </span>
                  ) : (
                    <>
                      {currentAudio.scholar?.full_name || t.brandName} ·{' '}
                      <span className="tabular-nums">
                        {formatDuration(currentTime)} / {formatDuration(progressMax)}
                      </span>
                      {sleepRemainingSec > 0 && (
                        <span className="ms-1.5 text-[#2563EB] dark:text-[#FFA500] tabular-nums">
                          · {formatDuration(sleepRemainingSec)}
                        </span>
                      )}
                    </>
                  )}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {playbackError ? (
                <button
                  type="button"
                  onClick={retryPlayback}
                  aria-label={t.media.retryPlayback}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B] cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? t.media.pause : t.media.play}
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] active:scale-95 transition-transform cursor-pointer"
                >
                  {isBuffering ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4 ms-0.5" />
                  )}
                </button>
              )}

              {queue.length > 1 && (
                <button
                  type="button"
                  onClick={playNext}
                  aria-label="Next track"
                  className="hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={closePlayer}
                aria-label="Close player"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFFFFF] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Animated Audio Player */}
      {isFullPlayerOpen && (
        <div className="ht-sheet-up fixed inset-0 z-50 flex flex-col bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-[#FFFFFF] overflow-y-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between px-4 sm:px-6 py-4 sm:py-6 gap-4 sm:gap-5">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsFullPlayerOpen(false)}
                aria-label="Minimize player"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF]/80 dark:bg-[#171717]/80 text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
              >
                <ChevronDown className="h-5 w-5" />
              </button>

              <div className="min-w-0 text-center">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#2563EB] dark:text-[#FFA500]">
                  {isSavedOffline ? t.media.savedOffline : t.brandName}
                </p>
                {currentAudio.scholar?.full_name && (
                  <p className="truncate text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                    {currentAudio.scholar.title_prefix
                      ? `${currentAudio.scholar.title_prefix} `
                      : ''}
                    {currentAudio.scholar.full_name}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowNotes((prev) => !prev);
                    setShowQueue(false);
                  }}
                  aria-label={t.media.studyNotes}
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border cursor-pointer transition-colors ${
                    showNotes
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                      : 'border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF]/80 dark:bg-[#171717]/80 text-[#475569] dark:text-[#BDBDBD]'
                  }`}
                >
                  <NotebookPen className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowQueue((prev) => !prev);
                    setShowNotes(false);
                  }}
                  aria-label={t.media.queue}
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border cursor-pointer transition-colors ${
                    showQueue
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                      : 'border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF]/80 dark:bg-[#171717]/80 text-[#475569] dark:text-[#BDBDBD]'
                  }`}
                >
                  <ListMusic className="h-5 w-5" />
                </button>
              </div>
            </div>

            {showQueue ? (
              <div className="flex-1 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 space-y-2 overflow-y-auto max-h-[420px] shadow-sm">
                <h3 className="text-sm font-bold text-[#2563EB] dark:text-[#FFA500] px-2 pb-2 border-b border-[#E2E8F0] dark:border-[#333333]">
                  {t.media.queue} ({queue.length})
                </h3>
                {queue.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => playAudio(item)}
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors cursor-pointer ${
                      item.id === currentAudio.id
                        ? 'bg-[#EFF6FF] text-[#2563EB] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                        : 'hover:bg-[#F8FAFC] dark:hover:bg-[#0B0B0B] text-[#0F172A] dark:text-[#FFFFFF]'
                    }`}
                  >
                    <img
                      src={item.scholar?.profile_image_url || item.cover_image_url || LOGO_SRC}
                      alt={item.scholar?.full_name || item.title}
                      className="h-10 w-10 rounded-full object-cover shrink-0 border border-[#DBEAFE] dark:border-[#333333]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{item.title}</p>
                      <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD]">
                        {item.scholar?.full_name || t.brandName}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#BDBDBD] shrink-0">
                      {formatDuration(item.duration_seconds)}
                    </span>
                  </button>
                ))}
              </div>
            ) : showNotes ? (
              <div className="flex-1 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#2563EB] dark:text-[#FFA500]">
                    {t.media.studyNotes}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const stamp = formatDuration(currentTime);
                        const prefix = noteText.trim() ? `${noteText}\n` : '';
                        const nextText = `${prefix}[${stamp}] `;
                        setNoteText(nextText);
                        try {
                          localStorage.setItem(`ht_notes_audio_${currentAudio.id}`, nextText);
                        } catch {
                          // ignore storage errors
                        }
                        addStudyNote({
                          title: currentAudio.title,
                          body: `Timestamp bookmark captured at ${stamp}`,
                          sourceTitle: currentAudio.scholar?.full_name || t.brandName,
                          timestampLabel: stamp,
                        });
                        void triggerHaptic('light');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] dark:bg-[#FFA500]/15 px-2.5 py-1 text-[11px] font-mono font-bold text-[#2563EB] dark:text-[#FFA500] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{formatDuration(currentTime)}</span>
                    </button>
                    <span className="text-[11px] text-[#475569] dark:text-[#BDBDBD]">
                      {t.media.notesSaved}
                    </span>
                  </div>
                </div>
                <textarea
                  rows={8}
                  value={noteText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNoteText(val);
                    try {
                      localStorage.setItem(`ht_notes_audio_${currentAudio.id}`, val);
                    } catch {
                      // ignore storage errors
                    }
                  }}
                  placeholder={t.media.studyNotesPlaceholder}
                  className="w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center text-center gap-4 sm:gap-5 my-auto py-2">
                {/* Scholar Portrait Showcase */}
                <div className="relative flex items-center justify-center">
                  {/* Rotating Dashed Halo Ring */}
                  <div
                    className={`pointer-events-none absolute -inset-2.5 rounded-full border-2 border-dashed border-[#2563EB]/45 dark:border-[#FFA500]/50 transition-opacity duration-300 ${
                      isPlaying ? 'ht-spin-slow opacity-100' : 'opacity-25'
                    }`}
                  />
                  <div className="relative h-48 w-48 sm:h-60 sm:w-60 overflow-hidden rounded-full border-4 border-[#FFFFFF] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#171717] shadow-sm">
                    <img
                      src={scholarArtwork}
                      alt={currentAudio.scholar?.full_name || currentAudio.title}
                      className={`h-full w-full object-cover transition-transform duration-700 ${
                        isPlaying ? 'scale-[1.03]' : 'scale-100'
                      }`}
                    />
                  </div>
                </div>

                {/* Live Equalizer + Buffering Status */}
                <div className="flex items-center justify-center gap-2.5 min-h-[24px]">
                  <AudioEqualizer active={isPlaying && !isBuffering} bars={5} />
                  {isBuffering && (
                    <span className="text-xs font-medium text-[#2563EB] dark:text-[#FFA500]">
                      {t.media.buffering}
                    </span>
                  )}
                </div>

                {/* Track Title & Interactive Scholar Link */}
                <div className="space-y-1.5 w-full max-w-md px-2">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF] leading-snug">
                    {currentAudio.title}
                  </h2>

                  {currentAudio.scholar ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (onSelectScholar && currentAudio.scholar?.id) {
                          setIsFullPlayerOpen(false);
                          onSelectScholar(currentAudio.scholar.id);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold text-[#2563EB] dark:text-[#FFA500] hover:bg-[#EFF6FF] dark:hover:bg-[#171717] transition-colors cursor-pointer"
                    >
                      {currentAudio.scholar.profile_image_url && (
                        <img
                          src={currentAudio.scholar.profile_image_url}
                          alt={currentAudio.scholar.full_name}
                          className="h-5 w-5 rounded-full object-cover"
                        />
                      )}
                      <span>
                        {currentAudio.scholar.title_prefix
                          ? `${currentAudio.scholar.title_prefix} `
                          : ''}
                        {currentAudio.scholar.full_name}
                      </span>
                      {currentAudio.scholar.is_verified && (
                        <BadgeCheck className="h-4 w-4 shrink-0" />
                      )}
                    </button>
                  ) : (
                    <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.brandName}</p>
                  )}
                </div>

                {playbackError && (
                  <div className="w-full max-w-md rounded-xl border border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#FFFFFF] dark:bg-[#171717] p-3 flex flex-wrap items-center justify-between gap-2.5 text-start shadow-sm">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <AlertCircle className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500] shrink-0" />
                      <p className="text-xs text-[#0F172A] dark:text-[#FFFFFF]">{playbackError}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={retryPlayback}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] dark:bg-[#FFA500] px-3 py-1.5 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>{t.media.retryPlayback}</span>
                      </button>
                      {/^https?:\/\//i.test(normalizeMediaUrl(currentAudio.audio_url)) && (
                        <a
                          href={normalizeMediaUrl(currentAudio.audio_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Open audio link"
                          className="inline-flex items-center justify-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] p-1.5 text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Seek Bar & Playback Controls */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                {resumedFromSec !== null && resumedFromSec >= 4 && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF]/90 dark:bg-[#171717] px-3 py-1.5 text-[11px]">
                    <span className="font-medium text-[#1E40AF] dark:text-[#FFA500] tabular-nums">
                      Resumed from {formatDuration(resumedFromSec)}
                    </span>
                    <button
                      type="button"
                      onClick={restartFromBeginning}
                      className="font-bold text-[#2563EB] dark:text-[#FFFFFF] hover:underline cursor-pointer"
                    >
                      Start 00:00
                    </button>
                  </div>
                )}

                <input
                  type="range"
                  min={0}
                  max={progressMax}
                  value={Math.min(currentTime, progressMax)}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  aria-label="Audio progress"
                  className="w-full accent-[#2563EB] dark:accent-[#FFA500] cursor-pointer"
                />
                <div className="flex justify-between text-xs font-mono tabular-nums text-[#475569] dark:text-[#BDBDBD]">
                  <span>{formatDuration(currentTime)}</span>
                  <span>{formatDuration(progressMax)}</span>
                </div>
              </div>

              {/* Primary Playback Row */}
              <div className="flex items-center justify-between gap-0.5 sm:gap-2">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-label={t.media.shuffle}
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer shrink-0 ${
                    shuffle
                      ? 'text-[#2563EB] dark:text-[#FFA500] bg-[#EFF6FF] dark:bg-[#FFA500]/15'
                      : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  <Shuffle className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>

                <button
                  type="button"
                  onClick={playPrevious}
                  aria-label="Previous"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#0F172A] dark:text-[#FFFFFF] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer shrink-0"
                >
                  <SkipBack className="h-5 w-5 sm:h-6 sm:w-6" />
                </button>

                <button
                  type="button"
                  onClick={() => skipBy(-10)}
                  aria-label="Skip backward 10 seconds"
                  className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center rounded-xl text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF] cursor-pointer shrink-0"
                >
                  <RotateCcw className="h-4 w-4 sm:h-5 sm:w-5" />
                  <span className="text-[10px] font-mono leading-none mt-0.5">10</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    togglePlay();
                  }}
                  aria-label={isPlaying ? t.media.pause : t.media.play}
                  className="h-14 w-14 sm:h-16 sm:w-16 flex items-center justify-center rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] cursor-pointer shrink-0 shadow-sm active:scale-95 transition-transform"
                >
                  {isBuffering ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="h-6 w-6" />
                  ) : (
                    <Play className="h-6 w-6 ms-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => skipBy(10)}
                  aria-label="Skip forward 10 seconds"
                  className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center rounded-xl text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF] cursor-pointer shrink-0"
                >
                  <RotateCw className="h-4 w-4 sm:h-5 sm:w-5" />
                  <span className="text-[10px] font-mono leading-none mt-0.5">10</span>
                </button>

                <button
                  type="button"
                  onClick={playNext}
                  aria-label="Next"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#0F172A] dark:text-[#FFFFFF] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer shrink-0"
                >
                  <SkipForward className="h-5 w-5 sm:h-6 sm:w-6" />
                </button>

                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label={t.media.repeat}
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer shrink-0 ${
                    repeatMode !== 'off'
                      ? 'text-[#2563EB] dark:text-[#FFA500] bg-[#EFF6FF] dark:bg-[#FFA500]/15'
                      : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  {repeatMode === 'one' ? (
                    <Repeat1 className="h-4 w-4 sm:h-5 sm:w-5" />
                  ) : (
                    <Repeat className="h-4 w-4 sm:h-5 sm:w-5" />
                  )}
                </button>
              </div>

              {/* Speed, Sleep Timer, Offline & Social Actions */}
              <div className="space-y-3 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#BDBDBD]">
                    {t.media.speed}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {SPEEDS.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setSpeed(sp)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-mono font-semibold cursor-pointer transition-colors ${
                          speed === sp
                            ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                            : 'bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#475569] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-[#FFFFFF]'
                        }`}
                      >
                        {sp.toFixed(sp === 1 || sp === 2 ? 1 : 2).replace(/\.00$/, '.0')}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sleep Timer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#333333]">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-[#BDBDBD]">
                    <Clock className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                    <span>
                      {t.media.sleepTimer}
                      {sleepRemainingSec > 0 ? ` (${formatDuration(sleepRemainingSec)})` : ''}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {SLEEP_OPTIONS.map((mins) => {
                      const active =
                        (mins === 0 && sleepRemainingSec === 0) ||
                        (mins > 0 &&
                          sleepRemainingSec > (mins - 15) * 60 &&
                          sleepRemainingSec <= mins * 60);
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setSleepTimerMinutes(mins)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-mono font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                              : 'bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#475569] dark:text-[#BDBDBD]'
                          }`}
                        >
                          {mins === 0 ? t.media.sleepOff : `${mins}m`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {offlineFeedback && (
                  <p className="text-[11px] font-medium text-[#2563EB] dark:text-[#FFA500]">
                    {offlineFeedback}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#333333]">
                  <button
                    type="button"
                    onClick={() => void toggleFavorite()}
                    className={`min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                      isFavorite
                        ? 'text-[#2563EB] dark:text-[#FFA500]'
                        : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        isFavorite ? 'fill-[#2563EB] dark:fill-[#FFA500]' : ''
                      }`}
                    />
                    <span>{t.media.favorite}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleBookmark()}
                    className={`min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                      isBookmarked
                        ? 'text-[#2563EB] dark:text-[#FFA500]'
                        : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Bookmark
                      className={`h-4 w-4 ${
                        isBookmarked ? 'fill-[#2563EB] dark:fill-[#FFA500]' : ''
                      }`}
                    />
                    <span>{t.media.bookmark}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleOfflineSave()}
                    disabled={isSavingOffline}
                    className={`min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer disabled:opacity-60 ${
                      isSavedOffline
                        ? 'text-[#2563EB] dark:text-[#FFA500]'
                        : 'text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500]'
                    }`}
                  >
                    {isSavingOffline ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : isSavedOffline ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <CloudDownload className="h-4 w-4" />
                    )}
                    <span>
                      {isSavingOffline
                        ? t.media.savingOffline
                        : isSavedOffline
                          ? t.media.savedOffline
                          : t.media.saveOffline}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (requireAuth()) setShowPlaylistModal(true);
                    }}
                    className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{t.media.addToPlaylist}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareAudio()}
                    className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                  >
                    {copiedShare ? (
                      <Check className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                    ) : (
                      <Share2 className="h-4 w-4" />
                    )}
                    <span>{copiedShare ? t.media.linkCopied : t.media.share}</span>
                  </button>

                  {currentAudio.is_downloadable && isSafeHttpUrl(normalizeMediaUrl(currentAudio.audio_url)) && (
                    <a
                      href={normalizeMediaUrl(currentAudio.audio_url)}
                      download
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500]"
                    >
                      <Download className="h-4 w-4" />
                      <span>{t.media.download}</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPlaylistModal && (
        <AddToPlaylistModal
          mediaType="audio"
          mediaId={currentAudio.id}
          onClose={() => setShowPlaylistModal(false)}
        />
      )}
    </>
  );
}

export function CustomVideoPlayer({
  src,
  poster,
  resolution,
  onProgressSeconds,
}: {
  src: string;
  poster?: string | null;
  resolution?: string | null;
  onProgressSeconds?: (sec: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [fillMode, setFillMode] = useState<'contain' | 'cover'>('contain');
  const [orientation, setOrientation] = useState<'landscape' | 'portrait' | 'square'>('landscape');
  const [useAltEmbed, setUseAltEmbed] = useState(false);
  const [candidateIdx, setCandidateIdx] = useState(0);

  const isExpanded = isNativeFullscreen || isTheaterMode;
  const resolvedMedia = resolveSocialVideoUrl(src);
  const directCandidates =
    resolvedMedia.kind === 'direct' ? getMediaUrlCandidates(src) : [];

  useEffect(() => {
    setPlaying(false);
    setBuffering(false);
    setVideoError(null);
    setCurrentTime(0);
    setDuration(0);
    setOrientation('landscape');
    setFillMode('contain');
    setUseAltEmbed(false);
    setCandidateIdx(0);
    if (videoRef.current) {
      videoRef.current.setAttribute('referrerpolicy', 'no-referrer');
    }
  }, [src]);

  useEffect(() => {
    const handleFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const fsEl = document.fullscreenElement || doc.webkitFullscreenElement || null;
      setIsNativeFullscreen(Boolean(fsEl && containerRef.current && fsEl === containerRef.current));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  if (resolvedMedia.kind === 'iframe') {
    const isVerticalPlatform =
      resolvedMedia.platform === 'TikTok' || resolvedMedia.platform === 'Instagram';
    const activeEmbedUrl =
      useAltEmbed && resolvedMedia.altEmbedUrl
        ? resolvedMedia.altEmbedUrl
        : resolvedMedia.embedUrl;
    const fallbackPoster = poster || resolvedMedia.thumbnailUrl || null;
    return (
      <div className="overflow-hidden rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#0B0B0B] shadow-md">
        <div className="relative flex justify-center bg-[#0B0B0B]">
          {fallbackPoster && (
            <img
              src={fallbackPoster}
              alt={`${resolvedMedia.platform} preview`}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
            />
          )}
          <iframe
            key={activeEmbedUrl}
            src={activeEmbedUrl}
            title={`${resolvedMedia.platform} Video Player`}
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            className={
              isVerticalPlatform
                ? 'relative z-[1] h-[64dvh] min-h-[420px] max-h-[680px] w-full max-w-md border-0 bg-transparent'
                : 'relative z-[1] aspect-video w-full border-0 bg-transparent'
            }
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1E293B] bg-[#0F172A] dark:bg-[#111111] px-3.5 py-2 text-xs text-[#CBD5E1]">
          <span className="font-semibold text-[#FFFFFF]">{resolvedMedia.platform}</span>
          <div className="flex items-center gap-3">
            {resolvedMedia.altEmbedUrl && (
              <button
                type="button"
                onClick={() => setUseAltEmbed((prev) => !prev)}
                className="inline-flex items-center gap-1 font-semibold text-[#CBD5E1] hover:text-[#FFFFFF] cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Switch Player</span>
              </button>
            )}
            <a
              href={resolvedMedia.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#60A5FA] dark:text-[#FFA500] hover:underline"
            >
              <span>Open original</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (resolvedMedia.kind === 'external') {
    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#0B0B0B] shadow-md flex items-center justify-center">
        {poster && (
          <img
            src={poster}
            alt="Video preview"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        <div className="relative z-10 flex flex-col items-center gap-3 p-6 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#93C5FD] dark:text-[#FFA500]">
            {resolvedMedia.platform}
          </p>
          <a
            href={resolvedMedia.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] px-5 py-3 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] shadow-sm"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Open & Watch Video</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  const effectiveVideoSrc =
    directCandidates[candidateIdx] || resolvedMedia.src;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    setVideoError(null);
    if (v.paused) {
      void v.play().catch(() => {
        setPlaying(false);
      });
    } else {
      v.pause();
    }
  };

  const retryVideo = () => {
    const v = videoRef.current;
    if (!v) return;
    setVideoError(null);
    setCandidateIdx(0);
    setBuffering(true);
    v.load();
    void v.play().catch(() => {
      setBuffering(false);
    });
  };

  const skip = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.currentTime + delta, v.duration || 0));
  };

  const changeSpeed = () => {
    const idx = SPEEDS.indexOf(speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  };

  const toggleFullscreen = async () => {
    if (isNativeFullscreen) {
      try {
        const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> };
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Ignore exit errors
      }
      setIsNativeFullscreen(false);
      setIsTheaterMode(false);
      return;
    }

    if (isTheaterMode) {
      setIsTheaterMode(false);
      return;
    }

    const el = containerRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (el) {
      try {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
          return;
        }
        if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
          return;
        }
      } catch {
        // Fall through to mobile/iOS fallback below
      }
    }

    const vid = videoRef.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;
    if (vid?.webkitEnterFullscreen) {
      try {
        vid.webkitEnterFullscreen();
        return;
      } catch {
        // Fall through to in-app full viewport theater overlay
      }
    }

    setIsTheaterMode(true);
  };

  const videoStageClass = isExpanded
    ? 'flex-1 min-h-0 w-full'
    : orientation === 'portrait'
      ? 'h-[62dvh] min-h-[360px] max-h-[600px] w-full'
      : orientation === 'square'
        ? 'aspect-square max-h-[64dvh] w-full'
        : 'aspect-video w-full';

  return (
    <div
      ref={containerRef}
      className={
        isTheaterMode && !isNativeFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[#0B0B0B]'
          : `relative flex flex-col overflow-hidden bg-[#0B0B0B] shadow-md ${
              isNativeFullscreen
                ? 'h-full w-full'
                : 'rounded-2xl border border-[#DBEAFE] dark:border-[#333333]'
            }`
      }
    >
      <div className={`relative flex items-center justify-center overflow-hidden bg-[#0B0B0B] ${videoStageClass}`}>
        <video
          ref={videoRef}
          src={effectiveVideoSrc || normalizeMediaUrl(src)}
          poster={poster || undefined}
          playsInline
          preload="metadata"
          onClick={togglePlay}
          onPlay={() => {
            setPlaying(true);
            setBuffering(false);
            setVideoError(null);
          }}
          onPlaying={() => {
            setPlaying(true);
            setBuffering(false);
          }}
          onPause={() => setPlaying(false)}
          onWaiting={() => setBuffering(true)}
          onCanPlay={() => setBuffering(false)}
          onError={() => {
            if (candidateIdx + 1 < directCandidates.length) {
              setCandidateIdx((prev) => prev + 1);
              setBuffering(true);
              return;
            }
            setPlaying(false);
            setBuffering(false);
            setVideoError('Unable to load this video stream.');
          }}
          onTimeUpdate={() => {
            const t = videoRef.current?.currentTime || 0;
            setCurrentTime(t);
            onProgressSeconds?.(t);
          }}
          onLoadedMetadata={() => {
            const v = videoRef.current;
            if (!v) return;
            setDuration(v.duration || 0);
            if (v.videoWidth > 0 && v.videoHeight > 0) {
              const ratio = v.videoWidth / v.videoHeight;
              if (ratio < 0.88) {
                setOrientation('portrait');
              } else if (ratio <= 1.15) {
                setOrientation('square');
              } else {
                setOrientation('landscape');
              }
            }
          }}
          className={`h-full w-full bg-[#0B0B0B] cursor-pointer ${
            fillMode === 'cover' ? 'object-cover' : 'object-contain'
          }`}
        />

        {/* Center Play / Buffering / Error Overlay */}
        {videoError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 p-4 text-center">
            <AlertCircle className="h-8 w-8 text-[#FFA500]" />
            <p className="text-xs font-medium text-[#FFFFFF]">{videoError}</p>
            <button
              type="button"
              onClick={retryVideo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : buffering ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
            <Loader2 className="h-10 w-10 animate-spin text-[#FFFFFF] dark:text-[#FFA500]" />
          </div>
        ) : (
          !playing && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label="Play video"
              className="absolute flex h-16 w-16 items-center justify-center rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] shadow-md transition-transform active:scale-95 cursor-pointer"
            >
              <Play className="h-7 w-7 fill-current ms-1" />
            </button>
          )
        )}

        {resolution && (
          <span className="absolute top-3 end-3 rounded border border-[#FFFFFF]/30 bg-[#0B0B0B]/80 px-2 py-0.5 text-[11px] font-mono font-semibold text-[#FFFFFF]">
            {resolution}
          </span>
        )}
      </div>

      <div className="shrink-0 bg-[#0F172A] dark:bg-[#0B0B0B] px-2.5 sm:px-4 py-2.5 sm:py-3 space-y-2 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="text-xs font-mono tabular-nums text-[#E2E8F0] dark:text-[#BDBDBD]">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            value={Math.min(currentTime, Math.max(duration, 1))}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (videoRef.current) videoRef.current.currentTime = next;
              setCurrentTime(next);
            }}
            aria-label="Video timeline"
            className="min-w-0 flex-1 accent-[#3B82F6] dark:accent-[#FFA500] cursor-pointer"
          />
          <span className="text-xs font-mono tabular-nums text-[#E2E8F0] dark:text-[#BDBDBD]">
            {formatDuration(duration)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1 sm:gap-2">
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => skip(-10)}
              aria-label="Back 10 seconds"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#FFFFFF] hover:text-[#60A5FA] dark:hover:text-[#FFA500] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] cursor-pointer"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ms-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => skip(10)}
              aria-label="Forward 10 seconds"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#FFFFFF] hover:text-[#60A5FA] dark:hover:text-[#FFA500] cursor-pointer"
            >
              <RotateCw className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={changeSpeed}
              className="rounded-lg border border-white/25 dark:border-[#333333] px-2.5 py-1 text-xs font-mono font-semibold text-[#FFFFFF] hover:border-[#60A5FA] dark:hover:border-[#FFA500] cursor-pointer"
            >
              {speed}x
            </button>
            <button
              type="button"
              onClick={() => setFillMode((prev) => (prev === 'contain' ? 'cover' : 'contain'))}
              aria-label={fillMode === 'cover' ? 'Fit video' : 'Zoom fill frame'}
              title={fillMode === 'cover' ? 'Fit video' : 'Zoom fill frame'}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg cursor-pointer ${
                fillMode === 'cover'
                  ? 'text-[#60A5FA] dark:text-[#FFA500] bg-white/10'
                  : 'text-[#FFFFFF] hover:text-[#60A5FA] dark:hover:text-[#FFA500]'
              }`}
            >
              {fillMode === 'cover' ? (
                <ZoomOut className="h-4 w-4" />
              ) : (
                <ZoomIn className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setMuted((m) => {
                  if (videoRef.current) videoRef.current.muted = !m;
                  return !m;
                });
              }}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#FFFFFF] hover:text-[#60A5FA] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label="Fullscreen"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#FFFFFF] hover:text-[#60A5FA] dark:hover:text-[#FFA500] cursor-pointer"
            >
              {isExpanded ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
