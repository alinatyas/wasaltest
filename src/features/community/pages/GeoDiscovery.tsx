import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Layers, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES, toJoinWasal } from "@/shared/constants/routes";
import { wasalsService, type WasalWithCount } from "@/services/wasals";
import LeafletMap, { type MapMarker } from "../components/LeafletMap";
import WasalListItem from "../components/WasalListItem";
import { wasalToCard } from "../utils/wasalAdapter";
import { useGeolocation } from "../hooks/useGeolocation";
import { DEFAULT_CENTER, DEFAULT_RADIUS_KM, distanceKm, formatDistance } from "../utils/geo";
import { toast } from "@/hooks/use-toast";

type ViewMode = "map" | "list";

const GeoDiscovery = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [selectedZone, setSelectedZone] = useState<string>("All Zones");
  const [viewMode, setViewMode] = useState<ViewMode>("map");
  const [wasals, setWasals] = useState<WasalWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const { position: userPos } = useGeolocation();

  useEffect(() => {
    let cancelled = false;
    wasalsService
      .listWithCounts()
      .then((rows) => { if (!cancelled) setWasals(rows); })
      .catch((e) => toast({ title: "Couldn't load communities", description: (e as Error).message, variant: "destructive" }))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const zones = useMemo(
    () => ["All Zones", ...Array.from(new Set(wasals.map((w) => w.zone_label).filter(Boolean) as string[]))],
    [wasals],
  );

  const center = userPos ?? DEFAULT_CENTER;

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return wasals
      .map((w) => {
        const hasCoords = w.center_lat != null && w.center_lng != null;
        const dist = userPos && hasCoords
          ? distanceKm(userPos, { lat: w.center_lat as number, lng: w.center_lng as number })
          : null;
        return { wasal: w, dist, hasCoords };
      })
      .filter(({ wasal, dist, hasCoords }) => {
        const matchesSearch = wasal.name.toLowerCase().includes(q) || (wasal.zone_label ?? "").toLowerCase().includes(q);
        const matchesZone = selectedZone === "All Zones" || wasal.zone_label === selectedZone;
        // When the user has location, enforce the radius AND require coords so list == map.
        if (userPos) {
          if (!hasCoords || dist == null || dist > DEFAULT_RADIUS_KM) return false;
        }
        return matchesSearch && matchesZone;
      })
      .sort((a, b) => (a.dist ?? Infinity) - (b.dist ?? Infinity));
  }, [wasals, search, selectedZone, userPos]);

  const markers: MapMarker[] = filtered
    .filter(({ wasal }) => wasal.center_lat != null && wasal.center_lng != null)
    .map(({ wasal }) => ({
      id: wasal.id,
      lat: wasal.center_lat as number,
      lng: wasal.center_lng as number,
      title: wasal.name,
      subtitle: `${wasal.gathering_point_type.replace("_", " ")} · ${wasal.zone_label ?? "—"}`,
      radiusM: wasal.radius_meters ?? undefined,
      ctaLabel: "View & Join",
      onCta: () => navigate(toJoinWasal(wasal.id)),
    }));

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
            <FilterChip key={z} label={z} active={selectedZone === z} onClick={() => setSelectedZone(z)} />
          ))}
        </div>
      </div>

      <div className="px-4 flex items-center justify-between mb-2">
        <div className="flex bg-muted rounded-lg p-0.5">
          <ViewToggleButton active={viewMode === "map"} onClick={() => setViewMode("map")} icon={Layers} label="Map" />
          <ViewToggleButton active={viewMode === "list"} onClick={() => setViewMode("list")} icon={Filter} label="List" />
        </div>
        <span className="text-xs text-muted-foreground">{filtered.length} found</span>
      </div>

      {viewMode === "map" && (
        <div className="px-4">
          <LeafletMap
            center={center}
            zoom={userPos ? 13 : 11}
            markers={markers}
            userPosition={userPos}
            radiusKm={userPos ? DEFAULT_RADIUS_KM : undefined}
            highlightMarkers
            height={260}
          />
        </div>
      )}

      <div className="flex-1 px-4 pt-3 overflow-y-auto pb-4">
        {viewMode === "map" && <p className="text-xs font-medium text-muted-foreground mb-2">Nearby Communities</p>}
        {loading && <p className="text-sm text-muted-foreground py-6 text-center">Loading…</p>}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground mb-3">
              {userPos
                ? `No Wasals within ${DEFAULT_RADIUS_KM} km of you yet.`
                : "Enable location to discover Wasals near you."}
            </p>
            <Button onClick={() => navigate(ROUTES.createWasal)} className="rounded-xl">
              + Create the first one
            </Button>
          </div>
        )}
        <div className="space-y-2">
          {filtered.map(({ wasal, dist }) => (
            <WasalListItem
              key={wasal.id}
              wasal={wasalToCard(wasal)}
              distance={dist != null ? formatDistance(dist) : undefined}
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
  active, onClick, icon: Icon, label,
}: {
  active: boolean; onClick: () => void; icon: typeof Layers; label: string;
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
