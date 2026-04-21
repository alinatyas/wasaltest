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
    | "is_name_visible"
    | "is_avatar_visible"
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
    // If an existing request exists, decide what to do based on its status.
    // - pending  → return as-is (no duplicate)
    // - approved → return as-is (already a member)
    // - declined → reset to pending so the user can re-apply
    // - removed  → reset to pending (re-join after self-leave)
    const existing = await this.myJoinRequest(wasalId, userId);
    if (existing?.status === "pending") return existing;
    if (existing?.status === "approved") return existing;

    const { data, error } = await supabase
      .from("wasal_join_requests")
      .upsert(
        {
          wasal_id: wasalId,
          user_id: userId,
          message: message ?? null,
          status: "pending",
          reviewed_by: null,
          reviewed_at: null,
        },
        { onConflict: "wasal_id,user_id" },
      )
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  /** Approved-member count for a Wasal. Uses head+count for cheapness. */
  async getApprovedMemberCount(wasalId: string): Promise<number> {
    const { count, error } = await supabase
      .from("wasal_memberships")
      .select("id", { count: "exact", head: true })
      .eq("wasal_id", wasalId)
      .eq("status", "approved");
    if (error) throw error;
    return count ?? 0;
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

  /**
   * Pending join requests for a Wasal, with author profile stitched in.
   *
   * NOTE: We deliberately do NOT use a PostgREST embed
   * (`profile:profiles!wasal_join_requests_user_id_fkey(...)`) because the
   * FK from wasal_join_requests.user_id → public.profiles(id) (added in
   * migration 0002) may be missing in some environments and causes
   * PostgREST to throw "Could not find a relationship". We fetch profiles
   * in a second query and stitch client-side — same pattern as feedService.
   */
  async listPendingRequests(wasalId: string): Promise<JoinRequestWithProfile[]> {
    const { data, error } = await supabase
      .from("wasal_join_requests")
      .select("*")
      .eq("wasal_id", wasalId)
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (error) throw error;
    const rows = (data ?? []) as WasalJoinRequest[];
    if (rows.length === 0) return [];

    const ids = Array.from(new Set(rows.map((r) => r.user_id)));
    const { data: profiles, error: pErr } = await supabase
      .from("profiles")
      .select("id,display_name,avatar_url,skills")
      .in("id", ids);
    if (pErr) throw pErr;
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

    return rows.map((r) => ({
      ...r,
      profile: byId.get(r.user_id) ?? null,
    })) as JoinRequestWithProfile[];
  },

  async decideRequest(
    requestId: string,
    decision: Extract<MembershipStatus, "approved" | "declined">,
    reviewerId: string,
  ): Promise<void> {
    // Look up the wasal_id + applicant first so we can write a proper audit
    // entry. We do this in a single round trip and ignore failure of the
    // audit write — the decision itself is the source of truth.
    const { data: req, error: reqErr } = await supabase
      .from("wasal_join_requests")
      .select("wasal_id, user_id")
      .eq("id", requestId)
      .maybeSingle();
    if (reqErr) throw reqErr;

    const { error } = await supabase
      .from("wasal_join_requests")
      .update({ status: decision, reviewed_by: reviewerId, reviewed_at: new Date().toISOString() })
      .eq("id", requestId);
    if (error) throw error;

    if (req?.wasal_id) {
      await supabase
        .rpc("log_admin_action", {
          _wasal_id: req.wasal_id,
          _action: decision === "approved" ? "approve_join_request" : "decline_join_request",
          _target_type: "join_request",
          _target_id: requestId,
          _details: { applicant_id: req.user_id },
        })
        .then(() => undefined, () => undefined);
    }
  },

  /** Returns experts (admins + flagged experts) for a wasal via SECURITY DEFINER RPC. */
  async listExperts(wasalId: string): Promise<ExpertEntry[]> {
    const { data, error } = await supabase.rpc("list_wasal_experts", { _wasal_id: wasalId });
    if (error) throw error;
    return (data ?? []) as ExpertEntry[];
  },

  /**
   * Lists wasals where the current user has an approved admin role
   * (main_admin or deputy_admin). Used by the admin panel so it never
   * lands on a wasal where the viewer is just a member.
   */
  async listMyAdminWasals(userId: string): Promise<{ wasal_id: string; role: "main_admin" | "deputy_admin" }[]> {
    const { data, error } = await supabase
      .from("wasal_memberships")
      .select("wasal_id, role")
      .eq("user_id", userId)
      .eq("status", "approved")
      .in("role", ["main_admin", "deputy_admin"]);
    if (error) throw error;
    return (data ?? []) as { wasal_id: string; role: "main_admin" | "deputy_admin" }[];
  },

  /**
   * Leave a Wasal (self-service). Calls the SECURITY DEFINER RPC which:
   *  - flips this user's membership.status → 'removed'
   *  - blocks the sole main_admin from leaving
   *  - posts a 'system' farewell entry to the wasal feed (admin-visible)
   */
  async leaveWasal(wasalId: string, farewell?: string): Promise<void> {
    const { error } = await supabase.rpc("leave_wasal", {
      _wasal_id: wasalId,
      _farewell: farewell?.trim() ? farewell.trim() : null,
    });
    if (error) throw error;
  },
};
