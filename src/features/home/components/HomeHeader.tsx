import { Bell, Settings } from "lucide-react";

interface HomeHeaderProps {
  title: string;
  greetingName?: string;
}

const HomeHeader = ({ title, greetingName }: HomeHeaderProps) => (
  <div className="bg-primary px-4 py-3 flex items-center justify-between">
    <div>
      <p className="text-primary-foreground/70 text-xs">
        Assalamu Alaikum {greetingName ? `, ${greetingName.split(" ")[0]}` : ""} 👋
      </p>
      <h1 className="text-primary-foreground font-bold text-base">{title}</h1>
    </div>
    <div className="flex gap-2">
      <button
        className="w-9 h-9 bg-primary-foreground/10 rounded-full flex items-center justify-center"
        aria-label="Notifications"
      >
        <Bell size={18} className="text-primary-foreground" />
      </button>
      <button
        className="w-9 h-9 bg-primary-foreground/10 rounded-full flex items-center justify-center"
        aria-label="Settings"
      >
        <Settings size={18} className="text-primary-foreground" />
      </button>
    </div>
  </div>
);

export default HomeHeader;
