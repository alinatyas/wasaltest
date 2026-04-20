import { supabase } from "@/lib/supabase";
import type { Profile } from "@/shared/types/database";

export const profilesService = {
  async getById(id: string): Promise<Profile | null> {
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ?? null;
  },

  async upsert(profile: Partial<Profile> & { id: string; display_name: string }): Promise<Profile> {
    const { data, error } = await supabase
      .from("profiles")
      .upsert(profile, { onConflict: "id" })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async listByIds(ids: string[]): Promise<Profile[]> {
    if (ids.length === 0) return [];
    const { data, error } = await supabase.from("profiles").select("*").in("id", ids);
    if (error) throw error;
    return data ?? [];
  },
};
