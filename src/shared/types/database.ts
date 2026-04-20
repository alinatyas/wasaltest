/**
 * Hand-written database types mirroring the Supabase schema.
 * Keep in sync with db/0001_init.sql.
 *
 * Note: Insert/Update use a permissive shape so service code can pass partials
 * without fighting the type system. Validation lives in the services layer.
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
  center_lat: number | null;
  center_lng: number | null;
  /** GeoJSON polygon — placeholder for future PostGIS. */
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

// Generic table shape — uses Row for select, permissive Insert/Update for writes.
type Table<Row> = {
  Row: Row;
  Insert: Record<string, unknown>;
  Update: Record<string, unknown>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: Table<Profile>;
      wasals: Table<Wasal>;
      wasal_memberships: Table<WasalMembership>;
      wasal_join_requests: Table<WasalJoinRequest>;
      feed_posts: Table<FeedPost>;
      direct_conversations: Table<DirectConversation>;
      direct_conversation_participants: Table<DirectConversationParticipant>;
      direct_messages: Table<DirectMessage>;
    };
    Views: Record<string, never>;
    Functions: {
      is_wasal_member: { Args: { _wasal_id: string; _user_id: string }; Returns: boolean };
      is_wasal_admin: { Args: { _wasal_id: string; _user_id: string }; Returns: boolean };
      get_or_create_dm: { Args: { _wasal_id: string; _other_user: string }; Returns: string };
    };
    Enums: {
      account_type: AccountType;
      gathering_point_type: GatheringPointType;
      membership_policy: MembershipPolicy;
      wasal_role: WasalRole;
      membership_status: MembershipStatus;
      feed_post_type: FeedPostType;
    };
    CompositeTypes: Record<string, never>;
  };
}
