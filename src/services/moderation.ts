import { supabase } from "@/lib/supabase";

export type ModerationAlertType = "volume_spike" | "message_report";
export type ModerationAlertStatus = "open" | "acknowledged" | "dismissed";
export type MessageReportStatus = "pending" | "reviewed" | "dismissed";

export interface ModerationAlert {
  id: string;
  wasal_id: string;
  conversation_id: string | null;
  related_message_id: string | null;
  related_report_id: string | null;
  alert_type: ModerationAlertType;
  status: ModerationAlertStatus;
  details: Record<string, unknown> | null;
  created_at: string;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
}

export interface MessageReport {
  id: string;
  message_id: string;
  conversation_id: string;
  wasal_id: string;
  reported_by: string;
  reason: string | null;
  status: MessageReportStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export const moderationService = {
  async reportMessage(input: {
    message_id: string;
    conversation_id: string;
    wasal_id: string;
    reported_by: string;
    reason?: string;
  }): Promise<MessageReport> {
    const { data, error } = await supabase
      .from("message_reports")
      .insert({
        message_id: input.message_id,
        conversation_id: input.conversation_id,
        wasal_id: input.wasal_id,
        reported_by: input.reported_by,
        reason: input.reason ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    return data as MessageReport;
  },

  async listAlerts(wasalId: string, status: ModerationAlertStatus | "all" = "open"): Promise<ModerationAlert[]> {
    let q = supabase
      .from("moderation_alerts")
      .select("*")
      .eq("wasal_id", wasalId)
      .order("created_at", { ascending: false });
    if (status !== "all") q = q.eq("status", status);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as ModerationAlert[];
  },

  async setAlertStatus(alertId: string, status: ModerationAlertStatus): Promise<void> {
    const { error } = await supabase.rpc("set_alert_status", {
      _alert_id: alertId,
      _status: status,
    });
    if (error) throw error;
  },

  async openAlertCount(wasalId: string): Promise<number> {
    const { count, error } = await supabase
      .from("moderation_alerts")
      .select("id", { count: "exact", head: true })
      .eq("wasal_id", wasalId)
      .eq("status", "open");
    if (error) throw error;
    return count ?? 0;
  },
};
