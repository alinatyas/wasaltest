import { useEffect, useState } from "react";
import { Crown, Shield, ArrowDownCircle, ArrowUpCircle, RefreshCcw } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import RequireWasalRole from "@/features/auth/RequireWasalRole";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { useAuth } from "@/features/auth/AuthProvider";
import { membershipsService, type MemberWithProfile } from "@/services/memberships";
import { rolesService } from "@/services/roles";
import { toast } from "@/hooks/use-toast";

const initials = (name?: string | null) =>
  (name ?? "?").split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

const ManageAdminsInner = () => {
  const { user } = useAuth();
  const { wasal } = useActiveWasal();
  const [members, setMembers] = useState<MemberWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmTransferId, setConfirmTransferId] = useState<string | null>(null);

  const refresh = async () => {
    if (!wasal || !user) return;
    setLoading(true);
    try {
      const list = await membershipsService.listApprovedMembers(wasal.id, user.id);
      setMembers(list);
    } catch (e) {
      toast({ title: "Couldn't load members", description: (e as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wasal?.id]);

  const promote = async (userId: string) => {
    if (!wasal) return;
    setBusyId(userId);
    try {
      await rolesService.promoteToDeputy(wasal.id, userId);
      toast({ title: "Promoted to deputy admin" });
      await refresh();
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const demote = async (userId: string) => {
    if (!wasal) return;
    setBusyId(userId);
    try {
      await rolesService.demoteToMember(wasal.id, userId);
      toast({ title: "Demoted to member" });
      await refresh();
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const transfer = async (userId: string) => {
    if (!wasal) return;
    setBusyId(userId);
    setConfirmTransferId(null);
    try {
      await rolesService.transferMainAdmin(wasal.id, userId);
      toast({
        title: "Main admin transferred",
        description: "You are now a deputy admin.",
      });
      await refresh();
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Manage Admins" showBack />
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6 space-y-3">
        <div className="rounded-xl border border-border bg-card p-3">
          <p className="text-[11px] text-muted-foreground">
            Only the main admin can promote, demote, or transfer the main-admin role.
            Deputy admins share day-to-day moderation with you.
          </p>
        </div>

        {loading && <p className="text-xs text-muted-foreground py-6 text-center">Loading…</p>}

        <div className="space-y-2">
          {members.map((m) => {
            const isMe = m.user_id === user?.id;
            const isMain = m.role === "main_admin";
            const isDeputy = m.role === "deputy_admin";
            return (
              <div key={m.id} className="bg-card rounded-xl p-3 border border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs flex-shrink-0">
                    {initials(m.profile?.display_name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold truncate">
                        {m.profile?.display_name ?? "Member"}{isMe && " (you)"}
                      </p>
                      {isMain && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/15 text-accent font-bold uppercase flex items-center gap-1">
                          <Crown size={10} /> Main
                        </span>
                      )}
                      {isDeputy && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold uppercase flex items-center gap-1">
                          <Shield size={10} /> Deputy
                        </span>
                      )}
                    </div>
                    {m.expert_title && (
                      <p className="text-[11px] text-muted-foreground truncate">{m.expert_title}</p>
                    )}
                  </div>
                </div>

                {!isMe && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {m.role === "member" && (
                      <button
                        onClick={() => promote(m.user_id)}
                        disabled={busyId === m.user_id}
                        className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary flex items-center gap-1 disabled:opacity-50"
                      >
                        <ArrowUpCircle size={12} /> Promote to deputy
                      </button>
                    )}
                    {isDeputy && (
                      <button
                        onClick={() => demote(m.user_id)}
                        disabled={busyId === m.user_id}
                        className="text-xs px-3 py-1.5 rounded-lg bg-muted text-muted-foreground flex items-center gap-1 disabled:opacity-50"
                      >
                        <ArrowDownCircle size={12} /> Demote to member
                      </button>
                    )}
                    {!isMain && (
                      <button
                        onClick={() => setConfirmTransferId(m.user_id)}
                        disabled={busyId === m.user_id}
                        className="text-xs px-3 py-1.5 rounded-lg bg-destructive/15 text-destructive flex items-center gap-1 disabled:opacity-50"
                      >
                        <RefreshCcw size={12} /> Transfer main admin
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {confirmTransferId && (
          <div className="fixed inset-0 bg-foreground/40 flex items-center justify-center p-6 z-30">
            <div className="bg-card rounded-2xl p-5 max-w-sm w-full border border-border">
              <p className="text-sm font-semibold">Transfer main-admin role?</p>
              <p className="text-xs text-muted-foreground mt-1">
                You will be demoted to deputy admin. This cannot be undone unless the new main admin transfers it back.
              </p>
              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => setConfirmTransferId(null)}
                  className="flex-1 py-2 rounded-lg bg-secondary text-secondary-foreground text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={() => transfer(confirmTransferId)}
                  className="flex-1 py-2 rounded-lg bg-destructive text-destructive-foreground text-xs font-semibold"
                >
                  Transfer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ManageAdminsPage = () => (
  <RequireWasalRole level="main_admin" title="Manage Admins">
    <ManageAdminsInner />
  </RequireWasalRole>
);

export default ManageAdminsPage;
