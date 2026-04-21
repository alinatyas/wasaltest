import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, LogOut, MapPin, Save, Shield } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useProfile } from "@/features/auth/hooks/useProfile";
import { profilesService } from "@/services/profiles";
import { skillsService } from "@/services/skills";
import { useGeolocation } from "@/features/community/hooks/useGeolocation";
import { LeaveWasalSection } from "@/features/profile/components/LeaveWasalSection";
import { ROUTES } from "@/shared/constants/routes";
import { toast } from "@/hooks/use-toast";
import type { AccountType, Skill } from "@/shared/types/database";

const BIO_MAX = 280;
/** Round to ~3 decimal places ≈ ~110m precision (privacy by default). */
const round3 = (n: number) => Math.round(n * 1000) / 1000;

const ProfilePage = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { profile, refresh, loading } = useProfile();
  const { position: coords } = useGeolocation();

  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("individual");
  const [streetLabel, setStreetLabel] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [locVisible, setLocVisible] = useState(false);
  const [nameVisible, setNameVisible] = useState(true);
  const [avatarVisible, setAvatarVisible] = useState(true);
  const [approxLat, setApproxLat] = useState<number | null>(null);
  const [approxLng, setApproxLng] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [catalog, setCatalog] = useState<Skill[]>([]);
  useEffect(() => {
    skillsService.list().then(setCatalog).catch(() => setCatalog([]));
  }, []);

  const grouped = useMemo(() => {
    const g: Record<string, Skill[]> = {};
    catalog.forEach((s) => {
      const k = s.category ?? "Other";
      (g[k] ??= []).push(s);
    });
    return g;
  }, [catalog]);

  const startEdit = () => {
    if (!profile) return;
    setDisplayName(profile.display_name);
    setAccountType(profile.account_type);
    setStreetLabel(profile.street_label ?? "");
    setBio(profile.bio ?? "");
    setSkills(profile.skills);
    setLocVisible(profile.is_location_visible);
    setNameVisible(profile.is_name_visible !== false);
    setAvatarVisible(profile.is_avatar_visible !== false);
    setApproxLat(profile.approx_lat);
    setApproxLng(profile.approx_lng);
    setEditing(true);
  };

  const useCurrentLocation = () => {
    if (!coords) {
      toast({ title: "Location unavailable", description: "Allow location access in your browser to share an approximate location." });
      return;
    }
    setApproxLat(round3(coords.lat));
    setApproxLng(round3(coords.lng));
    toast({ title: "Approximate location set", description: "Rounded to ~110m for privacy." });
  };

  const handleSave = async () => {
    if (!user) return;
    if (!displayName.trim()) return;
    if (bio.length > BIO_MAX) {
      toast({ title: "Bio too long", description: `Max ${BIO_MAX} characters.`, variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await profilesService.upsert({
        id: user.id,
        display_name: displayName.trim(),
        account_type: accountType,
        street_label: streetLabel.trim() || null,
        bio: bio.trim() || null,
        skills,
        is_location_visible: locVisible,
        is_name_visible: nameVisible,
        is_avatar_visible: avatarVisible,
        approx_lat: locVisible ? approxLat : null,
        approx_lng: locVisible ? approxLng : null,
      });
      await refresh();
      setEditing(false);
      toast({ title: "Profile updated" });
    } catch (e) {
      toast({ title: "Couldn't save", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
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
            {profile.bio && <InfoRow label="What I can offer" value={profile.bio} />}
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
            <div className="bg-card rounded-xl p-4 border border-border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Location sharing</p>
                  <p className="text-sm font-medium">
                    {profile.is_location_visible
                      ? profile.approx_lat != null
                        ? "Visible (approximate)"
                        : "On — no point set"
                      : "Hidden"}
                  </p>
                </div>
                <MapPin size={18} className="text-muted-foreground" />
              </div>
            </div>
            <div className="bg-card rounded-xl p-4 border border-border">
              <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1.5">
                <Shield size={12} /> Privacy
              </p>
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Real name</span>
                  <span className="font-medium flex items-center gap-1">
                    {profile.is_name_visible !== false
                      ? <><Eye size={12} /> Visible</>
                      : <><EyeOff size={12} /> Hidden</>}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Profile photo</span>
                  <span className="font-medium flex items-center gap-1">
                    {profile.is_avatar_visible !== false
                      ? <><Eye size={12} /> Visible</>
                      : <><EyeOff size={12} /> Hidden</>}
                  </span>
                </div>
              </div>
            </div>
            <Button onClick={startEdit} variant="outline" className="w-full py-5 rounded-xl">Edit Profile</Button>
            <LeaveWasalSection />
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
              <label className="text-sm font-medium block mb-1.5">What I can offer</label>
              <Textarea
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))}
                placeholder="A short description of what you can offer the community…"
                className="rounded-xl min-h-[88px]"
              />
              <p className="text-[11px] text-muted-foreground mt-1 text-right">{bio.length}/{BIO_MAX}</p>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Street / zone label</label>
              <Input value={streetLabel} onChange={(e) => setStreetLabel(e.target.value)} className="rounded-xl h-12" />
            </div>

            <div className="bg-card rounded-xl p-4 border border-border space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Share approximate location</p>
                  <p className="text-[11px] text-muted-foreground">Visible only to members of your Wasal.</p>
                </div>
                <Switch checked={locVisible} onCheckedChange={setLocVisible} />
              </div>
              {locVisible && (
                <>
                  <Button type="button" variant="outline" onClick={useCurrentLocation} className="w-full rounded-xl">
                    <MapPin size={14} className="mr-2" /> Use current location
                  </Button>
                  <p className="text-[11px] text-muted-foreground text-center">
                    {approxLat != null && approxLng != null
                      ? `≈ ${approxLat.toFixed(3)}, ${approxLng.toFixed(3)} (rounded ~110m)`
                      : "No point set yet"}
                  </p>
                </>
              )}
            </div>

            <div className="bg-card rounded-xl p-4 border border-border space-y-3">
              <div className="flex items-center gap-1.5">
                <Shield size={14} className="text-primary" />
                <p className="text-sm font-semibold">Identity privacy</p>
              </div>
              <p className="text-[11px] text-muted-foreground -mt-1">
                Control how your identity appears to other Wasal members. Hidden values
                are replaced with a neutral label (e.g. "Community Member").
              </p>
              <div className="flex items-center justify-between pt-1">
                <div>
                  <p className="text-sm font-medium">Show my real name</p>
                  <p className="text-[11px] text-muted-foreground">
                    {nameVisible ? "Members see your display name." : "Members see \"Community Member\"."}
                  </p>
                </div>
                <Switch checked={nameVisible} onCheckedChange={setNameVisible} />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Show my profile photo</p>
                  <p className="text-[11px] text-muted-foreground">
                    {avatarVisible ? "Members see your photo / initials." : "Members see a neutral placeholder."}
                  </p>
                </div>
                <Switch checked={avatarVisible} onCheckedChange={setAvatarVisible} />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium block mb-2">Skills</label>
              {Object.keys(grouped).length === 0 ? (
                <p className="text-xs text-muted-foreground">Loading skills…</p>
              ) : (
                <div className="space-y-3">
                  {Object.entries(grouped).map(([cat, items]) => (
                    <div key={cat}>
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1.5">{cat}</p>
                      <div className="flex flex-wrap gap-2">
                        {items.map((s) => {
                          const active = skills.includes(s.name);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setSkills((prev) => active ? prev.filter((x) => x !== s.name) : [...prev, s.name])}
                              className={`px-3 py-1.5 rounded-full text-xs font-medium ${active ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
                            >
                              {s.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
    <p className="text-sm font-medium whitespace-pre-wrap">{value}</p>
  </div>
);

export default ProfilePage;
