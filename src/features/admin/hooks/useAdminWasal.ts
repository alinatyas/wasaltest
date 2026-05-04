import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService } from "@/services/memberships";
import { wasalsService } from "@/services/wasals";
import type { Wasal } from "@/shared/types/database";

interface UseAdminWasalResult {
  adminWasal: Wasal | null;
  resolving: boolean;
}

/**
 * Resolves which wasal an admin-only page should operate on. Prefers the
 * currently active wasal when the user is admin there; otherwise falls
 * back to the first wasal where the user has admin role. Returns null
 * when the user is not admin anywhere.
 *
 * Does NOT mutate the global active wasal as a side effect — pages that
 * resolve to a non-active fallback display it locally so other tabs keep
 * the user's chosen context.
 */
export const useAdminWasal = (): UseAdminWasalResult => {
  const { user } = useAuth();
  const { wasal: activeWasal } = useActiveWasal();
  const [adminWasal, setAdminWasal] = useState<Wasal | null>(null);
  const [resolving, setResolving] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const resolve = async () => {
      if (!user) return;
      setResolving(true);
      try {
        const adminMemberships = await membershipsService.listMyAdminWasals(user.id);
        const adminIds = new Set(adminMemberships.map((m) => m.wasal_id));

        if (activeWasal && adminIds.has(activeWasal.id)) {
          if (!cancelled) setAdminWasal(activeWasal);
        } else if (adminMemberships.length > 0) {
          const first = await wasalsService.getById(adminMemberships[0].wasal_id);
          if (!cancelled) setAdminWasal(first);
        } else if (!cancelled) {
          setAdminWasal(null);
        }
      } finally {
        if (!cancelled) setResolving(false);
      }
    };
    void resolve();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, activeWasal?.id]);

  return { adminWasal, resolving };
};
