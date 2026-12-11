import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Compass,
  Flame,
  HelpCircle,
  Loader2,
  MapPin,
  Moon,
  Navigation,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { AutoGlidingStrip } from '../components/AutoGlidingStrip';
import { IslamicCalendar } from '../components/IslamicCalendar';
import { HisnulMuslimSection, IslamicToolsSuite } from '../components/IslamicToolsSuite';
import { useAuth } from '../context/AuthContext';
import { ASMA_UL_HUSNA, type AsmaName } from '../data/asmaUlHusna';
import {
  ISLAMIC_QUIZ_QUESTIONS,
  type IslamicQuizQuestion,
  loadCustomQuizQuestions,
  mergeQuizQuestions,
  readCachedCustomQuizQuestions,
} from '../data/islamicQuiz';
import {
  getTasbihSoundEnabled,
  playTasbihTone,
  setTasbihSoundEnabled,
} from '../lib/communityTools';
import { getLocalDayKey, recordQuizAnswered } from '../lib/ibadahTracker';
import { triggerHaptic } from '../lib/native';
import {
  calculatePrayerSchedule,
  calculateQiblaBearing,
  detectBestUserLocation,
  formatCountdownHMS,
  getCardinalDirection,
  getHijriDateFormatted,
  getSavedPrayerLocation,
  loadPrayerTimeSettings,
  PRAYER_CALCULATION_METHODS,
  PRAYER_CITY_PRESETS,
  type PrayerLocationPreset,
  type PrayerTimeSettings,
  readCachedPrayerTimeSettings,
  savePrayerLocation,
} from '../lib/prayerTimes';

interface DhikrPreset {
  id: string;
  arabic: string;
  translit: string;
  meaningEn: string;
  meaningHa: string;
  meaningAr: string;
  defaultTarget: number;
}

interface AdhkarItem {
  id: string;
  period: 'morning' | 'evening';
  titleEn: string;
  titleHa: string;
  titleAr: string;
  arabic: string;
  translit: string;
  meaningEn: string;
  meaningHa: string;
  repeatTarget: number;
}

const DHIKR_PRESETS: DhikrPreset[] = [
  {
    id: 'subhanallah',
    arabic: 'سُبْحَانَ اللَّهِ',
    translit: 'SubhanAllah',
    meaningEn: 'Glory be to Allah',
    meaningHa: 'Tsarki ya tabbata ga Allah',
    meaningAr: 'تنزيه الله عن كل نقص',
    defaultTarget: 33,
  },
  {
    id: 'alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    translit: 'Alhamdulillah',
    meaningEn: 'All praise is due to Allah',
    meaningHa: 'Godiya ta tabbata ga Allah',
    meaningAr: 'الثناء والشكر لله',
    defaultTarget: 33,
  },
  {
    id: 'allahuakbar',
    arabic: 'اللَّهُ أَكْبَرُ',
    translit: 'Allahu Akbar',
    meaningEn: 'Allah is the Greatest',
    meaningHa: 'Allah ne Mafi Girma',
    meaningAr: 'الله أعظم من كل شيء',
    defaultTarget: 34,
  },
  {
    id: 'tahlil',
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ',
    translit: 'La ilaha illAllah',
    meaningEn: 'There is none worthy of worship except Allah',
    meaningHa: 'Babu abin bautawa da gaskiya sai Allah',
    meaningAr: 'كلمة التوحيد الخالصة',
    defaultTarget: 100,
  },
  {
    id: 'istighfar',
    arabic: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
    translit: 'Astaghfirullaha wa atubu ilayh',
    meaningEn: 'I seek Allah’s forgiveness and repent to Him',
    meaningHa: 'Ina neman gafarar Allah kuma ina tuba zuwa gare Shi',
    meaningAr: 'طلب المغفرة والتوبة إلى الله',
    defaultTarget: 100,
  },
  {
    id: 'salawat',
    arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    translit: 'Allahumma salli wa sallim ‘ala Nabiyyina Muhammad',
    meaningEn: 'O Allah, send peace and blessings upon Prophet Muhammad ﷺ',
    meaningHa: 'Ya Allah ka yi salati da aminci ga Annabinmu Muhammad ﷺ',
    meaningAr: 'الصلاة والسلام على النبي ﷺ',
    defaultTarget: 100,
  },
];

const ADHKAR_LIST: AdhkarItem[] = [
  {
    id: 'morning-1',
    period: 'morning',
    titleEn: 'Sayyidul Istighfar (Master Supplication for Forgiveness)',
    titleHa: 'Shugaban Istigfari',
    titleAr: 'سيد الاستغفار',
    arabic:
      'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    translit:
      'Allahumma Anta Rabbi la ilaha illa Anta, khalaqtani wa ana ‘abduka...',
    meaningEn: 'O Allah, You are my Lord, none has the right to be worshipped except You. You created me and I am Your servant...',
    meaningHa: 'Ya Allah Kai ne Ubangijina, babu abin bautawa da gaskiya sai Kai. Ka halicce ni kuma ni bawanKa ne...',
    repeatTarget: 1,
  },
  {
    id: 'morning-2',
    period: 'morning',
    titleEn: 'Protection Throughout the Day',
    titleHa: 'Kariya a Cikin Yini',
    titleAr: 'الحفظ من كل سوء',
    arabic:
      'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    translit:
      'Bismillahi allazi la yadurru ma’a ismihi shay’un fil-ardi wa la fis-sama’i wa Huwas-Sami‘ul-‘Alim',
    meaningEn: 'In the Name of Allah, with whose Name nothing on earth or in the heavens can cause harm, and He is the All-Hearing, All-Knowing.',
    meaningHa: 'Da sunan Allah Wanda tare da sunanSa babu abin da ke cutarwa a ƙasa ko a sama, kuma Shi ne Mai ji, Masani.',
    repeatTarget: 3,
  },
  {
    id: 'morning-3',
    period: 'morning',
    titleEn: 'Contentment with Islam',
    titleHa: 'Yardar da Addinin Musulunci',
    titleAr: 'الرضا بالله رباً',
    arabic:
      'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    translit: 'Raditu billahi Rabban, wa bil-Islami dinan, wa bi Muhammadin ﷺ nabiyyan',
    meaningEn: 'I am pleased with Allah as my Lord, Islam as my religion, and Muhammad ﷺ as my Prophet.',
    meaningHa: 'Na yarda da Allah a matsayin Ubangiji, da Musulunci a matsayin addini, da Muhammad ﷺ a matsayin Annabi.',
    repeatTarget: 3,
  },
  {
    id: 'evening-1',
    period: 'evening',
    titleEn: 'Evening Reliance Upon Allah',
    titleHa: 'Dogaro ga Allah da Yamma',
    titleAr: 'أذكار المساء والتوكل',
    arabic:
      'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    translit:
      'Amsayna wa amsal-mulku lillah, wal-hamdu lillah, la ilaha illAllahu wahdahu la sharika lah...',
    meaningEn: 'We have reached the evening and at this very time all sovereignty belongs to Allah, and all praise is for Allah.',
    meaningHa: 'Mun shiga maraice kuma mulki gaba ɗaya na Allah ne, godiya ta tabbata ga Allah.',
    repeatTarget: 1,
  },
  {
    id: 'evening-2',
    period: 'evening',
    titleEn: 'Seeking Refuge in Allah’s Perfect Words',
    titleHa: 'Neman Tsari da Kalmomin Allah',
    titleAr: 'التعوذ بكلمات الله التامات',
    arabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    translit: 'A‘udhu bikalimatillahit-tammati min sharri ma khalaq',
    meaningEn: 'I seek refuge in the Perfect Words of Allah from the evil of what He has created.',
    meaningHa: 'Ina neman tsari da cikakkun kalmomin Allah daga sharrin abin da Ya halitta.',
    repeatTarget: 3,
  },
  {
    id: 'evening-3',
    period: 'evening',
    titleEn: 'Sufficiency of Allah',
    titleHa: 'Allah Ya Ishe Ni',
    titleAr: 'حسبي الله',
    arabic: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ',
    translit: 'HasbiyAllahu la ilaha illa Huwa, ‘alayhi tawakkaltu wa Huwa Rabbul-‘Arshil-‘Azim',
    meaningEn: 'Allah is sufficient for me; none has the right to be worshipped except Him. Upon Him I rely, and He is the Lord of the Mighty Throne.',
    meaningHa: 'Allah ya ishe ni, babu abin bautawa da gaskiya sai Shi, gare Shi na dogara kuma Shi ne Ubangijin Al’arshi Mai Girma.',
    repeatTarget: 7,
  },
];

const TARGET_OPTIONS = [33, 99, 100, 1000];

function getDateOffsetKey(daysAgo: number): string {
  return getLocalDayKey(-daysAgo);
}

export type AdhkarMode = 'tasbih' | 'duas' | 'prayer' | 'calendar' | 'tools' | 'quiz' | 'asma';

export function AdhkarPage({
  activeMode,
  onModeChange,
}: {
  activeMode?: AdhkarMode;
  onModeChange?: (mode: AdhkarMode) => void;
}) {
  const { lang, t } = useAuth();
  const todayKey = getLocalDayKey();
  const yesterdayKey = getDateOffsetKey(1);

  const [internalMode, setInternalMode] = useState<AdhkarMode>(activeMode || 'tasbih');
  const mode = activeMode ?? internalMode;
  const setMode = (next: AdhkarMode) => {
    setInternalMode(next);
    if (onModeChange) onModeChange(next);
  };

  useEffect(() => {
    if (activeMode) setInternalMode(activeMode);
  }, [activeMode]);

  const [selectedId, setSelectedId] = useState<string>('subhanallah');
  const [customDhikr, setCustomDhikr] = useState<DhikrPreset | null>(null);
  const [tapRippleKey, setTapRippleKey] = useState(0);
  const [tasbihSound, setTasbihSound] = useState<boolean>(() => getTasbihSoundEnabled());
  const [count, setCount] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('ht_tasbih_count');
      return raw ? Number(raw) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [target, setTarget] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('ht_tasbih_target');
      return raw ? Number(raw) || 33 : 33;
    } catch {
      return 33;
    }
  });
  const [dailyTotal, setDailyTotal] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ht_tasbih_daily') || '{}') as {
        date?: string;
        total?: number;
      };
      return saved.date === todayKey ? saved.total || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [streak, setStreak] = useState<{ lastDate: string; count: number }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ht_dhikr_streak') || '{}') as {
        lastDate?: string;
        count?: number;
      };
      if (saved.lastDate === todayKey || saved.lastDate === yesterdayKey) {
        return { lastDate: saved.lastDate, count: Number(saved.count) || 0 };
      }
      return { lastDate: '', count: 0 };
    } catch {
      return { lastDate: '', count: 0 };
    }
  });
  const [adhkarPeriod, setAdhkarPeriod] = useState<'morning' | 'evening'>('morning');
  const [adhkarProgress, setAdhkarProgress] = useState<Record<string, number>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ht_adhkar_progress') || '{}') as {
        date?: string;
        counts?: Record<string, number>;
      };
      return saved.date === todayKey && saved.counts ? saved.counts : {};
    } catch {
      return {};
    }
  });

  // 99 Names of Allah state
  const [asmaSearch, setAsmaSearch] = useState('');
  const [memorizedNums, setMemorizedNums] = useState<number[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('ht_asma_memorized') || '[]') as number[];
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  });

  // 7-Day Dhikr Activity History
  const [tasbihHistory, setTasbihHistory] = useState<Record<string, number>>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('ht_tasbih_history_v1') || '{}') as Record<
        string,
        number
      >;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });

  // Prayer Times & Qibla state
  const [prayerLoc, setPrayerLoc] = useState<PrayerLocationPreset>(() => getSavedPrayerLocation());
  const [prayerSettings, setPrayerSettings] = useState<PrayerTimeSettings>(() =>
    readCachedPrayerTimeSettings()
  );
  const [cityFilter, setCityFilter] = useState('');
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [compassHeading, setCompassHeading] = useState<number | null>(null);
  const [compassEnabled, setCompassEnabled] = useState(false);
  const [compassHasSensor, setCompassHasSensor] = useState(true);
  const smoothAngleRef = useRef<number | null>(null);

  // Islamic Quiz state (built-in + Admin-added custom questions)
  const [quizQuestions, setQuizQuestions] = useState<IslamicQuizQuestion[]>(() =>
    mergeQuizQuestions(readCachedCustomQuizQuestions())
  );
  const [quizOrder, setQuizOrder] = useState<number[]>(() =>
    mergeQuizQuestions(readCachedCustomQuizQuestions()).map((_, i) => i)
  );
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const activePreset =
    customDhikr || DHIKR_PRESETS.find((d) => d.id === selectedId) || DHIKR_PRESETS[0];

  useEffect(() => {
    let active = true;
    void loadCustomQuizQuestions().then((customList) => {
      if (!active) return;
      const merged = mergeQuizQuestions(customList);
      setQuizQuestions(merged);
      setQuizOrder((prev) => (prev.length === merged.length ? prev : merged.map((_, i) => i)));
    });
    return () => {
      active = false;
    };
  }, [mode]);

  useEffect(() => {
    let active = true;
    void loadPrayerTimeSettings().then((loaded) => {
      if (active) {
        setPrayerSettings(loaded);
        setPrayerLoc(getSavedPrayerLocation());
      }
    });
    const onSettingsSync = () => {
      setPrayerSettings(readCachedPrayerTimeSettings());
      setPrayerLoc(getSavedPrayerLocation());
    };
    window.addEventListener('ht-prayer-settings-updated', onSettingsSync);
    window.addEventListener('ht-prayer-location-updated', onSettingsSync);
    return () => {
      active = false;
      window.removeEventListener('ht-prayer-settings-updated', onSettingsSync);
      window.removeEventListener('ht-prayer-location-updated', onSettingsSync);
    };
  }, []);

  useEffect(() => {
    if (mode !== 'prayer' && mode !== 'calendar') return;
    const timer = window.setInterval(() => setNowTick(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    if (!compassEnabled) {
      smoothAngleRef.current = null;
      return;
    }
    let receivedAnyReading = false;
    let receivedAbsolute = false;

    const handleOrientation = (e: DeviceOrientationEvent, isAbsoluteEvt: boolean) => {
      const webkitEvt = e as DeviceOrientationEvent & { webkitCompassHeading?: number };
      let heading: number | null = null;

      if (typeof webkitEvt.webkitCompassHeading === 'number' && !Number.isNaN(webkitEvt.webkitCompassHeading)) {
        heading = Math.round(webkitEvt.webkitCompassHeading);
        receivedAbsolute = true;
      } else if (typeof e.alpha === 'number') {
        if (isAbsoluteEvt || e.absolute) {
          receivedAbsolute = true;
          heading = Math.round((360 - e.alpha) % 360);
        } else if (!receivedAbsolute) {
          heading = Math.round((360 - e.alpha) % 360);
        }
      }

      if (heading !== null) {
        receivedAnyReading = true;
        setCompassHasSensor(true);
        setCompassHeading((heading + 360) % 360);
      }
    };

    const onAbs = (e: Event) => handleOrientation(e as DeviceOrientationEvent, true);
    const onRel = (e: Event) => handleOrientation(e as DeviceOrientationEvent, false);

    window.addEventListener('deviceorientationabsolute', onAbs, true);
    window.addEventListener('deviceorientation', onRel, true);

    const sensorCheckTimer = window.setTimeout(() => {
      if (!receivedAnyReading) {
        setCompassHasSensor(false);
      }
    }, 1800);

    return () => {
      window.clearTimeout(sensorCheckTimer);
      window.removeEventListener('deviceorientationabsolute', onAbs, true);
      window.removeEventListener('deviceorientation', onRel, true);
    };
  }, [compassEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('ht_tasbih_count', String(count));
    } catch {
      // ignore storage error
    }
  }, [count]);

  useEffect(() => {
    try {
      localStorage.setItem('ht_tasbih_target', String(target));
    } catch {
      // ignore storage error
    }
  }, [target]);

  useEffect(() => {
    try {
      localStorage.setItem('ht_tasbih_daily', JSON.stringify({ date: todayKey, total: dailyTotal }));
    } catch {
      // ignore storage error
    }
    window.dispatchEvent(new Event('ht-ibadah-updated'));
    setTasbihHistory((prev) => {
      const next = { ...prev, [todayKey]: dailyTotal };
      try {
        localStorage.setItem('ht_tasbih_history_v1', JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, [dailyTotal, todayKey]);

  useEffect(() => {
    try {
      localStorage.setItem('ht_dhikr_streak', JSON.stringify(streak));
    } catch {
      // ignore storage error
    }
    window.dispatchEvent(new Event('ht-ibadah-updated'));
  }, [streak]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'ht_adhkar_progress',
        JSON.stringify({ date: todayKey, counts: adhkarProgress })
      );
    } catch {
      // ignore storage error
    }
  }, [adhkarProgress, todayKey]);

  useEffect(() => {
    try {
      localStorage.setItem('ht_asma_memorized', JSON.stringify(memorizedNums));
    } catch {
      // ignore storage error
    }
  }, [memorizedNums]);

  const bumpStreakForToday = () => {
    setStreak((prev) => {
      if (prev.lastDate === todayKey && prev.count > 0) return prev;
      if (prev.lastDate === yesterdayKey) {
        return { lastDate: todayKey, count: prev.count + 1 };
      }
      return { lastDate: todayKey, count: 1 };
    });
  };

  const handleTapTasbih = () => {
    const next = count + 1;
    setCount(next);
    setDailyTotal((prev) => prev + 1);
    setTapRippleKey((k) => k + 1);
    bumpStreakForToday();
    const isRoundDone = next % target === 0;
    void triggerHaptic(isRoundDone ? 'heavy' : 'light');
    if (tasbihSound) {
      playTasbihTone(isRoundDone);
    }
  };

  const handleDetectGps = async () => {
    if (gpsLoading) return;
    void triggerHaptic('light');
    setGpsLoading(true);
    setGpsStatus(null);
    const res = await detectBestUserLocation(lang);
    setGpsLoading(false);
    if (res.ok && res.location) {
      setPrayerLoc(res.location);
      savePrayerLocation(res.location);
      setGpsStatus({
        type: 'ok',
        text: res.message || res.location.name,
      });
    } else {
      setGpsStatus({
        type: 'err',
        text:
          res.error ||
          (lang === 'ha'
            ? 'Ba a iya gano GPS ba. Zaɓi jiharka daga jerin jihohi.'
            : 'Unable to detect location. Choose your State from the list.'),
      });
    }
  };

  const toggleLiveCompass = async () => {
    if (compassEnabled) {
      setCompassEnabled(false);
      setCompassHeading(null);
      return;
    }
    setCompassHasSensor(true);
    const devOri = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (devOri && typeof devOri.requestPermission === 'function') {
      try {
        const res = await devOri.requestPermission();
        if (res === 'granted') {
          setCompassEnabled(true);
        } else {
          setCompassHasSensor(false);
        }
      } catch {
        setCompassEnabled(false);
        setCompassHasSensor(false);
      }
    } else {
      setCompassEnabled(true);
    }
  };

  const handleSelectPreset = (preset: DhikrPreset) => {
    setCustomDhikr(null);
    setSelectedId(preset.id);
    setCount(0);
    setTarget(preset.defaultTarget);
  };

  const handleTapAdhkar = (item: AdhkarItem) => {
    setAdhkarProgress((prev) => {
      const current = prev[item.id] || 0;
      if (current >= item.repeatTarget) return prev;
      void triggerHaptic('light');
      bumpStreakForToday();
      return { ...prev, [item.id]: current + 1 };
    });
  };

  const toggleMemorized = (num: number) => {
    void triggerHaptic('light');
    setMemorizedNums((prev) =>
      prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num]
    );
  };

  const practiceNameInTasbih = (name: AsmaName) => {
    setCustomDhikr({
      id: `asma-${name.num}`,
      arabic: `يَا ${name.ar}`,
      translit: `Ya ${name.translit.replace(/^(Al-|Ar-|As-|Ash-|At-|Az-|Ad-|An-)/i, '')}`,
      meaningEn: name.en,
      meaningHa: name.ha,
      meaningAr: name.ar,
      defaultTarget: 99,
    });
    setCount(0);
    setTarget(99);
    setMode('tasbih');
  };

  const filteredNames = useMemo(() => {
    const q = asmaSearch.trim().toLowerCase();
    if (!q) return ASMA_UL_HUSNA;
    return ASMA_UL_HUSNA.filter(
      (item) =>
        String(item.num) === q ||
        item.ar.includes(q) ||
        item.translit.toLowerCase().includes(q) ||
        item.en.toLowerCase().includes(q) ||
        item.ha.toLowerCase().includes(q)
    );
  }, [asmaSearch]);

  const progressRatio = Math.min(1, (count % target === 0 && count > 0 ? target : count % target) / target);
  const circleRadius = 74;
  const circumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <div className="space-y-6 sm:space-y-8 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            {t.adhkar.title}
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#BDBDBD]">{t.adhkar.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#171717] px-3.5 py-2 text-end">
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-[#FFA500]">
              <Flame className="h-3.5 w-3.5" />
              <span>{t.adhkar.streakDays}</span>
            </p>
            <p className="font-display text-xl font-bold tabular-nums text-[#0F172A] dark:text-[#FFFFFF]">
              {streak.count}
            </p>
          </div>

          <div className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#171717] px-3.5 py-2 text-end">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-[#FFA500]">
              {t.adhkar.todayTotal}
            </p>
            <p className="font-display text-xl font-bold tabular-nums text-[#0F172A] dark:text-[#FFFFFF]">
              {dailyTotal}
            </p>
          </div>
        </div>
      </div>

      {/* Mode Switcher: Auto-gliding strip so all modes stay discoverable on mobile */}
      <AutoGlidingStrip className="w-full" speedPxPerSec={22}>
        <button
          type="button"
          onClick={() => setMode('tasbih')}
          className={`whitespace-nowrap shrink-0 min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
            mode === 'tasbih'
              ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
              : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{t.adhkar.tasbihMode}</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('duas')}
          className={`whitespace-nowrap shrink-0 min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
            mode === 'duas'
              ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
              : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD]'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>
            {lang === 'ha'
              ? 'Hisnul Muslim'
              : lang === 'ar'
                ? 'حصن المسلم'
                : 'Hisnul Muslim'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMode('prayer')}
          className={`whitespace-nowrap shrink-0 min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
            mode === 'prayer'
              ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
              : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD]'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>
            {lang === 'ha'
              ? 'Lokutan Sallah & Alƙibla'
              : lang === 'ar'
                ? 'المواقيت والقبلة'
                : 'Prayer & Qibla'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMode('calendar')}
          className={`whitespace-nowrap shrink-0 min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
            mode === 'calendar'
              ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
              : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD]'
          }`}
        >
          <Calendar className="h-3.5 w-3.5" />
          <span>
            {lang === 'ha'
              ? 'Kalanda ta Hijira'
              : lang === 'ar'
                ? 'التقويم الهجري'
                : 'Islamic Calendar'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMode('tools')}
          className={`whitespace-nowrap shrink-0 min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
            mode === 'tools'
              ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
              : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD]'
          }`}
        >
          <Wrench className="h-3.5 w-3.5" />
          <span>
            {lang === 'ha'
              ? 'Kayan Ibada & Zakkah'
              : lang === 'ar'
                ? 'أدوات العبادة والزكاة'
                : 'Salah · Khatmah · Zakat'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMode('quiz')}
          className={`whitespace-nowrap shrink-0 min-h-[42px] inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
            mode === 'quiz'
              ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
              : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD]'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span>
            {lang === 'ha'
              ? 'Tambayoyin Ilimi'
              : lang === 'ar'
                ? 'اختبار إسلامي'
                : 'Islamic Quiz'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMode('asma')}
          className={`whitespace-nowrap shrink-0 min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
            mode === 'asma'
              ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
              : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD]'
          }`}
        >
          {t.adhkar.asmaMode} ({memorizedNums.length}/99)
        </button>
      </AutoGlidingStrip>

      {mode === 'duas' ? (
        <HisnulMuslimSection />
      ) : mode === 'tools' ? (
        <IslamicToolsSuite />
      ) : mode === 'calendar' ? (
        <IslamicCalendar
          lang={lang}
          prayerLoc={prayerLoc}
          prayerSettings={prayerSettings}
        />
      ) : mode === 'prayer' ? (
        (() => {
          const schedule = calculatePrayerSchedule(prayerLoc, nowTick, prayerSettings);
          const qiblaDeg = calculateQiblaBearing(prayerLoc.lat, prayerLoc.lng);
          const cardinal = getCardinalDirection(qiblaDeg);
          const hijri = getHijriDateFormatted(lang, nowTick, prayerSettings.hijriDayOffset);
          const rawTargetDeg =
            compassHeading !== null ? (qiblaDeg - compassHeading + 360) % 360 : qiblaDeg;

          // Shortest-arc cumulative rotation prevents 359° -> 0° wraparound snap
          let displayRotation = rawTargetDeg;
          if (smoothAngleRef.current !== null) {
            const currentMod = ((smoothAngleRef.current % 360) + 360) % 360;
            let delta = rawTargetDeg - currentMod;
            if (delta > 180) delta -= 360;
            if (delta < -180) delta += 360;
            displayRotation = smoothAngleRef.current + delta;
          }
          smoothAngleRef.current = displayRotation;

          const qiblaDeltaAbs =
            compassHeading !== null
              ? Math.min(rawTargetDeg, 360 - rawTargetDeg)
              : 999;
          const isQiblaAligned = compassEnabled && compassHeading !== null && qiblaDeltaAbs <= 6;

          const filteredCities = cityFilter.trim()
            ? PRAYER_CITY_PRESETS.filter(
                (c) =>
                  c.name.toLowerCase().includes(cityFilter.trim().toLowerCase()) ||
                  c.country.toLowerCase().includes(cityFilter.trim().toLowerCase())
              )
            : PRAYER_CITY_PRESETS;

          const activeMethodSpec = PRAYER_CALCULATION_METHODS.find(
            (m) => m.id === prayerSettings.method
          );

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

          return (
            <section className="ht-page-enter space-y-5 min-w-0">
              {/* City / State Selector & Resilient GPS Row */}
              <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 shadow-sm space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setMode('calendar')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#FFA500] hover:underline cursor-pointer"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      <span>{hijri}</span>
                    </button>
                    <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                      {prayerLoc.name}
                      {prayerLoc.country ? ` · ${prayerLoc.country}` : ''}
                    </h2>
                    {activeMethodSpec && (
                      <p className="text-[11px] text-[#64748B] dark:text-[#BDBDBD]">
                        {activeMethodSpec.label}
                        {prayerSettings.asrJuristic === 'hanafi' ? ' · Hanafi Asr' : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 min-w-0 w-full sm:w-auto">
                    <div className="relative min-w-0 flex-1 sm:w-44 sm:flex-none">
                      <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B] dark:text-[#BDBDBD]" />
                      <input
                        type="search"
                        size={1}
                        value={cityFilter}
                        onChange={(e) => setCityFilter(e.target.value)}
                        placeholder={
                          lang === 'ha'
                            ? 'Nemi Jiha (e.g. Zamfara)...'
                            : 'Filter State (e.g. Zamfara)...'
                        }
                        className="w-full rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] py-2 ps-8 pe-2.5 text-xs text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
                      />
                    </div>

                    <select
                      aria-label="Select State or City"
                      value={prayerLoc.id === 'gps' ? '' : prayerLoc.id}
                      onChange={(e) => {
                        const found = PRAYER_CITY_PRESETS.find((c) => c.id === e.target.value);
                        if (found) {
                          setPrayerLoc(found);
                          savePrayerLocation(found);
                          setGpsStatus(null);
                        }
                      }}
                      className="min-w-0 flex-1 sm:flex-none rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none"
                    >
                      {prayerLoc.id === 'gps' && (
                        <option value="">{prayerLoc.name}</option>
                      )}
                      {filteredCities.map((city) => (
                        <option key={city.id} value={city.id}>
                          {city.name} ({city.country})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={gpsLoading}
                      onClick={() => void handleDetectGps()}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3.5 py-2 text-xs font-bold disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      {gpsLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <MapPin className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {gpsLoading
                          ? lang === 'ha'
                            ? 'Ana Bincike...'
                            : 'Detecting...'
                          : lang === 'ha'
                            ? 'Gano Wurina (GPS)'
                            : lang === 'ar'
                              ? 'تحديد موقعي'
                              : 'Use GPS'}
                      </span>
                    </button>
                  </div>
                </div>

                {gpsStatus && (
                  <p
                    className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                      gpsStatus.type === 'err'
                        ? 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                        : 'border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#1D4ED8] dark:text-[#FFA500]'
                    }`}
                  >
                    {gpsStatus.text}
                  </p>
                )}

                {prayerSettings.communityNotice && (
                  <p className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-[#E5E5E5]">
                    {prayerSettings.communityNotice}
                  </p>
                )}
              </div>

              <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
                {/* Prayer Schedule */}
                <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] p-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                        {lang === 'ha'
                          ? 'Sallah Ta Gaba'
                          : lang === 'ar'
                            ? 'الصلاة القادمة'
                            : 'Next Prayer'}
                      </p>
                      <p className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {prayerNames[schedule.nextPrayer.key]} ·{' '}
                        <span className="font-mono tabular-nums">{schedule.nextPrayer.timeStr}</span>
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                        <Clock className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                        <span>
                          {lang === 'ha' ? 'Saura' : lang === 'ar' ? 'المتبقي' : 'Remaining'}
                        </span>
                      </p>
                      <p className="font-mono text-xl font-bold tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                        {formatCountdownHMS(schedule.remainingSeconds)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {schedule.items.map((item) => {
                      const isNext = item.key === schedule.nextPrayer.key;
                      return (
                        <div
                          key={item.key}
                          className={`flex items-center justify-between rounded-xl border px-4 py-3 transition-colors ${
                            isNext
                              ? 'border-[#2563EB] bg-[#EFF6FF] dark:border-[#FFA500] dark:bg-[#FFA500]/10'
                              : 'border-[#E2E8F0] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                              {prayerNames[item.key]}
                            </span>
                            {item.isFixedOverride && (
                              <span className="text-[10px] font-mono font-bold text-[#2563EB] dark:text-[#FFA500]">
                                FIXED
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-sm font-bold tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                            {item.timeStr}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Qibla Compass */}
                <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 shadow-sm flex flex-col items-center justify-between gap-4 text-center">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {lang === 'ha'
                        ? 'Alƙiblar Makkah'
                        : lang === 'ar'
                          ? 'اتجاه القبلة'
                          : 'Qibla Direction'}
                    </h3>
                    <p className="text-xs text-[#475569] dark:text-[#BDBDBD] mt-0.5 tabular-nums">
                      {qiblaDeg}° {cardinal}
                      {compassEnabled && compassHeading !== null
                        ? ` · Heading ${compassHeading}°`
                        : ''}
                    </p>
                  </div>

                  <div
                    className={`relative flex h-48 w-48 items-center justify-center rounded-full border-2 transition-colors ${
                      isQiblaAligned
                        ? 'border-[#16A34A] dark:border-[#4ADE80] bg-[#DCFCE7]/40 dark:bg-[#14532D]/20'
                        : 'border-[#DBEAFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B]'
                    }`}
                  >
                    <span className="absolute top-2 text-[11px] font-bold text-[#64748B] dark:text-[#BDBDBD]">
                      N
                    </span>
                    <span className="absolute bottom-2 text-[11px] font-bold text-[#64748B] dark:text-[#BDBDBD]">
                      S
                    </span>
                    <span className="absolute right-2.5 text-[11px] font-bold text-[#64748B] dark:text-[#BDBDBD]">
                      E
                    </span>
                    <span className="absolute left-2.5 text-[11px] font-bold text-[#64748B] dark:text-[#BDBDBD]">
                      W
                    </span>

                    <div
                      className="flex h-36 w-36 items-center justify-center transition-transform duration-200 ease-out"
                      style={{ transform: `rotate(${displayRotation}deg)` }}
                    >
                      <Navigation
                        className={`h-14 w-14 fill-current -rotate-45 transition-colors ${
                          isQiblaAligned
                            ? 'text-[#16A34A] dark:text-[#4ADE80]'
                            : 'text-[#2563EB] dark:text-[#FFA500]'
                        }`}
                      />
                    </div>
                  </div>

                  {isQiblaAligned && (
                    <p className="ht-pop text-xs font-bold text-[#16A34A] dark:text-[#4ADE80]">
                      {lang === 'ha'
                        ? 'An daidaita da Alƙibla!'
                        : lang === 'ar'
                          ? 'أنت متجه نحو القبلة تماماً'
                          : 'Aligned with Qibla!'}
                    </p>
                  )}

                  {compassEnabled && !compassHasSensor && (
                    <p className="text-[11px] text-[#64748B] dark:text-[#BDBDBD]">
                      {lang === 'ha'
                        ? `Wannan na'urar ba ta da kamfas na kai tsaye. Kalli maki ${qiblaDeg}° ${cardinal}.`
                        : `Static bearing shown (${qiblaDeg}° ${cardinal}) — device compass sensor unavailable.`}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => void toggleLiveCompass()}
                    className={`w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
                      compassEnabled
                        ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                        : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-[#FFFFFF]'
                    }`}
                  >
                    <Compass className="h-4 w-4" />
                    <span>
                      {compassEnabled
                        ? lang === 'ha'
                          ? 'Kamfas Yana Aiki (Kashe)'
                          : 'Live Compass Active'
                        : lang === 'ha'
                          ? 'Kunna Kamfas na Waya'
                          : lang === 'ar'
                            ? 'تفعيل البوصلة الحية'
                            : 'Enable Live Compass'}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          );
        })()
      ) : mode === 'quiz' ? (
        (() => {
          const total = Math.max(1, quizOrder.length);
          const qItem =
            quizQuestions[quizOrder[quizIdx] ?? 0] || quizQuestions[0] || ISLAMIC_QUIZ_QUESTIONS[0];
          const qText = lang === 'ha' ? qItem.q_ha : lang === 'ar' ? qItem.q_ar : qItem.q_en;
          const opts =
            lang === 'ha' ? qItem.options_ha : lang === 'ar' ? qItem.options_ar : qItem.options_en;
          const note =
            lang === 'ha' ? qItem.note_ha : lang === 'ar' ? qItem.note_ar : qItem.note_en;

          const restartQuiz = () => {
            const shuffled = [...quizQuestions.map((_, i) => i)].sort(
              () => Math.random() - 0.5
            );
            setQuizOrder(shuffled);
            setQuizIdx(0);
            setQuizSelected(null);
            setQuizScore(0);
            setQuizDone(false);
          };

          if (quizDone) {
            return (
              <section className="ht-modal-in mx-auto max-w-xl rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-6 sm:p-8 text-center space-y-4 shadow-sm">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#2563EB] dark:text-[#FFA500] border border-[#BFDBFE] dark:border-[#333333]">
                  <Award className="h-8 w-8" />
                </span>
                <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {lang === 'ha'
                    ? 'Ma sha Allah! An Kammala'
                    : lang === 'ar'
                      ? 'ما شاء الله! انتهى الاختبار'
                      : 'Ma sha Allah! Quiz Complete'}
                </h2>
                <p className="text-lg font-mono font-bold tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                  {quizScore} / {total}
                </p>
                <button
                  type="button"
                  onClick={restartQuiz}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-5 py-2.5 text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>
                    {lang === 'ha'
                      ? 'Sake Gwadawa'
                      : lang === 'ar'
                        ? 'إعادة الاختبار'
                        : 'Play Again'}
                  </span>
                </button>
              </section>
            );
          }

          return (
            <section className="ht-page-enter mx-auto max-w-2xl rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 sm:p-6 space-y-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                <span className="tabular-nums">
                  {quizIdx + 1} / {total}
                </span>
                <span className="font-mono font-bold tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                  Score: {quizScore}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-[#DBEAFE] dark:bg-[#262626]">
                <div
                  className="h-full bg-[#2563EB] dark:bg-[#FFA500] transition-all duration-300"
                  style={{ width: `${Math.round(((quizIdx + 1) / total) * 100)}%` }}
                />
              </div>

              <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF] leading-snug">
                {qText}
              </h2>

              <div className="space-y-2.5">
                {opts.map((opt, idx) => {
                  const answered = quizSelected !== null;
                  const isCorrect = idx === qItem.correctIndex;
                  const isPicked = idx === quizSelected;
                  let cls =
                    'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500]';
                  if (answered) {
                    if (isCorrect) {
                      cls =
                        'border-[#16A34A] bg-[#DCFCE7] text-[#14532D] dark:border-[#4ADE80] dark:bg-[#14532D]/40 dark:text-[#86EFAC]';
                    } else if (isPicked) {
                      cls =
                        'border-[#DC2626] bg-[#FEE2E2] text-[#7F1D1D] dark:border-[#F87171] dark:bg-[#7F1D1D]/40 dark:text-[#FCA5A5]';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => {
                        void triggerHaptic(isCorrect ? 'medium' : 'light');
                        setQuizSelected(idx);
                        recordQuizAnswered(isCorrect);
                        if (isCorrect) setQuizScore((s) => s + 1);
                      }}
                      className={`ht-card-interactive w-full rounded-xl border px-4 py-3 text-start text-sm font-semibold transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {quizSelected !== null && (
                <div className="ht-pop space-y-3 rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] p-4">
                  <p className="text-xs sm:text-sm text-[#0F172A] dark:text-[#E5E5E5] leading-relaxed">
                    {note}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (quizIdx + 1 >= total) {
                        setQuizDone(true);
                      } else {
                        setQuizIdx((i) => i + 1);
                        setQuizSelected(null);
                      }
                    }}
                    className="rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-5 py-2 text-xs font-bold cursor-pointer"
                  >
                    {quizIdx + 1 >= total
                      ? lang === 'ha'
                        ? 'Kalli Sakamako'
                        : lang === 'ar'
                          ? 'عرض النتيجة'
                          : 'View Score'
                      : lang === 'ha'
                        ? 'Tambaya Ta Gaba'
                        : lang === 'ar'
                          ? 'السؤال التالي'
                          : 'Next Question'}
                  </button>
                </div>
              )}
            </section>
          );
        })()
      ) : mode === 'asma' ? (
        <section className="space-y-4 min-w-0">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#BDBDBD]" />
            <input
              type="search"
              size={1}
              value={asmaSearch}
              onChange={(e) => setAsmaSearch(e.target.value)}
              placeholder={t.adhkar.searchNamesPlaceholder}
              className="w-full max-w-full min-w-0 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] py-2.5 ps-10 pe-4 text-sm text-[#0F172A] dark:text-[#FFFFFF] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none shadow-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 min-w-0">
            {filteredNames.map((item) => {
              const memorized = memorizedNums.includes(item.num);
              return (
                <div
                  key={item.num}
                  className={`ht-card-interactive rounded-2xl border p-4 flex flex-col justify-between gap-3 shadow-sm ${
                    memorized
                      ? 'border-[#2563EB] bg-[#EFF6FF] dark:border-[#FFA500] dark:bg-[#FFA500]/10'
                      : 'border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-xs font-mono font-bold tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                        #{item.num}
                      </span>
                      <span
                        dir="rtl"
                        className="text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
                      >
                        {item.ar}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {item.translit}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
                      {lang === 'ha' ? item.ha : item.en}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#333333]">
                    <button
                      type="button"
                      onClick={() => practiceNameInTasbih(item)}
                      className="flex-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-3 py-2 text-xs font-bold cursor-pointer"
                    >
                      {t.adhkar.practiceInTasbih}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleMemorized(item.num)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold cursor-pointer ${
                        memorized
                          ? 'border-[#2563EB] text-[#2563EB] dark:border-[#FFA500] dark:text-[#FFA500]'
                          : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{t.adhkar.memorized}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <>
          {/* Digital Tasbih Section */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1fr] min-w-0">
            <div className="min-w-0 rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-8 flex flex-col items-center justify-between gap-5 sm:gap-6 shadow-sm">
              <div className="w-full flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#FFA500]">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>{t.adhkar.tasbihTitle}</span>
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !tasbihSound;
                      setTasbihSound(next);
                      setTasbihSoundEnabled(next);
                      if (next) playTasbihTone(false);
                    }}
                    aria-label={tasbihSound ? 'Mute Tasbih Chime' : 'Enable Tasbih Chime'}
                    title={tasbihSound ? 'Sound On' : 'Sound Off'}
                    className={`rounded-lg p-1.5 border cursor-pointer transition-colors ${
                      tasbihSound
                        ? 'border-[#2563EB] text-[#2563EB] bg-[#EFF6FF] dark:border-[#FFA500] dark:text-[#FFA500] dark:bg-[#FFA500]/15'
                        : 'border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD]'
                    }`}
                  >
                    {tasbihSound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  </button>
                  {TARGET_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setTarget(opt)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-mono font-bold tabular-nums cursor-pointer transition-colors ${
                        target === opt
                          ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                          : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#475569] dark:text-[#BDBDBD]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ht-glide-sway-a text-center space-y-2 max-w-full px-1">
                <p
                  dir="rtl"
                  className="text-2xl sm:text-3xl font-bold leading-relaxed text-[#0F172A] dark:text-[#FFFFFF] break-words"
                >
                  {activePreset.arabic}
                </p>
                <p className="text-sm font-semibold text-[#2563EB] dark:text-[#FFA500]">
                  {activePreset.translit}
                </p>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  {lang === 'ha'
                    ? activePreset.meaningHa
                    : lang === 'ar'
                      ? activePreset.meaningAr
                      : activePreset.meaningEn}
                </p>
              </div>

              {/* Interactive Circular Tasbih Button with Tap Ripple & Milestone Pop */}
              <div className="relative flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={handleTapTasbih}
                  aria-label={t.adhkar.tapToCount}
                  className="relative flex h-40 w-40 sm:h-44 sm:w-44 items-center justify-center rounded-full bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] shadow-inner active:scale-95 transition-transform cursor-pointer select-none"
                >
                  {tapRippleKey > 0 && (
                    <span
                      key={tapRippleKey}
                      aria-hidden="true"
                      className="ht-ripple-out pointer-events-none absolute inset-0 rounded-full border-2 border-[#2563EB] dark:border-[#FFA500]"
                    />
                  )}
                  <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 176 176">
                    <circle
                      cx="88"
                      cy="88"
                      r={circleRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="8"
                      className="text-[#DBEAFE] dark:text-[#262626]"
                    />
                    <circle
                      cx="88"
                      cy="88"
                      r={circleRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      className="text-[#2563EB] dark:text-[#FFA500] transition-all duration-200"
                    />
                  </svg>
                  <div className="relative z-10 text-center">
                    <p className="font-display text-4xl font-bold tabular-nums text-[#0F172A] dark:text-[#FFFFFF]">
                      {count}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#BDBDBD]">
                      / {target}
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500]">
                      {t.adhkar.tapToCount}
                    </p>
                  </div>
                </button>

                {count > 0 && count % target === 0 && (
                  <p className="ht-pop text-xs font-bold text-[#16A34A] dark:text-[#4ADE80]">
                    {lang === 'ha'
                      ? 'Ma sha Allah! An cika zagaye!'
                      : lang === 'ar'
                        ? 'ما شاء الله! اكتملت الدورة'
                        : 'Ma sha Allah! Round complete'}
                  </p>
                )}
              </div>

              <div className="w-full flex items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#333333]">
                <span className="text-xs text-[#475569] dark:text-[#BDBDBD] tabular-nums">
                  {t.adhkar.rounds}: <strong>{Math.floor(count / target)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setCount(0)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t.adhkar.reset}</span>
                </button>
              </div>
            </div>

            {/* Dhikr Preset Selector */}
            <div className="min-w-0 overflow-hidden rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 space-y-3 shadow-sm">
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {t.adhkar.selectDhikr}
              </h2>
              <div className="space-y-2.5 px-1">
                {DHIKR_PRESETS.map((preset, idx) => {
                  const active = !customDhikr && preset.id === activePreset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      style={{ animationDelay: `${idx * 180}ms` }}
                      className={`ht-card-interactive ${
                        idx % 2 === 0 ? 'ht-glide-sway-a' : 'ht-glide-sway-b'
                      } w-full rounded-xl border p-3.5 text-start cursor-pointer ${
                        active
                          ? 'border-[#2563EB] bg-[#EFF6FF] dark:border-[#FFA500] dark:bg-[#FFA500]/10'
                          : 'border-[#E2E8F0] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                          {preset.translit}
                        </span>
                        <span dir="rtl" className="text-base font-bold text-[#2563EB] dark:text-[#FFA500]">
                          {preset.arabic}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#475569] dark:text-[#BDBDBD]">
                        {lang === 'ha'
                          ? preset.meaningHa
                          : lang === 'ar'
                            ? preset.meaningAr
                            : preset.meaningEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 7-Day Dhikr Activity Strip */}
          {(() => {
            const days = Array.from({ length: 7 }, (_, i) => {
              const key = getDateOffsetKey(6 - i);
              const dt = new Date(`${key}T12:00:00`);
              const label = dt.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2);
              const val = tasbihHistory[key] || 0;
              return { key, label, val };
            });
            const maxVal = Math.max(33, ...days.map((d) => d.val));

            return (
              <section className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    {lang === 'ha'
                      ? 'Zikirin Kwanaki 7'
                      : lang === 'ar'
                        ? 'نشاط الذكر (٧ أيام)'
                        : '7-Day Dhikr Activity'}
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-[#475569] dark:text-[#BDBDBD]">
                    {days.reduce((sum, d) => sum + d.val, 0)} total
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
                  {days.map((d) => {
                    const pct = d.val > 0 ? Math.max(12, Math.round((d.val / maxVal) * 100)) : 6;
                    const isToday = d.key === todayKey;
                    return (
                      <div key={d.key} className="flex flex-col items-center gap-1 h-full justify-end">
                        <span className="text-[10px] font-mono tabular-nums text-[#64748B] dark:text-[#BDBDBD]">
                          {d.val > 0 ? d.val : ''}
                        </span>
                        <div className="w-full max-w-[28px] flex-1 flex items-end rounded-lg bg-[#EFF6FF] dark:bg-[#0B0B0B] overflow-hidden p-0.5">
                          <div
                            className={`w-full rounded-md transition-all duration-300 ${
                              isToday
                                ? 'bg-[#2563EB] dark:bg-[#FFA500]'
                                : 'bg-[#93C5FD] dark:bg-[#FFA500]/50'
                            }`}
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span
                          className={`text-[10px] font-semibold ${
                            isToday
                              ? 'text-[#2563EB] dark:text-[#FFA500]'
                              : 'text-[#64748B] dark:text-[#BDBDBD]'
                          }`}
                        >
                          {d.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })()}

          {/* Morning & Evening Adhkar */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {t.adhkar.dailyAdhkarTitle}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAdhkarPeriod('morning')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                    adhkarPeriod === 'morning'
                      ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                      : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD]'
                  }`}
                >
                  <Sun className="h-4 w-4" />
                  <span>{t.adhkar.morning}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdhkarPeriod('evening')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                    adhkarPeriod === 'evening'
                      ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                      : 'border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-[#475569] dark:text-[#BDBDBD]'
                  }`}
                >
                  <Moon className="h-4 w-4" />
                  <span>{t.adhkar.evening}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 px-1 overflow-x-clip">
              {ADHKAR_LIST.filter((a) => a.period === adhkarPeriod).map((item, idx) => {
                const doneCount = adhkarProgress[item.id] || 0;
                const completed = doneCount >= item.repeatTarget;
                return (
                  <div
                    key={item.id}
                    style={{ animationDelay: `${(idx % 5) * 220}ms` }}
                    className={`${
                      idx % 2 === 0 ? 'ht-glide-sway-a' : 'ht-glide-sway-b'
                    } rounded-2xl border p-5 flex flex-col justify-between gap-4 shadow-sm transition-colors ${
                      completed
                        ? 'border-[#2563EB] bg-[#EFF6FF] dark:border-[#FFA500] dark:bg-[#FFA500]/10'
                        : 'border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                          {lang === 'ha'
                            ? item.titleHa
                            : lang === 'ar'
                              ? item.titleAr
                              : item.titleEn}
                        </h3>
                        <span className="text-xs font-mono font-bold tabular-nums text-[#2563EB] dark:text-[#FFA500] shrink-0">
                          {doneCount}/{item.repeatTarget}
                        </span>
                      </div>

                      <p
                        dir="rtl"
                        className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 text-lg leading-loose text-[#0F172A] dark:text-[#FFFFFF]"
                      >
                        {item.arabic}
                      </p>

                      <p className="text-xs italic text-[#1D4ED8] dark:text-[#FFA500]">
                        {item.translit}
                      </p>
                      <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
                        {lang === 'ha' ? item.meaningHa : item.meaningEn}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#333333]">
                      <button
                        type="button"
                        onClick={() => handleTapAdhkar(item)}
                        disabled={completed}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold cursor-pointer ${
                          completed
                            ? 'bg-[#2563EB] text-[#FFFFFF] dark:bg-[#FFA500] dark:text-[#0B0B0B] opacity-90'
                            : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B]'
                        }`}
                      >
                        {completed ? <Check className="h-4 w-4" /> : null}
                        <span>
                          {completed
                            ? t.adhkar.completed
                            : `${t.adhkar.countOnce} (${doneCount}/${item.repeatTarget})`}
                        </span>
                      </button>
                      {doneCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setAdhkarProgress((prev) => ({ ...prev, [item.id]: 0 }))
                          }
                          aria-label={t.adhkar.reset}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[#DBEAFE] dark:border-[#333333] text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
