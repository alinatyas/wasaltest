import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, Loader2, Clock, Trash2, ShieldCheck, Play } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService } from "@/services/memberships";
import {
  mediaService,
  MEDIA_LIMITS,
  type MediaItemWithUploader,
  type MediaItem,
} from "@/services/media";
import { toast } from "@/hooks/use-toast";

const MediaPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [items, setItems] = useState<MediaItemWithUploader[]>([]);
  const [myPending, setMyPending] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [preapproval, setPreapproval] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const isMountedRef = useRef(true);
  const signedUrlCacheRef = useRef<Map<string, string | null>>(new Map());

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!wasal || !user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [approved, mine, pre] = await Promise.all([
        mediaService.listApproved(wasal.id),
        mediaService.listMine(wasal.id, user.id),
        mediaService.getPreapproval(wasal.id),
      ]);
      if (!isMountedRef.current) return;
      const withCachedUrls = approved.map((item) => {
        if (signedUrlCacheRef.current.has(item.storage_path)) {
          return { ...item, signed_url: signedUrlCacheRef.current.get(item.storage_path) ?? null };
        }
        signedUrlCacheRef.current.set(item.storage_path, item.signed_url);
        return item;
      });
      setItems(withCachedUrls);
      setMyPending(mine.filter((m) => m.status === "pending"));
      setPreapproval(pre);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't load media";
      if (isMountedRef.current) setLoadError(message);
      toast({
        title: "Couldn't load media",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [wasal, user]);

  useEffect(() => {
    if (!wasal || !user) return;
    void refresh();
    let cancelled = false;
    void membershipsService.getMyMembership(wasal.id, user.id)
      .then((m) => {
        if (!cancelled) setIsAdmin(m?.role === "main_admin" || m?.role === "deputy_admin");
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "Couldn't verify media permissions";
        toast({ title: "Couldn't verify media permissions", description: message, variant: "destructive" });
      });
    return () => { cancelled = true; };
  }, [wasal, user, refresh]);

  const onPickFile = () => fileInputRef.current?.click();

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file || !wasal || !user) return;
    if (uploading) return;

    setUploading(true);
    try {
      await mediaService.upload({ wasalId: wasal.id, userId: user.id, file });
      toast({
        title: preapproval ? "Submitted for review" : "Uploaded",
        description: preapproval
          ? "An admin will approve your post shortly."
          : "Your media is now in the album.",
      });
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed";
      toast({
        title: "Upload failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      if (isMountedRef.current) setUploading(false);
    }
  };

  const handleDelete = async (item: MediaItemWithUploader) => {
    if (!confirm("Delete this media item?")) return;
    try {
      await mediaService.remove(item);
      await refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Delete failed";
      toast({ title: "Delete failed", description: message, variant: "destructive" });
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader
        title="Media Album"
        showBack
        rightAction={
          <button
            aria-label="Upload media"
            onClick={onPickFile}
            disabled={uploading || !wasal}
            className="disabled:opacity-50"
          >
            {uploading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
          </button>
        }
      />

      <input
        ref={fileInputRef}
        type="file"
        accept={[...MEDIA_LIMITS.allowedImageTypes, ...MEDIA_LIMITS.allowedVideoTypes].join(",")}
        className="hidden"
        onChange={handleFiles}
      />

      <div className="flex-1 overflow-y-auto p-3 scrollbar-hide space-y-3">
        {isAdmin && (
          <button
            onClick={() => navigate(ROUTES.mediaModerate)}
            className="w-full flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-xs"
          >
            <span className="flex items-center gap-2 text-foreground">
              <ShieldCheck size={14} className="text-primary" />
              Moderate media{preapproval ? " (pre-approval ON)" : ""}
            </span>
            <span className="text-muted-foreground">Open →</span>
          </button>
        )}

        {myPending.length > 0 && (
          <div className="rounded-xl border border-dashed border-accent/50 bg-accent/5 px-3 py-2 text-[11px] text-foreground flex items-center gap-2">
            <Clock size={12} className="text-accent" />
            {myPending.length} of your uploads {myPending.length === 1 ? "is" : "are"} awaiting approval.
          </div>
        )}

        {loading && (
          <div className="py-12 flex items-center justify-center text-xs text-muted-foreground">
            <Loader2 size={16} className="animate-spin mr-2" /> Loading…
          </div>
        )}

        {!loading && items.length === 0 && (
          <div className="py-12 text-center text-xs text-muted-foreground">
            {loadError ? (
              <>
                <p className="text-destructive">Couldn't load media.</p>
                <button type="button" onClick={() => void refresh()} className="mt-2 text-primary font-medium">
                  Retry
                </button>
              </>
            ) : (
              <>No media yet. Tap <Upload size={12} className="inline mx-1" /> to share the first photo.</>
            )}
          </div>
        )}

        <div className="grid grid-cols-3 gap-1">
          {items.map((item) => (
            <MediaTile
              key={item.id}
              item={item}
              canDelete={isAdmin || item.uploaded_by === user?.id}
              onDelete={() => handleDelete(item)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

const MediaTile = ({
  item,
  canDelete,
  onDelete,
}: {
  item: MediaItemWithUploader;
  canDelete: boolean;
  onDelete: () => void;
}) => {
  return (
    <div className="relative aspect-square rounded-lg overflow-hidden bg-muted group">
      {item.signed_url ? (
        item.file_type === "image" ? (
          <img
            src={item.signed_url}
            alt={item.caption ?? "Community media"}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="relative w-full h-full">
            <video
              src={item.signed_url}
              className="w-full h-full object-cover"
              muted
              playsInline
              preload="metadata"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-foreground/10">
              <Play size={20} className="text-background drop-shadow" />
            </div>
          </div>
        )
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[9px] text-muted-foreground">
          Unavailable
        </div>
      )}

      {item.caption && (
        <div className="absolute inset-x-0 bottom-0 bg-foreground/60 text-background text-[9px] px-1.5 py-0.5 line-clamp-1">
          {item.caption}
        </div>
      )}

      {canDelete && (
        <button
          onClick={onDelete}
          aria-label="Delete media"
          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-background/85 text-destructive flex items-center justify-center opacity-0 group-hover:opacity-100 active:opacity-100 transition-opacity"
        >
          <Trash2 size={12} />
        </button>
      )}
    </div>
  );
};

export default MediaPage;
