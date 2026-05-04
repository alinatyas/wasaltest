import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { welfareService } from "@/services/welfare";
import { membershipsService, type MemberWithProfile } from "@/services/memberships";
import { messagesService } from "@/services/messages";
import { toChatThread } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";
import type {
  WelfareProfile,
  WelfareCheckin,
  WelfareStatusRow,
} from "@/shared/types/database";
import ImOkCard from "../components/ImOkCard";
import AdminWelfareSection from "../components/AdminWelfareSection";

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

  const handleCheckIn = async () => {
    if (!user || !wasal || checkingIn) return;
    setCheckingIn(true);
    try {
      const row = await welfareService.checkInImOk(wasal.id, user.id);
      if (!isMountedRef.current) return;
      setMyLastCheckin(row);
      toast({ title: "Checked in", description: "Your community knows you're OK today." });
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
    if (!user || actionBusyId) return;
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
    if (!user || actionBusyId) return;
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

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Welfare Check" showBack />
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6 space-y-4">
        <ImOkCard
          isMonitored={!!myProfile?.is_monitored}
          last={myLastCheckin}
          onCheckIn={handleCheckIn}
          loading={checkingIn}
        />

        {isAdmin && (
          <AdminWelfareSection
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

export default WelfarePage;
