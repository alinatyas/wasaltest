import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Moon, Bell, ChevronRight } from "lucide-react";
import { ROUTES } from "@/shared/constants/routes";
import { mosqueService } from "@/services/mosque";
import { usePrayerTimes } from "../hooks/usePrayerTimes";
import {
  PRAYER_LABELS,
  PRAYER_ORDER,
  formatTime,
  formatDuration,
  type PrayerName,
} from "../utils/prayerTimes";
import type { MosqueSettings, Wasal } from "@/shared/types/database";

interface PrayerCardProps {
  wasal: Wasal;
}

/**
 * Mosque-only home widget. Shows today's 5 prayers, highlights the next
 * one with a live countdown, and routes to the mosque schedule + Ask the
 * Imam screens.
 */
export const PrayerCard = ({ wasal }: PrayerCardProps) => {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<MosqueSettings | null>(null);

  useEffect(() => {
    let cancelled = false;
    mosqueService
      .getSettings(wasal.id)
      .then((s) => { if (!cancelled) setSettings(s); })
      .catch(() => { /* settings are optional; fall back to defaults */ });
    return () => { cancelled = true; };
  }, [wasal.id]);

  const { times, upcoming, source } = usePrayerTimes({
    mosqueLat: wasal.center_lat,
    mosqueLng: wasal.center_lng,
    settings,
  });

  return (
    <div className="mx-4 mt-4 rounded-2xl bg-gradient-to-br from-primary to-primary/90 text-primary-foreground p-4 shadow-md">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <Moon size={16} className="text-primary-foreground/80" />
          <p className="text-xs uppercase tracking-wide text-primary-foreground/70 font-medium">
            Prayer Times · Today
          </p>
        </div>
        <button
          onClick={() => navigate(ROUTES.mosqueNotifications)}
          className="w-8 h-8 rounded-full bg-primary-foreground/10 flex items-center justify-center"
          aria-label="Prayer notification settings"
        >
          <Bell size={14} className="text-primary-foreground" />
        </button>
      </div>

      {!times && (
        <p className="text-xs text-primary-foreground/80 py-3">Loading prayer times…</p>
      )}

      {times && upcoming && (
        <div className="mb-3">
          <p className="text-[11px] text-primary-foreground/70">Next prayer</p>
          <div className="flex items-baseline justify-between mt-0.5">
            <h3 className="text-2xl font-bold">{PRAYER_LABELS[upcoming.name]}</h3>
            <p className="text-sm text-primary-foreground/90 font-medium">
              {formatTime(upcoming.at)}
            </p>
          </div>
          <p className="text-[11px] text-primary-foreground/70 mt-0.5">
            in {formatDuration(upcoming.msUntil)}
          </p>
        </div>
      )}

      {times && (
        <div className="grid grid-cols-5 gap-1 bg-primary-foreground/10 rounded-xl p-2">
          {PRAYER_ORDER.map((name: PrayerName) => {
            const isNext = upcoming?.name === name;
            return (
              <div
                key={name}
                className={`flex flex-col items-center rounded-lg py-1.5 ${
                  isNext ? "bg-primary-foreground text-primary" : "text-primary-foreground"
                }`}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wide">
                  {PRAYER_LABELS[name].slice(0, 3)}
                </span>
                <span className="text-[11px] font-medium">{formatTime(times[name])}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between mt-3 text-[10px] text-primary-foreground/70">
        <span>
          Source: {source === "mosque" ? "mosque location" : source === "device" ? "your location" : "default (Makkah)"}
        </span>
        <button
          onClick={() => navigate(ROUTES.mosqueSchedule)}
          className="flex items-center gap-0.5 font-medium text-primary-foreground/90"
        >
          Schedule <ChevronRight size={12} />
        </button>
      </div>
    </div>
  );
};

export default PrayerCard;
