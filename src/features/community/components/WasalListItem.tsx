import { Users, ChevronRight, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { WasalCard } from "../utils/wasalAdapter";

interface WasalListItemProps {
  wasal: WasalCard;
  distance?: string;
  showBadge?: boolean;
  onClick: () => void;
}

/** Reusable list row shown in FindWasal and GeoDiscovery. */
const WasalListItem = ({ wasal, distance, showBadge = false, onClick }: WasalListItemProps) => (
  <button
    onClick={onClick}
    className="w-full bg-card rounded-xl p-3 flex items-center gap-3 shadow-sm border border-border text-left transition-all active:scale-[0.98]"
  >
    <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
      <MapPin size={18} className="text-primary" />
    </div>

    <div className="flex-1 min-w-0">
      <p className="font-semibold text-sm text-foreground">{wasal.name}</p>
      {showBadge ? (
        <div className="flex items-center gap-2 mt-0.5">
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{wasal.type}</Badge>
          <span className="text-[10px] text-muted-foreground">{wasal.zone}</span>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{wasal.type} · {wasal.zone}</p>
      )}
    </div>

    <div className="flex flex-col items-end gap-0.5">
      <div className="flex items-center gap-1 text-muted-foreground">
        <Users size={12} />
        <span className="text-xs">{wasal.members}</span>
      </div>
      {distance && <span className="text-[10px] text-accent-foreground font-medium">{distance}</span>}
    </div>

    <ChevronRight size={14} className="text-muted-foreground" />
  </button>
);

export default WasalListItem;
