import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell, Settings, Heart, Megaphone, MapPin, Shield, MessageCircle,
  HelpCircle, Calendar, Sparkles, Pin, MessageSquare, Moon, HandHeart, Image,
  Store,
} from "lucide-react";
import { BottomNav } from "@/shared/components/layout";
import { ROUTES, toFeedPost } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useProfile } from "@/features/auth/hooks/useProfile";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { feedService, type FeedPostWithAuthor } from "@/services/feed";
import { membershipsService } from "@/services/memberships";
import { supabase } from "@/lib/supabase";
import PrayerCard from "@/features/mosque/components/PrayerCard";
import { mosqueService } from "@/services/mosque";
import { toast } from "@/hooks/use-toast";
import { toChatThread } from "@/shared/constants/routes";
import type { FeedPost, FeedPostType, WasalMembership } from "@/shared/types/database";

const isFeedPost = (value: unknown): value is FeedPost => {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.wasal_id === "string" &&
    typeof row.author_id === "string" &&
    typeof row.body === "string" &&
    typeof row.created_at === "string"
  );
};

const sortFeedPosts = (rows: FeedPostWithAuthor[]) =>
  [...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));

const TYPE_META: Record<FeedPostType, { label: string; icon: typeof Megaphone; classes: string; cardClasses: string }> = {
  announcement: {
    label: "Announcement",
    icon: Megaphone,
    classes: "bg-primary/15 text-primary",
    cardClasses: "bg-primary/5 border-primary/30",
  },
  update: {
    label: "Update",
    icon: Calendar,
    classes: "bg-secondary text-foreground",
    cardClasses: "bg-card border-border",
  },
  welcome: {
    label: "New member",
    icon: Sparkles,
    classes: "bg-accent/20 text-accent-foreground",
    cardClasses: "bg-accent/5 border-accent/30",
  },
  question: {
    label: "Question",
    icon: HelpCircle,
    classes: "bg-accent text-accent-foreground",
    cardClasses: "bg-accent/5 border-accent/30",
  },
  system: {
    label: "System",
    icon: Sparkles,
    classes: "bg-muted text-muted-foreground",
    cardClasses: "bg-card border-border",
  },
};

const HomePage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { profile } = useProfile();
  const { wasal, loading: wasalLoading, setActive } = useActiveWasal();
  const [posts, setPosts] = useState<FeedPostWithAuthor[]>([]);
  const [membership, setMembership] = useState<WasalMembership | null>(null);
  const [membershipChecked, setMembershipChecked] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Load membership + posts
  useEffect(() => {
    if (!wasal || !user) return;
    let cancelled = false;
    setMembershipChecked(false);
    setLoadError(null);
    void (async () => {
      try {
        const [m, p] = await Promise.all([
          membershipsService.getMyMembership(wasal.id, user.id),
          feedService.list(wasal.id),
        ]);
        if (cancelled) return;
        setMembership(m);
        setPosts(p);
      } catch (error) {
        if (!cancelled) {
          const message = error instanceof Error ? error.message : "Couldn't load home data";
          setLoadError(message);
          toast({ title: "Couldn't load home", description: message, variant: "destructive" });
        }
      } finally {
        if (!cancelled) setMembershipChecked(true);
      }
    })();
    return () => { cancelled = true; };
  }, [wasal, user]);

  // G1 — Access guard: if user isn't an approved member of the active Wasal,
  // clear it and route them back to discovery.
  useEffect(() => {
    if (!membershipChecked || !wasal || loadError) return;
    if (!membership || membership.status !== "approved") {
      setActive(null);
      navigate(ROUTES.findWasal, { replace: true });
    }
  }, [membershipChecked, membership, wasal, loadError, setActive, navigate]);

  // Realtime: refresh on any change to feed_posts in this Wasal.
  useEffect(() => {
    if (!wasal) return;
    let cancelled = false;
    const channel = supabase
      .channel(`feed:${wasal.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "feed_posts", filter: `wasal_id=eq.${wasal.id}` },
        async (payload) => {
          if (payload.eventType === "DELETE" && isFeedPost(payload.old)) {
            const removed = payload.old;
            setPosts((prev) => prev.filter((p) => p.id !== removed.id));
            return;
          }
          if (!isFeedPost(payload.new)) return;
          try {
            const post = await feedService.getPost(payload.new.id);
            if (cancelled || !post) return;
            setPosts((prev) => {
              const byId = new Map(prev.map((p) => [p.id, p]));
              byId.set(post.id, post);
              return sortFeedPosts(Array.from(byId.values()));
            });
          } catch (error) {
            if (!cancelled) {
              const message = error instanceof Error ? error.message : "Couldn't update feed";
              toast({ title: "Couldn't update feed", description: message, variant: "destructive" });
            }
          }
        },
      )
      .subscribe();
    return () => { cancelled = true; void supabase.removeChannel(channel); };
  }, [wasal]);

  // No wasal yet → guide them
  if (!wasalLoading && !wasal) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
          <MapPin size={40} className="text-primary mb-3" />
          <h2 className="text-lg font-bold">No community yet</h2>
          <p className="text-sm text-muted-foreground mt-1 mb-6">Join an existing Wasal or create one.</p>
          <button
            onClick={() => navigate(ROUTES.findWasal)}
            className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold mb-2"
          >
            Find a Wasal
          </button>
          <button
            onClick={() => navigate(ROUTES.createWasal)}
            className="w-full py-3 rounded-xl border border-border font-semibold"
          >
            Create New Wasal
          </button>
        </div>
        <BottomNav />
      </div>
    );
  }

  // While we verify membership, render a minimal loader instead of Home chrome.
  if (wasal && !loadError && (!membershipChecked || !membership || membership.status !== "approved")) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  const isAdmin = membership?.role === "main_admin" || membership?.role === "deputy_admin";

  return (
    <div className="flex flex-col h-full bg-background">
      <HomeHeader title={wasal?.name ?? "Loading…"} greetingName={profile?.display_name} />

      <div className="flex-1 overflow-y-auto scrollbar-hide pb-2">
        <div className="mx-4 mt-4 grid grid-cols-5 gap-2">
          <QuickAction icon={MessageCircle} label="Chats" onClick={() => navigate(ROUTES.chat)} />
          <QuickAction icon={MapPin} label="Discover" onClick={() => navigate(ROUTES.geoDiscovery)} />
          <QuickAction icon={HandHeart} label="Services" onClick={() => navigate(ROUTES.services)} />
          <QuickAction icon={Image} label="Media" onClick={() => navigate(ROUTES.media)} />
          {isAdmin
            ? <QuickAction icon={Shield} label="Admin" onClick={() => navigate(ROUTES.admin)} />
            : <QuickAction icon={Heart} label="Welfare" onClick={() => navigate(ROUTES.welfare)} />}
        </div>

        {wasal?.gathering_point_type === "mosque" && (
          <>
            <PrayerCard wasal={wasal} />
            <MosqueQuickRow wasalId={wasal.id} />
          </>
        )}

        {isAdmin && (
          <div className="mx-4 mt-4 grid grid-cols-2 gap-2">
            <button
              onClick={() => navigate(ROUTES.adminAnnounce)}
              className="flex items-center gap-2 p-3 rounded-xl border border-dashed border-primary/50 text-primary text-xs font-medium"
            >
              <Megaphone size={14} /> Announcement
            </button>
            <button
              onClick={() => navigate(ROUTES.adminUpdate)}
              className="flex items-center gap-2 p-3 rounded-xl border border-dashed border-primary/50 text-primary text-xs font-medium"
            >
              <Calendar size={14} /> Post update
            </button>
          </div>
        )}

        <button
          onClick={() => navigate(ROUTES.marketplace)}
          className="mx-4 mt-3 w-[calc(100%-2rem)] flex items-center gap-3 p-3 rounded-xl border border-dashed border-primary/50 text-primary text-sm bg-primary/5"
        >
          <Store size={16} className="text-primary" />
          <div className="flex-1 text-left">
            <p className="font-semibold">Neighborhood Marketplace</p>
            <p className="text-[11px] text-muted-foreground font-normal">
              Buy & sell with verified neighbors
            </p>
          </div>
        </button>

        <button
          onClick={() => navigate(ROUTES.askQuestion)}
          className="mx-4 mt-3 w-[calc(100%-2rem)] flex items-center gap-3 p-3 rounded-xl border border-dashed border-accent/60 text-accent-foreground text-sm bg-accent/5"
        >
          <HelpCircle size={16} className="text-accent" /> Ask the community a question
        </button>

        <div className="mx-4 mt-4">
          <h3 className="text-sm font-semibold mb-3 text-foreground">📢 Community Feed</h3>
          {loadError && (
            <div className="py-6 text-center">
              <p className="text-xs text-destructive">Couldn't load feed.</p>
              <button type="button" onClick={() => window.location.reload()} className="mt-2 text-xs font-medium text-primary">
                Retry
              </button>
            </div>
          )}
          {!loadError && posts.length === 0 && (
            <p className="text-xs text-muted-foreground py-6 text-center">No posts yet. Stay tuned!</p>
          )}
          <div className="space-y-3">
            {posts.map((p) => {
              const meta = TYPE_META[p.type] ?? TYPE_META.announcement;
              const TypeIcon = meta.icon;
              return (
                <article
                  key={p.id}
                  onClick={() => navigate(toFeedPost(p.id))}
                  className={`rounded-xl p-4 shadow-sm border cursor-pointer active:scale-[0.99] transition-transform ${meta.cardClasses}`}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 ${meta.classes}`}>
                      <TypeIcon size={10} /> {meta.label}
                    </span>
                    {p.pinned && (
                      <span className="text-[10px] bg-accent/20 text-accent px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                        <Pin size={10} /> Pinned
                      </span>
                    )}
                  </div>
                  {p.title && <h4 className="text-sm font-semibold text-foreground mt-1.5">{p.title}</h4>}
                  <p className="text-xs text-foreground/90 mt-1 whitespace-pre-line line-clamp-4">{p.body}</p>
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-[10px] text-muted-foreground">
                      {p.author?.display_name ?? "Member"} · {new Date(p.created_at).toLocaleDateString()}
                    </p>
                    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <MessageSquare size={10} /> {p.comment_count ?? 0}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
};

const HomeHeader = ({ title, greetingName }: { title: string; greetingName?: string }) => (
  <div className="bg-primary px-4 py-3 flex items-center justify-between">
    <div>
      <p className="text-primary-foreground/70 text-xs">
        Assalamu Alaikum {greetingName ? `, ${greetingName.split(" ")[0]}` : ""} 👋
      </p>
      <h1 className="text-primary-foreground font-bold text-base">{title}</h1>
    </div>
    <div className="flex gap-2">
      <button className="w-9 h-9 bg-primary-foreground/10 rounded-full flex items-center justify-center" aria-label="Notifications">
        <Bell size={18} className="text-primary-foreground" />
      </button>
      <button className="w-9 h-9 bg-primary-foreground/10 rounded-full flex items-center justify-center" aria-label="Settings">
        <Settings size={18} className="text-primary-foreground" />
      </button>
    </div>
  </div>
);

const QuickAction = ({
  icon: Icon, label, onClick,
}: { icon: typeof Bell; label: string; onClick: () => void }) => (
  <button
    onClick={onClick}
    className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-card border border-border shadow-sm active:scale-95 transition-transform"
  >
    <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-primary/10 text-primary">
      <Icon size={20} />
    </div>
    <span className="text-[10px] font-medium text-foreground">{label}</span>
  </button>
);

/**
 * Mosque-only secondary row: Ask the Imam (private DM) + Mosque schedule.
 * Visible only when the active wasal is a mosque (gated by the parent).
 */
const MosqueQuickRow = ({ wasalId }: { wasalId: string }) => {
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);

  const askImam = async () => {
    setOpening(true);
    try {
      const conv = await mosqueService.askImam(wasalId);
      navigate(toChatThread(conv));
    } catch (e) {
      toast({
        title: "Couldn't open Ask the Imam",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="mx-4 mt-3 grid grid-cols-2 gap-2">
      <button
        onClick={askImam}
        disabled={opening}
        className="flex items-center gap-2 p-3 rounded-xl border border-dashed border-primary/50 text-primary text-xs font-medium disabled:opacity-60"
      >
        <Moon size={14} /> {opening ? "Opening…" : "Ask the Imam"}
      </button>
      <button
        onClick={() => navigate("/mosque/schedule")}
        className="flex items-center gap-2 p-3 rounded-xl border border-dashed border-primary/50 text-primary text-xs font-medium"
      >
        <Calendar size={14} /> Mosque Schedule
      </button>
    </div>
  );
};

export default HomePage;
