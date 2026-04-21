import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { groupChatService } from "@/services/groupChat";
import { toGroupChatThread } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";

const CreateGroupChat = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!user || !wasal || !title.trim()) return;
    setSubmitting(true);
    try {
      const conv = await groupChatService.create({
        wasal_id: wasal.id,
        title: title.trim(),
        topic: topic.trim() || null,
        created_by: user.id,
      });
      toast({ title: "Group chat created" });
      navigate(toGroupChatThread(conv.id), { replace: true });
    } catch (e) {
      toast({ title: "Couldn't create chat", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Create Group Chat" showBack />
      <div className="flex-1 overflow-y-auto px-5 pt-5 space-y-4">
        <div>
          <label className="text-xs font-semibold text-muted-foreground mb-1 block">Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Friday Gathering Time"
            maxLength={80}
            className="w-full h-11 px-3 rounded-xl bg-card border border-border text-sm outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground mb-1 block">
            Topic <span className="font-normal">(optional)</span>
          </label>
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="What is this chat about?"
            rows={3}
            maxLength={240}
            className="w-full px-3 py-2 rounded-xl bg-card border border-border text-sm outline-none resize-none"
          />
        </div>
        <p className="text-[11px] text-muted-foreground">
          Visible to all approved members of <span className="font-medium">{wasal?.name ?? "this community"}</span>.
        </p>
      </div>
      <div className="p-4 border-t border-border">
        <Button
          onClick={submit}
          disabled={!title.trim() || submitting || !wasal}
          className="w-full py-5 rounded-xl"
        >
          {submitting ? "Creating…" : "Create Group Chat"}
        </Button>
      </div>
    </div>
  );
};

export default CreateGroupChat;
