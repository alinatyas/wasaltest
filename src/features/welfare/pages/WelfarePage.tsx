import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, AlertTriangle, MessageCircle, UserCog, Check, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppHeader } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { welfareService } from "@/services/welfare";
import { membershipsService, type MemberWithProfile } from "@/services/memberships";
import { messagesService } from "@/services/messages";
import { toJoinWasal, toChatThread } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";
import type {
  WelfareProfile,
  WelfareCheckin,
  WelfareStatusRow,
} from "@/shared/types/database";

const WelfarePage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal, loading: wasalLoading } = useActiveWasal();

  const [isAdmin, setIsAdmin] = useState(false);
  const [resolvingRole, setResolvingRole] = useState(true);

  // Member-side state
  const [myProfile, setMyProfile] = useState<WelfareProfile | null>(null);
  const [myLastCheckin, setMyLastCheckin] = useState<WelfareCheckin | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  // Admin-side state
  const [statusRows, setStatusRows] = useState<WelfareStatusRow[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [members, setMembers] = useState<MemberWithProfile[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadEverything = useCallback(async () => {
    if (!wasal || !user) return;

    // Resolve admin role
    setResolvingRole(true);
    setLoadError(null);
    try {
      const m = await membershipsService.getMyMembership(wasal.id, user.id);
      const admin = !!m && m.status === "approved" && (m.role === "main_admin" || m.role === "deputy_admin");
      if (!isMountedRef.current) return;
      setIsAdmin(admin);

      // Member-side data (always)
      const [prof, last] = await Promise.all([
        welfareService.getMyProfile(wasal.id, user.id),
        welfareService.getLastCheckin(wasal.id, user.id),
      ]);
      if (!isMountedRef.current) return;
      setMyProfile(prof);
      setMyLastCheckin(last);

      // Admin-side data
      if (admin) {
        setAdminLoading(true);
        try {
          await welfareService.syncAlerts(wasal.id);
        } catch {
          /* sync is best-effort; don't block UI */
        }
        const [rows, mem] = await Promise.all([
          welfareService.getWelfareStatus(wasal.id),
          membershipsService.listApprovedMembers(wasal.id, user.id),
        ]);
        if (!isMountedRef.current) return;
        setStatusRows(rows);
        setMembers(mem);
        setAdminLoading(false);
      }
    } catch (e) {
      if (isMountedRef.current) {
        const message = e instanceof Error ? e.message : "Couldn't load welfare data";
        setLoadError(message);
        toast({ title: "Couldn't load welfare data", description: message, variant: "destructive" });
      }
    } finally {
      if (isMountedRef.current) {
        setResolvingRole(false);
        setAdminLoading(false);
      }
    }
  }, [wasal, user]);

  useEffect(() => { void loadEverything(); }, [loadEverything]);

  if (wasalLoading || resolvingRole) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Welfare Check" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          <Loader2 className="animate-spin mr-2" size={16} /> Loading…
        </div>
      </div>
    );
  }

  if (!wasal) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Welfare Check" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground px-6 text-center">
          Join a community to use welfare check-in.
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Welfare Check" showBack />
        <div className="flex-1 flex flex-col items-center justify-center gap-2 px-8 text-center text-sm text-muted-foreground">
          <p className="text-destructive">Couldn't load welfare data.</p>
          <p className="text-xs break-words">{loadError}</p>
          <button type="button" onClick={() => void loadEverything()} className="text-xs font-medium text-primary">
            Retry
          </button>
        </div>
      </div>
    );
  }

  const handleCheckIn = async () => {
    if (!user || !wasal) return;
    if (checkingIn) return;
    setCheckingIn(true);
    try {
      const row = await welfareService.checkInImOk(wasal.id, user.id);
      if (!isMountedRef.current) return;
      setMyLastCheckin(row);
      toast({ title: "Checked in", description: "Your community knows you're OK today." });
      // Re-sync admin view if applicable so resolved alerts disappear.
      if (isAdmin) await loadEverything();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Check-in failed";
      toast({ title: "Check-in failed", description: message, variant: "destructive" });
    } finally {
      if (isMountedRef.current) setCheckingIn(false);
    }
  };

  const messageMember = async (otherUserId: string) => {
    if (!user || !wasal) return;
    try {
      const convId = await messagesService.openConversation(wasal.id, otherUserId);
      navigate(toChatThread(convId));
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't open chat";
      toast({ title: "Couldn't open chat", description: message, variant: "destructive" });
    }
  };

  const acknowledge = async (alertId: string) => {
    if (!user) return;
    if (actionBusyId) return;
    setActionBusyId(alertId);
    try {
      await welfareService.setAlertStatus(alertId, "acknowledged");
      await welfareService.logAction(alertId, user.id, "acknowledged");
      await loadEverything();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed";
      toast({ title: "Failed", description: message, variant: "destructive" });
    } finally {
      if (isMountedRef.current) setActionBusyId(null);
    }
  };

  const resolve = async (alertId: string) => {
    if (!user) return;
    if (actionBusyId) return;
    setActionBusyId(alertId);
    try {
      await welfareService.setAlertStatus(alertId, "resolved");
      await welfareService.logAction(alertId, user.id, "resolved");
      await loadEverything();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed";
      toast({ title: "Failed", description: message, variant: "destructive" });
    } finally {
      if (isMountedRef.current) setActionBusyId(null);
    }
  };

  const notifyNeighbor = async (row: WelfareStatusRow) => {
    if (!user || !wasal) return;
    if (!row.nearest_neighbor_user_id) {
      toast({
        title: "No neighbor set",
        description: "Assign a nearest neighbor in Manage Welfare List.",
        variant: "destructive",
      });
      return;
    }
    if (actionBusyId) return;
    setActionBusyId(row.user_id);
    try {
      const convId = await messagesService.openConversation(wasal.id, row.nearest_neighbor_user_id);
      await messagesService.send(
        convId,
        user.id,
        `[Welfare check-in needed] Could you discreetly check on ${row.display_name}? They haven't checked in for ${row.days_inactive ?? "?"} day(s). – Sent privately by a Wasal admin.`,
      );
      if (row.open_alert_id) {
        await welfareService.logAction(row.open_alert_id, user.id, "alerted_neighbor");
      }
      navigate(toChatThread(convId));
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't notify neighbor";
      toast({ title: "Couldn't notify neighbor", description: message, variant: "destructive" });
    } finally {
      if (isMountedRef.current) setActionBusyId(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Welfare Check" showBack />
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6 space-y-4">
        {/* Member-side I'm OK card */}
        <ImOkCard
          isMonitored={!!myProfile?.is_monitored}
          last={myLastCheckin}
          onCheckIn={handleCheckIn}
          loading={checkingIn}
        />

        {/* Admin section */}
        {isAdmin && (
          <AdminSection
            wasalId={wasal.id}
            rows={statusRows}
            members={members}
            loading={adminLoading}
            onMessage={messageMember}
            onAcknowledge={acknowledge}
            onResolve={resolve}
            onNotifyNeighbor={notifyNeighbor}
            onChange={loadEverything}
            busyId={actionBusyId}
          />
        )}
      </div>

      {/* Soft empty hint for non-admin & non-monitored users */}
      {!isAdmin && !myProfile?.is_monitored && (
        <div className="px-4 pb-6 -mt-2">
          <p className="text-[11px] text-muted-foreground text-center">
            Welfare check-in is enabled for members flagged by the admin. Your daily I'm OK still helps the community.
          </p>
        </div>
      )}
    </div>
  );
};

// ---------- Member I'm OK ---------------------------------------------

const ImOkCard = ({
  isMonitored,
  last,
  onCheckIn,
  loading,
}: {
  isMonitored: boolean;
  last: WelfareCheckin | null;
  onCheckIn: () => void;
  loading: boolean;
}) => {
  const checkedToday = last ? isSameDay(last.checked_in_at) : false;
  return (
    <div className="bg-primary/10 rounded-xl p-5 text-center border border-primary/20">
      <div className="w-14 h-14 bg-primary rounded-full flex items-center justify-center mx-auto mb-3">
        <Heart size={28} className="text-primary-foreground" />
      </div>
      {checkedToday ? (
        <>
          <h3 className="font-bold text-foreground mb-1">You're checked in today!</h3>
          <p className="text-xs text-muted-foreground mb-3">
            Last check-in: {formatRelative(last!.checked_in_at)}
          </p>
        </>
      ) : (
        <>
          <h3 className="font-bold text-foreground mb-1">Press I'm OK today</h3>
          <p className="text-xs text-muted-foreground mb-3">
            {last ? `Last check-in: ${formatRelative(last.checked_in_at)}` : "No check-ins yet."}
          </p>
        </>
      )}
      <Button onClick={onCheckIn} disabled={loading || checkedToday} className="rounded-xl gap-2">
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
        {checkedToday ? "Checked in" : "I'm OK"}
      </Button>
      {isMonitored && (
        <p className="text-[10px] text-muted-foreground mt-3 flex items-center justify-center gap-1">
          <ShieldCheck size={12} /> You are on this community's welfare list.
        </p>
      )}
    </div>
  );
};

// ---------- Admin section --------------------------------------------

const AdminSection = ({
  wasalId,
  rows,
  members,
  loading,
  onMessage,
  onAcknowledge,
  onResolve,
  onNotifyNeighbor,
  onChange,
  busyId,
}: {
  wasalId: string;
  rows: WelfareStatusRow[];
  members: MemberWithProfile[];
  loading: boolean;
  onMessage: (uid: string) => void;
  onAcknowledge: (alertId: string) => void;
  onResolve: (alertId: string) => void;
  onNotifyNeighbor: (row: WelfareStatusRow) => void;
  onChange: () => void;
  busyId: string | null;
}) => {
  const alerts = useMemo(() => rows.filter((r) => !!r.open_alert_id), [rows]);
  const fine = useMemo(() => rows.filter((r) => !r.open_alert_id), [rows]);

  return (
    <>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <AlertTriangle size={16} className="text-destructive" />
          Welfare Alerts
        </h3>
        <ManageListSheet
          wasalId={wasalId}
          rows={rows}
          members={members}
          onChange={onChange}
        />
      </div>

      {loading && (
        <div className="flex justify-center py-6">
          <Loader2 size={18} className="animate-spin text-muted-foreground" />
        </div>
      )}

      {!loading && alerts.length === 0 && (
        <div className="bg-card rounded-xl p-4 border border-border text-center">
          <p className="text-xs text-muted-foreground">No open welfare alerts.</p>
        </div>
      )}

      <div className="space-y-3">
        {alerts.map((r) => (
          <div key={r.user_id} className="bg-card rounded-xl p-4 border border-destructive/40">
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-sm font-semibold">{r.display_name}</h4>
              <span className="text-[10px] bg-destructive/10 text-destructive px-2 py-0.5 rounded-full font-medium">
                {r.days_inactive ?? "?"}d inactive
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              {r.last_checkin_at
                ? `Last check-in: ${formatRelative(r.last_checkin_at)}`
                : "Never checked in."}
              {r.monitoring_reason && ` · ${r.monitoring_reason}`}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" className="rounded-xl text-xs gap-1" onClick={() => onMessage(r.user_id)}>
                <MessageCircle size={12} /> Message
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl text-xs"
                onClick={() => onNotifyNeighbor(r)}
                disabled={busyId === r.user_id}
              >
                Notify Neighbor
              </Button>
              {r.open_alert_id && (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="rounded-xl text-xs"
                    onClick={() => onAcknowledge(r.open_alert_id!)}
                    disabled={busyId === r.open_alert_id}
                  >
                    Acknowledge
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="rounded-xl text-xs"
                    onClick={() => onResolve(r.open_alert_id!)}
                    disabled={busyId === r.open_alert_id}
                  >
                    Resolve
                  </Button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {fine.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2 mt-4">Monitored — all clear</h3>
          <div className="space-y-2">
            {fine.map((r) => (
              <div key={r.user_id} className="bg-card rounded-xl p-3 border border-border flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{r.display_name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {r.last_checkin_at ? `Last: ${formatRelative(r.last_checkin_at)}` : "No check-ins yet"}
                  </p>
                </div>
                <Button size="sm" variant="ghost" className="text-xs rounded-xl" onClick={() => onMessage(r.user_id)}>
                  <MessageCircle size={12} />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

// ---------- Manage list sheet ----------------------------------------

const ManageListSheet = ({
  wasalId,
  rows,
  members,
  onChange,
}: {
  wasalId: string;
  rows: WelfareStatusRow[];
  members: MemberWithProfile[];
  onChange: () => void;
}) => {
  const monitoredById = useMemo(() => new Map(rows.map((r) => [r.user_id, r])), [rows]);

  const toggleMonitor = async (userId: string, on: boolean) => {
    try {
      if (on) {
        await welfareService.upsertProfile(wasalId, userId, {
          is_monitored: true,
          inactivity_threshold_days: 3,
        });
      } else {
        await welfareService.unmonitor(wasalId, userId);
      }
      onChange();
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  const updateThreshold = async (userId: string, days: number) => {
    try {
      await welfareService.upsertProfile(wasalId, userId, {
        is_monitored: true,
        inactivity_threshold_days: days,
      });
      onChange();
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-xl text-xs gap-1">
          <UserCog size={12} /> Manage list
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="h-[85vh] overflow-y-auto rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Welfare List</SheetTitle>
        </SheetHeader>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          Flag members who should receive welfare check-ins (e.g. elderly, solo-living).
        </p>
        <div className="space-y-3">
          {members.map((m) => {
            const r = monitoredById.get(m.user_id);
            const monitored = !!r?.is_monitored;
            return (
              <div key={m.user_id} className="bg-card rounded-xl p-3 border border-border">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{m.profile?.display_name ?? "Member"}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {m.profile?.account_type === "family" ? "Family" : "Individual"}
                    </p>
                  </div>
                  <Switch checked={monitored} onCheckedChange={(v) => toggleMonitor(m.user_id, !!v)} />
                </div>
                {monitored && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Threshold (days)
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        max={60}
                        defaultValue={r?.inactivity_threshold_days ?? 3}
                        onBlur={(e) => {
                          const n = Math.max(1, Math.min(60, Number(e.target.value) || 3));
                          if (n !== r?.inactivity_threshold_days) void updateThreshold(m.user_id, n);
                        }}
                        className="h-8 text-xs rounded-lg"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Last check-in
                      </Label>
                      <p className="text-xs mt-1.5">
                        {r?.last_checkin_at ? formatRelative(r.last_checkin_at) : "—"}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {members.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-4">No approved members yet.</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

// ---------- helpers ---------------------------------------------------

function isSameDay(iso: string) {
  const d = new Date(iso);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

function formatRelative(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "yesterday";
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

// Suppress unused-import warning when no admins use this helper path.
void toJoinWasal;

export default WelfarePage;
