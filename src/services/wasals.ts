import { supabase } from "@/lib/supabase";
import type { Wasal, GatheringPointType, MembershipPolicy, ZoneData } from "@/shared/types/database";

export interface CreateWasalInput {
  name: string;
  gathering_point_type: GatheringPointType;
  membership_policy: MembershipPolicy;
  admin_contact_phone?: string;
  admin_contact_email?: string;
  zone_label?: string;
  address?: string;
  center_lat?: number;
  center_lng?: number;
  radius_meters?: number;
  zone_data?: ZoneData;
}

export interface WasalWithCount extends Wasal {
  member_count: number;
}

export const wasalsService = {
  async list(search = ""): Promise<Wasal[]> {
    let query = supabase.from("wasals").select("*").order("created_at", { ascending: false });
    if (search.trim()) {
      query = query.ilike("name", `%${search.trim()}%`);
    }
    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  },

  /**
   * List wasals with their approved-member counts in a single round trip.
   * Falls back to count=0 when the relation embed is unavailable.
   */
  async listWithCounts(search = ""): Promise<WasalWithCount[]> {
    let query = supabase
      .from("wasals")
      .select("*, wasal_memberships(count)")
      .order("created_at", { ascending: false });
    if (search.trim()) {
      query = query.ilike("name", `%${search.trim()}%`);
    }
    const { data, error } = await query;
    if (error) {
      // eslint-disable-next-line no-console
      console.error("[wasalsService.listWithCounts]", error);
      throw error;
    }
    type Row = Wasal & { wasal_memberships?: { count: number }[] };
    return (data ?? []).map((row) => {
      const r = row as Row;
      return { ...r, member_count: r.wasal_memberships?.[0]?.count ?? 0 } as WasalWithCount;
    });
  },

  async getById(id: string): Promise<Wasal | null> {
    const { data, error } = await supabase.from("wasals").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ?? null;
  },

  async create(input: CreateWasalInput, createdBy: string): Promise<Wasal> {
    const { data, error } = await supabase
      .from("wasals")
      .insert({ ...input, created_by: createdBy })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async listMyWasals(userId: string): Promise<Wasal[]> {
    const { data, error } = await supabase
      .from("wasal_memberships")
      .select("wasals:wasal_id(*)")
      .eq("user_id", userId)
      .eq("status", "approved");
    if (error) throw error;
    return (data ?? [])
      .map((row) => (row as unknown as { wasals: Wasal | null }).wasals)
      .filter((w): w is Wasal => Boolean(w));
  },
};
