import { useEffect, useState } from "react";
import type { LatLng } from "../utils/geo";

interface GeolocationState {
  position: LatLng | null;
  /** undefined while we haven't tried yet; true after we asked the browser. */
  asked: boolean;
  /** The browser denied or geolocation isn't available. */
  denied: boolean;
  loading: boolean;
}

/**
 * Best-effort browser geolocation. Never blocks the UI:
 * - returns `position: null` immediately while the prompt is up
 * - falls back to denied=true if the user refuses or it isn't available
 */
export const useGeolocation = (): GeolocationState => {
  const [state, setState] = useState<GeolocationState>({
    position: null,
    asked: false,
    denied: false,
    loading: true,
  });

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setState({ position: null, asked: true, denied: true, loading: false });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState({
          position: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          asked: true,
          denied: false,
          loading: false,
        });
      },
      () => {
        setState({ position: null, asked: true, denied: true, loading: false });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }, []);

  return state;
};
