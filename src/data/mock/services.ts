import type { ServicePost } from "@/shared/types";

export const mockServices: ServicePost[] = [
  { id: "1", title: "Need Help Moving Furniture", type: "help", author: "Omar Khalid", date: "2026-04-08", description: "Moving to a new apartment in Block 3. Need 2-3 helpers on Saturday morning.", urgent: false },
  { id: "2", title: "Free Children's Books", type: "giveaway", author: "Aisha Mohammed", date: "2026-04-07", description: "30+ books for ages 4-10. Pick up from Block 5, Apt 12.", urgent: false },
  { id: "3", title: "Elderly Neighbor Needs Groceries", type: "help", author: "Fatima Hassan", date: "2026-04-08", description: "Uncle Mahmoud in Block 2 needs grocery delivery. He's recovering from surgery.", urgent: true },
  { id: "4", title: "Drill & Tool Set Available", type: "exchange", author: "Yusuf Ibrahim", date: "2026-04-06", description: "Bosch drill set available for borrowing. Return within 3 days.", urgent: false },
];
