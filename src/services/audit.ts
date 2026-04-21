import { supabase } from "@/lib/supabase";

export type AdminAuditAction =
  | "promote_to_deputy"
  | "demote_to_member"
  | "transfer_main_admin"
  | "delete_group_message"
  | "lock_group_chat"
  | "unlock_group_chat"
  | "set_alert_status"
  | "approve_join_request"
  | "decline_join_request"
  | "media_approve"
  | "media_reject"
  | "media_delete"
  | "pin_post"
  | "unpin_post"
  | "delete_post"
  | "create_poll"
  | "close_poll";

export interface AdminAuditEntry {
  id: string;
  wasal_id: string;
  actor_id: string;
  action: AdminAuditAction;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export const auditService = {
  async list(wasalId: string, limit = 100): Promise<AdminAuditEntry[]> {
    const { data, error } = await supabase
      .from("admin_audit_log")
      .select("*")
      .eq("wasal_id", wasalId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as AdminAuditEntry[];
  },
};
