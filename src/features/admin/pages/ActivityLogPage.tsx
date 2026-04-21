import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import RequireWasalRole from "@/features/auth/RequireWasalRole";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { auditService, type AdminAuditEntry, type AdminAuditAction } from "@/services/audit";
import { profilesService } from "@/services/profiles";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";
import type { Profile } from "@/shared/types/database";

const ACTION_LABEL: Record<AdminAuditAction, string> = {
  promote_to_deputy: "Promoted to deputy admin",
  demote_to_member: "Demoted to member",
  transfer_main_admin: "Transferred main admin",
  delete_group_message: "Deleted group message",
  lock_group_chat: "Locked group chat",
  unlock_group_chat: "Unlocked group chat",
  set_alert_status: "Updated alert status",
  approve_join_request: "Approved join request",
  decline_join_request: "Declined join request",
  media_approve: "Approved media",
  media_reject: "Rejected media",
  media_delete: "Deleted media",
  pin_post: "Pinned a post",
  unpin_post: "Unpinned a post",
  delete_post: "Deleted a post",
  create_poll: "Created a poll",
  close_poll: "Closed a poll",
};

const ActivityLogInner = () => {
  const { wasal } = useActiveWasal();
  const [entries, setEntries] = useState<AdminAuditEntry[]>([]);
  const [profiles, setProfiles] = useState<
    Map<string, Pick<Profile, "id" | "display_name" | "avatar_url">>
  >(new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!wasal) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const rows = await auditService.list(wasal.id);
        if (cancelled) return;
        setEntries(rows);
        const ids = Array.from(new Set(rows.map((r) => r.actor_id).filter(Boolean)));
        if (ids.length > 0) {
          const ps = await profilesService.listByIds(ids);
          if (!cancelled) setProfiles(new Map(ps.map((p) => [p.id, p])));
        }
      } catch (e) {
        if (!cancelled) toast({ title: "Couldn't load activity", description: (e as Error).message, variant: "destructive" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();

    const channel = supabase
      .channel(`audit:${wasal.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "admin_audit_log", filter: `wasal_id=eq.${wasal.id}` },
        () => void load(),
      )
      .subscribe();
    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [wasal]);

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Activity Log" showBack />
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6 space-y-2">
        {loading && <p className="text-xs text-muted-foreground py-6 text-center">Loading…</p>}
        {!loading && entries.length === 0 && (
          <div className="flex flex-col items-center pt-12 text-center">
            <History size={32} className="text-muted-foreground mb-2" />
            <p className="text-sm font-medium">No admin activity yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Moderation actions show up here as they happen.
            </p>
          </div>
        )}
        {entries.map((e) => {
          const actor = profiles.get(e.actor_id);
          const reason = (e.details as { reason?: string; status?: string } | null) ?? null;
          return (
            <div key={e.id} className="bg-card rounded-xl p-3 border border-border">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{ACTION_LABEL[e.action] ?? e.action}</p>
                <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                  {new Date(e.created_at).toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                by {actor?.display_name ?? "Admin"}
                {e.target_type && ` · ${e.target_type}`}
              </p>
              {reason?.reason && (
                <p className="text-[11px] text-muted-foreground italic mt-1">"{reason.reason}"</p>
              )}
              {reason?.status && (
                <p className="text-[11px] text-muted-foreground mt-1">→ {reason.status}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ActivityLogPage = () => (
  <RequireWasalRole level="admin" title="Activity Log">
    <ActivityLogInner />
  </RequireWasalRole>
);

export default ActivityLogPage;
