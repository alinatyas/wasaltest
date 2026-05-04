import type { Wasal as DbWasal } from "@/shared/types/database";
import type { WasalWithCount } from "@/services/wasals";
import { DEFAULT_CENTER } from "./geo";

export type WasalCardType = "Mosque" | "Residential" | "Majlis" | "Social Center";

/**
 * View-model used by the community list/map components. Distinct from the
 * DB row (`@/shared/types/database`.Wasal) which uses snake_case columns
 * and lacks a member count.
 */
export interface WasalCard {
  id: string;
  name: string;
  type: WasalCardType;
  members: number;
  zone: string;
  lat: number;
  lng: number;
}

const TYPE_LABELS: Record<DbWasal["gathering_point_type"], WasalCardType> = {
  mosque: "Mosque",
  majlis: "Majlis",
  social_center: "Social Center",
  residential: "Residential",
};

export const wasalToCard = (w: DbWasal | WasalWithCount): WasalCard => ({
  id: w.id,
  name: w.name,
  type: TYPE_LABELS[w.gathering_point_type],
  members: (w as WasalWithCount).member_count ?? 0,
  zone: w.zone_label ?? "—",
  lat: w.center_lat ?? DEFAULT_CENTER.lat,
  lng: w.center_lng ?? DEFAULT_CENTER.lng,
});
