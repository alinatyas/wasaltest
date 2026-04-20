import { useNavigate } from "react-router-dom";
import { Eye, Bell, LogOut, ChevronRight, Shield, type LucideIcon } from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { DEFAULT_COMMUNITY_NAME } from "@/shared/constants/app";

interface SettingItem {
  icon: LucideIcon;
  label: string;
  desc: string;
  destructive?: boolean;
  action?: () => void;
}

const ProfilePage = () => {
  const navigate = useNavigate();

  const settings: SettingItem[] = [
    { icon: Eye, label: "Privacy & Visibility", desc: "Control who sees your info" },
    { icon: Bell, label: "Notifications", desc: "Manage alert preferences" },
    { icon: Shield, label: "Admin Panel", desc: "Manage your community", action: () => navigate(ROUTES.admin) },
    { icon: LogOut, label: "I Have Moved Away", desc: "Leave this community", destructive: true },
  ];

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Profile" />
      <div className="flex-1 overflow-y-auto scrollbar-hide">
        <ProfileHeader />

        <div className="px-4 space-y-1">
          {settings.map((item) => (
            <button
              key={item.label}
              onClick={item.action}
              className="w-full flex items-center gap-3 p-4 rounded-xl active:bg-secondary/50 transition-colors text-left"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                item.destructive ? "bg-destructive/10" : "bg-primary/10"
              }`}>
                <item.icon size={18} className={item.destructive ? "text-destructive" : "text-primary"} />
              </div>
              <div className="flex-1">
                <p className={`text-sm font-medium ${item.destructive ? "text-destructive" : "text-foreground"}`}>
                  {item.label}
                </p>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </div>
              <ChevronRight size={16} className="text-muted-foreground" />
            </button>
          ))}
        </div>
      </div>
      <BottomNav />
    </div>
  );
};

const ProfileHeader = () => (
  <div className="px-5 pt-6 pb-4 flex flex-col items-center">
    <div className="w-20 h-20 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-bold text-2xl mb-3">
      YO
    </div>
    <h2 className="text-lg font-bold text-foreground">Your Name</h2>
    <p className="text-sm text-muted-foreground">Resident · {DEFAULT_COMMUNITY_NAME}</p>
    <div className="flex gap-4 mt-4">
      <Stat value="12" label="Events" tone="primary" />
      <div className="w-px bg-border" />
      <Stat value="45" label="Days Active" tone="foreground" />
      <div className="w-px bg-border" />
      <Stat value="3" label="Skills" tone="accent" />
    </div>
  </div>
);

const Stat = ({ value, label, tone }: { value: string; label: string; tone: "primary" | "foreground" | "accent" }) => {
  const toneClass = tone === "primary" ? "text-primary" : tone === "accent" ? "text-accent" : "text-foreground";
  return (
    <div className="text-center">
      <p className={`text-lg font-bold ${toneClass}`}>{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
};

export default ProfilePage;
