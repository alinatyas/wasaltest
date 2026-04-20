import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { mockWasals } from "@/data/mock";
import { ROUTES, toJoinWasal } from "@/shared/constants/routes";
import InteractiveMap from "../components/InteractiveMap";
import WasalListItem from "../components/WasalListItem";

const FindWasal = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const filtered = mockWasals.filter((w) =>
    w.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Find Your Wasal" showBack />

      <InteractiveMap
        wasals={mockWasals}
        filteredIds={filtered.map((f) => f.id)}
        onSelectWasal={() => {}}
        onJoinWasal={(id) => navigate(toJoinWasal(id))}
        height={200}
      />

      <div className="flex-1 px-4 pt-4">
        <div className="relative mb-4">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or zone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 rounded-xl h-11"
          />
        </div>

        <div className="space-y-3">
          {filtered.map((wasal) => (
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
