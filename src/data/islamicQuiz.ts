import { supabase } from '../lib/supabase';

export interface IslamicQuizQuestion {
  id: string;
  q_en: string;
  q_ha: string;
  q_ar: string;
  options_en: [string, string, string, string];
  options_ha: [string, string, string, string];
  options_ar: [string, string, string, string];
  correctIndex: number;
  note_en: string;
  note_ha: string;
  note_ar: string;
  createdAt?: string;
}

export const CUSTOM_QUIZ_SETTINGS_KEY = 'custom_islamic_quiz';
export const CUSTOM_QUIZ_CACHE_KEY = 'ht_custom_quiz_cache_v1';

export const ISLAMIC_QUIZ_QUESTIONS: IslamicQuizQuestion[] = [
  {
    id: 'q1',
    q_en: 'Which Surah is known as "Umm al-Kitab" (The Mother of the Book)?',
    q_ha: 'Wace Sura ce aka fi sani da "Ummul Kitab" (Uwar Littafi)?',
    q_ar: 'أي سورة تُعرف بـ «أم الكتاب»؟',
    options_en: ['Surah Al-Baqarah', 'Surah Al-Fatihah', 'Surah Al-Ikhlas', 'Surah Yasin'],
    options_ha: ['Suratul Baqarah', 'Suratul Fatihah', 'Suratul Ikhlas', 'Surah Yasin'],
    options_ar: ['سورة البقرة', 'سورة الفاتحة', 'سورة الإخلاص', 'سورة يس'],
    correctIndex: 1,
    note_en: 'Surah Al-Fatihah opens the Quran and is recited in every unit (rak’ah) of Salah.',
    note_ha: 'Suratul Fatihah ce buɗewar Alƙur’ani kuma ana karanta ta a kowace raka’a ta Sallah.',
    note_ar: 'سورة الفاتحة هي فاتحة الكتاب وتُقرأ في كل ركعة من الصلاة.',
  },
  {
    id: 'q2',
    q_en: 'How many pillars (Arkan) of Islam are there?',
    q_ha: 'Shika-shikan Musulunci guda nawa ne?',
    q_ar: 'كم عدد أركان الإسلام؟',
    options_en: ['Four', 'Five', 'Six', 'Seven'],
    options_ha: ['Huɗu', 'Biyar', 'Shida', 'Bakwai'],
    options_ar: ['أربعة', 'خمسة', 'ستة', 'سبعة'],
    correctIndex: 1,
    note_en: 'The five pillars are Shahadah, Salah, Zakah, Sawm (fasting Ramadan), and Hajj.',
    note_ha: 'Su ne Kalmar Shahada, Sallah, Zakka, Azumin Ramadan, da Hajji.',
    note_ar: 'أركان الإسلام خمسة: الشهادتان، الصلاة، الزكاة، الصوم، والحج.',
  },
  {
    id: 'q3',
    q_en: 'In which Islamic month was the Holy Quran first revealed?',
    q_ha: 'A wane watan Musulunci ne aka fara saukar da Alƙur’ani Mai Girma?',
    q_ar: 'في أي شهر نزل القرآن الكريم؟',
    options_en: ['Muharram', 'Rajab', 'Ramadan', 'Dhul Hijjah'],
    options_ha: ['Muharram', 'Rajab', 'Ramadan', 'Dhul Hijjah'],
    options_ar: ['محرم', 'رجب', 'رمضان', 'ذو الحجة'],
    correctIndex: 2,
    note_en: 'Allah says: "The month of Ramadan in which was revealed the Quran..." (2:185).',
    note_ha: 'Allah Ya ce: "Watan Ramadan ne wanda aka saukar da Alƙur’ani a cikinsa..." (2:185).',
    note_ar: 'قال تعالى: ﴿شَهْرُ رَمَضَانَ الَّذِي أُنزِلَ فِيهِ الْقُرْآنُ﴾.',
  },
  {
    id: 'q4',
    q_en: 'Which Surah in the Quran has no "Bismillah" at its beginning?',
    q_ha: 'Wace Sura ce a cikin Alƙur’ani ba ta da "Bismillah" a farkonta?',
    q_ar: 'ما هي السورة التي لا تبدأ بالبسملة؟',
    options_en: ['Surah Al-Anfal', 'Surah At-Tawbah', 'Surah Al-Kahf', 'Surah Al-Mulk'],
    options_ha: ['Suratul Anfal', 'Suratul Taubah', 'Suratul Kahfi', 'Suratul Mulk'],
    options_ar: ['سورة الأنفال', 'سورة التوبة', 'سورة الكهف', 'سورة الملك'],
    correctIndex: 1,
    note_en: 'Surah At-Tawbah (Chapter 9) uniquely starts without Bismillah.',
    note_ha: 'Suratul Taubah (Sura ta 9) ita ce kaɗai ba ta fara da Bismillah ba.',
    note_ar: 'سورة التوبة هي السورة الوحيدة التي لا تبدأ بالبسملة.',
  },
  {
    id: 'q5',
    q_en: 'Who was the first Muezzin (caller to prayer) in Islam?',
    q_ha: 'Wanene ladani na farko a cikin tarihin Musulunci?',
    q_ar: 'من هو أول مؤذن في الإسلام؟',
    options_en: [
      'Abdullah ibn Mas’ud',
      'Bilal ibn Rabah',
      'Salman al-Farisi',
      'Zayd ibn Harithah',
    ],
    options_ha: [
      'Abdullahi ɗan Mas’ud',
      'Bilal ɗan Rabah',
      'Salmanu Al-Farisi',
      'Zaid ɗan Haritha',
    ],
    options_ar: ['عبد الله بن مسعود', 'بلال بن رباح', 'سلمان الفارسي', 'زيد بن حارثة'],
    correctIndex: 1,
    note_en: 'Bilal ibn Rabah (may Allah be pleased with him) was chosen by the Prophet ﷺ.',
    note_ha: 'Annabi ﷺ ne ya zaɓi Bilal ɗan Rabah (RA) saboda kyakkyawar muryarsa da imani.',
    note_ar: 'اختاره النبي ﷺ لجمال صوته وصدق إيمانه رضي الله عنه.',
  },
  {
    id: 'q6',
    q_en: 'Which Surah is equal to one-third of the Quran in reward?',
    q_ha: 'Wace Sura ce ladanta yake daidai da sulusin (1/3) Alƙur’ani?',
    q_ar: 'أي سورة تعدل ثلث القرآن؟',
    options_en: ['Surah Al-Falaq', 'Surah An-Nas', 'Surah Al-Ikhlas', 'Surah Al-Asr'],
    options_ha: ['Suratul Falaq', 'Suratul Nas', 'Suratul Ikhlas', 'Suratul Asr'],
    options_ar: ['سورة الفلق', 'سورة الناس', 'سورة الإخلاص', 'سورة العصر'],
    correctIndex: 2,
    note_en: 'Reported in Sahih al-Bukhari: "Qul Huwa Allahu Ahad" equals one-third of the Quran.',
    note_ha: 'A cikin Sahihul Bukhari, Annabi ﷺ ya tabbatar da cewa Suratul Ikhlas ta yi daidai da sulusin Alƙur’ani.',
    note_ar: 'ورد في صحيح البخاري أن سورة الإخلاص تعدل ثلث القرآن.',
  },
  {
    id: 'q7',
    q_en: 'Which Prophet is called "Khalilullah" (The Close Friend of Allah)?',
    q_ha: 'Wane Annabi ne ake kira "Khalilullah" (Abokin Allah na ƙut da ƙut)?',
    q_ar: 'من هو النبي الملقب بـ «خليل الله»؟',
    options_en: ['Prophet Musa (AS)', 'Prophet Ibrahim (AS)', 'Prophet Nuh (AS)', 'Prophet Dawud (AS)'],
    options_ha: ['Annabi Musa (AS)', 'Annabi Ibrahim (AS)', 'Annabi Nuh (AS)', 'Annabi Dawud (AS)'],
    options_ar: ['نبي الله موسى', 'نبي الله إبراهيم', 'نبي الله نوح', 'نبي الله داود'],
    correctIndex: 1,
    note_en: 'Allah took Ibrahim (peace be upon him) as an intimate friend (4:125).',
    note_ha: 'Allah Ya riƙi Annabi Ibrahim (AS) aboki (Suratul Nisa’i 4:125).',
    note_ar: 'قال تعالى: ﴿وَاتَّخَذَ اللَّهُ إِبْرَاهِيمَ خَلِيلًا﴾.',
  },
  {
    id: 'q8',
    q_en: 'What is the greatest verse (Ayah) in the Noble Quran?',
    q_ha: 'Wace aya ce mafi girma a cikin Alƙur’ani Mai Girma?',
    q_ar: 'ما هي أعظم آية في القرآن الكريم؟',
    options_en: ['Ayatul Kursi (2:255)', 'Last verse of Al-Baqarah', 'First verse of Al-Alaq', 'Ayat an-Nur'],
    options_ha: ['Ayatul Kursiyyu (2:255)', 'Ayar ƙarshe ta Baqarah', 'Ayar farko ta Alaq', 'Ayatun Nur'],
    options_ar: ['آية الكرسي', 'خواتيم البقرة', 'أول آية من العلق', 'آية النور'],
    correctIndex: 0,
    note_en: 'In Sahih Muslim, the Prophet ﷺ confirmed Ayatul Kursi is the greatest verse.',
    note_ha: 'A cikin Sahih Muslim, Annabi ﷺ ya faɗi cewa Ayatul Kursiyyu ce mafi girman aya.',
    note_ar: 'في صحيح مسلم أن النبي ﷺ أخبر بأن آية الكرسي أعظم آية في كتاب الله.',
  },
  {
    id: 'q9',
    q_en: 'How many daily obligatory prayers (Fard Salah) are prescribed?',
    q_ha: 'Sallolin farilla guda nawa ne a kowace rana?',
    q_ar: 'كم عدد الصلوات المفروضة في اليوم والليلة؟',
    options_en: ['Three', 'Four', 'Five', 'Six'],
    options_ha: ['Uku', 'Huɗu', 'Biyar', 'Shida'],
    options_ar: ['ثلاث', 'أربع', 'خمس', 'ست'],
    correctIndex: 2,
    note_en: 'Fajr, Dhuhr, Asr, Maghrib, and Isha — five in action, fifty in reward.',
    note_ha: 'Asubahi, Azahar, La’asar, Magriba, da Isha’i — biyar a aiki, hamsin a lada.',
    note_ar: 'الفجر والظهر والعصر والمغرب والعشاء: خمس في العمل وخمسون في الأجر.',
  },
  {
    id: 'q10',
    q_en: 'Which Surah should be read every Friday (Jumu’ah) for light between Fridays?',
    q_ha: 'Wace Sura ce aka sunnanta a karanta a kowace ranar Juma’a?',
    q_ar: 'أي سورة يُستحب قراءتها يوم الجمعة؟',
    options_en: ['Surah Al-Kahf', 'Surah Al-Waqiah', 'Surah Ar-Rahman', 'Surah Al-Muzzammil'],
    options_ha: ['Suratul Kahfi', 'Suratul Waqi’ah', 'Suratur Rahman', 'Suratul Muzzammil'],
    options_ar: ['سورة الكهف', 'سورة الواقعة', 'سورة الرحمن', 'سورة المزمل'],
    correctIndex: 0,
    note_en: 'Whoever reads Surah Al-Kahf on Friday will have a light shining between the two Fridays.',
    note_ha: 'Wanda ya karanta Suratul Kahfi a ranar Juma’a zai samu haske tsakanin Juma’o’i biyu.',
    note_ar: 'من قرأ سورة الكهف يوم الجمعة أضاء له من النور ما بين الجمعتين.',
  },
];

function cleanQuizStr(val: unknown, maxLen = 500): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function normalizeOptionsTuple(
  primary: unknown,
  fallbackA: unknown,
  fallbackB: unknown
): [string, string, string, string] | null {
  const pickList = (src: unknown) =>
    Array.isArray(src) ? src.slice(0, 4).map((o) => cleanQuizStr(o, 220)) : [];

  const p = pickList(primary);
  const a = pickList(fallbackA);
  const b = pickList(fallbackB);

  const merged: string[] = [];
  for (let i = 0; i < 4; i += 1) {
    const val = p[i] || a[i] || b[i] || '';
    if (!val) return null;
    merged.push(val);
  }
  return [merged[0], merged[1], merged[2], merged[3]];
}

export function normalizeCustomQuizList(raw: unknown): IslamicQuizQuestion[] {
  if (!Array.isArray(raw)) return [];
  const normalized: IslamicQuizQuestion[] = [];

  for (let i = 0; i < raw.length && normalized.length < 200; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;

    const rawEn = cleanQuizStr(rec.q_en, 500);
    const rawHa = cleanQuizStr(rec.q_ha, 500);
    const rawAr = cleanQuizStr(rec.q_ar, 500);
    const qFallback = rawHa || rawEn || rawAr;
    if (!qFallback) continue;

    const optsEn = normalizeOptionsTuple(rec.options_en, rec.options_ha, rec.options_ar);
    const optsHa = normalizeOptionsTuple(rec.options_ha, rec.options_en, rec.options_ar);
    const optsAr = normalizeOptionsTuple(rec.options_ar, rec.options_ha, rec.options_en);
    if (!optsEn || !optsHa || !optsAr) continue;

    const rawIdx = Number(rec.correctIndex);
    const correctIndex =
      Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx <= 3 ? rawIdx : 0;

    const noteEnRaw = cleanQuizStr(rec.note_en, 600);
    const noteHaRaw = cleanQuizStr(rec.note_ha, 600);
    const noteArRaw = cleanQuizStr(rec.note_ar, 600);
    const noteFallback = noteHaRaw || noteEnRaw || noteArRaw || '';

    normalized.push({
      id: cleanQuizStr(rec.id, 80) || `custom-q-${i + 1}`,
      q_en: rawEn || qFallback,
      q_ha: rawHa || qFallback,
      q_ar: rawAr || qFallback,
      options_en: optsEn,
      options_ha: optsHa,
      options_ar: optsAr,
      correctIndex,
      note_en: noteEnRaw || noteFallback,
      note_ha: noteHaRaw || noteFallback,
      note_ar: noteArRaw || noteFallback,
      createdAt: cleanQuizStr(rec.createdAt, 40) || undefined,
    });
  }

  return normalized;
}

export function readCachedCustomQuizQuestions(): IslamicQuizQuestion[] {
  try {
    const raw = localStorage.getItem(CUSTOM_QUIZ_CACHE_KEY);
    if (!raw) return [];
    return normalizeCustomQuizList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeCachedCustomQuizQuestions(list: IslamicQuizQuestion[]): void {
  try {
    localStorage.setItem(CUSTOM_QUIZ_CACHE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadCustomQuizQuestions(): Promise<IslamicQuizQuestion[]> {
  try {
    const { data, error } = await supabase
      .from('application_settings')
      .select('value')
      .eq('key', CUSTOM_QUIZ_SETTINGS_KEY)
      .maybeSingle();
    if (error || !data) return readCachedCustomQuizQuestions();
    const list = normalizeCustomQuizList(data.value);
    writeCachedCustomQuizQuestions(list);
    return list;
  } catch {
    return readCachedCustomQuizQuestions();
  }
}

export function mergeQuizQuestions(customList: IslamicQuizQuestion[]): IslamicQuizQuestion[] {
  if (!customList.length) return ISLAMIC_QUIZ_QUESTIONS;
  return [...customList, ...ISLAMIC_QUIZ_QUESTIONS];
}

