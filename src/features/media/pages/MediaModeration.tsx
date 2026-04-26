import { useEffect, useRef, useState, useCallback } from "react";
import { Check, X, Loader2, Trash2, Play } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService } from "@/services/memberships";
import { mediaService, type MediaItemWithUploader } from "@/services/media";
import { toast } from "@/hooks/use-toast";

/**
 * Admin-only moderation queue. Approve/reject pending uploads and
 * toggle pre-approval for the wasal. Access is enforced by RLS, but we
 * also gate the UI to avoid confusion.
 */
const MediaModeration = () => {
  const { user } = useAuth();
  const { wasal } = useActiveWasal();

  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [pending, setPending] = useState<MediaItemWithUploader[]>([]);
  const [preapproval, setPreapproval] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!wasal) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [list, pre] = await Promise.all([
        mediaService.listPending(wasal.id),
        mediaService.getPreapproval(wasal.id),
      ]);
      if (!isMountedRef.current) return;
      setPending(list);
      setPreapproval(pre);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Couldn't load media queue";
      if (isMountedRef.current) setLoadError(message);
      toast({ title: "Couldn't load media queue", description: message, variant: "destructive" });
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [wasal]);

  useEffect(() => {
    if (!wasal || !user) return;
    let cancelled = false;
    void membershipsService.getMyMembership(wasal.id, user.id)
      .then((m) => {
        if (!cancelled) setAllowed(m?.role === "main_admin" || m?.role === "deputy_admin");
      })
      .catch((e: unknown) => {
        const message = e instanceof Error ? e.message : "Couldn't verify admin access";
        toast({ title: "Couldn't verify admin access", description: message, variant: "destructive" });
        if (!cancelled) setAllowed(false);
      });
    return () => { cancelled = true; };
  }, [wasal, user]);

  useEffect(() => {
    if (allowed) void refresh();
  }, [allowed, refresh]);

  const togglePreapproval = async (next: boolean) => {
    if (!wasal) return;
    if (busyId) return;
    setPreapproval(next);
    setBusyId("preapproval");
    try {
      await mediaService.setPreapproval(wasal.id, next);
      toast({
        title: next ? "Pre-approval enabled" : "Pre-approval disabled",
        description: next
          ? "New uploads will need admin approval."
          : "New uploads will appear instantly.",
      });
    } catch (e) {
      setPreapproval(!next);
      const message = e instanceof Error ? e.message : "Couldn't update setting";
      toast({ title: "Couldn't update setting", description: message, variant: "destructive" });
    } finally {
      if (isMountedRef.current) setBusyId(null);
    }
  };

  const decide = async (item: MediaItemWithUploader, status: "approved" | "rejected") => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await mediaService.setStatus(item.id, status);
      toast({ title: status === "approved" ? "Approved" : "Rejected" });
      await refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Action failed";
      toast({ title: "Action failed", description: message, variant: "destructive" });
    } finally {
      if (isMountedRef.current) setBusyId(null);
    }
  };

  const remove = async (item: MediaItemWithUploader) => {
    if (!confirm("Delete this media item permanently?")) return;
    if (busyId) return;
    setBusyId(item.id);
    try {
      await mediaService.remove(item);
      await refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Delete failed";
      toast({ title: "Delete failed", description: message, variant: "destructive" });
    } finally {
      if (isMountedRef.current) setBusyId(null);
    }
  };

  if (allowed === false) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Moderate Media" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground px-6 text-center">
          Admin access only.
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Moderate Media" showBack />

      <div className="flex-1 overflow-y-auto p-3 space-y-3 scrollbar-hide">
        <div className="rounded-xl border border-border bg-card p-3 flex items-center justify-between">
          <div className="pr-3">
            <p className="text-sm font-semibold text-foreground">Require approval before publishing</p>
            <p className="text-[11px] text-muted-foreground">
              When ON, new uploads are hidden from members until you approve them.
            </p>
          </div>
          <Switch checked={preapproval} onCheckedChange={togglePreapproval} />
        </div>

        {!loading && loadError && (
          <div className="py-8 text-center">
            <p className="text-xs text-destructive">Couldn't load media queue.</p>
            <button type="button" onClick={() => void refresh()} className="mt-2 text-xs font-medium text-primary">
              Retry
            </button>
          </div>
        )}

        {loading && (
          <div className="py-10 flex items-center justify-center text-xs text-muted-foreground">
            <Loader2 size={16} className="animate-spin mr-2" /> Loading queue…
          </div>
        )}

        {!loading && !loadError && pending.length === 0 && (
          <p className="text-xs text-muted-foreground py-8 text-center">No pending media.</p>
        )}

        <div className="space-y-3">
          {pending.map((item) => (
            <article key={item.id} className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="aspect-video bg-muted relative">
                {item.signed_url ? (
                  item.file_type === "image" ? (
                    <img
                      src={item.signed_url}
                      alt={item.caption ?? "Pending media"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="relative w-full h-full">
                      <video
                        src={item.signed_url}
                        controls
                        className="w-full h-full object-cover"
                        preload="metadata"
                      />
                      <div className="absolute top-2 left-2 bg-foreground/70 text-background text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Play size={10} /> Video
                      </div>
                    </div>
                  )
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">
                    Asset unavailable
                  </div>
                )}
              </div>

              <div className="p-3 space-y-2">
                <p className="text-[11px] text-muted-foreground">
                  {item.uploader?.display_name ?? "Member"} ·{" "}
                  {new Date(item.created_at).toLocaleString()}
                </p>
                {item.caption && <p className="text-sm text-foreground">{item.caption}</p>}

                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => decide(item, "approved")}
                    disabled={busyId === item.id}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-primary text-primary-foreground text-xs font-semibold py-2 disabled:opacity-60"
                  >
                    <Check size={14} /> Approve
                  </button>
                  <button
                    onClick={() => decide(item, "rejected")}
                    disabled={busyId === item.id}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-destructive/15 text-destructive text-xs font-semibold py-2 disabled:opacity-60"
                  >
                    <X size={14} /> Reject
                  </button>
                  <button
                    onClick={() => remove(item)}
                    disabled={busyId === item.id}
                    aria-label="Delete"
                    className="w-9 rounded-lg border border-border text-muted-foreground inline-flex items-center justify-center disabled:opacity-60"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MediaModeration;
