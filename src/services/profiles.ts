import { supabase } from "@/lib/supabase";
import type { Profile } from "@/shared/types/database";
import { profileSchema, validateSupabaseRow } from "@/services/schemas/supabaseSchemas";

type MutableProfileFields = Pick<
  Profile,
  "avatar_url" | "street_label" | "zone_label" | "skills" | "is_name_visible" | "is_avatar_visible"
> & { full_name?: string; display_name?: string };

export type ProfileUpdateInput = Partial<MutableProfileFields>;

export const profilesService = {
  async getById(id: string): Promise<Profile | null> {
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? validateSupabaseRow("Profile", profileSchema, data) : null;
  },

  async updateSelf(id: string, patch: ProfileUpdateInput): Promise<Profile> {
    const { data, error } = await supabase
      .from("profiles")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return validateSupabaseRow("Profile", profileSchema, data);
  },

  async upsert(profile: Partial<Profile> & { id: string; display_name: string }): Promise<Profile> {
    const { data, error } = await supabase
      .from("profiles")
      .upsert(profile, { onConflict: "id" })
      .select()
      .single();
    if (error) throw error;
    return validateSupabaseRow("Profile", profileSchema, data);
  },

  async listByIds(ids: string[]): Promise<Profile[]> {
    if (ids.length === 0) return [];
    const { data, error } = await supabase.from("profiles").select("*").in("id", ids);
    if (error) throw error;
    return (data ?? []).map((row) => validateSupabaseRow("Profile", profileSchema, row));
  },
};
