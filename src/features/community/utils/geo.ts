/**
 * Geo helpers — kept dependency-free so they can be used anywhere.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

/** Haversine great-circle distance in kilometers. */
export const distanceKm = (a: LatLng, b: LatLng): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
};

export const formatDistance = (km: number): string => {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
};

/** Default map center used when the user has no saved location. */
export const DEFAULT_CENTER: LatLng = { lat: 24.7136, lng: 46.6753 }; // Riyadh
export const DEFAULT_RADIUS_KM = 5;
/** Visual highlight radius drawn around each Wasal marker (meters). */
export const WASAL_HIGHLIGHT_RADIUS_M = 350;
