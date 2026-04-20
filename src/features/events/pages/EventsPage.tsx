import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, MapPin, Clock, Users } from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { mockEvents } from "@/data/mock";
import { ROUTES } from "@/shared/constants/routes";

const EVENT_TYPE_COLORS: Record<string, string> = {
  Community: "bg-primary/10 text-primary",
  Religious: "bg-accent/15 text-accent",
  Sports: "bg-primary/10 text-primary",
  Social: "bg-accent/15 text-accent",
};

const EventsPage = () => {
  const navigate = useNavigate();
  const [rsvps, setRsvps] = useState<Record<string, "attending" | "">>({});

  const toggleRsvp = (id: string) => {
    setRsvps((prev) => ({
      ...prev,
      [id]: prev[id] === "attending" ? "" : "attending",
    }));
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader
        title="Events"
        rightAction={
          <button onClick={() => navigate(ROUTES.createEvent)} className="p-1" aria-label="Create event">
            <Plus size={20} />
          </button>
        }
      />
      <div className="flex-1 overflow-y-auto px-4 pt-4 space-y-3 scrollbar-hide">
        {mockEvents.map((event) => (
          <div key={event.id} className="bg-card rounded-xl p-4 shadow-sm border border-border animate-fade-in">
            <div className="flex items-start justify-between mb-2">
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                EVENT_TYPE_COLORS[event.type] ?? "bg-secondary text-secondary-foreground"
              }`}>
                {event.type}
              </span>
              <div className="flex items-center gap-1 text-muted-foreground">
                <Users size={12} />
                <span className="text-xs">{event.attendees}</span>
              </div>
            </div>
            <h3 className="text-sm font-bold text-foreground mb-1">{event.title}</h3>
            <p className="text-xs text-muted-foreground mb-3">{event.description}</p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
              <span className="flex items-center gap-1"><Clock size={12} /> {event.date} · {event.time}</span>
              <span className="flex items-center gap-1"><MapPin size={12} /> {event.location}</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => toggleRsvp(event.id)}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all ${
                  rsvps[event.id] === "attending"
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground"
                }`}
              >
                {rsvps[event.id] === "attending" ? "✓ Attending" : "Attend"}
              </button>
              <button className="px-4 py-2 rounded-xl text-xs font-semibold bg-secondary text-secondary-foreground">
                Regrets
              </button>
            </div>
          </div>
        ))}
      </div>
      <BottomNav />
    </div>
  );
};

export default EventsPage;
