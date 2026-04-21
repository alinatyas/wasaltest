import { useNavigate } from "react-router-dom";
import { ImageIcon, Tag } from "lucide-react";
import {
  CATEGORY_LABELS,
  formatPrice,
  type ListingWithExtras,
} from "@/services/marketplace";
import { resolveVisibleIdentity } from "@/features/members/utils/visibility";
import { toMarketplaceDetail } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";

interface ListingCardProps {
  listing: ListingWithExtras;
}

const ListingCard = ({ listing }: ListingCardProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const identity = resolveVisibleIdentity(listing.seller, user?.id);
  const isSold = listing.status === "sold";

  return (
    <button
      onClick={() => navigate(toMarketplaceDetail(listing.id))}
      className="w-full text-left bg-card border border-border rounded-2xl shadow-sm overflow-hidden active:scale-[0.99] transition-transform"
    >
      <div className="relative aspect-[4/3] bg-muted flex items-center justify-center">
        {listing.cover_url ? (
          <img
            src={listing.cover_url}
            alt={listing.title}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <ImageIcon size={32} className="text-muted-foreground/60" />
        )}
        {isSold && (
          <div className="absolute inset-0 bg-background/60 flex items-center justify-center">
            <span className="bg-foreground text-background text-xs font-bold px-3 py-1 rounded-full">
              SOLD
            </span>
          </div>
        )}
        <span className="absolute top-2 left-2 bg-background/90 text-foreground text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
          <Tag size={10} /> {CATEGORY_LABELS[listing.category]}
        </span>
      </div>
      <div className="p-3 space-y-1">
        <p className="text-sm font-semibold line-clamp-1">{listing.title}</p>
        <p className="text-base font-bold text-primary">
          {formatPrice(listing.price_cents, listing.currency)}
          {listing.negotiable && (
            <span className="text-[10px] font-medium text-muted-foreground ml-1.5">
              · negotiable
            </span>
          )}
        </p>
        {listing.description && (
          <p className="text-xs text-muted-foreground line-clamp-2">{listing.description}</p>
        )}
        <p className="text-[10px] text-muted-foreground pt-1">
          {identity.display_name} · {new Date(listing.created_at).toLocaleDateString()}
        </p>
      </div>
    </button>
  );
};

export default ListingCard;
