import { supabase } from "@/lib/supabase";
import { profilesService } from "@/services/profiles";
import type { Profile } from "@/shared/types/database";
import { validateMarketplaceListing } from "@/services/schemas/supabaseSchemas";

// ---------- Types -----------------------------------------------------

export type MarketplaceCategory =
  | "vehicles"
  | "real_estate"
  | "land"
  | "furniture"
  | "electronics"
  | "other";

export type MarketplaceStatus = "active" | "sold" | "deleted";
export type MarketplaceCurrency = "AED" | "USD" | "EUR" | "SAR";

export interface MarketplaceListing {
  id: string;
  wasal_id: string;
  seller_id: string;
  title: string;
  category: MarketplaceCategory;
  price_cents: number;
  currency: MarketplaceCurrency;
  negotiable: boolean;
  description: string | null;
  location_text: string | null;
  status: MarketplaceStatus;
  created_at: string;
  updated_at: string;
}

export interface MarketplaceImage {
  id: string;
  listing_id: string;
  storage_path: string;
  ord: number;
  created_at: string;
}

export interface MarketplaceImageWithUrl extends MarketplaceImage {
  signed_url: string | null;
}

export interface ListingWithExtras extends MarketplaceListing {
  seller: Pick<Profile, "id" | "display_name" | "avatar_url" | "is_name_visible" | "is_avatar_visible"> | null;
  cover_url: string | null;
  image_count: number;
}

export interface ListingDetail extends MarketplaceListing {
  seller: Profile | null;
  images: MarketplaceImageWithUrl[];
}

// ---------- Constants -------------------------------------------------

export const MARKETPLACE_LIMITS = {
  maxImages: 5,
  imageMaxBytes: 10 * 1024 * 1024,
  allowedImageTypes: ["image/jpeg", "image/png", "image/webp"] as const,
} as const;

export const CATEGORY_LABELS: Record<MarketplaceCategory, string> = {
  vehicles: "Vehicles",
  real_estate: "Real Estate",
  land: "Land",
  furniture: "Furniture",
  electronics: "Electronics",
  other: "Other",
};

const BUCKET = "marketplace-media";
const SIGNED_URL_TTL = 60 * 60; // 1h
export const MARKETPLACE_PAGE_SIZE = 20;
export const MARKETPLACE_HARD_CAP = 100;

export interface MarketplacePageOptions {
  category?: MarketplaceCategory;
  status?: MarketplaceStatus;
  before?: Pick<MarketplaceListing, "created_at" | "id">;
  pageSize?: number;
}

// ---------- Helpers ---------------------------------------------------

const extFromFile = (file: File): string => {
  const dot = file.name.lastIndexOf(".");
  if (dot >= 0 && dot < file.name.length - 1) return file.name.slice(dot + 1).toLowerCase();
  if (file.type.includes("/")) return file.type.split("/")[1].toLowerCase();
  return "jpg";
};

const validateImage = (file: File) => {
  if (!(MARKETPLACE_LIMITS.allowedImageTypes as readonly string[]).includes(file.type)) {
    throw new Error("Unsupported image type. Use JPG, PNG, or WEBP.");
  }
  if (file.size > MARKETPLACE_LIMITS.imageMaxBytes) {
    throw new Error("Image too large. Max 10 MB.");
  }
};

const marketplaceError = (error: { message?: string } | null, fallback: string) => {
  if (!error) return new Error(fallback);
  if (error.message?.includes("Could not find") || error.message?.includes("schema cache")) {
    return new Error("Marketplace is not ready in this environment yet.");
  }
  if (error.message?.includes("row-level security") || error.message?.includes("permission denied")) {
    return new Error("You don't have permission to update this listing.");
  }
  return new Error(error.message || fallback);
};

const isMarketplaceListing = (value: unknown): value is MarketplaceListing => {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.wasal_id === "string" &&
    typeof row.seller_id === "string" &&
    typeof row.title === "string" &&
    typeof row.category === "string" &&
    typeof row.price_cents === "number" &&
    typeof row.currency === "string" &&
    typeof row.negotiable === "boolean" &&
    typeof row.status === "string" &&
    typeof row.created_at === "string"
  );
};

const isMarketplaceImage = (value: unknown): value is MarketplaceImage => {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === "string" && typeof row.listing_id === "string" && typeof row.storage_path === "string" && typeof row.ord === "number";
};

const sign = async (path: string): Promise<string | null> => {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_TTL);
  if (error) {
    console.warn(`[marketplace.sign] couldn't sign "${path}":`, error.message);
    return null;
  }
  return data?.signedUrl ?? null;
};

export const formatPrice = (cents: number, currency: MarketplaceCurrency): string => {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
};

// ---------- Service ---------------------------------------------------

export const marketplaceService = {
  /**
   * Browse listings in a Wasal. Defaults to active only.
   * Returns each listing with seller info + first image as cover.
   */
  async list(
    wasalId: string,
    opts: MarketplacePageOptions = {},
  ): Promise<ListingWithExtras[]> {
    let q = supabase
      .from("marketplace_listings")
      .select("*")
      .eq("wasal_id", wasalId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(Math.min(opts.pageSize ?? MARKETPLACE_PAGE_SIZE, MARKETPLACE_HARD_CAP));

    q = q.eq("status", opts.status ?? "active");
    if (opts.category) q = q.eq("category", opts.category);
    if (opts.before) {
      q = q.or(`created_at.lt.${opts.before.created_at},and(created_at.eq.${opts.before.created_at},id.lt.${opts.before.id})`);
    }

    const { data, error } = await q;
    if (error) throw marketplaceError(error, "Couldn't load marketplace listings.");
    const rows = (data ?? []).filter(isMarketplaceListing).map(validateMarketplaceListing);
    if (rows.length === 0) return [];

    // Sellers
    const sellerIds = Array.from(new Set(rows.map((r) => r.seller_id)));
    const sellers = await profilesService.listByIds(sellerIds);
    const sellerById = new Map(sellers.map((p) => [p.id, p]));

    // Images for these listings (only first per listing needed for the card,
    // but we fetch all and pick lowest `ord` to keep one round-trip).
    const ids = rows.map((r) => r.id);
    const { data: imgs, error: imgError } = await supabase
      .from("marketplace_images")
      .select("*")
      .in("listing_id", ids)
      .order("ord", { ascending: true });
    if (imgError) throw marketplaceError(imgError, "Couldn't load listing images.");

    const firstByListing = new Map<string, MarketplaceImage>();
    const countByListing = new Map<string, number>();
    for (const img of (imgs ?? []).filter(isMarketplaceImage)) {
      countByListing.set(img.listing_id, (countByListing.get(img.listing_id) ?? 0) + 1);
      if (!firstByListing.has(img.listing_id)) firstByListing.set(img.listing_id, img);
    }

    // Sign cover URLs in parallel
    const coverEntries = await Promise.all(
      Array.from(firstByListing.entries()).map(async ([listingId, img]) => [
        listingId,
        await sign(img.storage_path),
      ] as const),
    );
    const coverByListing = new Map(coverEntries);

    return rows.map((r) => {
      const s = sellerById.get(r.seller_id);
      return {
        ...r,
        seller: s
          ? {
              id: s.id,
              display_name: s.display_name,
              avatar_url: s.avatar_url,
              is_name_visible: s.is_name_visible,
              is_avatar_visible: s.is_avatar_visible,
            }
          : null,
        cover_url: coverByListing.get(r.id) ?? null,
        image_count: countByListing.get(r.id) ?? 0,
      };
    });
  },

  /** Listings created by a given user across the active Wasal. */
  async listMine(wasalId: string, sellerId: string): Promise<MarketplaceListing[]> {
    const { data, error } = await supabase
      .from("marketplace_listings")
      .select("*")
      .eq("wasal_id", wasalId)
      .eq("seller_id", sellerId)
      .neq("status", "deleted")
      .order("created_at", { ascending: false });
    if (error) throw marketplaceError(error, "Couldn't load your listings.");
    return (data ?? []).filter(isMarketplaceListing).map(validateMarketplaceListing);
  },

  /** Full detail incl. all images (signed URLs) and full seller profile. */
  async getById(id: string): Promise<ListingDetail | null> {
    const { data, error } = await supabase
      .from("marketplace_listings")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw marketplaceError(error, "Couldn't load listing.");
    if (!data) return null;
    if (!isMarketplaceListing(data)) throw new Error("Listing data was incomplete.");
    const listing = validateMarketplaceListing(data);

    const [seller, imagesRes] = await Promise.all([
      profilesService.getById(listing.seller_id),
      supabase
        .from("marketplace_images")
        .select("*")
        .eq("listing_id", id)
        .order("ord", { ascending: true }),
    ]);

    if (imagesRes.error) throw marketplaceError(imagesRes.error, "Couldn't load listing images.");
    const rawImages = (imagesRes.data ?? []).filter(isMarketplaceImage);
    const images: MarketplaceImageWithUrl[] = await Promise.all(
      rawImages.map(async (img) => ({ ...img, signed_url: await sign(img.storage_path) })),
    );

    return { ...listing, seller, images };
  },

  /** Create a listing row (without images). */
  async create(input: {
    wasal_id: string;
    seller_id: string;
    title: string;
    category: MarketplaceCategory;
    price_cents: number;
    currency: MarketplaceCurrency;
    negotiable: boolean;
    description?: string | null;
    location_text?: string | null;
  }): Promise<MarketplaceListing> {
    const { data, error } = await supabase
      .from("marketplace_listings")
      .insert({
        wasal_id: input.wasal_id,
        seller_id: input.seller_id,
        title: input.title.trim(),
        category: input.category,
        price_cents: input.price_cents,
        currency: input.currency,
        negotiable: input.negotiable,
        description: input.description?.trim() || null,
        location_text: input.location_text?.trim() || null,
      })
      .select()
      .single();
    if (error) throw marketplaceError(error, "Couldn't create listing.");
    if (!isMarketplaceListing(data)) throw new Error("Created listing data was incomplete.");
    const listing = validateMarketplaceListing(data);

    try {
      const { error: crossPostError } = await supabase.rpc("cross_post_to_feed", { p_listing_id: listing.id });
      if (crossPostError) throw crossPostError;
    } catch {
      // Cross-posting is best-effort; listing creation should still succeed.
    }

    return listing;
  },

  async update(
    id: string,
    patch: Partial<
      Pick<
        MarketplaceListing,
        | "title"
        | "category"
        | "price_cents"
        | "currency"
        | "negotiable"
        | "description"
        | "location_text"
      >
    >,
  ): Promise<void> {
    const { error } = await supabase.from("marketplace_listings").update(patch).eq("id", id);
    if (error) throw marketplaceError(error, "Couldn't update listing.");
  },

  async setStatus(id: string, status: MarketplaceStatus): Promise<void> {
    const { error } = await supabase
      .from("marketplace_listings")
      .update({ status })
      .eq("id", id);
    if (error) throw marketplaceError(error, "Couldn't update listing status.");
  },

  /** Soft-delete: status -> 'deleted'. Hidden from members; seller still sees in own list. */
  async softDelete(id: string): Promise<void> {
    return this.setStatus(id, "deleted");
  },

  // ---------- Images ----------

  /**
   * Upload one image and insert the row. Path:
   *   {wasal_id}/{seller_id}/{listing_id}/{uuid}.{ext}
   * Throws on quota / RLS errors. Rolls back the storage object on insert failure.
   */
  async uploadImage(input: {
    wasalId: string;
    sellerId: string;
    listingId: string;
    file: File;
    ord: number;
  }): Promise<MarketplaceImage> {
    const { wasalId, sellerId, listingId, file, ord } = input;
    validateImage(file);

    const path = `${wasalId}/${sellerId}/${listingId}/${crypto.randomUUID()}.${extFromFile(file)}`;
    const { error: upErr } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, {
        contentType: file.type || undefined,
        cacheControl: "3600",
        upsert: false,
      });
    if (upErr) throw marketplaceError(upErr, "Couldn't upload listing image.");

    const { data, error } = await supabase
      .from("marketplace_images")
      .insert({ listing_id: listingId, storage_path: path, ord })
      .select()
      .single();

    if (error) {
      await supabase.storage.from(BUCKET).remove([path]).catch(() => undefined);
      if (error.message?.includes("marketplace_image_cap_exceeded")) {
        throw new Error(`Each listing can have at most ${MARKETPLACE_LIMITS.maxImages} images.`);
      }
      throw marketplaceError(error, "Couldn't save listing image.");
    }
    if (!isMarketplaceImage(data)) throw new Error("Uploaded image data was incomplete.");
    return data;
  },

  async removeImage(image: Pick<MarketplaceImage, "id" | "storage_path">): Promise<void> {
    await supabase.storage.from(BUCKET).remove([image.storage_path]).catch(() => undefined);
    const { error } = await supabase.from("marketplace_images").delete().eq("id", image.id);
    if (error) throw marketplaceError(error, "Couldn't remove listing image.");
  },
};
