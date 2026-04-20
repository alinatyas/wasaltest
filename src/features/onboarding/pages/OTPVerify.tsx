import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";
import { profilesService } from "@/services/profiles";

const OTP_LENGTH = 6;

const OTPVerify = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email ?? "";
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!email) navigate(ROUTES.onboardingPhone, { replace: true });
  }, [email, navigate]);

  const handleChange = (index: number, value: string) => {
    const cleaned = value.replace(/\D/g, "").slice(0, 1);
    const next = [...otp];
    next[index] = cleaned;
    setOtp(next);
    if (cleaned && index < OTP_LENGTH - 1) {
      document.getElementById(`otp-${index + 1}`)?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH).fill("");
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setOtp(next);
    document.getElementById(`otp-${Math.min(pasted.length, OTP_LENGTH - 1)}`)?.focus();
  };

  const handleVerify = async () => {
    setVerifying(true);
    const token = otp.join("");
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error || !data.user) {
      setVerifying(false);
      toast({ title: "Invalid code", description: error?.message ?? "Please try again", variant: "destructive" });
      return;
    }

    // If profile already exists, jump straight into the app; otherwise go to profile setup.
    const profile = await profilesService.getById(data.user.id);
    setVerifying(false);
    if (profile) {
      navigate(ROUTES.home, { replace: true });
    } else {
      navigate(ROUTES.onboardingSuccess, { replace: true });
    }
  };

  const handleResend = async () => {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    toast({
      title: error ? "Couldn't resend" : "Code resent",
      description: error?.message ?? `New code sent to ${email}`,
      variant: error ? "destructive" : "default",
    });
  };

  const masked = email ? email.replace(/(.).+(@.+)/, "$1***$2") : "";

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Verification" showBack />
      <div className="flex-1 px-6 pt-12">
        <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-6 mx-auto">
          <ShieldCheck size={32} className="text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground text-center mb-2">Enter verification code</h2>
        <p className="text-muted-foreground text-sm text-center mb-8">Sent to {masked}</p>
        <div className="flex gap-2 justify-center mb-8">
          {otp.map((digit, i) => (
            <input
              key={i}
              id={`otp-${i}`}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              onPaste={handlePaste}
              className="w-11 h-14 border-2 border-input rounded-xl text-center text-2xl font-bold bg-card focus:border-primary focus:outline-none transition-colors"
            />
          ))}
        </div>
        <Button
          onClick={handleVerify}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={otp.some((d) => !d) || verifying}
        >
          {verifying ? "Verifying…" : "Verify"}
        </Button>
        <button onClick={handleResend} className="w-full text-center text-sm text-primary mt-4 font-medium">
          Resend Code
        </button>
      </div>
    </div>
  );
};

export default OTPVerify;
