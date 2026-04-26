import { useEffect, useRef, useState, useCallback } from "react";
import { wasalsService } from "@/services/wasals";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase } from "@/lib/supabase";
import type { Wasal, MembershipStatus } from "@/shared/types/database";

const STORAGE_KEY = "wasal:active_wasal_id";

interface UseActiveWasalResult {
  wasal: Wasal | null;
  loading: boolean;
  error: Error | null;
  setActive: (w: Wasal | null) => void;
  refresh: () => Promise<void>;
}

const toError = (error: unknown): Error => {
  if (error instanceof Error) return error;
  return new Error("Unable to load active Wasal.");
};

const getMembershipStatus = (value: unknown): MembershipStatus | null => {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  return typeof record.status === "string" ? (record.status as MembershipStatus) : null;
};

const getMembershipWasalId = (value: unknown): string | null => {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  return typeof record.wasal_id === "string" ? record.wasal_id : null;
};

/**
 * The "active" wasal is the one the user is currently viewing in the main app.
 * For Phase 1 we persist the choice in localStorage. A user with no active
 * wasal yet is sent to discovery flows.
 *
 * IMPORTANT: We only resolve to a wasal where the user has an APPROVED
 * membership. If the stored id is for a community the user has left
 * (status = 'removed'), been declined from, or is still pending in, we
 * clear it and fall back. This keeps `/home` and other guarded surfaces
 * from showing stale content for non-members.
 */
/**
 * Returns the current approved Wasal for the signed-in user plus helpers to
 * refresh or replace it. `error` is non-null only when membership resolution
 * fails because of a Supabase/network error; an unauthenticated or non-member
 * user still resolves to `{ wasal: null, error: null }`.
 */
export const useActiveWasal = (): UseActiveWasalResult => {
  const { user } = useAuth();
  const [wasal, setWasal] = useState<Wasal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const isMountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!user) {
      if (isMountedRef.current) {
        setWasal(null);
        setError(null);
        setLoading(false);
      }
      return;
    }
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }

    let chosen: Wasal | null = null;
    const stored = localStorage.getItem(STORAGE_KEY);

    try {
      if (stored) {
        // Verify the user is still an approved member of the stored wasal.
        const { data: m, error: membershipError } = await supabase
          .from("wasal_memberships")
          .select("status")
          .eq("wasal_id", stored)
          .eq("user_id", user.id)
          .maybeSingle();
        if (membershipError) throw membershipError;
        if (m?.status === "approved") {
          chosen = await wasalsService.getById(stored);
        } else {
          // Stale pointer (member left / was declined / pending) — drop it.
          localStorage.removeItem(STORAGE_KEY);
        }
      }

      if (!chosen) {
        const mine = await wasalsService.listMyWasals(user.id);
        chosen = mine[0] ?? null;
        if (chosen) localStorage.setItem(STORAGE_KEY, chosen.id);
      }
      if (isMountedRef.current) setWasal(chosen);
    } catch (err) {
      const nextError = toError(err);
      // eslint-disable-next-line no-console
      console.error("[useActiveWasal.load]", nextError);
      if (isMountedRef.current) setError(nextError);
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const setActive = useCallback((w: Wasal | null) => {
    setWasal(w);
    if (w) localStorage.setItem(STORAGE_KEY, w.id);
    else localStorage.removeItem(STORAGE_KEY);
  }, []);

  return { wasal, loading, setActive, refresh: load };
};
