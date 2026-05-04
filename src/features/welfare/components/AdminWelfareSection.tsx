import { useMemo } from "react";
import { AlertTriangle, MessageCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { WelfareStatusRow } from "@/shared/types/database";
import type { MemberWithProfile } from "@/services/memberships";
import ManageWelfareListSheet from "./ManageWelfareListSheet";
import { formatRelative } from "../utils/format";

interface AdminWelfareSectionProps {
  wasalId: string;
  rows: WelfareStatusRow[];
  members: MemberWithProfile[];
  loading: boolean;
  onMessage: (userId: string) => void;
  onAcknowledge: (alertId: string) => void;
  onResolve: (alertId: string) => void;
  onNotifyNeighbor: (row: WelfareStatusRow) => void;
  onChange: () => void;
  busyId: string | null;
}

const AdminWelfareSection = ({
  wasalId,
  rows,
  members,
  loading,
  onMessage,
  onAcknowledge,
  onResolve,
  onNotifyNeighbor,
  onChange,
  busyId,
}: AdminWelfareSectionProps) => {
  const alerts = useMemo(() => rows.filter((r) => !!r.open_alert_id), [rows]);
  const fine = useMemo(() => rows.filter((r) => !r.open_alert_id), [rows]);

  return (
    <>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <AlertTriangle size={16} className="text-destructive" />
          Welfare Alerts
        </h3>
        <ManageWelfareListSheet
          wasalId={wasalId}
          rows={rows}
          members={members}
          onChange={onChange}
        />
      </div>

      {loading && (
        <div className="flex justify-center py-6">
          <Loader2 size={18} className="animate-spin text-muted-foreground" />
        </div>
      )}

      {!loading && alerts.length === 0 && (
        <div className="bg-card rounded-xl p-4 border border-border text-center">
          <p className="text-xs text-muted-foreground">No open welfare alerts.</p>
        </div>
      )}

      <div className="space-y-3">
        {alerts.map((r) => (
          <div key={r.user_id} className="bg-card rounded-xl p-4 border border-destructive/40">
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-sm font-semibold">{r.display_name}</h4>
              <span className="text-[10px] bg-destructive/10 text-destructive px-2 py-0.5 rounded-full font-medium">
                {r.days_inactive ?? "?"}d inactive
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              {r.last_checkin_at
                ? `Last check-in: ${formatRelative(r.last_checkin_at)}`
                : "Never checked in."}
              {r.monitoring_reason && ` · ${r.monitoring_reason}`}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" className="rounded-xl text-xs gap-1" onClick={() => onMessage(r.user_id)}>
                <MessageCircle size={12} /> Message
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl text-xs"
                onClick={() => onNotifyNeighbor(r)}
                disabled={busyId === r.user_id}
              >
                Notify Neighbor
              </Button>
              {r.open_alert_id && (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="rounded-xl text-xs"
                    onClick={() => onAcknowledge(r.open_alert_id!)}
                    disabled={busyId === r.open_alert_id}
                  >
                    Acknowledge
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="rounded-xl text-xs"
                    onClick={() => onResolve(r.open_alert_id!)}
                    disabled={busyId === r.open_alert_id}
                  >
                    Resolve
                  </Button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {fine.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2 mt-4">Monitored — all clear</h3>
          <div className="space-y-2">
            {fine.map((r) => (
              <div key={r.user_id} className="bg-card rounded-xl p-3 border border-border flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{r.display_name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {r.last_checkin_at ? `Last: ${formatRelative(r.last_checkin_at)}` : "No check-ins yet"}
                  </p>
                </div>
                <Button size="sm" variant="ghost" className="text-xs rounded-xl" onClick={() => onMessage(r.user_id)}>
                  <MessageCircle size={12} />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

export default AdminWelfareSection;
