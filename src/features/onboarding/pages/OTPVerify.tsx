import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";

const OTP_LENGTH = 4;

const OTPVerify = () => {
  const navigate = useNavigate();
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));

  const handleChange = (index: number, value: string) => {
    if (value.length > 1) return;
    const next = [...otp];
    next[index] = value;
    setOtp(next);
    if (value && index < OTP_LENGTH - 1) {
      document.getElementById(`otp-${index + 1}`)?.focus();
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Verification" showBack />
      <div className="flex-1 px-6 pt-12">
        <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-6 mx-auto">
          <ShieldCheck size={32} className="text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground text-center mb-2">Enter verification code</h2>
        <p className="text-muted-foreground text-sm text-center mb-8">Sent to +966 50 *** 4567</p>
        <div className="flex gap-3 justify-center mb-8">
          {otp.map((digit, i) => (
            <input
              key={i}
              id={`otp-${i}`}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              className="w-14 h-14 border-2 border-input rounded-xl text-center text-2xl font-bold bg-card focus:border-primary focus:outline-none transition-colors"
            />
          ))}
        </div>
        <Button
          onClick={() => navigate(ROUTES.onboardingSuccess)}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={otp.some((d) => !d)}
        >
          Verify
        </Button>
        <button className="w-full text-center text-sm text-primary mt-4 font-medium">Resend Code</button>
      </div>
    </div>
  );
};

export default OTPVerify;
