import type { ReactNode } from "react";
import { AppHeader } from "@/shared/components/layout";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { useWasalRole } from "@/features/auth/hooks/useWasalRole";

interface RequireWasalRoleProps {
  /** "admin" allows main_admin or deputy_admin. "main_admin" allows main_admin only. */
  level: "admin" | "main_admin";
  /** Header title shown while loading or denied. */
  title?: string;
  children: ReactNode;
}

/**
 * Client-side guard that gates a whole page on the current user's role
 * in the active Wasal. Renders a loader, then either the children or a
 * standard "access denied" empty state. The server-side RLS / RPC checks
 * remain the actual security boundary.
 */
const RequireWasalRole = ({ level, title = "Admin", children }: RequireWasalRoleProps) => {
  const { wasal, loading: wasalLoading } = useActiveWasal();
  const { isAdmin, isMainAdmin, loading: roleLoading } = useWasalRole(wasal?.id);

  if (wasalLoading || roleLoading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title={title} showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          Loading…
        </div>
      </div>
    );
  }

  if (!wasal) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title={title} showBack />
        <div className="flex-1 flex items-center justify-center px-6 text-center text-sm text-muted-foreground">
          Join a community first.
        </div>
      </div>
    );
  }

  const allowed = level === "main_admin" ? isMainAdmin : isAdmin;
  if (!allowed) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title={title} showBack />
        <div className="flex-1 flex items-center justify-center px-6 text-center text-sm text-muted-foreground">
          {level === "main_admin"
            ? "Main admin access only."
            : "Admin access only."}
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default RequireWasalRole;
