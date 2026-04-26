import { supabase } from "@/lib/supabase";
import type { FeedComment, FeedPost, Profile } from "@/shared/types/database";

export interface FeedPostWithAuthor extends FeedPost {
  author: Pick<Profile, "id" | "display_name" | "avatar_url"> | null;
  comment_count?: number;
}

export interface FeedCommentWithAuthor extends FeedComment {
  author: Pick<Profile, "id" | "display_name" | "avatar_url"> | null;
}

type AuthorLite = Pick<Profile, "id" | "display_name" | "avatar_url">;

export interface FeedPageOptions {
  before?: Pick<FeedPost, "created_at" | "id">;
  pageSize?: number;
}

export const FEED_PAGE_SIZE = 20;
export const FEED_HARD_CAP = 100;

/**
 * Fetch profiles for the given user ids in a single query.
 * Returns a Map keyed by user id. Missing profiles map to null on the caller.
 */
async function fetchAuthors(ids: string[]): Promise<Map<string, AuthorLite>> {
  const map = new Map<string, AuthorLite>();
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return map;
  const { data, error } = await supabase
    .from("profiles")
    .select("id,display_name,avatar_url")
    .in("id", unique);
  if (error) throw error;
  for (const p of data ?? []) map.set(p.id, p as AuthorLite);
  return map;
}

export const feedService = {
  /**
   * Returns posts for a Wasal, sorted: pinned first, then newest. Includes
   * a comment_count per post (best-effort; falls back to 0 if the count
   * query fails — never blocks the feed).
   *
   * NOTE: We deliberately do NOT use a PostgREST embed (`author:profiles!fk`)
   * because the FK from feed_posts.author_id to public.profiles may be missing
   * in some environments, which causes the entire feed to 400. We fetch
   * authors in a second query and stitch them client-side.
   */
  async list(wasalId: string, options: FeedPageOptions = {}): Promise<FeedPostWithAuthor[]> {
    let query = supabase
      .from("feed_posts")
      .select("*")
      .eq("wasal_id", wasalId)
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(Math.min(options.pageSize ?? FEED_PAGE_SIZE, FEED_HARD_CAP));

    if (options.before) {
      query = query.or(`created_at.lt.${options.before.created_at},and(created_at.eq.${options.before.created_at},id.lt.${options.before.id})`);
    }

    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []) as FeedPost[];
    if (rows.length === 0) return [];

    const authors = await fetchAuthors(rows.map((r) => r.author_id).filter(Boolean) as string[]);

    // Best-effort comment counts in a single query.
    const ids = rows.map((p) => p.id);
    const countByPost = new Map<string, number>();
    try {
      const { data: counts } = await supabase
        .from("feed_comments")
        .select("post_id")
        .in("post_id", ids);
      for (const row of counts ?? []) {
        countByPost.set(row.post_id, (countByPost.get(row.post_id) ?? 0) + 1);
      }
    } catch {
      // ignore — comment counts are non-critical
    }

    return rows.map((p) => ({
      ...p,
      author: (p.author_id && authors.get(p.author_id)) || null,
      comment_count: countByPost.get(p.id) ?? 0,
    }));
  },

  async getPost(postId: string): Promise<FeedPostWithAuthor | null> {
    const { data, error } = await supabase
      .from("feed_posts")
      .select("*")
      .eq("id", postId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const post = data as FeedPost;
    const authors = post.author_id ? await fetchAuthors([post.author_id]) : new Map();
    return { ...post, author: (post.author_id && authors.get(post.author_id)) || null };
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
      .select("*")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    const rows = (data ?? []) as FeedComment[];
    if (rows.length === 0) return [];
    const authors = await fetchAuthors(rows.map((r) => r.author_id).filter(Boolean) as string[]);
    return rows.map((c) => ({
      ...c,
      author: (c.author_id && authors.get(c.author_id)) || null,
    }));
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
