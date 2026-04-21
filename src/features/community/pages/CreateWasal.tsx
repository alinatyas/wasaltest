import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Landmark, Users, Home as HomeIcon, CheckCircle2, MapPin, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { wasalsService } from "@/services/wasals";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "../hooks/useActiveWasal";
import { useGeolocation } from "../hooks/useGeolocation";
import { DEFAULT_CENTER, type LatLng } from "../utils/geo";
import LeafletMap from "../components/LeafletMap";
import { toast } from "@/hooks/use-toast";
import type { GatheringPointType, MembershipPolicy, ZoneData } from "@/shared/types/database";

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

/** Steps: 0 type · 1 name+policy · 2 contact · 3 draw zone */
const TOTAL_STEPS = 4;

const MIN_RADIUS_M = 100;
const MAX_RADIUS_M = 2000;
const DEFAULT_RADIUS_M = 400;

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
  const [radiusM, setRadiusM] = useState<number>(DEFAULT_RADIUS_M);
  const [reverseLoading, setReverseLoading] = useState(false);
  const editedRef = useRef<{ zone: boolean; address: boolean }>({ zone: false, address: false });

  // Reverse-geocode the dropped pin via Nominatim (OSM). Free, no API key.
  useEffect(() => {
    if (!pickedPoint) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setReverseLoading(true);
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pickedPoint.lat}&lon=${pickedPoint.lng}&zoom=16&addressdetails=1`;
        const res = await fetch(url, {
          signal: ctrl.signal,
          headers: { "Accept-Language": navigator.language || "en" },
        });
        if (!res.ok) throw new Error(`Reverse geocode failed (${res.status})`);
        const data = await res.json();
        const a = data.address ?? {};
        const zoneGuess =
          a.neighbourhood || a.suburb || a.quarter || a.city_district || a.district || a.village || a.town || a.city || "";
        const addrParts = [a.house_number, a.road, a.suburb || a.neighbourhood, a.city || a.town || a.village]
          .filter(Boolean);
        const addrGuess = addrParts.length ? addrParts.join(", ") : data.display_name ?? "";

        if (!editedRef.current.zone && zoneGuess) setZone(zoneGuess);
        if (!editedRef.current.address && addrGuess) setAddress(addrGuess);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.warn("Reverse geocoding failed", err);
        }
      } finally {
        setReverseLoading(false);
      }
    }, 350);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [pickedPoint]);

  const handleCreate = async () => {
    if (!user || !type || !policy || !name || !pickedPoint) return;
    setSubmitting(true);
    try {
      const zoneData: ZoneData = {
        type: "circle",
        center: { lat: pickedPoint.lat, lng: pickedPoint.lng },
        radius_meters: radiusM,
      };
      const created = await wasalsService.create(
        {
          name,
          gathering_point_type: type,
          membership_policy: policy,
          admin_contact_phone: phone || undefined,
          zone_label: zone || undefined,
          address: address || undefined,
          center_lat: pickedPoint.lat,
          center_lng: pickedPoint.lng,
          radius_meters: radiusM,
          zone_data: zoneData,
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
              Next — Draw Zone
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="animate-fade-in">
            <h2 className="text-lg font-bold mb-1">Contact details</h2>
            <p className="text-sm text-muted-foreground mb-4">How can members reach you? (optional)</p>
            <div className="space-y-4">
              <Input
                placeholder="Contact phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-xl h-12"
              />
              <div className="relative">
                <Input
                  placeholder="Zone / District (auto-fills from map)"
                  value={zone}
                  onChange={(e) => {
                    editedRef.current.zone = true;
                    setZone(e.target.value);
                  }}
                  className="rounded-xl h-12 pr-10"
                />
                {reverseLoading && (
                  <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />
                )}
              </div>
              <div className="relative">
                <Input
                  placeholder="Address (auto-fills from map)"
                  value={address}
                  onChange={(e) => {
                    editedRef.current.address = true;
                    setAddress(e.target.value);
                  }}
                  className="rounded-xl h-12 pr-10"
                />
                {reverseLoading && (
                  <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />
                )}
              </div>
            </div>
            <Button onClick={() => setStep(3)} className="w-full mt-6 py-6 rounded-xl text-base font-semibold">
              Next — Draw Zone
            </Button>
          </div>
        )}

        {step === 3 && (
          <div className="animate-fade-in pb-6">
            <h2 className="text-lg font-bold mb-1">Draw your Wasal zone</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Tap the map to set the center, then size the coverage area.
              <span className="block text-[11px] mt-1 opacity-80">
                Phase 1: circle (center + radius). Polygon drawing coming soon.
              </span>
            </p>

            <LeafletMap
              center={pickedPoint ?? userPos ?? DEFAULT_CENTER}
              zoom={userPos ? 14 : 12}
              userPosition={userPos}
              onPick={setPickedPoint}
              pickedPoint={pickedPoint}
              pickedRadiusM={pickedPoint ? radiusM : undefined}
              height={280}
            />

            <p className="text-[11px] text-muted-foreground mt-2 flex items-center gap-1">
              <MapPin size={11} />
              {pickedPoint
                ? `Center: ${pickedPoint.lat.toFixed(4)}, ${pickedPoint.lng.toFixed(4)}`
                : "No center yet — tap the map to drop a pin."}
            </p>

            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium">Coverage radius</label>
                <span className="text-sm font-semibold text-primary">
                  {radiusM >= 1000 ? `${(radiusM / 1000).toFixed(1)} km` : `${radiusM} m`}
                </span>
              </div>
              <Slider
                value={[radiusM]}
                min={MIN_RADIUS_M}
                max={MAX_RADIUS_M}
                step={50}
                onValueChange={(v) => setRadiusM(v[0])}
                disabled={!pickedPoint}
              />
              <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                <span>{MIN_RADIUS_M} m</span>
                <span>{MAX_RADIUS_M} m</span>
              </div>
            </div>

            <Button
              onClick={handleCreate}
              className="w-full mt-6 py-6 rounded-xl text-base font-semibold"
              disabled={submitting || !pickedPoint}
            >
              {submitting ? "Creating…" : !pickedPoint ? "Tap map to set center" : "Create Wasal"}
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
