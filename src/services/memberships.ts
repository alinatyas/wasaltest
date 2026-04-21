import { supabase } from "@/lib/supabase";
import type {
  WasalMembership,
  WasalJoinRequest,
  MembershipStatus,
  Profile,
} from "@/shared/types/database";

export interface JoinRequestWithProfile extends WasalJoinRequest {
  profile: Pick<Profile, "id" | "display_name" | "avatar_url" | "skills"> | null;
}

export interface MemberWithProfile extends WasalMembership {
  profile: Pick<
    Profile,
    | "id"
    | "display_name"
    | "avatar_url"
    | "skills"
    | "account_type"
    | "bio"
    | "street_label"
    | "zone_label"
    | "is_location_visible"
  > | null;
}

export const membershipsService = {
  async getMyMembership(wasalId: string, userId: string): Promise<WasalMembership | null> {
    const { data, error } = await supabase
      .from("wasal_memberships")
      .select("*")
      .eq("wasal_id", wasalId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return data ?? null;
  },

  /**
   * Return the approved member list for a Wasal, joined to profile data
   * for the discovery directory.
   *
   * Scoping (defence in depth):
   *   - Caller must pass `viewerId`; we verify they are an APPROVED member
   *     of the same Wasal before issuing the discovery query. This stops
   *     accidental cross-Wasal lookups even if RLS is misconfigured.
   *   - The query itself filters status='approved', so pending/declined/
   *     removed users never appear.
   *   - RLS (`profiles_select_co_members` + `memberships_select`) provides
   *     the authoritative server-side enforcement.
   *
   * Underlying SQL (PostgREST):
   *   select wm.*, p.id, p.display_name, p.avatar_url, p.skills,
   *          p.account_type, p.bio, p.street_label, p.zone_label,
   *          p.is_location_visible
   *   from wasal_memberships wm
   *   join profiles p on p.id = wm.user_id   -- via wasal_memberships_user_id_fkey
   *   where wm.wasal_id = :wasalId
   *     and wm.status = 'approved'
   *   order by wm.joined_at desc;
   */
  async listApprovedMembers(wasalId: string, viewerId: string): Promise<MemberWithProfile[]> {
    // 1) Verify viewer is themselves an approved member of this Wasal.
    const mine = await this.getMyMembership(wasalId, viewerId);
    if (!mine || mine.status !== "approved") {
      // Not a member → no discovery access. Return empty rather than throw
      // so the UI can render its empty state cleanly.
      return [];
    }

    // 2) Fetch approved members of the same Wasal joined to their profiles.
    const { data, error } = await supabase
      .from("wasal_memberships")
      .select(
        "*, profile:profiles!wasal_memberships_user_id_fkey(id,display_name,avatar_url,skills,account_type,bio,street_label,zone_label,is_location_visible)",
      )
      .eq("wasal_id", wasalId)
      .eq("status", "approved")
      .order("joined_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as MemberWithProfile[];
  },

  async submitJoinRequest(wasalId: string, userId: string, message?: string): Promise<WasalJoinRequest> {
    const { data, error } = await supabase
      .from("wasal_join_requests")
      .upsert(
        { wasal_id: wasalId, user_id: userId, message: message ?? null, status: "pending" },
        { onConflict: "wasal_id,user_id" },
      )
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async myJoinRequest(wasalId: string, userId: string): Promise<WasalJoinRequest | null> {
    const { data, error } = await supabase
      .from("wasal_join_requests")
      .select("*")
      .eq("wasal_id", wasalId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return data ?? null;
  },

  async listPendingRequests(wasalId: string): Promise<JoinRequestWithProfile[]> {
    const { data, error } = await supabase
      .from("wasal_join_requests")
      .select("*, profile:profiles!wasal_join_requests_user_id_fkey(id,display_name,avatar_url,skills)")
      .eq("wasal_id", wasalId)
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as unknown as JoinRequestWithProfile[];
  },

  async decideRequest(
    requestId: string,
    decision: Extract<MembershipStatus, "approved" | "declined">,
    reviewerId: string,
  ): Promise<void> {
    const { error } = await supabase
      .from("wasal_join_requests")
      .update({ status: decision, reviewed_by: reviewerId, reviewed_at: new Date().toISOString() })
      .eq("id", requestId);
    if (error) throw error;
  },
};
