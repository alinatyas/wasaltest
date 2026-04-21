import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, BookOpen, Moon, UtensilsCrossed, Sparkles, Plus, Trash2 } from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService } from "@/services/memberships";
import { mosqueService } from "@/services/mosque";
import { toast } from "@/hooks/use-toast";
import type { MosqueScheduleCategory, MosqueScheduleEntry, WasalMembership } from "@/shared/types/database";

const CATEGORY_META: Record<MosqueScheduleCategory, {
  label: string;
  icon: typeof Calendar;
  classes: string;
}> = {
  daily_prayer:    { label: "Daily Prayer",   icon: Moon,             classes: "bg-primary/10 text-primary" },
  ramadan_special: { label: "Ramadan",        icon: Sparkles,         classes: "bg-accent/15 text-accent" },
  class:           { label: "Class / Lesson", icon: BookOpen,         classes: "bg-primary/10 text-primary" },
  event:           { label: "Event",          icon: Calendar,         classes: "bg-secondary text-secondary-foreground" },
  iftar:           { label: "Iftar",          icon: UtensilsCrossed,  classes: "bg-accent/15 text-accent" },
};

const TABS: Array<{ key: "all" | MosqueScheduleCategory; label: string }> = [
  { key: "all",             label: "All" },
  { key: "class",           label: "Classes" },
  { key: "event",           label: "Events" },
  { key: "ramadan_special", label: "Ramadan" },
  { key: "iftar",           label: "Iftar" },
];

const MosqueSchedule = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal, loading: wasalLoading } = useActiveWasal();
  const [entries, setEntries] = useState<MosqueScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"all" | MosqueScheduleCategory>("all");
  const [membership, setMembership] = useState<WasalMembership | null>(null);

  // Mosque-only gate: redirect away if active wasal is not a mosque.
  useEffect(() => {
    if (wasalLoading) return;
    if (!wasal) { navigate(ROUTES.findWasal, { replace: true }); return; }
    if (wasal.gathering_point_type !== "mosque") {
      toast({ title: "Not available", description: "Mosque services are only available for mosque communities." });
      navigate(ROUTES.home, { replace: true });
    }
  }, [wasal, wasalLoading, navigate]);

  useEffect(() => {
    if (!wasal || !user) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      mosqueService.listSchedules(wasal.id),
      membershipsService.getMyMembership(wasal.id, user.id),
    ])
      .then(([rows, m]) => {
        if (cancelled) return;
        setEntries(rows);
        setMembership(m);
      })
      .catch((e) => toast({ title: "Couldn't load schedule", description: (e as Error).message, variant: "destructive" }))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [wasal, user]);

  const filtered = useMemo(
    () => (tab === "all" ? entries : entries.filter((e) => e.category === tab)),
    [tab, entries],
  );

  const isAdmin = membership?.role === "main_admin" || membership?.role === "deputy_admin";

  const handleDelete = async (id: string) => {
    try {
      await mosqueService.deleteSchedule(id);
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch (e) {
      toast({ title: "Delete failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader
        title="Mosque Schedule"
        showBack
        rightAction={isAdmin ? (
          <button onClick={() => navigate("/mosque/schedule/new")} className="p-1" aria-label="Add entry">
            <Plus size={20} />
          </button>
        ) : undefined}
      />
      <div className="px-4 pt-3 flex gap-2 overflow-x-auto scrollbar-hide">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
              tab === t.key ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-4 space-y-2 scrollbar-hide">
        {loading && <p className="text-xs text-muted-foreground py-6 text-center">Loading…</p>}
        {!loading && filtered.length === 0 && (
          <p className="text-xs text-muted-foreground py-10 text-center">No entries yet.</p>
        )}
        {filtered.map((e) => {
          const meta = CATEGORY_META[e.category];
          const Icon = meta.icon;
          const when = e.start_at
            ? new Date(e.start_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
            : e.day_time
              ? `Daily · ${e.day_time.slice(0, 5)}`
              : "Time TBA";
          return (
            <article key={e.id} className="bg-card rounded-xl p-3 border border-border">
              <div className="flex items-start justify-between gap-2">
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium flex items-center gap-1 ${meta.classes}`}>
                  <Icon size={10} /> {meta.label}
                </span>
                {isAdmin && (
                  <button onClick={() => handleDelete(e.id)} className="text-muted-foreground" aria-label="Delete">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              <h3 className="text-sm font-semibold text-foreground mt-1">{e.title}</h3>
              {e.description && (
                <p className="text-xs text-muted-foreground mt-1 whitespace-pre-line">{e.description}</p>
              )}
              <p className="text-[11px] text-muted-foreground mt-1.5">
                {when}{e.location ? ` · ${e.location}` : ""}
              </p>
            </article>
          );
        })}
      </div>
      <BottomNav />
    </div>
  );
};

export default MosqueSchedule;
