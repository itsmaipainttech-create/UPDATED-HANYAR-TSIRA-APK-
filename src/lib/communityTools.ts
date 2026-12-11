import type { LanguageCode } from '../types/database';

export const INVITES_SENT_KEY = 'ht_invites_sent_v1';
export const REFERRED_BY_KEY = 'ht_referred_by_v1';
export const SALAH_CHECKLIST_KEY = 'ht_salah_checklist_v1';
export const KHATMAH_JUZ_KEY = 'ht_khatmah_juz_v1';
export const KHATMAH_DAYS_KEY = 'ht_khatmah_goal_days_v1';
export const STUDY_JOURNAL_KEY = 'ht_study_journal_v1';
export const SUNNAH_DONE_KEY = 'ht_sunnah_challenge_v1';
export const FAV_DUAS_KEY = 'ht_fav_duas_v1';
export const TASBIH_SOUND_KEY = 'ht_tasbih_sound_v1';

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getInviteCount(): number {
  try {
    return Math.max(0, Number(localStorage.getItem(INVITES_SENT_KEY) || 0) || 0);
  } catch {
    return 0;
  }
}

export function incrementInviteCount(): number {
  const next = getInviteCount() + 1;
  try {
    localStorage.setItem(INVITES_SENT_KEY, String(next));
    window.dispatchEvent(new CustomEvent('ht-tools-updated'));
  } catch {
    // ignore
  }
  return next;
}

export interface DailySalahLog {
  fajr?: boolean;
  dhuhr?: boolean;
  asr?: boolean;
  maghrib?: boolean;
  isha?: boolean;
  duha?: boolean;
  witr?: boolean;
  fasting?: boolean;
  quranRead?: boolean;
}

export type SalahChecklistMap = Record<string, DailySalahLog>;

export function loadSalahChecklist(): SalahChecklistMap {
  try {
    const raw = localStorage.getItem(SALAH_CHECKLIST_KEY);
    return raw ? (JSON.parse(raw) as SalahChecklistMap) : {};
  } catch {
    return {};
  }
}

export function toggleSalahCheckItem(
  dateKey: string,
  field: keyof DailySalahLog
): SalahChecklistMap {
  const all = loadSalahChecklist();
  const day = { ...(all[dateKey] || {}) };
  day[field] = !day[field];
  const next = { ...all, [dateKey]: day };
  try {
    localStorage.setItem(SALAH_CHECKLIST_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('ht-tools-updated'));
  } catch {
    // ignore
  }
  return next;
}

export function loadKhatmahJuz(): number[] {
  try {
    const raw = localStorage.getItem(KHATMAH_JUZ_KEY);
    const parsed = raw ? (JSON.parse(raw) as number[]) : [];
    return Array.isArray(parsed) ? parsed.filter((n) => n >= 1 && n <= 30) : [];
  } catch {
    return [];
  }
}

export function toggleKhatmahJuz(juz: number): number[] {
  const cur = new Set(loadKhatmahJuz());
  if (cur.has(juz)) cur.delete(juz);
  else cur.add(juz);
  const next = Array.from(cur).sort((a, b) => a - b);
  try {
    localStorage.setItem(KHATMAH_JUZ_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('ht-tools-updated'));
  } catch {
    // ignore
  }
  return next;
}

export function resetKhatmahJuz(): number[] {
  try {
    localStorage.setItem(KHATMAH_JUZ_KEY, '[]');
    window.dispatchEvent(new CustomEvent('ht-tools-updated'));
  } catch {
    // ignore
  }
  return [];
}

export interface StudyNoteEntry {
  id: string;
  title: string;
  body: string;
  sourceTitle?: string;
  timestampLabel?: string;
  createdAt: string;
}

export function loadStudyNotes(): StudyNoteEntry[] {
  try {
    const raw = localStorage.getItem(STUDY_JOURNAL_KEY);
    const parsed = raw ? (JSON.parse(raw) as StudyNoteEntry[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addStudyNote(entry: Omit<StudyNoteEntry, 'id' | 'createdAt'>): StudyNoteEntry[] {
  const nextEntry: StudyNoteEntry = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: entry.title.trim(),
    body: entry.body.trim(),
    sourceTitle: entry.sourceTitle,
    timestampLabel: entry.timestampLabel,
    createdAt: new Date().toISOString(),
  };
  const next = [nextEntry, ...loadStudyNotes()].slice(0, 120);
  try {
    localStorage.setItem(STUDY_JOURNAL_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('ht-tools-updated'));
  } catch {
    // ignore
  }
  return next;
}

export function deleteStudyNote(id: string): StudyNoteEntry[] {
  const next = loadStudyNotes().filter((n) => n.id !== id);
  try {
    localStorage.setItem(STUDY_JOURNAL_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('ht-tools-updated'));
  } catch {
    // ignore
  }
  return next;
}

export interface SunnahChallengeItem {
  id: string;
  en: string;
  ha: string;
  ar: string;
}

export const DAILY_SUNNAH_CHALLENGES: SunnahChallengeItem[] = [
  {
    id: 'smile-sadaqah',
    en: 'Greet 3 Muslims today with full Salam and a warm smile — smiling is charity.',
    ha: 'Yi wa Musulmai 3 cikakkiyar sallama da murmushi yau — murmushi sadaka ne.',
    ar: 'أفشِ السلام على ثلاثة مسلمين بابتسامة اليوم، فتبسمك في وجه أخيك صدقة.',
  },
  {
    id: 'ayat-kursi',
    en: 'Recite Ayat al-Kursi after every obligatory Salah today.',
    ha: 'Karanta Ayatul Kursiyyu bayan kowace sallar farilla yau.',
    ar: 'اقرأ آية الكرسي دبر كل صلاة مكتوبة اليوم.',
  },
  {
    id: 'duha-two-rakat',
    en: 'Pray at least 2 Rak’ahs of Salat al-Duha before noon.',
    ha: 'Yi akalla raka’a 2 na sallar Walaha (Duha) kafin azahar.',
    ar: 'صلِّ ركعتي الضحى على الأقل قبل الزوال.',
  },
  {
    id: 'parents-dua',
    en: 'Make sincere Du’a for your parents and check on a family member.',
    ha: 'Yi wa iyayenka addu’a ta gaskiya ka kuma duba wani dan uwa yau.',
    ar: 'ادعُ لوالديك بصدق وتفقد أحد أقاربك اليوم.',
  },
  {
    id: 'istighfar-100',
    en: 'Say Astaghfirullah 100 times today with a present heart.',
    ha: 'Yi Istighfari (Astaghfirullah) sau 100 yau da natsuwar zuciya.',
    ar: 'استغفر الله مئة مرة اليوم بقلب خاشع.',
  },
  {
    id: 'sleep-wudu',
    en: 'Perform Wudu and recite the 3 Quls before sleeping tonight.',
    ha: 'Yi alwala ka karanta Qulhuwa, Falaq da Nas kafin bacci daren yau.',
    ar: 'توضأ واقرأ المعوذات قبل نومك الليلة.',
  },
  {
    id: 'salawat-friday',
    en: 'Send abundant Salawat upon Prophet Muhammad (ﷺ) today.',
    ha: 'Yawaita Salati ga Annabi Muhammad (ﷺ) yau.',
    ar: 'أكثر من الصلاة على النبي محمد صلى الله عليه وسلم اليوم.',
  },
];

export function getTodaysSunnahChallenge(): SunnahChallengeItem {
  const dayIndex = Math.floor(Date.now() / 86_400_000) % DAILY_SUNNAH_CHALLENGES.length;
  return DAILY_SUNNAH_CHALLENGES[dayIndex] || DAILY_SUNNAH_CHALLENGES[0];
}

export function isTodaysSunnahCompleted(): boolean {
  try {
    return localStorage.getItem(SUNNAH_DONE_KEY) === todayIsoDate();
  } catch {
    return false;
  }
}

export function toggleTodaysSunnahCompleted(): boolean {
  const today = todayIsoDate();
  const next = !isTodaysSunnahCompleted();
  try {
    if (next) localStorage.setItem(SUNNAH_DONE_KEY, today);
    else localStorage.removeItem(SUNNAH_DONE_KEY);
    window.dispatchEvent(new CustomEvent('ht-tools-updated'));
  } catch {
    // ignore
  }
  return next;
}

export function loadFavoriteDuaIds(): string[] {
  try {
    const raw = localStorage.getItem(FAV_DUAS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function toggleFavoriteDuaId(id: string): string[] {
  const cur = new Set(loadFavoriteDuaIds());
  if (cur.has(id)) cur.delete(id);
  else cur.add(id);
  const next = Array.from(cur);
  try {
    localStorage.setItem(FAV_DUAS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getTasbihSoundEnabled(): boolean {
  try {
    return localStorage.getItem(TASBIH_SOUND_KEY) === '1';
  } catch {
    return false;
  }
}

export function setTasbihSoundEnabled(enabled: boolean) {
  try {
    localStorage.setItem(TASBIH_SOUND_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

let sharedAudioCtx: AudioContext | null = null;
export function playTasbihTone(isMilestone = false) {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = isMilestone ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isMilestone ? 784 : 528, now);
    if (isMilestone) {
      osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.14);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(isMilestone ? 0.12 : 0.055, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (isMilestone ? 0.28 : 0.09));
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now);
    osc.stop(now + (isMilestone ? 0.3 : 0.1));
  } catch {
    // ignore audio tone errors
  }
}

export interface AchievementBadge {
  id: string;
  unlocked: boolean;
  progressLabel: string;
  titleEn: string;
  titleHa: string;
  titleAr: string;
  descEn: string;
  descHa: string;
  descAr: string;
}

export function getEarnedBadges(): AchievementBadge[] {
  let dhikrStreak = 0;
  let quizBest = 0;
  let asmaCount = 0;
  try {
    const rawStreak = localStorage.getItem('ht_dhikr_streak');
    if (rawStreak) {
      const parsedStreak = JSON.parse(rawStreak) as { lastDate?: string; count?: number };
      const todayKey = new Date().toISOString().slice(0, 10);
      const yest = new Date();
      yest.setDate(yest.getDate() - 1);
      const yesterdayKey = yest.toISOString().slice(0, 10);
      // Support local YYYY-MM-DD formatting used by ibadahTracker & AdhkarPage
      const localToday = new Date();
      const localTodayKey = `${localToday.getFullYear()}-${String(localToday.getMonth() + 1).padStart(2, '0')}-${String(localToday.getDate()).padStart(2, '0')}`;
      const localYest = new Date();
      localYest.setDate(localYest.getDate() - 1);
      const localYesterdayKey = `${localYest.getFullYear()}-${String(localYest.getMonth() + 1).padStart(2, '0')}-${String(localYest.getDate()).padStart(2, '0')}`;
      if (
        parsedStreak.lastDate === localTodayKey ||
        parsedStreak.lastDate === localYesterdayKey ||
        parsedStreak.lastDate === todayKey ||
        parsedStreak.lastDate === yesterdayKey
      ) {
        dhikrStreak = Number(parsedStreak.count || 0);
      }
    }
    quizBest = Number(localStorage.getItem('ht_quiz_best_score') || 0);
    const rawAsma = localStorage.getItem('ht_asma_memorized');
    if (rawAsma) {
      const parsed = JSON.parse(rawAsma) as unknown[];
      if (Array.isArray(parsed)) asmaCount = parsed.length;
    }
  } catch {
    // ignore
  }
  const juzCount = loadKhatmahJuz().length;
  const inviteCount = getInviteCount();
  const noteCount = loadStudyNotes().length;

  return [
    {
      id: 'dhikr-habit',
      unlocked: dhikrStreak >= 3,
      progressLabel: `${Math.min(dhikrStreak, 3)}/3`,
      titleEn: 'Consistent Dhikr',
      titleHa: 'Dawwama a Zikiri',
      titleAr: 'المداوم على الذكر',
      descEn: 'Maintain a 3+ day Dhikr streak',
      descHa: 'Yi zikiri kwanaki 3+ a jere',
      descAr: 'حافظ على الذكر ٣ أيام متتالية',
    },
    {
      id: 'asma-seeker',
      unlocked: asmaCount >= 10,
      progressLabel: `${Math.min(asmaCount, 10)}/10`,
      titleEn: '99 Names Student',
      titleHa: 'Mai Haddar Sunayen Allah',
      titleAr: 'حافظ الأسماء الحسنى',
      descEn: 'Mark 10+ Names of Allah memorized',
      descHa: 'Haddace sunayen Allah 10+',
      descAr: 'احفظ ١٠ أسماء من أسماء الله الحسنى',
    },
    {
      id: 'khatmah-reader',
      unlocked: juzCount >= 5,
      progressLabel: `${Math.min(juzCount, 5)}/5`,
      titleEn: 'Quran Companion',
      titleHa: 'Abokin Al-Kur’ani',
      titleAr: 'صاحب القرآن',
      descEn: 'Complete 5+ Juz in Khatmah tracker',
      descHa: 'Kammala Hizifi/Juz 5+ a Khatmah',
      descAr: 'أتمّ ٥ أجزاء في متابع الختمة',
    },
    {
      id: 'daawah-ambassador',
      unlocked: inviteCount >= 1,
      progressLabel: `${Math.min(inviteCount, 1)}/1`,
      titleEn: 'Da’awah Ambassador',
      titleHa: 'Jakadan Da’awah',
      titleAr: 'سفير الدعوة',
      descEn: 'Invite a friend to Hanyar Tsira',
      descHa: 'Gayyaci wani zuwa Hanyar Tsira',
      descAr: 'ادعُ صديقاً إلى طريق النجاة',
    },
    {
      id: 'knowledge-scholar',
      unlocked: quizBest >= 5 || noteCount >= 3,
      progressLabel: `${Math.max(quizBest, noteCount)}`,
      titleEn: 'Knowledge Seeker',
      titleHa: 'Mai Neman Ilimi',
      titleAr: 'طالب العلم',
      descEn: 'Score 5+ in Quiz or save 3 Study Notes',
      descHa: 'Ci 5+ a Quiz ko rubuta bayanai 3',
      descAr: 'حقق ٥+ في المسابقة أو دوّن ٣ فوائد',
    },
  ];
}

export function localizeBadge(badge: AchievementBadge, lang: LanguageCode) {
  return {
    title: lang === 'ha' ? badge.titleHa : lang === 'ar' ? badge.titleAr : badge.titleEn,
    desc: lang === 'ha' ? badge.descHa : lang === 'ar' ? badge.descAr : badge.descEn,
  };
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function renderQuotePosterPng(opts: {
  title: string;
  body: string;
  arabic?: string;
  author?: string;
  darkTheme: boolean;
}): Promise<string> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const accent = opts.darkTheme ? '#FFA500' : '#2563EB';
  const bgSolid = opts.darkTheme ? '#121212' : '#F8FAFC';
  const textMain = opts.darkTheme ? '#FFFFFF' : '#0F172A';
  const textMuted = opts.darkTheme ? '#BDBDBD' : '#475569';

  ctx.fillStyle = bgSolid;
  ctx.fillRect(0, 0, width, height);

  // Subtle Inner Card Border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, width - 96, height - 96);
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  ctx.strokeRect(66, 66, width - 132, height - 132);
  ctx.globalAlpha = 1;

  // Header Badge
  ctx.fillStyle = accent;
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HANYAR TSIRA', width / 2, 138);

  ctx.fillStyle = textMuted;
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.fillText(opts.title.toUpperCase().slice(0, 44), width / 2, 185);

  // Divider line
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 140, 225);
  ctx.lineTo(width / 2 + 140, 225);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.font = '700 50px "Amiri", "Noto Sans Arabic", serif';
  const arLines = opts.arabic ? wrapCanvasLines(ctx, opts.arabic, width - 190).slice(0, 5) : [];
  ctx.font = '600 38px "DM Sans", "Noto Sans Arabic", sans-serif';
  const bodyLines = wrapCanvasLines(ctx, opts.body, width - 170).slice(0, 10);

  const blockHeight = arLines.length * 78 + (arLines.length > 0 ? 36 : 0) + bodyLines.length * 56;
  const availableTop = 270;
  const availableBottom = height - 180;
  let curY = Math.max(availableTop + 40, Math.round((availableTop + availableBottom - blockHeight) / 2) + 34);

  if (arLines.length > 0) {
    ctx.fillStyle = accent;
    ctx.font = '700 50px "Amiri", "Noto Sans Arabic", serif';
    for (const ln of arLines) {
      ctx.fillText(ln, width / 2, curY);
      curY += 78;
    }
    curY += 36;
  }

  ctx.fillStyle = textMain;
  ctx.font = '600 38px "DM Sans", "Noto Sans Arabic", sans-serif';
  for (const ln of bodyLines) {
    ctx.fillText(ln, width / 2, curY);
    curY += 56;
  }

  // Footer
  ctx.fillStyle = accent;
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(opts.author || 'Hanyar Tsira — Guidance for a Better Life', width / 2, height - 125);

  ctx.fillStyle = textMuted;
  ctx.font = '500 21px "DM Sans", sans-serif';
  ctx.fillText('hanyar-tsira · Quran · Sunnah · Lectures', width / 2, height - 86);

  return canvas.toDataURL('image/png');
}
