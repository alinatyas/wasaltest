import type { Announcement } from "@/shared/types";

export const mockAnnouncements: Announcement[] = [
  { id: "1", title: "Community Iftar Tonight", body: "Join us at the community hall at 6:30 PM for the weekly community Iftar. Everyone is welcome!", pinned: true, date: "2026-04-08", author: "Ahmed Al-Rashid" },
  { id: "2", title: "Water Supply Maintenance", body: "Scheduled water maintenance on April 10th from 9 AM to 2 PM. Please store water in advance.", pinned: true, date: "2026-04-07", author: "Admin" },
  { id: "3", title: "New Playground Equipment", body: "The children's playground has been upgraded with new equipment. Thank you to all who donated!", pinned: false, date: "2026-04-06", author: "Mariam Ali" },
  { id: "4", title: "Lost Cat Found", body: "A grey tabby cat was found near Block 7. Contact Fatima if this is your pet.", pinned: false, date: "2026-04-05", author: "Fatima Hassan" },
];
