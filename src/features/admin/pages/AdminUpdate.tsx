import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { feedService } from "@/services/feed";
import { toast } from "@/hooks/use-toast";

const AdminUpdate = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handlePublish = async () => {
    if (!user || !wasal || !body.trim()) return;
    setSubmitting(true);
    try {
      await feedService.createUpdate({
        wasal_id: wasal.id, author_id: user.id,
        title: title.trim() || "Update", body: body.trim(), pinned,
      });
      toast({ title: "Update posted" });
      navigate(ROUTES.home);
    } catch (e) {
      toast({ title: "Couldn't post update", description: (e as Error).message, variant: "destructive" });
    } finally { setSubmitting(false); }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Post Update" showBack />
      <div className="flex-1 px-5 pt-6 space-y-4">
        <p className="text-xs text-muted-foreground">
          Share a gathering-point update, schedule notice, or activity bulletin with members of {wasal?.name ?? "this Wasal"}.
        </p>
        <div>
          <label className="text-sm font-medium block mb-1.5">Title (optional)</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Friday prayer time change" className="rounded-xl h-12" />
        </div>
        <div>
          <label className="text-sm font-medium block mb-1.5">Details</label>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="What's happening at the gathering point?" className="rounded-xl min-h-[140px]" />
        </div>
        <label className="flex items-center gap-3 cursor-pointer">
          <button type="button" onClick={() => setPinned(!pinned)}
            className={`w-10 h-6 rounded-full relative transition-colors ${pinned ? "bg-primary" : "bg-border"}`}
            aria-pressed={pinned} aria-label="Pin to top">
            <div className={`absolute top-0.5 w-5 h-5 bg-card rounded-full shadow transition-transform ${pinned ? "left-[18px]" : "left-0.5"}`} />
          </button>
          <span className="text-sm font-medium">Pin to top</span>
        </label>
        <Button onClick={handlePublish} disabled={!body.trim() || submitting} className="w-full py-6 rounded-xl text-base font-semibold">
          {submitting ? "Posting…" : "Post Update"}
        </Button>
      </div>
    </div>
  );
};

export default AdminUpdate;
