import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Megaphone, Users, UserPlus, Check, X, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService, type JoinRequestWithProfile } from "@/services/memberships";
import { toast } from "@/hooks/use-toast";

const AdminPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();
  const [requests, setRequests] = useState<JoinRequestWithProfile[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    if (!wasal || !user) return;
    setLoading(true);
    const [reqs, members] = await Promise.all([
      membershipsService.listPendingRequests(wasal.id),
      membershipsService.listApprovedMembers(wasal.id, user.id),
    ]);
    setRequests(reqs);
    setMemberCount(members.length);
    setLoading(false);
  };

  useEffect(() => { void refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [wasal]);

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

  if (!wasal) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Admin Panel" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">No active community.</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Admin Panel" showBack />
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-4 space-y-4">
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
        </div>

        <div>
          <h3 className="text-sm font-semibold mb-2">Pending Join Requests</h3>
          {loading && <p className="text-xs text-muted-foreground py-4 text-center">Loading…</p>}
          {!loading && requests.length === 0 && (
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
