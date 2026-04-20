import { useNavigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/shared/constants/routes";

const OnboardingSuccess = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center h-full bg-background px-8 text-center">
      <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mb-6 animate-fade-in">
        <CheckCircle2 size={56} className="text-primary" />
      </div>
      <h2 className="text-2xl font-bold text-foreground mb-2 animate-fade-in">Welcome to Wasal!</h2>
      <p className="text-muted-foreground text-sm mb-8 animate-fade-in">
        Your account has been verified. Now let's find your community.
      </p>
      <Button
        onClick={() => navigate(ROUTES.findWasal)}
        className="w-full py-6 rounded-xl text-base font-semibold mb-3"
      >
        Find My Wasal
      </Button>
      <Button
        onClick={() => navigate(ROUTES.createWasal)}
        variant="outline"
        className="w-full py-6 rounded-xl text-base font-semibold"
      >
        Create New Wasal
      </Button>
    </div>
  );
};

export default OnboardingSuccess;
