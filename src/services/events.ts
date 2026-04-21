import { supabase } from "@/lib/supabase";
import type { Profile } from "@/shared/types/database";

export type EventType =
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

export interface CommunityEventRow {
  id: string;
  wasal_id: string;
  created_by: string;
  event_type: EventType;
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
}

export interface EventStats {
  attending_count: number;
  regrets_count: number;
  my_response: EventRsvpStatus | null;
  is_invited: boolean;
}

export interface EventWithStats extends CommunityEventRow {
  audience_type: EventAudienceType;
  audience_count: number; // total invited (or wasal-member count for all_members)
  stats: EventStats;
  creator: Pick<Profile, "id" | "display_name" | "avatar_url"> | null;
}

export interface CreateEventInput {
  wasal_id: string;
  created_by: string;
  event_type: EventType;
  title: string;
  description?: string;
  location_label?: string;
  starts_at: string; // ISO
  ends_at?: string;
  audience_type: EventAudienceType;
  /** Required when audience_type !== 'all_members'. */
  target_user_ids?: string[];
}

async function fetchAuthors(ids: string[]): Promise<Map<string, Pick<Profile, "id" | "display_name" | "avatar_url">>> {
  const map = new Map<string, Pick<Profile, "id" | "display_name" | "avatar_url">>();
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return map;
  const { data, error } = await supabase
    .from("profiles")
    .select("id,display_name,avatar_url")
    .in("id", unique);
  if (error) throw error;
  for (const p of data ?? []) map.set(p.id, p as Pick<Profile, "id" | "display_name" | "avatar_url">);
  return map;
}

export const eventsService = {
  /**
   * Create event + audience rows in two writes. We first insert the event,
   * then the audience rows. If the audience insert fails we attempt a
   * best-effort cleanup of the event so we don't leave orphans.
   */
  async create(input: CreateEventInput): Promise<CommunityEventRow> {
    const { data: ev, error } = await supabase
      .from("events")
      .insert({
        wasal_id: input.wasal_id,
        created_by: input.created_by,
        event_type: input.event_type,
        title: input.title,
        description: input.description ?? null,
        location_label: input.location_label ?? null,
        starts_at: input.starts_at,
        ends_at: input.ends_at ?? null,
      })
      .select()
      .single();
    if (error) throw error;

    const audienceRows =
      input.audience_type === "all_members"
        ? [{ event_id: ev.id, audience_type: "all_members", target_user_id: null }]
        : (input.target_user_ids ?? []).map((uid) => ({
            event_id: ev.id,
            audience_type: input.audience_type,
            target_user_id: uid,
          }));

    if (audienceRows.length === 0) {
      // No targets selected — clean up to avoid an event with no audience.
      await supabase.from("events").delete().eq("id", ev.id);
      throw new Error("Select at least one recipient.");
    }

    const { error: aErr } = await supabase.from("event_audiences").insert(audienceRows);
    if (aErr) {
      await supabase.from("events").delete().eq("id", ev.id);
      throw aErr;
    }
    return ev as CommunityEventRow;
  },

  async listForWasal(wasalId: string): Promise<EventWithStats[]> {
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("wasal_id", wasalId)
      .order("starts_at", { ascending: true });
    if (error) throw error;
    const rows = (data ?? []) as CommunityEventRow[];
    if (rows.length === 0) return [];

    const ids = rows.map((r) => r.id);

    // Audiences in one query
    const { data: audRows, error: aErr } = await supabase
      .from("event_audiences")
      .select("event_id,audience_type,target_user_id")
      .in("event_id", ids);
    if (aErr) throw aErr;

    const audByEvent = new Map<string, { type: EventAudienceType; count: number }>();
    for (const row of audRows ?? []) {
      const cur = audByEvent.get(row.event_id) ?? { type: row.audience_type as EventAudienceType, count: 0 };
      cur.type = row.audience_type as EventAudienceType;
      // For all_members the row has no target; count remains the special "all" marker (-1).
      cur.count = cur.type === "all_members" ? -1 : cur.count + 1;
      audByEvent.set(row.event_id, cur);
    }

    // Stats per event via RPC (one round trip per event — small N expected).
    const statsByEvent = new Map<string, EventStats>();
    await Promise.all(
      ids.map(async (eid) => {
        const { data: s } = await supabase.rpc("get_event_stats", { _event_id: eid });
        const row = Array.isArray(s) ? s[0] : s;
        statsByEvent.set(eid, {
          attending_count: row?.attending_count ?? 0,
          regrets_count: row?.regrets_count ?? 0,
          my_response: (row?.my_response as EventRsvpStatus | null) ?? null,
          is_invited: row?.is_invited ?? false,
        });
      }),
    );

    const creators = await fetchAuthors(rows.map((r) => r.created_by));

    return rows.map((r) => {
      const aud = audByEvent.get(r.id) ?? { type: "all_members" as EventAudienceType, count: -1 };
      return {
        ...r,
        audience_type: aud.type,
        audience_count: aud.count,
        stats: statsByEvent.get(r.id) ?? {
          attending_count: 0,
          regrets_count: 0,
          my_response: null,
          is_invited: false,
        },
        creator: creators.get(r.created_by) ?? null,
      };
    });
  },

  async setRsvp(eventId: string, userId: string, status: EventRsvpStatus): Promise<void> {
    const { error } = await supabase
      .from("event_rsvps")
      .upsert(
        { event_id: eventId, user_id: userId, response_status: status, responded_at: new Date().toISOString() },
        { onConflict: "event_id,user_id" },
      );
    if (error) throw error;
  },

  async clearRsvp(eventId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from("event_rsvps")
      .delete()
      .eq("event_id", eventId)
      .eq("user_id", userId);
    if (error) throw error;
  },

  /**
   * Pin an event and create a linked feed_post announcement so it surfaces
   * at the top of the wasal feed (which already sorts pinned-first).
   * Admin-only; RLS + the events_guard_pin trigger enforce this.
   */
  async pinToFeed(event: CommunityEventRow, authorId: string): Promise<void> {
    // Reuse feed_posts pinning so we don't duplicate the system.
    const { data: post, error: pErr } = await supabase
      .from("feed_posts")
      .insert({
        wasal_id: event.wasal_id,
        author_id: authorId,
        type: "announcement",
        title: `📌 ${event.title}`,
        body:
          `${new Date(event.starts_at).toLocaleString()}` +
          (event.location_label ? ` · ${event.location_label}` : "") +
          (event.description ? `\n\n${event.description}` : ""),
        pinned: true,
      })
      .select()
      .single();
    if (pErr) throw pErr;

    const { error: uErr } = await supabase
      .from("events")
      .update({ is_pinned: true, feed_post_id: post.id })
      .eq("id", event.id);
    if (uErr) throw uErr;
  },

  async unpinFromFeed(event: CommunityEventRow): Promise<void> {
    if (event.feed_post_id) {
      await supabase.from("feed_posts").delete().eq("id", event.feed_post_id);
    }
    const { error } = await supabase
      .from("events")
      .update({ is_pinned: false, feed_post_id: null })
      .eq("id", event.id);
    if (error) throw error;
  },
};
