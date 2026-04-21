import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BarChart3, Lock, Plus } from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { useWasalRole } from "@/features/auth/hooks/useWasalRole";
import { pollsService, type PollWithOptions } from "@/services/polls";
import { ROUTES } from "@/shared/constants/routes";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";

const PollsListPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();
  const { isAdmin } = useWasalRole(wasal?.id);
  const [polls, setPolls] = useState<PollWithOptions[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyPollId, setBusyPollId] = useState<string | null>(null);

  const load = async () => {
    if (!wasal || !user) return;
    setLoading(true);
    try {
      const list = await pollsService.listForWasal(wasal.id, user.id);
      setPolls(list);
    } catch (e) {
      toast({ title: "Couldn't load polls", description: (e as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    if (!wasal) return;
    const channel = supabase
      .channel(`polls:${wasal.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "polls", filter: `wasal_id=eq.${wasal.id}` }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "poll_votes" }, () => void load())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wasal?.id, user?.id]);

  const vote = async (pollId: string, optionId: string) => {
    if (!user) return;
    setBusyPollId(pollId);
    try {
      await pollsService.vote(pollId, optionId, user.id);
      toast({ title: "Vote recorded" });
      await load();
    } catch (e) {
      const msg = (e as Error).message;
      if (msg.includes("23505") || msg.toLowerCase().includes("duplicate")) {
        toast({ title: "You already voted on this poll" });
      } else {
        toast({ title: "Couldn't vote", description: msg, variant: "destructive" });
      }
    } finally {
      setBusyPollId(null);
    }
  };

  const close = async (pollId: string) => {
    setBusyPollId(pollId);
    try {
      await pollsService.close(pollId);
      toast({ title: "Poll closed" });
      await load();
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusyPollId(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Polls" />
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6 space-y-3">
        {isAdmin && (
          <button
            onClick={() => navigate(ROUTES.adminPoll)}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed border-primary/40 text-primary text-sm font-medium"
          >
            <Plus size={16} /> Create Poll
          </button>
        )}
        {loading && <p className="text-xs text-muted-foreground py-6 text-center">Loading…</p>}
        {!loading && polls.length === 0 && (
          <div className="flex flex-col items-center pt-12 text-center">
            <BarChart3 size={32} className="text-muted-foreground mb-2" />
            <p className="text-sm font-medium">No polls yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              {isAdmin ? "Create one to gather member input." : "Admins can post polls for the community."}
            </p>
          </div>
        )}
        {polls.map((p) => {
          const closed = p.status === "closed";
          const voted = !!p.my_option_id;
          return (
            <article key={p.id} className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold flex-1">{p.question}</p>
                {closed && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground flex items-center gap-1">
                    <Lock size={10} /> Closed
                  </span>
                )}
              </div>

              <div className="space-y-1.5 mt-3">
                {p.results.map((r) => {
                  const isMine = p.my_option_id === r.option_id;
                  const pct = p.total_votes > 0 ? Math.round((r.vote_count / p.total_votes) * 100) : 0;
                  const showResults = voted || closed;
                  return (
                    <button
                      key={r.option_id}
                      disabled={voted || closed || busyPollId === p.id}
                      onClick={() => vote(p.id, r.option_id)}
                      className={`w-full text-left rounded-lg border transition-colors relative overflow-hidden ${
                        isMine
                          ? "border-primary bg-primary/5"
                          : "border-border bg-background hover:bg-secondary/50"
                      } ${voted || closed ? "cursor-default" : "cursor-pointer"}`}
                    >
                      {showResults && (
                        <div
                          className={`absolute inset-y-0 left-0 ${isMine ? "bg-primary/15" : "bg-secondary/60"}`}
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div className="relative flex items-center justify-between px-3 py-2">
                        <span className="text-sm">{r.label}</span>
                        {showResults && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {r.vote_count} · {pct}%
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between mt-3">
                <p className="text-[11px] text-muted-foreground">
                  {p.total_votes} vote{p.total_votes === 1 ? "" : "s"}
                  {!voted && !closed && " · Tap an option to vote"}
                </p>
                {isAdmin && !closed && (
                  <button
                    onClick={() => close(p.id)}
                    disabled={busyPollId === p.id}
                    className="text-[11px] text-destructive font-medium"
                  >
                    Close poll
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <BottomNav />
    </div>
  );
};

export default PollsListPage;
