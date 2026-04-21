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
export type FeedPostType = "announcement" | "welcome" | "system" | "question" | "update";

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
  bio: string | null;
  approx_lat: number | null;
  approx_lng: number | null;
  is_location_visible: boolean;
  /** Privacy: when false, co-Wasal members see a generic label instead of display_name. */
  is_name_visible: boolean;
  /** Privacy: when false, co-Wasal members see a neutral placeholder instead of avatar/initials. */
  is_avatar_visible: boolean;
  created_at: string;
  updated_at: string;
}

export interface Skill {
  id: string;
  name: string;
  category: string | null;
  created_at: string;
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
  /** Coverage radius for the Phase-1 circular zone (meters). */
  radius_meters: number | null;
  /** When true, new media uploads start as `pending` and require admin approval. */
  media_preapproval_enabled?: boolean;
  /**
   * Discriminated zone payload. Phase 1 stores:
   *   { type: "circle", center: { lat, lng }, radius_meters }
   * Phase 2 (future) will store:
   *   { type: "polygon", coordinates: number[][][] }
   */
  zone_data: ZoneData | null;
  /** GeoJSON polygon — placeholder kept for legacy/PostGIS path. */
  boundary_geojson: unknown | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type ZoneData =
  | { type: "circle"; center: { lat: number; lng: number }; radius_meters: number }
  | { type: "polygon"; coordinates: number[][][] };

export interface WasalMembership {
  id: string;
  wasal_id: string;
  user_id: string;
  role: WasalRole;
  status: MembershipStatus;
  is_expert: boolean;
  expert_title: string | null;
  joined_at: string | null;
  /** Set by leave_wasal RPC when the member self-leaves. */
  left_at: string | null;
  /** Optional farewell message captured by leave_wasal RPC. */
  farewell_message: string | null;
  created_at: string;
}

export interface ExpertEntry {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  expert_title: string | null;
  role: WasalRole;
  skills: string[];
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
  pinned_until: string | null;
  created_at: string;
}

export interface FeedComment {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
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

// ---------- Mosque religious services (migration 0013) ----------------

export type MosqueScheduleCategory =
  | "daily_prayer"
  | "ramadan_special"
  | "class"
  | "event"
  | "iftar";

export type IftarResponse = "attending" | "interested" | "volunteering";

export interface MosqueSettings {
  wasal_id: string;
  imam_user_id: string | null;
  calc_method: string;
  asr_method: string;
  timezone: string | null;
  created_at: string;
  updated_at: string;
}

export interface MosqueScheduleEntry {
  id: string;
  wasal_id: string;
  category: MosqueScheduleCategory;
  title: string;
  description: string | null;
  start_at: string | null;
  end_at: string | null;
  day_time: string | null;
  weekday_mask: number | null;
  location: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrayerNotificationPrefs {
  user_id: string;
  wasal_id: string;
  prayer_reminders_enabled: boolean;
  fajr_enabled: boolean;
  dhuhr_enabled: boolean;
  asr_enabled: boolean;
  maghrib_enabled: boolean;
  isha_enabled: boolean;
  updated_at: string;
}

export interface IftarSignup {
  schedule_id: string;
  user_id: string;
  response: IftarResponse;
  created_at: string;
}

// ---------- Events & invitations (migration 0014) --------------------

export type EventTypeEnum =
  | "wedding"
  | "birth"
  | "aqiqa"
  | "graduation"
  | "condolences"
  | "religious"
  | "gathering"
  | "other";

export type EventAudienceType = "all_members" | "selected_families" | "selected_members";
export type EventRsvpStatus = "attending" | "regrets";

export interface EventRow {
  id: string;
  wasal_id: string;
  created_by: string;
  event_type: EventTypeEnum;
  title: string;
  description: string | null;
  location_label: string | null;
  starts_at: string;
  ends_at: string | null;
  is_pinned: boolean;
  feed_post_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventAudienceRow {
  id: string;
  event_id: string;
  audience_type: EventAudienceType;
  target_user_id: string | null;
  created_at: string;
}

export interface EventRsvpRow {
  event_id: string;
  user_id: string;
  response_status: EventRsvpStatus;
  responded_at: string;
}

// ---------- Welfare (migration 0015) ---------------------------------

export type WelfareCheckinType = "im_ok" | "admin_manual";
export type WelfareAlertStatus = "open" | "acknowledged" | "resolved";
export type WelfareActionType =
  | "contacted_member"
  | "alerted_neighbor"
  | "acknowledged"
  | "resolved"
  | "note";

export interface WelfareProfile {
  id: string;
  wasal_id: string;
  user_id: string;
  is_monitored: boolean;
  monitoring_reason: string | null;
  inactivity_threshold_days: number;
  nearest_neighbor_user_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WelfareCheckin {
  id: string;
  wasal_id: string;
  user_id: string;
  checked_in_at: string;
  checkin_type: WelfareCheckinType;
  created_at: string;
}

export interface WelfareAlert {
  id: string;
  wasal_id: string;
  user_id: string;
  days_inactive: number;
  status: WelfareAlertStatus;
  assigned_to_user_id: string | null;
  created_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
}

export interface WelfareAction {
  id: string;
  welfare_alert_id: string;
  action_by_user_id: string;
  action_type: WelfareActionType;
  notes: string | null;
  created_at: string;
}

/** Combined per-monitored-member view returned by get_welfare_status RPC. */
export interface WelfareStatusRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  is_monitored: boolean;
  monitoring_reason: string | null;
  inactivity_threshold_days: number;
  nearest_neighbor_user_id: string | null;
  last_checkin_at: string | null;
  days_inactive: number | null;
  open_alert_id: string | null;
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
      feed_comments: Table<FeedComment>;
      direct_conversations: Table<DirectConversation>;
      direct_conversation_participants: Table<DirectConversationParticipant>;
      direct_messages: Table<DirectMessage>;
      group_conversations: Table<Record<string, unknown>>;
      group_messages: Table<Record<string, unknown>>;
      message_reports: Table<Record<string, unknown>>;
      moderation_alerts: Table<Record<string, unknown>>;
      admin_audit_log: Table<Record<string, unknown>>;
      polls: Table<Record<string, unknown>>;
      poll_options: Table<Record<string, unknown>>;
      poll_votes: Table<Record<string, unknown>>;
      marketplace_listings: Table<Record<string, unknown>>;
      marketplace_images: Table<Record<string, unknown>>;
    };
    Views: Record<string, never>;
    Functions: {
      is_wasal_member: { Args: { _wasal_id: string; _user_id: string }; Returns: boolean };
      is_wasal_admin: { Args: { _wasal_id: string; _user_id: string }; Returns: boolean };
      get_or_create_dm: { Args: { _wasal_id: string; _other_user: string }; Returns: string };
      list_wasal_experts: { Args: { _wasal_id: string }; Returns: ExpertEntry[] };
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
