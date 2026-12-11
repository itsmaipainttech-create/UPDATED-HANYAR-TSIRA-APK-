import { supabase } from '../lib/supabase';

export interface DailyReminder {
  id: string;
  arabic: string;
  ha: string;
  en: string;
  source_ha: string;
  source_en: string;
  source_ar: string;
  isPinned?: boolean;
  createdAt?: string;
}

export const CUSTOM_REMINDERS_SETTINGS_KEY = 'custom_daily_reminders';
export const CUSTOM_REMINDERS_CACHE_KEY = 'ht_custom_reminders_cache_v1';

export const DAILY_REMINDERS: DailyReminder[] = [
  {
    id: 'dhikr-hearts',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    ha: 'Ku saurara! Da ambaton Allah ne zukata suke samun nutsuwa.',
    en: 'Verily, in the remembrance of Allah do hearts find rest.',
    source_ha: 'Suratul Ra’d (13:28)',
    source_en: 'Surah Ar-Ra’d (13:28)',
    source_ar: 'سورة الرعد (١٣:٢٨)',
  },
  {
    id: 'ease-after-hardship',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    ha: 'Lallai tare da tsanani akwai sauƙi. Lallai tare da tsanani akwai sauƙi.',
    en: 'For indeed, with hardship comes ease. Indeed, with hardship comes ease.',
    source_ha: 'Suratul Sharh (94:5-6)',
    source_en: 'Surah Ash-Sharh (94:5-6)',
    source_ar: 'سورة الشرح (٩٤:٥-٦)',
  },
  {
    id: 'best-among-you',
    arabic: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ',
    ha: 'Mafi alheri a cikinku shi ne wanda ya koyi Alƙur’ani kuma ya koyar da shi.',
    en: 'The best among you are those who learn the Quran and teach it.',
    source_ha: 'Sahihul Bukhari (5027)',
    source_en: 'Sahih al-Bukhari (5027)',
    source_ar: 'صحيح البخاري (٥٠٢٧)',
  },
  {
    id: 'path-to-jannah',
    arabic: 'مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ',
    ha: 'Wanda ya bi wata hanya yana neman ilimi, Allah zai sauƙaƙe masa hanya zuwa Aljanna.',
    en: 'Whoever follows a path in pursuit of knowledge, Allah makes easy for him a path to Paradise.',
    source_ha: 'Sahih Muslim (2699)',
    source_en: 'Sahih Muslim (2699)',
    source_ar: 'صحيح مسلم (٢٦٩٩)',
  },
  {
    id: 'trust-in-allah',
    arabic: 'وَمَنْ يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    ha: 'Kuma duk wanda ya dogara ga Allah, to Allah ya ishe shi.',
    en: 'And whoever relies upon Allah – then He is sufficient for him.',
    source_ha: 'Suratul Ṭalaq (65:3)',
    source_en: 'Surah At-Talaq (65:3)',
    source_ar: 'سورة الطلاق (٦٥:٣)',
  },
  {
    id: 'remember-me',
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    ha: 'Ku ambace Ni, Ni ma in ambace ku; kuma ku gode Mini, kada ku butulce.',
    en: 'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
    source_ha: 'Suratul Baqarah (2:152)',
    source_en: 'Surah Al-Baqarah (2:152)',
    source_ar: 'سورة البقرة (٢:١٥٢)',
  },
  {
    id: 'consistent-deeds',
    arabic: 'أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ تَعَالَى أَدْوَمُهَا وَإِنْ قَلَّ',
    ha: 'Mafi soyuwar ayyuka a wurin Allah su ne waɗanda aka fi dawwama a kansu ko da kaɗan ne.',
    en: 'The most beloved deeds to Allah are those done consistently, even if they are small.',
    source_ha: 'Sahihul Bukhari (6464) & Muslim (783)',
    source_en: 'Sahih al-Bukhari (6464) & Muslim (783)',
    source_ar: 'متفق عليه',
  },
  {
    id: 'dua-near',
    arabic: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ',
    ha: 'Kuma idan bayina suka tambaye ka game da Ni, to lallai Ni makusanci ne; Ina amsa addu’ar mai roƙo idan ya roƙe Ni.',
    en: 'And when My servants ask you concerning Me – indeed I am near. I respond to the invocation of the supplicant when he calls upon Me.',
    source_ha: 'Suratul Baqarah (2:186)',
    source_en: 'Surah Al-Baqarah (2:186)',
    source_ar: 'سورة البقرة (٢:١٨٦)',
  },
  {
    id: 'good-word-charity',
    arabic: 'وَالْكَلِمَةُ الطَّيِّبَةُ صَدَقَةٌ',
    ha: 'Kuma kyakkyawar magana sadaka ce.',
    en: 'And a good word is charity.',
    source_ha: 'Sahihul Bukhari (2989) & Muslim (1009)',
    source_en: 'Sahih al-Bukhari (2989) & Muslim (1009)',
    source_ar: 'متفق عليه',
  },
  {
    id: 'sincerity-intentions',
    arabic: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    ha: 'Lallai dukkan ayyuka suna tare da niyya ne, kuma kowane mutum yana samun abin da ya yi niyya.',
    en: 'Actions are judged by intentions, and every person will have what they intended.',
    source_ha: 'Sahihul Bukhari (1) & Muslim (1907)',
    source_en: 'Sahih al-Bukhari (1) & Muslim (1907)',
    source_ar: 'متفق عليه',
  },
  {
    id: 'allah-loves-gentleness',
    arabic: 'إِنَّ اللَّهَ رَفِيقٌ يُحِبُّ الرِّفْقَ فِي الأَمْرِ كُلِّهِ',
    ha: 'Lallai Allah Mai tausayi ne kuma Yana son tausasawa a cikin dukkan al’amari.',
    en: 'Indeed, Allah is gentle and loves gentleness in all matters.',
    source_ha: 'Sahihul Bukhari (6927) & Muslim (2165)',
    source_en: 'Sahih al-Bukhari (6927) & Muslim (2165)',
    source_ar: 'متفق عليه',
  },
  {
    id: 'increase-knowledge',
    arabic: 'وَقُلْ رَبِّ زِدْنِي عِلْمًا',
    ha: 'Kuma ka ce: Ya Ubangijina, ka ƙara mini ilimi.',
    en: 'And say: My Lord, increase me in knowledge.',
    source_ha: 'Suratul Ṭaha (20:114)',
    source_en: 'Surah Ta-Ha (20:114)',
    source_ar: 'سورة طه (٢٠:١١٤)',
  },
  {
    id: 'mercy-never-despair',
    arabic: 'لَا تَقْنَطُوا مِنْ رَحْمَةِ اللَّهِ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا',
    ha: 'Kada ku yanke ƙauna daga rahamar Allah; lallai Allah Yana gafarta zunubai gaba ɗaya.',
    en: 'Do not despair of the mercy of Allah. Indeed, Allah forgives all sins.',
    source_ha: 'Suratul Zumar (39:53)',
    source_en: 'Surah Az-Zumar (39:53)',
    source_ar: 'سورة الزمر (٣٩:٥٣)',
  },
  {
    id: 'make-things-easy',
    arabic: 'يَسِّرُوا وَلَا تُعَسِّرُوا، وَبَشِّرُوا وَلَا تُنَفِّرُوا',
    ha: 'Ku sauƙaƙa kada ku tsananta, ku yi bushara kada ku firgita mutane.',
    en: 'Make things easy and do not make them difficult; give glad tidings and do not drive people away.',
    source_ha: 'Sahihul Bukhari (69) & Muslim (1734)',
    source_en: 'Sahih al-Bukhari (69) & Muslim (1734)',
    source_ar: 'متفق عليه',
  },
];

function cleanShortString(val: unknown, maxLen = 600): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

export function normalizeCustomRemindersList(raw: unknown): DailyReminder[] {
  if (!Array.isArray(raw)) return [];
  const normalized: DailyReminder[] = [];

  for (let i = 0; i < raw.length && normalized.length < 150; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const arabic = cleanShortString(rec.arabic, 600);
    const rawHa = cleanShortString(rec.ha, 800);
    const rawEn = cleanShortString(rec.en, 800);
    if (!arabic && !rawHa && !rawEn) continue;

    const ha = rawHa || rawEn;
    const en = rawEn || rawHa;
    const rawSourceHa = cleanShortString(rec.source_ha, 160);
    const rawSourceEn = cleanShortString(rec.source_en, 160);
    const rawSourceAr = cleanShortString(rec.source_ar, 160);
    const fallbackSource = rawSourceHa || rawSourceEn || rawSourceAr || 'Hanyar Tsira';

    normalized.push({
      id: cleanShortString(rec.id, 80) || `custom-rem-${i + 1}`,
      arabic,
      ha,
      en,
      source_ha: rawSourceHa || fallbackSource,
      source_en: rawSourceEn || fallbackSource,
      source_ar: rawSourceAr || fallbackSource,
      isPinned: Boolean(rec.isPinned),
      createdAt: cleanShortString(rec.createdAt, 40) || undefined,
    });
  }

  return normalized;
}

export function readCachedCustomReminders(): DailyReminder[] {
  try {
    const raw = localStorage.getItem(CUSTOM_REMINDERS_CACHE_KEY);
    if (!raw) return [];
    return normalizeCustomRemindersList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeCachedCustomReminders(list: DailyReminder[]): void {
  try {
    localStorage.setItem(CUSTOM_REMINDERS_CACHE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadCustomDailyReminders(): Promise<DailyReminder[]> {
  try {
    const { data, error } = await supabase
      .from('application_settings')
      .select('value')
      .eq('key', CUSTOM_REMINDERS_SETTINGS_KEY)
      .maybeSingle();
    if (error || !data) return readCachedCustomReminders();
    const list = normalizeCustomRemindersList(data.value);
    writeCachedCustomReminders(list);
    return list;
  } catch {
    return readCachedCustomReminders();
  }
}

export function mergeDailyReminders(customList: DailyReminder[]): DailyReminder[] {
  if (!customList.length) return DAILY_REMINDERS;
  const pinned = customList.filter((r) => r.isPinned);
  const unpinned = customList.filter((r) => !r.isPinned);
  return [...pinned, ...unpinned, ...DAILY_REMINDERS];
}

export function getDailyReminderIndex(date = new Date(), total = DAILY_REMINDERS.length): number {
  const safeTotal = Math.max(1, total);
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  const oneDay = 1000 * 60 * 60 * 24;
  const dayOfYear = Math.floor(diff / oneDay);
  return Math.abs(dayOfYear) % safeTotal;
}

export function getDefaultReminderIndex(list: DailyReminder[], date = new Date()): number {
  if (!list.length) return 0;
  const pinnedIdx = list.findIndex((r) => r.isPinned);
  if (pinnedIdx >= 0) return pinnedIdx;
  return getDailyReminderIndex(date, list.length);
}

