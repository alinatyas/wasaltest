import type { AdminStats, WelfareAlert } from "@/shared/types";

export const mockWelfareAlerts: WelfareAlert[] = [
  { id: "1", member: "Aisha Mohammed", lastActive: "3 days ago", status: "no_response", contacted: false },
  { id: "2", member: "Layla Qasim", lastActive: "5 days ago", status: "no_response", contacted: true },
];

export const mockAdminStats: AdminStats = {
  pendingMembers: 3,
  pendingMedia: 2,
  welfareAlerts: 2,
  totalMembers: 120,
  activeToday: 78,
};
