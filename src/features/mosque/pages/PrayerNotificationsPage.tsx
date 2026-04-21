import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { mosqueService } from "@/services/mosque";
import { toast } from "@/hooks/use-toast";
import { PRAYER_LABELS, PRAYER_ORDER, type PrayerName } from "@/features/mosque/utils/prayerTimes";
import type { PrayerNotificationPrefs } from "@/shared/types/database";

const DEFAULTS: Omit<PrayerNotificationPrefs, "user_id" | "wasal_id" | "updated_at"> = {
  prayer_reminders_enabled: true,
  fajr_enabled: true,
  dhuhr_enabled: true,
  asr_enabled: true,
  maghrib_enabled: true,
  isha_enabled: true,
};

const FIELD_BY_PRAYER: Record<PrayerName, keyof typeof DEFAULTS> = {
  fajr: "fajr_enabled",
  dhuhr: "dhuhr_enabled",
  asr: "asr_enabled",
  maghrib: "maghrib_enabled",
  isha: "isha_enabled",
};

const Toggle = ({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) => (
  <label className="flex items-center justify-between py-3 border-b border-border last:border-b-0">
    <span className="text-sm font-medium text-foreground">{label}</span>
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`w-10 h-6 rounded-full relative transition-colors ${on ? "bg-primary" : "bg-border"}`}
    >
      <div className={`absolute top-0.5 w-5 h-5 bg-card rounded-full shadow transition-transform ${on ? "left-[18px]" : "left-0.5"}`} />
    </button>
  </label>
);

const PrayerNotificationsPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal, loading: wasalLoading } = useActiveWasal();
  const [prefs, setPrefs] = useState<typeof DEFAULTS>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Mosque-only gate.
  useEffect(() => {
    if (wasalLoading) return;
    if (!wasal) { navigate(ROUTES.findWasal, { replace: true }); return; }
    if (wasal.gathering_point_type !== "mosque") {
      navigate(ROUTES.home, { replace: true });
    }
  }, [wasal, wasalLoading, navigate]);

  useEffect(() => {
    if (!wasal || !user) return;
    let cancelled = false;
    mosqueService.getPrefs(user.id, wasal.id).then((p) => {
      if (cancelled) return;
      if (p) {
        setPrefs({
          prayer_reminders_enabled: p.prayer_reminders_enabled,
          fajr_enabled: p.fajr_enabled,
          dhuhr_enabled: p.dhuhr_enabled,
          asr_enabled: p.asr_enabled,
          maghrib_enabled: p.maghrib_enabled,
          isha_enabled: p.isha_enabled,
        });
      }
      setLoading(false);
    }).catch(() => setLoading(false));
    return () => { cancelled = true; };
  }, [wasal, user]);

  const save = async (next: typeof DEFAULTS) => {
    if (!wasal || !user) return;
    setPrefs(next);
    setSaving(true);
    try {
      await mosqueService.upsertPrefs({ user_id: user.id, wasal_id: wasal.id, ...next });
    } catch (e) {
      toast({ title: "Save failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Prayer Reminders" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Prayer Reminders" showBack />
      <div className="flex-1 px-5 pt-5 space-y-4 overflow-y-auto pb-6">
        <p className="text-xs text-muted-foreground">
          Get a reminder 10 minutes before each prayer at this mosque.
          {saving && <span className="ml-1">Saving…</span>}
        </p>

        <div className="bg-card rounded-xl px-4 border border-border">
          <Toggle
            label="All prayer reminders"
            on={prefs.prayer_reminders_enabled}
            onChange={(v) => save({ ...prefs, prayer_reminders_enabled: v })}
          />
        </div>

        <div className={`bg-card rounded-xl px-4 border border-border ${!prefs.prayer_reminders_enabled ? "opacity-50 pointer-events-none" : ""}`}>
          {PRAYER_ORDER.map((p) => {
            const field = FIELD_BY_PRAYER[p];
            return (
              <Toggle
                key={p}
                label={PRAYER_LABELS[p]}
                on={prefs[field]}
                onChange={(v) => save({ ...prefs, [field]: v })}
              />
            );
          })}
        </div>

        <p className="text-[11px] text-muted-foreground italic">
          Note: push delivery requires the mobile app build. Settings are saved
          per mosque and will activate as soon as push notifications are wired.
        </p>
      </div>
    </div>
  );
};

export default PrayerNotificationsPage;
