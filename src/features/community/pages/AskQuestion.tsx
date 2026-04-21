import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HelpCircle, Lock, MessageCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { feedService } from "@/services/feed";
import { membershipsService } from "@/services/memberships";
import { messagesService } from "@/services/messages";
import { ROUTES, toChatThread } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";
import type { ExpertEntry } from "@/shared/types/database";

type Mode = "public" | "expert";

const initials = (name?: string | null) =>
  (name ?? "?").split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

const AskQuestion = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();

  const [mode, setMode] = useState<Mode>("public");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [experts, setExperts] = useState<ExpertEntry[]>([]);
  const [loadingExperts, setLoadingExperts] = useState(false);

  useEffect(() => {
    if (!wasal) return;
    let cancelled = false;
    setLoadingExperts(true);
    membershipsService.listExperts(wasal.id)
      .then((rows) => { if (!cancelled) setExperts(rows); })
      .catch(() => { if (!cancelled) setExperts([]); })
      .finally(() => { if (!cancelled) setLoadingExperts(false); });
    return () => { cancelled = true; };
  }, [wasal]);

  const handlePublish = async () => {
    if (!user || !wasal || !body.trim()) return;
    setSubmitting(true);
    try {
      await feedService.askQuestion({
        wasal_id: wasal.id,
        author_id: user.id,
        title: title.trim() || undefined,
        body: body.trim(),
      });
      toast({ title: "Question posted", description: "Members can now respond." });
      navigate(ROUTES.home);
    } catch (e) {
      toast({ title: "Couldn't post question", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAskExpert = async (expertId: string) => {
    if (!user || !wasal) return;
    try {
      const conv = await messagesService.openConversation(wasal.id, expertId);
      navigate(toChatThread(conv));
    } catch (e) {
      toast({ title: "Couldn't open chat", description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Ask a Question" showBack />
      <div className="flex-1 overflow-y-auto px-5 pt-5 pb-6 scrollbar-hide">
        {/* Mode toggle */}
        <div className="grid grid-cols-2 gap-2 mb-5 p-1 bg-secondary rounded-xl">
          <button
            onClick={() => setMode("public")}
            className={`py-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
              mode === "public" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            <HelpCircle size={14} /> Public
          </button>
          <button
            onClick={() => setMode("expert")}
            className={`py-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
              mode === "expert" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            <MessageCircle size={14} /> Ask an Expert
          </button>
        </div>

        {mode === "public" ? (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Your question will appear in the community feed for all members of {wasal?.name ?? "this Wasal"}.
            </p>
            <div>
              <label className="text-sm font-medium block mb-1.5">Title (optional)</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="A short summary"
                className="rounded-xl h-12"
              />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Your question</label>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Ask the community anything..."
                className="rounded-xl min-h-[160px]"
                maxLength={1000}
              />
              <p className="text-[10px] text-muted-foreground text-right mt-1">{body.length} / 1000</p>
            </div>
            <Button
              onClick={handlePublish}
              disabled={!body.trim() || submitting || !wasal}
              className="w-full py-6 rounded-xl text-base font-semibold"
            >
              {submitting ? "Posting…" : "Post Question"}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 space-y-1.5">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Lock size={12} className="text-primary" /> Private 1-to-1 conversation
              </p>
              <p className="text-[11px] text-muted-foreground leading-snug">
                This is a direct message between you and the expert. Suitable for sensitive
                topics — medical, religious, family. Only the two of you can see the
                messages. Admins and other members <span className="font-medium">cannot</span> read this conversation,
                and it is never shown in moderation tools or the community feed.
              </p>
              <p className="text-[10px] text-muted-foreground flex items-center gap-1 pt-0.5">
                <ShieldCheck size={10} /> Privacy is enforced by row-level security on the messages table.
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Send a private question directly to a community leader or expert.
            </p>
            {loadingExperts && <p className="text-xs text-muted-foreground py-4 text-center">Loading experts…</p>}
            {!loadingExperts && experts.length === 0 && (
              <div className="py-10 text-center">
                <HelpCircle size={32} className="text-muted-foreground mx-auto mb-2" />
                <p className="text-sm font-medium">No experts yet</p>
                <p className="text-xs text-muted-foreground mt-1">An admin can mark members as experts.</p>
              </div>
            )}
            {experts.filter((e) => e.user_id !== user?.id).map((e) => (
              <button
                key={e.user_id}
                onClick={() => handleAskExpert(e.user_id)}
                className="w-full bg-card rounded-xl p-3 flex items-center gap-3 border border-border shadow-sm text-left active:scale-[0.98] transition-transform"
              >
                <div className="w-11 h-11 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-semibold text-sm flex-shrink-0">
                  {initials(e.display_name)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{e.display_name}</p>
                  <p className="text-[11px] text-primary font-medium">
                    {e.expert_title
                      ?? (e.role === "main_admin" ? "Main Admin"
                      : e.role === "deputy_admin" ? "Deputy Admin"
                      : "Expert")}
                  </p>
                </div>
                <MessageCircle size={16} className="text-muted-foreground flex-shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AskQuestion;
