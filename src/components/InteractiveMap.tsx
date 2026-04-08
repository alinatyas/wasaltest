import { useState, useRef, useCallback } from "react";
import { MapPin, Users, Navigation, LocateFixed, Plus, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MapWasal {
  id: string;
  name: string;
  type: string;
  members: number;
  zone: string;
  lat: number;
  lng: number;
}

interface InteractiveMapProps {
  wasals: MapWasal[];
  filteredIds: string[];
  onSelectWasal: (id: string) => void;
  onJoinWasal: (id: string) => void;
  height?: number;
}

const distances: Record<string, string> = {
  "1": "0.3 km",
  "2": "1.2 km",
  "3": "0.8 km",
  "4": "2.1 km",
};

const typeEmoji: Record<string, string> = {
  Mosque: "🕌",
  Residential: "🏘️",
  Majlis: "☕",
  "Social Center": "🏛️",
};

// Normalized positions within a 0-100 coordinate space
const pinCoords: Record<string, { x: number; y: number }> = {
  "1": { x: 28, y: 32 },
  "2": { x: 68, y: 22 },
  "3": { x: 42, y: 65 },
  "4": { x: 75, y: 55 },
};

const InteractiveMap = ({ wasals, filteredIds, onSelectWasal, onJoinWasal, height = 280 }: InteractiveMapProps) => {
  const [selectedPin, setSelectedPin] = useState<string | null>(null);
  const [located, setLocated] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const mapRef = useRef<HTMLDivElement>(null);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-pin]')) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }, [pan]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    const maxPan = 80 * (zoom - 1);
    setPan({
      x: Math.max(-maxPan, Math.min(maxPan, dragStart.current.panX + dx)),
      y: Math.max(-maxPan, Math.min(maxPan, dragStart.current.panY + dy)),
    });
  }, [isDragging, zoom]);

  const handlePointerUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.3, 2.5));
  const handleZoomOut = () => {
    setZoom((z) => {
      const newZ = Math.max(z - 0.3, 1);
      if (newZ === 1) setPan({ x: 0, y: 0 });
      return newZ;
    });
  };

  const handleLocateMe = () => {
    setLocated(true);
    setPan({ x: 0, y: 0 });
    setZoom(1.5);
    setTimeout(() => setLocated(false), 4000);
  };

  const handlePinClick = (id: string) => {
    setSelectedPin((prev) => (prev === id ? null : id));
    onSelectWasal(id);
  };

  return (
    <div
      ref={mapRef}
      className="relative overflow-hidden rounded-2xl border border-border mx-4 select-none cursor-grab active:cursor-grabbing"
      style={{ height }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Map surface */}
      <div
        className="absolute inset-0 transition-transform duration-150 ease-out"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "center center",
        }}
      >
        {/* Terrain background */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.06] via-accent/[0.04] to-primary/[0.08]" />

        {/* Block areas */}
        <div className="absolute top-[10%] left-[10%] w-[25%] h-[30%] rounded-lg bg-primary/[0.06] border border-primary/10" />
        <div className="absolute top-[15%] left-[55%] w-[30%] h-[25%] rounded-lg bg-accent/[0.06] border border-accent/10" />
        <div className="absolute top-[50%] left-[20%] w-[35%] h-[28%] rounded-lg bg-primary/[0.06] border border-primary/10" />
        <div className="absolute top-[48%] left-[62%] w-[25%] h-[30%] rounded-lg bg-accent/[0.06] border border-accent/10" />

        {/* Roads - horizontal */}
        <div className="absolute top-[45%] left-0 right-0 h-[6px] bg-muted/60 rounded-full" />
        <div className="absolute top-[20%] left-[5%] right-[5%] h-[3px] bg-muted/40 rounded-full" />
        <div className="absolute top-[75%] left-[10%] right-[10%] h-[3px] bg-muted/40 rounded-full" />

        {/* Roads - vertical */}
        <div className="absolute left-[48%] top-0 bottom-0 w-[6px] bg-muted/60 rounded-full" />
        <div className="absolute left-[25%] top-[5%] bottom-[5%] w-[3px] bg-muted/40 rounded-full" />
        <div className="absolute left-[72%] top-[10%] bottom-[10%] w-[3px] bg-muted/40 rounded-full" />

        {/* Intersection circles */}
        <div className="absolute top-[43.5%] left-[46.5%] w-3 h-3 rounded-full bg-muted/40" />
        <div className="absolute top-[44%] left-[23.5%] w-2 h-2 rounded-full bg-muted/30" />
        <div className="absolute top-[44%] left-[70.5%] w-2 h-2 rounded-full bg-muted/30" />

        {/* Small buildings/blocks */}
        {[
          { t: "14%", l: "14%", w: 16, h: 12 },
          { t: "18%", l: "22%", w: 12, h: 14 },
          { t: "28%", l: "16%", w: 14, h: 10 },
          { t: "20%", l: "60%", w: 18, h: 12 },
          { t: "24%", l: "72%", w: 10, h: 14 },
          { t: "55%", l: "28%", w: 16, h: 12 },
          { t: "60%", l: "38%", w: 12, h: 14 },
          { t: "52%", l: "66%", w: 14, h: 16 },
          { t: "62%", l: "74%", w: 10, h: 10 },
        ].map((b, i) => (
          <div
            key={i}
            className="absolute bg-card/60 border border-border/40 rounded-sm"
            style={{ top: b.t, left: b.l, width: b.w, height: b.h }}
          />
        ))}

        {/* Park/green area */}
        <div className="absolute top-[82%] left-[35%] w-[30%] h-[12%] rounded-xl bg-primary/10 border border-primary/15 flex items-center justify-center">
          <span className="text-[8px] text-primary/50 font-medium">🌳 Park</span>
        </div>

        {/* "You are here" marker */}
        {located && (
          <div className="absolute z-30" style={{ top: "46%", left: "49%" }}>
            <div className="relative">
              <div className="w-4 h-4 bg-blue-500 rounded-full border-[2.5px] border-white shadow-lg shadow-blue-500/30 z-10 relative" />
              <div className="absolute -inset-4 bg-blue-400/15 rounded-full animate-ping" />
              <div className="absolute -inset-8 bg-blue-400/8 rounded-full animate-pulse" />
            </div>
          </div>
        )}

        {/* Community pins */}
        {wasals.map((wasal) => {
          if (!filteredIds.includes(wasal.id)) return null;
          const coords = pinCoords[wasal.id];
          if (!coords) return null;
          const isSelected = selectedPin === wasal.id;

          return (
            <button
              key={wasal.id}
              data-pin
              onClick={(e) => { e.stopPropagation(); handlePinClick(wasal.id); }}
              className="absolute z-20 transition-all duration-200 group"
              style={{
                top: `${coords.y}%`,
                left: `${coords.x}%`,
                transform: `translate(-50%, -100%) ${isSelected ? "scale(1.2)" : "scale(1)"}`,
              }}
            >
              {/* Pin body */}
              <div className="flex flex-col items-center">
                <div className={`relative transition-all duration-200 ${isSelected ? "drop-shadow-xl" : "drop-shadow-md group-hover:drop-shadow-lg"}`}>
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center border-[2.5px] transition-colors duration-200 ${
                      isSelected
                        ? "bg-accent border-accent-foreground/30 shadow-lg"
                        : "bg-primary border-card group-hover:bg-primary/90"
                    }`}
                  >
                    <span className="text-base leading-none">{typeEmoji[wasal.type] || "📍"}</span>
                  </div>
                  {/* Pin stem */}
                  <div className="flex justify-center -mt-[2px]">
                    <div className={`w-0 h-0 border-l-[6px] border-r-[6px] border-t-[8px] border-l-transparent border-r-transparent ${
                      isSelected ? "border-t-accent" : "border-t-primary"
                    }`} />
                  </div>
                  {/* Pulse ring for selected */}
                  {isSelected && (
                    <div className="absolute -inset-2 rounded-full border-2 border-accent/40 animate-pulse" />
                  )}
                </div>

                {/* Label always visible */}
                <div className={`mt-1 px-2 py-0.5 rounded-md text-[9px] font-semibold whitespace-nowrap transition-all ${
                  isSelected ? "bg-card shadow-md text-foreground" : "bg-card/80 text-foreground/70"
                }`}>
                  {wasal.name.split(" ").slice(0, 2).join(" ")}
                </div>

                {/* Detail popup */}
                {isSelected && (
                  <div className="absolute top-full mt-1 bg-card rounded-xl shadow-xl border border-border p-3 min-w-[160px] text-left animate-in fade-in-0 zoom-in-95 duration-200 z-30">
                    <p className="font-bold text-xs text-foreground">{wasal.name}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {typeEmoji[wasal.type]} {wasal.type} · {wasal.zone}
                    </p>
                    <div className="flex items-center justify-between mt-1.5 text-[10px] text-muted-foreground">
                      <span className="flex items-center gap-1"><Users size={10} /> {wasal.members} members</span>
                      <span className="font-medium text-accent-foreground">{distances[wasal.id] || "—"}</span>
                    </div>
                    <Button
                      size="sm"
                      className="w-full mt-2 h-7 text-[11px] rounded-lg font-semibold"
                      onClick={(e) => { e.stopPropagation(); onJoinWasal(wasal.id); }}
                    >
                      View & Join →
                    </Button>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Map controls */}
      <div className="absolute top-3 right-3 z-30 flex flex-col gap-1.5">
        <div className="bg-card/90 backdrop-blur-sm rounded-full flex items-center justify-center w-8 h-8 border border-border shadow-sm">
          <Navigation size={14} className="text-primary rotate-45" />
        </div>
      </div>

      <div className="absolute bottom-3 right-3 z-30 flex flex-col gap-1.5">
        <button
          onClick={(e) => { e.stopPropagation(); handleZoomIn(); }}
          className="w-8 h-8 bg-card/90 backdrop-blur-sm rounded-lg shadow-md border border-border flex items-center justify-center transition-colors hover:bg-accent active:scale-95"
        >
          <Plus size={16} className="text-foreground" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); handleZoomOut(); }}
          className="w-8 h-8 bg-card/90 backdrop-blur-sm rounded-lg shadow-md border border-border flex items-center justify-center transition-colors hover:bg-accent active:scale-95"
        >
          <Minus size={16} className="text-foreground" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); handleLocateMe(); }}
          className={`w-8 h-8 bg-card/90 backdrop-blur-sm rounded-lg shadow-md border border-border flex items-center justify-center transition-colors hover:bg-accent active:scale-95 ${located ? "ring-2 ring-blue-400" : ""}`}
        >
          <LocateFixed size={16} className={located ? "text-blue-500" : "text-muted-foreground"} />
        </button>
      </div>

      {/* Scale bar */}
      <div className="absolute bottom-3 left-3 z-30 flex items-center gap-1">
        <div className="h-[2px] w-10 bg-foreground/30 rounded-full relative">
          <div className="absolute left-0 top-[-2px] w-[1px] h-[6px] bg-foreground/30" />
          <div className="absolute right-0 top-[-2px] w-[1px] h-[6px] bg-foreground/30" />
        </div>
        <span className="text-[8px] text-muted-foreground">{zoom > 1.5 ? "200m" : "500m"}</span>
      </div>
    </div>
  );
};

export default InteractiveMap;
