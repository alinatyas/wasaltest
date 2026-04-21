import { Fragment, useEffect, useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents, Circle } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Button } from "@/components/ui/button";
import type { LatLng } from "../utils/geo";

// Leaflet's default marker icons reference asset paths that Vite doesn't ship
// out of the box. We rebuild them using the bundled module URLs.
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

// One-time fix: rewrite the prototype's default icon URLs.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  /** Per-marker coverage radius (meters). Falls back to highlightRadiusM. */
  radiusM?: number;
  /** Optional CTA shown in the popup. */
  ctaLabel?: string;
  onCta?: () => void;
}

interface LeafletMapProps {
  /** Initial map center. */
  center: LatLng;
  /** Initial zoom (default 12). */
  zoom?: number;
  /** Markers to render. */
  markers?: MapMarker[];
  /** Optional "you are here" pulse. */
  userPosition?: LatLng | null;
  /** Optional radius around userPosition, in kilometers. */
  radiusKm?: number;
  /** When true, draws a small highlight circle around each marker. */
  highlightMarkers?: boolean;
  /** Highlight circle radius in meters (default 350). */
  highlightRadiusM?: number;
  /** When provided, clicking the map invokes this with the picked coords. */
  onPick?: (point: LatLng) => void;
  /** Currently picked point (shown as a draggable marker when onPick is set). */
  pickedPoint?: LatLng | null;
  /** When set with pickedPoint, draws a coverage circle around the picked point (meters). */
  pickedRadiusM?: number;
  height?: number | string;
  className?: string;
}

const Recenter = ({ center }: { center: LatLng }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([center.lat, center.lng], map.getZoom(), { animate: true });
  }, [center.lat, center.lng, map]);
  return null;
};

const ClickToPick = ({ onPick }: { onPick: (p: LatLng) => void }) => {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
};

const userIcon = L.divIcon({
  className: "",
  html: `<div style="width:18px;height:18px;border-radius:9999px;background:#3b82f6;border:3px solid white;box-shadow:0 0 0 4px rgba(59,130,246,0.25)"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

/**
 * Real map powered by Leaflet + OpenStreetMap tiles (no API key needed).
 * Used for both discovery (markers) and Wasal creation (pin picker).
 */
const LeafletMap = ({
  center,
  zoom = 12,
  markers = [],
  userPosition = null,
  radiusKm,
  highlightMarkers = false,
  highlightRadiusM = 350,
  onPick,
  pickedPoint = null,
  pickedRadiusM,
  height = 300,
  className,
}: LeafletMapProps) => {
  const memoCenter = useMemo<[number, number]>(() => [center.lat, center.lng], [center.lat, center.lng]);

  return (
    <div className={`overflow-hidden rounded-2xl border border-border ${className ?? ""}`} style={{ height }}>
      <MapContainer
        center={memoCenter}
        zoom={zoom}
        scrollWheelZoom
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <Recenter center={center} />
        {onPick && <ClickToPick onPick={onPick} />}

        {userPosition && (
          <>
            <Marker position={[userPosition.lat, userPosition.lng]} icon={userIcon} />
            {radiusKm && (
              <Circle
                center={[userPosition.lat, userPosition.lng]}
                radius={radiusKm * 1000}
                pathOptions={{ color: "hsl(var(--primary))", weight: 1, fillOpacity: 0.06 }}
              />
            )}
          </>
        )}

        {markers.map((m) => (
          <Fragment key={m.id}>
            {highlightMarkers && (
              <Circle
                center={[m.lat, m.lng]}
                radius={m.radiusM ?? highlightRadiusM}
                pathOptions={{
                  color: "hsl(var(--primary))",
                  weight: 2,
                  fillColor: "hsl(var(--primary))",
                  fillOpacity: 0.15,
                }}
              />
            )}
            <Marker position={[m.lat, m.lng]}>
              <Popup>
                <div className="text-xs">
                  <p className="font-semibold text-sm mb-0.5">{m.title}</p>
                  {m.subtitle && <p className="text-muted-foreground mb-2">{m.subtitle}</p>}
                  {m.ctaLabel && m.onCta && (
                    <Button size="sm" className="h-7 text-[11px] rounded-md w-full" onClick={m.onCta}>
                      {m.ctaLabel}
                    </Button>
                  )}
                </div>
              </Popup>
            </Marker>
          </Fragment>
        ))}

        {onPick && pickedPoint && (
          <>
            {pickedRadiusM != null && (
              <Circle
                center={[pickedPoint.lat, pickedPoint.lng]}
                radius={pickedRadiusM}
                pathOptions={{
                  color: "hsl(var(--primary))",
                  weight: 2,
                  fillColor: "hsl(var(--primary))",
                  fillOpacity: 0.18,
                }}
              />
            )}
            <Marker position={[pickedPoint.lat, pickedPoint.lng]}>
              <Popup>Wasal center</Popup>
            </Marker>
          </>
        )}
      </MapContainer>
    </div>
  );
};

export default LeafletMap;
