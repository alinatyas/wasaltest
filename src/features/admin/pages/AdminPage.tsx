import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Megaphone, Users, UserPlus, Check, X, Calendar, Moon, Image, AlertTriangle, BarChart3, History, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { wasalsService } from "@/services/wasals";
import { membershipsService, type JoinRequestWithProfile } from "@/services/memberships";
import { moderationService } from "@/services/moderation";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";
import type { Wasal } from "@/shared/types/database";

const AdminPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal: activeWasal, setActive } = useActiveWasal();

  // The wasal the admin panel actually operates on. We pick the active wasal
  // ONLY if the user is an admin there; otherwise we fall back to the first
  // wasal where the user is admin. Prevents the panel from silently showing
  // an empty list because localStorage points at a community the viewer is
  // only a member of (or not a member of at all).
  const [adminWasal, setAdminWasal] = useState<Wasal | null>(null);
  const [resolving, setResolving] = useState(true);

  const [requests, setRequests] = useState<JoinRequestWithProfile[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [openAlerts, setOpenAlerts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Resolve which wasal this admin panel manages.
  useEffect(() => {
    let cancelled = false;
    const resolve = async () => {
      if (!user) return;
      setResolving(true);
      try {
        const adminMemberships = await membershipsService.listMyAdminWasals(user.id);
        const adminIds = new Set(adminMemberships.map((m) => m.wasal_id));

        // Prefer the active wasal if the user is an admin there.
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
    };
    void resolve();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, activeWasal?.id]);

  const refresh = useMemo(
    () => async () => {
      if (!adminWasal || !user) return;
      setLoading(true);
      setError(null);
      try {
        const [reqs, count, alertCount] = await Promise.all([
          membershipsService.listPendingRequests(adminWasal.id),
          membershipsService.getApprovedMemberCount(adminWasal.id),
          moderationService.openAlertCount(adminWasal.id).catch(() => 0),
        ]);
        setRequests(reqs);
        setMemberCount(count);
        setOpenAlerts(alertCount);
      } catch (e) {
        const msg = (e as Error).message;
        setError(msg);
        // Surface real errors so they don't hide behind an empty state.
        toast({ title: "Couldn't load join requests", description: msg, variant: "destructive" });
      } finally {
        setLoading(false);
      }
    },
    [adminWasal, user],
  );

  useEffect(() => { void refresh(); }, [refresh]);

  // Realtime: refresh requests as members submit / get reviewed.
  useEffect(() => {
    if (!adminWasal) return;
    const channel = supabase
      .channel(`admin-reqs:${adminWasal.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wasal_join_requests", filter: `wasal_id=eq.${adminWasal.id}` },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wasal_memberships", filter: `wasal_id=eq.${adminWasal.id}` },
        () => void refresh(),
      )
      .subscribe();

    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    // Polling safety net (8s) — guarantees admin sees new requests even if
    // Realtime publication isn't configured for these tables.
    const interval = window.setInterval(() => void refresh(), 8000);

    return () => {
      void supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, [adminWasal, refresh]);

  const decide = async (id: string, decision: "approved" | "declined") => {
    if (!user) return;
    try {
      await membershipsService.decideRequest(id, decision, user.id);
      toast({ title: decision === "approved" ? "Member approved" : "Request declined" });
      await refresh();
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  if (resolving) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Admin Panel" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  if (!adminWasal) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Admin Panel" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground px-6 text-center">
          You are not an admin of any community yet.
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Admin Panel" showBack />
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-4 space-y-4">
        <div className="bg-card rounded-xl px-3 py-2 border border-border">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Managing</p>
          <p className="text-sm font-semibold truncate">{adminWasal.name}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <StatCard icon={UserPlus} label="Pending Requests" value={requests.length} accent />
          <StatCard icon={Users} label="Approved Members" value={memberCount} />
        </div>

        <div className="space-y-2">
          <Button onClick={() => navigate(ROUTES.adminAnnounce)} className="w-full py-5 rounded-xl gap-2">
            <Megaphone size={16} /> Post Announcement
          </Button>
          <Button onClick={() => navigate(ROUTES.adminUpdate)} variant="outline" className="w-full py-5 rounded-xl gap-2">
            <Calendar size={16} /> Post Gathering-Point Update
          </Button>
          <Button onClick={() => navigate(ROUTES.members)} variant="outline" className="w-full py-5 rounded-xl gap-2">
            <Users size={16} /> View Members
          </Button>
          <Button onClick={() => navigate(ROUTES.mediaModerate)} variant="outline" className="w-full py-5 rounded-xl gap-2">
            <Image size={16} /> Moderate Media
          </Button>
          <Button
            onClick={() => navigate(ROUTES.moderationAlerts)}
            variant="outline"
            className="w-full py-5 rounded-xl gap-2 relative"
          >
            <AlertTriangle size={16} /> Moderation Alerts
            {openAlerts > 0 && (
              <span className="ml-1 text-[10px] px-2 py-0.5 rounded-full bg-destructive text-destructive-foreground font-bold">
                {openAlerts}
              </span>
            )}
          </Button>
          <Button onClick={() => navigate(ROUTES.adminPoll)} variant="outline" className="w-full py-5 rounded-xl gap-2">
            <BarChart3 size={16} /> Create Poll
          </Button>
          <Button onClick={() => navigate(ROUTES.adminActivityLog)} variant="outline" className="w-full py-5 rounded-xl gap-2">
            <History size={16} /> Activity Log
          </Button>
          {adminWasal.gathering_point_type === "mosque" && (
            <Button onClick={() => navigate(ROUTES.mosqueAdminSettings)} variant="outline" className="w-full py-5 rounded-xl gap-2">
              <Moon size={16} /> Mosque Settings (Imam, calc method)
            </Button>
          )}
          <Button onClick={() => navigate(ROUTES.adminManageAdmins)} variant="outline" className="w-full py-5 rounded-xl gap-2">
            <Crown size={16} /> Manage Admins (main admin)
          </Button>
        </div>

        <div>
          <h3 className="text-sm font-semibold mb-2">Pending Join Requests</h3>
          {loading && <p className="text-xs text-muted-foreground py-4 text-center">Loading…</p>}
          {!loading && error && (
            <p className="text-xs text-destructive py-4 text-center">{error}</p>
          )}
          {!loading && !error && requests.length === 0 && (
            <p className="text-xs text-muted-foreground py-4 text-center">No pending requests.</p>
          )}
          <div className="space-y-2">
            {requests.map((r) => (
              <div key={r.id} className="bg-card rounded-xl p-3 border border-border">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold">{r.profile?.display_name ?? "Member"}</p>
                    {r.message && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">"{r.message}"</p>}
                    {(r.profile?.skills ?? []).length > 0 && (
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Skills: {(r.profile?.skills ?? []).join(", ")}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => decide(r.id, "approved")}
                      className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center" aria-label="Approve">
                      <Check size={16} />
                    </button>
                    <button onClick={() => decide(r.id, "declined")}
                      className="w-8 h-8 rounded-lg bg-destructive/15 text-destructive flex items-center justify-center" aria-label="Decline">
                      <X size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, accent }: { icon: typeof Users; label: string; value: number; accent?: boolean }) => (
  <div className="bg-card rounded-xl p-4 border border-border">
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-2 ${accent ? "bg-accent/15 text-accent" : "bg-primary/10 text-primary"}`}>
      <Icon size={20} />
    </div>
    <p className="text-2xl font-bold text-foreground">{value}</p>
    <p className="text-xs text-muted-foreground">{label}</p>
  </div>
);

export default AdminPage;
