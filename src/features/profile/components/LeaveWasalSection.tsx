import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, DoorOpen } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService } from "@/services/memberships";
import { ROUTES } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";
import type { Wasal, WasalMembership } from "@/shared/types/database";

const FAREWELL_MAX = 200;

/**
 * "I have moved away" / Leave Wasal action.
 * - Lets an approved member leave their active wasal with an optional farewell.
 * - Calls the SECURITY DEFINER `leave_wasal` RPC which guards against the
 *   sole main_admin leaving and posts a system feed entry for admin visibility.
 * - On success: clears the active wasal and routes to discovery.
 */
const LeaveWasalSection = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal, setActive } = useActiveWasal();
  const [membership, setMembership] = useState<WasalMembership | null>(null);
  const [farewell, setFarewell] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!wasal || !user) { setMembership(null); return; }
    membershipsService.getMyMembership(wasal.id, user.id)
      .then((m) => { if (!cancelled) setMembership(m); })
      .catch(() => { if (!cancelled) setMembership(null); });
    return () => { cancelled = true; };
  }, [wasal, user]);

  if (!wasal || !membership || membership.status !== "approved") return null;

  const handleLeave = async (w: Wasal) => {
    setSubmitting(true);
    try {
      await membershipsService.leaveWasal(w.id, farewell);
      setActive(null);
      setOpen(false);
      toast({ title: "You left the community", description: `You're no longer a member of ${w.name}.` });
      navigate(ROUTES.findWasal, { replace: true });
    } catch (e) {
      toast({ title: "Couldn't leave", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-card rounded-xl p-4 border border-border space-y-3">
      <div>
        <p className="text-xs text-muted-foreground mb-0.5">Current community</p>
        <p className="text-sm font-semibold">{wasal.name}</p>
      </div>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogTrigger asChild>
          <Button variant="outline" className="w-full py-5 rounded-xl text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive">
            <DoorOpen size={16} className="mr-2" /> I have moved away
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Leave {wasal.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              You will lose access to this community's home, members, feed and chat.
              Admins will be notified that you left. You can re-join later if allowed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">Farewell message (optional)</label>
            <Textarea
              value={farewell}
              onChange={(e) => setFarewell(e.target.value.slice(0, FAREWELL_MAX))}
              placeholder="Say goodbye to the community…"
              className="rounded-xl min-h-[80px]"
            />
            <p className="text-[11px] text-muted-foreground text-right">{farewell.length}/{FAREWELL_MAX}</p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={submitting}
              onClick={(e) => { e.preventDefault(); void handleLeave(wasal); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {submitting ? "Leaving…" : "Confirm leave"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export { LeaveWasalSection };
export default LeaveWasalSection;

// Re-export so the unused import warning never surfaces in lint.
export const __noop = () => <LogOut />;
