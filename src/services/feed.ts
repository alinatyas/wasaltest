import { supabase } from "@/lib/supabase";
import type { FeedComment, FeedPost, Profile } from "@/shared/types/database";

export interface FeedPostWithAuthor extends FeedPost {
  author: Pick<Profile, "id" | "display_name" | "avatar_url"> | null;
  comment_count?: number;
}

export interface FeedCommentWithAuthor extends FeedComment {
  author: Pick<Profile, "id" | "display_name" | "avatar_url"> | null;
}

export const feedService = {
  /**
   * Returns posts for a Wasal, sorted: pinned first, then newest. Includes
   * a comment_count per post (best-effort; falls back to 0 if the count
   * query fails — never blocks the feed).
   */
  async list(wasalId: string): Promise<FeedPostWithAuthor[]> {
    const { data, error } = await supabase
      .from("feed_posts")
      .select("*, author:profiles!feed_posts_author_id_fkey(id,display_name,avatar_url)")
      .eq("wasal_id", wasalId)
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    const posts = (data ?? []) as unknown as FeedPostWithAuthor[];
    if (posts.length === 0) return posts;

    // Fetch comment counts in a single query.
    const ids = posts.map((p) => p.id);
    const { data: counts } = await supabase
      .from("feed_comments")
      .select("post_id")
      .in("post_id", ids);
    const countByPost = new Map<string, number>();
    for (const row of counts ?? []) {
      countByPost.set(row.post_id, (countByPost.get(row.post_id) ?? 0) + 1);
    }
    return posts.map((p) => ({ ...p, comment_count: countByPost.get(p.id) ?? 0 }));
  },

  async getPost(postId: string): Promise<FeedPostWithAuthor | null> {
    const { data, error } = await supabase
      .from("feed_posts")
      .select("*, author:profiles!feed_posts_author_id_fkey(id,display_name,avatar_url)")
      .eq("id", postId)
      .maybeSingle();
    if (error) throw error;
    return (data ?? null) as unknown as FeedPostWithAuthor | null;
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

  /** Gathering-point / scheduling update. Admin only (enforced by RLS). */
  async createUpdate(input: {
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
        type: "update",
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

  /** Admin only (RLS enforces). */
  async setPinned(postId: string, pinned: boolean): Promise<void> {
    const { error } = await supabase
      .from("feed_posts")
      .update({ pinned })
      .eq("id", postId);
    if (error) throw error;
  },

  /** Admin or original question author (RLS enforces). */
  async deletePost(postId: string): Promise<void> {
    const { error } = await supabase.from("feed_posts").delete().eq("id", postId);
    if (error) throw error;
  },

  // ---------- Comments ------------------------------------------------

  async listComments(postId: string): Promise<FeedCommentWithAuthor[]> {
    const { data, error } = await supabase
      .from("feed_comments")
      .select("*, author:profiles!feed_comments_author_id_fkey(id,display_name,avatar_url)")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as unknown as FeedCommentWithAuthor[];
  },

  async addComment(input: {
    post_id: string;
    author_id: string;
    body: string;
  }): Promise<FeedComment> {
    const { data, error } = await supabase
      .from("feed_comments")
      .insert(input)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteComment(commentId: string): Promise<void> {
    const { error } = await supabase.from("feed_comments").delete().eq("id", commentId);
    if (error) throw error;
  },
};
