import { useMemo } from "react";
import { UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { welfareService } from "@/services/welfare";
import type { MemberWithProfile } from "@/services/memberships";
import { toast } from "@/hooks/use-toast";
import type { WelfareStatusRow } from "@/shared/types/database";
import { formatRelative } from "../utils/format";

interface ManageWelfareListSheetProps {
  wasalId: string;
  rows: WelfareStatusRow[];
  members: MemberWithProfile[];
  onChange: () => void;
}

const ManageWelfareListSheet = ({ wasalId, rows, members, onChange }: ManageWelfareListSheetProps) => {
  const monitoredById = useMemo(() => new Map(rows.map((r) => [r.user_id, r])), [rows]);

  const toggleMonitor = async (userId: string, on: boolean) => {
    try {
      if (on) {
        await welfareService.upsertProfile(wasalId, userId, {
          is_monitored: true,
          inactivity_threshold_days: 3,
        });
      } else {
        await welfareService.unmonitor(wasalId, userId);
      }
      onChange();
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  const updateThreshold = async (userId: string, days: number) => {
    try {
      await welfareService.upsertProfile(wasalId, userId, {
        is_monitored: true,
        inactivity_threshold_days: days,
      });
      onChange();
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-xl text-xs gap-1">
          <UserCog size={12} /> Manage list
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="h-[85vh] overflow-y-auto rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Welfare List</SheetTitle>
        </SheetHeader>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          Flag members who should receive welfare check-ins (e.g. elderly, solo-living).
        </p>
        <div className="space-y-3">
          {members.map((m) => {
            const r = monitoredById.get(m.user_id);
            const monitored = !!r?.is_monitored;
            return (
              <div key={m.user_id} className="bg-card rounded-xl p-3 border border-border">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{m.profile?.display_name ?? "Member"}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {m.profile?.account_type === "family" ? "Family" : "Individual"}
                    </p>
                  </div>
                  <Switch checked={monitored} onCheckedChange={(v) => toggleMonitor(m.user_id, !!v)} />
                </div>
                {monitored && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Threshold (days)
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        max={60}
                        defaultValue={r?.inactivity_threshold_days ?? 3}
                        onBlur={(e) => {
                          const n = Math.max(1, Math.min(60, Number(e.target.value) || 3));
                          if (n !== r?.inactivity_threshold_days) void updateThreshold(m.user_id, n);
                        }}
                        className="h-8 text-xs rounded-lg"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Last check-in
                      </Label>
                      <p className="text-xs mt-1.5">
                        {r?.last_checkin_at ? formatRelative(r.last_checkin_at) : "—"}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {members.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-4">No approved members yet.</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default ManageWelfareListSheet;
