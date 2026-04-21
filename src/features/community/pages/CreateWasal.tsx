import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Landmark, Users, Home as HomeIcon, CheckCircle2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { wasalsService } from "@/services/wasals";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "../hooks/useActiveWasal";
import { useGeolocation } from "../hooks/useGeolocation";
import { DEFAULT_CENTER, type LatLng } from "../utils/geo";
import LeafletMap from "../components/LeafletMap";
import { toast } from "@/hooks/use-toast";
import type { GatheringPointType, MembershipPolicy } from "@/shared/types/database";

const COMMUNITY_TYPES: { id: GatheringPointType; label: string; icon: typeof Landmark }[] = [
  { id: "mosque", label: "Mosque", icon: Landmark },
  { id: "majlis", label: "Majlis", icon: Users },
  { id: "social_center", label: "Social Center", icon: Building2 },
  { id: "residential", label: "Residential", icon: HomeIcon },
];

const MEMBERSHIP_OPTIONS: { id: MembershipPolicy; label: string }[] = [
  { id: "open", label: "Open — Anyone can join" },
  { id: "approval", label: "Approval — Admin must approve" },
  { id: "invite_only", label: "Invite Only — By invitation" },
];

const TOTAL_STEPS = 3;

const CreateWasal = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { setActive } = useActiveWasal();
  const { position: userPos } = useGeolocation();
  const [step, setStep] = useState(0);
  const [createdName, setCreatedName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [type, setType] = useState<GatheringPointType | "">("");
  const [name, setName] = useState("");
  const [policy, setPolicy] = useState<MembershipPolicy | "">("");
  const [phone, setPhone] = useState("");
  const [zone, setZone] = useState("");
  const [address, setAddress] = useState("");
  const [pickedPoint, setPickedPoint] = useState<LatLng | null>(null);

  const handleCreate = async () => {
    if (!user || !type || !policy || !name) return;
    setSubmitting(true);
    try {
      const created = await wasalsService.create(
        {
          name,
          gathering_point_type: type,
          membership_policy: policy,
          admin_contact_phone: phone || undefined,
          zone_label: zone || undefined,
          address: address || undefined,
          center_lat: pickedPoint?.lat,
          center_lng: pickedPoint?.lng,
        },
        user.id,
      );
      setActive(created);
      setCreatedName(created.name);
      setStep(TOTAL_STEPS);
    } catch (e) {
      toast({ title: "Couldn't create Wasal", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (step === TOTAL_STEPS) {
    return <CreatedSuccess name={createdName} onContinue={() => navigate(ROUTES.home)} />;
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Create Wasal" showBack />
      <div className="flex-1 px-5 pt-6 overflow-y-auto">
        <ProgressBar current={step} total={TOTAL_STEPS} />

        {step === 0 && (
          <div className="animate-fade-in">
            <h2 className="text-lg font-bold mb-1">What type of community?</h2>
            <p className="text-sm text-muted-foreground mb-6">Choose the category that best fits</p>
            <div className="grid grid-cols-2 gap-3">
              {COMMUNITY_TYPES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setType(t.id)}
                  className={`p-5 rounded-xl border flex flex-col items-center gap-2 transition-all ${
                    type === t.id ? "border-primary bg-primary/10" : "border-border bg-card"
                  }`}
                >
                  <t.icon size={28} className={type === t.id ? "text-primary" : "text-muted-foreground"} />
                  <span className="text-sm font-medium">{t.label}</span>
                </button>
              ))}
            </div>
            <Button onClick={() => setStep(1)} className="w-full mt-6 py-6 rounded-xl text-base font-semibold" disabled={!type}>
              Next
            </Button>
          </div>
        )}

        {step === 1 && (
          <div className="animate-fade-in">
            <h2 className="text-lg font-bold mb-1">Name your community</h2>
            <p className="text-sm text-muted-foreground mb-6">Choose a clear, recognizable name</p>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Al-Noor Community" className="rounded-xl h-12 mb-4" />
            <h3 className="text-sm font-medium mb-2">Membership Type</h3>
            <div className="space-y-2 mb-6">
              {MEMBERSHIP_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setPolicy(opt.id)}
                  className={`w-full p-3 rounded-xl border text-left text-sm transition-all ${
                    policy === opt.id ? "border-primary bg-primary/10 text-primary font-medium" : "border-border bg-card"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Button onClick={() => setStep(2)} className="w-full py-6 rounded-xl text-base font-semibold" disabled={!name || !policy}>
              Next
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="animate-fade-in">
            <h2 className="text-lg font-bold mb-1">Contact & Location</h2>
            <p className="text-sm text-muted-foreground mb-4">Tap the map to drop a pin where your community is</p>

            <div className="space-y-4">
              <Input placeholder="Contact phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-xl h-12" />
              <Input placeholder="Zone / District" value={zone} onChange={(e) => setZone(e.target.value)} className="rounded-xl h-12" />
              <Input placeholder="Address (optional)" value={address} onChange={(e) => setAddress(e.target.value)} className="rounded-xl h-12" />

              <div>
                <label className="text-sm font-medium block mb-1.5">Location pin</label>
                <LeafletMap
                  center={pickedPoint ?? userPos ?? DEFAULT_CENTER}
                  zoom={userPos ? 13 : 11}
                  userPosition={userPos}
                  onPick={setPickedPoint}
                  pickedPoint={pickedPoint}
                  height={220}
                />
                <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1">
                  <MapPin size={11} />
                  {pickedPoint
                    ? `Pinned at ${pickedPoint.lat.toFixed(4)}, ${pickedPoint.lng.toFixed(4)}`
                    : "No pin yet — tap the map (optional, but helps members find you)"}
                </p>
              </div>
            </div>

            <Button onClick={handleCreate} className="w-full mt-6 py-6 rounded-xl text-base font-semibold" disabled={submitting}>
              {submitting ? "Creating…" : "Create Wasal"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

const ProgressBar = ({ current, total }: { current: number; total: number }) => (
  <div className="flex gap-2 mb-6">
    {Array.from({ length: total }).map((_, i) => (
      <div key={i} className={`flex-1 h-1.5 rounded-full ${i <= current ? "bg-primary" : "bg-border"}`} />
    ))}
  </div>
);

const CreatedSuccess = ({ name, onContinue }: { name: string; onContinue: () => void }) => (
  <div className="flex flex-col h-full bg-background">
    <AppHeader title="Wasal Created" />
    <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
      <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-4 animate-fade-in">
        <CheckCircle2 size={44} className="text-primary" />
      </div>
      <h2 className="text-xl font-bold mb-2">"{name}" is Live!</h2>
      <p className="text-muted-foreground text-sm mb-8">You're the main admin. Start inviting neighbors!</p>
      <Button onClick={onContinue} className="w-full py-6 rounded-xl text-base font-semibold">
        Go to Home
      </Button>
    </div>
  </div>
);

export default CreateWasal;
