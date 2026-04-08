import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Users, ChevronRight, Layers, Filter, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import AppHeader from "@/components/AppHeader";
import InteractiveMap from "@/components/InteractiveMap";
import { mockWasals } from "@/data/mockData";
import { Badge } from "@/components/ui/badge";

const zones = ["All Zones", "District 3", "District 5", "District 7"];
const distances = ["0.3 km", "1.2 km", "0.8 km", "2.1 km"];

const GeoDiscovery = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [selectedZone, setSelectedZone] = useState("All Zones");
  const [viewMode, setViewMode] = useState<"map" | "list">("map");

  const filtered = mockWasals.filter((w) => {
    const matchSearch = w.name.toLowerCase().includes(search.toLowerCase()) ||
      w.zone.toLowerCase().includes(search.toLowerCase());
    const matchZone = selectedZone === "All Zones" || w.zone === selectedZone;
    return matchSearch && matchZone;
  });

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Geo Discovery" showBack />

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
          {zones.map((z) => (
            <button
              key={z}
              onClick={() => setSelectedZone(z)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition-colors ${
                selectedZone === z
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border"
              }`}
            >
              {z}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 flex items-center justify-between mb-2">
        <div className="flex bg-muted rounded-lg p-0.5">
          <button
            onClick={() => setViewMode("map")}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              viewMode === "map" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            <Layers size={12} className="inline mr-1" />Map
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              viewMode === "list" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            <Filter size={12} className="inline mr-1" />List
          </button>
        </div>
        <span className="text-xs text-muted-foreground">{filtered.length} found</span>
      </div>

      {viewMode === "map" && (
        <InteractiveMap
          wasals={mockWasals}
          filteredIds={filtered.map((f) => f.id)}
          onSelectWasal={() => {}}
          onJoinWasal={(id) => navigate("/join-wasal/" + id)}
          height={260}
        />
      )}

      <div className="flex-1 px-4 pt-3 overflow-y-auto pb-4">
        {viewMode === "map" && <p className="text-xs font-medium text-muted-foreground mb-2">Nearby Communities</p>}
        <div className="space-y-2">
          {filtered.map((wasal, i) => (
            <button
              key={wasal.id}
              onClick={() => navigate("/join-wasal/" + wasal.id)}
              className="w-full bg-card rounded-xl p-3 flex items-center gap-3 shadow-sm border border-border text-left transition-all active:scale-[0.98]"
            >
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                <MapPin size={18} className="text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-foreground">{wasal.name}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{wasal.type}</Badge>
                  <span className="text-[10px] text-muted-foreground">{wasal.zone}</span>
                </div>
              </div>
              <div className="flex flex-col items-end gap-0.5">
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Users size={12} />
                  <span className="text-xs">{wasal.members}</span>
                </div>
                <span className="text-[10px] text-accent-foreground font-medium">{distances[i]}</span>
              </div>
              <ChevronRight size={14} className="text-muted-foreground" />
            </button>
          ))}
        </div>
        <Button
          onClick={() => navigate("/create-wasal")}
          variant="outline"
          className="w-full mt-3 py-4 rounded-xl font-semibold text-sm"
        >
          + Create New Wasal
        </Button>
      </div>
    </div>
  );
};

export default GeoDiscovery;
