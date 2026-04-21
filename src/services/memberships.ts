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

  async listApprovedMembers(wasalId: string): Promise<MemberWithProfile[]> {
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
