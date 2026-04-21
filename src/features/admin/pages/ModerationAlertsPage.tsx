import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Flag, TrendingUp, Check, X } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService } from "@/services/memberships";
import { wasalsService } from "@/services/wasals";
import {
  moderationService,
  type ModerationAlert,
  type ModerationAlertStatus,
} from "@/services/moderation";
import { supabase } from "@/lib/supabase";
import { toGroupChatThread } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";
import type { Wasal } from "@/shared/types/database";

type Tab = ModerationAlertStatus | "all";

const ModerationAlertsPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal: activeWasal, setActive } = useActiveWasal();
  const [adminWasal, setAdminWasal] = useState<Wasal | null>(null);
  const [resolving, setResolving] = useState(true);
  const [tab, setTab] = useState<Tab>("open");
  const [alerts, setAlerts] = useState<ModerationAlert[]>([]);
  const [loading, setLoading] = useState(true);

  // Resolve admin wasal (same pattern as AdminPage)
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!user) return;
      setResolving(true);
      try {
        const adminMemberships = await membershipsService.listMyAdminWasals(user.id);
        const adminIds = new Set(adminMemberships.map((m) => m.wasal_id));
        if (activeWasal && adminIds.has(activeWasal.id)) {
          if (!cancelled) setAdminWasal(activeWasal);
        } else if (adminMemberships.length > 0) {
          const first = await wasalsService.getById(adminMemberships[0].wasal_id);
          if (!cancelled) {
            setAdminWasal(first);
            if (first) setActive(first);
          }
        } else if (!cancelled) {
          setAdminWasal(null);
        }
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, activeWasal?.id]);

  // Load alerts + realtime
  useEffect(() => {
    if (!adminWasal) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const rows = await moderationService.listAlerts(adminWasal.id, tab);
        if (!cancelled) setAlerts(rows);
      } catch (e) {
        toast({ title: "Couldn't load alerts", description: (e as Error).message, variant: "destructive" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();

    const channel = supabase
      .channel(`alerts:${adminWasal.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "moderation_alerts", filter: `wasal_id=eq.${adminWasal.id}` },
        () => void load(),
      )
      .subscribe();
    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [adminWasal, tab]);

  const update = async (id: string, status: ModerationAlertStatus) => {
    try {
      await moderationService.setAlertStatus(id, status);
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  if (resolving) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Moderation Alerts" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }
  if (!adminWasal) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Moderation Alerts" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground px-6 text-center">
          You are not an admin of any community.
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Moderation Alerts" showBack />
      <div className="px-4 pt-3 flex gap-2">
        {(["open", "acknowledged", "all"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2 rounded-full text-xs font-medium capitalize ${
              tab === t ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        {loading && <p className="text-xs text-muted-foreground py-8 text-center">Loading…</p>}
        {!loading && alerts.length === 0 && (
          <div className="flex flex-col items-center pt-12 text-center">
            <AlertTriangle size={32} className="text-muted-foreground mb-2" />
            <p className="text-sm font-medium">No {tab === "all" ? "" : tab} alerts</p>
            <p className="text-xs text-muted-foreground mt-1">All quiet for now.</p>
          </div>
        )}
        {alerts.map((a) => {
          const Icon = a.alert_type === "volume_spike" ? TrendingUp : Flag;
          const label = a.alert_type === "volume_spike" ? "Message volume spike" : "Message reported";
          const reason = (a.details as { reason?: string; messages_5m?: number } | null) ?? null;
          return (
            <div key={a.id} className="bg-card border border-border rounded-xl p-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-accent/15 text-accent flex items-center justify-center flex-shrink-0">
                  <Icon size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{label}</p>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full ${
                        a.status === "open"
                          ? "bg-destructive/15 text-destructive"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {a.status}
                    </span>
                  </div>
                  {reason?.reason && (
                    <p className="text-xs text-muted-foreground mt-1">"{reason.reason}"</p>
                  )}
                  {reason?.messages_5m && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {reason.messages_5m} messages in the last 5 minutes
                    </p>
                  )}
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {new Date(a.created_at).toLocaleString()}
                  </p>

                  <div className="flex gap-2 mt-2">
                    {a.conversation_id && (
                      <button
                        onClick={() => navigate(toGroupChatThread(a.conversation_id!))}
                        className="text-xs px-3 py-1.5 rounded-lg bg-secondary text-secondary-foreground"
                      >
                        Open chat
                      </button>
                    )}
                    {a.status === "open" && (
                      <>
                        <button
                          onClick={() => update(a.id, "acknowledged")}
                          className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary flex items-center gap-1"
                        >
                          <Check size={12} /> Acknowledge
                        </button>
                        <button
                          onClick={() => update(a.id, "dismissed")}
                          className="text-xs px-3 py-1.5 rounded-lg bg-muted text-muted-foreground flex items-center gap-1"
                        >
                          <X size={12} /> Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ModerationAlertsPage;
