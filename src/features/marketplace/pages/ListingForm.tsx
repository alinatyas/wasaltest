import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Camera, Trash2, X } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import {
  CATEGORY_LABELS,
  MARKETPLACE_LIMITS,
  marketplaceService,
  type MarketplaceCategory,
  type MarketplaceCurrency,
  type MarketplaceImage,
  type MarketplaceImageWithUrl,
} from "@/services/marketplace";
import { ROUTES, toMarketplaceDetail } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";

const CATEGORIES: MarketplaceCategory[] = [
  "vehicles",
  "real_estate",
  "land",
  "furniture",
  "electronics",
  "other",
];
const CURRENCIES: MarketplaceCurrency[] = ["AED", "USD", "EUR", "SAR"];

interface PendingImage {
  file: File;
  preview: string;
}

const isMarketplaceCurrency = (value: string): value is MarketplaceCurrency =>
  (CURRENCIES as readonly string[]).includes(value);

const validatePendingImage = (file: File) => {
  if (!(MARKETPLACE_LIMITS.allowedImageTypes as readonly string[]).includes(file.type)) {
    throw new Error("Unsupported image type. Use JPG, PNG, or WEBP.");
  }
  if (file.size > MARKETPLACE_LIMITS.imageMaxBytes) {
    throw new Error("Image too large. Max 10 MB.");
  }
};

const ListingForm = () => {
  const navigate = useNavigate();
  const { id: editId } = useParams<{ id?: string }>();
  const isEditMode = Boolean(editId);
  const { user } = useAuth();
  const { wasal } = useActiveWasal();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<MarketplaceCategory | "">("");
  const [priceText, setPriceText] = useState("");
  const [currency, setCurrency] = useState<MarketplaceCurrency>("AED");
  const [negotiable, setNegotiable] = useState(false);
  const [description, setDescription] = useState("");
  const [locationText, setLocationText] = useState("");
  const [crossPostFeed, setCrossPostFeed] = useState(false);

  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [existingImages, setExistingImages] = useState<MarketplaceImageWithUrl[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Load existing listing for edit
  useEffect(() => {
    if (!isEditMode || !editId) return;
    let cancelled = false;
    marketplaceService
      .getById(editId)
      .then((data) => {
        if (cancelled || !data) return;
        setTitle(data.title);
        setCategory(data.category);
        setPriceText((data.price_cents / 100).toString());
        setCurrency(data.currency);
        setNegotiable(data.negotiable);
        setDescription(data.description ?? "");
        setLocationText(data.location_text ?? "");
        setExistingImages(data.images);
      })
      .catch((e) => {
        const message = e instanceof Error ? e.message : "Couldn't load listing";
        toast({
          title: "Couldn't load listing",
          description: message,
          variant: "destructive",
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isEditMode, editId]);

  // Cleanup object URLs
  useEffect(() => {
    return () => {
      pendingImages.forEach((p) => URL.revokeObjectURL(p.preview));
    };
  }, [pendingImages]);

  const totalImageCount = existingImages.length + pendingImages.length;

  const priceCents = useMemo(() => {
    const n = Number(priceText);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.round(n * 100);
  }, [priceText]);

  const canSubmit =
    !!user &&
    !!wasal &&
    !!category &&
    title.trim().length >= 2 &&
    priceCents !== null &&
    !submitting;

  const onPickFiles = (files: FileList | null) => {
    if (!files) return;
    const remaining = MARKETPLACE_LIMITS.maxImages - totalImageCount;
    if (remaining <= 0) {
      toast({
        title: "Image limit reached",
        description: `Max ${MARKETPLACE_LIMITS.maxImages} images per listing.`,
        variant: "destructive",
      });
      return;
    }
    const next: PendingImage[] = [];
    for (const file of Array.from(files).slice(0, remaining)) {
      try {
        validatePendingImage(file);
        next.push({ file, preview: URL.createObjectURL(file) });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Couldn't add image";
        toast({ title: "Couldn't add image", description: message, variant: "destructive" });
      }
    }
    setPendingImages((prev) => [...prev, ...next]);
  };

  const removePending = (idx: number) => {
    setPendingImages((prev) => {
      const copy = [...prev];
      const removed = copy.splice(idx, 1)[0];
      if (removed) URL.revokeObjectURL(removed.preview);
      return copy;
    });
  };

  const removeExisting = async (img: MarketplaceImage) => {
    try {
      await marketplaceService.removeImage(img);
      setExistingImages((prev) => prev.filter((i) => i.id !== img.id));
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't remove image";
      toast({
        title: "Couldn't remove image",
        description: message,
        variant: "destructive",
      });
    }
  };

  const handleSubmit = async () => {
    if (!canSubmit || !user || !wasal || !category || priceCents === null) return;
    setSubmitting(true);
    const uploadedImages: MarketplaceImage[] = [];
    try {
      let listingId: string;

      if (isEditMode && editId) {
        await marketplaceService.update(editId, {
          title: title.trim(),
          category,
          price_cents: priceCents,
          currency,
          negotiable,
          description: description.trim() || null,
          location_text: locationText.trim() || null,
        });
        listingId = editId;
      } else {
        const created = await marketplaceService.create({
          wasal_id: wasal.id,
          seller_id: user.id,
          title: title.trim(),
          category,
          price_cents: priceCents,
          currency,
          negotiable,
          description: description.trim() || null,
          location_text: locationText.trim() || null,
        });
        listingId = created.id;
      }

      // Upload pending images sequentially to keep `ord` correct
      const startOrd = existingImages.length;
      for (let i = 0; i < pendingImages.length; i += 1) {
        const uploaded = await marketplaceService.uploadImage({
          wasalId: wasal.id,
          sellerId: user.id,
          listingId,
          file: pendingImages[i].file,
          ord: startOrd + i,
        });
        uploadedImages.push(uploaded);
      }

      // TODO(sql-batch): implement marketplace-to-feed cross-posting through the final SQL-backed contract.
      void crossPostFeed;

      toast({
        title: isEditMode ? "Listing updated" : "Listing published",
      });
      navigate(toMarketplaceDetail(listingId));
    } catch (e) {
      // Best-effort cleanup for images uploaded before a later submit step failed.
      // Existing edit images are only removed through the explicit remove action.
      await Promise.all(uploadedImages.map((image) => marketplaceService.removeImage(image).catch(() => undefined)));
      const message = e instanceof Error ? e.message : "Couldn't save listing";
      toast({
        title: "Couldn't save listing",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setSubmitting(false);
    }
  };

  if (loadingDetail) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Edit listing" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          Loading…
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title={isEditMode ? "Edit listing" : "New listing"} showBack />
      <div className="flex-1 overflow-y-auto px-5 pt-5 pb-8 space-y-5 scrollbar-hide">
        {/* Images */}
        <div>
          <label className="text-sm font-medium block mb-2">
            Photos <span className="text-muted-foreground font-normal">({totalImageCount}/{MARKETPLACE_LIMITS.maxImages})</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {existingImages.map((img) => (
              <div
                key={img.id}
                className="relative aspect-square bg-muted rounded-xl overflow-hidden border border-border"
              >
                {img.signed_url && (
                  <img src={img.signed_url} alt="" className="w-full h-full object-cover" />
                )}
                <button
                  type="button"
                  onClick={() => removeExisting(img)}
                  className="absolute top-1 right-1 w-6 h-6 bg-background/90 rounded-full flex items-center justify-center"
                  aria-label="Remove image"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            {pendingImages.map((p, i) => (
              <div
                key={i}
                className="relative aspect-square bg-muted rounded-xl overflow-hidden border border-border"
              >
                <img src={p.preview} alt="" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => removePending(i)}
                  className="absolute top-1 right-1 w-6 h-6 bg-background/90 rounded-full flex items-center justify-center"
                  aria-label="Remove image"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            {totalImageCount < MARKETPLACE_LIMITS.maxImages && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="aspect-square rounded-xl border-2 border-dashed border-border bg-card flex flex-col items-center justify-center gap-1 text-muted-foreground active:scale-95 transition-transform"
              >
                <Camera size={20} />
                <span className="text-[10px] font-medium">Add</span>
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              onPickFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <p className="text-[10px] text-muted-foreground mt-2">
            JPG/PNG/WEBP, max 10 MB each. First photo is the cover.
          </p>
        </div>

        {/* Title */}
        <div>
          <label className="text-sm font-medium block mb-1.5">Title</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What are you selling?"
            className="rounded-xl h-12"
            maxLength={120}
          />
        </div>

        {/* Category */}
        <div>
          <label className="text-sm font-medium block mb-1.5">Category</label>
          <div className="grid grid-cols-3 gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`p-2.5 rounded-xl border text-xs font-medium ${
                  category === c
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground"
                }`}
              >
                {CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>

        {/* Price + currency */}
        <div className="grid grid-cols-[1fr_5rem] gap-2">
          <div>
            <label className="text-sm font-medium block mb-1.5">Price</label>
            <Input
              inputMode="decimal"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="0"
              className="rounded-xl h-12"
            />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1.5">Ccy</label>
            <select
              value={currency}
              onChange={(e) => {
                if (isMarketplaceCurrency(e.target.value)) setCurrency(e.target.value);
              }}
              className="w-full h-12 rounded-xl border border-input bg-background px-3 text-sm"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Negotiable */}
        <div className="flex items-center justify-between bg-card border border-border rounded-xl p-3">
          <div>
            <Label htmlFor="negotiable" className="text-sm font-medium">Price negotiable</Label>
            <p className="text-[11px] text-muted-foreground">Buyers can make an offer.</p>
          </div>
          <Switch id="negotiable" checked={negotiable} onCheckedChange={setNegotiable} />
        </div>

        {/* Description */}
        <div>
          <label className="text-sm font-medium block mb-1.5">Description (optional)</label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Condition, dimensions, why you're selling…"
            className="rounded-xl min-h-[110px]"
            maxLength={2000}
          />
        </div>

        {/* Location */}
        <div>
          <label className="text-sm font-medium block mb-1.5">Pickup location (optional)</label>
          <Input
            value={locationText}
            onChange={(e) => setLocationText(e.target.value)}
            placeholder="e.g. Block 3, near the mosque"
            className="rounded-xl h-11"
            maxLength={120}
          />
        </div>

        {/* Cross-post (create only) */}
        {!isEditMode && (
          <div className="flex items-center justify-between bg-accent/5 border border-accent/30 rounded-xl p-3">
            <div>
              <Label htmlFor="crosspost" className="text-sm font-medium">Share to community feed</Label>
              <p className="text-[11px] text-muted-foreground">
                Posts a short pointer in the feed. Listing details stay in the marketplace.
              </p>
            </div>
            <Switch id="crosspost" checked={crossPostFeed} onCheckedChange={setCrossPostFeed} />
          </div>
        )}

        <Button
          onClick={handleSubmit}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={!canSubmit}
        >
          {submitting ? (isEditMode ? "Saving…" : "Publishing…") : isEditMode ? "Save changes" : "Publish listing"}
        </Button>

        {isEditMode && (
          <button
            type="button"
            onClick={() => navigate(ROUTES.marketplace)}
            className="w-full text-xs text-muted-foreground py-2 flex items-center justify-center gap-1"
          >
            <Trash2 size={12} /> Cancel
          </button>
        )}
      </div>
    </div>
  );
};

export default ListingForm;
