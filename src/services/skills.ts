import { supabase } from "@/lib/supabase";
import type { Skill } from "@/shared/types/database";

/**
 * Reusable skills catalog. Curated server-side (read-only for clients).
 * Used by ProfilePage (skill picker) and MembersPage (filter chips).
 */
export const skillsService = {
  async list(): Promise<Skill[]> {
    const { data, error } = await supabase
      .from("skills_catalog")
      .select("*")
      .order("category", { ascending: true, nullsFirst: false })
      .order("name", { ascending: true });
    if (error) throw error;
    return (data ?? []) as Skill[];
  },
};
