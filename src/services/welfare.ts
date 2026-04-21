import { supabase } from "@/lib/supabase";
import type {
  WelfareProfile,
  WelfareCheckin,
  WelfareAlert,
  WelfareAction,
  WelfareStatusRow,
  WelfareActionType,
} from "@/shared/types/database";

/**
 * Wasal Welfare service.
 *
 * Privacy: every read/write is RLS-gated. Members can read/write only
 * their own check-ins and see their own profile/alerts. Admins of the
 * wasal can see everything for that wasal.
 */
export const welfareService = {
  // -------------------------- member side --------------------------

  /** The current user's welfare profile in this wasal (if any). */
  async getMyProfile(wasalId: string, userId: string): Promise<WelfareProfile | null> {
    const { data, error } = await supabase
      .from("welfare_profiles")
      .select("*")
      .eq("wasal_id", wasalId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return (data as WelfareProfile | null) ?? null;
  },

  /** Most recent check-in by user in this wasal. */
  async getLastCheckin(wasalId: string, userId: string): Promise<WelfareCheckin | null> {
    const { data, error } = await supabase
      .from("welfare_checkins")
      .select("*")
      .eq("wasal_id", wasalId)
      .eq("user_id", userId)
      .order("checked_in_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data as WelfareCheckin | null) ?? null;
  },

  /**
   * Create an "I'm OK" check-in. We allow at most one *meaningful* check-in
   * per calendar day: if the user already checked in today we just return
   * the existing row instead of inserting a duplicate.
   */
  async checkInImOk(wasalId: string, userId: string): Promise<WelfareCheckin> {
    const last = await this.getLastCheckin(wasalId, userId);
    if (last && isSameLocalDay(last.checked_in_at, new Date())) {
      return last;
    }
    const { data, error } = await supabase
      .from("welfare_checkins")
      .insert({ wasal_id: wasalId, user_id: userId, checkin_type: "im_ok" })
      .select()
      .single();
    if (error) throw error;
    return data as WelfareCheckin;
  },

  // -------------------------- admin side ---------------------------

  /** Combined per-monitored-member status (admin only). */
  async getWelfareStatus(wasalId: string): Promise<WelfareStatusRow[]> {
    const { data, error } = await supabase.rpc("get_welfare_status", { _wasal_id: wasalId });
    if (error) throw error;
    return (data ?? []) as WelfareStatusRow[];
  },

  /** Idempotently reconcile alerts (open new + auto-resolve checked-in). */
  async syncAlerts(wasalId: string): Promise<number> {
    const { data, error } = await supabase.rpc("sync_welfare_alerts", { _wasal_id: wasalId });
    if (error) throw error;
    return (data as number) ?? 0;
  },

  /** All non-resolved alerts for the admin dashboard. */
  async listOpenAlerts(wasalId: string): Promise<WelfareAlert[]> {
    const { data, error } = await supabase
      .from("welfare_alerts")
      .select("*")
      .eq("wasal_id", wasalId)
      .in("status", ["open", "acknowledged"])
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as WelfareAlert[];
  },

  async setAlertStatus(
    alertId: string,
    status: "acknowledged" | "resolved",
  ): Promise<void> {
    const patch: Record<string, unknown> = { status };
    if (status === "acknowledged") patch.acknowledged_at = new Date().toISOString();
    if (status === "resolved") patch.resolved_at = new Date().toISOString();
    const { error } = await supabase.from("welfare_alerts").update(patch).eq("id", alertId);
    if (error) throw error;
  },

  async logAction(
    alertId: string,
    actorId: string,
    actionType: WelfareActionType,
    notes?: string,
  ): Promise<WelfareAction> {
    const { data, error } = await supabase
      .from("welfare_actions")
      .insert({
        welfare_alert_id: alertId,
        action_by_user_id: actorId,
        action_type: actionType,
        notes: notes ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    return data as WelfareAction;
  },

  // -------------------- monitored-member management ----------------

  /** Upsert a member's monitoring config (admin only via RLS). */
  async upsertProfile(
    wasalId: string,
    userId: string,
    patch: Partial<Pick<WelfareProfile,
      "is_monitored" | "monitoring_reason" | "inactivity_threshold_days" |
      "nearest_neighbor_user_id" | "notes"
    >>,
  ): Promise<WelfareProfile> {
    const { data, error } = await supabase
      .from("welfare_profiles")
      .upsert(
        { wasal_id: wasalId, user_id: userId, ...patch },
        { onConflict: "wasal_id,user_id" },
      )
      .select()
      .single();
    if (error) throw error;
    return data as WelfareProfile;
  },

  async unmonitor(wasalId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from("welfare_profiles")
      .update({ is_monitored: false })
      .eq("wasal_id", wasalId)
      .eq("user_id", userId);
    if (error) throw error;
  },
};

function isSameLocalDay(iso: string, b: Date) {
  const a = new Date(iso);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
