import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES, toJoinWasal } from "@/shared/constants/routes";
import { wasalsService } from "@/services/wasals";
import type { Wasal } from "@/shared/types/database";
import InteractiveMap from "../components/InteractiveMap";
import WasalListItem from "../components/WasalListItem";
import { wasalToCard } from "../utils/wasalAdapter";

const FindWasal = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [wasals, setWasals] = useState<Wasal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    wasalsService
      .list()
      .then((rows) => { if (!cancelled) setWasals(rows); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const filtered = wasals.filter((w) => w.name.toLowerCase().includes(search.toLowerCase()));
  const cards = filtered.map(wasalToCard);

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Find Your Wasal" showBack />

      <InteractiveMap
        wasals={cards}
        filteredIds={cards.map((f) => f.id)}
        onSelectWasal={() => {}}
        onJoinWasal={(id) => navigate(toJoinWasal(id))}
        height={200}
      />

      <div className="flex-1 px-4 pt-4 overflow-y-auto">
        <div className="relative mb-4">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or zone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 rounded-xl h-11"
          />
        </div>

        {loading && <p className="text-sm text-muted-foreground py-8 text-center">Loading communities…</p>}
        {!loading && cards.length === 0 && (
          <p className="text-sm text-muted-foreground py-8 text-center">
            No communities yet. Be the first to create one!
          </p>
        )}

        <div className="space-y-3">
          {cards.map((wasal) => (
            <WasalListItem
              key={wasal.id}
              wasal={wasal}
              onClick={() => navigate(toJoinWasal(wasal.id))}
            />
          ))}
        </div>

        <Button
          onClick={() => navigate(ROUTES.createWasal)}
          variant="outline"
          className="w-full mt-4 py-5 rounded-xl font-semibold"
        >
          + Create New Wasal
        </Button>
      </div>
    </div>
  );
};

export default FindWasal;
