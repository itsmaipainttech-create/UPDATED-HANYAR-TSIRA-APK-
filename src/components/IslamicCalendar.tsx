import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Moon,
  Sparkles,
  Star,
  Sun,
} from 'lucide-react';
import {
  buildHijriMonthView,
  getHijriParts,
  getUpcomingIslamicEvents,
  type HijriCalendarDay,
  stepHijriMonth,
} from '../lib/islamicCalendar';
import { triggerHaptic } from '../lib/native';
import {
  calculatePrayerSchedule,
  getHijriDateFormatted,
  type PrayerLocationPreset,
  type PrayerTimeSettings,
} from '../lib/prayerTimes';
import type { LanguageCode } from '../types/database';

export function IslamicCalendar({
  lang,
  prayerLoc,
  prayerSettings,
}: {
  lang: LanguageCode;
  prayerLoc: PrayerLocationPreset;
  prayerSettings: PrayerTimeSettings;
}) {
  const [todayDate] = useState<Date>(() => new Date());
  const todayHijri = useMemo(
    () => getHijriParts(todayDate, prayerSettings.hijriDayOffset),
    [todayDate, prayerSettings.hijriDayOffset]
  );

  const [viewYear, setViewYear] = useState(todayHijri.hYear);
  const [viewMonth, setViewMonth] = useState(todayHijri.hMonth);
  const [slideDir, setSlideDir] = useState<'next' | 'prev' | null>(null);
  const [selectedDayKey, setSelectedDayKey] = useState<string>('');

  // Keep calendar synced if Admin updates hijriDayOffset while open
  useEffect(() => {
    setViewYear(todayHijri.hYear);
    setViewMonth(todayHijri.hMonth);
  }, [todayHijri.hYear, todayHijri.hMonth]);

  const monthGrid = useMemo(
    () => buildHijriMonthView(viewYear, viewMonth, prayerSettings.hijriDayOffset, todayDate),
    [viewYear, viewMonth, prayerSettings.hijriDayOffset, todayDate]
  );

  const upcomingEvents = useMemo(
    () => getUpcomingIslamicEvents(todayDate, prayerSettings.hijriDayOffset),
    [todayDate, prayerSettings.hijriDayOffset]
  );

  const selectedDay: HijriCalendarDay = useMemo(() => {
    const byKey = monthGrid.days.find((d) => d.key === selectedDayKey);
    if (byKey) return byKey;
    const todayMatch = monthGrid.days.find((d) => d.isToday);
    return todayMatch || monthGrid.days[0];
  }, [monthGrid.days, selectedDayKey]);

  const selectedSchedule = useMemo(() => {
    if (!selectedDay) return null;
    return calculatePrayerSchedule(prayerLoc, selectedDay.gregorianDate, prayerSettings);
  }, [prayerLoc, selectedDay, prayerSettings]);

  const handleStepMonth = (delta: number) => {
    void triggerHaptic('light');
    setSlideDir(delta > 0 ? 'next' : 'prev');
    const next = stepHijriMonth(viewYear, viewMonth, delta);
    setViewYear(next.hYear);
    setViewMonth(next.hMonth);
    setSelectedDayKey('');
  };

  const handleJumpToday = () => {
    void triggerHaptic('light');
    const currentCmp = viewYear * 12 + viewMonth;
    const targetCmp = todayHijri.hYear * 12 + todayHijri.hMonth;
    if (currentCmp !== targetCmp) {
      setSlideDir(targetCmp > currentCmp ? 'next' : 'prev');
      setViewYear(todayHijri.hYear);
      setViewMonth(todayHijri.hMonth);
    }
    const todayCell = monthGrid.days.find((d) => d.isToday);
    setSelectedDayKey(todayCell?.key || '');
  };

  const weekdays =
    lang === 'ha'
      ? ['Lah', 'Lit', 'Tal', 'Lar', 'Alh', 'Jum', 'Asb']
      : lang === 'ar'
        ? ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
        : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const prayerLabels: Record<string, string> =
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

  const activeMonthTitle =
    lang === 'ha'
      ? monthGrid.monthNameHa
      : lang === 'ar'
        ? monthGrid.monthNameAr
        : monthGrid.monthNameEn;

  const isViewingCurrentMonth =
    viewYear === todayHijri.hYear && viewMonth === todayHijri.hMonth;

  // Moon phase illumination ratio (0 at new moon day 1, 1 at full moon day 15)
  const lunarDay = selectedDay?.hDay ?? todayHijri.hDay;
  const moonIllumination = Math.round(
    ((1 - Math.cos(((lunarDay - 1) / 29.5) * 2 * Math.PI)) / 2) * 100
  );

  const formattedTodayHijri = getHijriDateFormatted(
    lang,
    todayDate,
    prayerSettings.hijriDayOffset
  );

  return (
    <section className="ht-page-enter space-y-5 min-w-0">
      {/* Crescent & Lunar Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-[#BFDBFE] dark:border-[#333333] bg-[#1D4ED8] dark:bg-[#171717] p-5 sm:p-6 text-[#FFFFFF]">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/30 dark:border-[#FFA500]/40 bg-white/10 dark:bg-[#0B0B0B]">
              <Moon className="h-6 w-6 text-[#FFFFFF] dark:text-[#FFA500]" />
            </div>

            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#DBEAFE] dark:text-[#FFA500]">
                {lang === 'ha'
                  ? 'Kalandar Musulunci ta Hijira'
                  : lang === 'ar'
                    ? 'التقويم الهجري الإسلامي'
                    : 'Islamic Hijri Calendar'}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFFFFF] truncate">
                {formattedTodayHijri}
              </h2>
              <p className="text-xs text-[#E0E7FF] dark:text-[#BDBDBD] tabular-nums">
                {todayDate.toLocaleDateString(
                  lang === 'ar' ? 'ar-SA' : 'en-US',
                  { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }
                )}
                {prayerSettings.hijriDayOffset !== 0 && (
                  <span className="ms-2 font-mono font-semibold text-[#FFFFFF] dark:text-[#FFA500]">
                    ({prayerSettings.hijriDayOffset > 0 ? '+' : ''}
                    {prayerSettings.hijriDayOffset}d)
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="rounded-xl border border-white/25 dark:border-[#333333] bg-white/10 dark:bg-[#0B0B0B]/80 px-3.5 py-2 text-end">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#DBEAFE] dark:text-[#FFA500]">
                {lang === 'ha' ? 'Hasken Wata' : lang === 'ar' ? 'إضاءة القمر' : 'Moon Phase'}
              </p>
              <p className="font-mono text-sm font-bold tabular-nums text-[#FFFFFF]">
                {moonIllumination}% · {lang === 'ha' ? `Rana ${lunarDay}` : `Day ${lunarDay}`}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Interactive Month Grid + Day Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_0.95fr] min-w-0 items-start">
        {/* Month Calendar Grid */}
        <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-4 sm:p-5 shadow-sm space-y-4 min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF] tabular-nums">
                {activeMonthTitle} {monthGrid.hYear} AH
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#BDBDBD] tabular-nums">
                {monthGrid.gregorianSpanLabel}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isViewingCurrentMonth && (
                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="rounded-lg border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] px-2.5 py-1.5 text-xs font-bold text-[#2563EB] dark:text-[#FFA500] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
                >
                  {lang === 'ha' ? 'Yau' : lang === 'ar' ? 'اليوم' : 'Today'}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleStepMonth(-1)}
                aria-label="Previous Hijri month"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStepMonth(1)}
                aria-label="Next Hijri month"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headings */}
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {weekdays.map((wd, idx) => (
              <div
                key={wd}
                className={`py-1.5 text-[11px] font-bold uppercase tracking-wider ${
                  idx === 5
                    ? 'text-[#2563EB] dark:text-[#FFA500]'
                    : 'text-[#64748B] dark:text-[#A3A3A3]'
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Animated Days Grid */}
          <div
            key={`${monthGrid.hYear}-${monthGrid.hMonth}`}
            className={`grid grid-cols-7 gap-1.5 ${
              slideDir === 'next'
                ? 'ht-cal-slide-next'
                : slideDir === 'prev'
                  ? 'ht-cal-slide-prev'
                  : 'ht-fade-in'
            }`}
          >
            {Array.from({ length: monthGrid.leadingEmptySlots }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-14 sm:h-16 rounded-xl bg-transparent" />
            ))}

            {monthGrid.days.map((day) => {
              const isSelected = selectedDay?.key === day.key;
              const gregLabel = `${day.gregorianDate.getDate()}/${day.gregorianDate.getMonth() + 1}`;

              let cardCls =
                'border-[#E2E8F0] dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-[#FFFFFF] hover:border-[#2563EB] dark:hover:border-[#FFA500]';
              if (day.isToday) {
                cardCls =
                  'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] dark:border-[#FFA500] dark:bg-[#FFA500] dark:text-[#0B0B0B] shadow-sm';
              } else if (isSelected) {
                cardCls =
                  'border-[#2563EB] bg-[#EFF6FF] text-[#0F172A] dark:border-[#FFA500] dark:bg-[#FFA500]/15 dark:text-[#FFFFFF]';
              } else if (day.event) {
                cardCls =
                  'border-[#93C5FD] bg-[#EFF6FF]/70 text-[#0F172A] dark:border-[#FFA500]/50 dark:bg-[#141414] dark:text-[#FFFFFF]';
              }

              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => {
                    void triggerHaptic('light');
                    setSelectedDayKey(day.key);
                  }}
                  className={`ht-card-interactive relative flex h-14 sm:h-16 flex-col items-center justify-between rounded-xl border p-1.5 cursor-pointer select-none ${cardCls}`}
                >
                  <div className="flex w-full items-center justify-between px-0.5">
                    <span className="text-[9px] font-mono tabular-nums opacity-70">
                      {gregLabel}
                    </span>
                    <span className="flex items-center gap-0.5">
                      {day.event && (
                        <Star
                          className={`h-2.5 w-2.5 fill-current ${
                            day.isToday
                              ? 'text-[#FFFFFF] dark:text-[#0B0B0B]'
                              : 'text-[#2563EB] dark:text-[#FFA500]'
                          }`}
                        />
                      )}
                      {!day.event && day.isWhiteDay && (
                        <span
                          title="Ayyamul Bid"
                          className={`h-1.5 w-1.5 rounded-full ${
                            day.isToday
                              ? 'bg-[#FFFFFF] dark:bg-[#0B0B0B]'
                              : 'bg-[#2563EB] dark:bg-[#FFA500]'
                          }`}
                        />
                      )}
                    </span>
                  </div>

                  <span className="font-display text-sm sm:text-base font-bold tabular-nums leading-none">
                    {day.hDay}
                  </span>

                  <span className="h-1 w-4 rounded-full overflow-hidden flex items-center justify-center">
                    {day.isJumuah && (
                      <span
                        className={`h-1 w-4 rounded-full ${
                          day.isToday
                            ? 'bg-[#FFFFFF]/80 dark:bg-[#0B0B0B]/70'
                            : 'bg-[#2563EB]/70 dark:bg-[#FFA500]/80'
                        }`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Compact Legend */}
          <div className="flex flex-wrap items-center gap-4 border-t border-[#E2E8F0] dark:border-[#262626] pt-3 text-[11px] text-[#475569] dark:text-[#BDBDBD]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB] dark:bg-[#FFA500]" />
              <span>{lang === 'ha' ? 'Yau' : lang === 'ar' ? 'اليوم' : 'Today'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1 w-3.5 rounded-full bg-[#2563EB] dark:bg-[#FFA500]" />
              <span>{lang === 'ha' ? 'Juma’a' : lang === 'ar' ? 'الجمعة' : "Jumu'ah"}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#2563EB] dark:bg-[#FFA500]" />
              <span>
                {lang === 'ha'
                  ? 'Ayyamul Bid (13–15)'
                  : lang === 'ar'
                    ? 'الأيام البيض (١٣-١٥)'
                    : 'White Days (13–15)'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Star className="h-3 w-3 fill-current text-[#2563EB] dark:text-[#FFA500]" />
              <span>
                {lang === 'ha'
                  ? 'Rana Mai Muhimmanci'
                  : lang === 'ar'
                    ? 'مناسبة إسلامية'
                    : 'Islamic Event'}
              </span>
            </span>
          </div>
        </div>

        {/* Selected Day Details & Prayer Times */}
        {selectedDay && (
          <div className="space-y-4 min-w-0">
            <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#262626] pb-3.5">
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] dark:text-[#FFA500]">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>
                      {selectedDay.hDay} {activeMonthTitle} {selectedDay.hYear} AH
                    </span>
                  </p>
                  <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    {selectedDay.gregorianDate.toLocaleDateString(
                      lang === 'ar' ? 'ar-SA' : 'en-US',
                      { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }
                    )}
                  </h3>
                </div>
              </div>

              {/* Event or Sunnah Highlight */}
              {selectedDay.event ? (
                <div className="rounded-xl border border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#0B0B0B] p-3.5 space-y-1">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-[#FFA500]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {lang === 'ha'
                        ? selectedDay.event.titleHa
                        : lang === 'ar'
                          ? selectedDay.event.titleAr
                          : selectedDay.event.titleEn}
                    </span>
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
                    {lang === 'ha'
                      ? selectedDay.event.noteHa
                      : lang === 'ar'
                        ? selectedDay.event.noteAr
                        : selectedDay.event.noteEn}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-[#E2E8F0] dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 space-y-1">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    <Sun className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                    <span>
                      {selectedDay.isJumuah
                        ? lang === 'ha'
                          ? 'Ranar Juma’a · Suratul Kahfi & Salati'
                          : lang === 'ar'
                            ? 'يوم الجمعة · قراءة الكهف والإكثار من الصلاة على النبي'
                            : "Blessed Jumu'ah · Recite Surah Al-Kahf & Salawat"
                        : selectedDay.isWhiteDay
                          ? lang === 'ha'
                            ? 'Ayyamul Bid · Azumin Sunnah'
                            : lang === 'ar'
                              ? 'الأيام البيض · صيام النافلة'
                              : 'Ayyamul Bid · Recommended Sunnah Fast'
                          : selectedDay.isSunnahFastDay
                            ? lang === 'ha'
                              ? 'Ranar Litinin/Alhamis · Azumin Sunnah'
                              : lang === 'ar'
                                ? 'الإثنين والخميس · صيام السنة'
                                : 'Sunnah Fasting Day (Monday / Thursday)'
                            : lang === 'ha'
                              ? 'Ranar Zikiri da Neman Ilimi'
                              : lang === 'ar'
                                ? 'يوم للذكر وطلب العلم'
                                : 'Day for Remembrance & Beneficial Knowledge'}
                    </span>
                  </p>
                </div>
              )}

              {/* Prayer Times for Selected Date */}
              {selectedSchedule && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
                      <span>
                        {lang === 'ha'
                          ? 'Lokutan Sallah na Wannan Rana'
                          : lang === 'ar'
                            ? 'مواقيت الصلاة لهذا اليوم'
                            : 'Prayer Times for Selected Date'}
                      </span>
                    </span>
                    <span className="truncate max-w-[140px] text-[#2563EB] dark:text-[#FFA500]">
                      {prayerLoc.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {selectedSchedule.items.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-2"
                      >
                        <span className="text-xs font-semibold text-[#475569] dark:text-[#BDBDBD]">
                          {prayerLabels[item.key]}
                        </span>
                        <span className="font-mono text-xs font-bold tabular-nums text-[#0F172A] dark:text-[#FFFFFF]">
                          {item.timeStr}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Upcoming Islamic Milestones */}
            <div className="rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-5 shadow-sm space-y-3">
              <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                {lang === 'ha'
                  ? 'Ranaku Masu Zuwa a Musulunci'
                  : lang === 'ar'
                    ? 'المناسبات الإسلامية القادمة'
                    : 'Upcoming Islamic Milestones'}
              </h3>

              <div className="space-y-2">
                {upcomingEvents.map((up, idx) => (
                  <button
                    key={up.event.id}
                    type="button"
                    onClick={() => {
                      void triggerHaptic('light');
                      const targetCmp = up.hYear * 12 + up.event.hMonth;
                      const currentCmp = viewYear * 12 + viewMonth;
                      if (targetCmp !== currentCmp) {
                        setSlideDir(targetCmp > currentCmp ? 'next' : 'prev');
                        setViewYear(up.hYear);
                        setViewMonth(up.event.hMonth);
                      }
                      const yyyy = up.gregorianDate.getFullYear();
                      const mm = String(up.gregorianDate.getMonth() + 1).padStart(2, '0');
                      const dd = String(up.gregorianDate.getDate()).padStart(2, '0');
                      setSelectedDayKey(`${yyyy}-${mm}-${dd}`);
                    }}
                    className={`ht-card-interactive ht-stagger-${Math.min(4, idx + 1)} w-full flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-start hover:border-[#2563EB] dark:hover:border-[#FFA500] cursor-pointer`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {lang === 'ha'
                          ? up.event.titleHa
                          : lang === 'ar'
                            ? up.event.titleAr
                            : up.event.titleEn}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#BDBDBD] tabular-nums">
                        {up.gregorianDate.toLocaleDateString(
                          lang === 'ar' ? 'ar-SA' : 'en-US',
                          { month: 'short', day: 'numeric', year: 'numeric' }
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#2563EB] dark:text-[#FFA500]">
                      {up.daysUntil === 0
                        ? lang === 'ha'
                          ? 'Yau'
                          : lang === 'ar'
                            ? 'اليوم'
                            : 'Today'
                        : lang === 'ha'
                          ? `${up.daysUntil}d`
                          : `${up.daysUntil}d`}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
