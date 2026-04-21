import { useEffect, useMemo, useState } from "react";
import {
  computePrayerTimes,
  nextPrayer,
  type NextPrayer,
  type PrayerTimesToday,
  FALLBACK_LOCATION,
} from "../utils/prayerTimes";
import type { MosqueSettings } from "@/shared/types/database";

interface UsePrayerTimesArgs {
  /** Mosque coordinates, preferred. */
  mosqueLat: number | null;
  mosqueLng: number | null;
  settings: MosqueSettings | null;
}

/**
 * Returns today's prayer times + the upcoming prayer, ticking every 30s
 * so the countdown stays fresh. Uses mosque coords when available, falls
 * back to device geolocation, then to FALLBACK_LOCATION (Makkah).
 */
export const usePrayerTimes = ({ mosqueLat, mosqueLng, settings }: UsePrayerTimesArgs) => {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    mosqueLat != null && mosqueLng != null ? { lat: mosqueLat, lng: mosqueLng } : null,
  );
  const [now, setNow] = useState<Date>(() => new Date());

  // Acquire device coords if mosque has none.
  useEffect(() => {
    if (mosqueLat != null && mosqueLng != null) {
      setCoords({ lat: mosqueLat, lng: mosqueLng });
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setCoords(FALLBACK_LOCATION);
      return;
    }
    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        if (!cancelled) setCoords(FALLBACK_LOCATION);
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 60_000 },
    );
    return () => { cancelled = true; };
  }, [mosqueLat, mosqueLng]);

  // Tick every 30s for the countdown.
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const times: PrayerTimesToday | null = useMemo(() => {
    if (!coords) return null;
    return computePrayerTimes({
      lat: coords.lat,
      lng: coords.lng,
      date: new Date(),
      method: settings?.calc_method,
      asrMethod: settings?.asr_method === "Hanafi" ? "Hanafi" : "Standard",
    });
  }, [coords, settings?.calc_method, settings?.asr_method]);

  const upcoming: NextPrayer | null = useMemo(
    () => (times ? nextPrayer(times, now) : null),
    [times, now],
  );

  return { times, upcoming, coords, source: mosqueLat != null && mosqueLng != null ? "mosque" : coords === FALLBACK_LOCATION ? "fallback" : "device" } as const;
};
