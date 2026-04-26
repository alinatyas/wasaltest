import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Send, Pin, PinOff, Trash2, HelpCircle, Megaphone, Calendar, Sparkles } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService } from "@/services/memberships";
import {
  feedService,
  type FeedCommentWithAuthor,
  type FeedPostWithAuthor,
} from "@/services/feed";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";
import type { FeedComment, FeedPostType, WasalMembership } from "@/shared/types/database";

const isFeedComment = (value: unknown): value is FeedComment => {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.post_id === "string" &&
    typeof row.author_id === "string" &&
    typeof row.body === "string" &&
    typeof row.created_at === "string"
  );
};

const TYPE_META: Record<FeedPostType, { label: string; icon: typeof Megaphone; classes: string }> = {
  announcement: { label: "Announcement", icon: Megaphone, classes: "bg-primary/15 text-primary" },
  update: { label: "Update", icon: Calendar, classes: "bg-secondary text-foreground" },
  welcome: { label: "Welcome", icon: Sparkles, classes: "bg-accent/20 text-accent-foreground" },
  question: { label: "Question", icon: HelpCircle, classes: "bg-accent text-accent-foreground" },
  system: { label: "System", icon: Sparkles, classes: "bg-muted text-muted-foreground" },
};

const FeedPostDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();

  const [post, setPost] = useState<FeedPostWithAuthor | null>(null);
  const [comments, setComments] = useState<FeedCommentWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [membership, setMembership] = useState<WasalMembership | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Initial load
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    Promise.all([feedService.getPost(id), feedService.listComments(id)])
      .then(([p, c]) => {
        if (cancelled) return;
        setPost(p);
        setComments(c);
      })
      .catch((e) => {
        if (!cancelled) {
          const message = e instanceof Error ? e.message : "Couldn't load post";
          setLoadError(message);
          toast({ title: "Couldn't load post", description: message, variant: "destructive" });
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  // Membership for admin actions
  useEffect(() => {
    if (!wasal || !user) return;
    void membershipsService.getMyMembership(wasal.id, user.id).then(setMembership);
  }, [wasal, user]);

  // Realtime new comments
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`feed_comments:${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "feed_comments", filter: `post_id=eq.${id}` },
        (payload) => {
          if (payload.eventType === "DELETE" && isFeedComment(payload.old)) {
            const removed = payload.old;
            setComments((prev) => prev.filter((c) => c.id !== removed.id));
            return;
          }
          if (!isFeedComment(payload.new)) return;
          void feedService.listComments(id).then((rows) => {
            setComments((prev) => {
              const byId = new Map(prev.map((c) => [c.id, c]));
              for (const row of rows) byId.set(row.id, row);
              return Array.from(byId.values()).sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
            });
          }).catch((error: unknown) => {
            const message = error instanceof Error ? error.message : "Couldn't update replies";
            toast({ title: "Couldn't update replies", description: message, variant: "destructive" });
          });
        },
      )
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [comments]);

  const isAdmin = membership?.role === "main_admin" || membership?.role === "deputy_admin";
  const canDeletePost = isAdmin || (post?.author_id === user?.id && post?.type === "question");

  const handleSend = async () => {
    const text = input.trim();
    if (!text || !id || !user) return;
    setSending(true);
    setInput("");
    try {
      await feedService.addComment({ post_id: id, author_id: user.id, body: text });
    } catch (e) {
      setInput(text);
      toast({ title: "Couldn't send", description: (e as Error).message, variant: "destructive" });
    } finally { setSending(false); }
  };

  const togglePin = async () => {
    if (!post) return;
    try {
      await feedService.setPinned(post.id, !post.pinned);
      setPost({ ...post, pinned: !post.pinned });
      toast({ title: post.pinned ? "Unpinned" : "Pinned to top" });
    } catch (e) {
      toast({ title: "Couldn't update", description: (e as Error).message, variant: "destructive" });
    }
  };

  const removePost = async () => {
    if (!post) return;
    if (!window.confirm("Delete this post? This cannot be undone.")) return;
    try {
      await feedService.deletePost(post.id);
      toast({ title: "Post deleted" });
      navigate(-1);
    } catch (e) {
      toast({ title: "Couldn't delete", description: (e as Error).message, variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Post" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Post" showBack />
        <div className="flex-1 flex flex-col items-center justify-center gap-2 px-8 text-center text-sm text-muted-foreground">
          <p className="text-destructive">Couldn't load post.</p>
          <button type="button" onClick={() => window.location.reload()} className="text-xs font-medium text-primary">
            Retry
          </button>
        </div>
      </div>
    );
  }
  if (!post) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Post" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Post not found.</div>
      </div>
    );
  }

  const meta = TYPE_META[post.type] ?? TYPE_META.announcement;
  const TypeIcon = meta.icon;

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Post" showBack />

      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-hide">
        {/* Post card */}
        <article className="mx-4 mt-4 bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 ${meta.classes}`}>
              <TypeIcon size={10} /> {meta.label}
            </span>
            {post.pinned && (
              <span className="text-[10px] bg-accent/20 text-accent px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                <Pin size={10} /> Pinned
              </span>
            )}
          </div>
          {post.title && <h1 className="text-base font-bold text-foreground">{post.title}</h1>}
          <p className="text-sm text-foreground/90 mt-1 whitespace-pre-line">{post.body}</p>
          <p className="text-[11px] text-muted-foreground mt-3">
            {post.author?.display_name ?? "Member"} · {new Date(post.created_at).toLocaleString()}
          </p>

          {(isAdmin || canDeletePost) && (
            <div className="flex gap-2 mt-3 pt-3 border-t border-border">
              {isAdmin && (
                <button
                  onClick={togglePin}
                  className="flex-1 h-9 rounded-lg border border-border text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  {post.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                  {post.pinned ? "Unpin" : "Pin to top"}
                </button>
              )}
              {canDeletePost && (
                <button
                  onClick={removePost}
                  className="flex-1 h-9 rounded-lg bg-destructive/10 text-destructive text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Trash2 size={14} /> Delete
                </button>
              )}
            </div>
          )}
        </article>

        {/* Comments */}
        <div className="mx-4 mt-4 mb-3">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
            {comments.length === 0 ? "No replies yet" : `${comments.length} ${comments.length === 1 ? "reply" : "replies"}`}
          </h3>
          <div className="space-y-2">
            {comments.map((c) => {
              const mine = c.author_id === user?.id;
              return (
                <div key={c.id} className="bg-card rounded-xl border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground">{c.author?.display_name ?? "Member"}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(c.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                  <p className="text-sm text-foreground/90 mt-1 whitespace-pre-line">{c.body}</p>
                  {(mine || isAdmin) && (
                    <button
                      onClick={async () => {
                        try {
                          await feedService.deleteComment(c.id);
                          setComments((prev) => prev.filter((x) => x.id !== c.id));
                        } catch (e) {
                          toast({ title: "Couldn't delete", description: (e as Error).message, variant: "destructive" });
                        }
                      }}
                      className="text-[10px] text-muted-foreground mt-1 hover:text-destructive"
                    >
                      Delete
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Composer */}
      {membership?.status === "approved" ? (
        <div className="p-3 border-t border-border flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder={post.type === "welcome" ? "Send a greeting..." : "Write a reply..."}
            className="flex-1 h-10 px-4 rounded-full bg-secondary text-sm outline-none"
            disabled={sending}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || sending}
            className="w-10 h-10 bg-primary rounded-full flex items-center justify-center disabled:opacity-50"
            aria-label="Send reply"
          >
            <Send size={16} className="text-primary-foreground" />
          </button>
        </div>
      ) : (
        <div className="p-3 border-t border-border text-center text-xs text-muted-foreground">
          Only approved members can reply.
        </div>
      )}
    </div>
  );
};

export default FeedPostDetail;
