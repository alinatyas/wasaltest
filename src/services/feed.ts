import { supabase } from "@/lib/supabase";
import type { FeedPost, Profile } from "@/shared/types/database";

export interface FeedPostWithAuthor extends FeedPost {
  author: Pick<Profile, "id" | "display_name" | "avatar_url"> | null;
}

export const feedService = {
  async list(wasalId: string): Promise<FeedPostWithAuthor[]> {
    const { data, error } = await supabase
      .from("feed_posts")
      .select("*, author:profiles!feed_posts_author_id_fkey(id,display_name,avatar_url)")
      .eq("wasal_id", wasalId)
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as FeedPostWithAuthor[];
  },

  async createAnnouncement(input: {
    wasal_id: string;
    author_id: string;
    title: string;
    body: string;
    pinned?: boolean;
  }): Promise<FeedPost> {
    const { data, error } = await supabase
      .from("feed_posts")
      .insert({
        wasal_id: input.wasal_id,
        author_id: input.author_id,
        type: "announcement",
        title: input.title,
        body: input.body,
        pinned: input.pinned ?? false,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  /** Public community question — any approved member can post. */
  async askQuestion(input: {
    wasal_id: string;
    author_id: string;
    title?: string;
    body: string;
  }): Promise<FeedPost> {
    const { data, error } = await supabase
      .from("feed_posts")
      .insert({
        wasal_id: input.wasal_id,
        author_id: input.author_id,
        type: "question",
        title: input.title?.trim() || null,
        body: input.body,
        pinned: false,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  },
};
