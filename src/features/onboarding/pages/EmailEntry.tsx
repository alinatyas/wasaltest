import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { COUNTRY_DIAL_CODE, COUNTRY_FLAG } from "@/shared/constants/app";

const MIN_PHONE_LENGTH = 7;

const PhoneEntry = () => {
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Sign In" showBack />
      <div className="flex-1 px-6 pt-12">
        <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-6 mx-auto">
          <Phone size={32} className="text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground text-center mb-2">Enter your phone number</h2>
        <p className="text-muted-foreground text-sm text-center mb-8">We'll send you a verification code</p>
        <div className="flex gap-2 mb-6">
          <div className="w-20 h-12 border border-input rounded-xl flex items-center justify-center text-sm font-medium bg-card">
            {COUNTRY_FLAG} {COUNTRY_DIAL_CODE}
          </div>
          <Input
            type="tel"
            placeholder="50 123 4567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="flex-1 h-12 rounded-xl text-base"
          />
        </div>
        <Button
          onClick={() => navigate(ROUTES.onboardingOtp)}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={phone.length < MIN_PHONE_LENGTH}
        >
          Send Code
        </Button>
      </div>
    </div>
  );
};

export default PhoneEntry;
