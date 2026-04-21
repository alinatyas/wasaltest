import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Clock, XCircle, Users, MapPin, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { wasalsService } from "@/services/wasals";
import { membershipsService } from "@/services/memberships";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "../hooks/useActiveWasal";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import type { Wasal, WasalJoinRequest, WasalMembership } from "@/shared/types/database";

const TYPE_LABEL: Record<Wasal["gathering_point_type"], string> = {
  mosque: "Mosque",
  majlis: "Majlis",
  social_center: "Social Center",
  residential: "Residential",
};

const JoinWasal = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { setActive } = useActiveWasal();
  const [wasal, setWasal] = useState<Wasal | null>(null);
  const [memberCount, setMemberCount] = useState<number>(0);
  const [membership, setMembership] = useState<WasalMembership | null>(null);
  const [request, setRequest] = useState<WasalJoinRequest | null>(null);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshStatus = async () => {
    if (!id || !user) return;
    const [m, r] = await Promise.all([
      membershipsService.getMyMembership(id, user.id),
      membershipsService.myJoinRequest(id, user.id),
    ]);
    setMembership(m);
    setRequest(r);
  };

  useEffect(() => {
    if (!id || !user) return;
    let cancelled = false;
    Promise.all([
      wasalsService.getById(id),
      membershipsService.getMyMembership(id, user.id),
      membershipsService.myJoinRequest(id, user.id),
      membershipsService.getApprovedMemberCount(id),
    ]).then(([w, m, r, count]) => {
      if (cancelled) return;
      setWasal(w);
      setMembership(m);
      setRequest(r);
      setMemberCount(count);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [id, user]);

  // G5 — Realtime approval signal: subscribe to my own join request changes
  // and refresh on window focus as a reliable fallback.
  useEffect(() => {
    if (!id || !user) return;
    const channel = supabase
      .channel(`join-req:${id}:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "wasal_join_requests",
          filter: `wasal_id=eq.${id}`,
        },
        (payload) => {
          const row = (payload.new ?? payload.old) as WasalJoinRequest | undefined;
          if (row && row.user_id === user.id) void refreshStatus();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "wasal_memberships",
          filter: `wasal_id=eq.${id}`,
        },
        (payload) => {
          const row = (payload.new ?? payload.old) as WasalMembership | undefined;
          if (row && row.user_id === user.id) void refreshStatus();
        },
      )
      .subscribe();
    const onFocus = () => void refreshStatus();
    window.addEventListener("focus", onFocus);
    // Polling safety net (5s): guarantees the pending screen resolves even
    // if Supabase Realtime is disabled / publication is not configured.
    const interval = window.setInterval(() => void refreshStatus(), 5000);
    return () => {
      void supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user]);

  const handleSubmit = async () => {
    if (!id || !user || !wasal) return;
    if (wasal.membership_policy === "invite_only") return; // G2 safety
    setSubmitting(true);
    try {
      if (wasal.membership_policy === "open") {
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

  const enterWasal = () => {
    if (!wasal) return;
    setActive(wasal);
    navigate(ROUTES.home, { replace: true });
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

  // G5 — If approval just landed (membership materialized OR request flipped to approved)
  if (membership?.status === "approved" || request?.status === "approved") {
    return (
      <StatusScreen
        icon={<CheckCircle2 size={44} className="text-primary" />}
        title="You're approved 🎉"
        body={`You can now access ${wasal.name}.`}
        cta="Go to Home"
        onCta={enterWasal}
      />
    );
  }

  if (request?.status === "pending") {
    return (
      <StatusScreen
        icon={<Clock size={44} className="text-accent" />}
        title="Request pending"
        body={`Your request to join ${wasal.name} is awaiting admin approval. We'll notify you here as soon as it's approved.`}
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
        body="The admin chose not to approve your request. Please reach out to a community admin if you believe this is a mistake."
        cta="Back to Discovery"
        onCta={() => navigate(ROUTES.findWasal)}
      />
    );
  }

  const isInviteOnly = wasal.membership_policy === "invite_only";
  const radiusKm = wasal.radius_meters ? (wasal.radius_meters / 1000).toFixed(1) : null;

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Join Community" showBack />
      <div className="flex-1 px-5 pt-6 space-y-5 overflow-y-auto pb-6">
        <div>
          <h2 className="text-xl font-bold text-foreground">{wasal.name}</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {TYPE_LABEL[wasal.gathering_point_type]} · {wasal.zone_label ?? "Unknown zone"}
          </p>
        </div>

        {/* G4 — member count + coverage */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-card rounded-xl p-3 border border-border">
            <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
              <Users size={14} /> Members
            </div>
            <p className="text-lg font-bold text-foreground mt-0.5">{memberCount}</p>
          </div>
          <div className="bg-card rounded-xl p-3 border border-border">
            <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
              <MapPin size={14} /> Coverage
            </div>
            <p className="text-lg font-bold text-foreground mt-0.5">
              {radiusKm ? `${radiusKm} km` : "—"}
            </p>
          </div>
        </div>

        <div className="bg-card rounded-xl p-4 border border-border">
          <p className="text-xs text-muted-foreground mb-1">Membership policy</p>
          <p className="text-sm font-medium capitalize">{wasal.membership_policy.replace("_", " ")}</p>
        </div>

        {isInviteOnly ? (
          // G2 — invite_only: no submit button, show clear blocker
          <div className="bg-muted/40 border border-border rounded-xl p-4 flex gap-3">
            <Lock size={18} className="text-muted-foreground flex-shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold text-foreground">Invitation required</p>
              <p className="text-muted-foreground text-xs mt-1">
                This community is invite-only. Please ask a community admin to invite you directly.
              </p>
            </div>
          </div>
        ) : (
          <>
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
          </>
        )}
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
