import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppHeader } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { profilesService } from "@/services/profiles";
import { ROUTES } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";
import type { AccountType } from "@/shared/types/database";

const SKILL_OPTIONS = [
  "Plumbing", "Electrical", "Medical", "Legal",
  "Teaching", "IT Support", "Cooking", "Carpentry",
] as const;

/**
 * First screen after OTP verification.
 * Collects the minimum profile data required by Phase 1.
 */
const OnboardingSuccess = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("individual");
  const [streetLabel, setStreetLabel] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const toggleSkill = (s: string) =>
    setSkills((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const handleSave = async () => {
    if (!user || !displayName.trim()) return;
    setSaving(true);
    try {
      await profilesService.upsert({
        id: user.id,
        display_name: displayName.trim(),
        account_type: accountType,
        street_label: streetLabel.trim() || null,
        skills,
        email: user.email ?? null,
      });
      toast({ title: "Profile created", description: "Now let's find your community." });
      navigate(ROUTES.findWasal, { replace: true });
    } catch (e) {
      toast({ title: "Couldn't save profile", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Set up your profile" />
      <div className="flex-1 overflow-y-auto px-5 pt-5 pb-6 space-y-5">
        <p className="text-sm text-muted-foreground">
          Welcome! Tell us a little about yourself so neighbors know who you are.
        </p>

        <div>
          <label className="text-sm font-medium block mb-1.5">Display name *</label>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Ahmed Al-Rashid" className="rounded-xl h-12" />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Account type</label>
          <div className="grid grid-cols-2 gap-2">
            {(["individual", "family"] as AccountType[]).map((t) => (
              <button
                key={t}
                onClick={() => setAccountType(t)}
                className={`p-3 rounded-xl border text-sm font-medium capitalize transition-all ${
                  accountType === t ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Street / zone (optional)</label>
          <Input value={streetLabel} onChange={(e) => setStreetLabel(e.target.value)}
            placeholder="e.g. Block 5, Olive Street" className="rounded-xl h-12" />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Skills you can offer (optional)</label>
          <div className="flex flex-wrap gap-2">
            {SKILL_OPTIONS.map((s) => (
              <button
                key={s}
                onClick={() => toggleSkill(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  skills.includes(s) ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={handleSave}
          className="w-full py-6 rounded-xl text-base font-semibold"
          disabled={!displayName.trim() || saving}
        >
          {saving ? "Saving…" : "Continue"}
        </Button>
      </div>
    </div>
  );
};

export default OnboardingSuccess;
