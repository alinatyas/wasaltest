import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, MapPin, Clock, Users, Pin, Loader2 } from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService } from "@/services/memberships";
import { eventsService, type EventWithStats, type EventType } from "@/services/events";
import type { WasalMembership } from "@/shared/types/database";
import { toast } from "@/hooks/use-toast";

type Tab = "upcoming" | "past" | "mine";

const EVENT_TYPE_META: Record<EventType, { label: string; emoji: string; classes: string }> = {
  wedding: { label: "WEDDING", emoji: "💍", classes: "bg-primary/10 text-primary" },
  birth: { label: "NEW BABY", emoji: "👶", classes: "bg-accent/15 text-accent" },
  aqiqa: { label: "AQIQA", emoji: "🐑", classes: "bg-accent/15 text-accent" },
  graduation: { label: "GRADUATION", emoji: "🎓", classes: "bg-primary/10 text-primary" },
  condolences: { label: "CONDOLENCE", emoji: "🕊️", classes: "bg-muted text-muted-foreground" },
  religious: { label: "MOSQUE EVENT", emoji: "🕌", classes: "bg-primary/10 text-primary" },
  gathering: { label: "GATHERING", emoji: "🎉", classes: "bg-accent/15 text-accent" },
  other: { label: "EVENT", emoji: "🎀", classes: "bg-secondary text-secondary-foreground" },
};

const TABS: { id: Tab; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "mine", label: "My Events" },
];

const EventsPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();
  const [events, setEvents] = useState<EventWithStats[]>([]);
  const [membership, setMembership] = useState<WasalMembership | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("upcoming");

  const refresh = useCallback(async () => {
    if (!wasal || !user) return;
    setLoading(true);
    try {
      const [list, m] = await Promise.all([
        eventsService.listForWasal(wasal.id),
        membershipsService.getMyMembership(wasal.id, user.id),
      ]);
      setEvents(list);
      setMembership(m);
    } catch (e) {
      toast({
        title: "Couldn't load events",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [wasal, user]);

  useEffect(() => { void refresh(); }, [refresh]);

  const isAdmin = membership?.role === "main_admin" || membership?.role === "deputy_admin";

  const filtered = useMemo(() => {
    const now = Date.now();
    let list = events;
    if (tab === "upcoming") list = list.filter((e) => new Date(e.starts_at).getTime() >= now);
    else if (tab === "past")
      list = list
        .filter((e) => new Date(e.starts_at).getTime() < now)
        .slice()
        .reverse();
    else if (tab === "mine") list = list.filter((e) => e.created_by === user?.id);
    return list;
  }, [events, tab, user]);

  const handleRsvp = async (ev: EventWithStats, status: "attending" | "regrets") => {
    if (!user) return;
    const same = ev.stats.my_response === status;
    try {
      if (same) await eventsService.clearRsvp(ev.id, user.id);
      else await eventsService.setRsvp(ev.id, user.id, status);
      await refresh();
    } catch (e) {
      toast({
        title: "Couldn't update RSVP",
        description: (e as Error).message,
        variant: "destructive",
      });
    }
  };

  const handlePin = async (ev: EventWithStats) => {
    if (!user) return;
    try {
      if (ev.is_pinned) await eventsService.unpinFromFeed(ev);
      else await eventsService.pinToFeed(ev, user.id);
      await refresh();
    } catch (e) {
      toast({
        title: "Couldn't pin event",
        description: (e as Error).message,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader
        title="Events & Invitations 🎉"
        rightAction={
          <button
            onClick={() => navigate(ROUTES.createEvent)}
            className="p-1"
            aria-label="Create event"
          >
            <Plus size={20} />
          </button>
        }
      />

      {/* Tabs */}
      <div className="px-4 pt-3">
        <div className="flex gap-1 bg-muted/40 rounded-xl p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                tab === t.id
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-4 space-y-3 scrollbar-hide">
        {loading && (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="animate-spin" size={20} />
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="text-center py-12">
            <p className="text-sm text-muted-foreground">
              {tab === "upcoming" && "No upcoming events yet."}
              {tab === "past" && "No past events."}
              {tab === "mine" && "You haven't created any events yet."}
            </p>
          </div>
        )}

        {!loading &&
          filtered.map((ev) => {
            const meta = EVENT_TYPE_META[ev.event_type] ?? EVENT_TYPE_META.other;
            const date = new Date(ev.starts_at);
            const day = date.getDate().toString().padStart(2, "0");
            const month = date.toLocaleString(undefined, { month: "short" }).toUpperCase();
            const timeStr = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
            const myResp = ev.stats.my_response;
            const canRsvp = ev.stats.is_invited && tab !== "past";

            return (
              <article
                key={ev.id}
                className="bg-card rounded-xl p-4 shadow-sm border border-border animate-fade-in"
              >
                <div className="flex gap-3">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex flex-col items-center justify-center shrink-0">
                    <span className="text-base font-bold leading-none">{day}</span>
                    <span className="text-[9px] font-semibold leading-none mt-0.5">{month}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${meta.classes}`}>
                        {meta.emoji} {meta.label}
                      </span>
                      {ev.is_pinned && (
                        <span className="text-[9px] bg-accent/20 text-accent px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                          <Pin size={9} /> Pinned
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-foreground leading-tight">{ev.title}</h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      by {ev.creator?.display_name ?? "Member"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-3 flex-wrap">
                  {ev.location_label && (
                    <span className="flex items-center gap-1">
                      <MapPin size={11} /> {ev.location_label}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Clock size={11} /> {timeStr}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users size={11} /> {ev.stats.attending_count} attending
                  </span>
                </div>

                {ev.description && (
                  <p className="text-xs text-foreground/80 mt-2 line-clamp-2">{ev.description}</p>
                )}

                {canRsvp && (
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => handleRsvp(ev, "attending")}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors ${
                        myResp === "attending"
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-secondary-foreground"
                      }`}
                    >
                      {myResp === "attending" ? "✓ Attending" : "Attending"}
                    </button>
                    <button
                      onClick={() => handleRsvp(ev, "regrets")}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors ${
                        myResp === "regrets"
                          ? "bg-muted-foreground text-background"
                          : "bg-secondary text-secondary-foreground"
                      }`}
                    >
                      {myResp === "regrets" ? "✗ Regrets" : "Regrets"}
                    </button>
                  </div>
                )}

                {!ev.stats.is_invited && tab !== "past" && (
                  <p className="text-[10px] text-muted-foreground mt-3 italic">
                    You weren't invited to this event.
                  </p>
                )}

                {isAdmin && (
                  <button
                    onClick={() => handlePin(ev)}
                    className="mt-2 text-[10px] text-primary font-semibold flex items-center gap-1"
                  >
                    <Pin size={10} /> {ev.is_pinned ? "Unpin from feed" : "Pin to feed"}
                  </button>
                )}
              </article>
            );
          })}
      </div>
      <BottomNav />
    </div>
  );
};

export default EventsPage;
