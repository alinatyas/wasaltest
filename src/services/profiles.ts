import { supabase } from "@/lib/supabase";
import type { Profile } from "@/shared/types/database";
import { validateProfile } from "@/services/schemas/supabaseSchemas";

type MutableProfileFields = Pick<
  Profile,
  "avatar_url" | "street_label" | "zone_label" | "skills" | "is_name_visible" | "is_avatar_visible"
> & { full_name?: string; display_name?: string };

export type ProfileUpdateInput = Partial<MutableProfileFields>;

export type ProfileLite = Pick<Profile, "id" | "display_name" | "avatar_url">;

export const profilesService = {
  async getById(id: string): Promise<Profile | null> {
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? validateProfile(data) : null;
  },

  async updateSelf(id: string, patch: ProfileUpdateInput): Promise<Profile> {
    const { data, error } = await supabase
      .from("profiles")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return validateProfile(data);
  },

  async upsert(profile: Partial<Profile> & { id: string; display_name: string }): Promise<Profile> {
    const { data, error } = await supabase
      .from("profiles")
      .upsert(profile, { onConflict: "id" })
      .select()
      .single();
    if (error) throw error;
    return validateProfile(data);
  },

  async listByIds(ids: string[]): Promise<Profile[]> {
    if (ids.length === 0) return [];
    const { data, error } = await supabase.from("profiles").select("*").in("id", ids);
    if (error) throw error;
    return (data ?? []).map(validateProfile);
  },

  /**
   * Lightweight bulk fetch — returns only the columns needed for chat
   * bubbles, feed-post authors, and event creators. Use this when you
   * don't need the full Profile (skills, location, privacy flags, etc.)
   * and would otherwise issue one query per row.
   */
  async fetchLite(ids: string[]): Promise<Map<string, ProfileLite>> {
    const map = new Map<string, ProfileLite>();
    const unique = Array.from(new Set(ids.filter(Boolean)));
    if (unique.length === 0) return map;
    const { data, error } = await supabase
      .from("profiles")
      .select("id,display_name,avatar_url")
      .in("id", unique);
    if (error) throw error;
    for (const p of data ?? []) map.set(p.id, p);
    return map;
  },
};
