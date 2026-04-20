import type { Wasal } from "@/shared/types";

export const mockWasals: Wasal[] = [
  { id: "1", name: "Al-Noor Community", type: "Mosque", members: 120, zone: "District 5", lat: 24.72, lng: 46.68 },
  { id: "2", name: "Green Valley Residences", type: "Residential", members: 85, zone: "District 3", lat: 24.73, lng: 46.69 },
  { id: "3", name: "Al-Majlis Center", type: "Majlis", members: 45, zone: "District 5", lat: 24.71, lng: 46.67 },
  { id: "4", name: "Sunrise Social Hub", type: "Social Center", members: 65, zone: "District 7", lat: 24.74, lng: 46.70 },
];

/** Approximate distance from current user — display-only mock value. */
export const wasalDistances: Record<string, string> = {
  "1": "0.3 km",
  "2": "1.2 km",
  "3": "0.8 km",
  "4": "2.1 km",
};
