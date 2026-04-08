import { Upload } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { mockMediaItems } from "@/data/mockData";

const colors = ["bg-primary/20", "bg-accent/20", "bg-secondary", "bg-primary/10", "bg-accent/10", "bg-muted"];

const MediaPage = () => {
  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Media Album" showBack rightAction={
        <button><Upload size={18} /></button>
      } />
      <div className="flex-1 overflow-y-auto p-2 scrollbar-hide">
        <div className="grid grid-cols-3 gap-1">
          {mockMediaItems.filter((m) => m.approved).map((item, i) => (
            <div key={item.id} className={`aspect-square rounded-lg ${colors[i % colors.length]} flex items-center justify-center`}>
              <span className="text-[9px] text-muted-foreground text-center px-1">{item.caption}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MediaPage;
