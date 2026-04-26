import { supabase } from "@/lib/supabase";
import { profilesService } from "@/services/profiles";
import type { Profile } from "@/shared/types/database";

export type ServicePostType = "help_request" | "giveaway" | "lend" | "borrow";
export type ServicePostStatus = "open" | "fulfilled" | "closed";

export interface ServicePost {
  id: string;
  wasal_id: string;
  created_by: string;
  type: ServicePostType;
  category: string | null;
  title: string;
  description: string | null;
  urgency: string | null;
  location_note: string | null;
  status: ServicePostStatus;
  fulfilled_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServicePostWithAuthor extends ServicePost {
  author: Pick<Profile, "id" | "display_name" | "avatar_url"> | null;
}

export interface ServicePostInput {
  wasal_id: string;
  created_by: string;
  type: ServicePostType;
  title: string;
  description?: string | null;
  category?: string | null;
  urgency?: string | null;
  location_note?: string | null;
}

const DEFAULT_PAGE_SIZE = 30;
const HARD_CAP = 120;

export const servicePostsService = {
  async list(
    wasalId: string,
    opts: { type?: ServicePostType; status?: ServicePostStatus; pageSize?: number } = {},
  ): Promise<ServicePostWithAuthor[]> {
    let q = supabase
      .from("service_posts")
      .select("*")
      .eq("wasal_id", wasalId)
      .order("created_at", { ascending: false })
      .limit(Math.min(opts.pageSize ?? DEFAULT_PAGE_SIZE, HARD_CAP));
    if (opts.type) q = q.eq("type", opts.type);
    if (opts.status) q = q.eq("status", opts.status);

    const { data, error } = await q;
    if (error) throw error;

    const rows = (data ?? []) as ServicePost[];
    if (rows.length === 0) return [];

    // Stitch authors client-side (same pattern as feed/memberships services).
    const ids = Array.from(new Set(rows.map((r) => r.created_by)));
    const profiles = await profilesService.listByIds(ids);
    const byId = new Map(profiles.map((p) => [p.id, p]));

    return rows.map((r) => ({
      ...r,
      author: byId.get(r.created_by)
        ? {
            id: byId.get(r.created_by)!.id,
            display_name: byId.get(r.created_by)!.display_name,
            avatar_url: byId.get(r.created_by)!.avatar_url,
          }
        : null,
    }));
  },

  async getById(id: string): Promise<ServicePost | null> {
    const { data, error } = await supabase
      .from("service_posts")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return (data ?? null) as ServicePost | null;
  },

  async create(input: ServicePostInput): Promise<ServicePost> {
    const { data, error } = await supabase
      .from("service_posts")
      .insert({
        wasal_id: input.wasal_id,
        created_by: input.created_by,
        type: input.type,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        category: input.category?.trim() || null,
        urgency: input.urgency || null,
        location_note: input.location_note?.trim() || null,
      })
      .select()
      .single();
    if (error) throw error;
    return data as ServicePost;
  },

  async setStatus(
    id: string,
    status: ServicePostStatus,
    fulfilledByUserId?: string | null,
  ): Promise<void> {
    const patch: Partial<ServicePost> = { status };
    if (status === "fulfilled") {
      patch.fulfilled_by_user_id = fulfilledByUserId ?? null;
    }
    const { error } = await supabase
      .from("service_posts")
      .update(patch)
      .eq("id", id);
    if (error) throw error;
  },

  async remove(id: string): Promise<void> {
    const { error } = await supabase.from("service_posts").delete().eq("id", id);
    if (error) throw error;
  },
};
