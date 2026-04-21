import { supabase } from "@/lib/supabase";
import { profilesService } from "@/services/profiles";
import type {
  WasalMembership,
  WasalJoinRequest,
  MembershipStatus,
  Profile,
  ExpertEntry,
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

  async listApprovedMembers(wasalId: string, viewerId: string): Promise<MemberWithProfile[]> {
    const mine = await this.getMyMembership(wasalId, viewerId);
    if (!mine || mine.status !== "approved") return [];

    const { data, error } = await supabase
      .from("wasal_memberships")
      .select("*")
      .eq("wasal_id", wasalId)
      .eq("status", "approved")
      .order("joined_at", { ascending: false });
    if (error) throw error;

    const memberships = (data ?? []) as WasalMembership[];
    const profiles = await profilesService.listByIds(memberships.map((member) => member.user_id));
    const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));

    return memberships.map((member) => ({
      ...member,
      profile: profilesById.get(member.user_id) ?? null,
    }));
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

  /** Returns experts (admins + flagged experts) for a wasal via SECURITY DEFINER RPC. */
  async listExperts(wasalId: string): Promise<ExpertEntry[]> {
    const { data, error } = await supabase.rpc("list_wasal_experts", { _wasal_id: wasalId });
    if (error) throw error;
    return (data ?? []) as ExpertEntry[];
  },
};
