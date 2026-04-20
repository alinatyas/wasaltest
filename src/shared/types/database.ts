/**
 * Hand-written database types mirroring the Supabase schema.
 * Keep in sync with supabase/migrations/0001_init.sql.
 *
 * If the schema changes, regenerate via:
 *   npx supabase gen types typescript --project-id <id> > src/shared/types/database.ts
 */

export type AccountType = "individual" | "family";
export type GatheringPointType = "mosque" | "majlis" | "social_center" | "residential";
export type MembershipPolicy = "open" | "approval" | "invite_only";
export type WasalRole = "member" | "main_admin" | "deputy_admin";
export type MembershipStatus = "pending" | "approved" | "declined" | "removed";
export type FeedPostType = "announcement" | "welcome" | "system";

export interface Profile {
  id: string;
  display_name: string;
  account_type: AccountType;
  avatar_url: string | null;
  street_label: string | null;
  zone_label: string | null;
  skills: string[];
  phone: string | null;
  email: string | null;
  created_at: string;
  updated_at: string;
}

export interface Wasal {
  id: string;
  name: string;
  gathering_point_type: GatheringPointType;
  membership_policy: MembershipPolicy;
  admin_contact_phone: string | null;
  admin_contact_email: string | null;
  zone_label: string | null;
  address: string | null;
  /** Center latitude — display only until polygon support lands. */
  center_lat: number | null;
  center_lng: number | null;
  /** Placeholder for future GeoJSON polygon. TODO: switch to PostGIS geometry. */
  boundary_geojson: unknown | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface WasalMembership {
  id: string;
  wasal_id: string;
  user_id: string;
  role: WasalRole;
  status: MembershipStatus;
  joined_at: string | null;
  created_at: string;
}

export interface WasalJoinRequest {
  id: string;
  wasal_id: string;
  user_id: string;
  message: string | null;
  status: MembershipStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface FeedPost {
  id: string;
  wasal_id: string;
  author_id: string;
  type: FeedPostType;
  title: string | null;
  body: string;
  pinned: boolean;
  created_at: string;
}

export interface DirectConversation {
  id: string;
  wasal_id: string;
  created_at: string;
}

export interface DirectConversationParticipant {
  conversation_id: string;
  user_id: string;
}

export interface DirectMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

// Minimal Database shape required by supabase-js. We omit Insert/Update splits
// for brevity — services use `unknown as` casts when needed.
export interface Database {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: Partial<Profile> & { id: string; display_name: string }; Update: Partial<Profile> };
      wasals: { Row: Wasal; Insert: Partial<Wasal> & { name: string; gathering_point_type: GatheringPointType; membership_policy: MembershipPolicy; created_by: string }; Update: Partial<Wasal> };
      wasal_memberships: { Row: WasalMembership; Insert: Partial<WasalMembership> & { wasal_id: string; user_id: string }; Update: Partial<WasalMembership> };
      wasal_join_requests: { Row: WasalJoinRequest; Insert: Partial<WasalJoinRequest> & { wasal_id: string; user_id: string }; Update: Partial<WasalJoinRequest> };
      feed_posts: { Row: FeedPost; Insert: Partial<FeedPost> & { wasal_id: string; author_id: string; body: string }; Update: Partial<FeedPost> };
      direct_conversations: { Row: DirectConversation; Insert: Partial<DirectConversation> & { wasal_id: string }; Update: Partial<DirectConversation> };
      direct_conversation_participants: { Row: DirectConversationParticipant; Insert: DirectConversationParticipant; Update: Partial<DirectConversationParticipant> };
      direct_messages: { Row: DirectMessage; Insert: Partial<DirectMessage> & { conversation_id: string; sender_id: string; body: string }; Update: Partial<DirectMessage> };
    };
    Views: Record<string, never>;
    Functions: {
      is_wasal_member: { Args: { _wasal_id: string; _user_id: string }; Returns: boolean };
      is_wasal_admin: { Args: { _wasal_id: string; _user_id: string }; Returns: boolean };
      get_or_create_dm: { Args: { _wasal_id: string; _other_user: string }; Returns: string };
    };
    Enums: Record<string, never>;
  };
}
