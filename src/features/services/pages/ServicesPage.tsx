import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  AlertTriangle,
  Gift,
  ArrowDownToLine,
  ArrowUpFromLine,
  MessageCircle,
  CheckCircle2,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { ROUTES, toChatThread } from "@/shared/constants/routes";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { useAuth } from "@/features/auth/AuthProvider";
import {
  servicePostsService,
  type ServicePostWithAuthor,
  type ServicePostType,
} from "@/services/servicePosts";
import { messagesService } from "@/services/messages";
import { useToast } from "@/hooks/use-toast";

type FilterKey = "all" | ServicePostType;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "help_request", label: "Help" },
  { key: "giveaway", label: "Giveaways" },
  { key: "lend", label: "Lend" },
  { key: "borrow", label: "Borrow" },
];

const TYPE_META: Record<
  ServicePostType,
  { label: string; icon: LucideIcon; tone: string }
> = {
  help_request: { label: "Help Request",      icon: AlertTriangle,    tone: "bg-destructive/10 text-destructive" },
  giveaway:     { label: "Giveaway",          icon: Gift,             tone: "bg-primary/10 text-primary" },
  lend:         { label: "Available to Lend", icon: ArrowUpFromLine,  tone: "bg-accent/15 text-accent" },
  borrow:       { label: "Looking to Borrow", icon: ArrowDownToLine,  tone: "bg-secondary text-secondary-foreground" },
};

const formatDate = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  const diffH = (now.getTime() - d.getTime()) / 36e5;
  if (diffH < 1) return "just now";
  if (diffH < 24) return `${Math.floor(diffH)}h ago`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7) return `${diffD}d ago`;
  return d.toLocaleDateString();
};

const ServicesPage = () => {
  const navigate = useNavigate();
  const { wasal } = useActiveWasal();
  const { user } = useAuth();
  const { toast } = useToast();

  const [filter, setFilter] = useState<FilterKey>("all");
  const [posts, setPosts] = useState<ServicePostWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    if (!wasal) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await servicePostsService.list(wasal.id);
      if (isMountedRef.current) setPosts(rows);
    } catch (e) {
      if (isMountedRef.current) {
        const message = e instanceof Error ? e.message : "Couldn't load posts.";
        setError(message);
        setPosts([]);
        toast({ title: "Couldn't load posts", description: message, variant: "destructive" });
      }
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [toast, wasal]);

  useEffect(() => {
    if (!wasal) {
      setPosts([]);
      setLoading(false);
      return;
    }
    void reload();
  }, [wasal, reload]);

  const filtered = useMemo(() => {
    if (filter === "all") return posts;
    return posts.filter((p) => p.type === filter);
  }, [posts, filter]);

  const handleRespond = async (post: ServicePostWithAuthor) => {
    if (!wasal || !user || !post.author) return;
    if (post.author.id === user.id) return;
    if (actingId) return;
    setActingId(post.id);
    try {
      const convId = await messagesService.openConversation(wasal.id, post.author.id);
      const greeting = `Re: ${post.title}\n\nHi! I'm reaching out about your post.`;
      try {
        await messagesService.send(convId, user.id, greeting);
      } catch {
        // non-fatal: conversation still opens
      }
      navigate(toChatThread(convId));
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't open chat";
      toast({
        title: "Couldn't open chat",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setActingId(null);
    }
  };

  const handleFulfill = async (post: ServicePostWithAuthor) => {
    if (actingId) return;
    setActingId(post.id);
    try {
      await servicePostsService.setStatus(post.id, "fulfilled");
      await reload();
      toast({ title: "Marked as fulfilled" });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't update post";
      toast({
        title: "Couldn't update post",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setActingId(null);
    }
  };

  const handleDelete = async (post: ServicePostWithAuthor) => {
    if (actingId) return;
    if (!confirm("Delete this post?")) return;
    setActingId(post.id);
    try {
      await servicePostsService.remove(post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      toast({ title: "Post deleted" });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't delete";
      toast({
        title: "Couldn't delete",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setActingId(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader
        title="Services & Mutual Aid"
        showBack
        rightAction={
          <button
            onClick={() => navigate(ROUTES.createService)}
            aria-label="Create service post"
          >
            <Plus size={20} />
          </button>
        }
      />

      <div className="px-4 pt-3 flex gap-2 overflow-x-auto scrollbar-hide">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
              filter === f.key
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-4 pt-3 space-y-3 scrollbar-hide pb-4">
        {loading && (
          <p className="text-sm text-muted-foreground py-6 text-center">Loading…</p>
        )}

        {!loading && error && (
          <div className="py-10 text-center">
            <p className="text-sm text-destructive">Couldn't load posts.</p>
            <p className="text-xs text-muted-foreground mt-2 break-words">{error}</p>
            <button type="button" onClick={reload} className="mt-3 text-xs font-medium text-primary">
              Retry
            </button>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">
              {posts.length === 0
                ? "No posts yet. Be the first to ask for help or share something!"
                : "No posts match this filter."}
            </p>
            <button
              onClick={() => navigate(ROUTES.createService)}
              className="mt-3 inline-flex items-center gap-1 text-xs text-primary font-medium"
            >
              <Plus size={12} /> Create a post
            </button>
          </div>
        )}

        {!loading &&
          !error &&
          filtered.map((p) => {
            const meta = TYPE_META[p.type];
            const Icon = meta.icon;
            const isMine = p.created_by === user?.id;
            const isOpen = p.status === "open";
            const isUrgent = p.urgency === "urgent";
            const busy = actingId === p.id;
            return (
              <div
                key={p.id}
                className="bg-card rounded-xl p-4 shadow-sm border border-border"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${meta.tone}`}
                  >
                    <Icon size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h3 className="text-sm font-bold text-foreground">{p.title}</h3>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-secondary text-secondary-foreground">
                        {meta.label}
                      </span>
                      {isUrgent && isOpen && (
                        <span className="text-[10px] bg-destructive/10 text-destructive px-2 py-0.5 rounded-full font-medium">
                          Urgent
                        </span>
                      )}
                      {!isOpen && (
                        <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full font-medium">
                          {p.status === "fulfilled" ? "Fulfilled" : "Closed"}
                        </span>
                      )}
                    </div>
                    {p.description && (
                      <p className="text-xs text-muted-foreground mb-2 whitespace-pre-wrap">
                        {p.description}
                      </p>
                    )}
                    {(p.category || p.location_note) && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {p.category && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground">
                            #{p.category}
                          </span>
                        )}
                        {p.location_note && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground">
                            📍 {p.location_note}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-[10px] text-muted-foreground">
                      {p.author?.display_name ?? "Member"} · {formatDate(p.created_at)}
                    </p>

                    <div className="flex flex-wrap gap-2 mt-3">
                      {!isMine && isOpen && (
                        <button
                          onClick={() => handleRespond(p)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-3 py-1.5 rounded-full bg-primary text-primary-foreground disabled:opacity-50"
                        >
                          <MessageCircle size={12} /> Respond
                        </button>
                      )}
                      {isMine && isOpen && (
                        <button
                          onClick={() => handleFulfill(p)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-3 py-1.5 rounded-full bg-accent text-accent-foreground disabled:opacity-50"
                        >
                          <CheckCircle2 size={12} /> Mark fulfilled
                        </button>
                      )}
                      {isMine && (
                        <button
                          onClick={() => handleDelete(p)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground disabled:opacity-50"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      <BottomNav />
    </div>
  );
};

export default ServicesPage;
