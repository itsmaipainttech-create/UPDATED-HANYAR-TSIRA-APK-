import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Film,
  Hash,
  Headphones,
  ListMusic,
  Play,
  PlaySquare,
  Search,
} from 'lucide-react';
import type { AppRoute } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { formatCompactCount, formatDuration, supabase } from '../lib/supabase';
import type { AudioItem, Category, Playlist, Profile, ReelItem, Scholar, VideoItem } from '../types/database';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png`;

interface HashtagRow {
  id: string;
  tag: string;
  usage_count: number;
}

export function ExplorePage({
  initialQuery,
  onNavigate,
  onSelectScholar,
  onSelectVideo,
  onSelectProfile,
}: {
  initialQuery: string;
  onNavigate: (route: AppRoute) => void;
  onSelectScholar: (id: string) => void;
  onSelectVideo: (id: string) => void;
  onSelectProfile: (userId: string) => void;
}) {
  const { lang, t } = useAuth();
  const { playAudio } = usePlayer();

  const [query, setQuery] = useState(initialQuery);
  const [hashtags, setHashtags] = useState<HashtagRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [scholars, setScholars] = useState<Scholar[]>([]);
  const [audios, setAudios] = useState<AudioItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    async function runSearch() {
      setLoading(true);
      const q = query.trim();

      if (!q) {
        const [htRes, catRes, plRes] = await Promise.all([
          supabase.from('hashtags').select('*').order('usage_count', { ascending: false }).limit(16),
          supabase.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
          supabase.from('playlists').select('*').eq('is_public', true).order('items_count', { ascending: false }).limit(8),
        ]);
        if (!active) return;
        setHashtags((htRes.data as HashtagRow[]) || []);
        setCategories((catRes.data as Category[]) || []);
        setPlaylists((plRes.data as Playlist[]) || []);
        setScholars([]);
        setAudios([]);
        setVideos([]);
        setReels([]);
        setMembers([]);
        setLoading(false);
        return;
      }

      const likePattern = `%${q.replace(/^#/, '')}%`;
      const [scRes, auRes, vidRes, reelRes, profRes] = await Promise.all([
        supabase
          .from('scholars')
          .select('*')
          .eq('is_published', true)
          .or(`full_name.ilike.${likePattern},country.ilike.${likePattern}`)
          .limit(8),
        supabase
          .from('audios')
          .select('*, scholar:scholars(*)')
          .eq('is_published', true)
          .ilike('title', likePattern)
          .limit(10),
        supabase
          .from('videos')
          .select('*, scholar:scholars(*)')
          .eq('is_published', true)
          .ilike('title', likePattern)
          .limit(10),
        supabase
          .from('reels')
          .select('*, author:profiles(*)')
          .eq('status', 'published')
          .eq('visibility', 'public')
          .ilike('caption', likePattern)
          .limit(8),
        supabase
          .from('profiles')
          .select('*')
          .eq('is_suspended', false)
          .or(`full_name.ilike.${likePattern},username.ilike.${likePattern}`)
          .limit(8),
      ]);

      if (!active) return;
      setScholars((scRes.data as Scholar[]) || []);
      setAudios((auRes.data as AudioItem[]) || []);
      setVideos((vidRes.data as VideoItem[]) || []);
      setReels((reelRes.data as ReelItem[]) || []);
      setMembers((profRes.data as Profile[]) || []);
      setLoading(false);
    }

    const timer = window.setTimeout(() => void runSearch(), 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
        {t.nav.explore}
      </h1>

      <div className="relative min-w-0">
        <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#BDBDBD]" />
        <input
          type="search"
          size={1}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.home.searchPlaceholder}
          className="w-full max-w-full min-w-0 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] py-3 ps-11 pe-4 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none shadow-sm"
        />
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#475569] dark:text-[#BDBDBD]">Searching...</p>
      ) : !query.trim() ? (
        <div className="space-y-8">
          {/* Trending Hashtags */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              Trending Hashtags
            </h2>
            {hashtags.length === 0 ? (
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">No hashtags used yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {hashtags.map((ht) => (
                  <button
                    key={ht.id}
                    type="button"
                    onClick={() => setQuery(`#${ht.tag}`)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                  >
                    <Hash className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                    <span>{ht.tag}</span>
                    <span className="text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                      {formatCompactCount(ht.usage_count)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Categories */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {t.home.categories}
            </h2>
            {categories.length === 0 ? (
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">No categories published yet.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {categories.map((c) => {
                  const name =
                    (lang === 'ha' ? c.name_ha : lang === 'ar' ? c.name_ar : c.name_en) || c.name_en;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        onNavigate(
                          c.content_scope === 'video'
                            ? 'videos'
                            : c.content_scope === 'reel'
                              ? 'reels'
                              : c.content_scope === 'scholar'
                                ? 'scholars'
                                : 'audios'
                        )
                      }
                      className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                    >
                      <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">{name}</p>
                      <p className="text-xs text-[#475569] dark:text-[#BDBDBD] uppercase mt-1">
                        {c.content_scope}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Playlists */}
          {playlists.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {t.home.playlists}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onNavigate('audios')}
                    className="flex items-center gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                  >
                    <ListMusic className="h-5 w-5 text-[#2563EB] dark:text-[#FFA500] shrink-0" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {pl.title}
                      </p>
                      <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                        {pl.items_count} items
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {scholars.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                {t.nav.scholars}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 min-w-0">
                {scholars.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => onSelectScholar(sc.id)}
                    className="min-w-0 flex items-center gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                  >
                    <img
                      src={sc.profile_image_url || LOGO_SRC}
                      alt={sc.full_name}
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-12 shrink-0 rounded-xl object-cover bg-[#EFF6FF] dark:bg-[#0B0B0B]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 text-sm font-bold truncate text-[#0F172A] dark:text-[#FFFFFF]">
                        <span className="truncate">{sc.full_name}</span>
                        {sc.is_verified && (
                          <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#FFA500]" />
                        )}
                      </p>
                      <p className="text-xs text-[#475569] dark:text-[#BDBDBD] truncate">{sc.country}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {audios.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500] flex items-center gap-1.5">
                <Headphones className="h-4 w-4" />
                <span>{t.nav.audios}</span>
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {audios.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => playAudio(a, audios)}
                    className="flex items-center gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                  >
                    <span className="h-10 w-10 rounded-full bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B] flex items-center justify-center shrink-0">
                      <Play className="h-4 w-4 fill-current" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {a.title}
                      </p>
                      <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                        {a.scholar?.full_name || t.brandName} · {formatDuration(a.duration_seconds)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {videos.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500] flex items-center gap-1.5">
                <PlaySquare className="h-4 w-4" />
                <span>{t.nav.videos}</span>
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {videos.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectVideo(v.id)}
                    className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                  >
                    <p className="text-sm font-bold line-clamp-2 text-[#0F172A] dark:text-[#FFFFFF]">
                      {v.title}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#BDBDBD] mt-1 tabular-nums">
                      {v.scholar?.full_name || t.brandName} · {formatDuration(v.duration_seconds)}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {reels.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500] flex items-center gap-1.5">
                <Film className="h-4 w-4" />
                <span>{t.nav.reels}</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {reels.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onNavigate('reels')}
                    className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                  >
                    <p className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF] line-clamp-2">
                      {r.caption || t.nav.reels}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#FFA500] tabular-nums">
                      {formatCompactCount(r.likes_count)} likes
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {members.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                Community Members
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 min-w-0">
                {members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectProfile(m.id)}
                    className="min-w-0 flex items-center gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                  >
                    <img
                      src={m.avatar_url || LOGO_SRC}
                      alt={m.full_name || 'Member'}
                      loading="lazy"
                      decoding="async"
                      className="h-10 w-10 shrink-0 rounded-full object-cover bg-[#EFF6FF] dark:bg-[#0B0B0B]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {m.full_name || 'Member'}
                      </p>
                      {m.username && (
                        <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD]">
                          @{m.username}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {scholars.length === 0 &&
            audios.length === 0 &&
            videos.length === 0 &&
            reels.length === 0 &&
            members.length === 0 && (
              <p className="py-10 text-center text-sm text-[#475569] dark:text-[#BDBDBD]">
                No matching results found for “{query}”.
              </p>
            )}
        </div>
      )}
    </div>
  );
}
