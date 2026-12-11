import { getHijriParts, HIJRI_MONTHS } from './islamicCalendar';
import { supabase } from './supabase';

export interface PrayerLocationPreset {
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  tzOffsetHours: number;
}

export const PRAYER_CITY_PRESETS: PrayerLocationPreset[] = [
  // All 36 Nigerian States + FCT Abuja (alphabetical for effortless lookup, with Zaria included)
  { id: 'abia', name: 'Abia (Umuahia)', country: 'Nigeria', lat: 5.5249, lng: 7.4946, tzOffsetHours: 1 },
  { id: 'abuja', name: 'Abuja (FCT)', country: 'Nigeria', lat: 9.0765, lng: 7.3986, tzOffsetHours: 1 },
  { id: 'adamawa', name: 'Adamawa (Yola)', country: 'Nigeria', lat: 9.2035, lng: 12.4954, tzOffsetHours: 1 },
  { id: 'akwa_ibom', name: 'Akwa Ibom (Uyo)', country: 'Nigeria', lat: 5.0377, lng: 7.9128, tzOffsetHours: 1 },
  { id: 'anambra', name: 'Anambra (Awka)', country: 'Nigeria', lat: 6.2105, lng: 7.0723, tzOffsetHours: 1 },
  { id: 'bauchi', name: 'Bauchi', country: 'Nigeria', lat: 10.3158, lng: 9.8442, tzOffsetHours: 1 },
  { id: 'bayelsa', name: 'Bayelsa (Yenagoa)', country: 'Nigeria', lat: 4.9247, lng: 6.2642, tzOffsetHours: 1 },
  { id: 'benue', name: 'Benue (Makurdi)', country: 'Nigeria', lat: 7.7336, lng: 8.5214, tzOffsetHours: 1 },
  { id: 'maiduguri', name: 'Borno (Maiduguri)', country: 'Nigeria', lat: 11.8311, lng: 13.151, tzOffsetHours: 1 },
  { id: 'cross_river', name: 'Cross River (Calabar)', country: 'Nigeria', lat: 4.9757, lng: 8.3417, tzOffsetHours: 1 },
  { id: 'delta', name: 'Delta (Asaba)', country: 'Nigeria', lat: 6.1982, lng: 6.7319, tzOffsetHours: 1 },
  { id: 'ebonyi', name: 'Ebonyi (Abakaliki)', country: 'Nigeria', lat: 6.3249, lng: 8.1137, tzOffsetHours: 1 },
  { id: 'edo', name: 'Edo (Benin City)', country: 'Nigeria', lat: 6.335, lng: 5.6037, tzOffsetHours: 1 },
  { id: 'ekiti', name: 'Ekiti (Ado-Ekiti)', country: 'Nigeria', lat: 7.6211, lng: 5.2214, tzOffsetHours: 1 },
  { id: 'enugu', name: 'Enugu', country: 'Nigeria', lat: 6.4584, lng: 7.5464, tzOffsetHours: 1 },
  { id: 'gombe', name: 'Gombe', country: 'Nigeria', lat: 10.2897, lng: 11.1673, tzOffsetHours: 1 },
  { id: 'imo', name: 'Imo (Owerri)', country: 'Nigeria', lat: 5.4891, lng: 7.0176, tzOffsetHours: 1 },
  { id: 'jigawa', name: 'Jigawa (Dutse)', country: 'Nigeria', lat: 11.7562, lng: 9.3389, tzOffsetHours: 1 },
  { id: 'kaduna', name: 'Kaduna', country: 'Nigeria', lat: 10.5105, lng: 7.4165, tzOffsetHours: 1 },
  { id: 'kano', name: 'Kano', country: 'Nigeria', lat: 12.0022, lng: 8.592, tzOffsetHours: 1 },
  { id: 'katsina', name: 'Katsina', country: 'Nigeria', lat: 12.9855, lng: 7.6171, tzOffsetHours: 1 },
  { id: 'kebbi', name: 'Kebbi (Birnin Kebbi)', country: 'Nigeria', lat: 12.4539, lng: 4.1975, tzOffsetHours: 1 },
  { id: 'kogi', name: 'Kogi (Lokoja)', country: 'Nigeria', lat: 7.8023, lng: 6.7333, tzOffsetHours: 1 },
  { id: 'ilorin', name: 'Kwara (Ilorin)', country: 'Nigeria', lat: 8.4966, lng: 4.5421, tzOffsetHours: 1 },
  { id: 'lagos', name: 'Lagos', country: 'Nigeria', lat: 6.5244, lng: 3.3792, tzOffsetHours: 1 },
  { id: 'nasarawa', name: 'Nasarawa (Lafia)', country: 'Nigeria', lat: 8.4939, lng: 8.5153, tzOffsetHours: 1 },
  { id: 'niger', name: 'Niger (Minna)', country: 'Nigeria', lat: 9.6152, lng: 6.5478, tzOffsetHours: 1 },
  { id: 'ogun', name: 'Ogun (Abeokuta)', country: 'Nigeria', lat: 7.1475, lng: 3.3619, tzOffsetHours: 1 },
  { id: 'ondo', name: 'Ondo (Akure)', country: 'Nigeria', lat: 7.2571, lng: 5.2058, tzOffsetHours: 1 },
  { id: 'osun', name: 'Osun (Osogbo)', country: 'Nigeria', lat: 7.7827, lng: 4.5418, tzOffsetHours: 1 },
  { id: 'oyo', name: 'Oyo (Ibadan)', country: 'Nigeria', lat: 7.3775, lng: 3.947, tzOffsetHours: 1 },
  { id: 'jos', name: 'Plateau (Jos)', country: 'Nigeria', lat: 9.8965, lng: 8.8583, tzOffsetHours: 1 },
  { id: 'rivers', name: 'Rivers (Port Harcourt)', country: 'Nigeria', lat: 4.8156, lng: 7.0498, tzOffsetHours: 1 },
  { id: 'sokoto', name: 'Sokoto', country: 'Nigeria', lat: 13.0059, lng: 5.2476, tzOffsetHours: 1 },
  { id: 'taraba', name: 'Taraba (Jalingo)', country: 'Nigeria', lat: 8.8937, lng: 11.3596, tzOffsetHours: 1 },
  { id: 'yobe', name: 'Yobe (Damaturu)', country: 'Nigeria', lat: 11.747, lng: 11.9608, tzOffsetHours: 1 },
  { id: 'zamfara', name: 'Zamfara (Gusau)', country: 'Nigeria', lat: 12.1628, lng: 6.6614, tzOffsetHours: 1 },
  { id: 'zaria', name: 'Zaria (Kaduna)', country: 'Nigeria', lat: 11.1113, lng: 7.7227, tzOffsetHours: 1 },

  // Regional & Global Cities
  { id: 'niamey', name: 'Niamey', country: 'Niger', lat: 13.5116, lng: 2.1254, tzOffsetHours: 1 },
  { id: 'makkah', name: 'Makkah', country: 'Saudi Arabia', lat: 21.4225, lng: 39.8262, tzOffsetHours: 3 },
  { id: 'madinah', name: 'Madinah', country: 'Saudi Arabia', lat: 24.4672, lng: 39.6111, tzOffsetHours: 3 },
  { id: 'cairo', name: 'Cairo', country: 'Egypt', lat: 30.0444, lng: 31.2357, tzOffsetHours: 2 },
  { id: 'london', name: 'London', country: 'UK', lat: 51.5074, lng: -0.1278, tzOffsetHours: 0 },
];

export type PrayerNameKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type PrayerCalculationMethod = 'mwl' | 'egyptian' | 'umm_al_qura' | 'karachi' | 'isna';
export type AsrJuristicMethod = 'standard' | 'hanafi';

export interface PrayerTimeSettings {
  method: PrayerCalculationMethod;
  asrJuristic: AsrJuristicMethod;
  adjustments: Record<PrayerNameKey, number>;
  fixedOverrides: Partial<Record<PrayerNameKey, string>>;
  hijriDayOffset: number;
  defaultLocationId: string;
  communityNotice: string;
}

export const PRAYER_CALCULATION_METHODS: {
  id: PrayerCalculationMethod;
  label: string;
  fajrAngle: number;
  ishaAngle: number | null;
  ishaOffsetMinutes?: number;
}[] = [
  { id: 'mwl', label: 'Muslim World League (MWL · 18° / 17°)', fajrAngle: 18, ishaAngle: 17 },
  {
    id: 'egyptian',
    label: 'Egyptian General Authority (19.5° / 17.5°)',
    fajrAngle: 19.5,
    ishaAngle: 17.5,
  },
  {
    id: 'umm_al_qura',
    label: 'Umm al-Qura Makkah (18.5° / +90m)',
    fajrAngle: 18.5,
    ishaAngle: null,
    ishaOffsetMinutes: 90,
  },
  { id: 'karachi', label: 'University of Karachi (18° / 18°)', fajrAngle: 18, ishaAngle: 18 },
  { id: 'isna', label: 'ISNA North America (15° / 15°)', fajrAngle: 15, ishaAngle: 15 },
];

export const DEFAULT_PRAYER_SETTINGS: PrayerTimeSettings = {
  method: 'mwl',
  asrJuristic: 'standard',
  adjustments: {
    fajr: 0,
    sunrise: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
  },
  fixedOverrides: {},
  hijriDayOffset: 0,
  defaultLocationId: 'kano',
  communityNotice: '',
};

export const PRAYER_TIME_SETTINGS_KEY = 'prayer_time_settings';
const PRAYER_SETTINGS_CACHE_KEY = 'ht_prayer_time_settings_v1';
const LOCATION_STORAGE_KEY = 'ht_prayer_location_v1';

export interface PrayerScheduleItem {
  key: PrayerNameKey;
  hoursFloat: number;
  timeStr: string;
  isFixedOverride?: boolean;
}

export interface DailyPrayerSchedule {
  items: PrayerScheduleItem[];
  nextPrayer: PrayerScheduleItem;
  remainingSeconds: number;
  progressPct: number;
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function normalizeFixedTime(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) return undefined;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

function parseTimeStrToHours(timeStr: string): number {
  const [hh, mm] = timeStr.split(':').map(Number);
  return (hh || 0) + (mm || 0) / 60;
}

export function normalizePrayerTimeSettings(raw: unknown): PrayerTimeSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...DEFAULT_PRAYER_SETTINGS,
      adjustments: { ...DEFAULT_PRAYER_SETTINGS.adjustments },
      fixedOverrides: {},
    };
  }
  const obj = raw as Record<string, unknown>;
  const validMethods = new Set<PrayerCalculationMethod>([
    'mwl',
    'egyptian',
    'umm_al_qura',
    'karachi',
    'isna',
  ]);
  const method: PrayerCalculationMethod =
    typeof obj.method === 'string' && validMethods.has(obj.method as PrayerCalculationMethod)
      ? (obj.method as PrayerCalculationMethod)
      : 'mwl';

  const asrJuristic: AsrJuristicMethod = obj.asrJuristic === 'hanafi' ? 'hanafi' : 'standard';

  const rawAdj =
    obj.adjustments && typeof obj.adjustments === 'object'
      ? (obj.adjustments as Record<string, unknown>)
      : {};
  const adjustments: Record<PrayerNameKey, number> = {
    fajr: clampInt(rawAdj.fajr, -60, 60, 0),
    sunrise: clampInt(rawAdj.sunrise, -60, 60, 0),
    dhuhr: clampInt(rawAdj.dhuhr, -60, 60, 0),
    asr: clampInt(rawAdj.asr, -60, 60, 0),
    maghrib: clampInt(rawAdj.maghrib, -60, 60, 0),
    isha: clampInt(rawAdj.isha, -60, 60, 0),
  };

  const rawFixed =
    obj.fixedOverrides && typeof obj.fixedOverrides === 'object'
      ? (obj.fixedOverrides as Record<string, unknown>)
      : {};
  const fixedOverrides: Partial<Record<PrayerNameKey, string>> = {};
  for (const key of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerNameKey[]) {
    const cleanTime = normalizeFixedTime(rawFixed[key]);
    if (cleanTime) fixedOverrides[key] = cleanTime;
  }

  const hijriDayOffset = clampInt(obj.hijriDayOffset, -2, 2, 0);
  const rawDefaultId = typeof obj.defaultLocationId === 'string' ? obj.defaultLocationId : 'kano';
  const defaultLocationId = PRAYER_CITY_PRESETS.some((c) => c.id === rawDefaultId)
    ? rawDefaultId
    : 'kano';
  const communityNotice =
    typeof obj.communityNotice === 'string' ? obj.communityNotice.trim().slice(0, 280) : '';

  return {
    method,
    asrJuristic,
    adjustments,
    fixedOverrides,
    hijriDayOffset,
    defaultLocationId,
    communityNotice,
  };
}

export function readCachedPrayerTimeSettings(): PrayerTimeSettings {
  try {
    const raw = localStorage.getItem(PRAYER_SETTINGS_CACHE_KEY);
    if (raw) {
      return normalizePrayerTimeSettings(JSON.parse(raw));
    }
  } catch {
    // Ignore storage read error
  }
  return normalizePrayerTimeSettings(null);
}

export function writeCachedPrayerTimeSettings(settings: PrayerTimeSettings): void {
  try {
    localStorage.setItem(PRAYER_SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota error
  }
}

export async function loadPrayerTimeSettings(): Promise<PrayerTimeSettings> {
  const cached = readCachedPrayerTimeSettings();
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return cached;
  }
  try {
    const { data, error } = await supabase
      .from('application_settings')
      .select('value')
      .eq('key', PRAYER_TIME_SETTINGS_KEY)
      .maybeSingle();

    if (!error && data?.value) {
      const normalized = normalizePrayerTimeSettings(data.value);
      writeCachedPrayerTimeSettings(normalized);
      window.dispatchEvent(new Event('ht-prayer-settings-updated'));
      return normalized;
    }
  } catch {
    // Fall back gracefully to cached settings
  }
  return cached;
}

export async function savePrayerTimeSettings(
  nextSettings: PrayerTimeSettings,
  actingAdminUserId: string
): Promise<{ error?: string; settings: PrayerTimeSettings }> {
  const normalized = normalizePrayerTimeSettings(nextSettings);
  const { error } = await supabase.from('application_settings').upsert(
    {
      key: PRAYER_TIME_SETTINGS_KEY,
      value: normalized,
      description: 'Global prayer times calculation method, minute offsets, fixed overrides, and Hijri adjustment',
      is_public: true,
      updated_by: actingAdminUserId,
    },
    { onConflict: 'key' }
  );

  if (error) {
    return { error: error.message, settings: normalized };
  }

  writeCachedPrayerTimeSettings(normalized);
  window.dispatchEvent(new Event('ht-prayer-settings-updated'));
  return { settings: normalized };
}

export function getSavedPrayerLocation(): PrayerLocationPreset {
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PrayerLocationPreset>;
      if (
        typeof parsed.lat === 'number' &&
        typeof parsed.lng === 'number' &&
        typeof parsed.name === 'string' &&
        typeof parsed.tzOffsetHours === 'number'
      ) {
        return {
          id: parsed.id || 'custom',
          name: parsed.name,
          country: parsed.country || '',
          lat: parsed.lat,
          lng: parsed.lng,
          tzOffsetHours: parsed.tzOffsetHours,
        };
      }
    }
  } catch {
    // Ignore storage read error
  }
  const settings = readCachedPrayerTimeSettings();
  return (
    PRAYER_CITY_PRESETS.find((c) => c.id === settings.defaultLocationId) ||
    PRAYER_CITY_PRESETS.find((c) => c.id === 'kano') ||
    PRAYER_CITY_PRESETS[0]
  );
}

export function savePrayerLocation(loc: PrayerLocationPreset): void {
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc));
    window.dispatchEvent(new Event('ht-prayer-location-updated'));
  } catch {
    // Ignore storage quota error
  }
}

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

export function findNearestPreset(lat: number, lng: number): {
  preset: PrayerLocationPreset;
  distanceKm: number;
} {
  let best = PRAYER_CITY_PRESETS[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const city of PRAYER_CITY_PRESETS) {
    const dLat = (city.lat - lat) * D2R;
    const dLng = (city.lng - lng) * D2R;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat * D2R) * Math.cos(city.lat * D2R) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const km = 6371 * c;
    if (km < bestDist) {
      bestDist = km;
      best = city;
    }
  }
  return { preset: best, distanceKm: bestDist };
}

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function reverseGeocodePlace(
  lat: number,
  lng: number
): Promise<{ name: string; country: string } | null> {
  const nearest = findNearestPreset(lat, lng);
  const fallback = {
    name: nearest.distanceKm <= 45 ? nearest.preset.name : `Near ${nearest.preset.name}`,
    country: nearest.preset.country,
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return fallback;
  }

  try {
    const res = await fetchWithTimeout(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=en`,
      4000
    );
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
      countryName?: string;
    };
    const cityPart = (data.city || data.locality || '').trim();
    const statePart = (data.principalSubdivision || '').replace(/\s+State$/i, '').trim();
    const countryPart = (data.countryName || nearest.preset.country || '').trim();

    if (cityPart && statePart && cityPart.toLowerCase() !== statePart.toLowerCase()) {
      return { name: `${cityPart}, ${statePart}`, country: countryPart };
    }
    if (cityPart || statePart) {
      return { name: cityPart || statePart, country: countryPart };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function getBrowserCoordinates(
  options: PositionOptions
): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(Object.assign(new Error('Geolocation unsupported'), { code: 0 }));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

async function detectIpFallbackLocation(): Promise<{
  lat: number;
  lng: number;
  name: string;
  country: string;
  tzOffsetHours: number;
} | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const fallbackTz = -new Date().getTimezoneOffset() / 60;

  try {
    const res = await fetchWithTimeout('https://ipwho.is/', 4500);
    if (res.ok) {
      const json = (await res.json()) as {
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        region?: string;
        country?: string;
        timezone?: { offset?: number };
      };
      if (
        json.success !== false &&
        typeof json.latitude === 'number' &&
        typeof json.longitude === 'number'
      ) {
        const tzHours =
          typeof json.timezone?.offset === 'number'
            ? json.timezone.offset / 3600
            : fallbackTz;
        const labelParts = [json.city, json.region].filter(
          (v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx
        );
        return {
          lat: json.latitude,
          lng: json.longitude,
          name: labelParts.join(', ') || findNearestPreset(json.latitude, json.longitude).preset.name,
          country: json.country || 'Nigeria',
          tzOffsetHours: tzHours,
        };
      }
    }
  } catch {
    // Try secondary IP provider
  }

  try {
    const res2 = await fetchWithTimeout('https://ipapi.co/json/', 4500);
    if (res2.ok) {
      const json2 = (await res2.json()) as {
        latitude?: number;
        longitude?: number;
        city?: string;
        region?: string;
        country_name?: string;
        utc_offset?: string;
      };
      if (typeof json2.latitude === 'number' && typeof json2.longitude === 'number') {
        const labelParts = [json2.city, json2.region].filter(
          (v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx
        );
        return {
          lat: json2.latitude,
          lng: json2.longitude,
          name: labelParts.join(', ') || findNearestPreset(json2.latitude, json2.longitude).preset.name,
          country: json2.country_name || 'Nigeria',
          tzOffsetHours: fallbackTz,
        };
      }
    }
  } catch {
    // Ignore secondary failure
  }

  return null;
}

export interface GpsDetectionResult {
  ok: boolean;
  location?: PrayerLocationPreset;
  source?: 'gps' | 'network';
  message?: string;
  error?: string;
}

export async function detectBestUserLocation(
  lang: 'en' | 'ha' | 'ar'
): Promise<GpsDetectionResult> {
  const localTz = -new Date().getTimezoneOffset() / 60;
  let deniedExplicitly = false;

  // Tier 1: High-accuracy GPS (satellites / mobile device sensors)
  try {
    const pos = await getBrowserCoordinates({
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 60000,
    });
    const place = await reverseGeocodePlace(pos.coords.latitude, pos.coords.longitude);
    const custom: PrayerLocationPreset = {
      id: 'gps',
      name: place?.name || (lang === 'ha' ? 'Wurina (GPS)' : lang === 'ar' ? 'موقعي الحالي' : 'My Location'),
      country:
        place?.country ||
        `${pos.coords.latitude.toFixed(2)}°, ${pos.coords.longitude.toFixed(2)}°`,
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      tzOffsetHours: localTz,
    };
    return {
      ok: true,
      location: custom,
      source: 'gps',
      message:
        lang === 'ha'
          ? `An gano wurinku da GPS: ${custom.name}`
          : lang === 'ar'
            ? `تم تحديد موقعك عبر GPS: ${custom.name}`
            : `GPS location locked: ${custom.name}`,
    };
  } catch (err) {
    const code = (err as { code?: number } | null)?.code;
    if (code === 1) deniedExplicitly = true;
  }

  // Tier 2: Cached / Wi-Fi balanced GPS retry when not explicitly denied
  if (!deniedExplicitly) {
    try {
      const pos2 = await getBrowserCoordinates({
        enableHighAccuracy: false,
        timeout: 9000,
        maximumAge: 600000,
      });
      const place = await reverseGeocodePlace(pos2.coords.latitude, pos2.coords.longitude);
      const custom: PrayerLocationPreset = {
        id: 'gps',
        name: place?.name || (lang === 'ha' ? 'Wurina (GPS)' : lang === 'ar' ? 'موقعي الحالي' : 'My Location'),
        country:
          place?.country ||
          `${pos2.coords.latitude.toFixed(2)}°, ${pos2.coords.longitude.toFixed(2)}°`,
        lat: pos2.coords.latitude,
        lng: pos2.coords.longitude,
        tzOffsetHours: localTz,
      };
      return {
        ok: true,
        location: custom,
        source: 'gps',
        message:
          lang === 'ha'
            ? `An gano wurinku: ${custom.name}`
            : lang === 'ar'
              ? `تم تحديد موقعك: ${custom.name}`
              : `Location detected: ${custom.name}`,
      };
    } catch (err) {
      const code = (err as { code?: number } | null)?.code;
      if (code === 1) deniedExplicitly = true;
    }
  }

  // Tier 3: Network IP Geolocation fallback (works even inside iframes or desktops without GPS hardware)
  const ipLoc = await detectIpFallbackLocation();
  if (ipLoc) {
    const custom: PrayerLocationPreset = {
      id: 'gps',
      name: ipLoc.name,
      country: ipLoc.country,
      lat: ipLoc.lat,
      lng: ipLoc.lng,
      tzOffsetHours: ipLoc.tzOffsetHours,
    };
    return {
      ok: true,
      location: custom,
      source: 'network',
      message: deniedExplicitly
        ? lang === 'ha'
          ? `An kiyasta garinku ta hanyar yanar gizo (${custom.name}). Kuna iya zaɓar jiha ko kunna izinin GPS a wayarku.`
          : lang === 'ar'
            ? `تم التقدير عبر الشبكة (${custom.name}). يمكنك اختيار ولايتك يدوياً أو تفعيل إذن الموقع.`
            : `Estimated via network (${custom.name}). Enable GPS permission or pick your State for exact accuracy.`
        : lang === 'ha'
          ? `An gano garinku ta yanar gizo: ${custom.name}`
          : lang === 'ar'
            ? `تم تحديد موقعك عبر الشبكة: ${custom.name}`
            : `Detected via network: ${custom.name}`,
    };
  }

  return {
    ok: false,
    error: deniedExplicitly
      ? lang === 'ha'
        ? 'An hana izinin GPS. Kunna Location a setting din wayarka ko zaɓi jiharka (misali Zamfara, Kano, Sokoto) daga jeri.'
        : lang === 'ar'
          ? 'تم رفض إذن الموقع. فعّل GPS من الإعدادات أو اختر ولايتك من القائمة.'
          : 'Location permission was blocked. Enable Location in browser/device settings or pick your State from the list.'
      : lang === 'ha'
        ? 'Ba a iya samun GPS ba yanzu. Zaɓi jiharka kai tsaye daga jerin jihohi.'
        : lang === 'ar'
          ? 'تعذر تحديد الموقع حالياً. يمكنك اختيار مدينتك من القائمة.'
          : 'Could not determine GPS position right now. Select your State directly from the list.',
  };
}

function fixAngle(deg: number): number {
  let a = deg - 360 * Math.floor(deg / 360);
  if (a < 0) a += 360;
  return a;
}

function fixHour(hr: number): number {
  let h = hr - 24 * Math.floor(hr / 24);
  if (h < 0) h += 24;
  return h;
}

function julianDay(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { decl: number; eqTime: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(g * D2R) + 0.02 * Math.sin(2 * g * D2R));
  const e = 23.439 - 0.00000036 * D;

  const raRad = Math.atan2(Math.cos(e * D2R) * Math.sin(L * D2R), Math.cos(L * D2R));
  const raHours = fixHour((raRad * R2D) / 15);
  const decl = Math.asin(Math.sin(e * D2R) * Math.sin(L * D2R)) * R2D;
  const eqTime = q / 15 - raHours;
  return { decl, eqTime };
}

function midDay(jd: number): number {
  const { eqTime } = sunPosition(jd);
  return fixHour(12 - eqTime);
}

function sunAngleTime(jd: number, lat: number, angleDeg: number, isMorning: boolean): number {
  const { decl } = sunPosition(jd);
  const noon = midDay(jd);
  const num = -Math.sin(angleDeg * D2R) - Math.sin(lat * D2R) * Math.sin(decl * D2R);
  const den = Math.cos(lat * D2R) * Math.cos(decl * D2R);
  const ratio = Math.max(-1, Math.min(1, num / den));
  const t = (Math.acos(ratio) * R2D) / 15;
  return noon + (isMorning ? -t : t);
}

function asrTime(jd: number, lat: number, factor = 1): number {
  const { decl } = sunPosition(jd);
  const noon = midDay(jd);
  const angleRad = -Math.atan(1 / (factor + Math.tan(Math.abs(lat - decl) * D2R)));
  const num = Math.sin(angleRad) - Math.sin(lat * D2R) * Math.sin(decl * D2R);
  const den = Math.cos(lat * D2R) * Math.cos(decl * D2R);
  const ratio = Math.max(-1, Math.min(1, num / den));
  const t = (Math.acos(ratio) * R2D) / 15;
  return noon + t;
}

export function formatPrayerHours(hoursFloat: number): string {
  const hNorm = fixHour(hoursFloat);
  const totalMinutes = Math.round(hNorm * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function calculatePrayerSchedule(
  loc: PrayerLocationPreset,
  now = new Date(),
  settings?: PrayerTimeSettings
): DailyPrayerSchedule {
  const cfg = settings || readCachedPrayerTimeSettings();
  const methodSpec =
    PRAYER_CALCULATION_METHODS.find((m) => m.id === cfg.method) || PRAYER_CALCULATION_METHODS[0];
  const asrFactor = cfg.asrJuristic === 'hanafi' ? 2 : 1;

  const jdBase =
    julianDay(now.getFullYear(), now.getMonth() + 1, now.getDate()) - loc.lng / (15 * 24);
  const offset = loc.tzOffsetHours - loc.lng / 15;

  const rawFajr = sunAngleTime(jdBase + 5 / 24, loc.lat, methodSpec.fajrAngle, true) + offset;
  const rawSunrise = sunAngleTime(jdBase + 6 / 24, loc.lat, 0.833, true) + offset;
  const rawDhuhr = midDay(jdBase + 12 / 24) + offset + 1 / 60;
  const rawAsr = asrTime(jdBase + 15 / 24, loc.lat, asrFactor) + offset;
  const rawMaghrib = sunAngleTime(jdBase + 18 / 24, loc.lat, 0.833, false) + offset;
  const rawIsha =
    methodSpec.ishaAngle !== null
      ? sunAngleTime(jdBase + 19 / 24, loc.lat, methodSpec.ishaAngle, false) + offset
      : rawMaghrib + (methodSpec.ishaOffsetMinutes || 90) / 60;

  const buildItem = (key: PrayerNameKey, computedFloat: number): PrayerScheduleItem => {
    const fixed = cfg.fixedOverrides[key];
    if (fixed) {
      return {
        key,
        hoursFloat: parseTimeStrToHours(fixed),
        timeStr: fixed,
        isFixedOverride: true,
      };
    }
    const adjHours = computedFloat + (cfg.adjustments[key] || 0) / 60;
    return {
      key,
      hoursFloat: adjHours,
      timeStr: formatPrayerHours(adjHours),
    };
  };

  const items: PrayerScheduleItem[] = [
    buildItem('fajr', rawFajr),
    buildItem('sunrise', rawSunrise),
    buildItem('dhuhr', rawDhuhr),
    buildItem('asr', rawAsr),
    buildItem('maghrib', rawMaghrib),
    buildItem('isha', rawIsha),
  ];

  // Current time in target location's timezone
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const cityNow = new Date(utcMs + loc.tzOffsetHours * 3600000);
  const nowHours =
    cityNow.getHours() + cityNow.getMinutes() / 60 + cityNow.getSeconds() / 3600;

  let nextIdx = items.findIndex((p) => p.hoursFloat > nowHours);
  let remainingHours: number;
  let prevHours: number;
  let targetHours: number;

  if (nextIdx === -1) {
    nextIdx = 0;
    targetHours = items[0].hoursFloat + 24;
    prevHours = items[items.length - 1].hoursFloat;
    remainingHours = targetHours - nowHours;
  } else {
    targetHours = items[nextIdx].hoursFloat;
    prevHours = nextIdx === 0 ? items[items.length - 1].hoursFloat - 24 : items[nextIdx - 1].hoursFloat;
    remainingHours = targetHours - nowHours;
  }

  const remainingSeconds = Math.max(0, Math.floor(remainingHours * 3600));
  const windowTotal = Math.max(0.1, targetHours - prevHours);
  const elapsed = Math.max(0, nowHours - prevHours);
  const progressPct = Math.min(100, Math.max(0, Math.round((elapsed / windowTotal) * 100)));

  return {
    items,
    nextPrayer: items[nextIdx],
    remainingSeconds,
    progressPct,
  };
}

export function calculateQiblaBearing(lat: number, lng: number): number {
  const kabahLat = 21.4225 * D2R;
  const kabahLng = 39.8262 * D2R;
  const userLat = lat * D2R;
  const userLng = lng * D2R;
  const dLng = kabahLng - userLng;

  const y = Math.sin(dLng);
  const x = Math.cos(userLat) * Math.tan(kabahLat) - Math.sin(userLat) * Math.cos(dLng);
  return Math.round(fixAngle(Math.atan2(y, x) * R2D));
}

export function getCardinalDirection(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export function getHijriDateFormatted(
  lang: 'en' | 'ha' | 'ar',
  date = new Date(),
  dayOffset?: number
): string {
  const offset =
    typeof dayOffset === 'number' ? dayOffset : readCachedPrayerTimeSettings().hijriDayOffset;
  const parts = getHijriParts(date, offset);
  const monthMeta = HIJRI_MONTHS[parts.hMonth - 1] || HIJRI_MONTHS[0];
  if (lang === 'ar') {
    return `${parts.hDay} ${monthMeta.ar} ${parts.hYear} هـ`;
  }
  if (lang === 'ha') {
    return `${monthMeta.ha} ${parts.hDay}, ${parts.hYear} AH`;
  }
  return `${monthMeta.en} ${parts.hDay}, ${parts.hYear} AH`;
}

export function formatCountdownHMS(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
