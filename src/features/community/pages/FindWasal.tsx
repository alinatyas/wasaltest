import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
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

const FindWasal = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [wasals, setWasals] = useState<WasalWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const { position: userPos, denied } = useGeolocation();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    wasalsService
      .listWithCounts()
      .then((rows) => { if (!cancelled) setWasals(rows); })
      .catch((e) => {
        toast({ title: "Couldn't load communities", description: (e as Error).message, variant: "destructive" });
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const center = userPos ?? DEFAULT_CENTER;

  /** Filter by name + radius. When geolocation is on, require coords + within radius. */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const withDistance = wasals.map((w) => {
      const hasCoords = w.center_lat != null && w.center_lng != null;
      const dist = userPos && hasCoords
        ? distanceKm(userPos, { lat: w.center_lat as number, lng: w.center_lng as number })
        : null;
      return { wasal: w, dist, hasCoords };
    });
    return withDistance
      .filter(({ wasal, dist, hasCoords }) => {
        if (q && !wasal.name.toLowerCase().includes(q) && !(wasal.zone_label ?? "").toLowerCase().includes(q)) {
          return false;
        }
        if (userPos) {
          if (!hasCoords || dist == null || dist > DEFAULT_RADIUS_KM) return false;
        }
        return true;
      })
      .sort((a, b) => (a.dist ?? Infinity) - (b.dist ?? Infinity));
  }, [wasals, search, userPos]);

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
      <AppHeader title="Find Your Wasal" showBack />

      <div className="px-4 pt-3">
        <LeafletMap
          center={center}
          zoom={userPos ? 13 : 11}
          markers={markers}
          userPosition={userPos}
          radiusKm={userPos ? DEFAULT_RADIUS_KM : undefined}
          highlightMarkers
          height={220}
        />
        {denied && (
          <p className="text-[11px] text-muted-foreground mt-1 px-1">
            Location off — showing all communities. Enable location to see what's nearby.
          </p>
        )}
      </div>

      <div className="flex-1 px-4 pt-4 overflow-y-auto pb-4">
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
        {!loading && filtered.length === 0 && (
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground mb-3">
              {wasals.length === 0
                ? "No Wasals yet. Be the first to create one!"
                : userPos
                  ? `No Wasals within ${DEFAULT_RADIUS_KM} km of your location.`
                  : "No Wasals match your search."}
            </p>
          </div>
        )}

        <div className="space-y-3">
          {filtered.map(({ wasal, dist }) => (
            <WasalListItem
              key={wasal.id}
              wasal={wasalToCard(wasal)}
              distance={dist != null ? formatDistance(dist) : undefined}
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
