import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  CheckCircle2, ChevronLeft, ChevronRight, MapPin, MessageCircle,
  MoreVertical, Pencil, ShieldCheck, Tag, Trash2,
} from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import {
  CATEGORY_LABELS,
  formatPrice,
  marketplaceService,
  type ListingDetail,
} from "@/services/marketplace";
import { messagesService } from "@/services/messages";
import { resolveVisibleIdentity } from "@/features/members/utils/visibility";
import {
  ROUTES,
  toChatThread,
  toMarketplaceEdit,
} from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";

const ListingDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();

  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [imgIndex, setImgIndex] = useState(0);
  const [opening, setOpening] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await marketplaceService.getById(id);
      if (isMountedRef.current) setListing(data);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't load listing";
      if (isMountedRef.current) setLoadError(message);
      toast({
        title: "Couldn't load listing",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const isOwner = !!user && !!listing && user.id === listing.seller_id;
  const sellerIdentity = resolveVisibleIdentity(listing?.seller ?? null, user?.id);

  const handleMessageSeller = async () => {
    if (!user || !listing || !wasal) return;
    if (isOwner) return;
    if (!listing.seller) {
      toast({ title: "Seller unavailable", description: "This seller can no longer be contacted.", variant: "destructive" });
      return;
    }
    if (opening) return;
    setOpening(true);
    try {
      const conv = await messagesService.openConversation(listing.wasal_id, listing.seller_id);
      // Pre-fill nothing here — the user types their offer in the chat.
      // We could prefix with the listing title later if desired.
      navigate(toChatThread(conv));
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't open chat";
      toast({
        title: "Couldn't open chat",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setOpening(false);
    }
  };

  const handleMarkSold = async () => {
    if (!listing) return;
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await marketplaceService.setStatus(listing.id, listing.status === "sold" ? "active" : "sold");
      await reload();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't update status";
      toast({
        title: "Couldn't update status",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setActionBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!listing) return;
    if (!window.confirm("Delete this listing? It will no longer be visible to neighbors.")) return;
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await marketplaceService.softDelete(listing.id);
      toast({ title: "Listing removed" });
      navigate(ROUTES.marketplace);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't delete";
      toast({
        title: "Couldn't delete",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setActionBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Listing" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          Loading…
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Listing" showBack />
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
          <p className="text-sm font-semibold text-destructive">Couldn't load listing</p>
          <p className="text-xs text-muted-foreground mt-1 break-words">{loadError}</p>
          <Button onClick={() => void reload()} className="mt-5 rounded-xl">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Listing" showBack />
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
          <p className="text-sm font-semibold">Listing not found</p>
          <p className="text-xs text-muted-foreground mt-1">It may have been removed.</p>
          <Button onClick={() => navigate(ROUTES.marketplace)} className="mt-5 rounded-xl">
            Back to marketplace
          </Button>
        </div>
      </div>
    );
  }

  const images = listing.images;
  const currentImage = images[imgIndex];

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader
        title="Listing"
        showBack
        rightAction={
          isOwner ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center"
                  aria-label="More actions"
                >
                  <MoreVertical size={18} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => navigate(toMarketplaceEdit(listing.id))}>
                  <Pencil size={14} className="mr-2" /> Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleMarkSold}>
                  <CheckCircle2 size={14} className="mr-2" />
                  {listing.status === "sold" ? "Mark as available" : "Mark as sold"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleDelete} className="text-destructive">
                  <Trash2 size={14} className="mr-2" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : undefined
        }
      />

      <div className="flex-1 overflow-y-auto pb-28 scrollbar-hide">
        {/* Gallery */}
        <div className="relative aspect-square bg-muted">
          {currentImage?.signed_url ? (
            <img
              src={currentImage.signed_url}
              alt={listing.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">
              No photo
            </div>
          )}
          {listing.status === "sold" && (
            <div className="absolute inset-0 bg-background/50 flex items-center justify-center pointer-events-none">
              <span className="bg-foreground text-background text-sm font-bold px-4 py-1.5 rounded-full">
                SOLD
              </span>
            </div>
          )}
          {images.length > 1 && (
            <>
              <button
                onClick={() => setImgIndex((i) => (i - 1 + images.length) % images.length)}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-background/80 flex items-center justify-center"
                aria-label="Previous photo"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() => setImgIndex((i) => (i + 1) % images.length)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-background/80 flex items-center justify-center"
                aria-label="Next photo"
              >
                <ChevronRight size={16} />
              </button>
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                {images.map((_, i) => (
                  <span
                    key={i}
                    className={`w-1.5 h-1.5 rounded-full ${
                      i === imgIndex ? "bg-background" : "bg-background/50"
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Info */}
        <div className="px-5 pt-4 space-y-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span className="text-[10px] bg-primary/10 text-primary font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                <Tag size={10} /> {CATEGORY_LABELS[listing.category]}
              </span>
              {listing.negotiable && (
                <span className="text-[10px] bg-accent/15 text-accent-foreground font-medium px-2 py-0.5 rounded-full">
                  Negotiable
                </span>
              )}
            </div>
            <h1 className="text-lg font-bold leading-tight">{listing.title}</h1>
            <p className="text-2xl font-bold text-primary mt-1">
              {formatPrice(listing.price_cents, listing.currency)}
            </p>
          </div>

          {listing.description && (
            <p className="text-sm text-foreground/90 whitespace-pre-line leading-relaxed">
              {listing.description}
            </p>
          )}

          {listing.location_text && (
            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              <MapPin size={14} className="text-primary flex-shrink-0 mt-0.5" />
              <span>{listing.location_text}</span>
            </div>
          )}

          {/* Seller */}
          <div className="bg-card border border-border rounded-2xl p-4">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-2">Seller</p>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-semibold text-sm flex-shrink-0">
                {sellerIdentity.avatar_url ? (
                  <img
                    src={sellerIdentity.avatar_url}
                    alt=""
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  sellerIdentity.initials
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{sellerIdentity.display_name}</p>
                <p className="text-[11px] text-primary font-medium flex items-center gap-1">
                  <ShieldCheck size={10} /> Verified neighbor
                </p>
              </div>
            </div>
          </div>

          <p className="text-[10px] text-muted-foreground text-center">
            Posted {new Date(listing.created_at).toLocaleDateString()} · Visible only to members of {wasal?.name ?? "this Wasal"}
          </p>
        </div>
      </div>

      {/* Sticky action bar */}
      <div className="absolute bottom-0 left-0 right-0 bg-background border-t border-border p-4">
        {isOwner ? (
          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={() => navigate(toMarketplaceEdit(listing.id))}
              variant="outline"
              className="rounded-xl h-12 font-semibold"
            >
              <Pencil size={14} className="mr-2" /> Edit
            </Button>
            <Button
              onClick={handleMarkSold}
              disabled={actionBusy}
              className="rounded-xl h-12 font-semibold"
            >
              <CheckCircle2 size={14} className="mr-2" />
              {listing.status === "sold" ? "Mark available" : "Mark sold"}
            </Button>
          </div>
        ) : (
          <Button
            onClick={handleMessageSeller}
            disabled={opening || listing.status !== "active"}
            className="w-full rounded-xl h-12 font-semibold text-base"
          >
            <MessageCircle size={16} className="mr-2" />
            {opening
              ? "Opening chat…"
              : listing.status === "sold"
              ? "Sold"
              : "Message seller"}
          </Button>
        )}
      </div>
    </div>
  );
};

export default ListingDetailPage;
