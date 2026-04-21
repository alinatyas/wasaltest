import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Users, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/shared/components/layout";
import { ROUTES } from "@/shared/constants/routes";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { membershipsService, type MemberWithProfile } from "@/services/memberships";
import { eventsService, type EventType, type EventAudienceType } from "@/services/events";
import { toast } from "@/hooks/use-toast";

const EVENT_TYPES: { value: EventType; label: string; emoji: string }[] = [
  { value: "wedding", label: "Wedding", emoji: "💍" },
  { value: "birth", label: "Baby", emoji: "👶" },
  { value: "graduation", label: "Graduation", emoji: "🎓" },
  { value: "condolences", label: "Condolence", emoji: "🕊️" },
  { value: "gathering", label: "Gathering", emoji: "🎉" },
  { value: "other", label: "Other", emoji: "🎀" },
];

const CreateEvent = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();

  const [eventType, setEventType] = useState<EventType>("gathering");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [audienceType, setAudienceType] = useState<EventAudienceType>("all_members");
  const [members, setMembers] = useState<MemberWithProfile[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!wasal || !user) return;
    membershipsService
      .listApprovedMembers(wasal.id, user.id)
      .then((rows) => setMembers(rows.filter((m) => m.user_id !== user.id)))
      .catch(() => {/* non-fatal */});
  }, [wasal, user]);

  const familyMembers = useMemo(
    () => members.filter((m) => m.profile?.account_type === "family"),
    [members],
  );

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const todayStr = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }, []);

  const minTime = date === todayStr
    ? `${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`
    : undefined;

  const isPast = !!date && !!time && new Date(`${date}T${time}:00`).getTime() < Date.now();

  const canSubmit =
    !!title.trim() &&
    !!date &&
    !!time &&
    !isPast &&
    !submitting &&
    !!user &&
    !!wasal &&
    (audienceType === "all_members" || selectedIds.size > 0);

  const onSubmit = async () => {
    if (!user || !wasal) return;
    const startsAtMs = new Date(`${date}T${time}:00`).getTime();
    if (startsAtMs < Date.now()) {
      toast({
        title: "Invalid date or time",
        description: "Events cannot be scheduled in the past.",
        variant: "destructive",
      });
      return;
    }
    setSubmitting(true);
    try {
      const startsAt = new Date(startsAtMs).toISOString();
      await eventsService.create({
        wasal_id: wasal.id,
        created_by: user.id,
        event_type: eventType,
        title: title.trim(),
        description: description.trim() || undefined,
        location_label: location.trim() || undefined,
        starts_at: startsAt,
        audience_type: audienceType,
        target_user_ids: audienceType === "all_members" ? undefined : Array.from(selectedIds),
      });
      toast({ title: "Invitation sent", description: "Your event has been shared with the Wasal." });
      navigate(ROUTES.events);
    } catch (e) {
      toast({
        title: "Couldn't create event",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const audiencePool = audienceType === "selected_families" ? familyMembers : members;

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Create New Invitation 🎉" showBack />
      <div className="flex-1 overflow-y-auto px-5 pt-4 pb-6 space-y-5 scrollbar-hide">
        {/* Event type chips */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground block mb-2">
            Event type
          </label>
          <div className="grid grid-cols-3 gap-2">
            {EVENT_TYPES.map((t) => {
              const active = eventType === t.value;
              return (
                <button
                  key={t.value}
                  onClick={() => setEventType(t.value)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-colors ${
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-foreground"
                  }`}
                >
                  <span className="text-lg leading-none">{t.emoji}</span>
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground block mb-1.5">
            Event title
          </label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Mohammed's Wedding"
            className="rounded-xl h-12"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground block mb-1.5">
              Date
            </label>
            <Input
              type="date"
              value={date}
              min={todayStr}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl h-12"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground block mb-1.5">
              Time
            </label>
            <Input
              type="time"
              value={time}
              min={minTime}
              onChange={(e) => setTime(e.target.value)}
              className="rounded-xl h-12"
            />
          </div>
          {isPast && (
            <p className="col-span-2 text-xs text-destructive -mt-1">
              Events cannot be scheduled in the past.
            </p>
          )}
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground block mb-1.5">
            Location
          </label>
          <Input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Where?"
            className="rounded-xl h-12"
          />
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground block mb-1.5">
            Message (optional)
          </label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a personal note…"
            className="rounded-xl min-h-[80px]"
          />
        </div>

        {/* Audience selector */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground block mb-2">
            Who to invite
          </label>
          <div className="space-y-2">
            <AudienceOption
              active={audienceType === "all_members"}
              title="All Wasal Members"
              subtitle={`${members.length + 1} members will receive the invitation`}
              onClick={() => setAudienceType("all_members")}
            />
            <AudienceOption
              active={audienceType === "selected_families"}
              title="Selected Families"
              subtitle={
                audienceType === "selected_families" && selectedIds.size > 0
                  ? `${selectedIds.size} selected`
                  : "Choose family accounts"
              }
              onClick={() => setAudienceType("selected_families")}
            />
            <AudienceOption
              active={audienceType === "selected_members"}
              title="Selected Members"
              subtitle={
                audienceType === "selected_members" && selectedIds.size > 0
                  ? `${selectedIds.size} selected`
                  : "Pick specific people"
              }
              onClick={() => setAudienceType("selected_members")}
            />
          </div>

          {audienceType !== "all_members" && (
            <div className="mt-3 border border-border rounded-xl divide-y divide-border max-h-64 overflow-y-auto">
              {audiencePool.length === 0 && (
                <p className="text-xs text-muted-foreground p-4 text-center">
                  {audienceType === "selected_families"
                    ? "No family accounts in this Wasal yet."
                    : "No other members yet."}
                </p>
              )}
              {audiencePool.map((m) => {
                const checked = selectedIds.has(m.user_id);
                return (
                  <button
                    key={m.user_id}
                    onClick={() => toggle(m.user_id)}
                    className="w-full flex items-center gap-3 p-3 text-left active:bg-muted/40"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                      {(m.profile?.display_name ?? "?").slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {m.profile?.display_name ?? "Member"}
                      </p>
                      {m.profile?.account_type === "family" && (
                        <p className="text-[10px] text-muted-foreground">Family account</p>
                      )}
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        checked ? "bg-primary border-primary" : "border-border"
                      }`}
                    >
                      {checked && <Check size={12} className="text-primary-foreground" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <Button
          onClick={onSubmit}
          disabled={!canSubmit}
          className="w-full py-6 rounded-xl text-base font-semibold"
        >
          {submitting ? <Loader2 className="animate-spin mr-2" size={18} /> : null}
          Send Invitation →
        </Button>
      </div>
    </div>
  );
};

const AudienceOption = ({
  active,
  title,
  subtitle,
  onClick,
}: {
  active: boolean;
  title: string;
  subtitle: string;
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
      active ? "border-primary bg-primary/5" : "border-border bg-card"
    }`}
  >
    <div
      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
        active ? "border-primary" : "border-border"
      }`}
    >
      {active && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="text-[11px] text-muted-foreground">{subtitle}</p>
    </div>
    <Users size={16} className="text-muted-foreground" />
  </button>
);

export default CreateEvent;
