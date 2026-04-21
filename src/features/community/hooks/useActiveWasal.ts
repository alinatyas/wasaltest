import { useEffect, useState, useCallback } from "react";
import { wasalsService } from "@/services/wasals";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase } from "@/lib/supabase";
import type { Wasal } from "@/shared/types/database";

const STORAGE_KEY = "wasal:active_wasal_id";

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
export const useActiveWasal = () => {
  const { user } = useAuth();
  const [wasal, setWasal] = useState<Wasal | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setWasal(null);
      setLoading(false);
      return;
    }
    setLoading(true);

    let chosen: Wasal | null = null;
    const stored = localStorage.getItem(STORAGE_KEY);

    if (stored) {
      // Verify the user is still an approved member of the stored wasal.
      const { data: m } = await supabase
        .from("wasal_memberships")
        .select("status")
        .eq("wasal_id", stored)
        .eq("user_id", user.id)
        .maybeSingle();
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
    setWasal(chosen);
    setLoading(false);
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
