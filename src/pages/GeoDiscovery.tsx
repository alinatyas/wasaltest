import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, MapPin, Users, ChevronRight, Navigation, Layers, Filter, LocateFixed } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import AppHeader from "@/components/AppHeader";
import { mockWasals } from "@/data/mockData";
import { Badge } from "@/components/ui/badge";

const zones = ["All Zones", "District 3", "District 5", "District 7"];

const typeColors: Record<string, string> = {
  Mosque: "bg-primary text-primary-foreground",
  Residential: "bg-accent text-accent-foreground",
  Majlis: "bg-secondary text-secondary-foreground",
  "Social Center": "bg-muted text-foreground",
};

const pinPositions = [
  { top: "28%", left: "25%", wasal: mockWasals[0] },
  { top: "48%", left: "68%", wasal: mockWasals[1] },
  { top: "62%", left: "38%", wasal: mockWasals[2] },
  { top: "22%", left: "72%", wasal: mockWasals[3] },
];

const GeoDiscovery = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [selectedZone, setSelectedZone] = useState("All Zones");
  const [selectedPin, setSelectedPin] = useState<string | null>(null);
  const [located, setLocated] = useState(false);
  const [viewMode, setViewMode] = useState<"map" | "list">("map");

  const filtered = mockWasals.filter((w) => {
    const matchSearch = w.name.toLowerCase().includes(search.toLowerCase()) ||
      w.zone.toLowerCase().includes(search.toLowerCase());
    const matchZone = selectedZone === "All Zones" || w.zone === selectedZone;
    return matchSearch && matchZone;
  });

  const distances = ["0.3 km", "1.2 km", "0.8 km", "2.1 km"];

  const handleLocateMe = () => {
    setLocated(true);
    setTimeout(() => setLocated(false), 3000);
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Geo Discovery" showBack />

      {/* Search + filters */}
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

      {/* View toggle */}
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

      {viewMode === "map" ? (
        /* Interactive Map */
        <div className="mx-4 rounded-2xl overflow-hidden border border-border relative" style={{ height: 260 }}>
          {/* Grid map background */}
          <div className="absolute inset-0 bg-primary/5">
            <svg width="100%" height="100%" className="opacity-20">
              {Array.from({ length: 12 }).map((_, i) => (
                <line key={`h${i}`} x1="0" y1={i * 22} x2="100%" y2={i * 22} stroke="hsl(var(--primary))" strokeWidth="0.5" />
              ))}
              {Array.from({ length: 16 }).map((_, i) => (
                <line key={`v${i}`} x1={i * 22} y1="0" x2={i * 22} y2="100%" stroke="hsl(var(--primary))" strokeWidth="0.5" />
              ))}
            </svg>
            {/* Road-like lines */}
            <div className="absolute top-1/2 left-0 right-0 h-[2px] bg-primary/15" />
            <div className="absolute top-0 bottom-0 left-1/3 w-[2px] bg-primary/15" />
            <div className="absolute top-0 bottom-0 left-2/3 w-[2px] bg-primary/15" />
            <div className="absolute top-1/4 left-0 right-0 h-[2px] bg-primary/10" />
            <div className="absolute top-3/4 left-0 right-0 h-[2px] bg-primary/10" />
          </div>

          {/* "You are here" pin */}
          {located && (
            <div className="absolute z-20 animate-pulse" style={{ top: "45%", left: "50%" }}>
              <div className="w-4 h-4 bg-blue-500 rounded-full border-2 border-white shadow-lg" />
              <div className="absolute -inset-3 bg-blue-400/20 rounded-full animate-ping" />
            </div>
          )}

          {/* Community pins */}
          {pinPositions.map((pin, i) => {
            const isFiltered = filtered.some((f) => f.id === pin.wasal.id);
            if (!isFiltered) return null;
            const isSelected = selectedPin === pin.wasal.id;
            return (
              <button
                key={pin.wasal.id}
                onClick={() => setSelectedPin(isSelected ? null : pin.wasal.id)}
                className="absolute z-10 transition-transform"
                style={{ top: pin.top, left: pin.left, transform: `translate(-50%, -50%) ${isSelected ? "scale(1.3)" : "scale(1)"}` }}
              >
                <div className={`flex flex-col items-center ${isSelected ? "drop-shadow-lg" : ""}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shadow-md border-2 border-card ${isSelected ? "bg-accent" : "bg-primary"}`}>
                    <MapPin size={16} className="text-primary-foreground" />
                  </div>
                  <div className="w-0 h-0 border-l-[5px] border-r-[5px] border-t-[6px] border-l-transparent border-r-transparent border-t-primary -mt-0.5" />
                  {isSelected && (
                    <div className="absolute top-full mt-1 bg-card rounded-lg shadow-lg border border-border p-2 min-w-[140px] text-left">
                      <p className="font-semibold text-xs text-foreground">{pin.wasal.name}</p>
                      <p className="text-[10px] text-muted-foreground">{pin.wasal.type} · {distances[i]}</p>
                      <div className="flex items-center gap-1 mt-1 text-[10px] text-muted-foreground">
                        <Users size={10} /> {pin.wasal.members} members
                      </div>
                      <Button
                        size="sm"
                        className="w-full mt-2 h-6 text-[10px] rounded-md"
                        onClick={(e) => { e.stopPropagation(); navigate("/join-wasal/" + pin.wasal.id); }}
                      >
                        View & Join
                      </Button>
                    </div>
                  )}
                </div>
              </button>
            );
          })}

          {/* Locate me button */}
          <button
            onClick={handleLocateMe}
            className="absolute bottom-3 right-3 z-20 w-9 h-9 bg-card rounded-full shadow-md border border-border flex items-center justify-center transition-colors hover:bg-accent"
          >
            <LocateFixed size={18} className={located ? "text-blue-500" : "text-muted-foreground"} />
          </button>

          {/* Compass */}
          <div className="absolute top-3 right-3 z-20 w-7 h-7 bg-card/80 rounded-full flex items-center justify-center border border-border">
            <Navigation size={14} className="text-primary rotate-45" />
          </div>
        </div>
      ) : null}

      {/* List view */}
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
