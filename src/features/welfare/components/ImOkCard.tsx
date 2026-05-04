import { Heart, Check, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isSameDay, formatRelative } from "../utils/format";
import type { WelfareCheckin } from "@/shared/types/database";

interface ImOkCardProps {
  isMonitored: boolean;
  last: WelfareCheckin | null;
  onCheckIn: () => void;
  loading: boolean;
}

const ImOkCard = ({ isMonitored, last, onCheckIn, loading }: ImOkCardProps) => {
  const checkedToday = last ? isSameDay(last.checked_in_at) : false;
  return (
    <div className="bg-primary/10 rounded-xl p-5 text-center border border-primary/20">
      <div className="w-14 h-14 bg-primary rounded-full flex items-center justify-center mx-auto mb-3">
        <Heart size={28} className="text-primary-foreground" />
      </div>
      {checkedToday ? (
        <>
          <h3 className="font-bold text-foreground mb-1">You're checked in today!</h3>
          <p className="text-xs text-muted-foreground mb-3">
            Last check-in: {formatRelative(last!.checked_in_at)}
          </p>
        </>
      ) : (
        <>
          <h3 className="font-bold text-foreground mb-1">Press I'm OK today</h3>
          <p className="text-xs text-muted-foreground mb-3">
            {last ? `Last check-in: ${formatRelative(last.checked_in_at)}` : "No check-ins yet."}
          </p>
        </>
      )}
      <Button onClick={onCheckIn} disabled={loading || checkedToday} className="rounded-xl gap-2">
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
        {checkedToday ? "Checked in" : "I'm OK"}
      </Button>
      {isMonitored && (
        <p className="text-[10px] text-muted-foreground mt-3 flex items-center justify-center gap-1">
          <ShieldCheck size={12} /> You are on this community's welfare list.
        </p>
      )}
    </div>
  );
};

export default ImOkCard;
