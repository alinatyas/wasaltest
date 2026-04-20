import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Save } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useProfile } from "@/features/auth/hooks/useProfile";
import { profilesService } from "@/services/profiles";
import { ROUTES } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";
import type { AccountType } from "@/shared/types/database";

const SKILL_OPTIONS = ["Plumbing", "Electrical", "Medical", "Legal", "Teaching", "IT Support", "Cooking", "Carpentry"];

const ProfilePage = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { profile, refresh, loading } = useProfile();
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("individual");
  const [streetLabel, setStreetLabel] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const startEdit = () => {
    if (!profile) return;
    setDisplayName(profile.display_name);
    setAccountType(profile.account_type);
    setStreetLabel(profile.street_label ?? "");
    setSkills(profile.skills);
    setEditing(true);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await profilesService.upsert({
        id: user.id, display_name: displayName, account_type: accountType,
        street_label: streetLabel || null, skills,
      });
      await refresh();
      setEditing(false);
      toast({ title: "Profile updated" });
    } catch (e) {
      toast({ title: "Couldn't save", description: (e as Error).message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate(ROUTES.welcome, { replace: true });
  };

  if (loading || !profile) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Profile" />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Profile" />
      <div className="flex-1 overflow-y-auto px-5 pt-5 pb-6 space-y-5">
        <div className="flex flex-col items-center">
          <div className="w-20 h-20 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-bold text-2xl mb-3">
            {profile.display_name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()}
          </div>
          <h2 className="text-lg font-bold text-foreground">{profile.display_name}</h2>
          <p className="text-xs text-muted-foreground">{user?.email}</p>
        </div>

        {!editing ? (
          <>
            <InfoRow label="Account type" value={profile.account_type} />
            {profile.street_label && <InfoRow label="Street / zone" value={profile.street_label} />}
            <div className="bg-card rounded-xl p-4 border border-border">
              <p className="text-xs text-muted-foreground mb-2">Skills</p>
              {profile.skills.length === 0
                ? <p className="text-sm text-muted-foreground">None added yet</p>
                : <div className="flex flex-wrap gap-2">
                    {profile.skills.map((s) => (
                      <span key={s} className="px-3 py-1 bg-secondary rounded-full text-xs">{s}</span>
                    ))}
                  </div>}
            </div>
            <Button onClick={startEdit} variant="outline" className="w-full py-5 rounded-xl">Edit Profile</Button>
            <Button onClick={handleSignOut} variant="ghost" className="w-full py-5 rounded-xl text-destructive">
              <LogOut size={16} className="mr-2" /> Sign out
            </Button>
          </>
        ) : (
          <>
            <div>
              <label className="text-sm font-medium block mb-1.5">Display name</label>
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="rounded-xl h-12" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Account type</label>
              <div className="grid grid-cols-2 gap-2">
                {(["individual", "family"] as AccountType[]).map((t) => (
                  <button key={t} onClick={() => setAccountType(t)}
                    className={`p-3 rounded-xl border text-sm font-medium capitalize ${accountType === t ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Street / zone</label>
              <Input value={streetLabel} onChange={(e) => setStreetLabel(e.target.value)} className="rounded-xl h-12" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Skills</label>
              <div className="flex flex-wrap gap-2">
                {SKILL_OPTIONS.map((s) => (
                  <button key={s}
                    onClick={() => setSkills((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s])}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium ${skills.includes(s) ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => setEditing(false)} variant="outline" className="flex-1 py-5 rounded-xl">Cancel</Button>
              <Button onClick={handleSave} disabled={saving || !displayName.trim()} className="flex-1 py-5 rounded-xl">
                <Save size={16} className="mr-2" /> {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </>
        )}
      </div>
      <BottomNav />
    </div>
  );
};

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <div className="bg-card rounded-xl p-4 border border-border">
    <p className="text-xs text-muted-foreground mb-1">{label}</p>
    <p className="text-sm font-medium capitalize">{value}</p>
  </div>
);

export default ProfilePage;
