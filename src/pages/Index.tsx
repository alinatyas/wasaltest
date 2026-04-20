import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/shared/constants/routes";

/** Root index route — redirects users into the onboarding flow. */
const Index = () => {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(ROUTES.welcome, { replace: true });
  }, [navigate]);
  return null;
};

export default Index;
