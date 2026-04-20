import type { MediaItem } from "@/shared/types";

export const mockMediaItems: MediaItem[] = [
  { id: "1", type: "photo", caption: "Community Iftar last Friday", date: "2026-04-04", approved: true },
  { id: "2", type: "photo", caption: "New playground equipment", date: "2026-04-03", approved: true },
  { id: "3", type: "photo", caption: "Eid celebration 2026", date: "2026-03-31", approved: true },
  { id: "4", type: "photo", caption: "Kids art competition", date: "2026-03-28", approved: true },
  { id: "5", type: "photo", caption: "Garden cleanup volunteers", date: "2026-03-25", approved: true },
  { id: "6", type: "photo", caption: "Pending: Block party", date: "2026-04-07", approved: false },
];
