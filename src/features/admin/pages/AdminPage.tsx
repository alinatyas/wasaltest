import { useNavigate } from "react-router-dom";
import { Users, Image, AlertTriangle, UserPlus, Megaphone, BarChart3, type LucideIcon } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { mockAdminStats } from "@/data/mock";
import { ROUTES } from "@/shared/constants/routes";

interface StatCard {
  icon: LucideIcon;
  label: string;
  value: number;
  color: string;
  action?: () => void;
}

interface QuickAction {
  icon: LucideIcon;
  label: string;
  path: string;
}

const AdminPage = () => {
  const navigate = useNavigate();

  const cards: StatCard[] = [
    { icon: UserPlus, label: "Pending Members", value: mockAdminStats.pendingMembers, color: "bg-accent/15 text-accent" },
    { icon: Image, label: "Media Queue", value: mockAdminStats.pendingMedia, color: "bg-primary/10 text-primary" },
    { icon: AlertTriangle, label: "Welfare Alerts", value: mockAdminStats.welfareAlerts, color: "bg-destructive/10 text-destructive", action: () => navigate(ROUTES.welfare) },
    { icon: Users, label: "Total Members", value: mockAdminStats.totalMembers, color: "bg-primary/10 text-primary" },
  ];

  const actions: QuickAction[] = [
    { icon: Megaphone, label: "Post Announcement", path: ROUTES.adminAnnounce },
    { icon: BarChart3, label: "Create Poll", path: ROUTES.adminPoll },
    { icon: Users, label: "Manage Members", path: ROUTES.members },
    { icon: Image, label: "Review Media", path: ROUTES.media },
  ];

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Admin Panel" showBack />
      <div className="flex-1 overflow-y-auto px-4 pt-4 space-y-4 scrollbar-hide">
        <div className="grid grid-cols-2 gap-3">
          {cards.map((card) => (
            <button
              key={card.label}
              onClick={card.action}
              className="bg-card rounded-xl p-4 border border-border text-left"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-2 ${card.color}`}>
                <card.icon size={20} />
              </div>
              <p className="text-2xl font-bold text-foreground">{card.value}</p>
              <p className="text-xs text-muted-foreground">{card.label}</p>
            </button>
          ))}
        </div>

        <h3 className="text-sm font-semibold">Quick Actions</h3>
        <div className="space-y-2">
          {actions.map((action) => (
            <button
              key={action.label}
              onClick={() => navigate(action.path)}
              className="w-full bg-card rounded-xl p-4 flex items-center gap-3 border border-border active:scale-[0.98] transition-transform"
            >
              <action.icon size={20} className="text-primary" />
              <span className="text-sm font-medium text-foreground">{action.label}</span>
            </button>
          ))}
        </div>

        <CommunityStatsCard />
      </div>
    </div>
  );
};

const CommunityStatsCard = () => (
  <div className="bg-card rounded-xl p-4 border border-border">
    <h3 className="text-sm font-semibold mb-2">Community Stats</h3>
    <div className="flex justify-between text-center">
      <div>
        <p className="text-lg font-bold text-primary">{mockAdminStats.activeToday}</p>
        <p className="text-[10px] text-muted-foreground">Active Today</p>
      </div>
      <div>
        <p className="text-lg font-bold text-foreground">{mockAdminStats.totalMembers}</p>
        <p className="text-[10px] text-muted-foreground">Total</p>
      </div>
      <div>
        <p className="text-lg font-bold text-accent">4</p>
        <p className="text-[10px] text-muted-foreground">Events</p>
      </div>
    </div>
  </div>
);

export default AdminPage;
