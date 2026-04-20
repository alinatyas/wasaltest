import { useEffect, useState, useCallback } from "react";
import { wasalsService } from "@/services/wasals";
import { useAuth } from "@/features/auth/AuthProvider";
import type { Wasal } from "@/shared/types/database";

const STORAGE_KEY = "wasal:active_wasal_id";

/**
 * The "active" wasal is the one the user is currently viewing in the main app.
 * For Phase 1 we persist the choice in localStorage. A user with no active
 * wasal yet is sent to discovery flows.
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
    const stored = localStorage.getItem(STORAGE_KEY);
    let chosen: Wasal | null = null;
    if (stored) {
      chosen = await wasalsService.getById(stored);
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
