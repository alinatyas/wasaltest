import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Heart, Megaphone, MapPin, Shield, MessageCircle,
  HelpCircle, Calendar, HandHeart, Image, Store,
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
import HomeHeader from "@/features/home/components/HomeHeader";
import QuickAction from "@/features/home/components/QuickAction";
import MosqueQuickRow from "@/features/home/components/MosqueQuickRow";
import FeedPostCard from "@/features/home/components/FeedPostCard";
import { toast } from "@/hooks/use-toast";
import type { FeedPost, WasalMembership } from "@/shared/types/database";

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
            {posts.map((p) => (
              <FeedPostCard key={p.id} post={p} onClick={() => navigate(toFeedPost(p.id))} />
            ))}
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
};

export default HomePage;
