import { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Clock, RotateCcw, Save } from 'lucide-react';
import {
  type AsrJuristicMethod,
  calculatePrayerSchedule,
  DEFAULT_PRAYER_SETTINGS,
  getHijriDateFormatted,
  loadPrayerTimeSettings,
  PRAYER_CALCULATION_METHODS,
  PRAYER_CITY_PRESETS,
  type PrayerCalculationMethod,
  type PrayerNameKey,
  type PrayerTimeSettings,
  readCachedPrayerTimeSettings,
  savePrayerTimeSettings,
} from '../../lib/prayerTimes';

const INPUT_CLS =
  'w-full max-w-full min-w-0 box-border rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#FFFFFF] placeholder:text-[#64748B] dark:placeholder:text-[#737373] focus:border-[#2563EB] dark:focus:border-[#FFA500] focus:outline-none transition-colors';

const SURFACE_CLS =
  'rounded-2xl border border-[#DBEAFE] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#171717]';

const PRAYER_ROWS: { key: PrayerNameKey; labelEn: string; labelHa: string }[] = [
  { key: 'fajr', labelEn: 'Fajr', labelHa: 'Asubahi' },
  { key: 'sunrise', labelEn: 'Sunrise', labelHa: 'Fitowar Rana' },
  { key: 'dhuhr', labelEn: 'Dhuhr', labelHa: 'Azahar' },
  { key: 'asr', labelEn: 'Asr', labelHa: "La'asar" },
  { key: 'maghrib', labelEn: 'Maghrib', labelHa: 'Magriba' },
  { key: 'isha', labelEn: 'Isha', labelHa: "Isha'i" },
];

export function AdminPrayerTab({
  adminUserId,
  onLogAction,
}: {
  adminUserId: string;
  onLogAction: (action: string, targetType: string, targetId?: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<PrayerTimeSettings>(() => readCachedPrayerTimeSettings());
  const [previewCityId, setPreviewCityId] = useState<string>(
    () => readCachedPrayerTimeSettings().defaultLocationId || 'zamfara'
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    void loadPrayerTimeSettings().then((loaded) => {
      if (!active) return;
      setDraft(loaded);
      setPreviewCityId(loaded.defaultLocationId || 'zamfara');
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const previewLocation = useMemo(
    () =>
      PRAYER_CITY_PRESETS.find((c) => c.id === previewCityId) ||
      PRAYER_CITY_PRESETS.find((c) => c.id === 'zamfara') ||
      PRAYER_CITY_PRESETS[0],
    [previewCityId]
  );

  const previewSchedule = useMemo(
    () => calculatePrayerSchedule(previewLocation, new Date(), draft),
    [previewLocation, draft]
  );

  const previewHijri = useMemo(
    () => getHijriDateFormatted('en', new Date(), draft.hijriDayOffset),
    [draft.hijriDayOffset]
  );

  const updateAdjustment = (key: PrayerNameKey, nextMinutes: number) => {
    const clamped = Math.max(-60, Math.min(60, Math.round(nextMinutes)));
    setDraft((prev) => ({
      ...prev,
      adjustments: {
        ...prev.adjustments,
        [key]: clamped,
      },
    }));
  };

  const updateFixedOverride = (key: PrayerNameKey, timeVal: string) => {
    setDraft((prev) => {
      const nextOverrides = { ...prev.fixedOverrides };
      if (!timeVal.trim()) {
        delete nextOverrides[key];
      } else {
        nextOverrides[key] = timeVal.trim();
      }
      return {
        ...prev,
        fixedOverrides: nextOverrides,
      };
    });
  };

  const handleResetDefaults = () => {
    setDraft({
      ...DEFAULT_PRAYER_SETTINGS,
      adjustments: { ...DEFAULT_PRAYER_SETTINGS.adjustments },
      fixedOverrides: {},
    });
    setFeedback({
      type: 'ok',
      text: 'Reset form values to defaults. Click Save Changes to apply across the app.',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await savePrayerTimeSettings(draft, adminUserId);
    setSaving(false);
    if (res.error) {
      setFeedback({ type: 'err', text: res.error });
      return;
    }
    setDraft(res.settings);
    await onLogAction('update_prayer_settings', 'application_settings', 'prayer_time_settings');
    setFeedback({
      type: 'ok',
      text: 'Prayer times, calculation method, and Hijri calendar adjustment saved and published live.',
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 ht-page-enter min-w-0">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_0.95fr] items-start min-w-0">
        {/* Configuration Panel */}
        <div className={`p-5 sm:p-6 space-y-5 min-w-0 ${SURFACE_CLS}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBEAFE] dark:border-[#262626] pb-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-9 w-9 rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500] shrink-0">
                <Clock className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  Prayer Times &amp; Islamic Calendar Editor
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
                  Adjust calculation method, minute offsets, fixed mosque schedules, default State, and moon-sighting Hijri offset.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Defaults</span>
            </button>
          </div>

          {loading ? (
            <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">
              Loading current prayer configuration...
            </p>
          ) : (
            <>
              {/* Calculation Method & Asr Juristic Method */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 min-w-0">
                <label className="block space-y-1.5 min-w-0">
                  <span className="block text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Calculation Method
                  </span>
                  <select
                    value={draft.method}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        method: e.target.value as PrayerCalculationMethod,
                      }))
                    }
                    className={INPUT_CLS}
                  >
                    {PRAYER_CALCULATION_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5 min-w-0">
                  <span className="block text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Asr Juristic Method
                  </span>
                  <select
                    value={draft.asrJuristic}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        asrJuristic: e.target.value as AsrJuristicMethod,
                      }))
                    }
                    className={INPUT_CLS}
                  >
                    <option value="standard">Standard (Maliki · Shafi&apos;i · Hanbali)</option>
                    <option value="hanafi">Hanafi (Later Asr Shadow)</option>
                  </select>
                </label>
              </div>

              {/* Default Location & Hijri Day Offset */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 min-w-0">
                <label className="block space-y-1.5 min-w-0">
                  <span className="block text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Default State / City (First-Time Users)
                  </span>
                  <select
                    value={draft.defaultLocationId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setDraft((p) => ({ ...p, defaultLocationId: nextId }));
                      setPreviewCityId(nextId);
                    }}
                    className={INPUT_CLS}
                  >
                    {PRAYER_CITY_PRESETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.country})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1.5 min-w-0">
                  <span className="block text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Hijri Moon-Sighting Adjustment
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {([-2, -1, 0, 1, 2] as const).map((offsetVal) => (
                      <button
                        key={offsetVal}
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({ ...p, hijriDayOffset: offsetVal }))
                        }
                        className={`min-h-[42px] rounded-xl border text-xs font-mono font-bold tabular-nums cursor-pointer transition-colors ${
                          draft.hijriDayOffset === offsetVal
                            ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] dark:border-[#FFA500] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                            : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-[#FFFFFF]'
                        }`}
                      >
                        {offsetVal > 0 ? `+${offsetVal}d` : `${offsetVal}d`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Per-Prayer Minute Offsets & Fixed Overrides */}
              <div className="space-y-2.5">
                <div>
                  <h3 className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Per-Prayer Time Adjustments &amp; Fixed Mosque Overrides
                  </h3>
                  <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD]">
                    Use Minute Offset (-60 to +60m) to fine-tune State calculations, OR enter an Exact Fixed Time (24h) to lock a prayer time.
                  </p>
                </div>

                <div className="space-y-2">
                  {PRAYER_ROWS.map((row) => {
                    const adj = draft.adjustments[row.key] || 0;
                    const fixedVal = draft.fixedOverrides[row.key] || '';
                    return (
                      <div
                        key={row.key}
                        className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto] items-center rounded-xl border border-[#E2E8F0] dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                            {row.labelEn}{' '}
                            <span className="font-normal text-[#64748B] dark:text-[#BDBDBD]">
                              ({row.labelHa})
                            </span>
                          </p>
                        </div>

                        {/* Minute Offset Stepper */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#BDBDBD] me-1">
                            Offset
                          </span>
                          <button
                            type="button"
                            onClick={() => updateAdjustment(row.key, adj - 1)}
                            disabled={Boolean(fixedVal)}
                            className="h-8 w-8 rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] disabled:opacity-40 cursor-pointer"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min={-60}
                            max={60}
                            disabled={Boolean(fixedVal)}
                            value={adj}
                            onChange={(e) => updateAdjustment(row.key, Number(e.target.value) || 0)}
                            aria-label={`${row.labelEn} minute offset`}
                            className="w-16 rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-2 py-1 text-center font-mono text-xs font-bold tabular-nums text-[#0F172A] dark:text-[#FFFFFF] disabled:opacity-40"
                          />
                          <button
                            type="button"
                            onClick={() => updateAdjustment(row.key, adj + 1)}
                            disabled={Boolean(fixedVal)}
                            className="h-8 w-8 rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] disabled:opacity-40 cursor-pointer"
                          >
                            +
                          </button>
                          <span className="text-[11px] text-[#64748B] dark:text-[#BDBDBD] w-6">
                            min
                          </span>
                        </div>

                        {/* Optional Exact Fixed Override */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#BDBDBD]">
                            Fixed
                          </span>
                          <input
                            type="time"
                            value={fixedVal}
                            onChange={(e) => updateFixedOverride(row.key, e.target.value)}
                            aria-label={`${row.labelEn} exact override time`}
                            className="rounded-lg border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-[#0F172A] dark:text-[#FFFFFF]"
                          />
                          {fixedVal && (
                            <button
                              type="button"
                              onClick={() => updateFixedOverride(row.key, '')}
                              className="rounded-lg border border-[#DBEAFE] dark:border-[#333333] px-2 py-1 text-[11px] font-semibold text-[#475569] dark:text-[#BDBDBD] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Community Prayer Notice */}
              <label className="block space-y-1.5">
                <span className="block text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  Optional Prayer / Jumu&apos;ah / Moon-Sighting Notice
                </span>
                <textarea
                  rows={2}
                  maxLength={280}
                  value={draft.communityNotice}
                  onChange={(e) => setDraft((p) => ({ ...p, communityNotice: e.target.value }))}
                  placeholder="e.g. Jumu'ah Khutbah begins at 13:30 · Ramadan moon-sighting update..."
                  className={INPUT_CLS}
                />
              </label>

              {feedback && (
                <div
                  className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                    feedback.type === 'err'
                      ? 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                      : 'border-[#BFDBFE] dark:border-[#FFA500]/40 bg-[#EFF6FF] dark:bg-[#0B0B0B] text-[#1D4ED8] dark:text-[#FFA500]'
                  }`}
                >
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{feedback.text}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-5 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors"
                >
                  <Save className="h-4 w-4" />
                  <span>{saving ? 'Publishing Prayer Settings...' : 'Save & Publish Prayer Times'}</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Live Preview Box */}
        <div className={`p-5 space-y-4 ${SURFACE_CLS}`}>
          <div className="flex items-center justify-between gap-2 border-b border-[#DBEAFE] dark:border-[#262626] pb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                Live Schedule Preview
              </h3>
              <p className="text-[11px] text-[#475569] dark:text-[#BDBDBD]">
                Verify calculated times for any State before saving
              </p>
            </div>
            <Calendar className="h-4 w-4 text-[#2563EB] dark:text-[#FFA500] shrink-0" />
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#475569] dark:text-[#BDBDBD]">
              Preview State / City
            </span>
            <select
              value={previewCityId}
              onChange={(e) => setPreviewCityId(e.target.value)}
              className={INPUT_CLS}
            >
              {PRAYER_CITY_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.country})
                </option>
              ))}
            </select>
          </label>

          <div className="rounded-xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#0B0B0B] p-3.5 space-y-1">
            <p className="text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500]">
              {previewHijri}
            </p>
            <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {previewLocation.name} · {previewLocation.country}
            </p>
          </div>

          <div className="space-y-2">
            {previewSchedule.items.map((item) => {
              const labelRow = PRAYER_ROWS.find((r) => r.key === item.key);
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#262626] bg-[#F8FAFC] dark:bg-[#0B0B0B] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {labelRow?.labelEn}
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
      </div>
    </form>
  );
}
