import type { CommunityEvent } from "@/shared/types";

export const mockEvents: CommunityEvent[] = [
  { id: "1", title: "Community Clean-up Day", date: "2026-04-12", time: "8:00 AM", location: "Main Park", type: "Community", attendees: 23, description: "Monthly neighborhood cleanup. Gloves and bags provided." },
  { id: "2", title: "Friday Prayer & Lecture", date: "2026-04-10", time: "12:30 PM", location: "Al-Noor Mosque", type: "Religious", attendees: 85, description: "Sheikh Abdul Rahman on community bonds." },
  { id: "3", title: "Kids Football Tournament", date: "2026-04-15", time: "4:00 PM", location: "Sports Field", type: "Sports", attendees: 40, description: "Ages 8-14. Register at the community office." },
  { id: "4", title: "Women's Crafts Workshop", date: "2026-04-18", time: "10:00 AM", location: "Community Hall", type: "Social", attendees: 15, description: "Learn traditional embroidery techniques." },
];
