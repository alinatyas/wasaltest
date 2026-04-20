import { useNavigate } from "react-router-dom";
import { Handshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/shared/constants/routes";
import { APP_NAME, APP_TAGLINE } from "@/shared/constants/app";

const Welcome = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center h-full bg-primary px-8 text-center">
      <div className="w-24 h-24 bg-accent rounded-full flex items-center justify-center mb-6 animate-fade-in">
        <Handshake size={48} className="text-accent-foreground" />
      </div>
      <h1 className="text-3xl font-bold text-primary-foreground mb-2 animate-fade-in">وَصَل</h1>
      <h2 className="text-xl font-semibold text-primary-foreground mb-2 animate-fade-in">{APP_NAME}</h2>
      <p className="text-primary-foreground/80 text-sm mb-8 animate-fade-in">{APP_TAGLINE}</p>

      <Button
        onClick={() => navigate(ROUTES.onboardingPhone)}
        className="w-full bg-accent text-accent-foreground hover:bg-accent/90 font-semibold text-base py-6 rounded-xl"
      >
        Get Started
      </Button>
      <p className="text-primary-foreground/60 text-xs mt-4">
        Already have an account?{" "}
        <button onClick={() => navigate(ROUTES.onboardingPhone)} className="underline text-primary-foreground/80">
          Sign In
        </button>
      </p>
    </div>
  );
};

export default Welcome;
