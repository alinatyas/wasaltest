import { supabase } from "@/lib/supabase";
import { profilesService } from "@/services/profiles";
import type { Profile } from "@/shared/types/database";

export type MediaKind = "image" | "video";
export type MediaStatus = "pending" | "approved" | "rejected";

export interface MediaItem {
  id: string;
  wasal_id: string;
  uploaded_by: string;
  storage_path: string;
  file_type: MediaKind;
  mime_type: string | null;
  size_bytes: number | null;
  caption: string | null;
  status: MediaStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MediaItemWithUploader extends MediaItem {
  uploader: Pick<Profile, "id" | "display_name" | "avatar_url"> | null;
  /** Time-limited signed URL for the asset (1 hour). */
  signed_url: string | null;
}

/** Hard client-side limits — keep in sync with UX copy. */
export const MEDIA_LIMITS = {
  imageMaxBytes: 10 * 1024 * 1024, // 10 MB
  videoMaxBytes: 50 * 1024 * 1024, // 50 MB
  allowedImageTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  allowedVideoTypes: ["video/mp4", "video/webm", "video/quicktime"],
  dailyUploadLimit: 10,
} as const;

const BUCKET = "wasal-media";
const SIGNED_URL_TTL = 60 * 60; // 1h
const DEFAULT_PAGE_SIZE = 30;
const HARD_CAP = 120;

const detectKind = (file: File): MediaKind | null => {
  if ((MEDIA_LIMITS.allowedImageTypes as readonly string[]).includes(file.type)) return "image";
  if ((MEDIA_LIMITS.allowedVideoTypes as readonly string[]).includes(file.type)) return "video";
  return null;
};

const validate = (file: File): { kind: MediaKind } => {
  const kind = detectKind(file);
  if (!kind) {
    throw new Error("Unsupported file type. Use JPG/PNG/WEBP/GIF or MP4/WEBM/MOV.");
  }
  const max = kind === "image" ? MEDIA_LIMITS.imageMaxBytes : MEDIA_LIMITS.videoMaxBytes;
  if (file.size > max) {
    const mb = Math.round(max / (1024 * 1024));
    throw new Error(`File too large. Max ${mb} MB for ${kind}s.`);
  }
  return { kind };
};

const extFromFile = (file: File): string => {
  const dot = file.name.lastIndexOf(".");
  if (dot >= 0 && dot < file.name.length - 1) return file.name.slice(dot + 1).toLowerCase();
  // Fall back to mime type
  if (file.type.includes("/")) return file.type.split("/")[1].toLowerCase();
  return "bin";
};

const hydrateUploaders = async (
  rows: MediaItem[],
): Promise<MediaItemWithUploader[]> => {
  if (rows.length === 0) return [];
  const ids = Array.from(new Set(rows.map((r) => r.uploaded_by)));
  const profiles = await profilesService.listByIds(ids);
  const byId = new Map(profiles.map((p) => [p.id, p]));

  const paths = rows.map((r) => r.storage_path);
  const signedByPath = new Map<string, string | null>();
  const { data: signedData } = await supabase.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_TTL);
  for (const item of signedData ?? []) {
    signedByPath.set(item.path, item.signedUrl ?? null);
  }

  return rows.map((r, i) => ({
    ...r,
    uploader: byId.get(r.uploaded_by)
      ? {
          id: byId.get(r.uploaded_by)!.id,
          display_name: byId.get(r.uploaded_by)!.display_name,
          avatar_url: byId.get(r.uploaded_by)!.avatar_url,
        }
      : null,
    signed_url: signedByPath.get(r.storage_path) ?? null,
  }));
};

export const mediaService = {
  /** Approved media for the album view. */
  async listApproved(wasalId: string, pageSize = DEFAULT_PAGE_SIZE): Promise<MediaItemWithUploader[]> {
    const { data, error } = await supabase
      .from("media_items")
      .select("*")
      .eq("wasal_id", wasalId)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(Math.min(pageSize, HARD_CAP));
    if (error) throw error;
    return hydrateUploaders((data ?? []) as MediaItem[]);
  },

  /** Pending queue for admins. */
  async listPending(wasalId: string, pageSize = DEFAULT_PAGE_SIZE): Promise<MediaItemWithUploader[]> {
    const { data, error } = await supabase
      .from("media_items")
      .select("*")
      .eq("wasal_id", wasalId)
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(Math.min(pageSize, HARD_CAP));
    if (error) throw error;
    return hydrateUploaders((data ?? []) as MediaItem[]);
  },

  /** Items the current user uploaded — for "my pending" indicator. */
  async listMine(wasalId: string, userId: string): Promise<MediaItem[]> {
    const { data, error } = await supabase
      .from("media_items")
      .select("*")
      .eq("wasal_id", wasalId)
      .eq("uploaded_by", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as MediaItem[];
  },

  /**
   * Validate, upload to storage, and insert metadata. The DB trigger sets
   * the correct initial status based on the wasal's pre-approval setting
   * and enforces the daily quota (raises 'media_quota_exceeded').
   */
  async upload(input: {
    wasalId: string;
    userId: string;
    file: File;
    caption?: string | null;
  }): Promise<MediaItem> {
    const { wasalId, userId, file, caption } = input;
    const { kind } = validate(file);

    const path = `${wasalId}/${userId}/${crypto.randomUUID()}.${extFromFile(file)}`;
    const { error: upErr } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, {
        contentType: file.type || undefined,
        cacheControl: "3600",
        upsert: false,
      });
    if (upErr) throw upErr;

    const { data, error } = await supabase
      .from("media_items")
      .insert({
        wasal_id: wasalId,
        uploaded_by: userId,
        storage_path: path,
        file_type: kind,
        mime_type: file.type || null,
        size_bytes: file.size,
        caption: caption?.trim() || null,
      })
      .select()
      .single();

    if (error) {
      // Roll back the orphaned storage object on insert failure.
      await supabase.storage.from(BUCKET).remove([path]).catch(() => undefined);
      if (error.message?.includes("media_quota_exceeded")) {
        throw new Error(
          `Upload limit reached: max ${MEDIA_LIMITS.dailyUploadLimit} uploads per 24h.`,
        );
      }
      throw error;
    }
    return data as MediaItem;
  },

  async setStatus(id: string, status: MediaStatus): Promise<void> {
    const { error } = await supabase
      .from("media_items")
      .update({ status })
      .eq("id", id);
    if (error) throw error;
  },

  async updateCaption(id: string, caption: string | null): Promise<void> {
    const { error } = await supabase
      .from("media_items")
      .update({ caption: caption?.trim() || null })
      .eq("id", id);
    if (error) throw error;
  },

  async remove(item: Pick<MediaItem, "id" | "storage_path">): Promise<void> {
    // Best-effort delete from storage; row delete is the source of truth.
    await supabase.storage.from(BUCKET).remove([item.storage_path]).catch(() => undefined);
    const { error } = await supabase.from("media_items").delete().eq("id", item.id);
    if (error) throw error;
  },

  /** Read the per-wasal pre-approval setting. */
  async getPreapproval(wasalId: string): Promise<boolean> {
    const { data, error } = await supabase
      .from("wasals")
      .select("media_preapproval_enabled")
      .eq("id", wasalId)
      .maybeSingle();
    if (error) throw error;
    return Boolean((data as { media_preapproval_enabled?: boolean } | null)?.media_preapproval_enabled);
  },

  async setPreapproval(wasalId: string, enabled: boolean): Promise<void> {
    const { error } = await supabase
      .from("wasals")
      .update({ media_preapproval_enabled: enabled })
      .eq("id", wasalId);
    if (error) throw error;
  },
};
