import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Image as ImageIcon,
  Layers,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { QuotePosterModal, type QuotePosterSeed } from '../components/QuotePosterModal';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import {
  QURAN_HIZB_REFS,
  QURAN_JUZ_REFS,
  QURAN_SURAHS,
  stripArabicDiacritics,
  type QuranSurahMeta,
} from '../data/quranSurahs';
import { triggerHaptic } from '../lib/native';

type ReaderScope = 'juz' | 'hizb' | 'surah';
type TranslationPref = 'ha' | 'en' | 'both' | 'none';
type DisplayMode = 'verses' | 'mushaf';

interface RawAyah {
  number: number; // global 1..6236
  text: string;
  numberInSurah: number;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
  sajda: boolean | { id: number; recommended: boolean; obligatory: boolean };
  surah?: {
    number: number;
    name: string;
    englishName: string;
    englishNameTranslation: string;
    numberOfAyahs: number;
    revelationType: string;
  };
}

interface CombinedAyah {
  globalNumber: number;
  numberInSurah: number;
  surahNumber: number;
  surahArabicName: string;
  surahEnglishName: string;
  juz: number;
  page: number;
  hizbQuarter: number;
  hasSajda: boolean;
  uthmani: string;
  hausa?: string;
  english?: string;
}

interface SearchMatchItem {
  globalNumber: number;
  surahNumber: number;
  surahEnglishName: string;
  surahArabicName: string;
  numberInSurah: number;
  text: string;
  source: 'ar' | 'ha' | 'en' | 'local';
}

interface QuranBookmark {
  surahNumber: number;
  numberInSurah: number;
  surahName: string;
  arabicPreview: string;
  savedAt: string;
}

interface LastReadState {
  scope: ReaderScope;
  juz: number;
  hizb: number;
  surah: number;
  ayah?: number;
}

const LAST_READ_KEY = 'ht_quran_last_read_v1';
const BOOKMARKS_KEY = 'ht_quran_bookmarks_v1';
const CACHE_INDEX_KEY = 'ht_quran_cache_index_v1';
const CACHE_PREFIX = 'ht_quran_data_v1_';
const PREF_KEY = 'ht_quran_prefs_v1';
const MAX_CACHE_ENTRIES = 8;

const BISMILLAH_UTHMANI = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

function toArabicIndicDigits(n: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(n)
    .split('')
    .map((ch) => digits[Number(ch)] ?? ch)
    .join('');
}

function cleanBom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}

/**
 * Separates Bismillah ONLY when Surah 2..114 (excluding Surah 9) Ayah 1
 * has the exact opening Bismillah prepended by AlQuran Cloud Uthmani.
 * Surah 1 Ayah 1 stays completely intact as Ayah 1.
 */
function splitOpeningBismillah(
  uthmaniText: string,
  surahNumber: number,
  numberInSurah: number
): { showSurahBismillah: boolean; bodyText: string } {
  const cleaned = cleanBom(uthmaniText);
  if (numberInSurah !== 1 || surahNumber === 1 || surahNumber === 9) {
    return { showSurahBismillah: false, bodyText: cleaned };
  }
  const normalizedStart = stripArabicDiacritics(cleaned.slice(0, 42));
  if (normalizedStart.startsWith('بسم الله الرحمن الرحيم')) {
    const idxAfter = cleaned.indexOf(BISMILLAH_UTHMANI);
    if (idxAfter === 0) {
      const rest = cleaned.slice(BISMILLAH_UTHMANI.length).trimStart();
      if (rest.length > 0) {
        return { showSurahBismillah: true, bodyText: rest };
      }
    }
    // Fallback token-safe check (first 4 space-delimited words = بسم الله الرحمن الرحيم)
    const parts = cleaned.trimStart().split(/\s+/);
    if (parts.length > 4) {
      return { showSurahBismillah: true, bodyText: parts.slice(4).join(' ') };
    }
  }
  return { showSurahBismillah: true, bodyText: cleaned };
}

function normalizeLatinSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/['`’\-_]/g, '')
    .replace(/aa/g, 'a')
    .replace(/ee|ii/g, 'i')
    .replace(/oo|uu/g, 'u')
    .trim();
}

function readCachedPayload<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeCachedPayload(key: string, value: unknown): void {
  try {
    const rawIndex = localStorage.getItem(CACHE_INDEX_KEY);
    let idx: string[] = rawIndex ? (JSON.parse(rawIndex) as string[]) : [];
    idx = idx.filter((k) => k !== key);
    idx.push(key);
    while (idx.length > MAX_CACHE_ENTRIES) {
      const oldest = idx.shift();
      if (oldest) localStorage.removeItem(CACHE_PREFIX + oldest);
    }
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value));
    localStorage.setItem(CACHE_INDEX_KEY, JSON.stringify(idx));
  } catch {
    // Evict older entries on quota error
    try {
      const rawIndex = localStorage.getItem(CACHE_INDEX_KEY);
      const idx: string[] = rawIndex ? (JSON.parse(rawIndex) as string[]) : [];
      for (const oldKey of idx.slice(0, Math.max(1, idx.length - 1))) {
        localStorage.removeItem(CACHE_PREFIX + oldKey);
      }
      localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value));
      localStorage.setItem(CACHE_INDEX_KEY, JSON.stringify([key]));
    } catch {
      // Ignore storage failures safely
    }
  }
}

async function fetchWithTimeout(url: string, timeoutMs = 6500): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

function cleanTranslationText(raw: string): string {
  return raw
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseVerseKey(key: string): { surah: number; ayah: number } {
  const [s, a] = key.split(':').map(Number);
  return { surah: s || 1, ayah: a || 1 };
}

interface QuranComVerse {
  id: number;
  verse_number: number;
  verse_key: string;
  juz_number: number;
  hizb_number: number;
  page_number: number;
  text_uthmani: string;
  translations?: { resource_id: number; text: string }[];
}

async function fetchFromQuranComMirror(
  endpointType: 'juz' | 'surah',
  num: number,
  edition: 'quran-uthmani' | 'ha.gumi' | 'en.sahih'
): Promise<RawAyah[]> {
  const translationParam =
    edition === 'ha.gumi' ? '&translations=32' : edition === 'en.sahih' ? '&translations=85' : '';
  const path =
    endpointType === 'surah' ? `verses/by_chapter/${num}` : `verses/by_juz/${num}`;

  const collected: RawAyah[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= 5) {
    const url = `https://api.quran.com/api/v4/${path}?words=false&fields=text_uthmani,juz_number,hizb_number,page_number${translationParam}&per_page=300&page=${page}`;
    const res = await fetchWithTimeout(url, 8000);
    if (!res.ok) throw new Error(`Mirror HTTP ${res.status}`);
    const json = (await res.json()) as {
      verses?: QuranComVerse[];
      pagination?: { total_pages?: number; next_page?: number | null };
    };
    const verses = json.verses || [];
    for (const v of verses) {
      const { surah, ayah } = parseVerseKey(v.verse_key);
      const sMeta = QURAN_SURAHS[surah - 1];
      const textVal =
        edition === 'quran-uthmani'
          ? v.text_uthmani || ''
          : cleanTranslationText(v.translations?.[0]?.text || '');

      collected.push({
        number: v.id,
        text: textVal,
        numberInSurah: v.verse_number || ayah,
        juz: v.juz_number,
        manzil: 1,
        page: v.page_number,
        ruku: 1,
        // Quran.com uses 1..60 hizb_number; convert cleanly to 1..240 quarter bounds so Hizb scope filters accurately
        hizbQuarter: v.hizb_number ? (v.hizb_number - 1) * 4 + 1 : 1,
        sajda: false,
        surah: sMeta
          ? {
              number: sMeta.number,
              name: sMeta.arabicName,
              englishName: sMeta.englishName,
              englishNameTranslation: sMeta.englishTranslation,
              numberOfAyahs: sMeta.ayahCount,
              revelationType: sMeta.revelationType,
            }
          : undefined,
      });
    }
    totalPages = json.pagination?.total_pages || 1;
    if (!json.pagination?.next_page) break;
    page += 1;
  }

  if (collected.length === 0) {
    throw new Error('Empty mirror Qur’an response');
  }
  return collected;
}

async function fetchQuranEdition(
  endpointType: 'juz' | 'surah',
  num: number,
  edition: 'quran-uthmani' | 'ha.gumi' | 'en.sahih'
): Promise<RawAyah[]> {
  const cacheKey = `${endpointType}_${num}_${edition}`;
  const cached = readCachedPayload<RawAyah[]>(cacheKey);
  if (cached && Array.isArray(cached) && cached.length > 0) {
    return cached;
  }

  try {
    const url = `https://api.alquran.cloud/v1/${endpointType}/${num}/${edition}`;
    const res = await fetchWithTimeout(url, 6500);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      code: number;
      data?: { ayahs?: RawAyah[] };
    };
    const ayahs = json?.data?.ayahs;
    if (!Array.isArray(ayahs) || ayahs.length === 0) {
      throw new Error('Empty Qur’an response');
    }
    writeCachedPayload(cacheKey, ayahs);
    return ayahs;
  } catch {
    const mirrorAyahs = await fetchFromQuranComMirror(endpointType, num, edition);
    writeCachedPayload(cacheKey, mirrorAyahs);
    return mirrorAyahs;
  }
}

export function QuranReaderPage() {
  const { lang } = useAuth();
  const { isPlaying: globalAudioPlaying, togglePlay: toggleGlobalAudio } = usePlayer();

  const initialPrefs = (() => {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (raw) {
        return JSON.parse(raw) as {
          fontSize?: number;
          translation?: TranslationPref;
          displayMode?: DisplayMode;
        };
      }
    } catch {
      // ignore
    }
    return {};
  })();

  const initialLastRead = ((): LastReadState => {
    try {
      const raw = localStorage.getItem(LAST_READ_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LastReadState;
        if (parsed && parsed.juz >= 1 && parsed.juz <= 30) return parsed;
      }
    } catch {
      // ignore
    }
    return { scope: 'juz', juz: 1, hizb: 1, surah: 1 };
  })();

  const [scope, setScope] = useState<ReaderScope>(initialLastRead.scope);
  const [selectedJuz, setSelectedJuz] = useState<number>(initialLastRead.juz);
  const [selectedHizb, setSelectedHizb] = useState<number>(initialLastRead.hizb);
  const [selectedSurah, setSelectedSurah] = useState<number>(initialLastRead.surah);
  const [targetAyahHighlight, setTargetAyahHighlight] = useState<string | null>(null);

  const [translation, setTranslation] = useState<TranslationPref>(
    initialPrefs.translation || (lang === 'ar' ? 'none' : lang === 'ha' ? 'ha' : 'en')
  );
  const [displayMode, setDisplayMode] = useState<DisplayMode>(initialPrefs.displayMode || 'verses');
  const [fontSize, setFontSize] = useState<number>(initialPrefs.fontSize || 28);

  const [ayahs, setAyahs] = useState<CombinedAyah[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [bookmarks, setBookmarks] = useState<QuranBookmark[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      return raw ? (JSON.parse(raw) as QuranBookmark[]) : [];
    } catch {
      return [];
    }
  });

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScopeTab, setSearchScopeTab] = useState<'all' | 'ha' | 'en' | 'ar'>('all');
  const [remoteMatches, setRemoteMatches] = useState<SearchMatchItem[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Copy & Quote poster
  const [copiedAyahKey, setCopiedAyahKey] = useState<string | null>(null);
  const [posterSeed, setPosterSeed] = useState<QuotePosterSeed | null>(null);

  // Per-ayah audio recitation (Alafasy)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingGlobalAyah, setPlayingGlobalAyah] = useState<number | null>(null);
  const [autoAdvanceAudio, setAutoAdvanceAudio] = useState(true);
  const ayahRefs = useRef<Record<string, HTMLElement | null>>({});

  // Persist prefs & last read
  useEffect(() => {
    try {
      localStorage.setItem(
        PREF_KEY,
        JSON.stringify({ fontSize, translation, displayMode })
      );
    } catch {
      // ignore
    }
  }, [fontSize, translation, displayMode]);

  useEffect(() => {
    try {
      localStorage.setItem(
        LAST_READ_KEY,
        JSON.stringify({
          scope,
          juz: selectedJuz,
          hizb: selectedHizb,
          surah: selectedSurah,
        })
      );
    } catch {
      // ignore
    }
  }, [scope, selectedJuz, selectedHizb, selectedSurah]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  }, [bookmarks]);

  // Cleanup recitation audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
    };
  }, []);

  const stopRecitation = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setPlayingGlobalAyah(null);
  }, []);

  const playAyahAudio = useCallback(
    (globalNumber: number) => {
      if (playingGlobalAyah === globalNumber) {
        stopRecitation();
        return;
      }
      if (globalAudioPlaying) {
        toggleGlobalAudio();
      }
      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const el = audioRef.current;
      el.src = `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalNumber}.mp3`;
      setPlayingGlobalAyah(globalNumber);

      el.onended = () => {
        if (!autoAdvanceAudio) {
          setPlayingGlobalAyah(null);
          return;
        }
        const idx = ayahs.findIndex((a) => a.globalNumber === globalNumber);
        if (idx >= 0 && idx + 1 < ayahs.length) {
          const next = ayahs[idx + 1];
          const key = `${next.surahNumber}:${next.numberInSurah}`;
          ayahRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          playAyahAudio(next.globalNumber);
        } else {
          setPlayingGlobalAyah(null);
        }
      };
      el.onerror = () => {
        setPlayingGlobalAyah(null);
      };
      void el.play().catch(() => {
        setPlayingGlobalAyah(null);
      });
    },
    [playingGlobalAyah, stopRecitation, globalAudioPlaying, toggleGlobalAudio, autoAdvanceAudio, ayahs]
  );

  // Load current Juz, Hizb, or Surah from verified Uthmani + optional translations
  useEffect(() => {
    let active = true;

    async function loadContent() {
      setLoading(true);
      setErrorMsg(null);
      stopRecitation();

      const endpointType: 'juz' | 'surah' = scope === 'surah' ? 'surah' : 'juz';
      const targetNum =
        scope === 'surah'
          ? selectedSurah
          : scope === 'hizb'
            ? Math.ceil(selectedHizb / 2)
            : selectedJuz;

      try {
        const needHa = translation === 'ha' || translation === 'both';
        const needEn = translation === 'en' || translation === 'both';

        const [uthmaniList, haList, enList] = await Promise.all([
          fetchQuranEdition(endpointType, targetNum, 'quran-uthmani'),
          needHa
            ? fetchQuranEdition(endpointType, targetNum, 'ha.gumi').catch(() => null)
            : Promise.resolve(null),
          needEn
            ? fetchQuranEdition(endpointType, targetNum, 'en.sahih').catch(() => null)
            : Promise.resolve(null),
        ]);

        if (!active) return;

        const haMap = new Map<number, string>();
        if (haList) {
          for (const item of haList) haMap.set(item.number, item.text);
        }
        const enMap = new Map<number, string>();
        if (enList) {
          for (const item of enList) enMap.set(item.number, item.text);
        }

        const fallbackSurahMeta =
          scope === 'surah'
            ? QURAN_SURAHS.find((s) => s.number === selectedSurah)
            : undefined;

        let combined: CombinedAyah[] = uthmaniList.map((a) => {
          const sNum = a.surah?.number || fallbackSurahMeta?.number || selectedSurah;
          const sMeta = QURAN_SURAHS[sNum - 1];
          return {
            globalNumber: a.number,
            numberInSurah: a.numberInSurah,
            surahNumber: sNum,
            surahArabicName: a.surah?.name || sMeta?.arabicName || '',
            surahEnglishName: a.surah?.englishName || sMeta?.englishName || '',
            juz: a.juz,
            page: a.page,
            hizbQuarter: a.hizbQuarter,
            hasSajda: Boolean(a.sajda),
            uthmani: cleanBom(a.text),
            hausa: haMap.get(a.number),
            english: enMap.get(a.number),
          };
        });

        if (scope === 'hizb') {
          const qStart = (selectedHizb - 1) * 4 + 1;
          const qEnd = selectedHizb * 4;
          const filtered = combined.filter(
            (a) => a.hizbQuarter >= qStart && a.hizbQuarter <= qEnd
          );
          if (filtered.length > 0) combined = filtered;
        }

        setAyahs(combined);
        setLoading(false);
      } catch {
        if (!active) return;
        setErrorMsg(
          lang === 'ha'
            ? 'Ba a iya sauko da wannan sashen Al-Kur’ani ba. Duba intanet ka sake gwadawa.'
            : lang === 'ar'
              ? 'تعذر تحميل هذا الجزء من القرآن الكريم. يرجى التحقق من الاتصال والمحاولة مجدداً.'
              : 'Unable to load this section of the Holy Qur’an right now. Check your connection and retry.'
        );
        setLoading(false);
      }
    }

    void loadContent();
    return () => {
      active = false;
    };
  }, [scope, selectedJuz, selectedHizb, selectedSurah, translation, reloadNonce, lang, stopRecitation]);

  // Smooth scroll to highlighted Surah:Ayah once ayahs load
  useEffect(() => {
    if (!targetAyahHighlight || loading || ayahs.length === 0) return;
    const timer = window.setTimeout(() => {
      const el = ayahRefs.current[targetAyahHighlight];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 140);
    return () => window.clearTimeout(timer);
  }, [targetAyahHighlight, loading, ayahs]);

  // Instant Surah matches + Surah:Ayah jump parser
  const parsedVerseJump = useMemo(() => {
    const trimmed = searchQuery.trim();
    const match = trimmed.match(/^(\d{1,3})\s*[:\-./]\s*(\d{1,3})$/);
    if (!match) return null;
    const s = Number(match[1]);
    const a = Number(match[2]);
    const meta = QURAN_SURAHS[s - 1];
    if (!meta || a < 1 || a > meta.ayahCount) return null;
    return { surah: s, ayah: a, meta };
  }, [searchQuery]);

  const matchingSurahs = useMemo<QuranSurahMeta[]>(() => {
    const q = searchQuery.trim();
    if (!q) return QURAN_SURAHS;
    const numQuery = Number(q);
    if (Number.isInteger(numQuery) && numQuery >= 1 && numQuery <= 114) {
      return QURAN_SURAHS.filter((s) => s.number === numQuery || String(s.number).startsWith(q));
    }
    const normLat = normalizeLatinSearch(q);
    const normAr = stripArabicDiacritics(q);
    return QURAN_SURAHS.filter((s) => {
      if (stripArabicDiacritics(s.arabicName).includes(normAr)) return true;
      if (normalizeLatinSearch(s.englishName).includes(normLat)) return true;
      if (normalizeLatinSearch(s.englishTranslation).includes(normLat)) return true;
      return false;
    });
  }, [searchQuery]);

  // Local verse search inside open section
  const localMatches = useMemo<SearchMatchItem[]>(() => {
    const q = searchQuery.trim();
    if (q.length < 2 || parsedVerseJump) return [];
    const qLower = q.toLowerCase();
    const qAr = stripArabicDiacritics(q);
    const out: SearchMatchItem[] = [];
    for (const a of ayahs) {
      const inAr = qAr.length >= 2 && stripArabicDiacritics(a.uthmani).includes(qAr);
      const inHa = a.hausa && a.hausa.toLowerCase().includes(qLower);
      const inEn = a.english && a.english.toLowerCase().includes(qLower);
      if (inAr || inHa || inEn) {
        out.push({
          globalNumber: a.globalNumber,
          surahNumber: a.surahNumber,
          surahEnglishName: a.surahEnglishName,
          surahArabicName: a.surahArabicName,
          numberInSurah: a.numberInSurah,
          text: (inHa ? a.hausa : inEn ? a.english : a.uthmani) || a.uthmani,
          source: 'local',
        });
      }
      if (out.length >= 25) break;
    }
    return out;
  }, [searchQuery, ayahs, parsedVerseJump]);

  // Remote Full-Qur'an keyword search via api.alquran.cloud
  const runRemoteSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) return;

    if (parsedVerseJump) {
      jumpToSurahAyah(parsedVerseJump.surah, parsedVerseJump.ayah);
      return;
    }

    setSearchingRemote(true);
    setSearchError(null);
    try {
      const hasArabicChars = /[\u0600-\u06FF]/.test(q);
      const editionsToTry: ('quran-simple-clean' | 'ha.gumi' | 'en.sahih')[] =
        searchScopeTab === 'ar' || hasArabicChars
          ? ['quran-simple-clean']
          : searchScopeTab === 'ha'
            ? ['ha.gumi']
            : searchScopeTab === 'en'
              ? ['en.sahih']
              : ['ha.gumi', 'en.sahih'];

      const cleanQ = hasArabicChars ? stripArabicDiacritics(q) : q;
      const results = await Promise.all(
        editionsToTry.map(async (ed) => {
          try {
            const res = await fetchWithTimeout(
              `https://api.alquran.cloud/v1/search/${encodeURIComponent(cleanQ)}/all/${ed}`,
              6500
            );
            if (!res.ok) return [];
            const json = (await res.json()) as {
              data?: {
                matches?: {
                  number: number;
                  text: string;
                  numberInSurah: number;
                  surah: { number: number; name: string; englishName: string };
                }[];
              };
            };
            const list = json?.data?.matches || [];
            return list.slice(0, 20).map((m) => ({
              globalNumber: m.number,
              surahNumber: m.surah.number,
              surahEnglishName: m.surah.englishName,
              surahArabicName: m.surah.name,
              numberInSurah: m.numberInSurah,
              text: m.text,
              source:
                ed === 'quran-simple-clean'
                  ? ('ar' as const)
                  : ed === 'ha.gumi'
                    ? ('ha' as const)
                    : ('en' as const),
            }));
          } catch {
            return [];
          }
        })
      );

      if (results.every((r) => r.length === 0)) {
        try {
          const mirrorRes = await fetchWithTimeout(
            `https://api.quran.com/api/v4/search?q=${encodeURIComponent(cleanQ)}&size=20&page=1`,
            6500
          );
          if (mirrorRes.ok) {
            const mJson = (await mirrorRes.json()) as {
              search?: {
                results?: {
                  verse_key: string;
                  verse_id: number;
                  text: string;
                  translations?: { text: string }[];
                }[];
              };
            };
            const hits = mJson?.search?.results || [];
            if (hits.length > 0) {
              results.push(
                hits.map((h) => {
                  const { surah, ayah } = parseVerseKey(h.verse_key);
                  const sMeta = QURAN_SURAHS[surah - 1];
                  return {
                    globalNumber: h.verse_id,
                    surahNumber: surah,
                    surahEnglishName: sMeta?.englishName || `Surah ${surah}`,
                    surahArabicName: sMeta?.arabicName || '',
                    numberInSurah: ayah,
                    text: cleanTranslationText(h.translations?.[0]?.text || h.text || ''),
                    source: hasArabicChars ? ('ar' as const) : ('en' as const),
                  };
                })
              );
            }
          }
        } catch {
          // ignore mirror search error
        }
      }

      const seen = new Set<string>();
      const merged: SearchMatchItem[] = [];
      for (const batch of results) {
        for (const item of batch) {
          const key = `${item.surahNumber}:${item.numberInSurah}`;
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
          }
        }
      }
      setRemoteMatches(merged);
      if (merged.length === 0) {
        setSearchError(
          lang === 'ha'
            ? 'Ba a samu ayar da ta dace da wannan kalmar ba.'
            : lang === 'ar'
              ? 'لم يتم العثور على آيات مطابقة لهذا البحث.'
              : 'No matching verses found for this keyword.'
        );
      }
    } catch {
      setSearchError(
        lang === 'ha'
          ? 'An kasa bincike. Duba haɗin intanet ka sake gwadawa.'
          : 'Search failed. Check your internet connection.'
      );
    } finally {
      setSearchingRemote(false);
    }
  };

  const jumpToSurahAyah = (surahNum: number, ayahNum?: number) => {
    void triggerHaptic('light');
    setScope('surah');
    setSelectedSurah(surahNum);
    setTargetAyahHighlight(ayahNum ? `${surahNum}:${ayahNum}` : `${surahNum}:1`);
    setPickerOpen(false);
    setBookmarksOpen(false);
  };

  const toggleBookmark = (a: CombinedAyah) => {
    void triggerHaptic('light');
    setBookmarks((prev) => {
      const exists = prev.some(
        (b) => b.surahNumber === a.surahNumber && b.numberInSurah === a.numberInSurah
      );
      if (exists) {
        return prev.filter(
          (b) => !(b.surahNumber === a.surahNumber && b.numberInSurah === a.numberInSurah)
        );
      }
      return [
        {
          surahNumber: a.surahNumber,
          numberInSurah: a.numberInSurah,
          surahName: a.surahEnglishName,
          arabicPreview: a.uthmani.slice(0, 70),
          savedAt: new Date().toISOString(),
        },
        ...prev.slice(0, 49),
      ];
    });
  };

  const copyVerse = async (a: CombinedAyah) => {
    const key = `${a.surahNumber}:${a.numberInSurah}`;
    const { bodyText } = splitOpeningBismillah(a.uthmani, a.surahNumber, a.numberInSurah);
    const lines = [
      `${bodyText} ﴿${toArabicIndicDigits(a.numberInSurah)}﴾`,
      a.hausa ? `Hausa: ${a.hausa}` : '',
      a.english ? `English: ${a.english}` : '',
      `— ${a.surahEnglishName} (${a.surahNumber}:${a.numberInSurah}) · Hanyar Tsira`,
    ]
      .filter(Boolean)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(lines);
      setCopiedAyahKey(key);
      window.setTimeout(() => setCopiedAyahKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const goPrevUnit = () => {
    void triggerHaptic('light');
    setTargetAyahHighlight(null);
    if (scope === 'juz' && selectedJuz > 1) setSelectedJuz((j) => j - 1);
    else if (scope === 'hizb' && selectedHizb > 1) setSelectedHizb((h) => h - 1);
    else if (scope === 'surah' && selectedSurah > 1) setSelectedSurah((s) => s - 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goNextUnit = () => {
    void triggerHaptic('light');
    setTargetAyahHighlight(null);
    if (scope === 'juz' && selectedJuz < 30) setSelectedJuz((j) => j + 1);
    else if (scope === 'hizb' && selectedHizb < 60) setSelectedHizb((h) => h + 1);
    else if (scope === 'surah' && selectedSurah < 114) setSelectedSurah((s) => s + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const canGoPrev =
    (scope === 'juz' && selectedJuz > 1) ||
    (scope === 'hizb' && selectedHizb > 1) ||
    (scope === 'surah' && selectedSurah > 1);

  const canGoNext =
    (scope === 'juz' && selectedJuz < 30) ||
    (scope === 'hizb' && selectedHizb < 60) ||
    (scope === 'surah' && selectedSurah < 114);

  const currentHeading = useMemo(() => {
    if (scope === 'juz') {
      const ref = QURAN_JUZ_REFS[selectedJuz - 1];
      const surah = ref ? QURAN_SURAHS[ref.surah - 1] : null;
      return {
        badge: `${lang === 'ha' ? 'Hizbi / Juzu’i' : lang === 'ar' ? 'الجزء' : 'Juz'} ${selectedJuz} / 30`,
        title: surah ? `${surah.englishName} (${surah.arabicName})` : `Juz ${selectedJuz}`,
        sub: ref ? `${surah?.englishName}:${ref.ayah}` : '',
      };
    }
    if (scope === 'hizb') {
      const ref = QURAN_HIZB_REFS[selectedHizb - 1];
      const surah = ref ? QURAN_SURAHS[ref.surah - 1] : null;
      const juzNum = Math.ceil(selectedHizb / 2);
      return {
        badge: `${lang === 'ha' ? 'Hizbi' : lang === 'ar' ? 'الحزب' : 'Hizb'} ${selectedHizb} / 60 · Juz ${juzNum}`,
        title: surah ? `${surah.englishName} (${surah.arabicName})` : `Hizb ${selectedHizb}`,
        sub: ref ? `${surah?.englishName}:${ref.ayah}` : '',
      };
    }
    const meta = QURAN_SURAHS[selectedSurah - 1];
    return {
      badge: `${lang === 'ha' ? 'Sura ta' : lang === 'ar' ? 'سورة رقم' : 'Surah'} ${selectedSurah} / 114`,
      title: meta ? `${meta.englishName} — ${meta.arabicName}` : `Surah ${selectedSurah}`,
      sub: meta ? `${meta.englishTranslation} · ${meta.ayahCount} Ayahs · ${meta.revelationType}` : '',
    };
  }, [scope, selectedJuz, selectedHizb, selectedSurah, lang]);

  // Group ayahs into Surah blocks so Bismillah and Surah dividers render accurately even inside a Juz or Hizb
  const surahBlocks = useMemo(() => {
    const groups: {
      surahNumber: number;
      surahArabicName: string;
      surahEnglishName: string;
      items: CombinedAyah[];
    }[] = [];
    for (const a of ayahs) {
      const last = groups[groups.length - 1];
      if (!last || last.surahNumber !== a.surahNumber) {
        groups.push({
          surahNumber: a.surahNumber,
          surahArabicName: a.surahArabicName,
          surahEnglishName: a.surahEnglishName,
          items: [a],
        });
      } else {
        last.items.push(a);
      }
    }
    return groups;
  }, [ayahs]);

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <section className="rounded-2xl border border-[#BFDBFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="h-11 w-11 rounded-xl bg-[#EFF6FF] dark:bg-[#FFA500]/15 border border-[#BFDBFE] dark:border-[#FFA500]/30 text-[#2563EB] dark:text-[#FFA500] flex items-center justify-center shrink-0">
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                {currentHeading.badge}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white truncate">
                {lang === 'ha'
                  ? 'Al-Kur’ani Mai Girma (30 Juz / 60 Hizb)'
                  : lang === 'ar'
                    ? 'القرآن الكريم (٣٠ جزءاً / ٦٠ حزباً)'
                    : 'The Holy Qur’an (30 Juz / 60 Hizb)'}
              </h1>
              <p className="text-xs sm:text-sm text-[#475569] dark:text-[#BDBDBD] mt-0.5">
                {currentHeading.title}
                {currentHeading.sub ? ` · ${currentHeading.sub}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
            <button
              type="button"
              onClick={() => {
                setPickerOpen((v) => !v);
                setBookmarksOpen(false);
              }}
              className={`min-h-[40px] max-w-full inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap ${
                pickerOpen
                  ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                  : 'border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#2563EB] dark:text-[#FFA500]'
              }`}
            >
              <Layers className="h-4 w-4 shrink-0" />
              <span>
                {lang === 'ha'
                  ? 'Zaɓi Hizbi / Sura'
                  : lang === 'ar'
                    ? 'الأجزاء والسور'
                    : 'Juz · Hizb · Surah'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setBookmarksOpen((v) => !v);
                setPickerOpen(false);
              }}
              aria-label="Bookmarks"
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap ${
                bookmarksOpen
                  ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                  : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-white'
              }`}
            >
              <Bookmark className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500]" />
              <span className="tabular-nums">{bookmarks.length}</span>
            </button>
          </div>
        </div>

        {/* Verse or Surah Unified Search Bar */}
        <form onSubmit={runRemoteSearch} className="space-y-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-1.5 ps-3.5 focus-within:border-[#2563EB] dark:focus-within:border-[#FFA500] min-w-0">
            <Search className="h-4 w-4 shrink-0 text-[#64748B] dark:text-[#BDBDBD]" />
            <input
              type="search"
              size={1}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value.trim()) {
                  setRemoteMatches([]);
                  setSearchError(null);
                }
              }}
              placeholder={
                lang === 'ha'
                  ? 'Nemo Sura (misali Bakara, 36) ko Aya (misali 2:255, rahama)...'
                  : lang === 'ar'
                    ? 'ابحث عن سورة أو رقم آية (مثل 2:255) أو كلمة...'
                    : 'Search Surah (e.g. Baqara, 36), Verse (e.g. 2:255), or keyword...'
              }
              className="w-0 min-w-0 flex-1 bg-transparent py-1.5 text-sm text-[#0F172A] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-[#BDBDBD] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setRemoteMatches([]);
                  setSearchError(null);
                }}
                aria-label="Clear search"
                className="p-1.5 text-[#64748B] dark:text-[#BDBDBD] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              disabled={searchingRemote || searchQuery.trim().length < 2}
              className="rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              {searchingRemote
                ? '...'
                : parsedVerseJump
                  ? `${parsedVerseJump.surah}:${parsedVerseJump.ayah}`
                  : lang === 'ha'
                    ? 'Nemo Aya'
                    : lang === 'ar'
                      ? 'بحث'
                      : 'Search Qur’an'}
            </button>
          </div>

          {searchQuery.trim().length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: lang === 'ha' ? 'Hausa + Turanci' : 'All' },
                    { id: 'ha', label: 'Hausa (Gumi)' },
                    { id: 'en', label: 'English' },
                    { id: 'ar', label: 'العربية' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSearchScopeTab(tab.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      searchScopeTab === tab.id
                        ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                        : 'border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#64748B] dark:text-[#BDBDBD]">
                {lang === 'ha'
                  ? 'Rubuta Sura:Aya (misali 2:255) ko danna "Nemo Aya"'
                  : 'Tip: Type Surah:Ayah (e.g. 2:255) or press Search Qur’an'}
              </span>
            </div>
          )}
        </form>

        {/* Live Search Suggestions: Surah:Ayah Direct Jump, Matching Surahs, Local & Remote Verses */}
        {searchQuery.trim().length > 0 && (
          <div className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 space-y-3">
            {parsedVerseJump && (
              <button
                type="button"
                onClick={() => jumpToSurahAyah(parsedVerseJump.surah, parsedVerseJump.ayah)}
                className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#2563EB] dark:border-[#FFA500] bg-[#EFF6FF] dark:bg-[#FFA500]/15 px-4 py-2.5 text-start cursor-pointer"
              >
                <div>
                  <p className="text-xs font-bold text-[#2563EB] dark:text-[#FFA500]">
                    {lang === 'ha'
                      ? `Tsallaka Kai Tsaye zuwa Sura ${parsedVerseJump.surah}, Aya ${parsedVerseJump.ayah}`
                      : `Jump directly to ${parsedVerseJump.meta.englishName} (${parsedVerseJump.surah}:${parsedVerseJump.ayah})`}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                    {parsedVerseJump.meta.arabicName} · {parsedVerseJump.meta.englishTranslation}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500] shrink-0" />
              </button>
            )}

            {matchingSurahs.length > 0 && matchingSurahs.length < 15 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                  {lang === 'ha' ? 'Surorin da Suka Dace' : 'Matching Surahs'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {matchingSurahs.slice(0, 8).map((s) => (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => jumpToSurahAyah(s.number, 1)}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#BFDBFE] dark:border-[#333333] bg-white dark:bg-[#171717] px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                    >
                      <span className="font-mono text-[#2563EB] dark:text-[#FFA500]">
                        {s.number}.
                      </span>
                      <span>{s.englishName}</span>
                      <span dir="rtl" className="font-bold">
                        {s.arabicName}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(localMatches.length > 0 || remoteMatches.length > 0) && (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                  {lang === 'ha' ? 'Ayoyin da Aka Samu' : 'Matching Verses'}
                </p>
                {(remoteMatches.length > 0 ? remoteMatches : localMatches).map((m) => (
                  <button
                    key={`${m.surahNumber}:${m.numberInSurah}:${m.source}`}
                    type="button"
                    onClick={() => jumpToSurahAyah(m.surahNumber, m.numberInSurah)}
                    className="w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-white dark:bg-[#171717] p-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#2563EB] dark:text-[#FFA500] tabular-nums">
                        {m.surahEnglishName} ({m.surahNumber}:{m.numberInSurah})
                      </span>
                      <span dir="rtl" className="text-xs font-bold text-[#0F172A] dark:text-white">
                        {m.surahArabicName}
                      </span>
                    </div>
                    <p
                      dir={m.source === 'ar' ? 'rtl' : 'ltr'}
                      className="text-xs text-[#475569] dark:text-[#BDBDBD] line-clamp-2 leading-relaxed"
                    >
                      {m.text}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {searchError && (
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">{searchError}</p>
            )}
          </div>
        )}

        {/* Mode Switcher (30 Juz / 60 Hizb / 114 Surahs) & Reading Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DBEAFE] dark:border-[#333333]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'juz', label: lang === 'ha' ? '30 Juz (Hizb 30)' : lang === 'ar' ? '٣٠ جزءاً' : '30 Juz' },
                { id: 'hizb', label: lang === 'ha' ? 'Hizbi 60' : lang === 'ar' ? '٦٠ حزباً' : '60 Hizb' },
                { id: 'surah', label: lang === 'ha' ? 'Surori 114' : lang === 'ar' ? '١١٤ سورة' : '114 Surahs' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  void triggerHaptic('light');
                  setScope(tab.id);
                  setTargetAyahHighlight(null);
                }}
                className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  scope === tab.id
                    ? 'bg-[#2563EB] dark:bg-[#FFA500] text-white dark:text-[#0B0B0B]'
                    : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#475569] dark:text-[#BDBDBD]'
                }`}
              >
                {tab.label}
              </button>
            ))}

            {/* Direct Quick Dropdown for Current Scope */}
            {scope === 'juz' && (
              <select
                aria-label="Select Juz"
                value={selectedJuz}
                onChange={(e) => {
                  setTargetAyahHighlight(null);
                  setSelectedJuz(Number(e.target.value));
                }}
                className="min-h-[38px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-3 py-1.5 text-xs font-bold text-[#0F172A] dark:text-white"
              >
                {QURAN_JUZ_REFS.map((ref, idx) => {
                  const s = QURAN_SURAHS[ref.surah - 1];
                  return (
                    <option key={idx + 1} value={idx + 1}>
                      {lang === 'ha' ? `Juzu'i ${idx + 1}` : `Juz ${idx + 1}`} — {s?.englishName}:{ref.ayah}
                    </option>
                  );
                })}
              </select>
            )}

            {scope === 'hizb' && (
              <select
                aria-label="Select Hizb"
                value={selectedHizb}
                onChange={(e) => {
                  setTargetAyahHighlight(null);
                  setSelectedHizb(Number(e.target.value));
                }}
                className="min-h-[38px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-3 py-1.5 text-xs font-bold text-[#0F172A] dark:text-white"
              >
                {QURAN_HIZB_REFS.map((ref, idx) => {
                  const s = QURAN_SURAHS[ref.surah - 1];
                  return (
                    <option key={idx + 1} value={idx + 1}>
                      {lang === 'ha' ? `Hizbi ${idx + 1}` : `Hizb ${idx + 1}`} — {s?.englishName}:{ref.ayah}
                    </option>
                  );
                })}
              </select>
            )}

            {scope === 'surah' && (
              <select
                aria-label="Select Surah"
                value={selectedSurah}
                onChange={(e) => {
                  setTargetAyahHighlight(null);
                  setSelectedSurah(Number(e.target.value));
                }}
                className="min-h-[38px] rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-3 py-1.5 text-xs font-bold text-[#0F172A] dark:text-white"
              >
                {QURAN_SURAHS.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.englishName} ({s.arabicName})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Translation, Layout & Font Size Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Translation language"
              value={translation}
              onChange={(e) => setTranslation(e.target.value as TranslationPref)}
              className="min-h-[36px] rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-2.5 py-1 text-xs font-semibold text-[#0F172A] dark:text-white"
            >
              <option value="ha">
                {lang === 'ha' ? 'Fassarar Hausa (Gumi)' : 'Hausa (Gumi)'}
              </option>
              <option value="en">English (Saheeh)</option>
              <option value="both">Hausa + English</option>
              <option value="none">
                {lang === 'ha' ? 'Larabci Kawai' : lang === 'ar' ? 'العربية فقط' : 'Arabic Only'}
              </option>
            </select>

            <button
              type="button"
              onClick={() => setDisplayMode((m) => (m === 'verses' ? 'mushaf' : 'verses'))}
              className="min-h-[36px] rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-2.5 py-1 text-xs font-semibold text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer whitespace-nowrap"
            >
              {displayMode === 'verses'
                ? lang === 'ha'
                  ? 'Yanayin Mushaf'
                  : 'Mushaf Flow'
                : lang === 'ha'
                  ? 'Aya-da-Aya'
                  : 'Verse View'}
            </button>

            <div className="inline-flex items-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B]">
              <button
                type="button"
                onClick={() => setFontSize((f) => Math.max(20, f - 2))}
                aria-label="Decrease Arabic font size"
                className="p-1.5 text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="px-2 text-[11px] font-mono tabular-nums text-[#0F172A] dark:text-white">
                {fontSize}px
              </span>
              <button
                type="button"
                onClick={() => setFontSize((f) => Math.min(42, f + 2))}
                aria-label="Increase Arabic font size"
                className="p-1.5 text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Expandable 30 Juz / 60 Hizb / 114 Surahs Visual Selector Grid */}
      {pickerOpen && (
        <section className="rounded-2xl border border-[#BFDBFE] dark:border-[#333333] bg-white dark:bg-[#171717] p-4 sm:p-5 space-y-4 shadow-sm ht-page-enter">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
              {scope === 'juz'
                ? lang === 'ha'
                  ? 'Zaɓi Ɗaya Daga Cikin Juzu’ai 30 (30 Juz)'
                  : 'Choose from 30 Juz'
                : scope === 'hizb'
                  ? lang === 'ha'
                    ? 'Zaɓi Ɗaya Daga Cikin Hizbobi 60'
                    : 'Choose from 60 Hizb'
                  : lang === 'ha'
                    ? 'Dukkan Surori 114'
                    : 'All 114 Surahs'}
            </h2>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="rounded-lg p-1.5 text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {scope === 'juz' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2">
              {QURAN_JUZ_REFS.map((ref, i) => {
                const n = i + 1;
                const s = QURAN_SURAHS[ref.surah - 1];
                const active = selectedJuz === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setSelectedJuz(n);
                      setTargetAyahHighlight(null);
                      setPickerOpen(false);
                    }}
                    className={`rounded-xl border p-2.5 text-start cursor-pointer transition-colors ${
                      active
                        ? 'border-[#2563EB] bg-[#2563EB] text-white dark:border-[#FFA500] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                        : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                    }`}
                  >
                    <p className="text-xs font-bold tabular-nums">Juz {n}</p>
                    <p className={`text-[11px] truncate ${active ? 'opacity-90' : 'text-[#475569] dark:text-[#BDBDBD]'}`}>
                      {s?.englishName}:{ref.ayah}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : scope === 'hizb' ? (
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-10 gap-2 max-h-72 overflow-y-auto">
              {QURAN_HIZB_REFS.map((ref, i) => {
                const n = i + 1;
                const s = QURAN_SURAHS[ref.surah - 1];
                const active = selectedHizb === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setSelectedHizb(n);
                      setTargetAyahHighlight(null);
                      setPickerOpen(false);
                    }}
                    className={`rounded-xl border p-2 text-start cursor-pointer transition-colors ${
                      active
                        ? 'border-[#2563EB] bg-[#2563EB] text-white dark:border-[#FFA500] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                        : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                    }`}
                  >
                    <p className="text-xs font-bold tabular-nums">Hizb {n}</p>
                    <p className={`text-[10px] truncate ${active ? 'opacity-90' : 'text-[#475569] dark:text-[#BDBDBD]'}`}>
                      {s?.englishName}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-80 overflow-y-auto">
              {QURAN_SURAHS.map((s) => {
                const active = selectedSurah === s.number;
                return (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => jumpToSurahAyah(s.number, 1)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-start cursor-pointer ${
                      active
                        ? 'border-[#2563EB] bg-[#EFF6FF] dark:border-[#FFA500] dark:bg-[#FFA500]/15'
                        : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-7 w-7 rounded-lg bg-[#2563EB]/10 dark:bg-[#FFA500]/15 text-[#2563EB] dark:text-[#FFA500] text-xs font-mono font-bold tabular-nums flex items-center justify-center shrink-0">
                        {s.number}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] dark:text-white truncate">
                          {s.englishName}
                        </p>
                        <p className="text-[10px] text-[#475569] dark:text-[#BDBDBD] truncate">
                          {s.englishTranslation} · {s.ayahCount}
                        </p>
                      </div>
                    </div>
                    <span
                      dir="rtl"
                      className="text-base font-bold text-[#2563EB] dark:text-[#FFA500] shrink-0"
                    >
                      {s.arabicName}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Bookmarks Drawer */}
      {bookmarksOpen && (
        <section className="rounded-2xl border border-[#BFDBFE] dark:border-[#333333] bg-white dark:bg-[#171717] p-4 sm:p-5 space-y-3 shadow-sm ht-page-enter">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
              {lang === 'ha' ? 'Ayoyin da Aka Ajiye (Bookmarks)' : 'Bookmarked Ayahs'}
            </h2>
            <button
              type="button"
              onClick={() => setBookmarksOpen(false)}
              className="p-1 text-[#475569] dark:text-[#BDBDBD] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {bookmarks.length === 0 ? (
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
              {lang === 'ha'
                ? 'Babu ayar da ka ajiye tukuna. Danna alamar Bookmark a jikin kowace aya.'
                : 'No bookmarked verses yet. Tap the bookmark icon on any Ayah.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {bookmarks.map((b) => (
                <button
                  key={`${b.surahNumber}:${b.numberInSurah}`}
                  type="button"
                  onClick={() => jumpToSurahAyah(b.surahNumber, b.numberInSurah)}
                  className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer space-y-1"
                >
                  <p className="text-xs font-bold text-[#2563EB] dark:text-[#FFA500] tabular-nums">
                    {b.surahName} ({b.surahNumber}:{b.numberInSurah})
                  </p>
                  <p
                    dir="rtl"
                    className="text-sm text-[#0F172A] dark:text-white truncate font-['Amiri','Noto_Sans_Arabic',serif]"
                  >
                    {b.arabicPreview}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Orthographic Care Notice & Audio Auto-Advance Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#475569] dark:text-[#BDBDBD]">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
          <span>
            {lang === 'ha'
              ? 'Rubutun Uthmani Sahihi tare da cikakkun haruffa da wasulla'
              : lang === 'ar'
                ? 'الرسم العثماني الموثق بكامل الحركات والتشكيل'
                : 'Verified Uthmani script with complete diacritics (Harakat)'}
          </span>
        </span>
        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoAdvanceAudio}
            onChange={(e) => setAutoAdvanceAudio(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#2563EB] dark:accent-[#FFA500]"
          />
          <Volume2 className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
          <span>
            {lang === 'ha'
              ? 'Ci gaba da tilawa kai tsaye'
              : lang === 'ar'
                ? 'متابعة التلاوة تلقائياً'
                : 'Auto-advance recitation'}
          </span>
        </label>
      </div>

      {/* Main Qur'an Body */}
      {loading ? (
        <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-white dark:bg-[#171717] p-12 text-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#2563EB] dark:text-[#FFA500] mx-auto" />
          <p className="text-sm font-medium text-[#475569] dark:text-[#BDBDBD]">
            {lang === 'ha'
              ? 'Ana buɗe Al-Kur’ani Mai Girma...'
              : lang === 'ar'
                ? 'جارٍ تحميل القرآن الكريم...'
                : 'Loading the Holy Qur’an...'}
          </p>
        </div>
      ) : errorMsg ? (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-[#171717] p-8 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-red-500 mx-auto" />
          <p className="text-sm text-[#0F172A] dark:text-white">{errorMsg}</p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2 text-xs font-bold text-white dark:text-[#0B0B0B] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{lang === 'ha' ? 'Sake Gwadawa' : 'Retry'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {surahBlocks.map((block) => {
            const firstAyah = block.items[0];
            const splitFirst = firstAyah
              ? splitOpeningBismillah(
                  firstAyah.uthmani,
                  firstAyah.surahNumber,
                  firstAyah.numberInSurah
                )
              : { showSurahBismillah: false, bodyText: '' };

            return (
              <section
                key={`block-${block.surahNumber}-${firstAyah?.numberInSurah}`}
                className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-white dark:bg-[#171717] overflow-hidden shadow-sm"
              >
                {/* Surah Ornamental Header */}
                <div className="border-b border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#141414] px-5 py-4 text-center space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#2563EB] dark:text-[#FFA500]">
                    <span className="tabular-nums">
                      {block.surahNumber}. {block.surahEnglishName}
                    </span>
                    <span dir="rtl" className="text-base sm:text-lg font-bold">
                      {block.surahArabicName}
                    </span>
                  </div>
                  {splitFirst.showSurahBismillah && (
                    <p
                      dir="rtl"
                      lang="ar"
                      className="pt-1 text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#FFA500] font-['Amiri','Noto_Sans_Arabic',serif]"
                    >
                      {BISMILLAH_UTHMANI}
                    </p>
                  )}
                </div>

                {displayMode === 'mushaf' ? (
                  <div
                    dir="rtl"
                    lang="ar"
                    style={{ fontSize: `${fontSize}px` }}
                    className="p-5 sm:p-8 leading-[2.45] text-justify text-[#0F172A] dark:text-white font-['Amiri','Noto_Sans_Arabic',serif]"
                  >
                    {block.items.map((a) => {
                      const key = `${a.surahNumber}:${a.numberInSurah}`;
                      const isTarget = targetAyahHighlight === key;
                      const isAyahPlaying = playingGlobalAyah === a.globalNumber;
                      const { bodyText } = splitOpeningBismillah(
                        a.uthmani,
                        a.surahNumber,
                        a.numberInSurah
                      );
                      return (
                        <span
                          key={a.globalNumber}
                          ref={(el) => {
                            ayahRefs.current[key] = el;
                          }}
                          onClick={() => playAyahAudio(a.globalNumber)}
                          title={
                            lang === 'ha'
                              ? 'Danna don sauraron tilawar wannan aya'
                              : 'Tap to listen to this Ayah'
                          }
                          className={`inline cursor-pointer rounded-md px-0.5 transition-colors ${
                            isAyahPlaying
                              ? 'bg-[#2563EB]/15 dark:bg-[#FFA500]/20 text-[#1D4ED8] dark:text-[#FFA500]'
                              : isTarget
                                ? 'bg-[#DBEAFE] dark:bg-[#FFA500]/20'
                                : 'hover:bg-[#EFF6FF] dark:hover:bg-[#242424]'
                          }`}
                        >
                          {bodyText}{' '}
                          <span className="inline-block text-[#2563EB] dark:text-[#FFA500] text-[0.78em] mx-1 select-none">
                            ﴿{toArabicIndicDigits(a.numberInSurah)}﴾
                          </span>{' '}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0] dark:divide-[#262626]">
                    {block.items.map((a) => {
                      const key = `${a.surahNumber}:${a.numberInSurah}`;
                      const isTarget = targetAyahHighlight === key;
                      const isAyahPlaying = playingGlobalAyah === a.globalNumber;
                      const isBookmarked = bookmarks.some(
                        (b) =>
                          b.surahNumber === a.surahNumber &&
                          b.numberInSurah === a.numberInSurah
                      );
                      const { bodyText } = splitOpeningBismillah(
                        a.uthmani,
                        a.surahNumber,
                        a.numberInSurah
                      );

                      return (
                        <article
                          key={a.globalNumber}
                          ref={(el) => {
                            ayahRefs.current[key] = el;
                          }}
                          className={`p-4 sm:p-6 space-y-3.5 transition-colors ${
                            isAyahPlaying
                              ? 'bg-[#EFF6FF] dark:bg-[#FFA500]/10'
                              : isTarget
                                ? 'bg-[#DBEAFE]/60 dark:bg-[#FFA500]/15'
                                : ''
                          }`}
                        >
                          {/* Ayah Metadata & Controls Row */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-xs font-mono font-bold tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                              <span>
                                {a.surahNumber}:{a.numberInSurah}
                              </span>
                              <span className="text-[11px] font-sans font-normal text-[#64748B] dark:text-[#BDBDBD]">
                                · Juz {a.juz} · p.{a.page}
                                {a.hasSajda ? ' · Sajdah ۩' : ''}
                              </span>
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => playAyahAudio(a.globalNumber)}
                                aria-label={isAyahPlaying ? 'Pause Ayah' : 'Play Ayah'}
                                className={`min-h-[34px] inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                                  isAyahPlaying
                                    ? 'border-[#2563EB] bg-[#2563EB] text-white dark:border-[#FFA500] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                                    : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                                }`}
                              >
                                {isAyahPlaying ? (
                                  <Pause className="h-3.5 w-3.5" />
                                ) : (
                                  <Play className="h-3.5 w-3.5 fill-current" />
                                )}
                                <span className="hidden sm:inline">
                                  {isAyahPlaying
                                    ? lang === 'ha'
                                      ? 'Tsayar'
                                      : 'Pause'
                                    : lang === 'ha'
                                      ? 'Saurara'
                                      : 'Listen'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => toggleBookmark(a)}
                                aria-label="Bookmark Ayah"
                                className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border cursor-pointer ${
                                  isBookmarked
                                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFA500]'
                                    : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB]'
                                }`}
                              >
                                <Bookmark
                                  className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`}
                                />
                              </button>

                              <button
                                type="button"
                                onClick={() => void copyVerse(a)}
                                aria-label="Copy Ayah"
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                              >
                                {copiedAyahKey === key ? (
                                  <Check className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setPosterSeed({
                                    title: `${a.surahEnglishName} (${a.surahNumber}:${a.numberInSurah})`,
                                    arabic: bodyText,
                                    body: a.hausa || a.english || a.surahEnglishName,
                                    author: 'Al-Qur’an Al-Kareem · Hanyar Tsira',
                                  })
                                }
                                aria-label="Create Ayah Poster"
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                              >
                                <ImageIcon className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Verbatim Uthmani Arabic Text */}
                          <p
                            dir="rtl"
                            lang="ar"
                            style={{ fontSize: `${fontSize}px` }}
                            className="text-right leading-[2.35] text-[#0F172A] dark:text-white font-['Amiri','Noto_Sans_Arabic',serif]"
                          >
                            {bodyText}{' '}
                            <span className="inline-block text-[#2563EB] dark:text-[#FFA500] text-[0.76em] mx-1 select-none">
                              ﴿{toArabicIndicDigits(a.numberInSurah)}﴾
                            </span>
                          </p>

                          {/* Translations */}
                          {(translation === 'ha' || translation === 'both') && a.hausa && (
                            <p className="text-sm text-[#334155] dark:text-[#D4D4D4] leading-relaxed">
                              {translation === 'both' && (
                                <strong className="text-xs uppercase text-[#2563EB] dark:text-[#FFA500] me-1.5">
                                  Hausa:
                                </strong>
                              )}
                              {a.hausa}
                            </p>
                          )}

                          {(translation === 'en' || translation === 'both') && a.english && (
                            <p className="text-sm text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
                              {translation === 'both' && (
                                <strong className="text-xs uppercase text-[#2563EB] dark:text-[#FFA500] me-1.5">
                                  English:
                                </strong>
                              )}
                              {a.english}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          {/* Bottom Prev / Next Juz / Hizb / Surah Navigation */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={!canGoPrev}
              onClick={goPrevUnit}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-white dark:bg-[#171717] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white hover:border-[#2563EB] dark:hover:border-[#FFA500] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>
                {scope === 'juz'
                  ? `Juz ${Math.max(1, selectedJuz - 1)}`
                  : scope === 'hizb'
                    ? `Hizb ${Math.max(1, selectedHizb - 1)}`
                    : lang === 'ha'
                      ? 'Sura Ta Baya'
                      : 'Previous Surah'}
              </span>
            </button>

            <button
              type="button"
              disabled={!canGoNext}
              onClick={goNextUnit}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] px-4 py-2.5 text-xs sm:text-sm font-bold text-white dark:text-[#0B0B0B] disabled:opacity-40 cursor-pointer"
            >
              <span>
                {scope === 'juz'
                  ? `Juz ${Math.min(30, selectedJuz + 1)}`
                  : scope === 'hizb'
                    ? `Hizb ${Math.min(60, selectedHizb + 1)}`
                    : lang === 'ha'
                      ? 'Sura Ta Gaba'
                      : 'Next Surah'}
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {posterSeed && <QuotePosterModal seed={posterSeed} onClose={() => setPosterSeed(null)} />}
    </div>
  );
}
