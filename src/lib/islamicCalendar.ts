export interface HijriParts {
  hYear: number;
  hMonth: number; // 1..12
  hDay: number; // 1..30
}

export interface IslamicEventInfo {
  id: string;
  hMonth: number;
  hDay: number;
  titleEn: string;
  titleHa: string;
  titleAr: string;
  noteEn: string;
  noteHa: string;
  noteAr: string;
}

export interface HijriCalendarDay {
  key: string;
  gregorianDate: Date;
  hYear: number;
  hMonth: number;
  hDay: number;
  weekday: number; // 0 = Sun .. 6 = Sat
  isToday: boolean;
  isJumuah: boolean;
  isWhiteDay: boolean; // Ayyamul Bid (13, 14, 15)
  isSunnahFastDay: boolean; // Mon / Thu
  event: IslamicEventInfo | null;
}

export interface HijriMonthGrid {
  hYear: number;
  hMonth: number;
  monthNameEn: string;
  monthNameHa: string;
  monthNameAr: string;
  leadingEmptySlots: number;
  days: HijriCalendarDay[];
  gregorianSpanLabel: string;
}

export interface UpcomingIslamicEvent {
  event: IslamicEventInfo;
  hYear: number;
  gregorianDate: Date;
  daysUntil: number;
}

export const HIJRI_MONTHS: {
  month: number;
  en: string;
  ha: string;
  ar: string;
}[] = [
  { month: 1, en: 'Muharram', ha: 'Muharram', ar: 'محرم' },
  { month: 2, en: 'Safar', ha: 'Safar', ar: 'صفر' },
  { month: 3, en: "Rabi' al-Awwal", ha: "Rabi'ul Awwal", ar: 'ربيع الأول' },
  { month: 4, en: "Rabi' al-Thani", ha: "Rabi'ul Thani", ar: 'ربيع الآخر' },
  { month: 5, en: 'Jumada al-Ula', ha: 'Jimada Ula', ar: 'جمادى الأولى' },
  { month: 6, en: 'Jumada al-Thani', ha: 'Jimada Thani', ar: 'جمادى الآخرة' },
  { month: 7, en: 'Rajab', ha: 'Rajab', ar: 'رجب' },
  { month: 8, en: "Sha'ban", ha: "Sha'aban", ar: 'شعبان' },
  { month: 9, en: 'Ramadan', ha: 'Ramadan', ar: 'رمضان' },
  { month: 10, en: 'Shawwal', ha: 'Shawwal', ar: 'شوال' },
  { month: 11, en: "Dhu al-Qi'dah", ha: 'Zul-Ƙida', ar: 'ذو القعدة' },
  { month: 12, en: 'Dhu al-Hijjah', ha: 'Zul-Hijja', ar: 'ذو الحجة' },
];

export const ISLAMIC_EVENTS: IslamicEventInfo[] = [
  {
    id: 'new_year',
    hMonth: 1,
    hDay: 1,
    titleEn: 'Islamic New Year (1 Muharram)',
    titleHa: 'Sabuwar Shekarar Musulunci',
    titleAr: 'رأس السنة الهجرية',
    noteEn: 'Beginning of a new Hijri year. Muharram is among the four sacred months.',
    noteHa: 'Farkon sabuwar shekarar Hijira; watan Muharram yana cikin watanni huɗu masu alfarma.',
    noteAr: 'بداية العام الهجري الجديد، ومحرم من الأشهر الحرم.',
  },
  {
    id: 'tasua',
    hMonth: 1,
    hDay: 9,
    titleEn: "Tasu'a (9 Muharram)",
    titleHa: "Ranar Tasu'a (9 Muharram)",
    titleAr: 'يوم تاسوعاء',
    noteEn: "Recommended fast alongside Ashura per Prophetic Sunnah.",
    noteHa: 'Ana so a azumci wannan rana tare da Ashura bisa Sunnah.',
    noteAr: 'يستحب صيامه مع يوم عاشوراء اقتداءً بالسنة النبوية.',
  },
  {
    id: 'ashura',
    hMonth: 1,
    hDay: 10,
    titleEn: 'Day of Ashura (10 Muharram)',
    titleHa: 'Ranar Ashura (10 Muharram)',
    titleAr: 'يوم عاشوراء',
    noteEn: 'Fasting Ashura expiates sins of the previous year (Sahih Muslim).',
    noteHa: 'Azumin Ashura yana kankare zunuban shekarar da ta gabata (Sahih Muslim).',
    noteAr: 'صيام يوم عاشوراء يكفّر السنة الماضية (صحيح مسلم).',
  },
  {
    id: 'ramadan_start',
    hMonth: 9,
    hDay: 1,
    titleEn: 'Start of Ramadan',
    titleHa: 'Farkon Watan Ramadan',
    titleAr: 'بداية شهر رمضان المبارك',
    noteEn: 'Month of fasting, Quran recitation, Taraweeh, and mercy.',
    noteHa: 'Watan azumi, karatun Alkur’ani, Tarawih, da rahamar Allah.',
    noteAr: 'شهر الصيام والقيام وتلاوة القرآن والرحمة.',
  },
  {
    id: 'laylatul_qadr',
    hMonth: 9,
    hDay: 27,
    titleEn: 'Last 10 Nights · Seek Laylatul Qadr',
    titleHa: 'Goman Karshe · Neman Lailatul Qadr',
    titleAr: 'العشر الأواخر · تحري ليلة القدر',
    noteEn: 'Seek Laylatul Qadr in the odd nights of the last ten days of Ramadan.',
    noteHa: 'A nemi daren Lailatul Qadr a dararen marar daidaito na goman ƙarshe.',
    noteAr: 'تحرى ليلة القدر في الليالي الوترية من العشر الأواخر.',
  },
  {
    id: 'eid_fitr',
    hMonth: 10,
    hDay: 1,
    titleEn: 'Eid al-Fitr (1 Shawwal)',
    titleHa: 'Karamar Sallah (Eid al-Fitr)',
    titleAr: 'عيد الفطر المبارك',
    noteEn: 'Day of joy, gratitude, and Zakat al-Fitr. Fasting is prohibited on Eid day.',
    noteHa: 'Ranar farin ciki da godiya ga Allah. Ba a azumi ranar Sallah.',
    noteAr: 'يوم الفرح والشكر وزكاة الفطر، ويُحرم صيامه.',
  },
  {
    id: 'arafah',
    hMonth: 12,
    hDay: 9,
    titleEn: 'Day of Arafah (9 Dhu al-Hijjah)',
    titleHa: 'Ranar Arfa (9 Zul-Hijja)',
    titleAr: 'يوم عرفة',
    noteEn: 'Fasting Arafah (for non-pilgrims) expiates sins of two years (Sahih Muslim).',
    noteHa: 'Azumin Arfa (ga wanda ba ya aikin Hajji) yana kankare zunuban shekaru biyu.',
    noteAr: 'صيام يوم عرفة لغير الحاج يكفر السنة الماضية والباقية.',
  },
  {
    id: 'eid_adha',
    hMonth: 12,
    hDay: 10,
    titleEn: 'Eid al-Adha (10 Dhu al-Hijjah)',
    titleHa: 'Babbar Sallah (Eid al-Adha)',
    titleAr: 'عيد الأضحى المبارك',
    noteEn: 'Festival of Sacrifice (Qurbani), Takbeerat, and gratitude.',
    noteHa: 'Ranar Layya, kabbara da godiya ga Allah.',
    noteAr: 'يوم النحر والأضحية والتكبير وشكر الله.',
  },
];

function tabularJulianToHijri(date: Date): HijriParts {
  // Kuwaity/tabular fallback for WebViews without islamic-umalqura ICU data
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const jd =
    Math.floor((1461 * (y + 4800 + Math.floor((m - 14) / 12))) / 4) +
    Math.floor((367 * (m - 2 - 12 * Math.floor((m - 14) / 12))) / 12) -
    Math.floor((3 * Math.floor((y + 4900 + Math.floor((m - 14) / 12)) / 100)) / 4) +
    d -
    32075;

  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hMonth = Math.floor((24 * l) / 709);
  const hDay = l - Math.floor((709 * hMonth) / 24);
  const hYear = 30 * n + j - 30;
  return { hYear, hMonth, hDay };
}

let cachedIntlFormatter: Intl.DateTimeFormat | null | undefined;

function getIntlHijriFormatter(): Intl.DateTimeFormat | null {
  if (cachedIntlFormatter !== undefined) return cachedIntlFormatter;
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const resolved = fmt.resolvedOptions().calendar;
    if (resolved && resolved.includes('islamic')) {
      cachedIntlFormatter = fmt;
      return fmt;
    }
  } catch {
    // Fallback below
  }
  try {
    const fmt2 = new Intl.DateTimeFormat('en-u-ca-islamic', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const resolved2 = fmt2.resolvedOptions().calendar;
    if (resolved2 && resolved2.includes('islamic')) {
      cachedIntlFormatter = fmt2;
      return fmt2;
    }
  } catch {
    // Ignore
  }
  cachedIntlFormatter = null;
  return null;
}

export function getHijriParts(date: Date, dayOffset = 0): HijriParts {
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate() + dayOffset, 12);
  const fmt = getIntlHijriFormatter();
  if (fmt) {
    try {
      const parts = fmt.formatToParts(shifted);
      const dayVal = Number(parts.find((p) => p.type === 'day')?.value);
      const monthVal = Number(parts.find((p) => p.type === 'month')?.value);
      const yearVal = Number(parts.find((p) => p.type === 'year')?.value);
      if (
        Number.isFinite(dayVal) &&
        Number.isFinite(monthVal) &&
        Number.isFinite(yearVal) &&
        monthVal >= 1 &&
        monthVal <= 12 &&
        dayVal >= 1 &&
        dayVal <= 30 &&
        yearVal > 1200
      ) {
        return { hYear: yearVal, hMonth: monthVal, hDay: dayVal };
      }
    } catch {
      // Fall back to arithmetic conversion
    }
  }
  return tabularJulianToHijri(shifted);
}

export function stepHijriMonth(
  hYear: number,
  hMonth: number,
  deltaMonths: number
): { hYear: number; hMonth: number } {
  const zeroIndexed = hYear * 12 + (hMonth - 1) + deltaMonths;
  const nextYear = Math.floor(zeroIndexed / 12);
  const nextMonth = ((zeroIndexed % 12) + 12) % 12 + 1;
  return { hYear: nextYear, hMonth: nextMonth };
}

function toDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildHijriMonthView(
  targetHYear: number,
  targetHMonth: number,
  dayOffset = 0,
  today = new Date()
): HijriMonthGrid {
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const todayKey = toDayKey(todayMid);
  const todayHijri = getHijriParts(todayMid, dayOffset);

  const monthDiff = (targetHYear - todayHijri.hYear) * 12 + (targetHMonth - todayHijri.hMonth);
  const approxDaysDelta = Math.round(monthDiff * 29.53059) - (todayHijri.hDay - 1);
  let cursor = new Date(
    todayMid.getFullYear(),
    todayMid.getMonth(),
    todayMid.getDate() + approxDaysDelta,
    12
  );

  // Move cursor until it falls inside targetHYear/targetHMonth
  for (let i = 0; i < 45; i += 1) {
    const p = getHijriParts(cursor, dayOffset);
    const cmp = p.hYear * 12 + p.hMonth - (targetHYear * 12 + targetHMonth);
    if (cmp === 0) break;
    cursor = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate() + (cmp < 0 ? 1 : -1),
      12
    );
  }

  // Rewind to hDay === 1 of target month
  for (let i = 0; i < 32; i += 1) {
    const prev = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1, 12);
    const pPrev = getHijriParts(prev, dayOffset);
    if (pPrev.hYear !== targetHYear || pPrev.hMonth !== targetHMonth) break;
    cursor = prev;
  }

  const days: HijriCalendarDay[] = [];
  for (let i = 0; i < 31; i += 1) {
    const d = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + i, 12);
    const p = getHijriParts(d, dayOffset);
    if (p.hYear !== targetHYear || p.hMonth !== targetHMonth) break;
    const weekday = d.getDay();
    const event =
      ISLAMIC_EVENTS.find((ev) => ev.hMonth === p.hMonth && ev.hDay === p.hDay) || null;
    days.push({
      key: toDayKey(d),
      gregorianDate: d,
      hYear: p.hYear,
      hMonth: p.hMonth,
      hDay: p.hDay,
      weekday,
      isToday: toDayKey(d) === todayKey,
      isJumuah: weekday === 5,
      isWhiteDay: p.hDay === 13 || p.hDay === 14 || p.hDay === 15,
      isSunnahFastDay: weekday === 1 || weekday === 4,
      event,
    });
  }

  const monthMeta = HIJRI_MONTHS[targetHMonth - 1] || HIJRI_MONTHS[0];
  const leadingEmptySlots = days.length > 0 ? days[0].weekday : 0;

  let gregorianSpanLabel = '';
  if (days.length > 0) {
    const first = days[0].gregorianDate;
    const last = days[days.length - 1].gregorianDate;
    const fmt = (dt: Date) =>
      dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    gregorianSpanLabel = `${fmt(first)} – ${fmt(last)}`;
  }

  return {
    hYear: targetHYear,
    hMonth: targetHMonth,
    monthNameEn: monthMeta.en,
    monthNameHa: monthMeta.ha,
    monthNameAr: monthMeta.ar,
    leadingEmptySlots,
    days,
    gregorianSpanLabel,
  };
}

export function getUpcomingIslamicEvents(
  today = new Date(),
  dayOffset = 0
): UpcomingIslamicEvent[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const found: UpcomingIslamicEvent[] = [];
  const seenIds = new Set<string>();

  for (let delta = 0; delta <= 360 && found.length < 4; delta += 1) {
    const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + delta, 12);
    const p = getHijriParts(dt, dayOffset);
    for (const ev of ISLAMIC_EVENTS) {
      if (ev.hMonth === p.hMonth && ev.hDay === p.hDay && !seenIds.has(ev.id)) {
        seenIds.add(ev.id);
        found.push({
          event: ev,
          hYear: p.hYear,
          gregorianDate: dt,
          daysUntil: delta,
        });
      }
    }
  }
  return found;
}
