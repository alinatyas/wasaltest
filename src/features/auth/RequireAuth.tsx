import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import { ROUTES } from "@/shared/constants/routes";

/** Gate any route behind an authenticated session. */
const RequireAuth = ({ children }: { children: ReactNode }) => {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (!session) {
    return <Navigate to={ROUTES.welcome} replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
};

export default RequireAuth;
