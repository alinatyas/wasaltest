import { useNavigate } from "react-router-dom";
import { Bell, Settings, Heart, Calendar, HandHelping, Image, Shield, MapPin } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { mockAnnouncements, mockPrayerTimes } from "@/data/mockData";

const HomePage = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="bg-primary px-4 py-3 flex items-center justify-between">
        <div>
          <p className="text-primary-foreground/70 text-xs">Assalamu Alaikum 👋</p>
          <h1 className="text-primary-foreground font-bold text-base">Al-Noor Community</h1>
        </div>
        <div className="flex gap-2">
          <button className="w-9 h-9 bg-primary-foreground/10 rounded-full flex items-center justify-center">
            <Bell size={18} className="text-primary-foreground" />
          </button>
          <button onClick={() => navigate("/admin")} className="w-9 h-9 bg-primary-foreground/10 rounded-full flex items-center justify-center">
            <Settings size={18} className="text-primary-foreground" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-hide pb-2">
        {/* Welfare check-in */}
        <div className="mx-4 mt-4 bg-accent/15 rounded-xl p-4 flex items-center gap-3 border border-accent/30">
          <div className="w-10 h-10 bg-accent rounded-full flex items-center justify-center flex-shrink-0">
            <Heart size={20} className="text-accent-foreground" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-foreground">Daily Welfare Check</p>
            <p className="text-xs text-muted-foreground">Let your neighbors know you're okay</p>
          </div>
          <button onClick={() => navigate("/welfare")} className="px-4 py-2 bg-accent text-accent-foreground rounded-xl text-xs font-bold">
            I'm OK ✓
          </button>
        </div>

        {/* Prayer Times */}
        <div className="mx-4 mt-4 bg-card rounded-xl p-4 shadow-sm border border-border">
          <h3 className="text-sm font-semibold mb-3 text-foreground">🕌 Prayer Times</h3>
          <div className="grid grid-cols-5 gap-1 text-center">
            {Object.entries(mockPrayerTimes).map(([name, time]) => (
              <div key={name}>
                <p className="text-[10px] text-muted-foreground capitalize">{name}</p>
                <p className="text-xs font-semibold text-foreground">{time}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mx-4 mt-4 grid grid-cols-4 gap-2">
          {[
            { icon: MapPin, label: "Discover", path: "/geo-discovery", color: "bg-accent/15 text-accent" },
            { icon: HandHelping, label: "Services", path: "/services", color: "bg-primary/10 text-primary" },
            { icon: Image, label: "Media", path: "/media", color: "bg-primary/10 text-primary" },
            { icon: Shield, label: "Admin", path: "/admin", color: "bg-destructive/10 text-destructive" },
          ].map((action) => (
            <button
              key={action.label}
              onClick={() => navigate(action.path)}
              className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-card border border-border shadow-sm active:scale-95 transition-transform"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${action.color}`}>
                <action.icon size={20} />
              </div>
              <span className="text-[10px] font-medium text-foreground">{action.label}</span>
            </button>
          ))}
        </div>

        {/* Announcements */}
        <div className="mx-4 mt-4">
          <h3 className="text-sm font-semibold mb-3 text-foreground">📢 Announcements</h3>
          <div className="space-y-3">
            {mockAnnouncements.map((a) => (
              <div key={a.id} className="bg-card rounded-xl p-4 shadow-sm border border-border">
                <div className="flex items-start gap-2 mb-1">
                  {a.pinned && <span className="text-[10px] bg-accent/20 text-accent px-2 py-0.5 rounded-full font-medium">📌 Pinned</span>}
                </div>
                <h4 className="text-sm font-semibold text-foreground">{a.title}</h4>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.body}</p>
                <p className="text-[10px] text-muted-foreground mt-2">{a.author} · {a.date}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
};

export default HomePage;
