import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { EyeOff, MapPin, MessageCircle, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { profilesService } from "@/services/profiles";
import { messagesService } from "@/services/messages";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { useAuth } from "@/features/auth/AuthProvider";
import { toChatThread } from "@/shared/constants/routes";
import { resolveVisibleIdentity } from "@/features/members/utils/visibility";
import { toast } from "@/hooks/use-toast";
import type { Profile } from "@/shared/types/database";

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
    }).catch(() => {
      // RLS will reject if not co-Wasal — treat as not-found.
      if (!cancelled) setLoading(false);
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

  const isSelf = member.id === user?.id;
  const showLocation = member.is_location_visible;
  const locationLabel = member.street_label ?? member.zone_label ?? null;
  const hasApproxPoint = member.approx_lat != null && member.approx_lng != null;
  const visible = resolveVisibleIdentity(member, user?.id);
  const identityHidden = visible.isNameHidden || visible.isAvatarHidden;

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Profile" showBack />
      <div className="flex-1 px-5 pt-6 overflow-y-auto pb-6">
        <div className="flex flex-col items-center mb-6">
          <div
            className={`w-20 h-20 rounded-full flex items-center justify-center font-bold text-2xl mb-3 ${
              visible.isAvatarHidden
                ? "bg-muted text-muted-foreground"
                : "bg-primary text-primary-foreground"
            }`}
          >
            {visible.initials}
          </div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-1.5">
            {visible.display_name}
            {visible.isNameHidden && <EyeOff size={14} className="text-muted-foreground" aria-label="Name hidden" />}
          </h2>
          <p className="text-sm text-muted-foreground capitalize">{member.account_type}</p>
          {identityHidden && !isSelf && (
            <p className="text-[11px] text-muted-foreground mt-2 max-w-[260px] text-center flex items-center justify-center gap-1">
              <Shield size={11} /> This member chose to keep their identity private.
            </p>
          )}
        </div>

        {member.bio && (
          <div className="bg-card rounded-xl p-4 border border-border mb-4">
            <h3 className="text-sm font-semibold mb-2">What I Can Offer</h3>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{member.bio}</p>
          </div>
        )}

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

        {showLocation && (locationLabel || hasApproxPoint) && (
          <div className="bg-card rounded-xl p-4 border border-border mb-6">
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <MapPin size={14} className="text-primary" /> Approximate Location
            </h3>
            {locationLabel && <p className="text-sm text-muted-foreground">{locationLabel}</p>}
            {hasApproxPoint && (
              <p className="text-[11px] text-muted-foreground mt-1">
                ≈ {member.approx_lat!.toFixed(3)}, {member.approx_lng!.toFixed(3)}
              </p>
            )}
            <p className="text-[11px] text-muted-foreground mt-1 italic">Shared by this member · approximate only</p>
          </div>
        )}

        {!isSelf && (
          <Button
            onClick={handleMessage}
            className="w-full py-5 rounded-xl font-semibold gap-2"
            disabled={!wasal || opening}
          >
            <MessageCircle size={16} /> {opening ? "Opening…" : "Message"}
          </Button>
        )}
      </div>
    </div>
  );
};

export default MemberProfile;
