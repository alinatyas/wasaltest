import { z } from "zod";
import type { DirectMessage, Profile } from "@/shared/types/database";
import type { MarketplaceListing } from "@/services/marketplace";

export class SupabaseValidationError extends Error {
  constructor(entity: string) {
    super(`${entity} data was incomplete.`);
    this.name = "SupabaseValidationError";
  }
}

export const profileSchema = z.object({
  id: z.string(),
  display_name: z.string(),
  account_type: z.enum(["individual", "family"]),
  avatar_url: z.string().nullable(),
  street_label: z.string().nullable(),
  zone_label: z.string().nullable(),
  skills: z.array(z.string()),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  bio: z.string().nullable(),
  approx_lat: z.number().nullable(),
  approx_lng: z.number().nullable(),
  is_location_visible: z.boolean(),
  is_name_visible: z.boolean(),
  is_avatar_visible: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
}).required();

export const directMessageSchema = z.object({
  id: z.string(),
  conversation_id: z.string(),
  sender_id: z.string(),
  body: z.string(),
  created_at: z.string(),
}).required();

export const activeMembershipSchema = z.object({
  status: z.enum(["pending", "approved", "declined", "removed"]),
});

export const marketplaceListingSchema = z.object({
  id: z.string(),
  wasal_id: z.string(),
  seller_id: z.string(),
  title: z.string(),
  category: z.enum(["vehicles", "real_estate", "land", "furniture", "electronics", "other"]),
  price_cents: z.number(),
  currency: z.enum(["AED", "USD", "EUR", "SAR"]),
  negotiable: z.boolean(),
  description: z.string().nullable(),
  location_text: z.string().nullable(),
  status: z.enum(["active", "sold", "deleted"]),
  created_at: z.string(),
  updated_at: z.string(),
}).required();

export const validateSupabaseRow = <T>(entity: string, schema: z.ZodType<T>, value: unknown): T => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new SupabaseValidationError(entity);
  return parsed.data;
};

export const validateProfile = (value: unknown): Profile => validateSupabaseRow("Profile", profileSchema, value) as Profile;
export const validateDirectMessage = (value: unknown): DirectMessage =>
  validateSupabaseRow("Direct message", directMessageSchema, value) as DirectMessage;
export const validateMarketplaceListing = (value: unknown): MarketplaceListing =>
  validateSupabaseRow("Marketplace listing", marketplaceListingSchema, value) as MarketplaceListing;