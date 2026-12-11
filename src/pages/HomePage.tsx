import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Film,
  Flame,
  Headphones,
  HelpCircle,
  Image as ImageIcon,
  ListMusic,
  Pause,
  Play,
  PlaySquare,
  Search,
  Share2,
  Shield,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import type { AppRoute } from '../components/Layout';
import { AudioEqualizer } from '../components/MediaPlayers';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { QuotePosterModal, type QuotePosterSeed } from '../components/QuotePosterModal';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import {
  getTodaysSunnahChallenge,
  isTodaysSunnahCompleted,
  toggleTodaysSunnahCompleted,
} from '../lib/communityTools';
import {
  CUSTOM_REMINDERS_SETTINGS_KEY,
  type DailyReminder,
  getDefaultReminderIndex,
  mergeDailyReminders,
  normalizeCustomRemindersList,
  readCachedCustomReminders,
  writeCachedCustomReminders,
} from '../data/dailyReminders';
import {
  type DailyIbadahSnapshot,
  getDailyIbadahSnapshot,
  setSavedDhikrGoal,
} from '../lib/ibadahTracker';
import { nativeShare, triggerHaptic } from '../lib/native';
import {
  calculatePrayerSchedule,
  formatCountdownHMS,
  getHijriDateFormatted,
  getSavedPrayerLocation,
  loadPrayerTimeSettings,
  type PrayerTimeSettings,
  readCachedPrayerTimeSettings,
} from '../lib/prayerTimes';
import { formatCompactCount, formatDuration, isSafeHttpUrl, supabase } from '../lib/supabase';
import { resolveSocialVideoUrl } from '../lib/socialMedia';
import type {
  Announcement,
  AudioItem,
  Category,
  HomepageBanner,
  Playlist,
  ReelItem,
  Scholar,
  VideoItem,
} from '../types/database';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/file_000000001f8881f481ee4fc1ec94dfdd_a63df264.png`;
const HOME_CACHE_KEY = 'ht_home_feed_cache_v1';

interface HomeFeedCache {
  banners: HomepageBanner[];
  slideIntervalSec: number;
  announcements: Announcement[];
  categories: Category[];
  scholars: Scholar[];
  audios: AudioItem[];
  videos: VideoItem[];
  reels: ReelItem[];
  playlists: Playlist[];
}

function readHomeCache(): HomeFeedCache | null {
  try {
    const raw = localStorage.getItem(HOME_CACHE_KEY) || sessionStorage.getItem(HOME_CACHE_KEY);
    return raw ? (JSON.parse(raw) as HomeFeedCache) : null;
  } catch {
    return null;
  }
}

export function HomePage({
  onNavigate,
  onOpenAdhkarTab,
  onOpenInvite,
  onSelectScholar,
  onSelectVideo,
  onGlobalSearch,
}: {
  onNavigate: (route: AppRoute) => void;
  onOpenAdhkarTab?: (
    tab: 'tasbih' | 'duas' | 'prayer' | 'calendar' | 'tools' | 'quiz' | 'asma'
  ) => void;
  onOpenInvite?: () => void;
  onSelectScholar: (scholarId: string) => void;
  onSelectVideo: (videoId: string) => void;
  onGlobalSearch: (query: string) => void;
}) {
  const { lang, t, isAdmin } = useAuth();
  const { playAudio, currentAudio, isPlaying, togglePlay, setIsFullPlayerOpen } = usePlayer();
  const initialCache = readHomeCache();

  const [loading, setLoading] = useState(!initialCache);
  const [searchTerm, setSearchTerm] = useState('');
  const [banners, setBanners] = useState<HomepageBanner[]>(initialCache?.banners || []);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [slideIntervalSec, setSlideIntervalSec] = useState(initialCache?.slideIntervalSec || 5);
  const [announcements, setAnnouncements] = useState<Announcement[]>(initialCache?.announcements || []);
  const [categories, setCategories] = useState<Category[]>(initialCache?.categories || []);
  const [scholars, setScholars] = useState<Scholar[]>(initialCache?.scholars || []);
  const [audios, setAudios] = useState<AudioItem[]>(initialCache?.audios || []);
  const [videos, setVideos] = useState<VideoItem[]>(initialCache?.videos || []);
  const [reels, setReels] = useState<ReelItem[]>(initialCache?.reels || []);
  const [playlists, setPlaylists] = useState<Playlist[]>(initialCache?.playlists || []);
  const [remindersList, setRemindersList] = useState<DailyReminder[]>(() =>
    mergeDailyReminders(readCachedCustomReminders())
  );
  const [reminderIdx, setReminderIdx] = useState<number>(() =>
    getDefaultReminderIndex(mergeDailyReminders(readCachedCustomReminders()))
  );
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [posterSeed, setPosterSeed] = useState<QuotePosterSeed | null>(null);
  const [sunnahDone, setSunnahDone] = useState(() => isTodaysSunnahCompleted());
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [prayerSettings, setPrayerSettings] = useState<PrayerTimeSettings>(() =>
    readCachedPrayerTimeSettings()
  );
  const [ibadahStats, setIbadahStats] = useState<DailyIbadahSnapshot>(() =>
    getDailyIbadahSnapshot()
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    void loadPrayerTimeSettings().then((loaded) => {
      if (active) setPrayerSettings(loaded);
    });
    const refreshPrayer = () => setPrayerSettings(readCachedPrayerTimeSettings());
    window.addEventListener('ht-prayer-settings-updated', refreshPrayer);
    window.addEventListener('ht-prayer-location-updated', refreshPrayer);
    return () => {
      active = false;
      window.removeEventListener('ht-prayer-settings-updated', refreshPrayer);
      window.removeEventListener('ht-prayer-location-updated', refreshPrayer);
    };
  }, []);

  useEffect(() => {
    const refreshStats = () => setIbadahStats(getDailyIbadahSnapshot());
    window.addEventListener('ht-ibadah-updated', refreshStats);
    window.addEventListener('storage', refreshStats);
    return () => {
      window.removeEventListener('ht-ibadah-updated', refreshStats);
      window.removeEventListener('storage', refreshStats);
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      const [
        bannerRes,
        intervalRes,
        customRemRes,
        annRes,
        catRes,
        scholarRes,
        audioRes,
        videoRes,
        reelRes,
        playlistRes,
      ] = await Promise.all([
        supabase
          .from('homepage_banners')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true })
          .limit(20),
        supabase
          .from('application_settings')
          .select('value')
          .eq('key', 'hero_slide_interval_seconds')
          .maybeSingle(),
        supabase
          .from('application_settings')
          .select('value')
          .eq('key', CUSTOM_REMINDERS_SETTINGS_KEY)
          .maybeSingle(),
        supabase
          .from('announcements')
          .select('*')
          .eq('is_active', true)
          .order('is_pinned', { ascending: false })
          .order('starts_at', { ascending: false })
          .limit(3),
        supabase
          .from('categories')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true })
          .limit(8),
        supabase
          .from('scholars')
          .select('*')
          .eq('is_published', true)
          .order('is_featured', { ascending: false })
          .order('followers_count', { ascending: false })
          .limit(8),
        supabase
          .from('audios')
          .select('*, scholar:scholars(*)')
          .eq('is_published', true)
          .order('is_featured', { ascending: false })
          .order('published_at', { ascending: false })
          .limit(6),
        supabase
          .from('videos')
          .select('*, scholar:scholars(*)')
          .eq('is_published', true)
          .order('is_featured', { ascending: false })
          .order('published_at', { ascending: false })
          .limit(6),
        supabase
          .from('reels')
          .select('*, author:profiles(*)')
          .eq('status', 'published')
          .eq('visibility', 'public')
          .order('is_featured', { ascending: false })
          .order('likes_count', { ascending: false })
          .limit(6),
        supabase
          .from('playlists')
          .select('*')
          .eq('is_public', true)
          .order('is_featured', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(6),
      ]);

      if (!active) return;
      const loadedBanners = (bannerRes.data as HomepageBanner[]) || [];
      setBanners(loadedBanners);
      setBannerIdx(0);
      const rawInterval = Number(intervalRes.data?.value);
      const nextInterval =
        Number.isFinite(rawInterval) && rawInterval >= 2 && rawInterval <= 60 ? rawInterval : 5;
      setSlideIntervalSec(nextInterval);

      if (customRemRes.data) {
        const customList = normalizeCustomRemindersList(customRemRes.data.value);
        writeCachedCustomReminders(customList);
        const mergedReminders = mergeDailyReminders(customList);
        setRemindersList(mergedReminders);
        setReminderIdx(getDefaultReminderIndex(mergedReminders));
      }

      const nextAnn = (annRes.data as Announcement[]) || [];
      const nextCat = (catRes.data as Category[]) || [];
      const nextScholars = (scholarRes.data as Scholar[]) || [];
      const nextAudios = (audioRes.data as AudioItem[]) || [];
      const nextVideos = (videoRes.data as VideoItem[]) || [];
      const nextReels = (reelRes.data as ReelItem[]) || [];
      const nextPlaylists = (playlistRes.data as Playlist[]) || [];

      setAnnouncements(nextAnn);
      setCategories(nextCat);
      setScholars(nextScholars);
      setAudios(nextAudios);
      setVideos(nextVideos);
      setReels(nextReels);
      setPlaylists(nextPlaylists);
      setLoading(false);

      try {
        const snapshot: HomeFeedCache = {
          banners: loadedBanners,
          slideIntervalSec: nextInterval,
          announcements: nextAnn,
          categories: nextCat,
          scholars: nextScholars,
          audios: nextAudios,
          videos: nextVideos,
          reels: nextReels,
          playlists: nextPlaylists,
        };
        localStorage.setItem(HOME_CACHE_KEY, JSON.stringify(snapshot));
      } catch {
        // Ignore storage quota issues
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (banners.length <= 1) return;
    const ms = Math.max(2000, slideIntervalSec * 1000);
    const timer = window.setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % banners.length);
    }, ms);
    return () => window.clearInterval(timer);
  }, [banners.length, slideIntervalSec]);

  const activeBanner = banners[bannerIdx] || null;
  const isCustomSlideHeadline =
    Boolean(activeBanner?.title_en) &&
    activeBanner?.title_en.trim().toLowerCase() !== 'hero slide';

  const localizedBannerTitle = activeBanner
    ? (lang === 'ha'
        ? activeBanner.title_ha
        : lang === 'ar'
          ? activeBanner.title_ar
          : activeBanner.title_en) || activeBanner.title_en
    : t.home.welcomeHeadline;

  const localizedBannerSub = activeBanner
    ? (lang === 'ha'
        ? activeBanner.subtitle_ha
        : lang === 'ar'
          ? activeBanner.subtitle_ar
          : activeBanner.subtitle_en) || activeBanner.subtitle_en
    : t.home.welcomeSub;

  const localizedBannerCta = activeBanner
    ? (lang === 'ha'
        ? activeBanner.cta_label_ha
        : lang === 'ar'
          ? activeBanner.cta_label_ar
          : activeBanner.cta_label_en) ||
      activeBanner.cta_label_en ||
      t.home.watchNow
    : t.home.watchNow;

  const handleBannerAction = () => {
    if (!activeBanner) {
      onNavigate('videos');
      return;
    }
    if (activeBanner.target_type === 'scholar' && activeBanner.target_id) {
      onSelectScholar(activeBanner.target_id);
    } else if (activeBanner.target_type === 'video' && activeBanner.target_id) {
      onSelectVideo(activeBanner.target_id);
    } else if (activeBanner.target_type === 'reel') {
      onNavigate('reels');
    } else if (activeBanner.target_type === 'audio') {
      onNavigate('audios');
    } else if (activeBanner.target_type === 'playlist') {
      onNavigate('explore');
    } else if (activeBanner.cta_url && isSafeHttpUrl(activeBanner.cta_url)) {
      window.location.assign(activeBanner.cta_url);
    } else {
      onNavigate('videos');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    onGlobalSearch(searchTerm.trim());
  };

  const hasAnyLibraryContent =
    scholars.length > 0 || audios.length > 0 || videos.length > 0 || reels.length > 0;

  return (
    <div className="space-y-8">
      {/* Global Search Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex items-center gap-2 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-1.5 ps-3.5 focus-within:border-[#2563EB] dark:focus-within:border-[#FFA500] shadow-sm min-w-0"
      >
        <Search className="h-4 w-4 shrink-0 text-[#64748B] dark:text-[#BDBDBD]" />
        <input
          type="search"
          size={1}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t.home.searchPlaceholder}
          className="w-0 min-w-0 flex-1 bg-transparent py-1.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] placeholder:text-[#64748B] dark:placeholder:text-[#BDBDBD] focus:outline-none"
        />
        <kbd className="hidden md:inline-flex items-center rounded border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-1.5 py-0.5 text-[10px] font-mono text-[#64748B] dark:text-[#BDBDBD]">
          /
        </kbd>
        <button
          type="submit"
          className="rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3.5 sm:px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.nav.explore}
        </button>
      </form>

      {/* Continue Listening Quick Bar */}
      {currentAudio && (
        <div className="ht-sheet-up flex items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#171717] p-3 shadow-sm min-w-0">
          <button
            type="button"
            onClick={() => setIsFullPlayerOpen(true)}
            className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
          >
            <img
              src={currentAudio.cover_image_url || currentAudio.scholar?.profile_image_url || LOGO_SRC}
              alt={currentAudio.title}
              loading="lazy"
              decoding="async"
              className="h-11 w-11 shrink-0 rounded-lg object-cover bg-[#FFFFFF] dark:bg-[#0B0B0B] border border-[#DBEAFE] dark:border-[#333333]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                  {t.home.continueListening}
                </p>
                {isPlaying && <AudioEqualizer active bars={3} />}
              </div>
              <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {currentAudio.title}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? t.media.pause : t.media.play}
            className="h-10 w-10 shrink-0 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] active:scale-95 transition-transform flex items-center justify-center cursor-pointer"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ms-0.5" />}
          </button>
        </div>
      )}

      {/* Hero Banner — Solid Brand Surface with Clean Scrim Over Photo */}
      <section className="relative overflow-hidden rounded-2xl border border-[#BFDBFE] dark:border-[#333333] bg-[#1D4ED8] dark:bg-[#171717] text-[#FFFFFF]">
        {/* Crossfading Background Images */}
        {banners.map((b, i) => (
          <img
            key={b.id}
            src={b.image_url}
            alt={b.title_en}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-in-out ${
              i === bannerIdx ? 'opacity-25' : 'opacity-0'
            }`}
          />
        ))}

        <div className="relative z-10 grid gap-6 p-5 sm:p-8 lg:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center bg-[#1D4ED8]/85 dark:bg-[#111111]/85">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#BFDBFE] dark:text-[#FFA500]">
              {t.brandName} · {t.tagline}
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold leading-tight text-[#FFFFFF]">
              {isCustomSlideHeadline ? localizedBannerTitle : t.home.welcomeHeadline}
            </h1>
            <p className="max-w-xl text-sm sm:text-base text-[#E0E7FF] dark:text-[#BDBDBD] leading-relaxed">
              {localizedBannerSub || t.home.welcomeSub}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleBannerAction}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FFFFFF] text-[#1D4ED8] hover:bg-[#EFF6FF] dark:bg-[#FFA500] dark:text-[#0B0B0B] dark:hover:bg-[#F28C00] px-5 py-2.5 text-sm font-bold cursor-pointer shadow-sm"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{localizedBannerCta}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('audios')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 dark:border-[#333333] bg-white/15 dark:bg-[#0B0B0B]/80 px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-white/25 dark:hover:border-[#FFA500] cursor-pointer"
              >
                <Headphones className="h-4 w-4 text-[#DBEAFE] dark:text-[#FFA500]" />
                <span>{t.home.exploreLibrary}</span>
              </button>
            </div>
          </div>

          {/* Rotating Hero Photo Showcase Frame (Visible on Mobile & Desktop) */}
          <div className="w-full">
            {banners.length > 0 ? (
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/25 dark:border-[#333333] bg-[#0B0B0B]">
                {banners.map((b, i) => (
                  <img
                    key={b.id}
                    src={b.image_url}
                    alt={b.title_en}
                    className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-in-out ${
                      i === bannerIdx ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                ))}

                {/* Optional Slide Caption Overlay */}
                {isCustomSlideHeadline && (
                  <div className="absolute inset-x-0 bottom-0 bg-black/70 px-3.5 py-2.5">
                    <p className="text-xs sm:text-sm font-bold text-[#FFFFFF] line-clamp-1">
                      {localizedBannerTitle}
                    </p>
                  </div>
                )}

                {banners.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setBannerIdx((prev) => (prev - 1 + banners.length) % banners.length)
                      }
                      aria-label="Previous slide"
                      className="absolute left-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 text-[#FFFFFF] flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setBannerIdx((prev) => (prev + 1) % banners.length)}
                      aria-label="Next slide"
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 text-[#FFFFFF] flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>

                    <div className="absolute bottom-2.5 right-3 flex items-center gap-1.5">
                      {banners.map((b, i) => (
                        <button
                          key={b.id}
                          type="button"
                          aria-label={`Slide ${i + 1}`}
                          onClick={() => setBannerIdx(i)}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            i === bannerIdx
                              ? 'w-6 bg-[#FFFFFF] dark:bg-[#FFA500]'
                              : 'w-1.5 bg-white/50'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="hidden lg:flex justify-center">
                <img
                  src={LOGO_SRC}
                  alt={t.brandName}
                  className="h-44 w-auto object-contain"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Quick Navigation Row + Read Qur'an & Tasbih & Adhkar */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
        {[
          { id: 'quran' as AppRoute, label: t.nav.quran, Icon: BookOpen },
          { id: 'audios' as AppRoute, label: t.nav.audios, Icon: Headphones },
          { id: 'videos' as AppRoute, label: t.nav.videos, Icon: PlaySquare },
          { id: 'reels' as AppRoute, label: t.nav.reels, Icon: Film },
          { id: 'adhkar' as AppRoute, label: t.nav.adhkar, Icon: Sparkles },
          { id: 'explore' as AppRoute, label: t.nav.explore, Icon: Compass },
        ].map(({ id, label, Icon }, idx) => (
          <button
            key={id}
            type="button"
            onClick={() => onNavigate(id)}
            className={`ht-card-interactive ht-stagger-${Math.min(6, idx + 1)} flex items-center gap-2.5 sm:gap-3 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 sm:p-4 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm`}
          >
            <span className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#2563EB] dark:text-[#FFA500] border border-[#BFDBFE] dark:border-[#333333]">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {label}
              </p>
              <p className="text-[11px] sm:text-xs text-[#475569] dark:text-[#BDBDBD]">{t.home.seeAll}</p>
            </div>
          </button>
        ))}
      </section>

      {/* Hijri Date, Next Prayer Countdown, Islamic Calendar & Quiz Strip */}
      {(() => {
        const prayerLoc = getSavedPrayerLocation();
        const schedule = calculatePrayerSchedule(prayerLoc, nowTick, prayerSettings);
        const hijriText = getHijriDateFormatted(lang, nowTick, prayerSettings.hijriDayOffset);
        const prayerNames: Record<string, string> =
          lang === 'ha'
            ? {
                fajr: 'Asubahi',
                sunrise: 'Fitowar Rana',
                dhuhr: 'Azahar',
                asr: "La'asar",
                maghrib: 'Magriba',
                isha: "Isha'i",
              }
            : lang === 'ar'
              ? {
                  fajr: 'الفجر',
                  sunrise: 'الشروق',
                  dhuhr: 'الظهر',
                  asr: 'العصر',
                  maghrib: 'المغرب',
                  isha: 'العشاء',
                }
              : {
                  fajr: 'Fajr',
                  sunrise: 'Sunrise',
                  dhuhr: 'Dhuhr',
                  asr: 'Asr',
                  maghrib: 'Maghrib',
                  isha: 'Isha',
                };
        const nextLabel = prayerNames[schedule.nextPrayer.key] || schedule.nextPrayer.key;
        const prayerBtnLabel =
          lang === 'ha' ? 'Lokutan Sallah & Alƙibla' : lang === 'ar' ? 'المواقيت والقبلة' : 'Prayer & Qibla';
        const calendarBtnLabel =
          lang === 'ha' ? 'Kalanda' : lang === 'ar' ? 'التقويم' : 'Calendar';
        const quizBtnLabel =
          lang === 'ha' ? 'Tambayoyin Ilimi' : lang === 'ar' ? 'اختبار إسلامي' : 'Islamic Quiz';

        return (
          <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#2563EB] dark:text-[#FFA500] border border-[#BFDBFE] dark:border-[#333333]">
                  <Clock className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      void triggerHaptic('light');
                      if (onOpenAdhkarTab) onOpenAdhkarTab('calendar');
                      else onNavigate('adhkar');
                    }}
                    className="block max-w-full truncate text-xs font-medium text-[#64748B] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer text-start"
                  >
                    {hijriText} · {prayerLoc.name}
                  </button>
                  <p className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#FFFFFF] tabular-nums">
                    {nextLabel} · {schedule.nextPrayer.timeStr}{' '}
                    <span className="text-xs font-mono font-semibold text-[#2563EB] dark:text-[#FFA500]">
                      (-{formatCountdownHMS(schedule.remainingSeconds)})
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    if (onOpenAdhkarTab) onOpenAdhkarTab('prayer');
                    else onNavigate('adhkar');
                  }}
                  className="ht-card-interactive min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>{prayerBtnLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    if (onOpenAdhkarTab) onOpenAdhkarTab('calendar');
                    else onNavigate('adhkar');
                  }}
                  className="ht-card-interactive min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer whitespace-nowrap"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                  <span>{calendarBtnLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    if (onOpenAdhkarTab) onOpenAdhkarTab('duas');
                    else onNavigate('adhkar');
                  }}
                  className="ht-card-interactive min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                  <span>{lang === 'ha' ? 'Addu’o’i' : lang === 'ar' ? 'الأدعية' : 'Hisnul Muslim'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    if (onOpenAdhkarTab) onOpenAdhkarTab('tools');
                    else onNavigate('adhkar');
                  }}
                  className="ht-card-interactive min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer whitespace-nowrap"
                >
                  <Wrench className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                  <span>{lang === 'ha' ? 'Khatmah & Zakkah' : lang === 'ar' ? 'الختمة والزكاة' : 'Khatmah & Zakat'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    if (onOpenAdhkarTab) onOpenAdhkarTab('quiz');
                    else onNavigate('adhkar');
                  }}
                  className="ht-card-interactive min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer whitespace-nowrap"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                  <span>{quizBtnLabel}</span>
                </button>
                {onOpenInvite && (
                  <button
                    type="button"
                    onClick={() => {
                      void triggerHaptic('light');
                      onOpenInvite();
                    }}
                    className="ht-card-interactive min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#FFA500]/10 px-3.5 py-2 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] cursor-pointer whitespace-nowrap"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>{lang === 'ha' ? 'Gayyaci Wani' : lang === 'ar' ? 'ادعُ صديقاً' : 'Invite'}</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        );
      })()}

      {/* Daily Ibadah & Learning Progress Ring Card */}
      {(() => {
        const ringRadius = 24;
        const ringCirc = 2 * Math.PI * ringRadius;
        const clampedPct = Math.max(0, Math.min(100, ibadahStats.overallPct));
        const ringOffset = ringCirc * (1 - clampedPct / 100);
        const heading =
          lang === 'ha'
            ? 'Burin Ibadar Yau'
            : lang === 'ar'
              ? 'إنجازك اليومي'
              : "Today's Ibadah Goal";

        return (
          <section className="ht-stagger-3 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative h-14 w-14 shrink-0 flex items-center justify-center">
                  <svg className="h-14 w-14 -rotate-90" viewBox="0 0 60 60">
                    <circle
                      cx="30"
                      cy="30"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      className="text-[#DBEAFE] dark:text-[#262626]"
                    />
                    <circle
                      cx="30"
                      cy="30"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                      className="ht-ring-progress text-[#2563EB] dark:text-[#FFA500]"
                    />
                  </svg>
                  <span className="absolute font-mono text-xs font-bold tabular-nums text-[#0F172A] dark:text-[#FFFFFF]">
                    {clampedPct}%
                  </span>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {heading}
                    </h2>
                    <span className="inline-flex items-center gap-1 text-xs font-bold tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                      <Flame className="h-3.5 w-3.5" />
                      <span>
                        {ibadahStats.streakDays}{' '}
                        {lang === 'ha' ? 'kwanaki' : lang === 'ar' ? 'أيام' : 'days'}
                      </span>
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                    {lang === 'ha'
                      ? `${ibadahStats.dhikrCount}/${ibadahStats.dhikrGoal} Zikiri · ${ibadahStats.lessonsCount} Karatu · ${ibadahStats.quizAnswered} Tambayoyi`
                      : lang === 'ar'
                        ? `${ibadahStats.dhikrCount}/${ibadahStats.dhikrGoal} تسبيحة · ${ibadahStats.lessonsCount} دروس · ${ibadahStats.quizAnswered} أسئلة`
                        : `${ibadahStats.dhikrCount}/${ibadahStats.dhikrGoal} Dhikr · ${ibadahStats.lessonsCount} Lessons · ${ibadahStats.quizAnswered} Quiz`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-1">
                  {([33, 100, 300] as const).map((goalOpt) => (
                    <button
                      key={goalOpt}
                      type="button"
                      onClick={() => {
                        void triggerHaptic('light');
                        setSavedDhikrGoal(goalOpt);
                      }}
                      className={`rounded-lg px-2 py-1 text-[11px] font-mono font-bold tabular-nums cursor-pointer transition-colors ${
                        ibadahStats.dhikrGoal === goalOpt
                          ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                          : 'text-[#475569] dark:text-[#BDBDBD]'
                      }`}
                    >
                      {goalOpt}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    if (onOpenAdhkarTab) onOpenAdhkarTab('tasbih');
                    else onNavigate('adhkar');
                  }}
                  className="ht-card-interactive min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t.adhkar.tasbihTitle}</span>
                </button>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Interactive Daily Sunnah Challenge Card */}
      {(() => {
        const challenge = getTodaysSunnahChallenge();
        const text = lang === 'ha' ? challenge.ha : lang === 'ar' ? challenge.ar : challenge.en;
        return (
          <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                {lang === 'ha'
                  ? 'Kalubalen Sunnah na Yau'
                  : lang === 'ar'
                    ? 'تحدي السنة اليومي'
                    : "Today's Sunnah Challenge"}
              </p>
              <p className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white leading-relaxed">
                {text}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = toggleTodaysSunnahCompleted();
                setSunnahDone(next);
                void triggerHaptic(next ? 'success' : 'light');
              }}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                sunnahDone
                  ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B] ht-pop'
                  : 'border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#2563EB] dark:text-[#FFA500]'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>
                {sunnahDone
                  ? lang === 'ha'
                    ? 'An Aikata!'
                    : lang === 'ar'
                      ? 'تم الإنجاز'
                      : 'Completed!'
                  : lang === 'ha'
                    ? 'Na Aikata'
                    : lang === 'ar'
                      ? 'أتممت السنة'
                      : 'Mark Done'}
              </span>
            </button>
          </section>
        );
      })()}

      {/* PWA Install Card */}
      <PWAInstallButton variant="card" />

      {/* Daily Islamic Reminder ("Fa'idar Yau") */}
      {(() => {
        const reminder = remindersList[reminderIdx % remindersList.length];
        const reminderText =
          lang === 'ha'
            ? reminder.ha || reminder.en
            : lang === 'ar'
              ? reminder.arabic
                ? ''
                : reminder.ha || reminder.en
              : reminder.en || reminder.ha;
        const reminderSource =
          lang === 'ha' ? reminder.source_ha : lang === 'ar' ? reminder.source_ar : reminder.source_en;
        const reminderHeading =
          lang === 'ha' ? "Fa'idar Yau" : lang === 'ar' ? 'فائدة اليوم' : 'Daily Reminder';
        const copyLabel = lang === 'ha' ? 'Kwafi' : lang === 'ar' ? 'نسخ' : 'Copy';
        const copiedLabel = lang === 'ha' ? 'An Kwafi' : lang === 'ar' ? 'تم النسخ' : 'Copied';
        const shareLabel = lang === 'ha' ? 'Raba' : lang === 'ar' ? 'مشاركة' : 'Share';
        const sharePayload = `${reminder.arabic ? `${reminder.arabic}\n\n` : ''}${reminderText ? `${reminderText}\n` : ''}— ${reminderSource}\n\nHanyar Tsira`;

        return (
          <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#2563EB] dark:text-[#FFA500]">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333]">
                  <BookOpen className="h-3.5 w-3.5" />
                </span>
                <span>{reminderHeading}</span>
                <span className="text-[11px] font-medium text-[#64748B] dark:text-[#BDBDBD]">
                  · {reminderSource}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setReminderIdx(
                      (prev) => (prev - 1 + remindersList.length) % remindersList.length
                    );
                  }}
                  aria-label="Previous reminder"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setReminderIdx((prev) => (prev + 1) % remindersList.length);
                  }}
                  aria-label="Next reminder"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    triggerHaptic('light');
                    try {
                      await navigator.clipboard.writeText(sharePayload);
                      setCopiedReminder(true);
                      window.setTimeout(() => setCopiedReminder(false), 1800);
                    } catch {
                      // Ignore clipboard restrictions
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DBEAFE] dark:border-[#333333] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  {copiedReminder ? (
                    <Check className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                  )}
                  <span>{copiedReminder ? copiedLabel : copyLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setPosterSeed({
                      title: reminderHeading,
                      arabic: reminder.arabic || undefined,
                      body: reminderText || reminder.en || reminder.ha || '',
                      author: reminderSource,
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DBEAFE] dark:border-[#333333] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                  <span>Poster</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    triggerHaptic('medium');
                    await nativeShare({
                      title: reminderHeading,
                      text: sharePayload,
                      url: window.location.origin,
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] dark:bg-[#FFA500] px-2.5 py-1 text-[11px] font-bold text-[#FFFFFF] dark:text-[#0B0B0B] hover:bg-[#1D4ED8] dark:hover:bg-[#F28C00] cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{shareLabel}</span>
                </button>
              </div>
            </div>

            {reminder.arabic && (
              <p
                dir="rtl"
                className="text-right font-semibold text-base sm:text-lg leading-relaxed text-[#0F172A] dark:text-[#FFFFFF]"
              >
                {reminder.arabic}
              </p>
            )}
            {reminderText && (
              <p className="text-xs sm:text-sm leading-relaxed text-[#475569] dark:text-[#D4D4D4]">
                {reminderText}
              </p>
            )}
          </section>
        );
      })()}

      {posterSeed && <QuotePosterModal seed={posterSeed} onClose={() => setPosterSeed(null)} />}

      {/* Announcements */}
      {announcements.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            {t.home.announcements}
          </h2>
          <div className="grid gap-3 md:grid-cols-3">
            {announcements.map((ann) => {
              const title =
                (lang === 'ha' ? ann.title_ha : lang === 'ar' ? ann.title_ar : ann.title_en) ||
                ann.title_en;
              const body =
                (lang === 'ha' ? ann.body_ha : lang === 'ar' ? ann.body_ar : ann.body_en) ||
                ann.body_en;
              return (
                <div
                  key={ann.id}
                  className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 space-y-1.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500]">
                      <Bell className="h-3.5 w-3.5" />
                      <span className="uppercase">{ann.priority}</span>
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">{title}</h3>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD] line-clamp-2">{body}</p>
                  {ann.action_url && isSafeHttpUrl(ann.action_url) && (
                    <a
                      href={ann.action_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] hover:underline"
                    >
                      <span>{t.home.seeAll}</span>
                      <ArrowRight className="h-3 w-3" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Empty Library State */}
      {!loading && !hasAnyLibraryContent && (
        <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-8 text-center space-y-4 shadow-sm">
          <img src={LOGO_SRC} alt={t.brandName} className="h-16 w-auto object-contain mx-auto" />
          <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            {t.home.noContentTitle}
          </h2>
          <p className="mx-auto max-w-lg text-sm text-[#475569] dark:text-[#BDBDBD]">
            {t.home.noContentDesc}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <Shield className="h-4 w-4" />
              <span>{t.nav.admin}</span>
            </button>
          )}
        </section>
      )}

      {/* Featured Scholars */}
      {scholars.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {t.home.featuredScholars}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('scholars')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] dark:text-[#FFA500] dark:hover:text-[#F28C00] cursor-pointer"
            >
              <span>{t.home.seeAll}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            {scholars.map((sc, idx) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSelectScholar(sc.id)}
                className={`ht-card-interactive ht-stagger-${Math.min(6, idx + 1)} group rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-3 text-center hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm`}
              >
                <div className="relative mx-auto h-20 w-20 overflow-hidden rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333]">
                  <img
                    src={sc.profile_image_url || LOGO_SRC}
                    alt={sc.full_name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-2.5 flex items-center justify-center gap-1 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF] line-clamp-1">
                  <span className="truncate">
                    {sc.title_prefix ? `${sc.title_prefix} ` : ''}
                    {sc.full_name}
                  </span>
                  {sc.is_verified && (
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#FFA500]" />
                  )}
                </p>
                <p className="mt-0.5 text-[11px] text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                  {formatCompactCount(sc.followers_count)} {t.scholars.followers}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Featured Audios */}
      {audios.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {t.home.featuredAudios}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('audios')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] dark:text-[#FFA500] dark:hover:text-[#F28C00] cursor-pointer"
            >
              <span>{t.home.seeAll}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 min-w-0">
            {audios.map((audio, idx) => {
              const active = currentAudio?.id === audio.id && isPlaying;
              return (
                <div
                  key={audio.id}
                  className={`ht-card-interactive ht-stagger-${Math.min(6, idx + 1)} flex items-center gap-3 rounded-xl border bg-[#FFFFFF] dark:bg-[#171717] p-3 shadow-sm min-w-0 ${
                    active
                      ? 'border-[#2563EB] dark:border-[#FFA500]'
                      : 'border-[#DBEAFE] dark:border-[#333333]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => playAudio(audio, audios)}
                    aria-label={t.media.play}
                    className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] active:scale-95 transition-transform cursor-pointer group"
                  >
                    <img
                      src={audio.cover_image_url || audio.scholar?.profile_image_url || LOGO_SRC}
                      alt={audio.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover opacity-85"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-[#0F172A]/45 dark:bg-black/40 text-[#FFFFFF] dark:text-[#FFA500]">
                      {active ? (
                        <AudioEqualizer active bars={4} />
                      ) : (
                        <Play className="h-5 w-5 fill-current" />
                      )}
                    </span>
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => playAudio(audio, audios)}
                      className="block w-full truncate text-start text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                    >
                      {audio.title}
                    </button>
                    <p className="truncate text-xs text-[#475569] dark:text-[#BDBDBD]">
                      {audio.scholar?.full_name || t.brandName}
                    </p>
                    <p className="mt-1 text-[11px] font-mono tabular-nums text-[#64748B] dark:text-[#BDBDBD]">
                      {formatDuration(audio.duration_seconds)} · {formatCompactCount(audio.plays_count)}{' '}
                      plays
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Latest Videos */}
      {videos.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {t.home.latestVideos}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('videos')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] dark:text-[#FFA500] dark:hover:text-[#F28C00] cursor-pointer"
            >
              <span>{t.home.seeAll}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 min-w-0">
            {videos.map((vid, idx) => (
              <button
                key={vid.id}
                type="button"
                onClick={() => onSelectVideo(vid.id)}
                className={`ht-card-interactive ht-stagger-${Math.min(6, idx + 1)} group overflow-hidden rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm`}
              >
                <div className="relative aspect-video w-full bg-[#0F172A] dark:bg-[#0B0B0B] overflow-hidden">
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
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] line-clamp-2">
                    {vid.title}
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                    {vid.scholar?.full_name || t.brandName} ·{' '}
                    <span className="tabular-nums">{formatCompactCount(vid.views_count)} views</span>
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Trending Reels */}
      {reels.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {t.home.trendingReels}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('reels')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] dark:text-[#FFA500] dark:hover:text-[#F28C00] cursor-pointer"
            >
              <span>{t.home.seeAll}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {reels.map((reel, idx) => {
              const resolved = resolveSocialVideoUrl(reel.video_url);
              const thumb =
                reel.thumbnail_url ||
                ('thumbnailUrl' in resolved ? resolved.thumbnailUrl : undefined);
              return (
                <button
                  key={reel.id}
                  type="button"
                  onClick={() => onNavigate('reels')}
                  className={`ht-card-interactive ht-stagger-${Math.min(6, idx + 1)} relative aspect-[9/16] overflow-hidden rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#0F172A] dark:bg-[#0B0B0B] text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer group shadow-sm`}
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={reel.caption || 'Reel'}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform"
                    />
                  ) : resolved.kind === 'direct' ? (
                    <video
                      src={resolved.src}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center gap-2 bg-[#141A24] dark:bg-[#111111] p-3 text-center">
                      <div className="h-11 w-11 rounded-full bg-[#FFA500]/20 border border-[#FFA500]/40 flex items-center justify-center text-[#FFA500]">
                        <Play className="h-5 w-5 fill-current ms-0.5" />
                      </div>
                      <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/90">
                        {resolved.platform}
                      </span>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-black/75 p-3 flex flex-col justify-end">
                    <p className="text-xs font-semibold text-[#FFFFFF] line-clamp-2">
                      {reel.caption || reel.audio_title || t.nav.reels}
                    </p>
                    <p className="mt-1 text-[11px] font-mono tabular-nums text-[#93C5FD] dark:text-[#FFA500]">
                      {formatCompactCount(reel.likes_count)} likes
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Categories & Playlists */}
      {(categories.length > 0 || playlists.length > 0) && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2 min-w-0">
          {categories.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {t.home.categories}
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {categories.map((cat) => {
                  const name =
                    (lang === 'ha' ? cat.name_ha : lang === 'ar' ? cat.name_ar : cat.name_en) ||
                    cat.name_en;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onNavigate('explore')}
                      className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-4 py-3 text-start text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {playlists.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {t.home.playlists}
              </h2>
              <div className="space-y-2.5">
                {playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onNavigate('audios')}
                    className="w-full flex items-center justify-between rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-4 py-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer shadow-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ListMusic className="h-5 w-5 text-[#2563EB] dark:text-[#FFA500] shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                          {pl.title}
                        </p>
                        <p className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                          {pl.items_count} items · {pl.media_type}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#64748B] dark:text-[#BDBDBD] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
