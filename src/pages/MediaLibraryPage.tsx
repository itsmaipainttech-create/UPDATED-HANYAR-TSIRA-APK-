import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronRight,
  CloudDownload,
  Download,
  Heart,
  ListMusic,
  Loader2,
  NotebookPen,
  Play,
  Plus,
  Search,
  Send,
  Share2,
} from 'lucide-react';
import { AutoGrowTextarea } from '../components/AutoGrowTextarea';
import { AddToPlaylistModal, AudioEqualizer, CustomVideoPlayer } from '../components/MediaPlayers';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { nativeShare, triggerHaptic } from '../lib/native';
import { normalizeMediaUrl } from '../lib/offlineAudio';
import { formatCompactCount, formatDuration, isSafeHttpUrl, supabase } from '../lib/supabase';
import type { AudioItem, Category, Playlist, VideoItem } from '../types/database';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png`;
const CATEGORIES_CACHE_KEY = 'ht_categories_cache_v1';
const AUDIOS_BOOKS_CACHE_KEY = 'ht_audios_books_cache_v1';
const VIDEOS_CACHE_KEY = 'ht_videos_cache_v1';

interface MediaCommentRow {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  author?: { full_name: string | null; username: string | null; avatar_url: string | null } | null;
}

interface AudioBookGroup {
  book: Playlist;
  audios: AudioItem[];
}

function readJsonCache<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function MediaLibraryPage({
  mode,
  selectedVideoId,
  onSelectVideo,
  onSelectScholar,
}: {
  mode: 'audios' | 'videos';
  selectedVideoId: string | null;
  onSelectVideo: (id: string | null) => void;
  onSelectScholar: (scholarId: string) => void;
}) {
  const { lang, t, user, requireAuth } = useAuth();
  const {
    playAudio,
    currentAudio,
    isPlaying,
    offlineSavedIds,
    savingOfflineId,
    saveAudioForOffline,
    removeAudioFromOffline,
  } = usePlayer();

  const cachedAudioBooks = useMemo(
    () => readJsonCache<{ books: AudioBookGroup[]; audios: AudioItem[] }>(AUDIOS_BOOKS_CACHE_KEY, { books: [], audios: [] }),
    []
  );
  const cachedVideos = useMemo(() => readJsonCache<VideoItem[]>(VIDEOS_CACHE_KEY, []), []);
  const cachedCategories = useMemo(() => readJsonCache<Category[]>(CATEGORIES_CACHE_KEY, []), []);

  const [tab, setTab] = useState<'all' | 'featured' | 'playlists' | 'recent' | 'favorites'>('all');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [categories, setCategories] = useState<Category[]>(cachedCategories);
  const [audios, setAudios] = useState<AudioItem[]>(cachedAudioBooks.audios);
  const [books, setBooks] = useState<AudioBookGroup[]>(cachedAudioBooks.books);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [videos, setVideos] = useState<VideoItem[]>(cachedVideos);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [playlistAudios, setPlaylistAudios] = useState<AudioItem[]>([]);
  const [playlistVideos, setPlaylistVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(
    mode === 'audios' ? cachedAudioBooks.books.length === 0 && cachedAudioBooks.audios.length === 0 : cachedVideos.length === 0
  );
  const [playlistTarget, setPlaylistTarget] = useState<{ type: 'audio' | 'video'; id: string } | null>(
    null
  );

  // Video Detail state
  const [videoDetail, setVideoDetail] = useState<VideoItem | null>(null);
  const [videoComments, setVideoComments] = useState<MediaCommentRow[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isVideoFav, setIsVideoFav] = useState(false);
  const [isVideoBookmarked, setIsVideoBookmarked] = useState(false);
  const [isScholarFollowed, setIsScholarFollowed] = useState(false);
  const [videoNote, setVideoNote] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedAudioId, setCopiedAudioId] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .then(({ data }) => {
        const list = (data as Category[]) || [];
        setCategories(list);
        try {
          localStorage.setItem(CATEGORIES_CACHE_KEY, JSON.stringify(list));
        } catch {
          // Ignore storage quota errors
        }
      });
  }, []);

  useEffect(() => {
    setSelectedBookId(null);
  }, [mode, tab]);

  useEffect(() => {
    if (selectedVideoId) return;
    let active = true;
    const isDefaultAudioAll = mode === 'audios' && tab === 'all' && categoryId === 'all' && !search.trim();
    const isDefaultVideoAll = mode === 'videos' && tab === 'all' && categoryId === 'all' && !search.trim();
    async function load() {
      const hasWarmAudios = isDefaultAudioAll && (cachedAudioBooks.books.length > 0 || cachedAudioBooks.audios.length > 0);
      const hasWarmVideos = isDefaultVideoAll && cachedVideos.length > 0;
      if (!hasWarmAudios && !hasWarmVideos) {
        setLoading(true);
      } else {
        setLoading(false);
      }
      setSelectedPlaylist(null);

      if (tab === 'playlists') {
        const { data } = await supabase
          .from('playlists')
          .select('*, scholar:scholars(*)')
          .or(`is_public.eq.true${user ? `,owner_id.eq.${user.id}` : ''}`)
          .in('media_type', [mode === 'audios' ? 'audio' : 'video', 'mixed'])
          .order('is_featured', { ascending: false })
          .order('created_at', { ascending: false });
        if (active) {
          setPlaylists((data as Playlist[]) || []);
          setLoading(false);
        }
        return;
      }

      if ((tab === 'recent' || tab === 'favorites') && !user) {
        if (active) {
          setAudios([]);
          setBooks([]);
          setVideos([]);
          setLoading(false);
        }
        return;
      }

      if (mode === 'audios') {
        if (tab === 'recent' && user) {
          const { data } = await supabase
            .from('recently_played')
            .select('audio:audios(*, scholar:scholars(*))')
            .eq('user_id', user.id)
            .eq('media_type', 'audio')
            .not('audio_id', 'is', null)
            .order('last_played_at', { ascending: false })
            .limit(40);
          if (active) {
            const list = ((data || []) as unknown as { audio: AudioItem | null }[])
              .map((r) => r.audio)
              .filter(Boolean) as AudioItem[];
            setAudios(list);
            setLoading(false);
          }
          return;
        }
        if (tab === 'favorites' && user) {
          const { data } = await supabase
            .from('media_favorites')
            .select('audio:audios(*, scholar:scholars(*))')
            .eq('user_id', user.id)
            .eq('media_type', 'audio')
            .not('audio_id', 'is', null)
            .order('created_at', { ascending: false });
          if (active) {
            const list = ((data || []) as unknown as { audio: AudioItem | null }[])
              .map((r) => r.audio)
              .filter(Boolean) as AudioItem[];
            setAudios(list);
            setLoading(false);
          }
          return;
        }

        // Books-first loading for All / Featured Audios
        let bookQ = supabase
          .from('playlists')
          .select('*, scholar:scholars(*)')
          .eq('is_public', true)
          .in('media_type', ['audio', 'mixed'])
          .order('is_featured', { ascending: false })
          .order('created_at', { ascending: false });
        if (tab === 'featured') bookQ = bookQ.eq('is_featured', true);
        if (categoryId !== 'all') bookQ = bookQ.eq('category_id', categoryId);

        let audioQ = supabase.from('audios').select('*, scholar:scholars(*)').eq('is_published', true);
        if (tab === 'featured') audioQ = audioQ.eq('is_featured', true);
        if (categoryId !== 'all') audioQ = audioQ.eq('category_id', categoryId);

        const [booksRes, audiosRes] = await Promise.all([
          bookQ.limit(100),
          audioQ.order('published_at', { ascending: false }).limit(200),
        ]);

        const rawBooks = (booksRes.data as Playlist[]) || [];
        const rawAudios = (audiosRes.data as AudioItem[]) || [];

        let grouped: AudioBookGroup[] = [];
        if (rawBooks.length > 0) {
          const bookIds = rawBooks.map((b) => b.id);
          const { data: itemsData } = await supabase
            .from('playlist_items')
            .select('playlist_id, position, audio:audios(*, scholar:scholars(*))')
            .in('playlist_id', bookIds)
            .order('position', { ascending: true });

          const rows = (itemsData || []) as unknown as {
            playlist_id: string;
            position: number;
            audio: AudioItem | null;
          }[];

          grouped = rawBooks.map((book) => {
            const bookAudios = rows
              .filter(
                (r) =>
                  r.playlist_id === book.id &&
                  r.audio &&
                  r.audio.is_published &&
                  (categoryId === 'all' || r.audio.category_id === categoryId)
              )
              .map((r) => {
                const a = r.audio as AudioItem;
                return {
                  ...a,
                  scholar: a.scholar || book.scholar || null,
                };
              });
            return { book, audios: bookAudios };
          });
        }

        if (active) {
          setBooks(grouped);
          setAudios(rawAudios);
          setLoading(false);
          if (isDefaultAudioAll) {
            try {
              localStorage.setItem(AUDIOS_BOOKS_CACHE_KEY, JSON.stringify({ books: grouped, audios: rawAudios }));
            } catch {
              // Ignore storage quota errors
            }
          }
        }
      } else {
        if (tab === 'recent' && user) {
          const { data } = await supabase
            .from('recently_played')
            .select('video:videos(*, scholar:scholars(*))')
            .eq('user_id', user.id)
            .eq('media_type', 'video')
            .not('video_id', 'is', null)
            .order('last_played_at', { ascending: false })
            .limit(40);
          if (active) {
            const list = ((data || []) as unknown as { video: VideoItem | null }[])
              .map((r) => r.video)
              .filter(Boolean) as VideoItem[];
            setVideos(list);
            setLoading(false);
          }
          return;
        }
        if (tab === 'favorites' && user) {
          const { data } = await supabase
            .from('media_favorites')
            .select('video:videos(*, scholar:scholars(*))')
            .eq('user_id', user.id)
            .eq('media_type', 'video')
            .not('video_id', 'is', null)
            .order('created_at', { ascending: false });
          if (active) {
            const list = ((data || []) as unknown as { video: VideoItem | null }[])
              .map((r) => r.video)
              .filter(Boolean) as VideoItem[];
            setVideos(list);
            setLoading(false);
          }
          return;
        }

        let q = supabase.from('videos').select('*, scholar:scholars(*)').eq('is_published', true);
        if (tab === 'featured') q = q.eq('is_featured', true);
        if (categoryId !== 'all') q = q.eq('category_id', categoryId);
        if (search.trim()) q = q.ilike('title', `%${search.trim()}%`);
        const { data } = await q.order('published_at', { ascending: false }).limit(60);
        if (active) {
          const nextVideos = (data as VideoItem[]) || [];
          setVideos(nextVideos);
          setLoading(false);
          if (isDefaultVideoAll) {
            try {
              localStorage.setItem(VIDEOS_CACHE_KEY, JSON.stringify(nextVideos));
            } catch {
              // Ignore storage quota errors
            }
          }
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [mode, tab, search, categoryId, user, selectedVideoId, cachedAudioBooks, cachedVideos]);

  useEffect(() => {
    if (!selectedVideoId) {
      setVideoDetail(null);
      setVideoNote('');
      return;
    }
    try {
      setVideoNote(localStorage.getItem(`ht_notes_video_${selectedVideoId}`) || '');
    } catch {
      setVideoNote('');
    }
    let active = true;
    async function loadVideoDetail() {
      const [vidRes, comRes] = await Promise.all([
        supabase
          .from('videos')
          .select('*, scholar:scholars(*)')
          .eq('id', selectedVideoId)
          .maybeSingle(),
        supabase
          .from('media_comments')
          .select('id, user_id, content, created_at, author:profiles(full_name, username, avatar_url)')
          .eq('video_id', selectedVideoId)
          .order('created_at', { ascending: false }),
      ]);
      if (!active) return;
      const vid = (vidRes.data as VideoItem) || null;
      setVideoDetail(vid);
      setVideoComments((comRes.data as unknown as MediaCommentRow[]) || []);

      if (vid) {
        void supabase.rpc('increment_media_counter', {
          p_entity_type: 'video',
          p_entity_id: vid.id,
        });
        if (user) {
          void (async () => {
            try {
              const { data: existing } = await supabase
                .from('recently_played')
                .select('id')
                .eq('user_id', user.id)
                .eq('video_id', vid.id)
                .maybeSingle();
              if (existing?.id) {
                await supabase
                  .from('recently_played')
                  .update({
                    duration_seconds: vid.duration_seconds || 0,
                    last_played_at: new Date().toISOString(),
                  })
                  .eq('id', existing.id);
              } else {
                await supabase.from('recently_played').insert({
                  user_id: user.id,
                  media_type: 'video',
                  video_id: vid.id,
                  duration_seconds: vid.duration_seconds || 0,
                  last_played_at: new Date().toISOString(),
                });
              }
            } catch {
              // Ignore history sync errors
            }
          })();

          const [fav, bm, fol] = await Promise.all([
            supabase
              .from('media_favorites')
              .select('id')
              .eq('user_id', user.id)
              .eq('video_id', vid.id)
              .maybeSingle(),
            supabase
              .from('bookmarks')
              .select('id')
              .eq('user_id', user.id)
              .eq('video_id', vid.id)
              .maybeSingle(),
            vid.scholar_id
              ? supabase
                  .from('scholar_followers')
                  .select('id')
                  .eq('user_id', user.id)
                  .eq('scholar_id', vid.scholar_id)
                  .maybeSingle()
              : Promise.resolve({ data: null }),
          ]);
          if (active) {
            setIsVideoFav(Boolean(fav.data));
            setIsVideoBookmarked(Boolean(bm.data));
            setIsScholarFollowed(Boolean(fol.data));
          }
        }
      }
    }
    void loadVideoDetail();
    return () => {
      active = false;
    };
  }, [selectedVideoId, user]);

  const unassignedAudios = useMemo(() => {
    const assignedIds = new Set<string>();
    books.forEach((b) => b.audios.forEach((a) => assignedIds.add(a.id)));
    const q = search.trim().toLowerCase();
    return audios.filter((a) => {
      if (assignedIds.has(a.id)) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        (a.scholar?.full_name || '').toLowerCase().includes(q)
      );
    });
  }, [audios, books, search]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.book.title.toLowerCase().includes(q) ||
        (b.book.scholar?.full_name || '').toLowerCase().includes(q) ||
        b.audios.some((a) => a.title.toLowerCase().includes(q))
    );
  }, [books, search]);

  const selectedBook = useMemo(
    () => books.find((b) => b.book.id === selectedBookId) || null,
    [books, selectedBookId]
  );

  const openPlaylist = async (pl: Playlist) => {
    setSelectedPlaylist(pl);
    try {
      const { data } = await supabase
        .from('playlist_items')
        .select('audio:audios(*, scholar:scholars(*)), video:videos(*, scholar:scholars(*))')
        .eq('playlist_id', pl.id)
        .order('position', { ascending: true });
      const rows = (data || []) as unknown as {
        audio: AudioItem | null;
        video: VideoItem | null;
      }[];
      setPlaylistAudios(
        rows
          .map((r) => r.audio)
          .filter((a): a is AudioItem => Boolean(a && a.is_published !== false))
          .map((a) => ({ ...a, scholar: a.scholar || pl.scholar || null }))
      );
      setPlaylistVideos(
        rows.map((r) => r.video).filter((v): v is VideoItem => Boolean(v && v.is_published !== false))
      );
    } catch {
      setPlaylistAudios([]);
      setPlaylistVideos([]);
    }
  };

  const toggleVideoFav = async () => {
    if (!videoDetail || !requireAuth() || !user) return;
    if (isVideoFav) {
      await supabase.from('media_favorites').delete().eq('user_id', user.id).eq('video_id', videoDetail.id);
      setIsVideoFav(false);
      setVideoDetail((v) => (v ? { ...v, likes_count: Math.max(0, v.likes_count - 1) } : v));
    } else {
      await supabase
        .from('media_favorites')
        .insert({ user_id: user.id, media_type: 'video', video_id: videoDetail.id });
      setIsVideoFav(true);
      setVideoDetail((v) => (v ? { ...v, likes_count: v.likes_count + 1 } : v));
    }
  };

  const toggleVideoBookmark = async () => {
    if (!videoDetail || !requireAuth() || !user) return;
    if (isVideoBookmarked) {
      await supabase.from('bookmarks').delete().eq('user_id', user.id).eq('video_id', videoDetail.id);
      setIsVideoBookmarked(false);
    } else {
      await supabase
        .from('bookmarks')
        .insert({ user_id: user.id, item_type: 'video', video_id: videoDetail.id });
      setIsVideoBookmarked(true);
    }
  };

  const toggleScholarFollow = async () => {
    if (!videoDetail?.scholar_id || !requireAuth() || !user) return;
    if (isScholarFollowed) {
      await supabase
        .from('scholar_followers')
        .delete()
        .eq('user_id', user.id)
        .eq('scholar_id', videoDetail.scholar_id);
      setIsScholarFollowed(false);
    } else {
      await supabase
        .from('scholar_followers')
        .insert({ user_id: user.id, scholar_id: videoDetail.scholar_id });
      setIsScholarFollowed(true);
    }
  };

  const handleShareVideo = async () => {
    if (!videoDetail) return;
    void triggerHaptic('light');
    const baseUrl = `${window.location.origin}${window.location.pathname.replace(/index\.html$/, '')}?view=videos&video=${encodeURIComponent(videoDetail.id)}`;
    const text = `${videoDetail.title}${videoDetail.scholar?.full_name ? ` — ${videoDetail.scholar.full_name}` : ''}`;
    const result = await nativeShare({ title: videoDetail.title, text, url: baseUrl });
    if (result === 'copied') {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 1800);
    }
  };

  const handleShareAudio = async (audio: AudioItem) => {
    void triggerHaptic('light');
    const baseUrl = `${window.location.origin}${window.location.pathname.replace(/index\.html$/, '')}?view=audios`;
    const text = `${audio.title}${audio.scholar?.full_name ? ` — ${audio.scholar.full_name}` : ''}`;
    const result = await nativeShare({ title: audio.title, text, url: baseUrl });
    if (result === 'copied') {
      setCopiedAudioId(audio.id);
      window.setTimeout(() => setCopiedAudioId(null), 1800);
    }
  };

  const submitVideoComment = async () => {
    if (!videoDetail || !newComment.trim() || !requireAuth() || !user) return;
    const { data } = await supabase
      .from('media_comments')
      .insert({
        media_type: 'video',
        video_id: videoDetail.id,
        user_id: user.id,
        content: newComment.trim(),
      })
      .select('id, user_id, content, created_at, author:profiles(full_name, username, avatar_url)')
      .single();
    if (data) {
      setVideoComments((prev) => [data as unknown as MediaCommentRow, ...prev]);
      setNewComment('');
    }
  };

  const postVideoComment = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitVideoComment();
  };

  const renderAudioRow = (audio: AudioItem, listQueue: AudioItem[], trackNumber?: number) => {
    const active = currentAudio?.id === audio.id && isPlaying;
    const isSavedOffline = offlineSavedIds.has(audio.id);
    const isSavingOffline = savingOfflineId === audio.id;
    const thumb = audio.scholar?.profile_image_url || audio.cover_image_url || LOGO_SRC;

    return (
      <div
        key={audio.id}
        className={`ht-card-interactive flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-[#FFFFFF] dark:bg-[#171717] p-3.5 shadow-sm ${
          active
            ? 'border-[#2563EB] dark:border-[#FFA500]'
            : 'border-[#DBEAFE] dark:border-[#333333]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {typeof trackNumber === 'number' && (
            <span className="w-6 text-center text-xs font-mono font-bold text-[#64748B] dark:text-[#BDBDBD] tabular-nums shrink-0">
              {String(trackNumber).padStart(2, '0')}
            </span>
          )}
          <button
            type="button"
            onClick={() => playAudio(audio, listQueue)}
            aria-label={t.media.play}
            className="relative h-11 w-11 shrink-0 rounded-full overflow-hidden border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] active:scale-95 transition-transform cursor-pointer"
          >
            <img src={thumb} alt={audio.scholar?.full_name || audio.title} className="h-full w-full object-cover opacity-85" />
            <span className="absolute inset-0 flex items-center justify-center bg-[#0F172A]/45 dark:bg-black/45 text-[#FFFFFF] dark:text-[#FFA500]">
              {active ? <AudioEqualizer active bars={3} /> : <Play className="h-5 w-5 fill-current ms-0.5" />}
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => playAudio(audio, listQueue)}
              className="flex items-center gap-2 w-full text-start text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              <span className="truncate">{audio.title}</span>
            </button>
            <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD]">
              {audio.scholar?.full_name || t.brandName} ·{' '}
              <span className="font-mono tabular-nums">
                {formatDuration(audio.duration_seconds)}
              </span>{' '}
              · {formatCompactCount(audio.plays_count)} plays
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isSavingOffline}
            onClick={() => {
              void triggerHaptic('light');
              if (isSavedOffline) {
                void removeAudioFromOffline(audio.id);
              } else {
                void saveAudioForOffline(audio);
              }
            }}
            title={isSavedOffline ? t.media.savedOffline : t.media.saveOffline}
            aria-label={isSavedOffline ? t.media.savedOffline : t.media.saveOffline}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border cursor-pointer transition-colors ${
              isSavedOffline
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:border-[#FFA500] dark:hover:text-[#FFA500]'
            }`}
          >
            {isSavingOffline ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isSavedOffline ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <CloudDownload className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void handleShareAudio(audio)}
            title={t.media.share}
            aria-label={t.media.share}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:border-[#FFA500] dark:hover:text-[#FFA500] cursor-pointer"
          >
            {copiedAudioId === audio.id ? (
              <Check className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              if (requireAuth()) setPlaylistTarget({ type: 'audio', id: audio.id });
            }}
            title={t.media.addToPlaylist}
            aria-label={t.media.addToPlaylist}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:border-[#FFA500] dark:hover:text-[#FFA500] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
          {audio.is_downloadable && isSafeHttpUrl(normalizeMediaUrl(audio.audio_url)) && (
            <a
              href={normalizeMediaUrl(audio.audio_url)}
              download
              target="_blank"
              rel="noreferrer"
              title={t.media.download}
              aria-label={t.media.download}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:border-[#FFA500] dark:hover:text-[#FFA500]"
            >
              <Download className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    );
  };

  // Video Detail Player Screen
  if (mode === 'videos' && selectedVideoId && videoDetail) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onSelectVideo(null)}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.media.videosTitle}</span>
        </button>

        <CustomVideoPlayer
          src={videoDetail.video_url}
          poster={videoDetail.thumbnail_url}
          resolution={videoDetail.resolution}
        />

        <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="space-y-1">
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF] break-words">
              {videoDetail.title}
            </h1>
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
              {formatCompactCount(videoDetail.views_count)} views ·{' '}
              {formatDuration(videoDetail.duration_seconds)}
            </p>
          </div>

          {videoDetail.scholar && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#333333]">
              <button
                type="button"
                onClick={() => onSelectScholar(videoDetail.scholar!.id)}
                className="flex items-center gap-3 text-start cursor-pointer"
              >
                <img
                  src={videoDetail.scholar.profile_image_url || LOGO_SRC}
                  alt={videoDetail.scholar.full_name}
                  className="h-11 w-11 rounded-full object-cover bg-[#EFF6FF] dark:bg-[#0B0B0B]"
                />
                <div>
                  <p className="flex items-center gap-1 text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    <span>{videoDetail.scholar.full_name}</span>
                    {videoDetail.scholar.is_verified && (
                      <BadgeCheck className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                    )}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                    {formatCompactCount(videoDetail.scholar.followers_count)} {t.scholars.followers}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void toggleScholarFollow()}
                className={`rounded-xl px-5 py-2 text-xs font-bold cursor-pointer ${
                  isScholarFollowed
                    ? 'border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#1D4ED8] dark:text-[#FFFFFF]'
                    : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B]'
                }`}
              >
                {isScholarFollowed ? t.scholars.following : t.scholars.follow}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#333333]">
            <button
              type="button"
              onClick={() => void toggleVideoFav()}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                isVideoFav
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                  : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD]'
              }`}
            >
              <Heart
                className={`h-4 w-4 ${isVideoFav ? 'fill-[#2563EB] dark:fill-[#FFA500]' : ''}`}
              />
              <span className="tabular-nums">{formatCompactCount(videoDetail.likes_count)}</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleVideoBookmark()}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                isVideoBookmarked
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                  : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD]'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${
                  isVideoBookmarked ? 'fill-[#2563EB] dark:fill-[#FFA500]' : ''
                }`}
              />
              <span>{isVideoBookmarked ? t.media.bookmarked : t.media.bookmark}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (requireAuth()) setPlaylistTarget({ type: 'video', id: videoDetail.id });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] dark:border-[#333333] px-3.5 py-2 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
              <span>{t.media.addToPlaylist}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShareVideo()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] dark:border-[#333333] px-3.5 py-2 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
            >
              {copiedShare ? (
                <Check className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
              ) : (
                <Share2 className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
              )}
              <span>{copiedShare ? t.media.linkCopied : t.media.share}</span>
            </button>
          </div>

          {videoDetail.description && (
            <p className="text-sm text-[#475569] dark:text-[#BDBDBD] whitespace-pre-line">
              {videoDetail.description}
            </p>
          )}
        </div>

        {/* Personal Lecture Study Notes */}
        <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              <NotebookPen className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
              <span>{t.media.studyNotes}</span>
            </span>
            <span className="text-[11px] text-[#475569] dark:text-[#BDBDBD]">
              {t.media.notesSaved}
            </span>
          </div>
          <textarea
            rows={3}
            value={videoNote}
            onChange={(e) => {
              const val = e.target.value;
              setVideoNote(val);
              try {
                localStorage.setItem(`ht_notes_video_${videoDetail.id}`, val);
              } catch {
                // ignore storage errors
              }
            }}
            placeholder={t.media.studyNotesPlaceholder}
            className="w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
          />
        </div>

        {/* Comments */}
        <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            {t.media.comments} ({videoComments.length})
          </h2>
          <form onSubmit={postVideoComment} className="flex items-end gap-2 min-w-0">
            <AutoGrowTextarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              onSubmitEnter={() => void submitVideoComment()}
              placeholder={t.media.writeComment}
              className="w-0 min-w-0 flex-1 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3.5 sm:px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{t.media.post}</span>
            </button>
          </form>

          <div className="space-y-3">
            {videoComments.map((c) => (
              <div key={c.id} className="flex gap-3 text-sm min-w-0">
                <img
                  src={c.author?.avatar_url || LOGO_SRC}
                  alt={c.author?.full_name || 'User'}
                  loading="lazy"
                  decoding="async"
                  className="h-8 w-8 rounded-full object-cover bg-[#EFF6FF] dark:bg-[#0B0B0B] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                    {c.author?.full_name || c.author?.username || 'Member'}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD] mt-0.5 break-words whitespace-pre-wrap">
                    {c.content}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {playlistTarget && (
          <AddToPlaylistModal
            mediaType={playlistTarget.type}
            mediaId={playlistTarget.id}
            onClose={() => setPlaylistTarget(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            {mode === 'audios' ? t.media.audiosTitle : t.media.videosTitle}
          </h1>
          {mode === 'audios' && (tab === 'all' || tab === 'featured') && !selectedBook && (
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">{t.media.booksSubtitle}</p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1">
        {(
          [
            {
              id: 'all',
              label: mode === 'audios' ? t.media.allAudiosLabel : t.media.allTab,
            },
            { id: 'featured', label: t.media.featuredTab },
            { id: 'playlists', label: t.media.playlistsTab },
            { id: 'recent', label: t.media.recentlyPlayedTab },
            { id: 'favorites', label: t.media.favoritesTab },
          ] as const
        ).map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => {
              if ((tb.id === 'recent' || tb.id === 'favorites') && !requireAuth()) return;
              void triggerHaptic('light');
              setTab(tb.id);
              setSelectedBookId(null);
            }}
            className={`whitespace-nowrap shrink-0 min-h-[40px] rounded-lg px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
              tab === tb.id
                ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                : 'bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD] border border-[#DBEAFE] dark:border-[#333333] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* Search & Category */}
      {tab !== 'playlists' && tab !== 'recent' && tab !== 'favorites' && !selectedBook && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] min-w-0">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#BDBDBD]" />
            <input
              type="search"
              size={1}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.home.searchPlaceholder}
              className="w-full max-w-full min-w-0 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] py-2.5 ps-10 pe-4 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none shadow-sm"
            />
          </div>

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full sm:w-auto max-w-full min-w-0 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none shadow-sm"
          >
            <option value="all">{t.media.allCategories}</option>
            {categories.map((c) => {
              const name =
                (lang === 'ha' ? c.name_ha : lang === 'ar' ? c.name_ar : c.name_en) || c.name_en;
              return (
                <option key={c.id} value={c.id}>
                  {name}
                </option>
              );
            })}
          </select>
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-[#475569] dark:text-[#BDBDBD]">Loading...</p>
      ) : tab === 'playlists' ? (
        selectedPlaylist ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setSelectedPlaylist(null)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t.media.playlistsTab}</span>
            </button>
            <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {selectedPlaylist.title}
            </h2>
            {playlistAudios.map((a, idx) => renderAudioRow(a, playlistAudios, idx + 1))}
            {playlistVideos.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectVideo(v.id)}
                className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3.5 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
              >
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {v.title}
                </span>
                <span className="shrink-0 text-xs font-mono tabular-nums text-[#475569] dark:text-[#BDBDBD]">
                  {formatDuration(v.duration_seconds)}
                </span>
              </button>
            ))}
          </div>
        ) : playlists.length === 0 ? (
          <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">No playlists available yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {playlists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => void openPlaylist(pl)}
                className="ht-card-interactive flex items-center gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
              >
                <ListMusic className="h-6 w-6 text-[#2563EB] dark:text-[#FFA500] shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    {pl.title}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                    {pl.scholar?.full_name ? `${pl.scholar.full_name} · ` : ''}
                    {pl.items_count} items
                  </p>
                </div>
              </button>
            ))}
          </div>
        )
      ) : mode === 'audios' ? (
        tab === 'recent' || tab === 'favorites' ? (
          audios.length === 0 ? (
            <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-10 text-center shadow-sm">
              <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.media.noAudios}</p>
            </div>
          ) : (
            <div className="space-y-2.5">{audios.map((a) => renderAudioRow(a, audios))}</div>
          )
        ) : selectedBook ? (
          /* Book Detail View: Shows Scholar attribution & numbered tracks inside chosen Book */
          <div className="space-y-5">
            <button
              type="button"
              onClick={() => setSelectedBookId(null)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t.scholars.backToBooks}</span>
            </button>

            <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <img
                  src={
                    selectedBook.book.scholar?.profile_image_url ||
                    selectedBook.book.cover_image_url ||
                    LOGO_SRC
                  }
                  alt={selectedBook.book.scholar?.full_name || selectedBook.book.title}
                  className="h-16 w-16 rounded-2xl object-cover border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.scholars.books}</span>
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF] break-words">
                    {selectedBook.book.title}
                  </h2>
                  {selectedBook.book.scholar && (
                    <button
                      type="button"
                      onClick={() => onSelectScholar(selectedBook.book.scholar!.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                    >
                      <span>
                        {selectedBook.book.scholar.title_prefix
                          ? `${selectedBook.book.scholar.title_prefix} `
                          : ''}
                        {selectedBook.book.scholar.full_name}
                      </span>
                      {selectedBook.book.scholar.is_verified && (
                        <BadgeCheck className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                      )}
                    </button>
                  )}
                  <p className="text-xs text-[#64748B] dark:text-[#BDBDBD] tabular-nums">
                    {selectedBook.audios.length} {t.scholars.lessonsCount}
                  </p>
                </div>
              </div>

              {selectedBook.audios.length > 0 && (
                <button
                  type="button"
                  onClick={() => playAudio(selectedBook.audios[0], selectedBook.audios)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-4 py-2.5 text-xs font-bold cursor-pointer shadow-sm"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>{t.scholars.playAll}</span>
                </button>
              )}
            </div>

            {selectedBook.audios.length === 0 ? (
              <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-8 text-center">
                <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.media.noAudios}</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedBook.audios.map((a, idx) => renderAudioRow(a, selectedBook.audios, idx + 1))}
              </div>
            )}
          </div>
        ) : filteredBooks.length === 0 && unassignedAudios.length === 0 ? (
          <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-10 text-center shadow-sm">
            <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.media.noAudios}</p>
          </div>
        ) : (
          /* Books-First Browser */
          <div className="space-y-6">
            {filteredBooks.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredBooks.map(({ book, audios: bookAudios }) => {
                  const scholar = book.scholar;
                  const artwork = scholar?.profile_image_url || book.cover_image_url || LOGO_SRC;
                  const count = bookAudios.length || book.items_count;
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => {
                        void triggerHaptic('light');
                        setSelectedBookId(book.id);
                      }}
                      className="ht-card-interactive group flex items-center gap-3.5 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm min-w-0"
                    >
                      <div className="relative h-16 w-16 shrink-0 rounded-xl overflow-hidden border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B]">
                        <img
                          src={artwork}
                          alt={scholar?.full_name || book.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#FFFFFF] line-clamp-2">
                          {book.title}
                        </h3>
                        <p className="flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] truncate">
                          <span className="truncate">
                            {scholar
                              ? `${scholar.title_prefix ? `${scholar.title_prefix} ` : ''}${scholar.full_name}`
                              : t.brandName}
                          </span>
                          {scholar?.is_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0" />}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-[#BDBDBD]">
                          {count} {t.scholars.lessonsCount}
                        </p>
                      </div>

                      <ChevronRight className="h-5 w-5 text-[#64748B] dark:text-[#BDBDBD] group-hover:text-[#2563EB] dark:group-hover:text-[#FFA500] shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}

            {unassignedAudios.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                  {t.scholars.otherAudios}
                </h2>
                <div className="space-y-2.5">
                  {unassignedAudios.map((a) => renderAudioRow(a, unassignedAudios))}
                </div>
              </div>
            )}
          </div>
        )
      ) : videos.length === 0 ? (
        <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-10 text-center shadow-sm">
          <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.media.noVideos}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((vid) => (
            <button
              key={vid.id}
              type="button"
              onClick={() => onSelectVideo(vid.id)}
              className="ht-card-interactive group overflow-hidden rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
            >
              <div className="relative aspect-video bg-[#0F172A] dark:bg-[#0B0B0B] overflow-hidden">
                <img
                  src={vid.thumbnail_url || vid.scholar?.profile_image_url || LOGO_SRC}
                  alt={vid.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform"
                />
                <span className="absolute bottom-2 end-2 rounded bg-[#0F172A]/85 dark:bg-[#0B0B0B]/85 px-1.5 py-0.5 text-[11px] font-mono tabular-nums text-[#FFFFFF]">
                  {formatDuration(vid.duration_seconds)}
                </span>
              </div>
              <div className="p-3.5 space-y-1">
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] line-clamp-2">
                  {vid.title}
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  {vid.scholar?.full_name || t.brandName} ·{' '}
                  <span className="tabular-nums">{formatCompactCount(vid.views_count)} views</span>
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {playlistTarget && (
        <AddToPlaylistModal
          mediaType={playlistTarget.type}
          mediaId={playlistTarget.id}
          onClose={() => setPlaylistTarget(null)}
        />
      )}
    </div>
  );
}
