/**
 * Prayer-time computation using the `adhan` library.
 *
 * Source of truth precedence:
 *   1. mosque location (wasal.center_lat/lng) — preferred, consistent
 *      across all members of a given mosque
 *   2. user's device geolocation — fallback if the mosque has no
 *      coordinates set yet
 *   3. an opinionated default (Makkah) — last-resort so the UI never
 *      breaks
 *
 * Calculation method comes from mosque_settings.calc_method (admins can
 * change it from the mosque admin panel later).
 */
import {
  CalculationMethod,
  Coordinates,
  PrayerTimes as AdhanPrayerTimes,
  Madhab,
} from "adhan";

export type PrayerName = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

export const PRAYER_ORDER: PrayerName[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

export const PRAYER_LABELS: Record<PrayerName, string> = {
  fajr: "Fajr",
  dhuhr: "Dhuhr",
  asr: "Asr",
  maghrib: "Maghrib",
  isha: "Isha",
};

export interface PrayerTimesToday {
  date: Date;
  fajr: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
}

const methodFor = (key?: string) => {
  switch ((key ?? "MWL").toUpperCase()) {
    case "ISNA": return CalculationMethod.NorthAmerica();
    case "EGYPT": return CalculationMethod.Egyptian();
    case "MAKKAH": return CalculationMethod.UmmAlQura();
    case "KARACHI": return CalculationMethod.Karachi();
    case "TEHRAN": return CalculationMethod.Tehran();
    case "DUBAI": return CalculationMethod.Dubai();
    case "KUWAIT": return CalculationMethod.Kuwait();
    case "QATAR": return CalculationMethod.Qatar();
    case "SINGAPORE": return CalculationMethod.Singapore();
    case "TURKEY": return CalculationMethod.Turkey();
    case "MWL":
    default:
      return CalculationMethod.MuslimWorldLeague();
  }
};

export interface PrayerCalcInput {
  lat: number;
  lng: number;
  date?: Date;
  method?: string;
  asrMethod?: "Standard" | "Hanafi";
}

export const computePrayerTimes = (input: PrayerCalcInput): PrayerTimesToday => {
  const date = input.date ?? new Date();
  const params = methodFor(input.method);
  params.madhab = input.asrMethod === "Hanafi" ? Madhab.Hanafi : Madhab.Shafi;
  const coords = new Coordinates(input.lat, input.lng);
  const t = new AdhanPrayerTimes(coords, date, params);
  return {
    date,
    fajr: t.fajr,
    dhuhr: t.dhuhr,
    asr: t.asr,
    maghrib: t.maghrib,
    isha: t.isha,
  };
};

export interface NextPrayer {
  name: PrayerName;
  at: Date;
  msUntil: number;
}

export const nextPrayer = (
  times: PrayerTimesToday,
  now: Date = new Date(),
): NextPrayer => {
  for (const name of PRAYER_ORDER) {
    const at = times[name];
    if (at.getTime() > now.getTime()) {
      return { name, at, msUntil: at.getTime() - now.getTime() };
    }
  }
  // Past Isha — next prayer is tomorrow's Fajr.
  const tomorrow = new Date(times.date);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return { name: "fajr", at: tomorrow, msUntil: tomorrow.getTime() - now.getTime() };
};

export const formatTime = (d: Date): string =>
  d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export const formatDuration = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
};

/**
 * Default fallback location — Makkah. Used only when the mosque has no
 * coordinates AND the user hasn't granted geolocation permission.
 */
export const FALLBACK_LOCATION = { lat: 21.3891, lng: 39.8579 };
