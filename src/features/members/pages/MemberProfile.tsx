import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { profilesService } from "@/services/profiles";
import { messagesService } from "@/services/messages";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { useAuth } from "@/features/auth/AuthProvider";
import { toChatThread } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";
import type { Profile } from "@/shared/types/database";

const initials = (name?: string | null) =>
  (name ?? "?").split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

const MemberProfile = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();
  const [member, setMember] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    profilesService.getById(id).then((p) => {
      if (cancelled) return;
      setMember(p);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [id]);

  const handleMessage = async () => {
    if (!user || !id || !wasal) return;
    setOpening(true);
    try {
      const conv = await messagesService.openConversation(wasal.id, id);
      navigate(toChatThread(conv));
    } catch (e) {
      toast({ title: "Couldn't open chat", description: (e as Error).message, variant: "destructive" });
    } finally {
      setOpening(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Profile" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }
  if (!member) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Profile" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Member not found.</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Profile" showBack />
      <div className="flex-1 px-5 pt-6 overflow-y-auto">
        <div className="flex flex-col items-center mb-6">
          <div className="w-20 h-20 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-bold text-2xl mb-3">
            {initials(member.display_name)}
          </div>
          <h2 className="text-lg font-bold text-foreground">{member.display_name}</h2>
          <p className="text-sm text-muted-foreground capitalize">{member.account_type}</p>
        </div>

        {member.skills.length > 0 && (
          <div className="bg-card rounded-xl p-4 border border-border mb-4">
            <h3 className="text-sm font-semibold mb-3">Skills & Expertise</h3>
            <div className="flex flex-wrap gap-2">
              {member.skills.map((s) => (
                <span key={s} className="px-3 py-1.5 bg-secondary rounded-full text-xs font-medium text-secondary-foreground">{s}</span>
              ))}
            </div>
          </div>
        )}

        {(member.street_label || member.zone_label) && (
          <div className="bg-card rounded-xl p-4 border border-border mb-6">
            <h3 className="text-sm font-semibold mb-3">Location</h3>
            <p className="text-sm text-muted-foreground">{member.street_label ?? member.zone_label}</p>
          </div>
        )}

        <Button
          onClick={handleMessage}
          className="w-full py-5 rounded-xl font-semibold gap-2"
          disabled={!wasal || opening || member.id === user?.id}
        >
          <MessageCircle size={16} /> {opening ? "Opening…" : "Message"}
        </Button>
      </div>
    </div>
  );
};

export default MemberProfile;
