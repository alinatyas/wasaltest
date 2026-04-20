import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { wasalsService } from "@/services/wasals";
import { membershipsService } from "@/services/memberships";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "../hooks/useActiveWasal";
import { toast } from "@/hooks/use-toast";
import type { Wasal, WasalJoinRequest, WasalMembership } from "@/shared/types/database";

const JoinWasal = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { setActive } = useActiveWasal();
  const [wasal, setWasal] = useState<Wasal | null>(null);
  const [membership, setMembership] = useState<WasalMembership | null>(null);
  const [request, setRequest] = useState<WasalJoinRequest | null>(null);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || !user) return;
    let cancelled = false;
    Promise.all([
      wasalsService.getById(id),
      membershipsService.getMyMembership(id, user.id),
      membershipsService.myJoinRequest(id, user.id),
    ]).then(([w, m, r]) => {
      if (cancelled) return;
      setWasal(w);
      setMembership(m);
      setRequest(r);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [id, user]);

  const handleSubmit = async () => {
    if (!id || !user || !wasal) return;
    setSubmitting(true);
    try {
      if (wasal.membership_policy === "open") {
        // Auto-approve flow: create the request as approved-via-trigger by approving immediately.
        const req = await membershipsService.submitJoinRequest(id, user.id, message);
        await membershipsService.decideRequest(req.id, "approved", user.id);
        setActive(wasal);
        toast({ title: "Welcome!", description: `You're now a member of ${wasal.name}.` });
        navigate(ROUTES.home, { replace: true });
        return;
      }
      const req = await membershipsService.submitJoinRequest(id, user.id, message);
      setRequest(req);
      toast({ title: "Request sent", description: "An admin will review your request." });
    } catch (e) {
      toast({ title: "Couldn't submit request", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Join Community" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  if (!wasal) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Not found" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          This Wasal doesn't exist or was removed.
        </div>
      </div>
    );
  }

  if (membership?.status === "approved") {
    return (
      <StatusScreen
        icon={<CheckCircle2 size={44} className="text-primary" />}
        title="You're already a member"
        body={`You can access ${wasal.name} from the home screen.`}
        cta="Go to Home"
        onCta={() => { setActive(wasal); navigate(ROUTES.home); }}
      />
    );
  }

  if (request?.status === "pending") {
    return (
      <StatusScreen
        icon={<Clock size={44} className="text-accent" />}
        title="Request pending"
        body={`Your request to join ${wasal.name} is awaiting admin approval.`}
        cta="Back to Discovery"
        onCta={() => navigate(ROUTES.findWasal)}
      />
    );
  }

  if (request?.status === "declined") {
    return (
      <StatusScreen
        icon={<XCircle size={44} className="text-destructive" />}
        title="Request declined"
        body="The admin chose not to approve your request. You can re-submit later."
        cta="Back to Discovery"
        onCta={() => navigate(ROUTES.findWasal)}
      />
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Join Community" showBack />
      <div className="flex-1 px-5 pt-6 space-y-5 overflow-y-auto">
        <div>
          <h2 className="text-xl font-bold text-foreground">{wasal.name}</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {wasal.zone_label ?? "Unknown zone"} · {wasal.gathering_point_type.replace("_", " ")}
          </p>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border">
          <p className="text-xs text-muted-foreground mb-1">Membership policy</p>
          <p className="text-sm font-medium capitalize">{wasal.membership_policy.replace("_", " ")}</p>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Message (optional)</label>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Introduce yourself to the admin"
            className="rounded-xl min-h-[100px]"
          />
        </div>

        <Button onClick={handleSubmit} className="w-full py-6 rounded-xl text-base font-semibold" disabled={submitting}>
          {submitting ? "Submitting…" : wasal.membership_policy === "open" ? "Join Now" : "Submit Request"}
        </Button>
      </div>
    </div>
  );
};

const StatusScreen = ({
  icon, title, body, cta, onCta,
}: { icon: React.ReactNode; title: string; body: string; cta: string; onCta: () => void }) => (
  <div className="flex flex-col h-full bg-background">
    <AppHeader title="Status" showBack />
    <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
      <div className="w-20 h-20 bg-accent/15 rounded-full flex items-center justify-center mb-4 animate-fade-in">
        {icon}
      </div>
      <h2 className="text-xl font-bold mb-2">{title}</h2>
      <p className="text-muted-foreground text-sm mb-8">{body}</p>
      <Button onClick={onCta} className="w-full py-6 rounded-xl text-base font-semibold">{cta}</Button>
    </div>
  </div>
);

export default JoinWasal;
