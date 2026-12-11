import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  BookText,
  Check,
  ChevronRight,
  ExternalLink,
  HardDriveDownload,
  Headphones,
  Loader2,
  Play,
  PlaySquare,
  Search,
  Share2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { nativeShare, triggerHaptic } from '../lib/native';
import { formatCompactCount, formatDuration, isSafeHttpUrl, supabase } from '../lib/supabase';
import { resolveSocialVideoUrl } from '../lib/socialMedia';
import type { AudioItem, Playlist, ReelItem, Scholar, ScholarProfile, VideoItem } from '../types/database';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png`;
const PAGE_SIZE = 12;
const SCHOLARS_CACHE_KEY = 'ht_scholars_cache_v1';

function readScholarsCache(): Scholar[] {
  try {
    const raw = localStorage.getItem(SCHOLARS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as Scholar[]) : [];
  } catch {
    return [];
  }
}

interface ScholarBookWithAudios {
  book: Playlist;
  audios: AudioItem[];
}

export function ScholarsPage({
  selectedScholarId,
  onSelectScholar,
  onSelectVideo,
}: {
  selectedScholarId: string | null;
  onSelectScholar: (id: string | null) => void;
  onSelectVideo: (videoId: string) => void;
}) {
  const { lang, t, user, requireAuth } = useAuth();
  const { playAudio, offlineSavedIds, savingOfflineId, saveAudioForOffline, removeAudioFromOffline } =
    usePlayer();

  const initialCachedScholars = useMemo(() => readScholarsCache(), []);
  const [scholars, setScholars] = useState<Scholar[]>(initialCachedScholars);
  const [loading, setLoading] = useState(initialCachedScholars.length === 0);
  const [search, setSearch] = useState('');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'followers' | 'name'>('featured');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [hasMore, setHasMore] = useState(false);

  // Detail state
  const [detailScholar, setDetailScholar] = useState<Scholar | null>(null);
  const [detailProfile, setDetailProfile] = useState<ScholarProfile | null>(null);
  const [detailAudios, setDetailAudios] = useState<AudioItem[]>([]);
  const [detailBooks, setDetailBooks] = useState<ScholarBookWithAudios[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [detailVideos, setDetailVideos] = useState<VideoItem[]>([]);
  const [detailReels, setDetailReels] = useState<ReelItem[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [detailTab, setDetailTab] = useState<'audios' | 'videos' | 'reels'>('audios');
  const [detailLoading, setDetailLoading] = useState(false);
  const [showBioModal, setShowBioModal] = useState(false);
  const [copiedScholarShare, setCopiedScholarShare] = useState(false);

  useEffect(() => {
    if (selectedScholarId) return;
    let active = true;
    const isDefaultQuery = !search.trim() && languageFilter === 'all' && sortBy === 'featured' && limit === PAGE_SIZE;
    async function loadList() {
      if (!isDefaultQuery || scholars.length === 0) {
        setLoading(true);
      }
      let query = supabase.from('scholars').select('*').eq('is_published', true);

      if (search.trim()) {
        const term = `%${search.trim()}%`;
        query = query.or(`full_name.ilike.${term},country.ilike.${term}`);
      }
      if (languageFilter !== 'all') {
        query = query.contains('languages', [languageFilter]);
      }

      if (sortBy === 'featured') {
        query = query
          .order('is_featured', { ascending: false })
          .order('followers_count', { ascending: false });
      } else if (sortBy === 'followers') {
        query = query.order('followers_count', { ascending: false });
      } else {
        query = query.order('full_name', { ascending: true });
      }

      const { data } = await query.range(0, limit);
      if (!active) return;
      const rows = (data as Scholar[]) || [];
      setHasMore(rows.length > limit);
      const sliced = rows.slice(0, limit);
      setScholars(sliced);
      setLoading(false);

      if (isDefaultQuery) {
        try {
          localStorage.setItem(SCHOLARS_CACHE_KEY, JSON.stringify(sliced));
        } catch {
          // Ignore storage quota errors
        }
      }
    }
    void loadList();
    return () => {
      active = false;
    };
  }, [selectedScholarId, search, languageFilter, sortBy, limit]);

  useEffect(() => {
    if (!selectedScholarId) {
      setDetailScholar(null);
      setShowBioModal(false);
      setSelectedBookId(null);
      return;
    }
    let active = true;
    async function loadDetail() {
      setDetailLoading(true);
      setShowBioModal(false);
      setSelectedBookId(null);
      setDetailTab('audios');

      const [scRes, spRes, auRes, booksRes, vidRes, reelRes, followRes] = await Promise.all([
        supabase.from('scholars').select('*').eq('id', selectedScholarId).maybeSingle(),
        supabase.from('scholar_profiles').select('*').eq('scholar_id', selectedScholarId).maybeSingle(),
        supabase
          .from('audios')
          .select('*, scholar:scholars(*)')
          .eq('scholar_id', selectedScholarId)
          .eq('is_published', true)
          .order('published_at', { ascending: false }),
        supabase
          .from('playlists')
          .select('*')
          .eq('scholar_id', selectedScholarId)
          .eq('is_public', true)
          .in('media_type', ['audio', 'mixed'])
          .order('created_at', { ascending: false }),
        supabase
          .from('videos')
          .select('*, scholar:scholars(*)')
          .eq('scholar_id', selectedScholarId)
          .eq('is_published', true)
          .order('published_at', { ascending: false }),
        supabase
          .from('reels')
          .select('*, author:profiles(*)')
          .eq('scholar_id', selectedScholarId)
          .eq('status', 'published')
          .eq('visibility', 'public')
          .order('created_at', { ascending: false }),
        user
          ? supabase
              .from('scholar_followers')
              .select('id')
              .eq('scholar_id', selectedScholarId)
              .eq('user_id', user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      const loadedScholar = (scRes.data as Scholar) || null;
      const books = (booksRes.data as Playlist[]) || [];
      let groupedBooks: ScholarBookWithAudios[] = [];

      if (books.length > 0) {
        const bookIds = books.map((b) => b.id);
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

        groupedBooks = books.map((book) => ({
          book,
          audios: rows
            .filter((r) => r.playlist_id === book.id && r.audio && r.audio.is_published)
            .map((r) => ({
              ...(r.audio as AudioItem),
              scholar: (r.audio as AudioItem).scholar || loadedScholar || undefined,
            })),
        }));
      }

      if (!active) return;
      const loadedAudios = ((auRes.data as AudioItem[]) || []).map((a) => ({
        ...a,
        scholar: a.scholar || loadedScholar || undefined,
      }));
      const loadedVideos = (vidRes.data as VideoItem[]) || [];
      const loadedReels = (reelRes.data as ReelItem[]) || [];
      setDetailScholar(loadedScholar);
      setDetailProfile((spRes.data as ScholarProfile) || null);
      setDetailAudios(loadedAudios);
      setDetailBooks(groupedBooks);
      setDetailVideos(loadedVideos);
      setDetailReels(loadedReels);
      setIsFollowing(Boolean(followRes.data));
      setDetailTab('audios');
      setDetailLoading(false);
    }
    void loadDetail();
    return () => {
      active = false;
    };
  }, [selectedScholarId, user]);

  const unassignedAudios = useMemo(() => {
    const inBooks = new Set<string>();
    detailBooks.forEach((b) => b.audios.forEach((a) => inBooks.add(a.id)));
    return detailAudios.filter((a) => !inBooks.has(a.id));
  }, [detailAudios, detailBooks]);

  const activeBookEntry = useMemo(
    () => detailBooks.find((b) => b.book.id === selectedBookId) || null,
    [detailBooks, selectedBookId]
  );

  const toggleFollowScholar = async () => {
    if (!detailScholar || !requireAuth() || !user) return;
    if (isFollowing) {
      await supabase
        .from('scholar_followers')
        .delete()
        .eq('scholar_id', detailScholar.id)
        .eq('user_id', user.id);
      setIsFollowing(false);
      setDetailScholar((prev) =>
        prev ? { ...prev, followers_count: Math.max(0, prev.followers_count - 1) } : prev
      );
    } else {
      await supabase.from('scholar_followers').insert({
        scholar_id: detailScholar.id,
        user_id: user.id,
      });
      setIsFollowing(true);
      setDetailScholar((prev) =>
        prev ? { ...prev, followers_count: prev.followers_count + 1 } : prev
      );
    }
  };

  if (selectedScholarId) {
    if (detailLoading) {
      return (
        <div className="space-y-4">
          <div className="h-64 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] animate-pulse" />
          <div className="h-24 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] animate-pulse" />
        </div>
      );
    }
    if (!detailScholar) {
      return (
        <div className="py-12 text-center space-y-4">
          <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.scholars.noScholars}</p>
          <button
            type="button"
            onClick={() => onSelectScholar(null)}
            className="rounded-xl bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B] px-4 py-2 text-xs font-bold cursor-pointer"
          >
            {t.scholars.backToScholars}
          </button>
        </div>
      );
    }

    const localizedBio =
      (lang === 'ha'
        ? detailScholar.biography_ha
        : lang === 'ar'
          ? detailScholar.biography_ar
          : detailScholar.biography) ||
      detailScholar.biography ||
      detailScholar.biography_ha ||
      detailScholar.short_description;

    const localizedQuote = detailProfile
      ? (lang === 'ha'
          ? detailProfile.featured_quote_ha
          : lang === 'ar'
            ? detailProfile.featured_quote_ar
            : detailProfile.featured_quote) || detailProfile.featured_quote
      : null;

    const getBookTitle = (book: Playlist) =>
      (lang === 'ha' ? book.title_ha : lang === 'ar' ? book.title_ar : book.title) || book.title;

    const fullScholarName = `${detailScholar.title_prefix ? `${detailScholar.title_prefix} ` : ''}${detailScholar.full_name}`;

    const handleShareScholar = async () => {
      void triggerHaptic('light');
      const baseUrl = `${window.location.origin}${window.location.pathname.replace(/index\.html$/, '')}?scholar=${encodeURIComponent(detailScholar.id)}`;
      const res = await nativeShare({
        title: fullScholarName,
        text: localizedBio ? `${fullScholarName} — ${localizedBio.slice(0, 120)}` : fullScholarName,
        url: baseUrl,
      });
      if (res === 'copied') {
        setCopiedScholarShare(true);
        window.setTimeout(() => setCopiedScholarShare(false), 1800);
      }
    };

    const metaParts = [
      detailScholar.country || 'Islamic Scholar',
      detailScholar.languages?.length
        ? detailScholar.languages.map((l) => l.toUpperCase()).join(' / ')
        : null,
    ].filter(Boolean);

    return (
      <div className="space-y-6 min-w-0">
        <button
          type="button"
          onClick={() => onSelectScholar(null)}
          className="inline-flex min-h-[40px] items-center gap-2 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.scholars.backToScholars}</span>
        </button>

        {/* Redesigned Clean Scholar Header Card (No text overlap, Biography hidden behind button) */}
        <div className="overflow-hidden rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] shadow-sm">
          <div className="relative h-32 sm:h-44 w-full bg-[#1D4ED8] dark:bg-[#141414]">
            {detailScholar.banner_image_url && (
              <img
                src={detailScholar.banner_image_url}
                alt={detailScholar.full_name}
                decoding="async"
                className="h-full w-full object-cover opacity-80"
              />
            )}
            <div className="absolute inset-0 bg-black/25" />
          </div>

          <div className="px-4 sm:px-6 pb-5 sm:pb-6">
            {/* Avatar anchored on its own row so it never squeezes the name */}
            <div className="-mt-12 sm:-mt-14 flex justify-center sm:justify-start">
              <img
                src={detailScholar.profile_image_url || LOGO_SRC}
                alt={detailScholar.full_name}
                decoding="async"
                className="relative z-10 h-24 w-24 sm:h-28 sm:w-28 rounded-2xl border-4 border-[#FFFFFF] dark:border-[#171717] bg-[#EFF6FF] dark:bg-[#0B0B0B] object-cover shadow-md"
              />
            </div>

            {/* Full-width Name & Metadata */}
            <div className="mt-3 text-center sm:text-start space-y-1.5 min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF] text-balance break-words leading-snug">
                <span>{fullScholarName}</span>
                {detailScholar.is_verified && (
                  <BadgeCheck className="inline-block h-5 w-5 ms-1.5 -mt-0.5 text-[#2563EB] dark:text-[#FFA500] shrink-0" />
                )}
              </h1>
              <p className="text-xs font-medium text-[#475569] dark:text-[#BDBDBD]">
                {metaParts.join(' · ')}
              </p>
            </div>

            {/* 3-Column Tabular Stats Strip */}
            <div className="mt-4 grid grid-cols-3 divide-x rtl:divide-x-reverse divide-[#E2E8F0] dark:divide-[#2A2A2A] rounded-xl border border-[#DBEAFE] dark:border-[#2A2A2A] bg-[#F8FAFC] dark:bg-[#0B0B0B] py-2.5 text-center tabular-nums">
              <div className="px-2">
                <p className="text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {formatCompactCount(detailScholar.followers_count)}
                </p>
                <p className="text-[11px] font-medium text-[#475569] dark:text-[#BDBDBD]">
                  {t.scholars.followers}
                </p>
              </div>
              <div className="px-2">
                <p className="text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {detailBooks.length}
                </p>
                <p className="text-[11px] font-medium text-[#475569] dark:text-[#BDBDBD]">
                  {t.scholars.books}
                </p>
              </div>
              <div className="px-2">
                <p className="text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {detailAudios.length}
                </p>
                <p className="text-[11px] font-medium text-[#475569] dark:text-[#BDBDBD]">
                  {t.scholars.audios}
                </p>
              </div>
            </div>

            {/* Action Buttons: Follow, Biography (Button-Gated!), Share */}
            <div className="mt-4 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void toggleFollowScholar()}
                className={`col-span-2 sm:col-span-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
                  isFollowing
                    ? 'border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#1D4ED8] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                    : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B]'
                }`}
              >
                {isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                <span>{isFollowing ? t.scholars.following : t.scholars.follow}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowBioModal(true)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-4 py-2.5 text-xs font-bold text-[#1D4ED8] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer transition-colors"
              >
                <BookText className="h-4 w-4 shrink-0" />
                <span>{t.scholars.biography}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleShareScholar()}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-4 py-2.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer transition-colors"
              >
                {copiedScholarShare ? (
                  <Check className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                ) : (
                  <Share2 className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
                )}
                <span>{copiedScholarShare ? t.scholars.linkCopied : t.scholars.shareScholar}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Scholar Media Tabs (Biography intentionally lives behind the Biography button) */}
        <div className="flex overflow-x-auto no-scrollbar gap-2 border-b border-[#E2E8F0] dark:border-[#333333] pb-3">
          {(
            [
              {
                id: 'audios',
                label:
                  detailBooks.length > 0
                    ? `${t.scholars.books} & ${t.scholars.audios} (${detailAudios.length})`
                    : `${t.scholars.audios} (${detailAudios.length})`,
              },
              { id: 'videos', label: `${t.scholars.videos} (${detailVideos.length})` },
              { id: 'reels', label: `${t.scholars.reels} (${detailReels.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setDetailTab(tab.id);
                if (tab.id !== 'audios') setSelectedBookId(null);
              }}
              className={`whitespace-nowrap shrink-0 min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
                detailTab === tab.id
                  ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                  : 'bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD] border border-[#DBEAFE] dark:border-[#333333] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Audios Organized Under Books (Littattafai) */}
        {detailTab === 'audios' && (
          <div className="space-y-5">
            {activeBookEntry ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 shadow-sm">
                  <div className="space-y-1 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setSelectedBookId(null)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] hover:underline cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{t.scholars.backToBooks}</span>
                    </button>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF] break-words">
                      {getBookTitle(activeBookEntry.book)}
                    </h2>
                    <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                      {activeBookEntry.audios.length} {t.scholars.lessonsCount}
                    </p>
                  </div>
                  {activeBookEntry.audios.length > 0 && (
                    <button
                      type="button"
                      onClick={() => playAudio(activeBookEntry.audios[0], activeBookEntry.audios)}
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-4 py-2.5 text-xs font-bold cursor-pointer shrink-0"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>{t.scholars.playAll}</span>
                    </button>
                  )}
                </div>

                {activeBookEntry.audios.length === 0 ? (
                  <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.media.noAudios}</p>
                ) : (
                  <div className="space-y-2.5">
                    {activeBookEntry.audios.map((audio, index) => {
                      const isSaved = offlineSavedIds.has(audio.id);
                      const isSaving = savingOfflineId === audio.id;
                      return (
                        <div
                          key={audio.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 sm:p-3.5 shadow-sm"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span className="w-6 text-center text-xs font-mono font-bold text-[#64748B] dark:text-[#9E9E9E] tabular-nums shrink-0">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <button
                              type="button"
                              onClick={() => playAudio(audio, activeBookEntry.audios)}
                              aria-label={audio.title}
                              className="h-11 w-11 shrink-0 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] flex items-center justify-center cursor-pointer"
                            >
                              <Play className="h-4 w-4 fill-current ms-0.5" />
                            </button>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                                {audio.title}
                              </p>
                              <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                                {formatDuration(audio.duration_seconds)} ·{' '}
                                {formatCompactCount(audio.plays_count)} plays
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              void (isSaved
                                ? removeAudioFromOffline(audio.id)
                                : saveAudioForOffline(audio))
                            }
                            aria-label={isSaved ? t.media.savedOffline : t.media.saveOffline}
                            className={`h-10 w-10 shrink-0 rounded-xl border flex items-center justify-center cursor-pointer ${
                              isSaved
                                ? 'border-[#2563EB] dark:border-[#FFA500] bg-[#EFF6FF] dark:bg-[#FFA500]/15 text-[#2563EB] dark:text-[#FFA500]'
                                : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500]'
                            }`}
                          >
                            {isSaving ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : isSaved ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <HardDriveDownload className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : detailBooks.length > 0 ? (
              <>
                <div className="space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                    {t.scholars.allBooks}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {detailBooks.map(({ book, audios }) => (
                      <div
                        key={book.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedBookId(book.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedBookId(book.id);
                          }
                        }}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 hover:border-[#2563EB] dark:hover:border-[#FFA500] transition-colors cursor-pointer shadow-sm"
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <div className="h-12 w-12 rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center shrink-0">
                            <BookOpen className="h-5 w-5 text-[#2563EB] dark:text-[#FFA500]" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] line-clamp-2 break-words">
                              {getBookTitle(book)}
                            </p>
                            <p className="mt-0.5 text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                              {audios.length} {t.scholars.lessonsCount}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {audios.length > 0 && (
                            <button
                              type="button"
                              aria-label={t.scholars.playAll}
                              onClick={(e) => {
                                e.stopPropagation();
                                playAudio(audios[0], audios);
                              }}
                              className="h-10 w-10 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] flex items-center justify-center cursor-pointer"
                            >
                              <Play className="h-4 w-4 fill-current ms-0.5" />
                            </button>
                          )}
                          <ChevronRight className="h-4 w-4 text-[#64748B] dark:text-[#BDBDBD]" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {unassignedAudios.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#475569] dark:text-[#BDBDBD]">
                      {t.scholars.otherAudios} ({unassignedAudios.length})
                    </h2>
                    {unassignedAudios.map((audio) => {
                      const isSaved = offlineSavedIds.has(audio.id);
                      const isSaving = savingOfflineId === audio.id;
                      return (
                        <div
                          key={audio.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 sm:p-3.5 shadow-sm"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => playAudio(audio, unassignedAudios)}
                              aria-label={audio.title}
                              className="h-11 w-11 shrink-0 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] flex items-center justify-center cursor-pointer"
                            >
                              <Play className="h-4 w-4 fill-current ms-0.5" />
                            </button>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                                {audio.title}
                              </p>
                              <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                                {formatDuration(audio.duration_seconds)} ·{' '}
                                {formatCompactCount(audio.plays_count)} plays
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              void (isSaved
                                ? removeAudioFromOffline(audio.id)
                                : saveAudioForOffline(audio))
                            }
                            aria-label={isSaved ? t.media.savedOffline : t.media.saveOffline}
                            className={`h-10 w-10 shrink-0 rounded-xl border flex items-center justify-center cursor-pointer ${
                              isSaved
                                ? 'border-[#2563EB] dark:border-[#FFA500] bg-[#EFF6FF] dark:bg-[#FFA500]/15 text-[#2563EB] dark:text-[#FFA500]'
                                : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500]'
                            }`}
                          >
                            {isSaving ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : isSaved ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <HardDriveDownload className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : detailAudios.length === 0 ? (
              <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-8 text-center">
                <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.scholars.noBooks}</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {detailAudios.map((audio) => {
                  const isSaved = offlineSavedIds.has(audio.id);
                  const isSaving = savingOfflineId === audio.id;
                  return (
                    <div
                      key={audio.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 sm:p-3.5 shadow-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => playAudio(audio, detailAudios)}
                          aria-label={audio.title}
                          className="h-11 w-11 shrink-0 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] flex items-center justify-center cursor-pointer"
                        >
                          <Play className="h-4 w-4 fill-current ms-0.5" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                            {audio.title}
                          </p>
                          <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                            {formatDuration(audio.duration_seconds)} ·{' '}
                            {formatCompactCount(audio.plays_count)} plays
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void (isSaved
                            ? removeAudioFromOffline(audio.id)
                            : saveAudioForOffline(audio))
                        }
                        aria-label={isSaved ? t.media.savedOffline : t.media.saveOffline}
                        className={`h-10 w-10 shrink-0 rounded-xl border flex items-center justify-center cursor-pointer ${
                          isSaved
                            ? 'border-[#2563EB] dark:border-[#FFA500] bg-[#EFF6FF] dark:bg-[#FFA500]/15 text-[#2563EB] dark:text-[#FFA500]'
                            : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500]'
                        }`}
                      >
                        {isSaving ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : isSaved ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <HardDriveDownload className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {detailTab === 'videos' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {detailVideos.length === 0 ? (
              <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.media.noVideos}</p>
            ) : (
              detailVideos.map((vid) => (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => onSelectVideo(vid.id)}
                  className="overflow-hidden rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                >
                  <div className="relative aspect-video bg-[#0F172A] dark:bg-[#0B0B0B]">
                    <img
                      src={vid.thumbnail_url || detailScholar.profile_image_url || LOGO_SRC}
                      alt={vid.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-2 end-2 rounded bg-[#0F172A]/85 dark:bg-[#0B0B0B]/85 px-1.5 py-0.5 text-[11px] font-mono tabular-nums text-[#FFFFFF]">
                      {formatDuration(vid.duration_seconds)}
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] line-clamp-2">
                      {vid.title}
                    </p>
                    <p className="mt-1 text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                      {formatCompactCount(vid.views_count)} views
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {detailTab === 'reels' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {detailReels.length === 0 ? (
              <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.reels.noReels}</p>
            ) : (
              detailReels.map((reel) => {
                const resolved = resolveSocialVideoUrl(reel.video_url);
                return (
                  <div
                    key={reel.id}
                    className="relative aspect-[9/16] overflow-hidden rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#0F172A] dark:bg-[#0B0B0B]"
                  >
                    {resolved.kind === 'direct' ? (
                      <video
                        src={resolved.src}
                        poster={reel.thumbnail_url || undefined}
                        controls
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                    ) : resolved.kind === 'iframe' ? (
                      <>
                        <iframe
                          src={resolved.embedUrl}
                          title={reel.caption || `${resolved.platform} Reel`}
                          loading="lazy"
                          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                          allowFullScreen
                          className="h-full w-full border-0"
                        />
                        {isSafeHttpUrl(resolved.originalUrl) && (
                          <a
                            href={resolved.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute top-2 start-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-[10px] font-bold text-white hover:bg-black/90"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>{resolved.platform}</span>
                          </a>
                        )}
                      </>
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center gap-2.5 p-3 text-center">
                        {reel.thumbnail_url && (
                          <img
                            src={reel.thumbnail_url}
                            alt={reel.caption || 'Reel'}
                            className="absolute inset-0 h-full w-full object-cover opacity-35"
                          />
                        )}
                        <div className="relative z-10 flex flex-col items-center gap-2">
                          <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {resolved.platform}
                          </span>
                          {reel.caption && (
                            <p className="text-xs font-semibold text-white line-clamp-2">{reel.caption}</p>
                          )}
                          {isSafeHttpUrl(resolved.originalUrl) && (
                            <a
                              href={resolved.originalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFA500] px-3 py-1.5 text-xs font-bold text-[#0B0B0B]"
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                              <span>Watch</span>
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Biography Modal — ONLY opened when user clicks the Biography button */}
        {showBioModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 ht-fade-in"
            onClick={() => setShowBioModal(false)}
          >
            <div
              className="ht-modal-in w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 sm:p-6 space-y-4 shadow-md"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#333333] pb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={detailScholar.profile_image_url || LOGO_SRC}
                    alt={detailScholar.full_name}
                    className="h-11 w-11 rounded-xl object-cover border border-[#DBEAFE] dark:border-[#333333] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                      {t.scholars.biography}
                    </p>
                    <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                      {fullScholarName}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBioModal(false)}
                  aria-label={t.scholars.close}
                  className="h-10 w-10 rounded-xl border border-[#DBEAFE] dark:border-[#333333] flex items-center justify-center text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] shrink-0 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {localizedQuote && (
                <blockquote className="rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] p-4 text-sm italic text-[#1D4ED8] dark:text-[#FFA500]">
                  “{localizedQuote}”
                </blockquote>
              )}

              <p className="whitespace-pre-line text-sm leading-relaxed text-[#0F172A] dark:text-[#E5E5E5]">
                {localizedBio || 'No biography available yet.'}
              </p>

              {detailProfile && (
                <div className="grid gap-3 pt-4 border-t border-[#E2E8F0] dark:border-[#333333] sm:grid-cols-2 text-xs text-[#475569] dark:text-[#BDBDBD]">
                  {detailProfile.institution && (
                    <p>
                      <strong className="text-[#0F172A] dark:text-[#FFFFFF]">Institution:</strong>{' '}
                      {detailProfile.institution}
                    </p>
                  )}
                  {detailProfile.specializations?.length > 0 && (
                    <p>
                      <strong className="text-[#0F172A] dark:text-[#FFFFFF]">
                        Specializations:
                      </strong>{' '}
                      {detailProfile.specializations.join(' · ')}
                    </p>
                  )}
                  {detailProfile.website_url && isSafeHttpUrl(detailProfile.website_url) && (
                    <a
                      href={detailProfile.website_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#FFA500] hover:underline"
                    >
                      <span>Official Website</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowBioModal(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#2563EB] dark:bg-[#FFA500] py-2.5 text-xs font-bold text-[#FFFFFF] dark:text-[#0B0B0B] hover:bg-[#1D4ED8] dark:hover:bg-[#F28C00] cursor-pointer"
              >
                {t.scholars.close}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
          {t.scholars.title}
        </h1>
        <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.scholars.subtitle}</p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto] min-w-0">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#BDBDBD]" />
          <input
            type="search"
            size={1}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.scholars.searchPlaceholder}
            className="w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] py-2.5 ps-10 pe-4 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none shadow-sm"
          />
        </div>

        <select
          value={languageFilter}
          onChange={(e) => setLanguageFilter(e.target.value)}
          className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none shadow-sm"
        >
          <option value="all">{t.scholars.allLanguages}</option>
          <option value="ha">Hausa</option>
          <option value="en">English</option>
          <option value="ar">Arabic</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'featured' | 'followers' | 'name')}
          className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none shadow-sm"
        >
          <option value="featured">{t.scholars.sortFeatured}</option>
          <option value="followers">{t.scholars.sortFollowers}</option>
          <option value="name">{t.scholars.sortName}</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-56 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] animate-pulse"
            />
          ))}
        </div>
      ) : scholars.length === 0 ? (
        <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-10 text-center shadow-sm">
          <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.scholars.noScholars}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {scholars.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSelectScholar(sc.id)}
                className="ht-card-interactive flex flex-col rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm min-w-0"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={sc.profile_image_url || LOGO_SRC}
                    alt={sc.full_name}
                    loading="lazy"
                    decoding="async"
                    className="h-16 w-16 rounded-xl object-cover bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="flex items-center gap-1 text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      <span className="truncate">
                        {sc.title_prefix ? `${sc.title_prefix} ` : ''}
                        {sc.full_name}
                      </span>
                      {sc.is_verified && (
                        <BadgeCheck className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#FFA500]" />
                      )}
                    </h2>
                    <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                      {sc.country || 'Scholar'}
                    </p>
                  </div>
                </div>
                <div className="mt-auto pt-4 flex items-center gap-3 text-[11px] font-mono tabular-nums text-[#475569] dark:text-[#BDBDBD]">
                  <span className="inline-flex items-center gap-1">
                    <Headphones className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                    {sc.audios_count}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <PlaySquare className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                    {sc.videos_count}
                  </span>
                  <span className="ms-auto">
                    {formatCompactCount(sc.followers_count)} {t.scholars.followers}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
                className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-6 py-2.5 text-xs font-bold text-[#2563EB] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
              >
                Load More
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
