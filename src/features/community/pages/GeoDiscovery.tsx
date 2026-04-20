import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Layers, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { mockWasals, wasalDistances } from "@/data/mock";
import { ROUTES, toJoinWasal } from "@/shared/constants/routes";
import InteractiveMap from "../components/InteractiveMap";
import WasalListItem from "../components/WasalListItem";

const ZONES = ["All Zones", "District 3", "District 5", "District 7"] as const;
type ViewMode = "map" | "list";

const GeoDiscovery = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [selectedZone, setSelectedZone] = useState<string>("All Zones");
  const [viewMode, setViewMode] = useState<ViewMode>("map");

  const filtered = mockWasals.filter((w) => {
    const q = search.toLowerCase();
    const matchesSearch = w.name.toLowerCase().includes(q) || w.zone.toLowerCase().includes(q);
    const matchesZone = selectedZone === "All Zones" || w.zone === selectedZone;
    return matchesSearch && matchesZone;
  });

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Geo Discovery" showBack />

      {/* Search + zone filters */}
      <div className="px-4 pt-3 pb-2 space-y-2">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search communities or zones..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 rounded-xl h-10 text-sm"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {ZONES.map((z) => (
            <FilterChip
              key={z}
              label={z}
              active={selectedZone === z}
              onClick={() => setSelectedZone(z)}
            />
          ))}
        </div>
      </div>

      {/* View toggle */}
      <div className="px-4 flex items-center justify-between mb-2">
        <div className="flex bg-muted rounded-lg p-0.5">
          <ViewToggleButton active={viewMode === "map"} onClick={() => setViewMode("map")} icon={Layers} label="Map" />
          <ViewToggleButton active={viewMode === "list"} onClick={() => setViewMode("list")} icon={Filter} label="List" />
        </div>
        <span className="text-xs text-muted-foreground">{filtered.length} found</span>
      </div>

      {viewMode === "map" && (
        <InteractiveMap
          wasals={mockWasals}
          filteredIds={filtered.map((f) => f.id)}
          onSelectWasal={() => {}}
          onJoinWasal={(id) => navigate(toJoinWasal(id))}
          height={260}
        />
      )}

      <div className="flex-1 px-4 pt-3 overflow-y-auto pb-4">
        {viewMode === "map" && (
          <p className="text-xs font-medium text-muted-foreground mb-2">Nearby Communities</p>
        )}
        <div className="space-y-2">
          {filtered.map((wasal) => (
            <WasalListItem
              key={wasal.id}
              wasal={wasal}
              distance={wasalDistances[wasal.id]}
              showBadge
              onClick={() => navigate(toJoinWasal(wasal.id))}
            />
          ))}
        </div>
        <Button
          onClick={() => navigate(ROUTES.createWasal)}
          variant="outline"
          className="w-full mt-3 py-4 rounded-xl font-semibold text-sm"
        >
          + Create New Wasal
        </Button>
      </div>
    </div>
  );
};

const FilterChip = ({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) => (
  <button
    onClick={onClick}
    className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition-colors ${
      active ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border"
    }`}
  >
    {label}
  </button>
);

const ViewToggleButton = ({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Layers;
  label: string;
}) => (
  <button
    onClick={onClick}
    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
      active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
    }`}
  >
    <Icon size={12} className="inline mr-1" />
    {label}
  </button>
);

export default GeoDiscovery;
