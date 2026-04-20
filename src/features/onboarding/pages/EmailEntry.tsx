import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EmailEntry = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isValid = EMAIL_RE.test(email);

  const handleSendCode = async () => {
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    });
    setSubmitting(false);
    if (error) {
      toast({ title: "Couldn't send code", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Check your inbox", description: `We sent a 6-digit code to ${email}` });
    navigate(ROUTES.onboardingOtp, { state: { email } });
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Sign In" showBack />
      <div className="flex-1 px-6 pt-12">
        <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-6 mx-auto">
          <Mail size={32} className="text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground text-center mb-2">Enter your email</h2>
        <p className="text-muted-foreground text-sm text-center mb-8">We'll send you a 6-digit code</p>
        <Input
          type="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-12 rounded-xl text-base mb-6"
          autoComplete="email"
        />
        <Button
          onClick={handleSendCode}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={!isValid || submitting}
        >
          {submitting ? "Sending…" : "Send Code"}
        </Button>
      </div>
    </div>
  );
};

export default EmailEntry;
