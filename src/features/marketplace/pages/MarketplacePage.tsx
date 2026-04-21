import { useEffect, useMemo, useState } from "react";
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

const MarketplacePage = () => {
  const navigate = useNavigate();
  const { wasal, loading: wasalLoading } = useActiveWasal();
  const [filter, setFilter] = useState<Filter>(ALL);
  const [listings, setListings] = useState<ListingWithExtras[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!wasal) return;
    let cancelled = false;
    setLoading(true);
    marketplaceService
      .list(wasal.id, filter === ALL ? {} : { category: filter })
      .then((rows) => {
        if (!cancelled) setListings(rows);
      })
      .catch((e) => {
        if (!cancelled) {
          toast({
            title: "Couldn't load marketplace",
            description: (e as Error).message,
            variant: "destructive",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [wasal, filter]);

  const isEmpty = useMemo(() => !loading && listings.length === 0, [loading, listings]);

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
