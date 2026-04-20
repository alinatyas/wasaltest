import { Home, Calendar, MessageCircle, Users, User } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { ROUTES } from "@/shared/constants/routes";

const tabs = [
  { icon: Home, label: "Home", path: ROUTES.home },
  { icon: Calendar, label: "Events", path: ROUTES.events },
  { icon: MessageCircle, label: "Chat", path: ROUTES.chat },
  { icon: Users, label: "Members", path: ROUTES.members },
  { icon: User, label: "Profile", path: ROUTES.profile },
] as const;

/**
 * Bottom tab navigation, rendered on the main app screens.
 * Highlights the active route based on URL prefix matching.
 */
const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="sticky bottom-0 bg-card border-t border-border flex justify-around py-2 px-1 z-30">
      {tabs.map((tab) => {
        const isActive = location.pathname.startsWith(tab.path);
        return (
          <button
            key={tab.path}
            onClick={() => navigate(tab.path)}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg transition-colors ${
              isActive ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <tab.icon size={20} strokeWidth={isActive ? 2.5 : 1.5} />
            <span className="text-[10px] font-medium">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default BottomNav;
