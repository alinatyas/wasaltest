import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Moon, Calendar } from "lucide-react";
import { ROUTES, toChatThread } from "@/shared/constants/routes";
import { mosqueService } from "@/services/mosque";
import { toast } from "@/hooks/use-toast";

/**
 * Mosque-only secondary row: Ask the Imam (private DM) + Mosque schedule.
 * Caller is responsible for gating on `gathering_point_type === "mosque"`.
 */
const MosqueQuickRow = ({ wasalId }: { wasalId: string }) => {
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);

  const askImam = async () => {
    setOpening(true);
    try {
      const conv = await mosqueService.askImam(wasalId);
      navigate(toChatThread(conv));
    } catch (e) {
      toast({
        title: "Couldn't open Ask the Imam",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="mx-4 mt-3 grid grid-cols-2 gap-2">
      <button
        onClick={askImam}
        disabled={opening}
        className="flex items-center gap-2 p-3 rounded-xl border border-dashed border-primary/50 text-primary text-xs font-medium disabled:opacity-60"
      >
        <Moon size={14} /> {opening ? "Opening…" : "Ask the Imam"}
      </button>
      <button
        onClick={() => navigate(ROUTES.mosqueSchedule)}
        className="flex items-center gap-2 p-3 rounded-xl border border-dashed border-primary/50 text-primary text-xs font-medium"
      >
        <Calendar size={14} /> Mosque Schedule
      </button>
    </div>
  );
};

export default MosqueQuickRow;
