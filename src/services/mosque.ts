/**
 * Mosque religious services — backend access for mosque-type wasals.
 *
 * Scoping: callers MUST already have verified that the wasal's
 * gathering_point_type === 'mosque'. RLS still enforces membership, but
 * type gating is a frontend responsibility (we don't want to silently
 * leak mosque routes for other gathering points).
 */
import { supabase } from "@/lib/supabase";
import type {
  MosqueSettings,
  MosqueScheduleEntry,
  MosqueScheduleCategory,
  PrayerNotificationPrefs,
  IftarSignup,
  IftarResponse,
} from "@/shared/types/database";

export const mosqueService = {
  // ---------- settings ------------------------------------------------

  async getSettings(wasalId: string): Promise<MosqueSettings | null> {
    const { data, error } = await supabase
      .from("mosque_settings")
      .select("*")
      .eq("wasal_id", wasalId)
      .maybeSingle();
    if (error) throw error;
    return (data as MosqueSettings | null) ?? null;
  },

  async upsertSettings(input: Partial<MosqueSettings> & { wasal_id: string }): Promise<MosqueSettings> {
    const { data, error } = await supabase
      .from("mosque_settings")
      .upsert(input, { onConflict: "wasal_id" })
      .select()
      .single();
    if (error) throw error;
    return data as MosqueSettings;
  },

  // ---------- schedules ----------------------------------------------

  async listSchedules(
    wasalId: string,
    category?: MosqueScheduleCategory,
  ): Promise<MosqueScheduleEntry[]> {
    let q = supabase
      .from("mosque_schedules")
      .select("*")
      .eq("wasal_id", wasalId)
      .order("start_at", { ascending: true, nullsFirst: false })
      .order("day_time", { ascending: true, nullsFirst: false });
    if (category) q = q.eq("category", category);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as MosqueScheduleEntry[];
  },

  async createSchedule(input: {
    wasal_id: string;
    category: MosqueScheduleCategory;
    title: string;
    description?: string | null;
    start_at?: string | null;
    end_at?: string | null;
    day_time?: string | null;
    location?: string | null;
    created_by: string;
  }): Promise<MosqueScheduleEntry> {
    const { data, error } = await supabase
      .from("mosque_schedules")
      .insert(input)
      .select()
      .single();
    if (error) throw error;
    return data as MosqueScheduleEntry;
  },

  async deleteSchedule(id: string): Promise<void> {
    const { error } = await supabase.from("mosque_schedules").delete().eq("id", id);
    if (error) throw error;
  },

  // ---------- notification preferences -------------------------------

  async getPrefs(userId: string, wasalId: string): Promise<PrayerNotificationPrefs | null> {
    const { data, error } = await supabase
      .from("prayer_notification_prefs")
      .select("*")
      .eq("user_id", userId)
      .eq("wasal_id", wasalId)
      .maybeSingle();
    if (error) throw error;
    return (data as PrayerNotificationPrefs | null) ?? null;
  },

  async upsertPrefs(prefs: Partial<PrayerNotificationPrefs> & {
    user_id: string;
    wasal_id: string;
  }): Promise<PrayerNotificationPrefs> {
    const { data, error } = await supabase
      .from("prayer_notification_prefs")
      .upsert({ ...prefs, updated_at: new Date().toISOString() }, {
        onConflict: "user_id,wasal_id",
      })
      .select()
      .single();
    if (error) throw error;
    return data as PrayerNotificationPrefs;
  },

  // ---------- Ask the Imam (private DM) ------------------------------

  /** Returns the conversation id with the configured Imam. */
  async askImam(wasalId: string): Promise<string> {
    const { data, error } = await supabase.rpc("ask_imam", { _wasal_id: wasalId });
    if (error) throw error;
    return data as unknown as string;
  },

  // ---------- Iftar signups ------------------------------------------

  async listIftarSignups(scheduleId: string): Promise<IftarSignup[]> {
    const { data, error } = await supabase
      .from("iftar_signups")
      .select("*")
      .eq("schedule_id", scheduleId);
    if (error) throw error;
    return (data ?? []) as IftarSignup[];
  },

  async setIftarResponse(input: {
    schedule_id: string;
    user_id: string;
    response: IftarResponse;
  }): Promise<IftarSignup> {
    const { data, error } = await supabase
      .from("iftar_signups")
      .upsert(input, { onConflict: "schedule_id,user_id" })
      .select()
      .single();
    if (error) throw error;
    return data as IftarSignup;
  },

  async clearIftarResponse(scheduleId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from("iftar_signups")
      .delete()
      .eq("schedule_id", scheduleId)
      .eq("user_id", userId);
    if (error) throw error;
  },
};
