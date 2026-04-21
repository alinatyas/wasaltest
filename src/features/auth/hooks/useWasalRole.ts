import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/AuthProvider";
import { membershipsService } from "@/services/memberships";
import type { WasalRole } from "@/shared/types/database";

export interface WasalRoleState {
  role: WasalRole | null;
  isApproved: boolean;
  isMember: boolean;     // any approved role (member, deputy, main)
  isAdmin: boolean;      // main_admin OR deputy_admin
  isMainAdmin: boolean;  // main_admin only
  loading: boolean;
}

const EMPTY: WasalRoleState = {
  role: null,
  isApproved: false,
  isMember: false,
  isAdmin: false,
  isMainAdmin: false,
  loading: true,
};

/**
 * Single source of truth for "what can the current user do in this Wasal?".
 * UI guard only — server enforces permissions via RLS + SECURITY DEFINER RPCs.
 */
export const useWasalRole = (wasalId: string | null | undefined): WasalRoleState => {
  const { user } = useAuth();
  const [state, setState] = useState<WasalRoleState>(EMPTY);

  useEffect(() => {
    if (!user || !wasalId) {
      setState({ ...EMPTY, loading: false });
      return;
    }
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true }));
    membershipsService
      .getMyMembership(wasalId, user.id)
      .then((m) => {
        if (cancelled) return;
        const role = (m?.role ?? null) as WasalRole | null;
        const approved = !!m && m.status === "approved";
        setState({
          role,
          isApproved: approved,
          isMember: approved,
          isAdmin: approved && (role === "main_admin" || role === "deputy_admin"),
          isMainAdmin: approved && role === "main_admin",
          loading: false,
        });
      })
      .catch(() => {
        if (!cancelled) setState({ ...EMPTY, loading: false });
      });
    return () => {
      cancelled = true;
    };
  }, [user, wasalId]);

  return state;
};
