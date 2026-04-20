import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useProfile } from "@/features/auth/hooks/useProfile";

/**
 * Routing entry point.
 * - Not logged in → /welcome
 * - Logged in but no profile → /onboarding/success (profile setup)
 * - Logged in with profile → /home
 */
const Index = () => {
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useProfile();

  useEffect(() => {
    if (authLoading || profileLoading) return;
    if (!session) navigate(ROUTES.welcome, { replace: true });
    else if (!profile) navigate(ROUTES.onboardingSuccess, { replace: true });
    else navigate(ROUTES.home, { replace: true });
  }, [session, profile, authLoading, profileLoading, navigate]);

  return (
    <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
      Loading…
    </div>
  );
};

export default Index;
