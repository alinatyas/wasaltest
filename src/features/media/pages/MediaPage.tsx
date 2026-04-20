import { Upload } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { mockMediaItems } from "@/data/mock";

const PLACEHOLDER_COLORS = [
  "bg-primary/20",
  "bg-accent/20",
  "bg-secondary",
  "bg-primary/10",
  "bg-accent/10",
  "bg-muted",
];

const MediaPage = () => {
  const approvedMedia = mockMediaItems.filter((m) => m.approved);

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader
        title="Media Album"
        showBack
        rightAction={
          <button aria-label="Upload media">
            <Upload size={18} />
          </button>
        }
      />
      <div className="flex-1 overflow-y-auto p-2 scrollbar-hide">
        <div className="grid grid-cols-3 gap-1">
          {approvedMedia.map((item, i) => (
            <div
              key={item.id}
              className={`aspect-square rounded-lg ${PLACEHOLDER_COLORS[i % PLACEHOLDER_COLORS.length]} flex items-center justify-center`}
            >
              <span className="text-[9px] text-muted-foreground text-center px-1">{item.caption}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MediaPage;
