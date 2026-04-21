import type { Wasal as DbWasal } from "@/shared/types/database";
import type { Wasal as CardWasal } from "@/shared/types";
import type { WasalWithCount } from "@/services/wasals";
import { DEFAULT_CENTER } from "./geo";

const TYPE_LABELS: Record<DbWasal["gathering_point_type"], CardWasal["type"]> = {
  mosque: "Mosque",
  majlis: "Majlis",
  social_center: "Social Center",
  residential: "Residential",
};

/**
 * Adapts the DB row shape into the legacy "card" shape used by list components.
 * Accepts either a plain Wasal or a WasalWithCount (member_count surfaced if present).
 */
export const wasalToCard = (w: DbWasal | WasalWithCount): CardWasal => ({
  id: w.id,
  name: w.name,
  type: TYPE_LABELS[w.gathering_point_type],
  members: (w as WasalWithCount).member_count ?? 0,
  zone: w.zone_label ?? "—",
  lat: w.center_lat ?? DEFAULT_CENTER.lat,
  lng: w.center_lng ?? DEFAULT_CENTER.lng,
});
