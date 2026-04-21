import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService, type MemberWithProfile } from "@/services/memberships";
import { mosqueService } from "@/services/mosque";
import { toast } from "@/hooks/use-toast";
import type { MosqueSettings } from "@/shared/types/database";

const CALC_METHODS = ["MWL", "ISNA", "Egypt", "Makkah", "Karachi", "Dubai", "Kuwait", "Qatar"];

const MosqueAdminSettings = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal, loading } = useActiveWasal();
  const [settings, setSettings] = useState<MosqueSettings | null>(null);
  const [members, setMembers] = useState<MemberWithProfile[]>([]);
  const [imamId, setImamId] = useState<string>("");
  const [calcMethod, setCalcMethod] = useState<string>("MWL");
  const [asrMethod, setAsrMethod] = useState<"Standard" | "Hanafi">("Standard");
  const [saving, setSaving] = useState(false);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (loading || !wasal || !user) return;
    if (wasal.gathering_point_type !== "mosque") {
      navigate(ROUTES.admin, { replace: true });
      return;
    }
    Promise.all([
      membershipsService.getMyMembership(wasal.id, user.id),
      mosqueService.getSettings(wasal.id),
      membershipsService.listApprovedMembers(wasal.id, user.id),
    ]).then(([m, s, mem]) => {
      const ok = m?.role === "main_admin" || m?.role === "deputy_admin";
      if (!ok) {
        navigate(ROUTES.home, { replace: true });
        return;
      }
      setAllowed(true);
      setMembers(mem);
      if (s) {
        setSettings(s);
        setImamId(s.imam_user_id ?? "");
        setCalcMethod(s.calc_method);
        setAsrMethod(s.asr_method === "Hanafi" ? "Hanafi" : "Standard");
      }
    });
  }, [wasal, user, loading, navigate]);

  const save = async () => {
    if (!wasal) return;
    setSaving(true);
    try {
      const s = await mosqueService.upsertSettings({
        wasal_id: wasal.id,
        imam_user_id: imamId || null,
        calc_method: calcMethod,
        asr_method: asrMethod,
      });
      setSettings(s);
      toast({ title: "Mosque settings saved" });
    } catch (e) {
      toast({ title: "Save failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (!allowed) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Mosque Settings" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Mosque Settings" showBack />
      <div className="flex-1 px-5 pt-5 space-y-5 overflow-y-auto pb-6">
        <div>
          <label className="text-sm font-medium block mb-1.5">Imam</label>
          <p className="text-[11px] text-muted-foreground mb-2">
            The selected member receives all "Ask the Imam" private messages.
          </p>
          <select
            value={imamId}
            onChange={(e) => setImamId(e.target.value)}
            className="w-full h-12 rounded-xl border border-border bg-card px-3 text-sm"
          >
            <option value="">— No Imam configured —</option>
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.profile?.display_name ?? "Member"}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Calculation method</label>
          <select
            value={calcMethod}
            onChange={(e) => setCalcMethod(e.target.value)}
            className="w-full h-12 rounded-xl border border-border bg-card px-3 text-sm"
          >
            {CALC_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Asr method</label>
          <div className="grid grid-cols-2 gap-2">
            {(["Standard", "Hanafi"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setAsrMethod(m)}
                className={`p-3 rounded-xl text-sm font-medium border ${
                  asrMethod === m
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <Button onClick={save} disabled={saving} className="w-full py-6 rounded-xl text-base font-semibold">
          {saving ? "Saving…" : "Save mosque settings"}
        </Button>
      </div>
    </div>
  );
};

export default MosqueAdminSettings;
