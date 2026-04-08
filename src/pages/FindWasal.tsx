import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, MapPin, Users, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import AppHeader from "@/components/AppHeader";
import { mockWasals } from "@/data/mockData";

const FindWasal = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const filtered = mockWasals.filter((w) =>
    w.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Find Your Wasal" showBack />
      {/* Map placeholder */}
      <div className="h-44 bg-primary/10 relative flex items-center justify-center">
        <div className="text-center">
          <MapPin size={32} className="text-primary mx-auto mb-1" />
          <p className="text-xs text-muted-foreground">Map View — Nearby Communities</p>
        </div>
        {/* Fake pins */}
        {[
          { top: "20%", left: "30%" },
          { top: "40%", left: "65%" },
          { top: "60%", left: "45%" },
          { top: "25%", left: "75%" },
        ].map((pos, i) => (
          <div key={i} className="absolute w-4 h-4 bg-primary rounded-full border-2 border-primary-foreground shadow" style={pos} />
        ))}
      </div>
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
            <button
              key={wasal.id}
              onClick={() => navigate("/join-wasal/" + wasal.id)}
              className="w-full bg-card rounded-xl p-4 flex items-center gap-3 shadow-sm border border-border text-left transition-all active:scale-[0.98]"
            >
              <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                <MapPin size={20} className="text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-foreground">{wasal.name}</p>
                <p className="text-xs text-muted-foreground">{wasal.type} · {wasal.zone}</p>
              </div>
              <div className="flex items-center gap-1 text-muted-foreground">
                <Users size={14} />
                <span className="text-xs">{wasal.members}</span>
                <ChevronRight size={16} />
              </div>
            </button>
          ))}
        </div>
        <Button
          onClick={() => navigate("/create-wasal")}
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
