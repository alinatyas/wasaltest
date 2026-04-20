import type { Wasal as DbWasal } from "@/shared/types/database";
import type { Wasal as CardWasal } from "@/shared/types";

const TYPE_LABELS: Record<DbWasal["gathering_point_type"], CardWasal["type"]> = {
  mosque: "Mosque",
  majlis: "Majlis",
  social_center: "Social Center",
  residential: "Residential",
};

/**
 * Adapts the DB row shape into the legacy "card" shape used by InteractiveMap
 * and WasalListItem. Lets us keep existing UI components without rewriting them.
 */
export const wasalToCard = (w: DbWasal): CardWasal => ({
  id: w.id,
  name: w.name,
  type: TYPE_LABELS[w.gathering_point_type],
  members: 0, // populated by member-count query when needed
  zone: w.zone_label ?? "—",
  lat: w.center_lat ?? 24.72,
  lng: w.center_lng ?? 46.68,
});
