import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, AlertTriangle, Gift, ArrowRightLeft, type LucideIcon } from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { mockServices } from "@/data/mock";
import { ROUTES } from "@/shared/constants/routes";
import type { ServiceType } from "@/shared/types";

const TYPE_ICONS: Record<ServiceType, LucideIcon> = {
  help: AlertTriangle,
  giveaway: Gift,
  exchange: ArrowRightLeft,
};

const TYPE_COLORS: Record<ServiceType, string> = {
  help: "bg-destructive/10 text-destructive",
  giveaway: "bg-primary/10 text-primary",
  exchange: "bg-accent/15 text-accent",
};

const FILTERS = ["All", "Help", "Giveaway", "Exchange"] as const;

const ServicesPage = () => {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<string>("All");

  const filtered = filter === "All"
    ? mockServices
    : mockServices.filter((s) => s.type === filter.toLowerCase());

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader
        title="Services"
        showBack
        rightAction={
          <button onClick={() => navigate(ROUTES.createService)} aria-label="Create service post">
            <Plus size={20} />
          </button>
        }
      />
      <div className="px-4 pt-3 flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium ${
              filter === f
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground"
            }`}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-4 pt-3 space-y-3 scrollbar-hide">
        {filtered.map((s) => {
          const Icon = TYPE_ICONS[s.type] ?? AlertTriangle;
          return (
            <div key={s.id} className="bg-card rounded-xl p-4 shadow-sm border border-border">
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${TYPE_COLORS[s.type]}`}>
                  <Icon size={18} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-sm font-bold text-foreground">{s.title}</h3>
                    {s.urgent && (
                      <span className="text-[10px] bg-destructive/10 text-destructive px-2 py-0.5 rounded-full font-medium">
                        Urgent
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">{s.description}</p>
                  <p className="text-[10px] text-muted-foreground">{s.author} · {s.date}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <BottomNav />
    </div>
  );
};

export default ServicesPage;
