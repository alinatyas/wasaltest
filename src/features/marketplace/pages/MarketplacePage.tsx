import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, ShoppingBag, Store } from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import {
  CATEGORY_LABELS,
  marketplaceService,
  type ListingWithExtras,
  type MarketplaceCategory,
} from "@/services/marketplace";
import { ROUTES } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";
import ListingCard from "@/features/marketplace/components/ListingCard";
import { supabase } from "@/lib/supabase";

const ALL = "all" as const;
type Filter = MarketplaceCategory | typeof ALL;

const CATEGORY_OPTIONS: Filter[] = [
  ALL,
  "vehicles",
  "real_estate",
  "land",
  "furniture",
  "electronics",
  "other",
];

const sortListings = (rows: ListingWithExtras[]) =>
  [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));

const isMarketplacePayload = (value: unknown): value is { id: string; category?: MarketplaceCategory; status?: string } => {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === "string";
};

const MarketplacePage = () => {
  const navigate = useNavigate();
  const { wasal, loading: wasalLoading } = useActiveWasal();
  const [filter, setFilter] = useState<Filter>(ALL);
  const [listings, setListings] = useState<ListingWithExtras[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadListings = useCallback(async () => {
    if (!wasal) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await marketplaceService.list(wasal.id, filter === ALL ? {} : { category: filter });
      if (isMountedRef.current) setListings(rows);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't load marketplace";
      if (isMountedRef.current) setError(message);
      toast({ title: "Couldn't load marketplace", description: message, variant: "destructive" });
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [filter, wasal]);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  useEffect(() => {
    if (!wasal) return;
    let cancelled = false;
    const channel = supabase
      .channel(`marketplace:${wasal.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketplace_listings", filter: `wasal_id=eq.${wasal.id}` },
        async (payload) => {
          if (payload.eventType === "DELETE" && isMarketplacePayload(payload.old)) {
            const oldRow = payload.old;
            setListings((prev) => prev.filter((listing) => listing.id !== oldRow.id));
            return;
          }
          if (!isMarketplacePayload(payload.new)) return;
          const row = payload.new;
          if (row.status === "deleted" || (filter !== ALL && row.category !== filter)) {
            setListings((prev) => prev.filter((listing) => listing.id !== row.id));
            return;
          }
          try {
            const latest = await marketplaceService.getById(row.id);
            if (cancelled || !latest || latest.status === "deleted" || (filter !== ALL && latest.category !== filter)) return;
            const normalized: ListingWithExtras = {
              ...latest,
              seller: latest.seller,
              cover_url: latest.images[0]?.signed_url ?? null,
              image_count: latest.images.length,
            };
            setListings((prev) => {
              const byId = new Map(prev.map((listing) => [listing.id, listing]));
              byId.set(normalized.id, normalized);
              return sortListings(Array.from(byId.values()));
            });
          } catch (e) {
            const message = e instanceof Error ? e.message : "Couldn't update marketplace";
            if (!cancelled) toast({ title: "Couldn't update marketplace", description: message, variant: "destructive" });
          }
        },
      )
      .subscribe();
    return () => { cancelled = true; void supabase.removeChannel(channel); };
  }, [filter, wasal]);

  const isEmpty = useMemo(() => !loading && !error && listings.length === 0, [error, loading, listings]);

  if (!wasalLoading && !wasal) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Marketplace" />
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
          <Store size={36} className="text-primary mb-3" />
          <p className="text-sm font-semibold">Join a community first</p>
          <p className="text-xs text-muted-foreground mt-1">
            The marketplace is scoped to your Wasal.
          </p>
        </div>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader
        title="Marketplace"
        showBack
        rightAction={
          <button
            onClick={() => navigate(ROUTES.marketplaceCreate)}
            className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-sm"
            aria-label="Create listing"
          >
            <Plus size={18} />
          </button>
        }
      />

      <div className="px-4 pt-3 pb-2 border-b border-border bg-card">
        <p className="text-[11px] text-muted-foreground mb-2">
          Listings from neighbors in <span className="font-medium text-foreground">{wasal?.name}</span>
        </p>
        <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-1 px-1">
          {CATEGORY_OPTIONS.map((c) => {
            const active = c === filter;
            return (
              <button
                key={c}
                onClick={() => setFilter(c)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border"
                }`}
              >
                {c === ALL ? "All" : CATEGORY_LABELS[c]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 scrollbar-hide">
        {loading && (
          <p className="text-xs text-muted-foreground py-10 text-center">Loading listings…</p>
        )}
        {!loading && error && (
          <div className="py-16 text-center">
            <ShoppingBag size={36} className="text-muted-foreground mx-auto mb-2" />
            <p className="text-sm font-semibold text-destructive">Couldn't load listings</p>
            <p className="text-xs text-muted-foreground mt-1 mb-5 break-words">{error}</p>
            <button
              onClick={() => void loadListings()}
              className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
            >
              Retry
            </button>
          </div>
        )}
        {isEmpty && (
          <div className="py-16 text-center">
            <ShoppingBag size={36} className="text-muted-foreground mx-auto mb-2" />
            <p className="text-sm font-semibold">No listings yet</p>
            <p className="text-xs text-muted-foreground mt-1 mb-5">
              Be the first to share something with your neighbors.
            </p>
            <button
              onClick={() => navigate(ROUTES.marketplaceCreate)}
              className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
            >
              List an item
            </button>
          </div>
        )}
        {!loading && listings.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {listings.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default MarketplacePage;
